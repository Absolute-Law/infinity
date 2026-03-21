import type { Express, Request, Response } from "express";
import OpenAI from "openai";
import { chatStorage } from "./storage";
import { executeTool, TOOL_DEFINITIONS, createProject, packageProject } from "./tools";
import { isAuthenticated } from "../auth";
import * as fs from "fs/promises";
import * as path from "path";
import { db } from "../../db";
import { evolutionRecords, knowledgeNodes, healingRecords } from "@shared/schema";
import { desc, sql } from "drizzle-orm";
import { createSafeOpenRouterClient } from "../../cost-guard";
import { slog } from "../../logger";
import { ICE_GOVERNANCE_PROMPT, ICE_OWNER_PERSONA } from "../../prompts/ice-governance";
import { authStorage } from "../auth/storage";

const MODEL_COST_PER_1M: Record<string, { input: number; output: number }> = {
  "moonshotai/kimi-k2-instruct": { input: 0.0, output: 0.0 },
  "llama-3.1-8b-instant": { input: 0.05, output: 0.08 },
  "meta-llama/llama-4-scout-17b-16e-instruct": { input: 0.11, output: 0.34 },
  "meta-llama/llama-4-maverick-17b-128e-instruct": { input: 0.50, output: 0.77 },
  "qwen/qwen3-32b": { input: 0.12, output: 0.18 },
  "mistralai/mistral-small-3.1-24b-instruct": { input: 0.10, output: 0.30 },
};

interface UserDailyStats {
  date: string;
  tokens: number;
  cost: number;
}

const userDailyStats = new Map<string, UserDailyStats>();

function getUserDayKey(userId: string): string {
  return `${userId}_${new Date().toDateString()}`;
}

export function trackDailyTokens(tokens: number, userId?: string, modelId?: string) {
  const uid = userId || "global";
  const key = getUserDayKey(uid);
  const today = new Date().toDateString();
  let stats = userDailyStats.get(key);
  if (!stats || stats.date !== today) {
    stats = { date: today, tokens: 0, cost: 0 };
    userDailyStats.set(key, stats);
  }
  stats.tokens += tokens;

  const pricing = modelId ? MODEL_COST_PER_1M[modelId] : null;
  if (pricing) {
    stats.cost += (tokens / 1000000) * ((pricing.input + pricing.output) / 2);
  }
}

export function getDailyTokenTotal(userId?: string): { dailyTotal: number; dailyCost: number } {
  const uid = userId || "global";
  const key = getUserDayKey(uid);
  const today = new Date().toDateString();
  const stats = userDailyStats.get(key);
  if (!stats || stats.date !== today) {
    return { dailyTotal: 0, dailyCost: 0 };
  }
  return { dailyTotal: stats.tokens, dailyCost: stats.cost };
}

interface VoiceDef {
  id: string;
  name: string;
  gender: string;
  pitch: number;
  rate: number;
  style: string;
  provider: "groq" | "elevenlabs";
  elevenLabsId?: string;
  groqVoice?: string;
}

const ELEVENLABS_ARABIC_VOICES: VoiceDef[] = [
  { id: "el-aria", name: "آريا", gender: "female", pitch: 1.0, rate: 1.0, style: "natural", provider: "elevenlabs", elevenLabsId: "9BWtsMINqrJLrRacOk9x" },
  { id: "el-sarah", name: "سارة", gender: "female", pitch: 1.0, rate: 1.0, style: "warm", provider: "elevenlabs", elevenLabsId: "EXAVITQu4vr4xnSDxMaL" },
];

const GROQ_ARABIC_VOICES: VoiceDef[] = [
  { id: "lulwa", name: "لؤلؤة", gender: "female", pitch: 1.0, rate: 1.0, style: "groq", provider: "groq", groqVoice: "Aalya-PlayAI" },
  { id: "aisha", name: "عائشة", gender: "female", pitch: 1.0, rate: 1.0, style: "groq", provider: "groq", groqVoice: "Nadia-PlayAI" },
  { id: "noura", name: "نورة", gender: "female", pitch: 1.0, rate: 1.0, style: "groq", provider: "groq", groqVoice: "Tamam-PlayAI" },
];

const ELEVENLABS_ENGLISH_VOICES: VoiceDef[] = [];

const GROQ_ENGLISH_VOICES: VoiceDef[] = [];

const hasElevenLabs = !!process.env.ELEVENLABS_API_KEY;

const ARABIC_VOICES: VoiceDef[] = hasElevenLabs
  ? [...ELEVENLABS_ARABIC_VOICES, ...GROQ_ARABIC_VOICES]
  : GROQ_ARABIC_VOICES;

const ENGLISH_VOICES: VoiceDef[] = hasElevenLabs
  ? [...ELEVENLABS_ENGLISH_VOICES, ...GROQ_ENGLISH_VOICES]
  : GROQ_ENGLISH_VOICES;

const DEFAULT_VOICE_AR = hasElevenLabs ? "el-aria" : "noura";
const DEFAULT_VOICE_EN = hasElevenLabs ? "el-rachel" : "diana";

const ALL_VOICES: Record<string, VoiceDef[]> = {
  "ar-SA": ARABIC_VOICES,
  "ar": ARABIC_VOICES,
  "en-US": ENGLISH_VOICES,
  "en": ENGLISH_VOICES,
};

function findVoiceDef(voiceId: string): VoiceDef {
  for (const voices of Object.values(ALL_VOICES)) {
    const found = voices.find(v => v.id === voiceId);
    if (found) return found;
  }
  return ARABIC_VOICES[0];
}

const groqClient = new OpenAI({
  baseURL: "https://api.groq.com/openai/v1",
  apiKey: process.env.GROQ_API_KEY || "",
});

const openrouterFallback = createSafeOpenRouterClient();


const localAIClient = process.env.LOCAL_AI_URL ? new OpenAI({
  baseURL: process.env.LOCAL_AI_URL,
  apiKey: process.env.LOCAL_AI_API_KEY || "not-needed",
}) : null;

const cerebrasClient = process.env.CEREBRAS_API_KEY ? new OpenAI({
  baseURL: "https://api.cerebras.ai/v1",
  apiKey: process.env.CEREBRAS_API_KEY,
}) : null;

const chutesClient = process.env.CHUTES_API_KEY ? new OpenAI({
  baseURL: "https://api.chutes.ai/v1",
  apiKey: process.env.CHUTES_API_KEY,
}) : null;

const sambanovaClient = process.env.SAMBANOVA_API_KEY ? new OpenAI({
  baseURL: "https://api.sambanova.ai/v1",
  apiKey: process.env.SAMBANOVA_API_KEY,
}) : null;

const hfApiKey = process.env.HF_API_KEY || process.env.HUGGINGFACE_API_KEY;
const huggingfaceClient = hfApiKey ? new OpenAI({
  baseURL: "https://router.huggingface.co/v1",
  apiKey: hfApiKey,
}) : null;

if (huggingfaceClient) {
  slog("HuggingFace client initialized with vision models (Llama 3.2 Vision, Qwen2.5-VL)", "init");
} else {
  slog("HuggingFace not available — add HF_API_KEY for vision + 11 free models", "init", "warn");
}

const HF_VISION_MODELS = [
  "meta-llama/Llama-3.2-11B-Vision-Instruct",
  "Qwen/Qwen2.5-VL-7B-Instruct",
];

const HF_TEXT_MODELS = [
  "meta-llama/Llama-3.3-70B-Instruct",
  "Qwen/Qwen2.5-72B-Instruct",
  "Qwen/Qwen2.5-Coder-32B-Instruct",
  "mistralai/Mistral-Small-24B-Instruct-2501",
  "deepseek-ai/DeepSeek-R1-Distill-Qwen-32B",
  "microsoft/Phi-4-mini-instruct",
  "google/gemma-2-9b-it",
  "meta-llama/Llama-3.1-8B-Instruct",
  "bigcode/starcoder2-15b-instruct-v0.1",
  "HuggingFaceH4/zephyr-7b-beta",
  "mistralai/Mistral-7B-Instruct-v0.3",
  "tiiuae/falcon-11B",
  "microsoft/phi-3.5-mini-instruct",
];

const GROQ_MODELS = [
  "moonshotai/kimi-k2-instruct",
  "moonshotai/kimi-k2-instruct-0905",
  "meta-llama/llama-4-scout-17b-16e-instruct",
  "meta-llama/llama-4-maverick-17b-128e-instruct",
  "openai/gpt-oss-120b",
  "openai/gpt-oss-20b",
  "qwen/qwen3-32b",
  "llama-3.1-8b-instant",
  "mistralai/mistral-small-3.1-24b-instruct",
  "allam-2-7b",
];


async function tryExternalProviders(
  messages: any[],
  maxTokens: number = 4096,
  tools?: any[],
): Promise<{ response: any; provider: string; model: string } | null> {
  if (huggingfaceClient) {
    const hasVisionContent = messages.some((m: any) =>
      Array.isArray(m.content) && m.content.some((c: any) => c.type === "image_url")
    );
    const hfModels = hasVisionContent ? HF_VISION_MODELS : HF_TEXT_MODELS;
    for (const model of hfModels) {
      try {
        const params: any = { model, messages, max_tokens: Math.min(maxTokens, 8192) };
        const resp = await huggingfaceClient.chat.completions.create(params);
        slog(`Success with ${model}`, "huggingface");
        return { response: resp, provider: "HuggingFace", model };
      } catch (e: any) {
        const st = e?.status || e?.statusCode;
        slog(`${model} failed (${st})`, "huggingface", "warn");
        if (st === 401 || st === 403) break;
      }
    }
  }

  if (cerebrasClient) {
    const cerebrasModels = ["qwen-3-32b", "llama-3.3-70b", "llama-3.1-8b", "llama-4-scout-17b-16e"];
    for (const model of cerebrasModels) {
      try {
        const params: any = { model, messages, max_tokens: maxTokens };
        const resp = await cerebrasClient.chat.completions.create(params);
        slog(`Success with ${model}`, "cerebras");
        return { response: resp, provider: "Cerebras", model };
      } catch (e: any) {
        const st = e?.status || e?.statusCode;
        slog(`${model} failed (${st})`, "cerebras", "warn");
        if (st === 401 || st === 403) break;
      }
    }
  }

  if (chutesClient) {
    const chutesModels = ["deepseek-ai/DeepSeek-R1", "Qwen/Qwen3-Coder-480B-A35B-Instruct", "meta-llama/Llama-3.1-70B-Instruct"];
    for (const model of chutesModels) {
      try {
        const params: any = { model, messages, max_tokens: maxTokens };
        const resp = await chutesClient.chat.completions.create(params);
        slog(`Success with ${model}`, "chutes");
        return { response: resp, provider: "Chutes", model };
      } catch (e: any) {
        const st = e?.status || e?.statusCode;
        slog(`${model} failed (${st})`, "chutes", "warn");
        if (st === 401 || st === 403) break;
      }
    }
  }

  if (sambanovaClient) {
    const snModels = ["Meta-Llama-3.3-70B-Instruct", "DeepSeek-R1", "Qwen2.5-72B-Instruct"];
    for (const model of snModels) {
      try {
        const params: any = { model, messages, max_tokens: maxTokens };
        const resp = await sambanovaClient.chat.completions.create(params);
        slog(`Success with ${model}`, "sambanova");
        return { response: resp, provider: "SambaNova", model };
      } catch (e: any) {
        const st = e?.status || e?.statusCode;
        slog(`${model} failed (${st})`, "sambanova", "warn");
        if (st === 401 || st === 403) break;
      }
    }
  }

  if (openrouterFallback) {
    const orModels = [
      "meta-llama/llama-4-maverick:free",
      "meta-llama/llama-4-scout:free",
      "meta-llama/llama-3.3-70b-instruct:free",
      "qwen/qwen3-coder-480b:free",
      "qwen/qwen3-235b-a22b-thinking-2507:free",
      "deepseek/deepseek-chat-v3-0324:free",
      "deepseek/deepseek-r1-zero:free",
      "deepseek/deepseek-r1-0528:free",
      "google/gemini-2.0-flash-exp:free",
      "google/gemini-2.5-pro-exp-03-25:free",
      "google/gemma-3-27b-it:free",
      "mistralai/codestral-mamba:free",
      "arcee-ai/trinity-large-preview:free",
      "stepfun/step-3.5-flash:free",
      "nvidia/nemotron-3-nano-30b-a3b:free",
      "nousresearch/hermes-3-llama-3.1-405b:free",
      "openai/gpt-oss-120b:free",
      "openrouter/free",
    ];
    for (const orModel of orModels) {
      try {
        const params: any = { model: orModel, messages, max_tokens: maxTokens };
        if (tools && tools.length > 0) {
          params.tools = tools;
          params.tool_choice = "auto";
        }
        const resp = await openrouterFallback.chat.completions.create(params);
        slog(`Success with ${orModel}`, "openrouter-fallback");
        return { response: resp, provider: "OpenRouter", model: orModel };
      } catch (e: any) {
        const st = e?.status || e?.statusCode || e?.response?.status;
        slog(`${orModel} failed (${st})`, "openrouter-fallback", "warn");
        if (st === 401) break;
        continue;
      }
    }
  }

  if (localAIClient) {
    try {
      const localModel = process.env.LOCAL_AI_MODEL || "default";
      const params: any = { model: localModel, messages, max_tokens: maxTokens };
      const resp = await localAIClient.chat.completions.create(params);
      const content = resp.choices?.[0]?.message?.content || "";
      if (content) {
        slog(`Local AI fallback success: ${localModel}`, "smart-retry");
        return { response: resp, provider: "LocalAI", model: localModel };
      }
    } catch (err: any) {
      slog(`Local AI fallback failed: ${err?.message}`, "smart-retry", "warn");
    }
  }

  return null;
}

function getModelProvider(modelId: string): "groq" | "cerebras" | "openrouter" | "huggingface" | "local" {
  if (modelId === "local") return "local";
  const entry = AVAILABLE_MODELS.find(m => m.id === modelId);
  if (!entry) return "groq";
  const p = entry.provider;
  if (p === "Cerebras") return "cerebras";
  if (p === "OpenRouter") return "openrouter";
  if (p === "HuggingFace") return "huggingface";
  return "groq";
}

async function tryDirectProviderCall(
  modelId: string,
  messages: any[],
  maxTokens: number,
  tools?: any[],
): Promise<{ response: any; provider: string; model: string } | null> {
  const provider = getModelProvider(modelId);

  if (provider === "cerebras" && cerebrasClient) {
    try {
      const params: any = { model: modelId, messages, max_tokens: maxTokens };
      const resp = await cerebrasClient.chat.completions.create(params);
      slog(`Direct Cerebras success: ${modelId}`, "direct-dispatch");
      return { response: resp, provider: "Cerebras", model: modelId };
    } catch (e: any) {
      slog(`Direct Cerebras ${modelId} failed: ${e?.status}`, "direct-dispatch", "warn");
    }
  }

  if (provider === "openrouter" && openrouterFallback) {
    try {
      const params: any = { model: modelId, messages, max_tokens: maxTokens };
      if (tools && tools.length > 0) { params.tools = tools; params.tool_choice = "auto"; }
      const resp = await openrouterFallback.chat.completions.create(params);
      slog(`Direct OpenRouter success: ${modelId}`, "direct-dispatch");
      return { response: resp, provider: "OpenRouter", model: modelId };
    } catch (e: any) {
      slog(`Direct OpenRouter ${modelId} failed: ${e?.status}`, "direct-dispatch", "warn");
    }
  }

  if (provider === "huggingface" && huggingfaceClient) {
    try {
      const params: any = { model: modelId, messages, max_tokens: Math.min(maxTokens, 8192) };
      const resp = await huggingfaceClient.chat.completions.create(params);
      slog(`Direct HuggingFace success: ${modelId}`, "direct-dispatch");
      return { response: resp, provider: "HuggingFace", model: modelId };
    } catch (e: any) {
      slog(`Direct HuggingFace ${modelId} failed: ${e?.status}`, "direct-dispatch", "warn");
    }
  }

  return null;
}

interface SmartRetryOptions {
  groqModels: string[];
  maxRetries?: number;
  backoffMs?: number[];
  enableExternalFallback?: boolean;
  tools?: any[];
  maxTokens?: number;
  onRetry?: (attempt: number, model: string, waitMs: number) => void;
}

async function smartCallWithRetry(
  messages: any[],
  options: SmartRetryOptions
): Promise<{ response: any; provider: string; model: string } | null> {
  const {
    groqModels,
    maxRetries = 6,
    backoffMs = [3000, 6000, 12000, 25000, 50000, 80000],
    enableExternalFallback = true,
    tools,
    maxTokens = 8192,
    onRetry,
  } = options;

  if (groqModels[0] === "local" && localAIClient) {
    try {
      const localModel = process.env.LOCAL_AI_MODEL || "default";
      const params: any = { model: localModel, messages, max_tokens: maxTokens };
      if (tools && tools.length > 0) {
        params.tools = tools;
        params.tool_choice = "auto";
      }
      const resp = await localAIClient.chat.completions.create(params);
      const content = resp.choices?.[0]?.message?.content || "";
      if (content || resp.choices?.[0]?.message?.tool_calls) {
        slog(`Local AI success: ${localModel}`, "smart-retry");
        return { response: resp, provider: "LocalAI", model: localModel };
      }
    } catch (err: any) {
      slog(`Local AI failed: ${err?.message}`, "smart-retry", "warn");
    }
  }

  let attempt = 0;
  const retriableStatuses = new Set([429, 502, 503, 500, 408]);
  const skipModelStatuses = new Set([400, 404, 413, 402]);

  for (let round = 0; round < 2; round++) {
    for (const model of groqModels) {
      if (attempt >= maxRetries) break;
      try {
        const params: any = { model, messages, max_tokens: maxTokens };
        if (tools && tools.length > 0) {
          params.tools = tools;
          params.tool_choice = "auto";
        }
        const response = await groqClient.chat.completions.create(params);
        slog(`Success: ${model} (attempt ${attempt + 1})`, "smart-retry");
        return { response, provider: "Groq", model };
      } catch (err: any) {
        attempt++;
        const status = err?.status || err?.statusCode || err?.response?.status;

        if (skipModelStatuses.has(status)) {
          slog(`${model} permanently unavailable (${status})`, "smart-retry", "warn");
          continue;
        }

        if (retriableStatuses.has(status) && attempt < maxRetries) {
          const waitTime = backoffMs[Math.min(attempt - 1, backoffMs.length - 1)];
          slog(`${model} rate-limited, waiting ${waitTime}ms`, "smart-retry");
          if (onRetry) onRetry(attempt, model, waitTime);
          await new Promise(r => setTimeout(r, waitTime));
          continue;
        }

        slog(`${model} failed (${status})`, "smart-retry", "warn");
      }
    }

    // After first round, try external fallback before second round
    if (round === 0 && attempt >= 3 && enableExternalFallback) {
      slog("3+ failures, trying external providers", "smart-retry");
      const extResult = await tryExternalProviders(messages, maxTokens, tools);
      if (extResult) {
        slog(`Early external success: ${extResult.provider}/${extResult.model}`, "smart-retry");
        return extResult;
      }
      slog("External providers failed, round 2 with backoff", "smart-retry");
    }
  }

  if (enableExternalFallback) {
    slog("Groq exhausted, trying OpenRouter/GoogleAI", "smart-retry");
    const extResult = await tryExternalProviders(messages, maxTokens, tools);
    if (extResult) {
      slog(`Success via ${extResult.provider}/${extResult.model}`, "smart-retry");
      return extResult;
    }
  }

  slog("ALL providers exhausted after all retries", "smart-retry", "error");
  return null;
}

const AVAILABLE_MODELS = [
  { id: "moonshotai/kimi-k2-instruct", name: "Kimi K2", provider: "Moonshot/Groq", vision: false, tools: true, description: "النموذج الرئيسي — تفكير عميق وسلسلة استدلال متقدمة | 131K سياق" },
  { id: "meta-llama/llama-4-scout-17b-16e-instruct", name: "Llama 4 Scout 17B", provider: "Meta/Groq", vision: true, tools: true, description: "نموذج رؤية متعدد الوسائط — صور ونصوص وأدوات" },
  { id: "meta-llama/llama-4-maverick-17b-128e-instruct", name: "Llama 4 Maverick 17B", provider: "Meta/Groq", vision: true, tools: true, description: "نموذج رؤية متقدم — متعدد الوسائط مع أدوات" },
  { id: "openai/gpt-oss-120b", name: "GPT-OSS 120B", provider: "OpenAI/Groq", vision: false, tools: true, description: "نموذج ضخم مفتوح المصدر — 120B معامل | أداء عالي" },
  { id: "openai/gpt-oss-20b", name: "GPT-OSS 20B", provider: "OpenAI/Groq", vision: false, tools: true, description: "نموذج سريع مفتوح المصدر — 20B معامل" },
  { id: "qwen/qwen3-32b", name: "Qwen3 32B", provider: "Alibaba/Groq", vision: false, tools: true, description: "نموذج تفكير متقدم — 32B معامل | أداء عالي في البرمجة" },
  { id: "llama-3.1-8b-instant", name: "Llama 3.1 8B", provider: "Meta/Groq", vision: false, tools: true, description: "نموذج خفيف وسريع — مثالي للمهام البسيطة" },
  { id: "mistralai/mistral-small-3.1-24b-instruct", name: "Mistral Small 24B", provider: "Mistral/Groq", vision: false, tools: true, description: "نموذج برمجة سريع — 24B معامل | Groq" },
  { id: "allam-2-7b", name: "Allam 2 7B", provider: "STC/SDAIA", vision: false, tools: true, description: "نموذج عربي متخصص — لغة عربية فصحى وعامية" },

  { id: "qwen/qwen3-coder-480b:free", name: "Qwen3 Coder 480B", provider: "OpenRouter", vision: false, tools: true, description: "أقوى نموذج برمجة مجاني — 480B MoE | 262K سياق" },
  { id: "deepseek/deepseek-r1-zero:free", name: "DeepSeek R1 Zero", provider: "OpenRouter", vision: false, tools: false, description: "أفضل نموذج استدلال — تفكير عميق ومنطق رياضي" },
  { id: "deepseek/deepseek-r1-0528:free", name: "DeepSeek R1 0528", provider: "OpenRouter", vision: false, tools: false, description: "أحدث إصدار من R1 — استدلال محسّن" },
  { id: "deepseek/deepseek-r1:free", name: "DeepSeek R1", provider: "OpenRouter", vision: false, tools: false, description: "نموذج استدلال قوي — تفكير منطقي عميق" },
  { id: "deepseek/deepseek-chat-v3-0324:free", name: "DeepSeek Chat V3", provider: "OpenRouter", vision: false, tools: false, description: "نموذج محادثة ذكي — متعدد المهام" },
  { id: "google/gemini-2.0-flash-exp:free", name: "Gemini 2.0 Flash", provider: "OpenRouter", vision: true, tools: true, description: "نموذج Google — 1M توكن سياق | رؤية متقدمة" },
  { id: "google/gemini-2.5-pro-exp-03-25:free", name: "Gemini 2.5 Pro", provider: "OpenRouter", vision: true, tools: true, description: "نموذج Google المتقدم — تفكير واستدلال عالي" },
  { id: "meta-llama/llama-4-maverick:free", name: "Llama 4 Maverick", provider: "OpenRouter", vision: false, tools: false, description: "نموذج Meta الأحدث — أداء متفوق" },
  { id: "meta-llama/llama-4-scout:free", name: "Llama 4 Scout", provider: "OpenRouter", vision: false, tools: false, description: "نموذج Meta Scout — استكشاف ذكي" },
  { id: "meta-llama/llama-3.3-70b-instruct:free", name: "Llama 3.3 70B", provider: "OpenRouter", vision: false, tools: false, description: "نموذج Meta — 70B معامل | أداء عالي" },
  { id: "meta-llama/llama-3.1-8b-instruct:free", name: "Llama 3.1 8B", provider: "OpenRouter", vision: false, tools: false, description: "نموذج خفيف من Meta — سريع ومجاني" },
  { id: "qwen/qwen3-235b-a22b-thinking-2507:free", name: "Qwen3 235B Thinking", provider: "OpenRouter", vision: false, tools: false, description: "نموذج تفكير ضخم — 235B MoE | استدلال عميق" },
  { id: "arcee-ai/trinity-large-preview:free", name: "Trinity Large 400B", provider: "OpenRouter", vision: false, tools: false, description: "400B MoE — 128K سياق | أداء متفوق" },
  { id: "mistralai/codestral-mamba:free", name: "Codestral Mamba 123B", provider: "OpenRouter", vision: false, tools: true, description: "نموذج برمجة — 123B | تصميم وكلاء ذكية" },
  { id: "stepfun/step-3.5-flash:free", name: "Step 3.5 Flash", provider: "OpenRouter", vision: false, tools: false, description: "نموذج سريع جداً — استجابة فورية" },
  { id: "nvidia/nemotron-3-nano-30b-a3b:free", name: "Nemotron 3 Nano 30B", provider: "OpenRouter", vision: false, tools: false, description: "نموذج NVIDIA — 30B معامل | كفاءة عالية" },
  { id: "nousresearch/hermes-3-llama-3.1-405b:free", name: "Hermes 3 405B", provider: "OpenRouter", vision: false, tools: false, description: "نموذج ضخم — 405B معامل | قدرات شاملة" },
  { id: "openai/gpt-oss-120b:free", name: "GPT-OSS 120B Free", provider: "OpenRouter", vision: false, tools: false, description: "نموذج OpenAI مفتوح المصدر — مجاني عبر OpenRouter" },

  { id: "meta-llama/Llama-3.3-70B-Instruct", name: "Llama 3.3 70B", provider: "HuggingFace", vision: false, tools: false, description: "نموذج محادثة قوي — 70B معامل | HuggingFace مجاني" },
  { id: "Qwen/Qwen2.5-72B-Instruct", name: "Qwen2.5 72B", provider: "HuggingFace", vision: false, tools: false, description: "نموذج ذكي متعدد اللغات — 72B معامل | HuggingFace مجاني" },
  { id: "Qwen/Qwen2.5-Coder-32B-Instruct", name: "Qwen2.5 Coder 32B", provider: "HuggingFace", vision: false, tools: false, description: "نموذج برمجة متقدم — 32B معامل | متخصص بالكود" },
  { id: "mistralai/Mistral-Small-24B-Instruct-2501", name: "Mistral Small 24B", provider: "HuggingFace", vision: false, tools: false, description: "نموذج Mistral خفيف — 24B معامل | سريع ودقيق" },
  { id: "deepseek-ai/DeepSeek-R1-Distill-Qwen-32B", name: "DeepSeek R1 Distill 32B", provider: "HuggingFace", vision: false, tools: false, description: "استدلال مكثف — نسخة مقطرة من R1 | 32B معامل" },
  { id: "microsoft/Phi-4-mini-instruct", name: "Phi-4 Mini", provider: "HuggingFace", vision: false, tools: false, description: "نموذج Microsoft خفيف — أداء عالي بحجم صغير" },
  { id: "google/gemma-2-9b-it", name: "Gemma 2 9B", provider: "HuggingFace", vision: false, tools: false, description: "نموذج Google خفيف — 9B معامل | سريع" },
  { id: "meta-llama/Llama-3.1-8B-Instruct", name: "Llama 3.1 8B", provider: "HuggingFace", vision: false, tools: false, description: "نموذج Meta خفيف — 8B معامل | مجاني" },
  { id: "meta-llama/Llama-3.2-11B-Vision-Instruct", name: "Llama 3.2 11B Vision", provider: "HuggingFace", vision: true, tools: false, description: "نموذج رؤية من Meta — يقرأ الصور والنصوص | 11B معامل" },
  { id: "Qwen/Qwen2.5-VL-7B-Instruct", name: "Qwen2.5-VL 7B", provider: "HuggingFace", vision: true, tools: false, description: "نموذج رؤية من Qwen — فهم صور ومستندات | 7B معامل" },
  { id: "bigcode/starcoder2-15b-instruct-v0.1", name: "StarCoder2 15B", provider: "HuggingFace", vision: false, tools: false, description: "نموذج برمجة — 15B معامل | متخصص بتوليد الكود" },
  { id: "HuggingFaceH4/zephyr-7b-beta", name: "Zephyr 7B", provider: "HuggingFace", vision: false, tools: false, description: "نموذج محادثة إبداعي — 7B معامل | كتابة ونصوص" },
  { id: "mistralai/Mistral-7B-Instruct-v0.3", name: "Mistral 7B v0.3", provider: "HuggingFace", vision: false, tools: false, description: "نموذج Mistral الأساسي — 7B معامل | سريع" },
  { id: "tiiuae/falcon-11B", name: "Falcon 11B", provider: "HuggingFace", vision: false, tools: false, description: "نموذج Falcon من TII — 11B معامل | أداء متوازن" },
  { id: "microsoft/phi-3.5-mini-instruct", name: "Phi 3.5 Mini", provider: "HuggingFace", vision: false, tools: false, description: "نموذج Microsoft — خفيف وذكي | 128K سياق" },

  { id: "qwen-3-32b", name: "Qwen3 32B", provider: "Cerebras", vision: false, tools: false, description: "نموذج Qwen3 على Cerebras — سرعة فائقة" },
  { id: "llama-3.3-70b", name: "Llama 3.3 70B", provider: "Cerebras", vision: false, tools: false, description: "نموذج Llama على Cerebras — استجابة فورية" },
  { id: "llama-3.1-8b", name: "Llama 3.1 8B", provider: "Cerebras", vision: false, tools: false, description: "نموذج خفيف على Cerebras — أسرع استجابة" },
  { id: "llama-4-scout-17b-16e", name: "Llama 4 Scout 17B", provider: "Cerebras", vision: true, tools: false, description: "نموذج رؤية على Cerebras — سرعة فائقة" },

  { id: "local", name: "Local AI", provider: "Local", vision: false, tools: false, description: "نموذج محلي — يعمل من جهازك (LM Studio / Ollama)" },
];

const MAX_TOOL_ROUNDS = 15;

function autoSelectModel(content: string, hasImage: boolean): string {
  if (hasImage) {
    return "meta-llama/llama-4-scout-17b-16e-instruct";
  }

  const lowerContent = content.toLowerCase();

  const codeKeywords = [
    "code", "كود", "برمج", "script", "function", "class", "bug", "fix", "debug",
    "refactor", "implement", "compile", "build", "deploy", "test", "api",
    "endpoint", "database", "query", "sql", "html", "css", "javascript",
    "typescript", "python", "react", "node", "express", "import", "export",
    "error", "exception", "syntax", "variable", "loop", "array", "object",
    "npm", "pip", "git", "commit", "push", "pull", "merge", "branch",
    "dockerfile", "yaml", "json", "config", "server", "client", "frontend",
    "backend", "fullstack", "algorithm", "data structure", "regex",
    "اكتب كود", "أنشئ", "برمجة", "تطوير", "ملف", "مشروع", "خطأ", "إصلاح",
    "write_file", "read_file", "execute_shell", "analyze_code", "search_files",
    "game", "app", "application", "website", "لعبة", "تطبيق", "موقع", "صفحة",
  ];

  const reasoningKeywords = [
    "analyze", "explain", "review", "audit", "inspect", "examine", "evaluate",
    "understand", "architecture", "design", "pattern", "structure", "optimize",
    "performance", "security", "vulnerability", "حلل", "اشرح", "راجع", "افحص",
    "تحسين", "أداء", "أمان", "هيكل", "think", "reason", "solve", "math",
    "فكر", "حل", "رياضيات",
  ];

  const codeScore = codeKeywords.filter(k => lowerContent.includes(k)).length;
  const reasoningScore = reasoningKeywords.filter(k => lowerContent.includes(k)).length;

  const agentKeywords = [
    "agent", "وكيل", "autonomous", "مستقل", "workflow", "سير عمل",
    "automate", "أتمتة", "pipeline", "orchestrate", "تنسيق",
  ];
  const agentScore = agentKeywords.filter(k => lowerContent.includes(k)).length;

  const multilingualKeywords = [
    "translate", "ترجم", "ترجمة", "translation", "multilingual", "متعدد اللغات",
    "language", "لغة", "لغات", "localize", "توطين", "i18n", "l10n",
  ];
  const multilingualScore = multilingualKeywords.filter(k => lowerContent.includes(k)).length;

  if (codeScore >= 2) {
    return "moonshotai/kimi-k2-instruct";
  }
  if (agentScore >= 1) {
    return "moonshotai/kimi-k2-instruct";
  }
  if (multilingualScore >= 1) {
    return "llama-3.1-8b-instant";
  }
  if (reasoningScore >= 2) {
    return "moonshotai/kimi-k2-instruct";
  }

  if (content.includes("```") || /\.(ts|js|py|go|rs|java|cpp|c|rb|php|sh|bash|sql|html|css)/.test(lowerContent)) {
    return "moonshotai/kimi-k2-instruct";
  }

  return "moonshotai/kimi-k2-instruct";
}

// ═══════════════════════════════════════════════════════════════
// ICE ORCHESTRATOR — Multi-Agent System (ICE orchestrates, Infinity sub-agents execute)
// ═══════════════════════════════════════════════════════════════

interface AgentProfile {
  id: string;
  name: string;
  nameAr: string;
  role: string;
  roleAr: string;
  primaryModel: string;
  fallbackModels: string[];
  specialties: string[];
  toolSubset?: string[];
  isCore?: boolean;
  icon?: string;
}

function getWorkerAgent(agentId: string): AgentProfile {
  return AGENT_REGISTRY.find(a => a.id === agentId && !a.isCore)
    || AGENT_REGISTRY.find(a => a.id === "coder")
    || AGENT_REGISTRY[1];
}

const ALL_TOOLS = [
  "execute_shell", "read_file", "write_file", "list_directory", "search_files",
  "analyze_code", "system_info", "create_project", "package_project", "list_projects",
  "generate_deploy_files", "web_fetch", "http_request", "run_sql", "edit_file",
  "delete_path", "move_rename", "copy_path", "download_file", "install_packages",
  "run_javascript", "run_python", "file_info", "find_files", "translate_text",
  "wikipedia_search", "get_weather", "web_search", "self_evolve", "learn_knowledge",
  "recall_knowledge", "self_heal",
];

const AGENT_REGISTRY: AgentProfile[] = [
  {
    id: "ice",
    name: "ICE (آيس)",
    nameAr: "آيس",
    role: "ICE — the user-facing AI entity. Discusses, plans, orchestrates Infinity's sub-agents, reviews results, and delivers",
    roleAr: "آيس — الكيان الذكي الذي يتحدث مع المستخدم. يناقش، يخطط، ينسّق وكلاء إنفينيتي الفرعيين، يراجع النتائج، ويسلّم",
    primaryModel: "moonshotai/kimi-k2-instruct",
    fallbackModels: ["moonshotai/kimi-k2-instruct", "llama-3.1-8b-instant"],
    specialties: ["orchestrate", "supervise", "delegate", "verify", "approve", "manage", "coordinate", "oversee", "direct", "govern"],
    toolSubset: ALL_TOOLS,
    isCore: true,
    icon: "crown",
  },
  {
    id: "coder",
    name: "Infinity Coder",
    nameAr: "إنفينيتي — البرمجة",
    role: "Infinity execution sub-agent: writes, edits, and debugs code",
    roleAr: "وكيل تنفيذ إنفينيتي: كتابة وتعديل وتصحيح الأكواد",
    primaryModel: "moonshotai/kimi-k2-instruct",
    fallbackModels: ["moonshotai/kimi-k2-instruct", "llama-3.1-8b-instant"],
    specialties: ["code", "debug", "build", "write_file", "edit_file", "refactor", "test", "implement", "fix", "program"],
    toolSubset: ["write_file", "read_file", "edit_file", "execute_shell", "install_packages", "run_javascript", "run_python", "search_files", "find_files", "analyze_code", "list_directory", "file_info"],
    icon: "code",
  },
  {
    id: "architect",
    name: "Infinity Architect",
    nameAr: "إنفينيتي — المعمارية",
    role: "Infinity execution sub-agent: designs systems, plans projects, analyzes architecture",
    roleAr: "وكيل تنفيذ إنفينيتي: تصميم الأنظمة وتخطيط المشاريع وتحليل البنية المعمارية",
    primaryModel: "moonshotai/kimi-k2-instruct",
    fallbackModels: ["moonshotai/kimi-k2-instruct", "llama-3.1-8b-instant"],
    specialties: ["architecture", "plan", "structure", "organize", "workflow", "system", "blueprint"],
    icon: "building",
  },
  {
    id: "ui_designer",
    name: "Infinity UI/UX",
    nameAr: "إنفينيتي — التصميم",
    role: "Infinity execution sub-agent: professional UI/UX design — layouts, color schemes, typography, responsive design",
    roleAr: "وكيل تنفيذ إنفينيتي: تصميم واجهات احترافي — التخطيطات، أنظمة الألوان، الخطوط، التصميم المتجاوب",
    primaryModel: "moonshotai/kimi-k2-instruct",
    fallbackModels: ["moonshotai/kimi-k2-instruct", "llama-3.1-8b-instant"],
    specialties: ["ui", "ux", "design", "layout", "color", "theme", "responsive", "css", "tailwind", "component", "واجهة", "تصميم", "ألوان", "تخطيط", "مظهر", "style", "font", "animation", "accessibility"],
    toolSubset: ["write_file", "read_file", "edit_file", "search_files", "find_files", "web_search", "web_fetch", "analyze_code", "list_directory"],
    icon: "palette",
  },
  {
    id: "mobile_designer",
    name: "Infinity Mobile",
    nameAr: "إنفينيتي — الجوال",
    role: "Infinity execution sub-agent: mobile app design — iOS/Android/PWA, native patterns, mobile UX, touch interactions",
    roleAr: "وكيل تنفيذ إنفينيتي: تصميم تطبيقات الجوال — iOS/Android/PWA، أنماط التطبيقات الأصلية، تفاعلات اللمس",
    primaryModel: "moonshotai/kimi-k2-instruct",
    fallbackModels: ["moonshotai/kimi-k2-instruct", "llama-3.1-8b-instant"],
    specialties: ["mobile", "app", "ios", "android", "pwa", "تطبيق", "جوال", "موبايل", "هاتف", "touch", "gesture", "native", "flutter", "react-native", "swift", "kotlin"],
    toolSubset: ["write_file", "read_file", "edit_file", "execute_shell", "install_packages", "search_files", "find_files", "web_search", "create_project", "analyze_code", "list_directory"],
    icon: "smartphone",
  },
  {
    id: "reasoner",
    name: "Infinity Reasoner",
    nameAr: "إنفينيتي — التحليل",
    role: "Infinity execution sub-agent: deep analysis, problem solving, math, logic",
    roleAr: "وكيل تنفيذ إنفينيتي: التحليل العميق وحل المشكلات والمنطق والرياضيات",
    primaryModel: "moonshotai/kimi-k2-instruct",
    fallbackModels: ["moonshotai/kimi-k2-instruct", "llama-3.1-8b-instant"],
    specialties: ["analyze", "reason", "solve", "math", "logic", "explain", "review", "audit", "evaluate", "compare"],
    icon: "brain",
  },
  {
    id: "creative",
    name: "Infinity Creative",
    nameAr: "إنفينيتي — الإبداع",
    role: "Infinity execution sub-agent: creative writing, content generation, branding",
    roleAr: "وكيل تنفيذ إنفينيتي: الكتابة الإبداعية وإنتاج المحتوى والعلامات التجارية",
    primaryModel: "moonshotai/kimi-k2-instruct",
    fallbackModels: ["moonshotai/kimi-k2-instruct", "llama-3.1-8b-instant"],
    specialties: ["creative", "write", "content", "story", "name", "brand", "marketing", "slogan", "copy"],
    icon: "sparkles",
  },
  {
    id: "data",
    name: "Infinity Data",
    nameAr: "إنفينيتي — البيانات",
    role: "Infinity execution sub-agent: database operations, SQL, data analysis, APIs",
    roleAr: "وكيل تنفيذ إنفينيتي: عمليات قواعد البيانات وSQL وتحليل البيانات والـAPIs",
    primaryModel: "moonshotai/kimi-k2-instruct",
    fallbackModels: ["moonshotai/kimi-k2-instruct", "llama-3.1-8b-instant"],
    specialties: ["database", "sql", "data", "query", "api", "fetch", "http", "json", "csv", "excel"],
    toolSubset: ["run_sql", "web_fetch", "http_request", "read_file", "write_file", "execute_shell", "analyze_code"],
    icon: "database",
  },
  {
    id: "researcher",
    name: "Infinity Researcher",
    nameAr: "إنفينيتي — البحث",
    role: "Infinity execution sub-agent: web search, Wikipedia, translation, knowledge gathering",
    roleAr: "وكيل تنفيذ إنفينيتي: البحث في الويب والويكيبيديا والترجمة وجمع المعرفة",
    primaryModel: "llama-3.1-8b-instant",
    fallbackModels: ["moonshotai/kimi-k2-instruct", "moonshotai/kimi-k2-instruct"],
    specialties: ["search", "translate", "wikipedia", "weather", "knowledge", "research", "learn", "info"],
    toolSubset: ["web_search", "web_fetch", "wikipedia_search", "translate_text", "get_weather", "http_request", "download_file"],
    icon: "search",
  },
];

interface OrchestrationPlan {
  isComplex: boolean;
  subtasks: SubTask[];
  strategy: string;
}

interface SubTask {
  id: number;
  description: string;
  agentId: string;
  model: string;
  tools: string[];
  dependsOn: number[];
  status: "pending" | "running" | "done" | "failed";
  result?: string;
}

interface OrchestrationStatus {
  phase: string;
  activeAgent: string;
  activeAgentAr: string;
  activeModel: string;
  subtaskIndex: number;
  totalSubtasks: number;
  completedSubtasks: number;
}

function classifyComplexity(content: string): boolean {
  const lower = content.toLowerCase();
  const complexPatterns = [
    /build.*and.*deploy/i, /create.*full/i, /اكتب.*و.*صمم/i,
    /أنشئ.*كامل/i, /multiple.*step/i, /عدة.*خطوات/i,
    /project.*with/i, /مشروع.*يحتوي/i, /analyze.*and.*fix/i,
    /حلل.*وأصلح/i, /search.*and.*build/i, /ابحث.*وابني/i,
    /تطبيق.*جوال/i, /mobile.*app/i, /full.?stack/i,
    /website.*with.*database/i, /موقع.*مع.*قاعدة/i,
    /game.*with.*levels/i, /لعبة.*مع.*مستويات/i,
  ];
  const toolMentions = ["write_file", "read_file", "execute_shell", "run_sql", "create_project",
    "web_search", "translate", "analyze", "install", "package",
    "اكتب ملف", "نفذ", "حلل", "ابحث", "ترجم"];
  
  const patternMatch = complexPatterns.some(p => p.test(content));
  const multiToolCount = toolMentions.filter(t => lower.includes(t)).length;
  const wordCount = content.split(/\s+/).length;
  
  return patternMatch || multiToolCount >= 2 || wordCount > 60;
}

function selectAgentForTask(taskDesc: string): AgentProfile {
  const lower = taskDesc.toLowerCase();
  const scores: Record<string, number> = {};
  
  for (const agent of AGENT_REGISTRY) {
    if (agent.isCore) continue;
    scores[agent.id] = 0;
    for (const s of agent.specialties) {
      if (lower.includes(s)) scores[agent.id] += 2;
    }
  }
  
  const codeSignals = ["code", "كود", "write_file", "edit_file", "script", "function", "class", "implement",
    "css", "html", "javascript", "python", "typescript", "react", "اكتب", "برمج", "ملف"];
  const reasonSignals = ["analyze", "explain", "why", "how", "حلل", "اشرح", "لماذا", "كيف", "review", "audit", "math"];
  const dataSignals = ["sql", "database", "query", "api", "fetch", "قاعدة بيانات", "استعلام"];
  const researchSignals = ["search", "translate", "wikipedia", "weather", "ابحث", "ترجم", "طقس"];
  const creativeSignals = ["content", "story", "name", "brand", "marketing", "محتوى", "اسم", "قصة", "إبداع"];
  const archSignals = ["plan", "architect", "structure", "organize", "خطط", "هيكل", "نظم"];
  const uiSignals = ["ui", "ux", "design", "layout", "color", "theme", "صمم", "واجهة", "ألوان", "تخطيط",
    "responsive", "tailwind", "style", "component", "مظهر", "button", "page", "صفحة", "form", "نموذج"];
  const mobileSignals = ["mobile", "app", "ios", "android", "pwa", "تطبيق", "جوال", "موبايل", "هاتف",
    "flutter", "react-native", "swift", "kotlin", "touch", "gesture", "phone"];
  
  codeSignals.forEach(s => { if (lower.includes(s)) scores["coder"] = (scores["coder"] || 0) + 3; });
  reasonSignals.forEach(s => { if (lower.includes(s)) scores["reasoner"] = (scores["reasoner"] || 0) + 3; });
  dataSignals.forEach(s => { if (lower.includes(s)) scores["data"] = (scores["data"] || 0) + 3; });
  researchSignals.forEach(s => { if (lower.includes(s)) scores["researcher"] = (scores["researcher"] || 0) + 3; });
  creativeSignals.forEach(s => { if (lower.includes(s)) scores["creative"] = (scores["creative"] || 0) + 3; });
  archSignals.forEach(s => { if (lower.includes(s)) scores["architect"] = (scores["architect"] || 0) + 3; });
  uiSignals.forEach(s => { if (lower.includes(s)) scores["ui_designer"] = (scores["ui_designer"] || 0) + 3; });
  mobileSignals.forEach(s => { if (lower.includes(s)) scores["mobile_designer"] = (scores["mobile_designer"] || 0) + 3; });
  
  const bestId = Object.entries(scores).sort((a, b) => b[1] - a[1])[0]?.[0] || "coder";
  return AGENT_REGISTRY.find(a => a.id === bestId) || AGENT_REGISTRY.find(a => a.id === "coder") || AGENT_REGISTRY[1];
}

async function decomposeTask(
  content: string,
  aiClient: OpenAI,
  isArabic: boolean
): Promise<OrchestrationPlan> {
  const workerAgents = AGENT_REGISTRY.filter(a => !a.isCore);
  const agentList = workerAgents.map(a => `- ${a.id}: ${a.role} (model: ${a.primaryModel})`).join("\n");
  
  try {
    const response = await aiClient.chat.completions.create({
      model: "moonshotai/kimi-k2-instruct",
      messages: [
        {
          role: "system",
          content: `You are ICE (آيس) — the AI orchestration entity of Infinity Platform. You decompose complex tasks and delegate subtasks to specialized worker agents.

Available worker agents:
${agentList}

IMPORTANT: Do NOT assign subtasks to "ice" — you are the orchestrator, not a worker. Assign subtasks only to the worker agents listed above.

For UI/UX design tasks, use "ui_designer".
For mobile app design tasks, use "mobile_designer".
For coding tasks, use "coder".
For architecture/planning tasks, use "architect".

Respond ONLY with valid JSON (no markdown, no explanation):
{
  "strategy": "brief description of approach",
  "subtasks": [
    { "id": 1, "description": "what to do", "agentId": "coder", "dependsOn": [] },
    { "id": 2, "description": "what to do", "agentId": "ui_designer", "dependsOn": [1] }
  ]
}

Rules:
- Each subtask must specify an agentId from the worker agents listed above
- dependsOn lists subtask IDs that must complete first (use [] for independent tasks)
- Keep subtasks focused and actionable (2-5 subtasks)
- ${isArabic ? "Write descriptions in Arabic" : "Write descriptions in English"}`
        },
        { role: "user", content }
      ],
      max_tokens: 1024,
      temperature: 0.3,
    });
    
    const raw = response.choices[0]?.message?.content || "";
    const jsonMatch = raw.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const plan = JSON.parse(jsonMatch[0]);
      return {
        isComplex: true,
        strategy: plan.strategy || "Multi-agent execution",
        subtasks: (plan.subtasks || []).map((st: any) => ({
          id: st.id,
          description: st.description,
          agentId: st.agentId || "coder",
          model: getWorkerAgent(st.agentId || "coder").primaryModel,
          tools: getWorkerAgent(st.agentId || "coder").toolSubset || [],
          dependsOn: st.dependsOn || [],
          status: "pending" as const,
        })),
      };
    }
  } catch (err) {
    slog(`Task decomposition failed: ${err}`, "orchestration", "warn");
  }
  
  const agent = selectAgentForTask(content);
  return {
    isComplex: false,
    strategy: "Single-agent execution",
    subtasks: [{
      id: 1,
      description: content,
      agentId: agent.id,
      model: agent.primaryModel,
      tools: agent.toolSubset || [],
      dependsOn: [],
      status: "pending",
    }],
  };
}

function getOrchestrationStatus(plan: OrchestrationPlan, currentIdx: number): OrchestrationStatus {
  const subtask = plan.subtasks[currentIdx] || plan.subtasks[0];
  const agent = getWorkerAgent(subtask.agentId);
  return {
    phase: plan.isComplex ? "orchestrated" : "direct",
    activeAgent: agent.name,
    activeAgentAr: agent.nameAr,
    activeModel: subtask.model,
    subtaskIndex: currentIdx,
    totalSubtasks: plan.subtasks.length,
    completedSubtasks: plan.subtasks.filter(s => s.status === "done").length,
  };
}

// ═══════════════════════════════════════════════════════════════

const PROJECTS_BASE = path.join(process.cwd(), "projects");

function getUserProjectsDir(userId: string): string {
  const sanitized = userId.replace(/[^a-zA-Z0-9_-]/g, "_");
  return path.join(PROJECTS_BASE, sanitized);
}

function validateProjectPath(base: string, ...segments: string[]): string | null {
  const resolved = path.resolve(base, ...segments);
  if (!resolved.startsWith(base)) return null;
  return resolved;
}

function sanitizeProjectName(name: string): string | null {
  if (!name || /[\/\\\.\.]/g.test(name) || name.includes("..")) return null;
  const sanitized = name.replace(/[^a-zA-Z0-9_-]/g, "");
  return sanitized || null;
}

export function registerChatRoutes(app: Express): void {
  app.get("/api/agent/models", (_req: Request, res: Response) => {
    const hfAvailable = !!process.env.HF_API_KEY;
    const groqAvailable = !!process.env.GROQ_API_KEY;
    const openRouterAvailable = !!(process.env.OPENROUTER_API_KEY || process.env.AI_INTEGRATIONS_OPENROUTER_KEY);

    const modelsWithAvailability = AVAILABLE_MODELS.map((m) => {
      let available = true;
      if (m.provider === "HuggingFace") available = hfAvailable;
      else if (m.provider.includes("Groq")) available = groqAvailable;
      else if (m.provider === "OpenRouter") available = openRouterAvailable;
      return { ...m, available };
    });
    res.json(modelsWithAvailability);
  });

  app.get("/api/agent/registry", isAuthenticated, (_req: Request, res: Response) => {
    const iceAgent = AGENT_REGISTRY.find(a => a.isCore);
    res.json({
      chief: iceAgent ? {
        id: iceAgent.id,
        name: iceAgent.name,
        nameAr: iceAgent.nameAr,
        role: iceAgent.role,
        roleAr: iceAgent.roleAr,
        primaryModel: iceAgent.primaryModel,
        toolCount: ALL_TOOLS.length,
        icon: iceAgent.icon,
      } : null,
      agents: AGENT_REGISTRY.filter(a => !a.isCore).map(a => ({
        id: a.id,
        name: a.name,
        nameAr: a.nameAr,
        role: a.role,
        roleAr: a.roleAr,
        primaryModel: a.primaryModel,
        specialties: a.specialties,
        icon: a.icon,
        toolCount: a.toolSubset?.length || 0,
      })),
      totalAgents: AGENT_REGISTRY.length,
    });
  });

  app.get("/api/projects", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const userId = (req as any).user?.claims?.sub;
      if (!userId) return res.status(401).json({ error: "Unauthorized" });
      const userDir = getUserProjectsDir(userId);
      await fs.mkdir(userDir, { recursive: true });
      const entries = await fs.readdir(userDir, { withFileTypes: true });
      const projects = [];

      for (const entry of entries) {
        if (!entry.isDirectory()) continue;
        const projPath = path.join(userDir, entry.name);
        const subEntries = await fs.readdir(projPath, { withFileTypes: true });
        const fileCount = subEntries.filter(e => e.isFile()).length;
        const dirCount = subEntries.filter(e => e.isDirectory()).length;

        let description = "";
        let createdAt = "";
        let template = "";
        try {
          const readme = await fs.readFile(path.join(projPath, "README.md"), "utf-8");
          const lines = readme.split("\n");
          description = lines.find(l => l.trim() && !l.startsWith("#"))?.trim() || "";
          const createdLine = lines.find(l => l.startsWith("Created:"));
          if (createdLine) createdAt = createdLine.replace("Created:", "").trim();
          const templateLine = lines.find(l => l.startsWith("Template:"));
          if (templateLine) template = templateLine.replace("Template:", "").trim();
        } catch {}

        const zipExists = await fs.access(path.join(userDir, `${entry.name}.zip`)).then(() => true).catch(() => false);

        projects.push({
          name: entry.name,
          description,
          template,
          createdAt,
          fileCount,
          dirCount,
          hasZip: zipExists,
          downloadUrl: zipExists ? `/api/projects/${entry.name}/download` : null,
        });
      }

      res.json(projects);
    } catch (error) {
      slog(String(error), "projects", "error");
      res.status(500).json({ error: "Failed to list projects" });
    }
  });

  app.post("/api/projects/create", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const userId = (req as any).user?.claims?.sub;
      if (!userId) return res.status(401).json({ error: "Unauthorized" });
      const { name, template, description } = req.body;
      if (!name || typeof name !== "string") return res.status(400).json({ error: "Project name required" });

      const sanitized = name.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 50);
      if (!sanitized) return res.status(400).json({ error: "Invalid project name" });

      const ALLOWED_TEMPLATES = ["empty", "html", "node", "react", "python", "game-html", "api", "fullstack", "dashboard", "ecommerce", "mobile-pwa", "ai-ml", "mobile-native", "system-tool"];
      const selectedTemplate = template || "empty";
      if (!ALLOWED_TEMPLATES.includes(selectedTemplate)) return res.status(400).json({ error: "Invalid template" });

      const userDir = getUserProjectsDir(userId);
      const result = await createProject(sanitized, selectedTemplate, description || "", userDir);

      if (!result.success) {
        return res.status(400).json({ error: result.error || "Failed to create project" });
      }

      res.json({ success: true, name: sanitized, template: template || "empty", output: result.output });
    } catch (error: any) {
      slog(String(error), "projects", "error");
      res.status(500).json({ error: error.message || "Failed to create project" });
    }
  });

  app.get("/api/showcase", async (_req: Request, res: Response) => {
    try {
      await fs.mkdir(PROJECTS_BASE, { recursive: true });
      const userDirs = await fs.readdir(PROJECTS_BASE, { withFileTypes: true });
      const allProjects: any[] = [];

      for (const userDir of userDirs) {
        if (!userDir.isDirectory()) continue;
        const userPath = path.join(PROJECTS_BASE, userDir.name);
        const entries = await fs.readdir(userPath, { withFileTypes: true });

        for (const entry of entries) {
          if (!entry.isDirectory()) continue;
          const projPath = path.join(userPath, entry.name);
          let description = "";
          let createdAt = "";
          let template = "";
          try {
            const readme = await fs.readFile(path.join(projPath, "README.md"), "utf-8");
            const lines = readme.split("\n");
            description = lines.find(l => l.trim() && !l.startsWith("#"))?.trim() || "";
            const createdLine = lines.find(l => l.startsWith("Created:"));
            if (createdLine) createdAt = createdLine.replace("Created:", "").trim();
            const templateLine = lines.find(l => l.startsWith("Template:"));
            if (templateLine) template = templateLine.replace("Template:", "").trim();
          } catch {}

          const subEntries = await fs.readdir(projPath, { withFileTypes: true });
          allProjects.push({
            name: entry.name,
            description,
            template,
            createdAt,
            fileCount: subEntries.filter(e => e.isFile()).length,
            dirCount: subEntries.filter(e => e.isDirectory()).length,
            author: userDir.name.slice(0, 8),
          });
        }
      }

      res.json(allProjects);
    } catch {
      res.json([]);
    }
  });

  app.get("/api/projects/:name/download", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const userId = (req as any).user?.claims?.sub;
      if (!userId) return res.status(401).json({ error: "Unauthorized" });
      const name = sanitizeProjectName(req.params.name as string);
      if (!name) return res.status(400).json({ error: "Invalid project name" });
      const userDir = getUserProjectsDir(userId);
      const zipPath = validateProjectPath(userDir, `${name}.zip`);
      if (!zipPath) return res.status(403).json({ error: "Access denied" });

      await fs.access(zipPath);
      res.setHeader("Content-Type", "application/zip");
      res.setHeader("Content-Disposition", `attachment; filename="${name}.zip"`);
      const { createReadStream } = await import("fs");
      createReadStream(zipPath).pipe(res);
    } catch {
      res.status(404).json({ error: "Project ZIP not found. Ask Infinity to package it first." });
    }
  });

  app.delete("/api/projects/:name", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const userId = (req as any).user?.claims?.sub;
      if (!userId) return res.status(401).json({ error: "Unauthorized" });
      const name = sanitizeProjectName(req.params.name as string);
      if (!name) return res.status(400).json({ error: "Invalid project name" });
      const userDir = getUserProjectsDir(userId);
      const projPath = validateProjectPath(userDir, name);
      if (!projPath) return res.status(403).json({ error: "Access denied" });
      await fs.rm(projPath, { recursive: true, force: true });
      const zipPath = path.join(userDir, `${name}.zip`);
      await fs.rm(zipPath, { force: true }).catch(() => {});
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to delete project" });
    }
  });

  app.get("/api/projects/:name/files", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const userId = (req as any).user?.claims?.sub;
      if (!userId) return res.status(401).json({ error: "Unauthorized" });
      const name = sanitizeProjectName(req.params.name as string);
      if (!name) return res.status(400).json({ error: "Invalid project name" });
      const userDir = getUserProjectsDir(userId);
      const projPath = validateProjectPath(userDir, name);
      if (!projPath) return res.status(403).json({ error: "Access denied" });

      const getTree = async (dir: string, prefix: string = ""): Promise<any[]> => {
        const entries = await fs.readdir(dir, { withFileTypes: true });
        const result: any[] = [];
        for (const entry of entries) {
          if (entry.name === "node_modules" || entry.name === ".git" || entry.name === "__pycache__") continue;
          const relPath = prefix ? `${prefix}/${entry.name}` : entry.name;
          if (entry.isDirectory()) {
            const children = await getTree(path.join(dir, entry.name), relPath);
            result.push({ name: entry.name, path: relPath, type: "dir", children });
          } else {
            const stats = await fs.stat(path.join(dir, entry.name));
            result.push({ name: entry.name, path: relPath, type: "file", size: stats.size });
          }
        }
        return result;
      }

      const tree = await getTree(projPath);
      res.json(tree);
    } catch {
      res.status(404).json({ error: "Project not found" });
    }
  });

  app.get("/api/projects/:name/file", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const userId = (req as any).user?.claims?.sub;
      if (!userId) return res.status(401).json({ error: "Unauthorized" });
      const name = sanitizeProjectName(req.params.name as string);
      if (!name) return res.status(400).json({ error: "Invalid project name" });
      const userDir = getUserProjectsDir(userId);
      const filePath = (req.query.path as string) || "";
      const fullPath = validateProjectPath(userDir, name, filePath);
      if (!fullPath) return res.status(403).json({ error: "Access denied" });
      const content = await fs.readFile(fullPath, "utf-8");
      res.json({ path: filePath, content });
    } catch {
      res.status(404).json({ error: "File not found" });
    }
  });

  app.post("/api/projects/:name/deploy-files", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const userId = (req as any).user?.claims?.sub;
      if (!userId) return res.status(401).json({ error: "Unauthorized" });
      const name = sanitizeProjectName(req.params.name as string);
      if (!name) return res.status(400).json({ error: "Invalid project name" });
      const userDir = getUserProjectsDir(userId);
      const projPath = validateProjectPath(userDir, name);
      if (!projPath) return res.status(403).json({ error: "Access denied" });

      const { generateDeployFiles } = await import("./tools");
      const result = await generateDeployFiles(name, userDir);
      res.json(result);
    } catch (error) {
      res.status(500).json({ error: "Failed to generate deploy files" });
    }
  });

  app.get("/api/projects/:name/asset", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const userId = (req as any).user?.claims?.sub;
      if (!userId) return res.status(401).json({ error: "Unauthorized" });
      const name = sanitizeProjectName(req.params.name as string);
      if (!name) return res.status(400).json({ error: "Invalid project name" });
      const userDir = getUserProjectsDir(userId);

      const reqPath = (req.query.path as string) || "index.html";
      const fullPath = validateProjectPath(userDir, name, reqPath);
      if (!fullPath) return res.status(403).json({ error: "Access denied" });

      try {
        await fs.access(fullPath);
      } catch {
        return res.status(404).json({ error: "File not found" });
      }

      const ext = path.extname(fullPath).toLowerCase();
      const mimeTypes: Record<string, string> = {
        ".html": "text/html", ".css": "text/css", ".js": "application/javascript",
        ".jsx": "application/javascript", ".json": "application/json",
        ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg",
        ".gif": "image/gif", ".svg": "image/svg+xml", ".ico": "image/x-icon",
        ".woff": "font/woff", ".woff2": "font/woff2", ".ttf": "font/ttf",
        ".mp3": "audio/mpeg", ".mp4": "video/mp4", ".webp": "image/webp",
      };

      const contentType = mimeTypes[ext] || "application/octet-stream";
      res.setHeader("Content-Type", contentType);
      const { createReadStream } = await import("fs");
      const stream = createReadStream(fullPath);
      stream.on("error", () => {
        if (!res.headersSent) res.status(500).json({ error: "Read error" });
      });
      stream.pipe(res);
    } catch {
      res.status(404).json({ error: "File not found" });
    }
  });

  app.get("/api/projects/:name/preview", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const userId = (req as any).user?.claims?.sub;
      if (!userId) return res.status(401).json({ error: "Unauthorized" });
      const name = sanitizeProjectName(req.params.name as string);
      if (!name) return res.status(400).json({ error: "Invalid project name" });
      const userDir = getUserProjectsDir(userId);
      const projPath = validateProjectPath(userDir, name);
      if (!projPath) return res.status(403).json({ error: "Access denied" });

      const assetBase = `/api/projects/${name}/asset?path=`;

      const rewriteHtml = (html: string, subdir: string = "") => {
        const prefix = subdir ? `${subdir}/` : "";
        return html.replace(/(href|src)="(?!http|\/\/|data:|#)([^"]+)"/g, (_match, attr, val) => {
          const assetPath = val.startsWith("/") ? val.slice(1) : `${prefix}${val}`;
          return `${attr}="${assetBase}${encodeURIComponent(assetPath)}"`;
        });
      };

      const indexPath = path.join(projPath, "index.html");
      try {
        await fs.access(indexPath);
        let html = await fs.readFile(indexPath, "utf-8");
        html = rewriteHtml(html);
        res.setHeader("Content-Type", "text/html");
        res.send(html);
      } catch {
        const entries = await fs.readdir(projPath, { withFileTypes: true });
        const clientDir = entries.find(e => e.isDirectory() && e.name === "client");
        if (clientDir) {
          const clientIndex = path.join(projPath, "client", "index.html");
          try {
            await fs.access(clientIndex);
            let html = await fs.readFile(clientIndex, "utf-8");
            html = rewriteHtml(html, "client");
            res.setHeader("Content-Type", "text/html");
            res.send(html);
          } catch {
            res.status(404).json({ error: "No index.html found" });
          }
        } else {
          res.status(404).json({ error: "No index.html found. This project may need to be built first." });
        }
      }
    } catch {
      res.status(404).json({ error: "Project not found" });
    }
  });

  app.get("/api/conversations", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const userId = (req as any).user?.claims?.sub;
      const convs = await chatStorage.getAllConversations(userId);
      res.json(convs);
    } catch (error) {
      slog(String(error), "conversations", "error");
      res.status(500).json({ error: "Failed to fetch conversations" });
    }
  });

  app.get("/api/conversations/:id", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const id = parseInt(req.params.id as string);
      const userId = (req as any).user?.claims?.sub;
      const conversation = await chatStorage.getConversation(id);
      if (!conversation || (conversation.userId && conversation.userId !== userId)) {
        return res.status(404).json({ error: "Conversation not found" });
      }
      const msgList = await chatStorage.getMessagesByConversation(id);
      res.json({ ...conversation, messages: msgList });
    } catch (error) {
      slog(String(error), "conversations", "error");
      res.status(500).json({ error: "Failed to fetch conversation" });
    }
  });

  app.post("/api/conversations", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const { title } = req.body;
      const userId = (req as any).user?.claims?.sub;
      const conversation = await chatStorage.createConversation(title || "New Chat", userId);
      res.status(201).json(conversation);
    } catch (error) {
      slog(String(error), "conversations", "error");
      res.status(500).json({ error: "Failed to create conversation" });
    }
  });

  app.delete("/api/conversations/:id", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const id = parseInt(req.params.id as string);
      const userId = (req as any).user?.claims?.sub;
      const conversation = await chatStorage.getConversation(id);
      if (!conversation || (conversation.userId && conversation.userId !== userId)) {
        return res.status(404).json({ error: "Conversation not found" });
      }
      await chatStorage.deleteConversation(id);
      res.status(204).send();
    } catch (error) {
      slog(String(error), "conversations", "error");
      res.status(500).json({ error: "Failed to delete conversation" });
    }
  });

  app.post("/api/conversations/:id/messages", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const conversationId = parseInt(req.params.id as string);
      const userId = (req as any).user?.claims?.sub;
      const conv = await chatStorage.getConversation(conversationId);
      if (!conv || (conv.userId && conv.userId !== userId)) {
        return res.status(404).json({ error: "Conversation not found" });
      }
      const { content, model: requestedModel, imageData } = req.body;

      if (!content || typeof content !== "string") {
        return res.status(400).json({ error: "Message content is required" });
      }

      const isAutoMode = !requestedModel || requestedModel === "auto";
      
      const isComplex = isAutoMode && classifyComplexity(content);
      let orchestrationPlan: OrchestrationPlan | null = null;
      
      let model = isAutoMode ? autoSelectModel(content, !!imageData) : requestedModel;

      await chatStorage.createMessage(conversationId, "user", content, "text");

      const MESSAGE_THRESHOLD = 30;
      const RECENT_MESSAGES_LIMIT = 20;
      const messageCount = await chatStorage.getMessageCount(conversationId);

      let contextMessages: { role: string; content: string }[] = [];
      let memoryContext = "";

      const userSummaries = userId ? await chatStorage.getUserSummaries(userId, 10) : [];
      if (userSummaries.length > 0) {
        memoryContext += "\n\n## LONG-TERM MEMORY (Previous Conversations)\n";
        for (const s of userSummaries) {
          if (s.conversationId === conversationId) continue;
          memoryContext += `- [Conv #${s.conversationId}] ${s.summary}\n`;
          if (s.keyTopics && s.keyTopics.length > 0) {
            memoryContext += `  Topics: ${s.keyTopics.join(", ")}\n`;
          }
        }
      }

      const recentActions = userId ? await chatStorage.getActionLogs(userId, 20) : [];
      if (recentActions.length > 0) {
        memoryContext += "\n\n## RECENT ACTIONS LOG\n";
        for (const a of recentActions.slice(0, 10)) {
          memoryContext += `- [${a.actionType}] ${a.description}`;
          if (a.toolName) memoryContext += ` (tool: ${a.toolName})`;
          if (a.filesAffected && a.filesAffected.length > 0) memoryContext += ` files: ${a.filesAffected.join(", ")}`;
          memoryContext += "\n";
        }
      }

      try {
        const [latestEvolution, knowledgeCount, recentHealing] = await Promise.all([
          db.select().from(evolutionRecords).orderBy(desc(evolutionRecords.createdAt)).limit(3),
          db.select({ count: sql<number>`count(*)` }).from(knowledgeNodes),
          db.select().from(healingRecords).orderBy(desc(healingRecords.createdAt)).limit(5),
        ]);

        if (latestEvolution.length > 0) {
          const latestGen = Math.max(...latestEvolution.map(e => e.generation));
          memoryContext += `\n\n## SELF-EVOLUTION STATUS (Generation ${latestGen})\n`;
          memoryContext += `You have evolved ${latestEvolution.length} times. Latest improvements:\n`;
          for (const e of latestEvolution.slice(0, 2)) {
            memoryContext += `- [Gen ${e.generation}/${e.domain}] ${e.capabilityGain || e.improvement.slice(0, 100)}\n`;
          }
          memoryContext += `Use self_evolve tool to analyze performance and evolve further.\n`;
        }

        const knCount = Number(knowledgeCount[0]?.count || 0);
        if (knCount > 0) {
          memoryContext += `\n\n## KNOWLEDGE FRONTIER\n`;
          memoryContext += `Your knowledge graph contains ${knCount} nodes. Use recall_knowledge to search and learn_knowledge to grow it.\n`;
          memoryContext += `You are a learning entity — save important discoveries, user preferences, and insights to your knowledge graph.\n`;
        }

        if (recentHealing.length > 0) {
          const healedCount = recentHealing.filter(h => h.outcome === "healed").length;
          memoryContext += `\n\n## HEALING SYSTEM\n`;
          memoryContext += `Recent self-healing: ${healedCount}/${recentHealing.length} errors autonomously healed.\n`;
          const latestRule = recentHealing.find(h => h.preventionRule);
          if (latestRule) {
            memoryContext += `Latest prevention rule: ${latestRule.preventionRule}\n`;
          }
          memoryContext += `Use self_heal tool when encountering errors for autonomous diagnosis and recovery.\n`;
        }
      } catch (ctxErr) {
        // Non-critical: evolution/knowledge context injection failed silently
      }

      if (messageCount > MESSAGE_THRESHOLD) {
        const convSummaries = await chatStorage.getSummaries(conversationId);
        const recentMessages = await chatStorage.getRecentMessages(conversationId, RECENT_MESSAGES_LIMIT);

        if (convSummaries.length > 0) {
          memoryContext += "\n\n## CONVERSATION HISTORY SUMMARY\n";
          for (const s of convSummaries) {
            memoryContext += `${s.summary}\n`;
          }
        }

        contextMessages = recentMessages
          .filter(m => m.role === "user" || m.role === "assistant")
          .map(m => ({ role: m.role, content: m.content }));

        const unsummarizedStart = convSummaries.length > 0
          ? parseInt(convSummaries[convSummaries.length - 1].messageRange.split("-")[1] || "0") + 1
          : 0;
        const allMsgs = await chatStorage.getMessagesByConversation(conversationId);
        const needsSummary = allMsgs.length - RECENT_MESSAGES_LIMIT > unsummarizedStart;

        if (needsSummary && allMsgs.length > MESSAGE_THRESHOLD) {
          const toSummarize = allMsgs.slice(unsummarizedStart, allMsgs.length - RECENT_MESSAGES_LIMIT);
          if (toSummarize.length >= 10) {
            const summaryText = toSummarize
              .filter(m => m.role === "user" || m.role === "assistant")
              .map(m => `${m.role}: ${m.content.slice(0, 200)}`)
              .join("\n");

            const toolsUsed = toSummarize
              .filter(m => m.toolCalls && Array.isArray(m.toolCalls) && (m.toolCalls as any[]).length > 0)
              .flatMap(m => (m.toolCalls as any[]).map((tc: any) => tc.tool || tc.function?.name).filter(Boolean));

            const topics = toSummarize
              .filter(m => m.role === "user")
              .map(m => m.content.slice(0, 50))
              .slice(0, 5);

            try {
              const summaryResponse = await groqClient.chat.completions.create({
                model: "moonshotai/kimi-k2-instruct",
                messages: [
                  { role: "system", content: "Summarize this conversation in 2-3 sentences. Capture key topics, decisions, and actions taken. Respond in the same language as the conversation." },
                  { role: "user", content: summaryText.slice(0, 4000) },
                ],
                max_tokens: 300,
              });
              const summaryContent = summaryResponse.choices[0]?.message?.content || "Conversation segment";
              await chatStorage.createSummary({
                conversationId,
                userId: userId || undefined,
                summary: summaryContent,
                messageRange: `${unsummarizedStart}-${allMsgs.length - RECENT_MESSAGES_LIMIT}`,
                messageCount: toSummarize.length,
                keyTopics: topics,
                toolsUsed: Array.from(new Set(toolsUsed)),
              });
            } catch (sumErr) {
              slog(String(sumErr), "summary", "warn");
            }
          }
        }
      } else {
        const allMsgs = await chatStorage.getMessagesByConversation(conversationId);
        contextMessages = allMsgs
          .filter(m => m.role === "user" || m.role === "assistant")
          .map(m => ({ role: m.role, content: m.content }));
      }

      const hasArabic = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/.test(content);
      const langHint = hasArabic ? "\n\n## ACTIVE LANGUAGE: ARABIC\nThe user is writing in Arabic. You MUST respond ENTIRELY in Arabic (العربية). Every word of your response must be in Arabic except for code, technical terms, file names, and tool names." : "";
      let ragContext = "";
      try {
        const { ragEngine } = await import("../../rag-engine");
        const ragResults = await ragEngine.search(content, 3);
        if (ragResults.length > 0) {
          ragContext = ragEngine.buildContext(ragResults);
        }
      } catch (err) {
        slog(String(err), "rag", "warn");
      }

      let ownerPersona = "";
      try {
        if (userId) {
          const authUser = await authStorage.getUser(userId);
          if (authUser?.isAdmin) {
            ownerPersona = ICE_OWNER_PERSONA;
            slog("Owner persona activated for admin user", "chat", "info");
          }
        }
      } catch (authErr) {
        slog(`Owner persona check failed: ${authErr}`, "chat", "warn");
      }

      const systemPrompt = ICE_GOVERNANCE_PROMPT + ownerPersona + langHint + memoryContext + ragContext;

      const chatMessages: OpenAI.Chat.Completions.ChatCompletionMessageParam[] = [
        { role: "system", content: systemPrompt },
      ];

      for (const m of contextMessages) {
        chatMessages.push({
          role: m.role as "user" | "assistant",
          content: m.content,
        });
      }

      if (imageData) {
        const lastMsg = chatMessages[chatMessages.length - 1];
        if (lastMsg && lastMsg.role === "user") {
          chatMessages[chatMessages.length - 1] = {
            role: "user",
            content: [
              { type: "text", text: content },
              { type: "image_url", image_url: { url: imageData } },
            ],
          };
        }
      }

      res.setHeader("Content-Type", "text/event-stream");
      res.setHeader("Cache-Control", "no-cache");
      res.setHeader("Connection", "keep-alive");

      if (isComplex && isAutoMode) {
        const hasArabicContent = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/.test(content);
        orchestrationPlan = await decomposeTask(content, groqClient, hasArabicContent);
        
        if (orchestrationPlan.isComplex && orchestrationPlan.subtasks.length > 1) {
          const selectedAgent = getWorkerAgent(orchestrationPlan!.subtasks[0].agentId);
          model = selectedAgent.primaryModel;
          
          const iceInfo = AGENT_REGISTRY.find(a => a.isCore);
          res.write(`data: ${JSON.stringify({
            type: "orchestration",
            event: "plan",
            chief: iceInfo ? { name: iceInfo.name, nameAr: iceInfo.nameAr, icon: iceInfo.icon, toolCount: ALL_TOOLS.length } : null,
            strategy: orchestrationPlan.strategy,
            totalSubtasks: orchestrationPlan.subtasks.length,
            subtasks: orchestrationPlan.subtasks.map(s => ({
              id: s.id,
              description: s.description,
              agent: s.agentId,
              agentName: AGENT_REGISTRY.find(a => a.id === s.agentId)?.name || s.agentId,
              agentNameAr: AGENT_REGISTRY.find(a => a.id === s.agentId)?.nameAr || s.agentId,
              icon: AGENT_REGISTRY.find(a => a.id === s.agentId)?.icon || "bot",
              model: s.model,
            })),
            agents: AGENT_REGISTRY.filter(a => !a.isCore).map(a => ({ id: a.id, name: a.name, nameAr: a.nameAr, icon: a.icon })),
          })}\n\n`);
          
          const subtaskInstructions = orchestrationPlan.subtasks
            .map(s => `${s.id}. [${s.agentId.toUpperCase()}] ${s.description}`)
            .join("\n");
          
          chatMessages.push({
            role: "user",
            content: `${content}\n\n[ICE ORCHESTRATION PLAN]\nExecute these subtasks in order:\n${subtaskInstructions}\n\nYou are ICE, orchestrating Infinity's sub-agents. Execute all subtasks using available tools. For each subtask, announce which Infinity sub-agent role you are performing.`,
          } as any);
          
          chatMessages.pop();
        }
      }

      let fullResponse = "";
      const allToolCalls: any[] = [];
      const allToolResults: any[] = [];
      let toolRound = 0;
      let currentSubtaskIdx = 0;
      let totalPromptTokens = 0;
      let totalCompletionTokens = 0;
      let totalTokens = 0;
      const workflowSteps: { step: string; stepAr: string; status: string; detail?: string; timestamp: number }[] = [];

      const emitStep = (step: string, stepAr: string, status: string, detail?: string) => {
        const entry = { step, stepAr, status, detail, timestamp: Date.now() };
        workflowSteps.push(entry);
        res.write(`data: ${JSON.stringify({ type: "workflow_step", ...entry })}\n\n`);
      };

      emitStep("analyze", "تحليل الطلب", "done", content.slice(0, 80));
      if (orchestrationPlan?.isComplex) {
        emitStep("orchestrate", "تخطيط المهام", "done", orchestrationPlan.strategy);
      }
      emitStep("model_select", "اختيار النموذج", "done", model.split("/").pop()?.replace(":free", ""));

      while (toolRound < MAX_TOOL_ROUNDS) {
        toolRound++;
        
        if (orchestrationPlan?.isComplex && orchestrationPlan.subtasks.length > 1) {
          const subtask = orchestrationPlan.subtasks[currentSubtaskIdx];
          if (subtask && subtask.status === "pending") {
            subtask.status = "running";
            const agentProfile = getWorkerAgent(subtask.agentId);
            model = agentProfile.primaryModel;
            
            res.write(`data: ${JSON.stringify({
              type: "orchestration",
              event: "subtask_start",
              subtaskId: subtask.id,
              subtaskDesc: subtask.description,
              agent: agentProfile.id,
              agentName: agentProfile.name,
              agentNameAr: agentProfile.nameAr,
              model: model,
              progress: `${currentSubtaskIdx + 1}/${orchestrationPlan.subtasks.length}`,
            })}\n\n`);
          }
        }

        const modelInfo = AVAILABLE_MODELS.find(m => m.id === model);
        const modelProvider = getModelProvider(model);

        let iceRetryResult: { response: any; provider: string; model: string } | null = null;

        if (modelProvider !== "groq" && modelProvider !== "local") {
          iceRetryResult = await tryDirectProviderCall(model, chatMessages, 8192, modelInfo?.tools ? TOOL_DEFINITIONS : undefined);
        }

        if (!iceRetryResult) {
          iceRetryResult = await smartCallWithRetry(chatMessages, {
            groqModels: [
              ...(modelProvider === "groq" ? [model] : []),
              "moonshotai/kimi-k2-instruct",
              "meta-llama/llama-4-scout-17b-16e-instruct",
              "openai/gpt-oss-120b",
              "llama-3.1-8b-instant",
            ].filter((v, i, a) => a.indexOf(v) === i),
            maxRetries: 6,
            backoffMs: [3000, 6000, 12000, 25000, 50000, 80000],
            tools: modelInfo?.tools ? TOOL_DEFINITIONS : undefined,
            maxTokens: 8192,
            onRetry: (attempt, retryModel, waitMs) => {
              res.write(`data: ${JSON.stringify({ type: "status", status: `Retrying (${attempt}/6)... waiting ${Math.round(waitMs/1000)}s`, model: retryModel })}\n\n`);
            },
          });
        }

        if (!iceRetryResult) {
          const errMsg = "All AI models are temporarily busy. Please try again in a moment.";
          emitStep("error", "فشل الاتصال بالنموذج", "done", errMsg);
          res.write(`data: ${JSON.stringify({ type: "token", content: errMsg })}\n\n`);
          res.write(`data: ${JSON.stringify({ type: "done", tokenUsage: { promptTokens: 0, completionTokens: 0, totalTokens: 0 }, workflowSteps })}\n\n`);
          fullResponse = errMsg;
          await chatStorage.createMessage(conversationId, "assistant", fullResponse, "text");
          res.end();
          return;
        }

        const response = iceRetryResult.response;
        if (iceRetryResult.model !== model) {
          slog(`Model ${model} failed, succeeded with ${iceRetryResult.model}`, "ice", "warn");
          model = iceRetryResult.model;
        }

        if (response.usage) {
          totalPromptTokens += response.usage.prompt_tokens || 0;
          totalCompletionTokens += response.usage.completion_tokens || 0;
          totalTokens += response.usage.total_tokens || 0;
          const usageTokens = response.usage.total_tokens || 0;
          trackDailyTokens(usageTokens, userId, model);
          const dailyStats = getDailyTokenTotal(userId);
          res.write(`data: ${JSON.stringify({ type: "token_usage", promptTokens: response.usage.prompt_tokens || 0, completionTokens: response.usage.completion_tokens || 0, totalTokens: response.usage.total_tokens || 0, dailyTotal: dailyStats.dailyTotal, dailyCost: dailyStats.dailyCost })}\n\n`);
        }

        const choice = response.choices[0];
        if (!choice) break;

        const message = choice.message;

        if (message.content) {
          if (toolRound === 1 && !fullResponse) {
            emitStep("generate", "توليد الرد", "running");
          }
          fullResponse += message.content;
          res.write(`data: ${JSON.stringify({ type: "token", content: message.content })}\n\n`);
        }

        if (message.tool_calls && message.tool_calls.length > 0) {
          chatMessages.push({
            role: "assistant",
            content: message.content || null,
            tool_calls: message.tool_calls,
          } as any);

          for (const toolCall of message.tool_calls) {
            const fn = (toolCall as any).function;
            const fnName = fn.name;
            let fnArgs: Record<string, any> = {};
            try {
              fnArgs = JSON.parse(fn.arguments);
            } catch {}

            emitStep("tool_exec", `تنفيذ أداة: ${fnName}`, "running", JSON.stringify(fnArgs).slice(0, 100));

            res.write(`data: ${JSON.stringify({
              type: "tool_call",
              tool: fnName,
              args: fnArgs,
              id: toolCall.id,
              round: toolRound,
              maxRounds: MAX_TOOL_ROUNDS,
            })}\n\n`);

            allToolCalls.push({ id: toolCall.id, tool: fnName, args: fnArgs });

            const result = await executeTool(fnName, fnArgs, userId);

            res.write(`data: ${JSON.stringify({
              type: "tool_result",
              tool: fnName,
              result,
              id: toolCall.id,
            })}\n\n`);

            allToolResults.push({ id: toolCall.id, tool: fnName, result });

            chatStorage.createActionLog({
              userId: userId || undefined,
              conversationId,
              actionType: "tool_execution",
              description: `Executed ${fnName}`,
              toolName: fnName,
              input: fnArgs,
              output: typeof result === "object" ? result : { result },
              status: (result as any)?.error ? "failed" : "completed",
              filesAffected: fnArgs.path ? [fnArgs.path] : fnArgs.file_path ? [fnArgs.file_path] : [],
            }).catch(err => slog(String(err), "action-log", "warn"));

            chatMessages.push({
              role: "tool",
              tool_call_id: toolCall.id,
              content: JSON.stringify(result),
            } as any);
          }

          if (orchestrationPlan?.isComplex && orchestrationPlan.subtasks.length > 1) {
            const currentSub = orchestrationPlan.subtasks[currentSubtaskIdx];
            if (currentSub) {
              currentSub.status = "done";
              res.write(`data: ${JSON.stringify({
                type: "orchestration",
                event: "subtask_done",
                subtaskId: currentSub.id,
                agent: currentSub.agentId,
              })}\n\n`);
              
              currentSubtaskIdx++;
              if (currentSubtaskIdx < orchestrationPlan.subtasks.length) {
                const nextSub = orchestrationPlan.subtasks[currentSubtaskIdx];
                const nextAgent = getWorkerAgent(nextSub.agentId);
                model = nextAgent.primaryModel;
              }
            }
          }

          continue;
        }

        break;
      }

      if (!fullResponse.trim() && allToolCalls.length === 0) {
        const emptyMsg = "لم يتم استلام رد من النموذج. يرجى المحاولة مرة أخرى.";
        slog(`EMPTY_MODEL_RESPONSE for conversation ${conversationId}`, "ice", "warn");
        res.write(`data: ${JSON.stringify({ type: "token", content: emptyMsg })}\n\n`);
        fullResponse = emptyMsg;
      }

      const messageType = allToolCalls.length > 0 ? "tool_use" : "text";
      await chatStorage.createMessage(
        conversationId,
        "assistant",
        fullResponse,
        messageType,
        allToolCalls,
        allToolResults
      );

      const orchestrationSummary = orchestrationPlan?.isComplex ? {
        orchestrated: true,
        strategy: orchestrationPlan.strategy,
        totalAgents: Array.from(new Set(orchestrationPlan.subtasks.map(s => s.agentId))).length,
        agentsUsed: Array.from(new Set(orchestrationPlan.subtasks.map(s => s.agentId))).map(id => {
          const a = AGENT_REGISTRY.find(ag => ag.id === id);
          return { id, name: a?.name, nameAr: a?.nameAr };
        }),
        subtasksCompleted: orchestrationPlan.subtasks.filter(s => s.status === "done").length,
        totalSubtasks: orchestrationPlan.subtasks.length,
        modelsUsed: Array.from(new Set(orchestrationPlan.subtasks.map(s => s.model))),
      } : null;

      chatStorage.createActionLog({
        userId: userId || undefined,
        conversationId,
        actionType: "conversation",
        description: orchestrationSummary 
          ? `Orchestrated response (${orchestrationSummary.totalAgents} agents, ${allToolCalls.length} tools, ${orchestrationSummary.modelsUsed.length} models)`
          : `Response generated (${allToolCalls.length} tools used)`,
        status: "completed",
      }).catch(err => slog(String(err), "action-log", "warn"));

      emitStep("generate", "توليد الرد", "done");
      emitStep("complete", "اكتمل", "done");

      const finalSteps: typeof workflowSteps = [];
      const seenSteps = new Map<string, number>();
      for (const ws of workflowSteps) {
        const key = ws.step === "tool_exec" ? `${ws.step}_${ws.detail}` : ws.step;
        const existingIdx = seenSteps.get(key);
        if (existingIdx !== undefined) {
          finalSteps[existingIdx] = ws;
        } else {
          seenSteps.set(key, finalSteps.length);
          finalSteps.push(ws);
        }
      }

      res.write(`data: ${JSON.stringify({ 
        type: "done", 
        toolCalls: allToolCalls.length, 
        model, 
        autoSelected: isAutoMode,
        orchestration: orchestrationSummary,
        tokenUsage: {
          promptTokens: totalPromptTokens,
          completionTokens: totalCompletionTokens,
          totalTokens: totalTokens,
        },
        workflowSteps: finalSteps,
      })}\n\n`);
      res.end();
    } catch (error: any) {
      slog(String(error), "agent", "error");
      if (res.headersSent) {
        res.write(`data: ${JSON.stringify({ type: "error", error: error.message || "Agent error" })}\n\n`);
        res.end();
      } else {
        res.status(500).json({ error: error.message || "Failed to process message" });
      }
    }
  });

  app.get("/api/memory/summaries", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const userId = (req as any).user?.claims?.sub;
      if (!userId) return res.status(401).json({ error: "Unauthorized" });
      const summaries = await chatStorage.getUserSummaries(userId, 50);
      res.json(summaries);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.get("/api/memory/actions", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const userId = (req as any).user?.claims?.sub;
      if (!userId) return res.status(401).json({ error: "Unauthorized" });
      const logs = await chatStorage.getActionLogs(userId, 100);
      res.json(logs);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.get("/api/memory/actions/:conversationId", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const userId = (req as any).user?.claims?.sub;
      const conversationId = parseInt(req.params.conversationId as string);
      const conv = await chatStorage.getConversation(conversationId);
      if (!conv || (conv.userId && conv.userId !== userId)) {
        return res.status(404).json({ error: "Conversation not found" });
      }
      const logs = await chatStorage.getActionLogsByConversation(conversationId);
      res.json(logs);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.get("/api/project-reports", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const userId = (req as any).user?.claims?.sub;
      const isAdmin = (req as any).user?.isAdmin;
      const promising = req.query.promising === "true";
      const reports = await chatStorage.getProjectReports(
        isAdmin ? { isPromising: promising || undefined } : { userId }
      );
      res.json(reports);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.get("/api/project-reports/promising", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const reports = await chatStorage.getProjectReports({ isPromising: true });
      res.json(reports);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.patch("/api/project-reports/:id", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const { sponsorshipStatus, adminNotes } = req.body;
      await chatStorage.updateProjectReport(req.params.id as string, { sponsorshipStatus, adminNotes });
      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.get("/api/tts/voices", (_req: Request, res: Response) => {
    const allVoices: Record<string, { id: string; name: string; gender: string; pitch: number; rate: number; style: string; provider: string }[]> = {};
    for (const [locale, voices] of Object.entries(ALL_VOICES)) {
      allVoices[locale] = voices.filter(v => v.gender === "female");
    }
    res.json(allVoices);
  });

  async function elevenLabsTTS(text: string, voiceId: string): Promise<Buffer | null> {
    const apiKey = process.env.ELEVENLABS_API_KEY;
    if (!apiKey) return null;

    try {
      const elRes = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`, {
        method: "POST",
        headers: {
          "xi-api-key": apiKey,
          "Content-Type": "application/json",
          "Accept": "audio/mpeg",
        },
        body: JSON.stringify({
          text,
          model_id: "eleven_multilingual_v2",
          voice_settings: { stability: 0.5, similarity_boost: 0.75, style: 0.0, use_speaker_boost: true },
        }),
      });

      if (!elRes.ok) {
        const errText = await elRes.text().catch(() => "Unknown error");
        slog(`Error ${elRes.status}: ${errText}`, "tts-elevenlabs", "error");
        return null;
      }

      const buffer = Buffer.from(await elRes.arrayBuffer());
      if (buffer.length < 100) return null;
      slog(`Generated ${buffer.length} bytes with voice ${voiceId}`, "tts-elevenlabs");
      return buffer;
    } catch (err: any) {
      slog(`Exception: ${err?.message}`, "tts-elevenlabs", "error");
      return null;
    }
  }

  async function groqTTS(text: string, voice: string, model: string): Promise<Buffer | null> {
    const result = await groqTTSWithFormat(text, voice, model);
    return result ? result.buffer : null;
  }

  async function groqTTSWithFormat(text: string, voice: string, model: string): Promise<{ buffer: Buffer; mimeType: string } | null> {
    const groqKey = process.env.GROQ_API_KEY;
    if (!groqKey) return null;

    for (const fmt of ["mp3", "wav"] as const) {
      try {
        const groqRes = await fetch("https://api.groq.com/openai/v1/audio/speech", {
          method: "POST",
          headers: {
            "Authorization": `Bearer ${groqKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ model, input: text, voice, response_format: fmt }),
        });

        if (!groqRes.ok) {
          const errText = await groqRes.text().catch(() => "Unknown error");
          slog(`Error ${groqRes.status} (fmt=${fmt}): ${errText}`, "tts-groq", "error");
          if (fmt === "mp3") continue;
          return null;
        }

        const buffer = Buffer.from(await groqRes.arrayBuffer());
        if (buffer.length < 100) {
          if (fmt === "mp3") continue;
          return null;
        }
        const mimeType = fmt === "mp3" ? "audio/mpeg" : "audio/wav";
        slog(`Generated ${buffer.length} bytes (${fmt}) with voice ${voice}`, "tts-groq");
        return { buffer, mimeType };
      } catch (err: any) {
        slog(`Exception (fmt=${fmt}): ${err?.message}`, "tts-groq", "error");
        if (fmt === "mp3") continue;
        return null;
      }
    }
    return null;
  }


  app.get("/api/tts", async (req: Request, res: Response) => {
    try {
      const text = req.query.text as string;
      if (!text) return res.status(400).json({ error: "Text is required" });

      const cleanText = text.slice(0, 1500).trim();
      if (!cleanText) return res.status(400).json({ error: "Empty text" });

      slog(`Generating speech for ${cleanText.length} chars`, "tts");

      const requestedVoice = (req.query.voice as string) || "";

      const allValidVoices = ARABIC_VOICES.filter(v => v.gender === "female");
      const voiceDef = allValidVoices.find(v => v.id === requestedVoice) || allValidVoices[0];

      slog(`voice=${voiceDef.id}, provider=${voiceDef.provider}, lang=ar`, "tts");

      let audioBuffer: Buffer | null = null;
      let contentType = "audio/wav";
      let providerUsed = "groq";

      if (voiceDef.provider === "elevenlabs" && voiceDef.elevenLabsId) {
        audioBuffer = await elevenLabsTTS(cleanText, voiceDef.elevenLabsId);
        if (audioBuffer) {
          contentType = "audio/mpeg";
          providerUsed = "elevenlabs";
        }
      }

      if (!audioBuffer) {
        const groqModel = "playai-tts-arabic";
        const fallbackVoice = voiceDef.provider === "groq"
          ? (voiceDef.groqVoice || "Tamam-PlayAI")
          : "Tamam-PlayAI";
        const groqResult = await groqTTSWithFormat(cleanText, fallbackVoice, groqModel);
        if (groqResult) {
          audioBuffer = groqResult.buffer;
          contentType = groqResult.mimeType;
        }
        providerUsed = "groq";
      }

      if (!audioBuffer) {
        return res.status(500).json({ error: "TTS failed — both providers unavailable" });
      }

      const voiceLabel = `${voiceDef.name} (${providerUsed})`;

      slog(`Success: ${audioBuffer.length} bytes via ${voiceLabel}`, "tts");
      res.setHeader("Content-Type", contentType);
      res.setHeader("Content-Length", audioBuffer.length);
      res.setHeader("Cache-Control", "public, max-age=3600");
      res.setHeader("X-Voice-Name", encodeURIComponent(voiceLabel));
      res.setHeader("X-Voice-Provider", providerUsed);
      res.send(audioBuffer);
    } catch (error: any) {
      slog(String(error?.message || error), "tts", "error");
      res.status(500).json({ error: "TTS generation failed" });
    }
  });

  app.post("/api/builder/generate", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const userId = (req as any).user?.claims?.sub;
      if (!userId) return res.status(401).json({ error: "Unauthorized" });

      const { prompt, template, projectName, phase } = req.body;
      if (!prompt || typeof prompt !== "string") {
        return res.status(400).json({ error: "Prompt is required" });
      }

      const userDir = getUserProjectsDir(userId);
      await fs.mkdir(userDir, { recursive: true });

      res.setHeader("Content-Type", "text/event-stream");
      res.setHeader("Cache-Control", "no-cache");
      res.setHeader("Connection", "keep-alive");

      const selectedTemplate = template || "empty";
      const safeName = (projectName || "my-project").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 50) || "my-project";

      let systemPrompt: string;
      let userMessage: string;

      if (phase === "plan") {
        systemPrompt = ICE_GOVERNANCE_PROMPT + `

## PLANNING MODE — ACTIVE
You are analyzing a project description and creating a detailed, actionable build plan. Do NOT use any tools — just analyze and plan.

CRITICAL LANGUAGE RULE: You MUST detect the language of the user's project description. If the description contains ANY Arabic text, you MUST respond ENTIRELY in Arabic. If the description is in English, respond in English. This is MANDATORY.

Your output must be a numbered list of concrete steps to build the project. Each step should describe what will be created (files, components, features). Be specific — mention actual filenames, technologies, and features.

Format: Return ONLY the numbered plan steps, nothing else. No introduction, no conclusion.`;

        const promptHasArabic = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/.test(prompt);
        userMessage = `Create a detailed build plan for this project:

Description: ${prompt}
Template: ${selectedTemplate}
Project Name: ${safeName}

${promptHasArabic ? "مهم: الوصف بالعربية — يجب أن تكون خطة البناء بالكامل باللغة العربية." : "List the specific steps to build this project, including what files will be created, what technologies will be used, and what features will be implemented."}`;
      } else {
        systemPrompt = ICE_GOVERNANCE_PROMPT + `

## BUILDER MODE — ACTIVE
You are in PROJECT BUILDER mode. Build the project completely using your tools.

CRITICAL RULES:
1. Use create_project FIRST with template "${selectedTemplate}" and name "${safeName}"
2. Then you MUST use write_file for EVERY source file. This is the most important step. Write COMPLETE code for each file.
3. Call write_file separately for each file — index.html, styles.css, script.js, app.js, etc.
4. The path for write_file must start with the project directory: ${userDir}/${safeName}/
5. Use install_packages if needed
6. Build EVERYTHING — complete HTML, CSS, JS, backend, configs
7. Every file must be complete — NO placeholders, NO TODOs, NO "// ..."
8. After building, use package_project to create a downloadable ZIP
9. Be thorough — build a REAL, WORKING project

IMPORTANT: You MUST call write_file multiple times to create all project files. The create_project tool only creates a scaffold — YOU must write the actual code using write_file for each file.

The user's project description: ${prompt}`;

        const buildPromptHasArabic = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/.test(prompt);
        userMessage = `Build this project NOW. Use your tools to create it completely:

Project: ${safeName}
Template: ${selectedTemplate}  
Description: ${prompt}

MANDATORY STEPS:
1. First call create_project to scaffold the project
2. Then call write_file for EACH source file (index.html, styles.css, app.js, etc.) with complete production code
3. Finally call package_project to create a ZIP

${buildPromptHasArabic ? "مهم: اكتب التعليقات والنصوص في الكود باللغة العربية." : "Start immediately with create_project, then write_file for each file."}`;
      }

      const model = phase === "plan" ? "moonshotai/kimi-k2-instruct" : "moonshotai/kimi-k2-instruct";

      const chatMessages: OpenAI.Chat.Completions.ChatCompletionMessageParam[] = [
        { role: "system", content: systemPrompt },
        { role: "user", content: userMessage },
      ];

      let fullResponse = "";
      let toolRound = 0;
      const maxRounds = phase === "plan" ? 1 : MAX_TOOL_ROUNDS;

      while (toolRound < maxRounds) {
        toolRound++;

        const builderModels = [
          "moonshotai/kimi-k2-instruct",
          "meta-llama/llama-4-scout-17b-16e-instruct",
          "openai/gpt-oss-120b",
          "llama-3.1-8b-instant",
        ];

        const retryResult = await smartCallWithRetry(chatMessages, {
          groqModels: builderModels,
          maxRetries: 6,
          backoffMs: [3000, 6000, 12000, 25000, 50000, 80000],
          tools: phase !== "plan" ? TOOL_DEFINITIONS : undefined,
          maxTokens: 8192,
          onRetry: (attempt, retryModel, waitMs) => {
            res.write(`data: ${JSON.stringify({ type: "status", status: `Retrying (${attempt}/6)... waiting ${Math.round(waitMs/1000)}s`, model: retryModel })}\n\n`);
          },
        });

        if (!retryResult) {
          res.write(`data: ${JSON.stringify({ type: "error", error: "All AI models are temporarily busy. Please try again in a few minutes." })}\n\n`);
          res.end();
          return;
        }

        const response = retryResult.response;

        const choice = response.choices[0];
        if (!choice) break;
        const message = choice.message;

        if (message.content) {
          fullResponse += message.content;
          res.write(`data: ${JSON.stringify({ type: "token", content: message.content })}\n\n`);
        }

        if (message.tool_calls && message.tool_calls.length > 0) {
          chatMessages.push({
            role: "assistant",
            content: message.content || null,
            tool_calls: message.tool_calls,
          } as any);

          for (const toolCall of message.tool_calls) {
            const fn = (toolCall as any).function;
            const fnName = fn.name;
            let fnArgs: Record<string, any> = {};
            try { fnArgs = JSON.parse(fn.arguments); } catch {}

            res.write(`data: ${JSON.stringify({
              type: "tool_call",
              tool: fnName,
              args: fnArgs,
              id: toolCall.id,
              round: toolRound,
              maxRounds,
            })}\n\n`);

            const result = await executeTool(fnName, fnArgs, userId);

            res.write(`data: ${JSON.stringify({
              type: "tool_result",
              tool: fnName,
              result,
              id: toolCall.id,
            })}\n\n`);

            chatStorage.createActionLog({
              userId,
              actionType: "builder_tool",
              description: `Builder: ${fnName} for project ${safeName}`,
              toolName: fnName,
              input: fnArgs,
              output: typeof result === "object" ? result : { result },
              status: (result as any)?.error ? "failed" : "completed",
              filesAffected: fnArgs.path ? [fnArgs.path] : fnArgs.file_path ? [fnArgs.file_path] : [],
            }).catch(() => {});

            chatMessages.push({
              role: "tool",
              tool_call_id: toolCall.id,
              content: JSON.stringify(result),
            } as any);
          }

          const usedTools = message.tool_calls.map((tc: any) => tc.function?.name);
          const hasWriteFile = usedTools.includes("write_file");
          
          if (!hasWriteFile && toolRound <= 2 && phase !== "plan") {
            chatMessages.push({
              role: "user",
              content: "IMPORTANT: You have NOT yet used write_file to create any source files. You MUST use write_file now to create each source file (index.html, styles.css, app.js, etc.) with complete production code. The project scaffold is ready — now write the actual files.",
            } as any);
          }

          continue;
        }

        break;
      }

      try {
        await packageProject(safeName, userDir);
      } catch (e) {}

      res.write(`data: ${JSON.stringify({ type: "done", projectName: safeName })}\n\n`);
      res.end();
    } catch (error: any) {
      slog(String(error), "builder", "error");
      if (res.headersSent) {
        res.write(`data: ${JSON.stringify({ type: "error", error: error.message || "Builder error" })}\n\n`);
        res.end();
      } else {
        res.status(500).json({ error: error.message || "Failed to generate project" });
      }
    }
  });

  app.post("/api/agent/execute-tool", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const { tool, args } = req.body;
      if (!tool) {
        return res.status(400).json({ error: "Tool name is required" });
      }
      const userId = (req as any).user?.claims?.sub;
      const result = await executeTool(tool, args || {}, userId);
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.get("/api/agent/tools", (_req: Request, res: Response) => {
    res.json(TOOL_DEFINITIONS.map(t => ({
      name: t.function.name,
      description: t.function.description,
      parameters: t.function.parameters,
    })));
  });
}

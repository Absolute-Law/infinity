import OpenAI from "openai";

const OPENROUTER_FREE_SUFFIX = ":free";

const ALLOWED_FREE_OPENROUTER_MODELS = new Set([
  "meta-llama/llama-3.3-70b-instruct:free",
  "deepseek/deepseek-r1-0528:free",
  "qwen/qwen3-coder:free",
  "mistralai/mistral-small-3.1-24b-instruct:free",
  "google/gemma-3-27b-it:free",
  "nousresearch/hermes-3-llama-3.1-405b:free",
  "qwen/qwen3-235b-a22b-thinking-2507:free",
  "openai/gpt-oss-120b:free",
  "nvidia/nemotron-nano-9b-v2:free",
  "meta-llama/llama-3.2-3b-instruct:free",
]);

const GROQ_FREE_MODELS = new Set([
  "moonshotai/kimi-k2-instruct",
  "moonshotai/kimi-k2-instruct-0905",
  "meta-llama/llama-4-scout-17b-16e-instruct",
  "meta-llama/llama-4-maverick-17b-128e-instruct",
  "openai/gpt-oss-120b",
  "openai/gpt-oss-20b",
  "qwen/qwen3-32b",
  "mistralai/mistral-small-3.1-24b-instruct",
  "llama-3.1-8b-instant",
  "allam-2-7b",
  "meta-llama/llama-3.1-8b-instant",
  "compound-ai/rag-v1",
]);

export function isModelFree(model: string, provider: "groq" | "openrouter" | "google" | "huggingface" | "local"): boolean {
  switch (provider) {
    case "groq":
      return GROQ_FREE_MODELS.has(model);
    case "openrouter":
      return ALLOWED_FREE_OPENROUTER_MODELS.has(model);
    case "google":
    case "huggingface":
    case "local":
      return true;
    default:
      return false;
  }
}

export function enforceFreeSuffix(model: string): string {
  if (model.endsWith(OPENROUTER_FREE_SUFFIX)) return model;
  return model + OPENROUTER_FREE_SUFFIX;
}

function enforceModelGuard(params: any): void {
  if (!params?.model) return;
  
  if (!params.model.endsWith(OPENROUTER_FREE_SUFFIX)) {
    console.warn(`[CostGuard] BLOCKED paid model on OpenRouter: ${params.model} → adding :free`);
    params.model = params.model + OPENROUTER_FREE_SUFFIX;
  }
  
  if (!ALLOWED_FREE_OPENROUTER_MODELS.has(params.model)) {
    const fallback = "meta-llama/llama-3.3-70b-instruct:free";
    console.warn(`[CostGuard] Model ${params.model} not in allowlist → using ${fallback}`);
    params.model = fallback;
  }
}

export function createSafeOpenRouterClient(): OpenAI | null {
  const apiKey = process.env.AI_INTEGRATIONS_OPENROUTER_API_KEY;
  const baseURL = process.env.AI_INTEGRATIONS_OPENROUTER_BASE_URL;
  if (!apiKey || !baseURL) return null;

  const client = new OpenAI({ baseURL, apiKey });

  const origChatCreate = client.chat.completions.create.bind(client.chat.completions);
  (client.chat.completions as any).create = function(params: any, ...args: any[]) {
    if (!checkDailyLimit()) {
      throw new Error("[CostGuard] Daily API call limit reached");
    }
    enforceModelGuard(params);
    return origChatCreate(params, ...args);
  };

  if ((client as any).embeddings) {
    const origEmbeddings = (client as any).embeddings.create?.bind((client as any).embeddings);
    if (origEmbeddings) {
      (client as any).embeddings.create = function(params: any, ...args: any[]) {
        console.error(`[CostGuard] BLOCKED embeddings call on OpenRouter`);
        throw new Error("[CostGuard] Embeddings blocked on OpenRouter - use free provider");
      };
    }
  }

  if ((client as any).images) {
    const origImages = (client as any).images.generate?.bind((client as any).images);
    if (origImages) {
      (client as any).images.generate = function(params: any, ...args: any[]) {
        console.error(`[CostGuard] BLOCKED image generation on OpenRouter`);
        throw new Error("[CostGuard] Image generation blocked on OpenRouter");
      };
    }
  }

  return client;
}

let totalCallsToday = 0;
let lastResetDate = new Date().toDateString();
const DAILY_CALL_LIMIT = 5000;

export function checkDailyLimit(): boolean {
  const today = new Date().toDateString();
  if (today !== lastResetDate) {
    totalCallsToday = 0;
    lastResetDate = today;
  }
  totalCallsToday++;
  if (totalCallsToday > DAILY_CALL_LIMIT) {
    console.error(`[CostGuard] Daily API call limit reached (${DAILY_CALL_LIMIT}). Blocking further calls.`);
    return false;
  }
  return true;
}

export function getCostGuardStatus(): {
  dailyCalls: number;
  dailyLimit: number;
  limitReached: boolean;
  resetDate: string;
  allowedModels: string[];
} {
  return {
    dailyCalls: totalCallsToday,
    dailyLimit: DAILY_CALL_LIMIT,
    limitReached: totalCallsToday >= DAILY_CALL_LIMIT,
    resetDate: lastResetDate,
    allowedModels: Array.from(ALLOWED_FREE_OPENROUTER_MODELS),
  };
}

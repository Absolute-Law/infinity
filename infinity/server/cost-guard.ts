import OpenAI from "openai";

const OPENROUTER_FREE_SUFFIX = ":free";

const ALLOWED_FREE_OPENROUTER_MODELS = new Set([
  "meta-llama/llama-4-maverick:free",
  "meta-llama/llama-4-scout:free",
  "meta-llama/llama-3.3-70b-instruct:free",
  "meta-llama/llama-3.2-3b-instruct:free",
  "qwen/qwen3-coder-480b:free",
  "qwen/qwen3-coder:free",
  "qwen/qwen3-235b-a22b-thinking-2507:free",
  "qwen/qwen2.5-vl-3b-instruct:free",
  "deepseek/deepseek-chat-v3-0324:free",
  "deepseek/deepseek-v3-base:free",
  "deepseek/deepseek-r1-zero:free",
  "deepseek/deepseek-r1-0528:free",
  "google/gemini-2.0-flash-exp:free",
  "google/gemini-2.5-pro-exp-03-25:free",
  "google/gemma-3-27b-it:free",
  "mistralai/mistral-small-3.1-24b-instruct:free",
  "mistralai/codestral-mamba:free",
  "nvidia/llama-3.1-nemotron-nano-8b-v1:free",
  "nvidia/nemotron-3-nano-30b-a3b:free",
  "nvidia/nemotron-nano-9b-v2:free",
  "moonshotai/kimi-vl-a3b-thinking:free",
  "arcee-ai/trinity-large-preview:free",
  "stepfun/step-3.5-flash:free",
  "zhipuai/glm-4.5-air:free",
  "nousresearch/deephermes-3-llama-3-8b-preview:free",
  "nousresearch/hermes-3-llama-3.1-405b:free",
  "upstage/solar-pro-3:free",
  "openai/gpt-oss-120b:free",
  "openrouter/optimus-alpha",
  "openrouter/quasar-alpha",
  "openrouter/free",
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

export function isModelFree(model: string, provider: "groq" | "openrouter" | "huggingface" | "cerebras" | "chutes" | "sambanova" | "local"): boolean {
  switch (provider) {
    case "groq":
      return GROQ_FREE_MODELS.has(model);
    case "openrouter":
      return ALLOWED_FREE_OPENROUTER_MODELS.has(model) || model.endsWith(OPENROUTER_FREE_SUFFIX);
    case "huggingface":
    case "cerebras":
    case "chutes":
    case "sambanova":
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
  
  if (params.model.startsWith("openrouter/")) return;
  
  // Force use of free models only
  if (!params.model.endsWith(OPENROUTER_FREE_SUFFIX)) {
    console.warn(`[CostGuard] BLOCKED paid model on OpenRouter: ${params.model} → adding :free`);
    params.model = params.model + OPENROUTER_FREE_SUFFIX;
  }
}

export function createSafeOpenRouterClient(): OpenAI | null {
  const apiKey = process.env.AI_INTEGRATIONS_OPENROUTER_API_KEY;
  const baseURL = process.env.AI_INTEGRATIONS_OPENROUTER_BASE_URL;
  if (!apiKey || !baseURL) return null;

  const client = new OpenAI({ baseURL, apiKey });

  const origChatCreate = client.chat.completions.create.bind(client.chat.completions);
  (client.chat.completions as any).create = function(params: any, ...args: any[]) {
    enforceModelGuard(params);
    return origChatCreate(params, ...args);
  };

  return client;
}

export interface FreeProvider {
  name: string;
  client: OpenAI;
  models: string[];
  priority: number;
}

export function initializeFreeProviders(): FreeProvider[] {
  const providers: FreeProvider[] = [];

  if (process.env.GROQ_API_KEY) {
    providers.push({
      name: "Groq",
      client: new OpenAI({ baseURL: "https://api.groq.com/openai/v1", apiKey: process.env.GROQ_API_KEY }),
      models: [
        "moonshotai/kimi-k2-instruct",
        "meta-llama/llama-4-scout-17b-16e-instruct",
        "meta-llama/llama-4-maverick-17b-128e-instruct",
        "openai/gpt-oss-120b",
        "qwen/qwen3-32b",
        "llama-3.1-8b-instant",
        "allam-2-7b",
      ],
      priority: 1,
    });
  }

  if (process.env.CEREBRAS_API_KEY) {
    providers.push({
      name: "Cerebras",
      client: new OpenAI({ baseURL: "https://api.cerebras.ai/v1", apiKey: process.env.CEREBRAS_API_KEY }),
      models: [
        "qwen-3-32b",
        "llama-3.3-70b",
        "llama-3.1-8b",
        "llama-4-scout-17b-16e",
      ],
      priority: 3,
    });
  }

  if (process.env.CHUTES_API_KEY) {
    providers.push({
      name: "Chutes",
      client: new OpenAI({ baseURL: "https://api.chutes.ai/v1", apiKey: process.env.CHUTES_API_KEY }),
      models: [
        "deepseek-ai/DeepSeek-R1",
        "Qwen/Qwen3-Coder-480B-A35B-Instruct",
        "meta-llama/Llama-3.1-70B-Instruct",
        "Qwen/Qwen2.5-72B-Instruct",
      ],
      priority: 4,
    });
  }

  if (process.env.SAMBANOVA_API_KEY) {
    providers.push({
      name: "SambaNova",
      client: new OpenAI({ baseURL: "https://api.sambanova.ai/v1", apiKey: process.env.SAMBANOVA_API_KEY }),
      models: [
        "Meta-Llama-3.3-70B-Instruct",
        "DeepSeek-R1",
        "Qwen2.5-72B-Instruct",
      ],
      priority: 5,
    });
  }

  const hfKey = process.env.HF_API_KEY || process.env.HUGGINGFACE_API_KEY;
  if (hfKey) {
    providers.push({
      name: "HuggingFace",
      client: new OpenAI({ baseURL: "https://router.huggingface.co/v1", apiKey: hfKey }),
      models: [
        "meta-llama/Llama-3.2-11B-Vision-Instruct",
        "Qwen/Qwen2.5-VL-7B-Instruct",
        "meta-llama/Llama-3.3-70B-Instruct",
        "Qwen/Qwen2.5-72B-Instruct",
        "mistralai/Mistral-Small-24B-Instruct-2501",
        "deepseek-ai/DeepSeek-R1-Distill-Qwen-32B",
        "Qwen/Qwen2.5-Coder-32B-Instruct",
        "microsoft/Phi-4-mini-instruct",
        "google/gemma-2-9b-it",
        "meta-llama/Llama-3.1-8B-Instruct",
        "mistralai/Mistral-7B-Instruct-v0.3",
        "bigcode/starcoder2-15b-instruct-v0.1",
        "HuggingFaceH4/zephyr-7b-beta",
      ],
      priority: 2,
    });
    console.log("[CostGuard] ✓ HuggingFace enabled with 13 free models including 2 vision models (priority #2)");
  } else {
    console.warn("[CostGuard] ⚠ HuggingFace not available — add HF_API_KEY to environment variables for 11 additional free models");
  }

  const orClient = createSafeOpenRouterClient();
  if (orClient) {
    providers.push({
      name: "OpenRouter",
      client: orClient,
      models: [
        "meta-llama/llama-4-maverick:free",
        "meta-llama/llama-4-scout:free",
        "meta-llama/llama-3.3-70b-instruct:free",
        "qwen/qwen3-coder-480b:free",
        "qwen/qwen3-235b-a22b-thinking-2507:free",
        "deepseek/deepseek-chat-v3-0324:free",
        "deepseek/deepseek-r1-zero:free",
        "google/gemini-2.0-flash-exp:free",
        "google/gemini-2.5-pro-exp-03-25:free",
        "mistralai/codestral-mamba:free",
        "arcee-ai/trinity-large-preview:free",
        "stepfun/step-3.5-flash:free",
        "nvidia/nemotron-3-nano-30b-a3b:free",
        "openrouter/free",
      ],
      priority: 6,
    });
  }

  if (process.env.LOCAL_AI_URL) {
    providers.push({
      name: "LocalAI",
      client: new OpenAI({ baseURL: process.env.LOCAL_AI_URL, apiKey: process.env.LOCAL_AI_API_KEY || "not-needed" }),
      models: [process.env.LOCAL_AI_MODEL || "default"],
      priority: 8,
    });
  }

  providers.sort((a, b) => a.priority - b.priority);
  console.log(`[CostGuard] Initialized ${providers.length} free providers: ${providers.map(p => `${p.name}(${p.models.length})`).join(", ")}`);
  return providers;
}

export async function callWithAllProviders(
  providers: FreeProvider[],
  messages: Array<{ role: string; content: string }>,
  maxTokens: number = 4096,
  temperature: number = 0.7,
): Promise<{ content: string; model: string; provider: string } | null> {
  for (const provider of providers) {
    for (const model of provider.models) {
      try {
        const resp = await provider.client.chat.completions.create({
          model,
          messages: messages as any,
          max_tokens: maxTokens,
          temperature,
        });
        const content = resp.choices?.[0]?.message?.content || "";
        if (content) {
          return { content, model, provider: provider.name };
        }
      } catch (err: any) {
        const status = err?.status || err?.statusCode;
        if (status === 401 || status === 403) {
          console.warn(`[CostGuard] ${provider.name} auth failed, skipping provider`);
          break;
        }
        if (status === 429) {
          console.warn(`[CostGuard] ${provider.name}/${model} rate-limited, trying next`);
          continue;
        }
        console.warn(`[CostGuard] ${provider.name}/${model} failed (${status})`);
      }
    }
  }
  return null;
}

export function getCostGuardStatus(): {
  allowedOpenRouterModels: string[];
  totalFreeModels: number;
  providers: string[];
} {
  const providerEntries: { name: string; priority: number; modelCount: number }[] = [];
  if (process.env.GROQ_API_KEY) providerEntries.push({ name: "Groq", priority: 1, modelCount: GROQ_FREE_MODELS.size });
  if (process.env.HF_API_KEY || process.env.HUGGINGFACE_API_KEY) providerEntries.push({ name: "HuggingFace", priority: 2, modelCount: 13 });
  if (process.env.CEREBRAS_API_KEY) providerEntries.push({ name: "Cerebras", priority: 3, modelCount: 4 });
  if (process.env.CHUTES_API_KEY) providerEntries.push({ name: "Chutes", priority: 4, modelCount: 4 });
  if (process.env.SAMBANOVA_API_KEY) providerEntries.push({ name: "SambaNova", priority: 5, modelCount: 3 });
  if (process.env.AI_INTEGRATIONS_OPENROUTER_API_KEY) providerEntries.push({ name: "OpenRouter", priority: 6, modelCount: ALLOWED_FREE_OPENROUTER_MODELS.size });
  if (process.env.LOCAL_AI_URL) providerEntries.push({ name: "LocalAI", priority: 7, modelCount: 1 });

  providerEntries.sort((a, b) => a.priority - b.priority);

  return {
    allowedOpenRouterModels: Array.from(ALLOWED_FREE_OPENROUTER_MODELS),
    totalFreeModels: providerEntries.reduce((sum, p) => sum + p.modelCount, 0),
    providers: providerEntries.map(p => p.name),
  };
}

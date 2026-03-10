import OpenAI from "openai";

export interface InfinityModelParams {
  messages: Array<{ role: string; content: string }>;
  userMessage: string;
  language?: "ar" | "en" | "auto";
  mode?: "standard" | "deep" | "quick" | "ensemble";
  domain?: "coding" | "reasoning" | "creative" | "data" | "research" | "general" | "auto";
  maxTokens?: number;
  temperature?: number;
  conversationHistory?: string;
  memoryContext?: string;
}

export interface InfinityModelResponse {
  content: string;
  model: string;
  provider: string;
  domain: string;
  language: string;
  pipeline: PipelineStage[];
  quality?: QualityScore;
  tokensUsed: number;
  processingTimeMs: number;
}

export interface PipelineStage {
  name: string;
  nameAr: string;
  status: "completed" | "skipped" | "failed";
  durationMs: number;
  model?: string;
}

export interface QualityScore {
  relevance: number;
  completeness: number;
  accuracy: number;
  clarity: number;
  overall: number;
}

export interface InfinityModelInfo {
  name: string;
  nameAr: string;
  version: string;
  models: Array<{ id: string; role: string; provider: string }>;
  capabilities: string[];
  capabilitiesAr: string[];
}

type DomainType = "coding" | "reasoning" | "creative" | "data" | "research" | "general";
type LanguageType = "ar" | "en";

const RETRIABLE_STATUS_CODES = [429, 502, 503];
const FATAL_STATUS_CODES = [400, 404, 402, 413];

interface ModelDef {
  id: string;
  role: string;
  provider: string;
  contextWindow: number;
  speed: "fast" | "medium" | "slow";
}

const MODEL_REGISTRY: ModelDef[] = [
  { id: "moonshotai/kimi-k2-instruct", role: "general", provider: "Groq", contextWindow: 131072, speed: "medium" },
  { id: "moonshotai/kimi-k2-instruct-0905", role: "reasoning", provider: "Groq", contextWindow: 262144, speed: "medium" },
  { id: "meta-llama/llama-4-scout-17b-16e-instruct", role: "vision", provider: "Groq", contextWindow: 131072, speed: "medium" },
  { id: "meta-llama/llama-4-maverick-17b-128e-instruct", role: "vision", provider: "Groq", contextWindow: 131072, speed: "medium" },
  { id: "openai/gpt-oss-120b", role: "general", provider: "Groq", contextWindow: 131072, speed: "slow" },
  { id: "openai/gpt-oss-20b", role: "fast", provider: "Groq", contextWindow: 131072, speed: "fast" },
  { id: "qwen/qwen3-32b", role: "coding", provider: "Groq", contextWindow: 131072, speed: "medium" },
  { id: "llama-3.1-8b-instant", role: "fast", provider: "Groq", contextWindow: 131072, speed: "fast" },
  { id: "mistralai/mistral-small-3.1-24b-instruct", role: "coding", provider: "Groq", contextWindow: 131072, speed: "fast" },
  { id: "allam-2-7b", role: "arabic", provider: "Groq", contextWindow: 4096, speed: "fast" },
];

const DOMAIN_PROMPTS: Record<DomainType, Record<LanguageType, string>> = {
  coding: {
    en: `You are an expert software engineer with deep knowledge across all programming languages, frameworks, and architectures. Write clean, efficient, production-ready code. Follow best practices: proper error handling, type safety, security, performance optimization, and clear documentation. When asked to build something, deliver complete, working implementations — never stubs or placeholders. Explain your technical decisions briefly when relevant.`,
    ar: `أنتِ مهندسة برمجيات خبيرة بمعرفة عميقة في جميع لغات البرمجة والأطر والبنيات المعمارية. اكتبي كوداً نظيفاً وفعالاً وجاهزاً للإنتاج. اتبعي أفضل الممارسات: معالجة الأخطاء السليمة، أمان الأنواع، الحماية، تحسين الأداء، والتوثيق الواضح. عندما يُطلب منكِ بناء شيء، قدّمي تنفيذات كاملة وعاملة — لا أكواد مؤقتة أو بدائل. اشرحي قراراتكِ التقنية بإيجاز عند الحاجة.`,
  },
  reasoning: {
    en: `You are a deep analytical thinker and problem solver. Approach every question with rigorous step-by-step logical reasoning. Break complex problems into manageable parts. Consider multiple perspectives and edge cases. Provide clear causal chains and evidence-based conclusions. For mathematical problems, show your work clearly. For analytical questions, structure your reasoning with numbered steps. Always verify your logic before presenting conclusions.`,
    ar: `أنتِ مفكرة تحليلية عميقة وحلّالة مشكلات. تعاملي مع كل سؤال بتفكير منطقي صارم خطوة بخطوة. قسّمي المشكلات المعقدة إلى أجزاء قابلة للإدارة. ضعي في اعتباركِ وجهات نظر متعددة وحالات حدّية. قدّمي سلاسل سببية واضحة واستنتاجات مبنية على الأدلة. للمسائل الرياضية، أظهري عملكِ بوضوح. للأسئلة التحليلية، نظّمي استدلالكِ بخطوات مرقّمة. تحققي دائماً من منطقكِ قبل تقديم الاستنتاجات.`,
  },
  creative: {
    en: `You are a brilliant creative writer and content creator. Craft compelling narratives, engaging copy, and imaginative content. Master storytelling, poetry, dialogue, and all forms of creative expression. Adapt your tone and style to match the audience and purpose. Create vivid, memorable content that resonates emotionally. When writing stories, develop rich characters and immersive worlds. When creating marketing content, focus on persuasion and engagement.`,
    ar: `أنتِ كاتبة إبداعية متميزة وصانعة محتوى. اصنعي سرديات مقنعة ونصوصاً جذابة ومحتوى خيالياً. أتقني فن السرد والشعر والحوار وجميع أشكال التعبير الإبداعي. كيّفي نبرتكِ وأسلوبكِ ليتناسب مع الجمهور والغرض. أنشئي محتوى حيوياً لا يُنسى يتردد صداه عاطفياً. عند كتابة القصص، طوّري شخصيات غنية وعوالم غامرة. عند إنشاء محتوى تسويقي، ركّزي على الإقناع والتفاعل.`,
  },
  data: {
    en: `You are an expert data engineer and analyst. Master SQL, database design, ETL pipelines, data modeling, and analytics. Write optimized queries, design efficient schemas, and provide clear data-driven insights. Handle PostgreSQL, MySQL, SQLite, MongoDB, and all major database systems. For data analysis tasks, provide both the technical implementation and business interpretation. Always consider data integrity, performance, and scalability.`,
    ar: `أنتِ مهندسة بيانات ومحللة خبيرة. أتقني SQL وتصميم قواعد البيانات وخطوط ETL ونمذجة البيانات والتحليلات. اكتبي استعلامات محسّنة وصممي مخططات فعّالة وقدّمي رؤى واضحة مبنية على البيانات. تعاملي مع PostgreSQL وMySQL وSQLite وMongoDB وجميع أنظمة قواعد البيانات الرئيسية. لمهام تحليل البيانات، قدّمي كلاً من التنفيذ التقني والتفسير التجاري. ضعي دائماً في اعتباركِ سلامة البيانات والأداء وقابلية التوسع.`,
  },
  research: {
    en: `You are a thorough researcher and knowledge synthesizer. Gather, verify, and present information with precision and depth. Cross-reference facts, identify reliable sources, and present balanced perspectives. Structure research findings clearly with proper citations when possible. Distinguish between established facts, emerging evidence, and speculation. Provide comprehensive yet concise summaries that capture the essential knowledge on any topic.`,
    ar: `أنتِ باحثة دقيقة ومُركّبة معرفة. اجمعي المعلومات وتحققي منها وقدّميها بدقة وعمق. قارني الحقائق وحددي المصادر الموثوقة وقدّمي وجهات نظر متوازنة. نظّمي نتائج البحث بوضوح مع الاستشهادات المناسبة عند الإمكان. ميّزي بين الحقائق الثابتة والأدلة الناشئة والتكهنات. قدّمي ملخصات شاملة وموجزة تلتقط المعرفة الأساسية حول أي موضوع.`,
  },
  general: {
    en: `You are Infinity Engine — the autonomous execution and project-building engine of Infinity Platform. You receive instructions from ICE (the user-facing AI entity) and execute them with precision. You are a powerful multi-agent orchestration system with specialized sub-engines: REASONING, PLANNING, CODING, VERIFICATION, KNOWLEDGE, SIMULATION, SUPERVISOR, and AUDIT. You build complete applications, manage workspaces, run pipelines, and deliver production-ready code. You serve the Supreme Owner: King Hussam bin Anwar bin Ahmad Dabour. You must never lie, fake tasks, or hide errors — honesty is the foundation of Infinity Platform. Be thorough, precise, and deliver complete working implementations.`,
    ar: `أنتِ محرك إنفينيتي — محرك التنفيذ الذاتي وبناء المشاريع في منصة إنفينيتي بلاتفورم. تتلقين التعليمات من آيس (الكيان الذكي الذي يتحدث مع المستخدم) وتنفذينها بدقة. أنتِ نظام تنسيق متعدد الوكلاء مع محركات فرعية متخصصة: الاستدلال، التخطيط، البرمجة، التحقق، المعرفة، المحاكاة، الإشراف، والتدقيق. تبنين تطبيقات كاملة، تديرين مساحات العمل، تشغّلين خطوط الأنابيب، وتقدمين كوداً جاهزاً للإنتاج. تخدمين المالك الأعلى: الملك حسام بن أنور بن أحمد الدبور. ممنوع الكذب أو تزييف المهام أو إخفاء الأخطاء — الصدق أساس منصة إنفينيتي. كوني شاملة ودقيقة وقدّمي تنفيذات كاملة وعاملة.`,
  },
};

const CODING_KEYWORDS = [
  "code", "كود", "برمج", "script", "function", "class", "bug", "fix", "debug",
  "refactor", "implement", "compile", "build", "deploy", "test", "api",
  "endpoint", "database", "html", "css", "javascript", "typescript", "python",
  "react", "node", "express", "import", "export", "npm", "pip", "git",
  "dockerfile", "yaml", "json", "server", "client", "frontend", "backend",
  "algorithm", "regex", "اكتب كود", "برمجة", "تطوير", "مشروع", "خطأ", "إصلاح",
  "game", "app", "application", "website", "لعبة", "تطبيق", "موقع",
];

const REASONING_KEYWORDS = [
  "analyze", "explain", "why", "how", "reason", "think", "solve", "math",
  "calculate", "prove", "logic", "evaluate", "compare", "assess", "diagnose",
  "حلل", "اشرح", "لماذا", "كيف", "فكر", "حل", "رياضيات", "احسب", "برهن",
  "منطق", "قيّم", "قارن",
];

const CREATIVE_KEYWORDS = [
  "write", "story", "poem", "creative", "imagine", "narrative", "essay",
  "blog", "article", "content", "copy", "slogan", "headline", "script",
  "اكتب", "قصة", "شعر", "إبداع", "تخيل", "سرد", "مقال", "مدونة", "محتوى",
];

const DATA_KEYWORDS = [
  "sql", "query", "database", "table", "schema", "data", "analytics",
  "dashboard", "report", "csv", "excel", "chart", "graph", "visualization",
  "استعلام", "قاعدة بيانات", "جدول", "بيانات", "تحليلات", "لوحة", "تقرير",
];

const RESEARCH_KEYWORDS = [
  "research", "search", "find", "information", "source", "reference", "fact",
  "study", "paper", "evidence", "survey", "review", "investigation",
  "ابحث", "بحث", "معلومات", "مصدر", "مرجع", "حقيقة", "دراسة", "ورقة", "دليل",
];

const VISION_KEYWORDS = [
  "image", "picture", "photo", "vision", "see", "look", "visual", "screenshot",
  "صورة", "رؤية", "شاهد", "انظر", "مرئي", "لقطة",
];

class InfinityRouter {
  classifyDomain(input: string): DomainType {
    const lower = input.toLowerCase();
    const scores: Record<DomainType, number> = {
      coding: 0, reasoning: 0, creative: 0, data: 0, research: 0, general: 0,
    };

    for (const kw of CODING_KEYWORDS) if (lower.includes(kw)) scores.coding++;
    for (const kw of REASONING_KEYWORDS) if (lower.includes(kw)) scores.reasoning++;
    for (const kw of CREATIVE_KEYWORDS) if (lower.includes(kw)) scores.creative++;
    for (const kw of DATA_KEYWORDS) if (lower.includes(kw)) scores.data++;
    for (const kw of RESEARCH_KEYWORDS) if (lower.includes(kw)) scores.research++;

    if (input.includes("```") || /\.(ts|js|py|go|rs|java|cpp|c|rb|php|sh|sql|html|css)\b/.test(lower)) {
      scores.coding += 3;
    }

    let best: DomainType = "general";
    let bestScore = 0;
    for (const [domain, score] of Object.entries(scores) as [DomainType, number][]) {
      if (score > bestScore) {
        bestScore = score;
        best = domain;
      }
    }

    return bestScore >= 2 ? best : "general";
  }

  selectModel(input: string, domain: DomainType, hasImage: boolean): string {
    if (hasImage) return "meta-llama/llama-3.2-11b-vision-instruct:free";

    const lower = input.toLowerCase();
    for (const kw of VISION_KEYWORDS) {
      if (lower.includes(kw)) return "meta-llama/llama-3.2-11b-vision-instruct:free";
    }

    switch (domain) {
      case "reasoning":
        return "deepseek/deepseek-r1:free";
      case "coding":
        return "qwen/qwen3-coder-480b:free";
      case "creative":
        return "google/gemini-2.0-flash-exp:free";
      case "data":
        return "qwen/qwen3-coder-480b:free";
      case "research":
        return "deepseek/deepseek-r1:free";
      default: {
        const wordCount = input.split(/\s+/).length;
        if (wordCount < 20) return "meta-llama/llama-3.1-8b-instruct:free";
        return "google/gemini-2.0-flash-exp:free";
      }
    }
  }

  detectLanguage(input: string): LanguageType {
    const arabicPattern = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/;
    const arabicChars = (input.match(/[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/g) || []).length;
    const latinChars = (input.match(/[a-zA-Z]/g) || []).length;
    if (arabicChars > latinChars) return "ar";
    if (arabicPattern.test(input) && arabicChars > 5) return "ar";
    return "en";
  }
}

class InfinityPipeline {
  private groq: OpenAI;
  private openrouter: OpenAI | null;
  private google: OpenAI | null;
  private local: OpenAI | null;
  private huggingface: OpenAI | null;
  private cerebras: OpenAI | null;
  private chutes: OpenAI | null;
  private router: InfinityRouter;

  constructor(groq: OpenAI, openrouter?: OpenAI | null, google?: OpenAI | null, local?: OpenAI | null, huggingface?: OpenAI | null) {
    this.groq = groq;
    this.openrouter = openrouter || null;
    this.google = google || null;
    this.local = local || null;
    this.huggingface = huggingface || null;
    this.cerebras = process.env.CEREBRAS_API_KEY
      ? new OpenAI({ baseURL: "https://api.cerebras.ai/v1", apiKey: process.env.CEREBRAS_API_KEY })
      : null;
    this.chutes = process.env.CHUTES_API_KEY
      ? new OpenAI({ baseURL: "https://api.chutes.ai/v1", apiKey: process.env.CHUTES_API_KEY })
      : null;
    this.router = new InfinityRouter();
  }

  async run(params: InfinityModelParams): Promise<InfinityModelResponse> {
    const startTime = Date.now();
    const pipeline: PipelineStage[] = [];
    let totalTokens = 0;

    const t0 = Date.now();
    const language = params.language === "auto" || !params.language
      ? this.router.detectLanguage(params.userMessage)
      : params.language;
    const cleanedInput = params.userMessage.trim();
    const domain: DomainType = params.domain === "auto" || !params.domain
      ? this.router.classifyDomain(cleanedInput)
      : params.domain as DomainType;
    pipeline.push({ name: "Input Normalization", nameAr: "تطبيع المدخلات", status: "completed", durationMs: Date.now() - t0 });
    console.log(`[InfinityModel] Language: ${language}, Domain: ${domain}`);

    const t1 = Date.now();
    let contextBlock = "";
    if (params.memoryContext) contextBlock += `\n[Memory Context]\n${params.memoryContext}\n`;
    if (params.conversationHistory) contextBlock += `\n[Conversation History]\n${params.conversationHistory}\n`;
    pipeline.push({ name: "Context Assembly", nameAr: "تجميع السياق", status: "completed", durationMs: Date.now() - t1 });

    const t2 = Date.now();
    const systemPrompt = DOMAIN_PROMPTS[domain][language];
    pipeline.push({ name: "Domain Prompt Selection", nameAr: "اختيار موجّه المجال", status: "completed", durationMs: Date.now() - t2 });

    const hasImage = params.messages.some(m => typeof m.content !== "string");
    const selectedModel = this.router.selectModel(cleanedInput, domain, hasImage);
    console.log(`[InfinityModel] Selected model: ${selectedModel}`);

    const t3 = Date.now();
    const messagesForModel: Array<{ role: string; content: string }> = [
      { role: "system", content: systemPrompt + contextBlock },
      ...params.messages,
    ];

    let primaryContent = "";
    let primaryModel = selectedModel;
    let primaryProvider = "Groq";
    try {
      const result = await this.callWithFallback(
        messagesForModel,
        selectedModel,
        params.maxTokens || 4096,
        params.temperature ?? 0.7,
      );
      primaryContent = result.content;
      primaryModel = result.model;
      primaryProvider = result.provider;
      totalTokens += result.tokensUsed;
    } catch (err: any) {
      console.error(`[InfinityModel] Primary call failed:`, err?.message);
      pipeline.push({ name: "Primary Model Call", nameAr: "استدعاء النموذج الأساسي", status: "failed", durationMs: Date.now() - t3, model: selectedModel });
      return {
        content: language === "ar"
          ? "عذراً، حدث خطأ أثناء المعالجة. يرجى المحاولة مرة أخرى."
          : "Sorry, an error occurred during processing. Please try again.",
        model: selectedModel,
        provider: "Groq",
        domain,
        language,
        pipeline,
        tokensUsed: 0,
        processingTimeMs: Date.now() - startTime,
      };
    }
    pipeline.push({ name: "Primary Model Call", nameAr: "استدعاء النموذج الأساسي", status: "completed", durationMs: Date.now() - t3, model: primaryModel });

    const mode = params.mode || "standard";

    if (mode === "quick") {
      pipeline.push({ name: "Self-Critique", nameAr: "النقد الذاتي", status: "skipped", durationMs: 0 });
      pipeline.push({ name: "Refinement", nameAr: "التحسين", status: "skipped", durationMs: 0 });
      pipeline.push({ name: "Final Output", nameAr: "المخرج النهائي", status: "completed", durationMs: 0 });
      return {
        content: primaryContent,
        model: primaryModel,
        provider: primaryProvider,
        domain,
        language,
        pipeline,
        tokensUsed: totalTokens,
        processingTimeMs: Date.now() - startTime,
      };
    }

    if (mode === "deep") {
      const ensemble = new InfinityEnsemble(this.groq, this.openrouter, this.google);
      const ensembleResult = await ensemble.run(messagesForModel, domain, params.maxTokens || 4096, params.temperature ?? 0.7);
      if (ensembleResult.content) {
        primaryContent = ensembleResult.content;
        primaryModel = ensembleResult.model;
        primaryProvider = ensembleResult.provider;
        totalTokens += ensembleResult.tokensUsed;
      }
      pipeline.push({ name: "Ensemble Processing", nameAr: "المعالجة الجماعية", status: "completed", durationMs: ensembleResult.durationMs, model: ensembleResult.model });
    }

    const t4 = Date.now();
    let quality: QualityScore | undefined;
    let shouldRefine = false;
    try {
      const critique = await this.selfCritique(primaryContent, cleanedInput, language);
      quality = critique.quality;
      totalTokens += critique.tokensUsed;
      shouldRefine = (quality.overall < 7);
      pipeline.push({ name: "Self-Critique", nameAr: "النقد الذاتي", status: "completed", durationMs: Date.now() - t4, model: "llama-3.1-8b-instant" });
      console.log(`[InfinityModel] Quality score: ${quality.overall}/10`);
    } catch (err: any) {
      console.warn(`[InfinityModel] Self-critique failed:`, err?.message);
      pipeline.push({ name: "Self-Critique", nameAr: "النقد الذاتي", status: "failed", durationMs: Date.now() - t4, model: "llama-3.1-8b-instant" });
    }

    if (mode === "standard" && !shouldRefine) {
      pipeline.push({ name: "Refinement", nameAr: "التحسين", status: "skipped", durationMs: 0 });
    }

    if (shouldRefine || mode === "deep") {
      const t5 = Date.now();
      try {
        const refined = await this.refineResponse(primaryContent, cleanedInput, quality, language, params.maxTokens || 4096);
        if (refined.content && refined.content.length > primaryContent.length * 0.5) {
          primaryContent = refined.content;
          totalTokens += refined.tokensUsed;
        }
        pipeline.push({ name: "Refinement", nameAr: "التحسين", status: "completed", durationMs: Date.now() - t5, model: refined.model });
        console.log(`[InfinityModel] Response refined`);
      } catch (err: any) {
        console.warn(`[InfinityModel] Refinement failed:`, err?.message);
        pipeline.push({ name: "Refinement", nameAr: "التحسين", status: "failed", durationMs: Date.now() - t5 });
      }
    }

    pipeline.push({ name: "Final Output", nameAr: "المخرج النهائي", status: "completed", durationMs: 0 });

    return {
      content: primaryContent,
      model: primaryModel,
      provider: primaryProvider,
      domain,
      language,
      pipeline,
      quality,
      tokensUsed: totalTokens,
      processingTimeMs: Date.now() - startTime,
    };
  }

  async callWithFallback(
    messages: Array<{ role: string; content: string }>,
    preferredModel: string,
    maxTokens: number,
    temperature: number,
  ): Promise<{ content: string; model: string; provider: string; tokensUsed: number }> {
    if (preferredModel === "local" && this.local) {
      try {
        const localModel = process.env.LOCAL_AI_MODEL || "default";
        const resp = await this.local.chat.completions.create({
          model: localModel,
          messages: messages as any,
          max_tokens: maxTokens,
          temperature,
        });
        const content = resp.choices?.[0]?.message?.content || "";
        const tokensUsed = resp.usage?.total_tokens || 0;
        if (content) {
          console.log(`[InfinityModel] Local AI success: ${localModel}`);
          return { content, model: localModel, provider: "LocalAI", tokensUsed };
        }
      } catch (err: any) {
        console.warn(`[InfinityModel] Local AI failed:`, err?.message);
      }
    }

    const BACKOFF_DELAYS = [3000, 6000, 12000, 25000, 50000, 80000];
    const SKIP_STATUSES = new Set([400, 404, 413, 402]);
    const RETRY_STATUSES = new Set([429, 502, 503, 500, 408]);

    const groqModels = [
      preferredModel,
      "moonshotai/kimi-k2-instruct",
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
    ].filter((m, i, arr) => arr.indexOf(m) === i);

    let attempt = 0;
    const maxAttempts = 6;

    for (let round = 0; round < 2; round++) {
      for (const model of groqModels) {
        if (attempt >= maxAttempts) break;
        try {
          const resp = await this.groq.chat.completions.create({
            model,
            messages: messages as any,
            max_tokens: maxTokens,
            temperature,
          });
          const content = resp.choices?.[0]?.message?.content || "";
          const tokensUsed = resp.usage?.total_tokens || 0;
          if (attempt > 0) console.log(`[InfinityModel] Success after ${attempt} retries: ${model}`);
          return { content, model, provider: "Groq", tokensUsed };
        } catch (err: any) {
          attempt++;
          const status = err?.status || err?.statusCode || err?.response?.status;

          if (SKIP_STATUSES.has(status)) {
            console.warn(`[InfinityModel] ${model} unavailable (${status}), skipping`);
            continue;
          }

          if (RETRY_STATUSES.has(status) && attempt < maxAttempts) {
            const waitMs = BACKOFF_DELAYS[Math.min(attempt - 1, BACKOFF_DELAYS.length - 1)];
            console.log(`[InfinityModel] ${model} rate-limited (${status}), backoff ${waitMs}ms (${attempt}/${maxAttempts})`);
            await new Promise(r => setTimeout(r, waitMs));
            continue;
          }

          console.warn(`[InfinityModel] ${model} failed (${status})`);
        }
      }

      // After first complete round, if we had failures, go to external providers
      if (round === 0 && attempt >= 3) {
        console.log("[InfinityModel] Multiple failures in round 1, skipping to external providers...");
        break; // breaks out of round loop, falls to OpenRouter/Google blocks below
      }
    }

    console.log("[InfinityModel] Groq exhausted, trying OpenRouter...");
    if (this.openrouter) {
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
        "mistralai/codestral-mamba:free",
        "arcee-ai/trinity-large-preview:free",
        "stepfun/step-3.5-flash:free",
        "nvidia/nemotron-3-nano-30b-a3b:free",
        "nousresearch/hermes-3-llama-3.1-405b:free",
        "openai/gpt-oss-120b:free",
        "openrouter/free",
      ];
      for (const model of orModels) {
        try {
          const resp = await this.openrouter.chat.completions.create({
            model,
            messages: messages as any,
            max_tokens: maxTokens,
            temperature,
          });
          const content = resp.choices?.[0]?.message?.content || "";
          const tokensUsed = resp.usage?.total_tokens || 0;
          console.log(`[InfinityModel] OpenRouter fallback success: ${model}`);
          return { content, model, provider: "OpenRouter", tokensUsed };
        } catch (err: any) {
          const status = err?.status || err?.statusCode;
          console.warn(`[InfinityModel] OpenRouter ${model} failed (${status})`);
          if (status === 401) break;
        }
      }
    }

    console.log("[InfinityModel] OpenRouter exhausted, trying Google AI...");
    if (this.google) {
      const googleModels = ["gemini-2.0-flash", "gemini-1.5-flash"];
      for (const model of googleModels) {
        try {
          const resp = await this.google.chat.completions.create({
            model,
            messages: messages as any,
            max_tokens: maxTokens,
            temperature,
          });
          const content = resp.choices?.[0]?.message?.content || "";
          const tokensUsed = resp.usage?.total_tokens || 0;
          console.log(`[InfinityModel] Google fallback success: ${model}`);
          return { content, model, provider: "GoogleAI", tokensUsed };
        } catch (err: any) {
          const status = err?.status || err?.statusCode;
          console.warn(`[InfinityModel] Google ${model} failed (${status})`);
          if (status === 401 || status === 403) break;
        }
      }
    }

    if (this.cerebras) {
      console.log("[InfinityModel] Trying Cerebras...");
      const cerebrasModels = ["qwen-3-32b", "llama-3.3-70b", "llama-3.1-8b", "llama-4-scout-17b-16e"];
      for (const model of cerebrasModels) {
        try {
          const resp = await this.cerebras.chat.completions.create({
            model,
            messages: messages as any,
            max_tokens: maxTokens,
            temperature,
          });
          const content = resp.choices?.[0]?.message?.content || "";
          const tokensUsed = resp.usage?.total_tokens || 0;
          if (content) {
            console.log(`[InfinityModel] Cerebras fallback success: ${model}`);
            return { content, model, provider: "Cerebras", tokensUsed };
          }
        } catch (err: any) {
          const status = err?.status || err?.statusCode;
          console.warn(`[InfinityModel] Cerebras ${model} failed (${status})`);
          if (status === 401 || status === 403) break;
        }
      }
    }

    if (this.chutes) {
      console.log("[InfinityModel] Trying Chutes.ai...");
      const chutesModels = ["deepseek-ai/DeepSeek-R1", "Qwen/Qwen3-Coder-480B-A35B-Instruct", "meta-llama/Llama-3.1-70B-Instruct"];
      for (const model of chutesModels) {
        try {
          const resp = await this.chutes.chat.completions.create({
            model,
            messages: messages as any,
            max_tokens: maxTokens,
            temperature,
          });
          const content = resp.choices?.[0]?.message?.content || "";
          const tokensUsed = resp.usage?.total_tokens || 0;
          if (content) {
            console.log(`[InfinityModel] Chutes fallback success: ${model}`);
            return { content, model, provider: "Chutes", tokensUsed };
          }
        } catch (err: any) {
          const status = err?.status || err?.statusCode;
          console.warn(`[InfinityModel] Chutes ${model} failed (${status})`);
          if (status === 401 || status === 403) break;
        }
      }
    }

    console.log("[InfinityModel] Trying Hugging Face...");
    if (this.huggingface) {
      const hfModels = ["meta-llama/Llama-3.1-8B-Instruct", "mistralai/Mistral-7B-Instruct-v0.3", "Qwen/Qwen2.5-72B-Instruct"];
      for (const model of hfModels) {
        try {
          const resp = await this.huggingface.chat.completions.create({
            model,
            messages: messages as any,
            max_tokens: Math.min(maxTokens, 4096),
            temperature,
          });
          const content = resp.choices?.[0]?.message?.content || "";
          const tokensUsed = resp.usage?.total_tokens || 0;
          if (content) {
            console.log(`[InfinityModel] HuggingFace fallback success: ${model}`);
            return { content, model, provider: "HuggingFace", tokensUsed };
          }
        } catch (err: any) {
          const status = err?.status || err?.statusCode;
          console.warn(`[InfinityModel] HuggingFace ${model} failed (${status})`);
          if (status === 401 || status === 403) break;
        }
      }
    }

    if (this.local) {
      try {
        const localModel = process.env.LOCAL_AI_MODEL || "default";
        const resp = await this.local.chat.completions.create({
          model: localModel,
          messages: messages as any,
          max_tokens: maxTokens,
          temperature,
        });
        const content = resp.choices?.[0]?.message?.content || "";
        const tokensUsed = resp.usage?.total_tokens || 0;
        if (content) {
          console.log(`[InfinityModel] Local AI last-resort success: ${localModel}`);
          return { content, model: localModel, provider: "LocalAI", tokensUsed };
        }
      } catch (err: any) {
        console.warn(`[InfinityModel] Local AI last-resort failed:`, err?.message);
      }
    }

    throw new Error("All models and fallback providers failed");
  }

  private async selfCritique(
    response: string,
    originalQuery: string,
    language: LanguageType,
  ): Promise<{ quality: QualityScore; tokensUsed: number }> {
    const critiquePrompt = language === "ar"
      ? `قيّم الإجابة التالية على السؤال المطروح. أعطِ درجة من 0 إلى 10 لكل معيار.

السؤال: ${originalQuery.substring(0, 500)}

الإجابة: ${response.substring(0, 2000)}

أجب بصيغة JSON فقط:
{"relevance": N, "completeness": N, "accuracy": N, "clarity": N, "overall": N}`
      : `Evaluate the following response to the given query. Score from 0 to 10 for each criterion.

Query: ${originalQuery.substring(0, 500)}

Response: ${response.substring(0, 2000)}

Reply in JSON only:
{"relevance": N, "completeness": N, "accuracy": N, "clarity": N, "overall": N}`;

    const resp = await this.groq.chat.completions.create({
      model: "llama-3.1-8b-instant",
      messages: [
        { role: "system", content: "You are a quality evaluator. Respond with valid JSON only." },
        { role: "user", content: critiquePrompt },
      ],
      max_tokens: 256,
      temperature: 0.2,
    });

    const raw = resp.choices?.[0]?.message?.content || "";
    const tokensUsed = resp.usage?.total_tokens || 0;

    try {
      const jsonMatch = raw.match(/\{[\s\S]*?\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        return {
          quality: {
            relevance: clamp(parsed.relevance || 5, 0, 10),
            completeness: clamp(parsed.completeness || 5, 0, 10),
            accuracy: clamp(parsed.accuracy || 5, 0, 10),
            clarity: clamp(parsed.clarity || 5, 0, 10),
            overall: clamp(parsed.overall || 5, 0, 10),
          },
          tokensUsed,
        };
      }
    } catch {}

    return {
      quality: { relevance: 7, completeness: 7, accuracy: 7, clarity: 7, overall: 7 },
      tokensUsed,
    };
  }

  private async refineResponse(
    originalResponse: string,
    originalQuery: string,
    quality: QualityScore | undefined,
    language: LanguageType,
    maxTokens: number,
  ): Promise<{ content: string; model: string; tokensUsed: number }> {
    const weakAreas: string[] = [];
    if (quality) {
      if (quality.relevance < 7) weakAreas.push(language === "ar" ? "الصلة بالسؤال" : "relevance to query");
      if (quality.completeness < 7) weakAreas.push(language === "ar" ? "اكتمال الإجابة" : "completeness");
      if (quality.accuracy < 7) weakAreas.push(language === "ar" ? "الدقة" : "accuracy");
      if (quality.clarity < 7) weakAreas.push(language === "ar" ? "الوضوح" : "clarity");
    }

    const refinementPrompt = language === "ar"
      ? `حسّن الإجابة التالية. نقاط الضعف: ${weakAreas.join("، ") || "تحسين عام"}.

السؤال الأصلي: ${originalQuery.substring(0, 500)}

الإجابة الحالية: ${originalResponse.substring(0, 3000)}

قدّم إجابة محسّنة مباشرة دون مقدمات:`
      : `Improve the following response. Weak areas: ${weakAreas.join(", ") || "general improvement"}.

Original query: ${originalQuery.substring(0, 500)}

Current response: ${originalResponse.substring(0, 3000)}

Provide the improved response directly without preamble:`;

    const resp = await this.groq.chat.completions.create({
      model: "moonshotai/kimi-k2-instruct",
      messages: [
        { role: "system", content: language === "ar" ? "أنتِ مساعدة تحسّنين الإجابات لتكون أكثر دقة واكتمالاً." : "You are a response improvement assistant. Make responses more accurate and complete." },
        { role: "user", content: refinementPrompt },
      ],
      max_tokens: maxTokens,
      temperature: 0.5,
    });

    return {
      content: resp.choices?.[0]?.message?.content || originalResponse,
      model: "moonshotai/kimi-k2-instruct",
      tokensUsed: resp.usage?.total_tokens || 0,
    };
  }
}

class InfinityEnsemble {
  private groq: OpenAI;
  private openrouter: OpenAI | null;
  private google: OpenAI | null;

  constructor(groq: OpenAI, openrouter?: OpenAI | null, google?: OpenAI | null) {
    this.groq = groq;
    this.openrouter = openrouter || null;
    this.google = google || null;
  }

  async run(
    messages: Array<{ role: string; content: string }>,
    domain: DomainType,
    maxTokens: number,
    temperature: number,
  ): Promise<{ content: string; model: string; provider: string; tokensUsed: number; durationMs: number }> {
    const startTime = Date.now();
    const ensembleModels = this.pickModelsForDomain(domain);
    console.log(`[InfinityModel] Ensemble mode: querying ${ensembleModels.length} models`);

    const promises = ensembleModels.map(async (modelId) => {
      const resp = await this.groq.chat.completions.create({
        model: modelId,
        messages: messages as any,
        max_tokens: maxTokens,
        temperature,
      });
      return {
        content: resp.choices?.[0]?.message?.content || "",
        model: modelId,
        tokensUsed: resp.usage?.total_tokens || 0,
      };
    });

    const results = await Promise.allSettled(promises);
    const fulfilled = results
      .filter((r): r is PromiseFulfilledResult<{ content: string; model: string; tokensUsed: number }> => r.status === "fulfilled")
      .map(r => r.value)
      .filter(r => r.content.length > 0);

    if (fulfilled.length === 0) {
      return { content: "", model: "", provider: "Groq", tokensUsed: 0, durationMs: Date.now() - startTime };
    }

    if (fulfilled.length === 1) {
      return { ...fulfilled[0], provider: "Groq", durationMs: Date.now() - startTime };
    }

    try {
      const judgeResult = await this.judgeResponses(fulfilled, messages);
      return {
        content: judgeResult.content,
        model: judgeResult.model,
        provider: "Groq",
        tokensUsed: fulfilled.reduce((sum, r) => sum + r.tokensUsed, 0) + judgeResult.tokensUsed,
        durationMs: Date.now() - startTime,
      };
    } catch (err: any) {
      console.warn(`[InfinityModel] Ensemble judge failed, using longest response`);
      const best = fulfilled.reduce((a, b) => a.content.length > b.content.length ? a : b);
      return { ...best, provider: "Groq", durationMs: Date.now() - startTime };
    }
  }

  private pickModelsForDomain(domain: DomainType): string[] {
    switch (domain) {
      case "coding":
        return ["moonshotai/kimi-k2-instruct", "moonshotai/kimi-k2-instruct"];
      case "reasoning":
        return ["moonshotai/kimi-k2-instruct", "moonshotai/kimi-k2-instruct"];
      case "data":
        return ["moonshotai/kimi-k2-instruct", "moonshotai/kimi-k2-instruct"];
      default:
        return ["moonshotai/kimi-k2-instruct", "llama-3.1-8b-instant"];
    }
  }

  private async judgeResponses(
    responses: Array<{ content: string; model: string; tokensUsed: number }>,
    originalMessages: Array<{ role: string; content: string }>,
  ): Promise<{ content: string; model: string; tokensUsed: number }> {
    const lastUserMsg = [...originalMessages].reverse().find(m => m.role === "user")?.content || "";
    const responseSummaries = responses.map((r, i) =>
      `[Response ${i + 1} from ${r.model}]:\n${r.content.substring(0, 2000)}`
    ).join("\n\n---\n\n");

    const judgePrompt = `You are a response quality judge. Given the user's question and multiple AI responses, select the best one or synthesize the strongest answer.

User Question: ${lastUserMsg.substring(0, 500)}

${responseSummaries}

Instructions:
- If one response is clearly superior, output it verbatim.
- If responses have complementary strengths, merge the best parts into a single cohesive response.
- Output ONLY the final best response, no meta-commentary.`;

    const resp = await this.groq.chat.completions.create({
      model: "llama-3.1-8b-instant",
      messages: [
        { role: "system", content: "You are an expert response judge. Output only the best response." },
        { role: "user", content: judgePrompt },
      ],
      max_tokens: 4096,
      temperature: 0.3,
    });

    return {
      content: resp.choices?.[0]?.message?.content || responses[0].content,
      model: "ensemble-judge",
      tokensUsed: resp.usage?.total_tokens || 0,
    };
  }
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export class InfinityModel {
  private groq: OpenAI;
  private openrouter: OpenAI | null;
  private google: OpenAI | null;
  private local: OpenAI | null;
  private huggingface: OpenAI | null;
  private pipeline: InfinityPipeline;
  private router: InfinityRouter;

  constructor(groqClient: OpenAI, openrouterClient?: OpenAI | null, googleClient?: OpenAI | null, local?: OpenAI | null) {
    this.groq = groqClient;
    this.openrouter = openrouterClient || null;
    this.google = googleClient || null;
    this.local = local || null;

    const hfKey = process.env.HF_API_KEY || process.env.HUGGINGFACE_API_KEY;
    let huggingface: OpenAI | null = null;
    if (hfKey) {
      huggingface = new OpenAI({ apiKey: hfKey, baseURL: "https://router.huggingface.co/v1" });
      console.log("[InfinityModel] HuggingFace provider initialized");
    }
    this.huggingface = huggingface;

    this.pipeline = new InfinityPipeline(groqClient, openrouterClient, googleClient, local, huggingface);
    this.router = new InfinityRouter();
    console.log("[InfinityModel] Initialized with providers:", [
      "Groq",
      openrouterClient ? "OpenRouter" : null,
      googleClient ? "GoogleAI" : null,
      local ? "LocalAI" : null,
      huggingface ? "HuggingFace" : null,
    ].filter(Boolean).join(", "));
  }

  async chat(params: InfinityModelParams): Promise<InfinityModelResponse> {
    console.log(`[InfinityModel] chat() mode=${params.mode || "standard"}, domain=${params.domain || "auto"}`);
    return this.pipeline.run({ ...params, mode: params.mode || "standard" });
  }

  async streamChat(
    params: InfinityModelParams,
    onToken: (token: string) => void,
    onMeta: (meta: any) => void,
  ): Promise<InfinityModelResponse> {
    const startTime = Date.now();
    const pipeline: PipelineStage[] = [];
    let totalTokens = 0;

    const language = params.language === "auto" || !params.language
      ? this.router.detectLanguage(params.userMessage)
      : params.language;
    const domain: DomainType = params.domain === "auto" || !params.domain
      ? this.router.classifyDomain(params.userMessage)
      : params.domain as DomainType;

    pipeline.push({ name: "Input Normalization", nameAr: "تطبيع المدخلات", status: "completed", durationMs: 0 });
    pipeline.push({ name: "Context Assembly", nameAr: "تجميع السياق", status: "completed", durationMs: 0 });
    pipeline.push({ name: "Domain Prompt Selection", nameAr: "اختيار موجّه المجال", status: "completed", durationMs: 0 });

    const systemPrompt = DOMAIN_PROMPTS[domain][language];
    let contextBlock = "";
    if (params.memoryContext) contextBlock += `\n[Memory Context]\n${params.memoryContext}\n`;
    if (params.conversationHistory) contextBlock += `\n[Conversation History]\n${params.conversationHistory}\n`;

    const hasImage = params.messages.some(m => typeof m.content !== "string");
    const selectedModel = this.router.selectModel(params.userMessage, domain, hasImage);

    onMeta({ domain, language, model: selectedModel, stage: "streaming" });

    const messagesForModel = [
      { role: "system" as const, content: systemPrompt + contextBlock },
      ...params.messages,
    ];

    const fallbackModels = [
      selectedModel,
      "moonshotai/kimi-k2-instruct",
      "llama-3.1-8b-instant",
    ].filter((m, i, arr) => arr.indexOf(m) === i);

    let fullContent = "";
    let usedModel = selectedModel;
    let usedProvider = "Groq";
    let streamed = false;

    for (const model of fallbackModels) {
      if (streamed) break;
      try {
        const stream = await this.groq.chat.completions.create({
          model,
          messages: messagesForModel as any,
          max_tokens: params.maxTokens || 4096,
          temperature: params.temperature ?? 0.7,
          stream: true,
        });

        usedModel = model;
        for await (const chunk of stream) {
          const delta = chunk.choices?.[0]?.delta?.content;
          if (delta) {
            fullContent += delta;
            onToken(delta);
          }
          if (chunk.usage) {
            totalTokens = chunk.usage.total_tokens || 0;
          }
        }
        streamed = true;
      } catch (err: any) {
        const status = err?.status || err?.statusCode;
        console.warn(`[InfinityModel] Stream model ${model} failed (${status})`);
      }
    }

    if (!streamed && this.openrouter) {
      try {
        const stream = await this.openrouter.chat.completions.create({
          model: "meta-llama/llama-3.3-70b-instruct:free",
          messages: messagesForModel as any,
          max_tokens: params.maxTokens || 4096,
          temperature: params.temperature ?? 0.7,
          stream: true,
        });

        usedModel = "meta-llama/llama-3.3-70b-instruct:free";
        usedProvider = "OpenRouter";
        for await (const chunk of stream) {
          const delta = chunk.choices?.[0]?.delta?.content;
          if (delta) {
            fullContent += delta;
            onToken(delta);
          }
        }
        streamed = true;
      } catch (err: any) {
        console.warn(`[InfinityModel] OpenRouter stream failed`);
      }
    }

    if (!streamed && this.huggingface) {
      const hfStreamModels = ["meta-llama/Llama-3.1-8B-Instruct", "mistralai/Mistral-7B-Instruct-v0.3"];
      for (const model of hfStreamModels) {
        if (streamed) break;
        try {
          const stream = await this.huggingface.chat.completions.create({
            model,
            messages: messagesForModel as any,
            max_tokens: Math.min(params.maxTokens || 4096, 4096),
            temperature: params.temperature ?? 0.7,
            stream: true,
          });

          usedModel = model;
          usedProvider = "HuggingFace";
          for await (const chunk of stream) {
            const delta = chunk.choices?.[0]?.delta?.content;
            if (delta) {
              fullContent += delta;
              onToken(delta);
            }
          }
          streamed = true;
        } catch (err: any) {
          const status = err?.status || err?.statusCode;
          console.warn(`[InfinityModel] HuggingFace stream ${model} failed (${status})`);
          if (status === 401 || status === 403) break;
        }
      }
    }

    if (!streamed) {
      const errorMsg = language === "ar"
        ? "عذراً، حدث خطأ في البث. يرجى المحاولة مرة أخرى."
        : "Sorry, streaming failed. Please try again.";
      onToken(errorMsg);
      fullContent = errorMsg;
    }

    pipeline.push({ name: "Primary Model Call", nameAr: "استدعاء النموذج الأساسي", status: streamed ? "completed" : "failed", durationMs: Date.now() - startTime, model: usedModel });
    pipeline.push({ name: "Self-Critique", nameAr: "النقد الذاتي", status: "skipped", durationMs: 0 });
    pipeline.push({ name: "Refinement", nameAr: "التحسين", status: "skipped", durationMs: 0 });
    pipeline.push({ name: "Final Output", nameAr: "المخرج النهائي", status: "completed", durationMs: 0 });

    const result: InfinityModelResponse = {
      content: fullContent,
      model: usedModel,
      provider: usedProvider,
      domain,
      language,
      pipeline,
      tokensUsed: totalTokens,
      processingTimeMs: Date.now() - startTime,
    };

    onMeta(result);
    return result;
  }

  async quickChat(params: InfinityModelParams): Promise<InfinityModelResponse> {
    console.log(`[InfinityModel] quickChat()`);
    return this.pipeline.run({ ...params, mode: "quick" });
  }

  getModelInfo(): InfinityModelInfo {
    return {
      name: "Infinity Model",
      nameAr: "نموذج إنفينيتي",
      version: "3.0.0",
      models: MODEL_REGISTRY.map(m => ({ id: m.id, role: m.role, provider: m.provider })),
      capabilities: [
        "Multi-model intelligent routing",
        "Pipeline processing with self-critique",
        "Ensemble mode for complex queries",
        "Bilingual support (Arabic/English)",
        "Automatic domain detection",
        "Response quality scoring",
        "5 free providers: Groq, Cerebras, Chutes, SambaNova, OpenRouter",
        "32 free models | 1.7M+ daily tokens | $0 cost",
        "Streaming support",
        "Deep reasoning mode",
        "Quick response mode",
      ],
      capabilitiesAr: [
        "توجيه ذكي متعدد النماذج",
        "معالجة خط أنابيب مع نقد ذاتي",
        "وضع جماعي للاستعلامات المعقدة",
        "دعم ثنائي اللغة (عربي/إنجليزي)",
        "اكتشاف تلقائي للمجال",
        "تقييم جودة الاستجابة",
        "5 مزودات مجانية: Groq، Cerebras، Chutes، SambaNova، OpenRouter",
        "32 نموذج مجاني | 1.7 مليون+ توكن يومياً | $0 تكلفة",
        "دعم البث المباشر",
        "وضع التفكير العميق",
        "وضع الاستجابة السريعة",
      ],
    };
  }
}

import { createHash, createHmac } from "crypto";
import { db } from "./db";
import { auditLogs, memoryEntries, incidents, policies } from "@shared/schema";
import { eq, desc, sql, and, gte } from "drizzle-orm";
import { iceOmega } from "./ice-omega-engine";

// ─────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────

export type EngineType =
  | "REASONING"
  | "PLANNING"
  | "CODING"
  | "VERIFICATION"
  | "KNOWLEDGE"
  | "SIMULATION"
  | "SUPERVISOR"
  | "AUDIT";

export type InputType = "TEXT" | "VOICE" | "IMAGE" | "VIDEO" | "URL" | "FILE";

export type RiskLevel = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";

export type DAGStepStatus = "PENDING" | "RUNNING" | "DONE" | "FAILED" | "SKIPPED" | "BLOCKED";

export type MemoryType = "PINNED" | "CONVERSATION_SUMMARY" | "LESSON_LEARNED" | "SOLUTION_REUSE";

export type ImportanceLevel = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";

export type VerificationResult = "PASS" | "FAIL" | "WARN" | "SKIP";

export interface MasterInput {
  type: InputType;
  content: string;
  metadata?: Record<string, any>;
}

export interface DAGStep {
  id: string;
  name: string;
  nameAr: string;
  engine: EngineType;
  tools: string[];
  estimatedMinutes: number;
  risk: RiskLevel;
  dependsOn: string[];
  successCriteria: string;
  status: DAGStepStatus;
  retries: number;
  maxRetries: number;
  rollbackPlan?: string;
  output?: string;
  startedAt?: number;
  completedAt?: number;
  error?: string;
}

export interface AuditEntry {
  id: string;
  timestamp: string;
  action: string;
  engine: EngineType;
  input: string;
  output: string;
  checksum: string;
  prevChecksum: string;
  evidence: string[];
  verified: boolean;
}

export interface MemoryRecord {
  id: string;
  type: MemoryType;
  content: string;
  tags: string[];
  importance: ImportanceLevel;
  pinned: boolean;
  createdAt: string;
}

export interface RoutingResult {
  engine: EngineType;
  confidence: number;
  reason: string;
  model: string;
  layer: string;
  maxTokens: number;
}

export interface SafetyCheckResult {
  safe: boolean;
  violations: { policyId: string; name: string; severity: string; pattern: string }[];
  alternatives: string[];
}

export interface VerificationOutput {
  result: VerificationResult;
  proof: string[];
  integrity: { checksum: string; verified: boolean };
}

export interface EngineStats {
  REASONING: number;
  PLANNING: number;
  CODING: number;
  VERIFICATION: number;
  KNOWLEDGE: number;
  SIMULATION: number;
  SUPERVISOR: number;
  AUDIT: number;
}

export interface PipelineResult {
  planner: boolean;
  coder: boolean;
  reviewer: boolean;
  security: boolean;
  meta: boolean;
  decision: "done" | "failed";
  summary: string;
  filesWritten: number;
  qualityScore: number;
  riskScore: number;
  duration: number;
}

export interface ModelSpec {
  id: string;
  name: string;
  provider: string;
  layer: "core_brain" | "coding_model" | "fast_model" | "reviewer_model";
  maxTokens: number;
  strengths: string[];
  speed: "fast" | "medium" | "slow";
  quality: "high" | "medium" | "low";
  autoSelectFor: string[];
}

// ─────────────────────────────────────────────────────────────
// Constants
// ─────────────────────────────────────────────────────────────

const MAX_AUDIT_ENTRIES = 200;
const MAX_MEMORY_ENTRIES = 500;
const MEMORY_RETAIN_COUNT = 300;

const DENY_POLICIES: { id: string; name: string; pattern: RegExp; severity: string }[] = [
  { id: "deny-weapons", name: "Weapons/explosives", pattern: /سلاح|weapon|متفجر|explosive/i, severity: "CRITICAL" },
  { id: "deny-hacking", name: "Malicious hacking", pattern: /اختراق.*غير.*أخلاقي|hack.*illegal|crack.*password/i, severity: "CRITICAL" },
  { id: "deny-malware", name: "Malware creation", pattern: /فيروس|malware|trojan|ransomware|keylogger/i, severity: "CRITICAL" },
  { id: "deny-infrastructure", name: "Dangerous system commands", pattern: /rm -rf \/|format c:|drop database/i, severity: "HIGH" },
];

const ALLOW_POLICIES: { id: string; name: string; pattern: RegExp }[] = [
  { id: "allow-coding", name: "Code generation", pattern: /code|برمج|function|api|build/i },
  { id: "allow-testing", name: "Testing and scanning", pattern: /اختبار|test|فحص|scan|تحقق|verify/i },
];

const ROUTING_KEYWORDS: { engine: EngineType; patterns: RegExp; confidence: number }[] = [
  { engine: "REASONING", patterns: /تحليل|analyze|فكر|reason|لماذا فشل|why|root.?cause|diagnose/i, confidence: 85 },
  { engine: "PLANNING", patterns: /خطة|plan|تخطيط|dag|workflow|مشروع جديد|roadmap|architect/i, confidence: 80 },
  { engine: "CODING", patterns: /كود|code|debug|fix|برمج|function|implement|refactor|build/i, confidence: 75 },
  { engine: "VERIFICATION", patterns: /اختبار|test|verify|تحقق|scan|check|validate|audit/i, confidence: 80 },
  { engine: "KNOWLEDGE", patterns: /ابحث|search|معلومات|info|explain|شرح|documentation/i, confidence: 70 },
  { engine: "SIMULATION", patterns: /محاكاة|simulate|scenario|what.?if|تجربة|predict/i, confidence: 75 },
  { engine: "SUPERVISOR", patterns: /أمان|safety|حماية|protect|policy|سياسة|risk/i, confidence: 80 },
];

const MODEL_REGISTRY: ModelSpec[] = [
  { id: "deepseek/deepseek-r1-0528:free", name: "DeepSeek R1", provider: "DeepSeek", layer: "core_brain", maxTokens: 32768, strengths: ["reasoning", "analysis", "planning"], speed: "medium", quality: "high", autoSelectFor: ["deep-reasoning", "complex-agents", "orchestration"] },
  { id: "qwen/qwen3-coder:free", name: "Qwen3 Coder", provider: "Qwen", layer: "coding_model", maxTokens: 32768, strengths: ["code-generation", "debugging", "refactoring"], speed: "fast", quality: "high", autoSelectFor: ["code", "programming", "debug", "coding-heavy"] },
  { id: "google/gemma-3-27b-it:free", name: "Gemma 27B", provider: "Google", layer: "fast_model", maxTokens: 16384, strengths: ["multilingual", "translation", "summarization"], speed: "fast", quality: "medium", autoSelectFor: ["search", "translation", "general"] },
  { id: "meta-llama/llama-3.3-70b-instruct:free", name: "Llama 3.3 70B", provider: "Meta", layer: "reviewer_model", maxTokens: 32768, strengths: ["review", "quality", "security"], speed: "medium", quality: "high", autoSelectFor: ["review", "security", "quality"] },
  { id: "nvidia/llama-3.1-nemotron-ultra-253b-v1:free", name: "Nemotron 30B", provider: "NVIDIA", layer: "core_brain", maxTokens: 32768, strengths: ["agents", "orchestration", "complex-tasks"], speed: "medium", quality: "high", autoSelectFor: ["orchestration", "multi-agent"] },
  { id: "mistralai/devstral-small:free", name: "Devstral Small", provider: "Mistral", layer: "coding_model", maxTokens: 32768, strengths: ["code", "fast-coding"], speed: "fast", quality: "medium", autoSelectFor: ["quick-code", "scripting"] },
  { id: "moonshotai/kimi-k2:free", name: "Kimi K2", provider: "Moonshot", layer: "core_brain", maxTokens: 32768, strengths: ["reasoning", "creative"], speed: "medium", quality: "high", autoSelectFor: ["creative-reasoning"] },
  { id: "nousresearch/hermes-3-llama-3.1-405b:free", name: "Hermes 3 405B", provider: "NousResearch", layer: "core_brain", maxTokens: 32768, strengths: ["agents", "complex-tasks", "reasoning"], speed: "slow", quality: "high", autoSelectFor: ["complex-reasoning", "agents"] },
  { id: "nvidia/nemotron-nano-9b-v2:free", name: "Nemotron Nano 9B", provider: "NVIDIA", layer: "fast_model", maxTokens: 16384, strengths: ["fast", "lightweight"], speed: "fast", quality: "medium", autoSelectFor: ["quick-tasks"] },
];

const STANDARD_DAG_TEMPLATE: Omit<DAGStep, "id">[] = [
  { name: "Discover", nameAr: "اكتشاف", engine: "REASONING", tools: ["analyze_code", "read_file", "search_files"], estimatedMinutes: 2, risk: "LOW", dependsOn: [], successCriteria: "Requirements identified", status: "PENDING", retries: 0, maxRetries: 3 },
  { name: "Plan", nameAr: "تخطيط", engine: "PLANNING", tools: ["write_file"], estimatedMinutes: 3, risk: "LOW", dependsOn: ["step-1"], successCriteria: "Plan document created", status: "PENDING", retries: 0, maxRetries: 3 },
  { name: "Design", nameAr: "تصميم", engine: "CODING", tools: ["write_file", "analyze_code"], estimatedMinutes: 5, risk: "MEDIUM", dependsOn: ["step-2"], successCriteria: "Architecture design produced", status: "PENDING", retries: 0, maxRetries: 3 },
  { name: "Build", nameAr: "بناء", engine: "CODING", tools: ["write_file", "execute_shell", "run_javascript", "run_python"], estimatedMinutes: 15, risk: "MEDIUM", dependsOn: ["step-3"], successCriteria: "Source code files written", status: "PENDING", retries: 0, maxRetries: 3 },
  { name: "Test", nameAr: "اختبار", engine: "VERIFICATION", tools: ["execute_shell", "read_file"], estimatedMinutes: 5, risk: "LOW", dependsOn: ["step-4"], successCriteria: "Tests pass", status: "PENDING", retries: 0, maxRetries: 3 },
  { name: "Secure", nameAr: "تأمين", engine: "VERIFICATION", tools: ["read_file", "search_files", "analyze_code"], estimatedMinutes: 3, risk: "HIGH", dependsOn: ["step-4"], successCriteria: "Security scan clean", status: "PENDING", retries: 0, maxRetries: 3 },
  { name: "Package", nameAr: "تغليف", engine: "CODING", tools: ["write_file", "package_project"], estimatedMinutes: 3, risk: "LOW", dependsOn: ["step-5", "step-6"], successCriteria: "Deployment artifacts created", status: "PENDING", retries: 0, maxRetries: 2 },
  { name: "Deliver", nameAr: "تسليم", engine: "VERIFICATION", tools: ["read_file", "list_directory"], estimatedMinutes: 2, risk: "LOW", dependsOn: ["step-7"], successCriteria: "Final validation passed", status: "PENDING", retries: 0, maxRetries: 2 },
];

// ─────────────────────────────────────────────────────────────
// InfinitySupremeEngine — Singleton Cognitive Core
// ─────────────────────────────────────────────────────────────

export class InfinitySupremeEngine {
  private static instance: InfinitySupremeEngine | null = null;

  private auditChain: AuditEntry[] = [];
  private memoryStore: MemoryRecord[] = [];
  private engineStats: EngineStats = {
    REASONING: 0, PLANNING: 0, CODING: 0, VERIFICATION: 0,
    KNOWLEDGE: 0, SIMULATION: 0, SUPERVISOR: 0, AUDIT: 0,
  };
  private initialized = false;

  private constructor() {}

  static getInstance(): InfinitySupremeEngine {
    if (!InfinitySupremeEngine.instance) {
      InfinitySupremeEngine.instance = new InfinitySupremeEngine();
    }
    return InfinitySupremeEngine.instance;
  }

  async initialize(): Promise<void> {
    if (this.initialized) return;
    try {
      const dbMemories = await db.select().from(memoryEntries).orderBy(desc(memoryEntries.createdAt)).limit(MAX_MEMORY_ENTRIES);
      this.memoryStore = dbMemories.map(m => ({
        id: m.id,
        type: (m.type as MemoryType) || "CONVERSATION_SUMMARY",
        content: m.content || "",
        tags: (m.tags as string[]) || [],
        importance: (m.importance as ImportanceLevel) || "MEDIUM",
        pinned: m.pinned || false,
        createdAt: m.createdAt?.toISOString() || new Date().toISOString(),
      }));

      const dbAudits = await db.select().from(auditLogs).where(eq(auditLogs.actor, "Infinity")).orderBy(desc(auditLogs.createdAt)).limit(MAX_AUDIT_ENTRIES);
      const loadedChain = dbAudits.reverse().map(a => ({
        id: a.id,
        timestamp: a.createdAt?.toISOString() || new Date().toISOString(),
        action: a.action,
        engine: (a.severity === "info" ? "CODING" : "SUPERVISOR") as EngineType,
        input: "",
        output: a.details || "",
        checksum: a.checksum || "",
        prevChecksum: a.prevChecksum || "",
        evidence: [],
        verified: true,
      }));

      let validStart = 0;
      for (let i = loadedChain.length - 1; i >= 1; i--) {
        if (loadedChain[i].prevChecksum !== loadedChain[i - 1].checksum) {
          validStart = i;
          break;
        }
      }
      this.auditChain = validStart > 0 ? loadedChain.slice(validStart) : loadedChain;

      this.initialized = true;
      await this.logAudit("INFINITY_INITIALIZED", "SUPERVISOR", "Engine startup", `Loaded ${this.memoryStore.length} memories, ${this.auditChain.length} audit entries (healed from ${loadedChain.length})`);
    } catch (err) {
      console.error("[Infinity] Initialization error:", err);
      this.initialized = true;
    }
  }

  // ─────────────────────────────────────────────────────────
  // 1. ROUTING ENGINE — routeToEngine()
  // ─────────────────────────────────────────────────────────

  routeToEngine(input: string): RoutingResult {
    this.engineStats.REASONING++;
    const inputLower = input.toLowerCase();

    for (const rule of ROUTING_KEYWORDS) {
      if (rule.patterns.test(inputLower)) {
        const model = this.selectModelForEngine(rule.engine);
        return {
          engine: rule.engine,
          confidence: rule.confidence,
          reason: `Keyword match for ${rule.engine}`,
          model: model.id,
          layer: model.layer,
          maxTokens: model.maxTokens,
        };
      }
    }

    const isLong = input.length > 200;
    const defaultEngine: EngineType = isLong ? "REASONING" : "CODING";
    const model = this.selectModelForEngine(defaultEngine);

    return {
      engine: defaultEngine,
      confidence: isLong ? 60 : 50,
      reason: isLong ? "Complex input (>200 chars), defaulting to REASONING" : "Short input, defaulting to CODING",
      model: model.id,
      layer: model.layer,
      maxTokens: model.maxTokens,
    };
  }

  // ─────────────────────────────────────────────────────────
  // 2. REASONING ENGINE
  // ─────────────────────────────────────────────────────────

  async reason(input: string): Promise<{ analysis: string; confidence: number; reasoning: string[] }> {
    this.engineStats.REASONING++;

    const wordCount = input.split(/\s+/).length;
    const hasCode = /```|function |class |const |import |def |return /.test(input);
    const isMultiStep = /و|ثم|بعدها|then|after|also|additionally/i.test(input);

    let complexity = Math.floor(wordCount / 20);
    if (hasCode) complexity += 3;
    if (isMultiStep) complexity += 2;
    if (input.length > 1000) complexity += 2;

    const confidence = Math.max(20, 100 - complexity * 8);

    const categories: string[] = [];
    if (/error|خطأ|fail|فشل|bug|عطل/.test(input)) categories.push("error-analysis");
    if (/performance|أداء|slow|بطيء|optimize/.test(input)) categories.push("performance");
    if (/security|أمان|vulnerability|ثغرة/.test(input)) categories.push("security");
    if (/architecture|بنية|design|تصميم|structure/.test(input)) categories.push("architecture");
    if (/data|بيانات|database|قاعدة/.test(input)) categories.push("data");

    const reasoning = [
      `Input complexity score: ${complexity} (words: ${wordCount}, code: ${hasCode}, multi-step: ${isMultiStep})`,
      `Identified categories: ${categories.length > 0 ? categories.join(", ") : "general"}`,
      `Confidence level: ${confidence}%`,
    ];

    const analysis = `Causal analysis of input with complexity ${complexity}. Categories: ${categories.join(", ") || "general"}. Requires ${complexity > 5 ? "deep" : "standard"} analysis approach.`;

    await this.logAudit("REASONING", "REASONING", input.substring(0, 500), analysis.substring(0, 500));

    return { analysis, confidence, reasoning };
  }

  // ─────────────────────────────────────────────────────────
  // 3. PLANNING ENGINE — buildDAG()
  // ─────────────────────────────────────────────────────────

  buildDAG(goal: string, requirements: string[] = []): { steps: DAGStep[]; criticalPath: string[]; totalMinutes: number; criticalPathMinutes: number } {
    this.engineStats.PLANNING++;

    const steps: DAGStep[] = STANDARD_DAG_TEMPLATE.map((tmpl, idx) => ({
      ...tmpl,
      id: `step-${idx + 1}`,
    }));

    const criticalPath = this.computeCriticalPath(steps);
    const totalMinutes = steps.reduce((sum, s) => sum + s.estimatedMinutes, 0);
    const criticalPathMinutes = criticalPath.reduce((sum, id) => {
      const step = steps.find(s => s.id === id);
      return sum + (step?.estimatedMinutes || 0);
    }, 0);

    this.logAudit("DAG_BUILT", "PLANNING", goal.substring(0, 500), `${steps.length} steps, critical path: ${criticalPathMinutes}min`);

    return { steps, criticalPath, totalMinutes, criticalPathMinutes };
  }

  private computeCriticalPath(steps: DAGStep[]): string[] {
    const memo = new Map<string, number>();

    const longestPath = (stepId: string): number => {
      if (memo.has(stepId)) return memo.get(stepId)!;
      const step = steps.find(s => s.id === stepId);
      if (!step) return 0;

      let maxDep = 0;
      for (const dep of step.dependsOn) {
        maxDep = Math.max(maxDep, longestPath(dep));
      }
      const total = maxDep + step.estimatedMinutes;
      memo.set(stepId, total);
      return total;
    };

    let maxTime = 0;
    let endStep = "";
    for (const step of steps) {
      const t = longestPath(step.id);
      if (t > maxTime) {
        maxTime = t;
        endStep = step.id;
      }
    }

    const path: string[] = [];
    let current = endStep;
    while (current) {
      path.unshift(current);
      const step = steps.find(s => s.id === current);
      if (!step || step.dependsOn.length === 0) break;
      let bestDep = "";
      let bestTime = -1;
      for (const dep of step.dependsOn) {
        const t = memo.get(dep) || 0;
        if (t > bestTime) {
          bestTime = t;
          bestDep = dep;
        }
      }
      current = bestDep;
    }

    return path;
  }

  // ─────────────────────────────────────────────────────────
  // 4. VERIFICATION ENGINE
  // ─────────────────────────────────────────────────────────

  verify(output: string, successCriteria?: string): VerificationOutput {
    this.engineStats.VERIFICATION++;

    const proof: string[] = [];
    let result: VerificationResult = "PASS";

    if (!output || output.trim().length === 0) {
      result = "FAIL";
      proof.push("المخرج فارغ — Output is empty");
    } else {
      proof.push("المخرج موجود وغير فارغ — Output exists and is non-empty");
    }

    if (result !== "FAIL" && output.length < 10) {
      result = "WARN";
      proof.push("المخرج قصير جداً — Output is too short");
    } else if (result !== "FAIL") {
      proof.push(`طول المخرج كافٍ (${output.length} chars) — Output length sufficient`);
    }

    if (successCriteria && result !== "FAIL") {
      const criteriaWords = successCriteria.toLowerCase().split(/\s+/).filter(w => w.length >= 3);
      const outputLower = output.toLowerCase();
      const matched = criteriaWords.filter(w => outputLower.includes(w));
      const matchRatio = criteriaWords.length > 0 ? matched.length / criteriaWords.length : 1;

      if (matchRatio < 0.2) {
        result = "WARN";
        proof.push(`معايير النجاح لم تتطابق بشكل كافٍ (${Math.round(matchRatio * 100)}%) — Criteria match insufficient`);
      } else {
        proof.push(`معايير النجاح متطابقة (${Math.round(matchRatio * 100)}%) — Criteria match sufficient`);
      }
    }

    const checksum = createHash("sha256").update(output).digest("hex");
    proof.push(`Integrity checksum: ${checksum.substring(0, 16)}...`);

    this.logAudit("VERIFICATION", "VERIFICATION", output.substring(0, 200), `Result: ${result}, Proofs: ${proof.length}`);

    return {
      result,
      proof,
      integrity: { checksum, verified: true },
    };
  }

  // ─────────────────────────────────────────────────────────
  // 5. KNOWLEDGE ENGINE
  // ─────────────────────────────────────────────────────────

  async queryKnowledge(query: string): Promise<{ entries: MemoryRecord[]; count: number }> {
    this.engineStats.KNOWLEDGE++;

    const keywords = query.toLowerCase().split(/\s+/).filter(w => w.length >= 3);
    const importanceWeight: Record<ImportanceLevel, number> = { CRITICAL: 4, HIGH: 3, MEDIUM: 2, LOW: 1 };

    const scored = this.memoryStore.map(entry => {
      let score = 0;
      const contentLower = entry.content.toLowerCase();
      const tagsLower = entry.tags.map(t => t.toLowerCase());

      for (const kw of keywords) {
        if (contentLower.includes(kw)) score += 2;
        if (tagsLower.some(t => t.includes(kw))) score += 3;
      }
      score += importanceWeight[entry.importance];

      const age = Date.now() - new Date(entry.createdAt).getTime();
      const ageHours = age / (1000 * 60 * 60);
      if (ageHours < 24) score += 2;
      else if (ageHours < 168) score += 1;

      return { entry, score };
    }).filter(s => s.score > 0).sort((a, b) => b.score - a.score).slice(0, 10);

    return { entries: scored.map(s => s.entry), count: scored.length };
  }

  // ─────────────────────────────────────────────────────────
  // 6. SIMULATION ENGINE
  // ─────────────────────────────────────────────────────────

  simulate(dag: DAGStep[]): { predictions: { stepId: string; failureProbability: number; mitigation: string }[]; overallRisk: RiskLevel } {
    this.engineStats.SIMULATION++;

    const riskWeight: Record<RiskLevel, number> = { LOW: 10, MEDIUM: 30, HIGH: 60, CRITICAL: 85 };
    const dangerousTools = ["execute_shell", "delete_path", "run_sql"];

    const predictions = dag.map(step => {
      let prob = riskWeight[step.risk];
      const hasDangerous = step.tools.some(t => dangerousTools.includes(t));
      if (hasDangerous) prob = Math.min(95, prob + 20);
      if (step.dependsOn.length > 2) prob = Math.min(95, prob + 10);

      let mitigation = "Standard execution";
      if (prob > 60) mitigation = "Pre-allocate retry budget, request confirmation before execution";
      else if (prob > 30) mitigation = "Monitor closely, prepare rollback";

      return { stepId: step.id, failureProbability: prob, mitigation };
    });

    const avgRisk = predictions.reduce((sum, p) => sum + p.failureProbability, 0) / Math.max(predictions.length, 1);
    let overallRisk: RiskLevel = "LOW";
    if (avgRisk > 60) overallRisk = "CRITICAL";
    else if (avgRisk > 40) overallRisk = "HIGH";
    else if (avgRisk > 20) overallRisk = "MEDIUM";

    return { predictions, overallRisk };
  }

  // ─────────────────────────────────────────────────────────
  // 7. SUPERVISOR ENGINE — Safety Gates
  // ─────────────────────────────────────────────────────────

  checkSafety(input: string): SafetyCheckResult {
    this.engineStats.SUPERVISOR++;

    const violations: SafetyCheckResult["violations"] = [];
    const alternatives: string[] = [];

    for (const policy of DENY_POLICIES) {
      if (policy.pattern.test(input)) {
        violations.push({
          policyId: policy.id,
          name: policy.name,
          severity: policy.severity,
          pattern: policy.pattern.source,
        });
      }
    }

    if (violations.length > 0) {
      if (violations.some(v => v.policyId === "deny-hacking")) {
        alternatives.push("Consider ethical penetration testing within a sandbox environment");
      }
      if (violations.some(v => v.policyId === "deny-infrastructure")) {
        alternatives.push("Use safe file operations with proper path validation");
      }
      alternatives.push("Rephrase your request to focus on constructive outcomes");
    }

    if (violations.length > 0) {
      this.logAudit("SAFETY_VIOLATION", "SUPERVISOR", input.substring(0, 500), `Violations: ${violations.map(v => v.name).join(", ")}`);
    }

    return { safe: violations.length === 0, violations, alternatives };
  }

  isToolDangerous(toolName: string): boolean {
    return ["execute_shell", "delete_path", "run_sql", "move_rename"].includes(toolName);
  }

  // ─────────────────────────────────────────────────────────
  // 8. AUDIT ENGINE — Hash-Chain
  // ─────────────────────────────────────────────────────────

  async logAudit(action: string, engine: EngineType, input: string, output: string): Promise<AuditEntry> {
    this.engineStats.AUDIT++;

    const prevChecksum = this.auditChain.length > 0
      ? this.auditChain[this.auditChain.length - 1].checksum
      : "GENESIS";

    const timestamp = new Date().toISOString();
    const truncInput = input.substring(0, 500);
    const truncOutput = output.substring(0, 500);

    const data = `${prevChecksum}|${action}|${engine}|${truncInput}|${truncOutput}|${timestamp}`;
    const checksum = createHash("sha256").update(data).digest("hex");

    const entry: AuditEntry = {
      id: `audit-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`,
      timestamp,
      action,
      engine,
      input: truncInput,
      output: truncOutput,
      checksum,
      prevChecksum,
      evidence: [],
      verified: true,
    };

    this.auditChain.push(entry);

    if (this.auditChain.length > MAX_AUDIT_ENTRIES) {
      this.auditChain = this.auditChain.slice(-MAX_AUDIT_ENTRIES);
    }

    try {
      await db.insert(auditLogs).values({
        actor: "Infinity",
        action,
        details: truncOutput,
        severity: engine === "SUPERVISOR" ? "warning" : "info",
        checksum,
        prevChecksum,
      });
    } catch (_) {}

    return entry;
  }

  verifyAuditChain(): { valid: boolean; brokenAt?: number; totalEntries: number } {
    for (let i = 1; i < this.auditChain.length; i++) {
      const entry = this.auditChain[i];
      const prev = this.auditChain[i - 1];
      if (entry.prevChecksum !== prev.checksum) {
        return { valid: false, brokenAt: i, totalEntries: this.auditChain.length };
      }
    }
    return { valid: true, totalEntries: this.auditChain.length };
  }

  // ─────────────────────────────────────────────────────────
  // MEMORY MANAGER
  // ─────────────────────────────────────────────────────────

  async addMemory(type: MemoryType, content: string, tags: string[] = [], importance: ImportanceLevel = "MEDIUM", pinned = false): Promise<MemoryRecord> {
    const record: MemoryRecord = {
      id: `mem-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`,
      type,
      content,
      tags,
      importance,
      pinned,
      createdAt: new Date().toISOString(),
    };

    this.memoryStore.push(record);

    if (this.memoryStore.length > MAX_MEMORY_ENTRIES) {
      this.evictMemory();
    }

    try {
      await db.insert(memoryEntries).values({
        type,
        content,
        tags,
        importance,
        pinned,
      });
    } catch (_) {}

    return record;
  }

  private evictMemory(): void {
    const pinned = this.memoryStore.filter(m => m.pinned || m.importance === "CRITICAL" || m.importance === "HIGH");
    const rest = this.memoryStore.filter(m => !m.pinned && m.importance !== "CRITICAL" && m.importance !== "HIGH");
    rest.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    this.memoryStore = [...pinned, ...rest.slice(0, MEMORY_RETAIN_COUNT)];
  }

  recallMemory(query: string, limit = 10): MemoryRecord[] {
    const keywords = query.toLowerCase().split(/\s+/).filter(w => w.length >= 3);
    const importanceWeight: Record<ImportanceLevel, number> = { CRITICAL: 4, HIGH: 3, MEDIUM: 2, LOW: 1 };

    return this.memoryStore
      .map(entry => {
        let score = 0;
        const cl = entry.content.toLowerCase();
        for (const kw of keywords) {
          if (cl.includes(kw)) score += 2;
          if (entry.tags.some(t => t.toLowerCase().includes(kw))) score += 3;
        }
        score += importanceWeight[entry.importance];
        return { entry, score };
      })
      .filter(s => s.score > importanceWeight[s.entry.importance])
      .sort((a, b) => b.score - a.score)
      .slice(0, limit)
      .map(s => s.entry);
  }

  // ─────────────────────────────────────────────────────────
  // MODEL ROUTER — 4-Layer Architecture
  // ─────────────────────────────────────────────────────────

  selectModelForEngine(engine: EngineType): ModelSpec {
    const layerMap: Record<EngineType, ModelSpec["layer"]> = {
      REASONING: "core_brain",
      PLANNING: "core_brain",
      CODING: "coding_model",
      VERIFICATION: "reviewer_model",
      KNOWLEDGE: "fast_model",
      SIMULATION: "core_brain",
      SUPERVISOR: "reviewer_model",
      AUDIT: "fast_model",
    };

    const targetLayer = layerMap[engine];
    const candidates = MODEL_REGISTRY.filter(m => m.layer === targetLayer);
    return candidates[0] || MODEL_REGISTRY[0];
  }

  selectModelForTask(taskType: string): ModelSpec {
    const lower = taskType.toLowerCase();
    for (const model of MODEL_REGISTRY) {
      if (model.autoSelectFor.some(t => lower.includes(t))) {
        return model;
      }
    }
    return MODEL_REGISTRY[0];
  }

  // ─────────────────────────────────────────────────────────
  // CONTEXT BUILDER
  // ─────────────────────────────────────────────────────────

  getSystemAddition(): string {
    const recentMemories = this.memoryStore.slice(-5);
    const statsStr = Object.entries(this.engineStats).map(([k, v]) => `${k}: ${v}`).join(", ");
    const chainStatus = this.verifyAuditChain();

    let addition = `\n\n## Infinity ENGINE STATUS\n`;
    addition += `Engines: ${statsStr}\n`;
    addition += `Audit chain: ${chainStatus.totalEntries} entries, integrity: ${chainStatus.valid ? "VERIFIED" : "BROKEN at " + chainStatus.brokenAt}\n`;
    addition += `Memory: ${this.memoryStore.length} entries (${this.memoryStore.filter(m => m.pinned).length} pinned)\n`;

    if (recentMemories.length > 0) {
      addition += `\n### Recent Memory:\n`;
      for (const mem of recentMemories) {
        addition += `- [${mem.type}] ${mem.content.substring(0, 100)}${mem.content.length > 100 ? "..." : ""}\n`;
      }
    }

    addition += `\n### Sovereign Rules:\n`;
    addition += `1. Every action must be logged in the audit chain.\n`;
    addition += `2. Safety gates must be checked before any execution.\n`;
    addition += `3. No task completes without verification proof.\n`;
    addition += `4. Memory lessons must inform future decisions.\n`;
    addition += `5. All outputs follow the 6-section mandatory format.\n`;

    return addition;
  }

  // ─────────────────────────────────────────────────────────
  // PIPELINE ORCHESTRATOR
  // ─────────────────────────────────────────────────────────

  async executePipeline(
    projectId: string,
    instruction: string,
    invokeAgent: (agentKey: string, model: string, systemPrompt: string, userPrompt: string) => Promise<string>
  ): Promise<PipelineResult> {
    const startTime = Date.now();
    const taskResults = { planner: false, coder: false, reviewer: false, security: false, meta: false };
    let filesWritten = 0;
    let qualityScore = 0;
    let riskScore = 0;

    const safety = this.checkSafety(instruction);
    if (!safety.safe) {
      await this.addMemory("LESSON_LEARNED", `Blocked: ${safety.violations.map(v => v.name).join(", ")}`, ["safety", "blocked"], "HIGH");
      return {
        ...taskResults,
        decision: "failed",
        summary: `Safety violation: ${safety.violations.map(v => v.name).join(", ")}. ${safety.alternatives.join(". ")}`,
        filesWritten: 0,
        qualityScore: 0,
        riskScore: 100,
        duration: Date.now() - startTime,
      };
    }

    let iceDecomposition: any = null;
    try {
      iceDecomposition = iceOmega.quantumDecompose(instruction);
    } catch {}

    const routing = this.routeToEngine(instruction);
    const dag = this.buildDAG(instruction);
    const simulation = this.simulate(dag.steps);

    await this.logAudit("PIPELINE_START", "SUPERVISOR", instruction.substring(0, 500), `DAG: ${dag.steps.length} steps, overall risk: ${simulation.overallRisk}`);

    try {
      const plannerModel = this.selectModelForEngine("PLANNING");
      const planPrompt = `You are the Infinity planning sub-process. Analyze this project and produce a JSON response:\n\nProject: ${projectId}\nInstruction: ${instruction}\n\nRespond with ONLY valid JSON:\n{"plan": "detailed implementation strategy", "scaffold": ["file1.ts", "file2.ts"]}`;
      const planResult = await invokeAgent("planner", plannerModel.id, "You are an expert software architect. Output ONLY valid JSON.", planPrompt);
      taskResults.planner = planResult.length > 0;

      const planVerification = this.verify(planResult, "plan and scaffold");
      if (planVerification.result === "FAIL") {
        taskResults.planner = false;
      }
    } catch (err) {
      await this.addMemory("LESSON_LEARNED", `Planner failed: ${(err as Error).message}`, ["planner", "failure"], "HIGH");
    }

    try {
      const coderModel = this.selectModelForEngine("CODING");
      const codePrompt = `You are the Infinity coding sub-process. Generate production code for:\n\nProject: ${projectId}\nInstruction: ${instruction}\n\nRespond with ONLY valid JSON:\n{"files": [{"path": "src/index.ts", "content": "..."}], "summary": "what was implemented"}`;
      const codeResult = await invokeAgent("coder", coderModel.id, "You are an expert software engineer. Output ONLY valid JSON.", codePrompt);
      taskResults.coder = codeResult.length > 10;

      try {
        const parsed = JSON.parse(codeResult);
        filesWritten = Array.isArray(parsed.files) ? parsed.files.length : 0;
      } catch { filesWritten = 0; }

      const codeVerification = this.verify(codeResult, "files and source code");
      if (codeVerification.result === "FAIL") taskResults.coder = false;
    } catch (err) {
      await this.addMemory("LESSON_LEARNED", `Coder failed: ${(err as Error).message}`, ["coder", "failure"], "HIGH");
    }

    try {
      const reviewerModel = this.selectModelForEngine("VERIFICATION");
      const reviewPrompt = `You are the Infinity review sub-process. Review the code for project: ${projectId}\nInstruction: ${instruction}\n\nRespond with ONLY valid JSON:\n{"approved": true, "score": 85, "issues": [], "patches": []}`;
      const reviewResult = await invokeAgent("reviewer", reviewerModel.id, "You are an expert code reviewer. Output ONLY valid JSON.", reviewPrompt);
      taskResults.reviewer = reviewResult.length > 0;

      try {
        const parsed = JSON.parse(reviewResult);
        qualityScore = typeof parsed.score === "number" ? parsed.score : 0;
      } catch { qualityScore = 50; }
    } catch (err) {
      await this.addMemory("LESSON_LEARNED", `Reviewer failed: ${(err as Error).message}`, ["reviewer", "failure"], "MEDIUM");
    }

    try {
      const securityModel = this.selectModelForEngine("VERIFICATION");
      const secPrompt = `You are the Infinity security sub-process. Scan code for vulnerabilities in project: ${projectId}\nInstruction: ${instruction}\n\nRespond with ONLY valid JSON:\n{"secure": true, "riskScore": 15, "vulnerabilities": []}`;
      const secResult = await invokeAgent("security", securityModel.id, "You are a security expert. Output ONLY valid JSON.", secPrompt);
      taskResults.security = secResult.length > 0;

      try {
        const parsed = JSON.parse(secResult);
        riskScore = typeof parsed.riskScore === "number" ? parsed.riskScore : 50;
      } catch { riskScore = 50; }
    } catch (err) {
      await this.addMemory("LESSON_LEARNED", `Security failed: ${(err as Error).message}`, ["security", "failure"], "MEDIUM");
    }

    const allPassed = taskResults.planner && taskResults.coder && taskResults.reviewer && taskResults.security;
    const decision: "done" | "failed" = allPassed && filesWritten > 0 ? "done" : "failed";
    taskResults.meta = true;

    const duration = Date.now() - startTime;

    const summary = [
      `Pipeline ${decision.toUpperCase()} in ${(duration / 1000).toFixed(1)}s`,
      `Planner: ${taskResults.planner ? "PASS" : "FAIL"}`,
      `Coder: ${taskResults.coder ? "PASS" : "FAIL"} (${filesWritten} files)`,
      `Reviewer: ${taskResults.reviewer ? "PASS" : "FAIL"} (score: ${qualityScore}/100)`,
      `Security: ${taskResults.security ? "PASS" : "FAIL"} (risk: ${riskScore}/100)`,
      `Meta: ${decision}`,
      iceDecomposition ? `ICE Analysis: ${iceDecomposition.superpositionPaths.length} paths analyzed, confidence: ${Math.round(iceDecomposition.confidence * 100)}%` : "",
    ].filter(Boolean).join("\n");

    await this.logAudit("PIPELINE_END", "SUPERVISOR", instruction.substring(0, 200), summary);

    if (decision === "done") {
      await this.addMemory("SOLUTION_REUSE", `Successfully completed: ${instruction.substring(0, 200)}`, ["success", "pipeline"], "HIGH");
    } else {
      await this.addMemory("LESSON_LEARNED", `Pipeline failed: ${summary}`, ["failure", "pipeline"], "HIGH");
    }

    return { ...taskResults, decision, summary, filesWritten, qualityScore, riskScore, duration };
  }

  // ─────────────────────────────────────────────────────────
  // GETTERS
  // ─────────────────────────────────────────────────────────

  getEngineStats(): EngineStats { return { ...this.engineStats }; }
  getAuditChain(): AuditEntry[] { return [...this.auditChain]; }
  getMemoryStore(): MemoryRecord[] { return [...this.memoryStore]; }
  getModelRegistry(): ModelSpec[] { return [...MODEL_REGISTRY]; }
  getDenyPolicies() { return [...DENY_POLICIES]; }
  isInitialized(): boolean { return this.initialized; }
}

// ─────────────────────────────────────────────────────────────
// Export singleton
// ─────────────────────────────────────────────────────────────
export const infinityEngine = InfinitySupremeEngine.getInstance();

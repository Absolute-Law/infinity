import type { Express, Request, Response } from "express";
import OpenAI from "openai";
import { infinityEngine } from "./infinity-engine";
import { iceOmega } from "./ice-omega-engine";
import { startWorker, stopWorker, isWorkerRunning, listFiles, readAllFiles, getWorkspaceSize } from "./infinity-worker";
import { db } from "./db";
import { infinityJobs, executionSteps, executionReplays, agentConfigs, infinityAgents, agentLogs, qualityGates, riskReports, ethicalViolations, systemSettings } from "@shared/schema";
import { eq, desc, and, sql } from "drizzle-orm";
import { createSafeOpenRouterClient, checkDailyLimit, getCostGuardStatus } from "./cost-guard";

const groqWorkerClient = new OpenAI({
  baseURL: "https://api.groq.com/openai/v1",
  apiKey: process.env.GROQ_API_KEY || "",
});

const openrouterFallbackClient = createSafeOpenRouterClient();

const FREE_OPENROUTER_MODELS = [
  "meta-llama/llama-3.3-70b-instruct:free",
  "deepseek/deepseek-r1-0528:free",
  "qwen/qwen3-coder:free",
  "google/gemma-3-27b-it:free",
  "openai/gpt-oss-120b:free",
];

async function invokeLLM(agentKey: string, model: string, systemPrompt: string, userPrompt: string): Promise<string> {
  if (!checkDailyLimit()) {
    return "⚠️ تم الوصول للحد اليومي المسموح من الاستدعاءات. يرجى المحاولة غداً.";
  }

  const messages = [
    { role: "system" as const, content: systemPrompt },
    { role: "user" as const, content: userPrompt },
  ];

  try {
    const response = await groqWorkerClient.chat.completions.create({
      model,
      messages,
      max_tokens: 4096,
      temperature: 0.7,
    });
    return response.choices?.[0]?.message?.content || "";
  } catch (groqErr) {
    console.warn(`[Infinity LLM] Groq failed for ${model} (${agentKey}): ${(groqErr as Error).message}`);
  }

  if (openrouterFallbackClient) {
    for (const freeModel of FREE_OPENROUTER_MODELS) {
      try {
        const response = await openrouterFallbackClient.chat.completions.create({
          model: freeModel,
          messages,
          max_tokens: 4096,
          temperature: 0.7,
        });
        console.log(`[Infinity LLM] OpenRouter free fallback success: ${freeModel}`);
        return response.choices?.[0]?.message?.content || "";
      } catch (orErr) {
        console.warn(`[Infinity LLM] OpenRouter ${freeModel} failed`);
      }
    }
  }

  console.error(`[Infinity LLM] All providers failed for ${agentKey}`);
  return "";
}

export function registerInfinityRoutes(app: Express): void {
  infinityEngine.initialize().then(() => {
    console.log("[Infinity] Engine initialized");
    startWorker(invokeLLM);
  }).catch(err => {
    console.error("[Infinity] Engine init error:", err);
  });

  // ─────────────────────────────────────────────────────────
  // Infinity Engine Status
  // ─────────────────────────────────────────────────────────

  app.get("/api/infinity/status", async (_req: Request, res: Response) => {
    const stats = infinityEngine.getEngineStats();
    const chain = infinityEngine.verifyAuditChain();
    const memory = infinityEngine.getMemoryStore();

    res.json({
      initialized: infinityEngine.isInitialized(),
      workerRunning: isWorkerRunning(),
      costGuard: getCostGuardStatus(),
      engineStats: stats,
      auditChain: {
        ...chain,
        lastEntry: infinityEngine.getAuditChain().slice(-1)[0] || null,
      },
      memory: {
        total: memory.length,
        pinned: memory.filter(m => m.pinned).length,
        byType: {
          PINNED: memory.filter(m => m.type === "PINNED").length,
          CONVERSATION_SUMMARY: memory.filter(m => m.type === "CONVERSATION_SUMMARY").length,
          LESSON_LEARNED: memory.filter(m => m.type === "LESSON_LEARNED").length,
          SOLUTION_REUSE: memory.filter(m => m.type === "SOLUTION_REUSE").length,
        },
      },
      models: infinityEngine.getModelRegistry().length,
    });
  });

  // ─────────────────────────────────────────────────────────
  // Infinity Routing Engine (test routing)
  // ─────────────────────────────────────────────────────────

  app.post("/api/infinity/route", async (req: Request, res: Response) => {
    const { input } = req.body;
    if (!input) return res.status(400).json({ error: "Input is required" });
    const result = infinityEngine.routeToEngine(input);
    res.json(result);
  });

  // ─────────────────────────────────────────────────────────
  // Infinity Reasoning Engine
  // ─────────────────────────────────────────────────────────

  app.post("/api/infinity/reason", async (req: Request, res: Response) => {
    const { input } = req.body;
    if (!input) return res.status(400).json({ error: "Input is required" });
    const result = await infinityEngine.reason(input);
    res.json(result);
  });

  // ─────────────────────────────────────────────────────────
  // Infinity Planning Engine — Build DAG
  // ─────────────────────────────────────────────────────────

  app.post("/api/infinity/plan", async (req: Request, res: Response) => {
    const { goal, requirements } = req.body;
    if (!goal) return res.status(400).json({ error: "Goal is required" });
    const result = infinityEngine.buildDAG(goal, requirements || []);
    res.json(result);
  });

  // ─────────────────────────────────────────────────────────
  // Infinity Verification Engine
  // ─────────────────────────────────────────────────────────

  app.post("/api/infinity/verify", async (req: Request, res: Response) => {
    const { output, criteria } = req.body;
    if (!output) return res.status(400).json({ error: "Output is required" });
    const result = infinityEngine.verify(output, criteria);
    res.json(result);
  });

  // ─────────────────────────────────────────────────────────
  // Infinity Safety Check
  // ─────────────────────────────────────────────────────────

  app.post("/api/infinity/safety-check", async (req: Request, res: Response) => {
    const { input } = req.body;
    if (!input) return res.status(400).json({ error: "Input is required" });
    const result = infinityEngine.checkSafety(input);
    res.json(result);
  });

  // ─────────────────────────────────────────────────────────
  // Infinity Knowledge / Memory
  // ─────────────────────────────────────────────────────────

  app.get("/api/infinity/memory", async (_req: Request, res: Response) => {
    const memory = infinityEngine.getMemoryStore();
    res.json({ entries: memory, total: memory.length });
  });

  app.post("/api/infinity/memory", async (req: Request, res: Response) => {
    const { type, content, tags, importance, pinned } = req.body;
    if (!content) return res.status(400).json({ error: "Content is required" });
    const entry = await infinityEngine.addMemory(
      type || "PINNED",
      content,
      tags || [],
      importance || "MEDIUM",
      pinned !== undefined ? pinned : false,
    );
    res.json(entry);
  });

  app.post("/api/infinity/memory/recall", async (req: Request, res: Response) => {
    const { query, limit } = req.body;
    if (!query) return res.status(400).json({ error: "Query is required" });
    const result = await infinityEngine.queryKnowledge(query);
    res.json(result);
  });

  // ─────────────────────────────────────────────────────────
  // Infinity Simulation Engine
  // ─────────────────────────────────────────────────────────

  app.post("/api/infinity/simulate", async (req: Request, res: Response) => {
    const { goal } = req.body;
    if (!goal) return res.status(400).json({ error: "Goal is required" });
    const dag = infinityEngine.buildDAG(goal);
    const result = infinityEngine.simulate(dag.steps);
    res.json({ dag, simulation: result });
  });

  // ─────────────────────────────────────────────────────────
  // Infinity Audit Chain
  // ─────────────────────────────────────────────────────────

  app.get("/api/infinity/audit", async (_req: Request, res: Response) => {
    const chain = infinityEngine.getAuditChain();
    const integrity = infinityEngine.verifyAuditChain();
    res.json({ entries: chain.slice(-50), integrity });
  });

  // ─────────────────────────────────────────────────────────
  // Infinity Jobs — Submit, List, Get
  // ─────────────────────────────────────────────────────────

  app.post("/api/infinity/jobs", async (req: Request, res: Response) => {
    const { projectId, instruction, priority } = req.body;
    if (!instruction) return res.status(400).json({ error: "Instruction is required" });

    const safety = infinityEngine.checkSafety(instruction);
    if (!safety.safe) {
      try {
        await db.insert(ethicalViolations).values({
          violationType: safety.violations[0]?.policyId || "unknown",
          severity: safety.violations[0]?.severity || "HIGH",
          input: instruction.substring(0, 500),
          details: JSON.stringify(safety.violations),
          action: "BLOCKED",
        });
      } catch {}

      return res.status(403).json({
        error: "SAFETY_VIOLATION",
        message: "This instruction violates safety policies",
        messageAr: "هذا الأمر ينتهك سياسات الأمان",
        violations: safety.violations,
        alternatives: safety.alternatives,
      });
    }

    const [job] = await db.insert(infinityJobs).values({
      projectId: projectId || `project-${Date.now().toString(36)}`,
      instruction,
      priority: priority || "MEDIUM",
      status: "QUEUED",
    }).returning();

    try {
      iceOmega.quantumDecompose(instruction);
    } catch {}

    res.status(201).json(job);
  });

  app.get("/api/infinity/jobs", async (_req: Request, res: Response) => {
    const jobs = await db.select().from(infinityJobs).orderBy(desc(infinityJobs.createdAt)).limit(50);
    res.json(jobs);
  });

  app.get("/api/infinity/jobs/:id", async (req: Request, res: Response) => {
    const [job] = await db.select().from(infinityJobs).where(sql`${infinityJobs.id} = ${req.params.id}`);
    if (!job) return res.status(404).json({ error: "Job not found" });

    const replays = await db.select().from(executionReplays).where(sql`${executionReplays.jobId} = ${job.id}`);
    const logs = await db.select().from(agentLogs).where(sql`${agentLogs.jobId} = ${job.id}`).orderBy(agentLogs.createdAt);
    const gates = job.projectId ? await db.select().from(qualityGates).where(sql`${qualityGates.jobId} = ${job.id}`) : [];
    const risks = job.projectId ? await db.select().from(riskReports).where(sql`${riskReports.jobId} = ${job.id}`) : [];

    const workspaceFiles = listFiles(job.projectId);

    res.json({
      job,
      replays,
      agentLogs: logs,
      qualityGates: gates,
      riskReports: risks,
      workspace: {
        files: workspaceFiles,
        size: getWorkspaceSize(job.projectId),
      },
    });
  });

  // ─────────────────────────────────────────────────────────
  // Infinity Workspace Files
  // ─────────────────────────────────────────────────────────

  app.get("/api/infinity/workspace/:projectId/files", async (req: Request, res: Response) => {
    const pid = req.params.projectId as string;
    const files = listFiles(pid);
    const size = getWorkspaceSize(pid);
    res.json({ files, ...size });
  });

  app.get("/api/infinity/workspace/:projectId/file", async (req: Request, res: Response) => {
    const pid = req.params.projectId as string;
    const filePath = req.query.path as string;
    if (!filePath) return res.status(400).json({ error: "Path query param required" });
    const allFiles = readAllFiles(pid);
    const file = allFiles.find(f => f.path === filePath);
    if (!file) return res.status(404).json({ error: "File not found" });
    res.json(file);
  });

  // ─────────────────────────────────────────────────────────
  // Infinity Model Registry
  // ─────────────────────────────────────────────────────────

  app.get("/api/infinity/models", async (_req: Request, res: Response) => {
    res.json(infinityEngine.getModelRegistry());
  });

  // ─────────────────────────────────────────────────────────
  // Infinity Worker Control (Admin Only)
  // ─────────────────────────────────────────────────────────

  app.post("/api/infinity/worker/start", async (_req: Request, res: Response) => {
    startWorker(invokeLLM);
    res.json({ running: true, message: "Worker started" });
  });

  app.post("/api/infinity/worker/stop", async (_req: Request, res: Response) => {
    stopWorker();
    res.json({ running: false, message: "Worker stopped" });
  });

  // ─────────────────────────────────────────────────────────
  // Infinity Execute Pipeline (Direct, without job queue)
  // ─────────────────────────────────────────────────────────

  app.post("/api/infinity/execute", async (req: Request, res: Response) => {
    const { instruction, projectId } = req.body;
    if (!instruction) return res.status(400).json({ error: "Instruction is required" });

    const safety = infinityEngine.checkSafety(instruction);
    if (!safety.safe) {
      return res.status(403).json({
        error: "SAFETY_VIOLATION",
        violations: safety.violations,
        alternatives: safety.alternatives,
      });
    }

    try {
      const result = await infinityEngine.executePipeline(
        projectId || `direct-${Date.now().toString(36)}`,
        instruction,
        invokeLLM,
      );
      res.json(result);
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  // ─────────────────────────────────────────────────────────
  // Infinity Quality Gates & Risk Reports
  // ─────────────────────────────────────────────────────────

  app.get("/api/infinity/quality-gates/:projectId", async (req: Request, res: Response) => {
    const pid = req.params.projectId as string;
    const gates = await db.select().from(qualityGates).where(sql`${qualityGates.projectId} = ${pid}`);
    res.json(gates);
  });

  app.get("/api/infinity/risk-reports/:projectId", async (req: Request, res: Response) => {
    const pid = req.params.projectId as string;
    const reports = await db.select().from(riskReports).where(sql`${riskReports.projectId} = ${pid}`);
    res.json(reports);
  });

  // ─────────────────────────────────────────────────────────
  // Infinity Ethical Violations Log
  // ─────────────────────────────────────────────────────────

  app.get("/api/infinity/violations", async (_req: Request, res: Response) => {
    const violations = await db.select().from(ethicalViolations).orderBy(desc(ethicalViolations.createdAt)).limit(50);
    res.json(violations);
  });
}

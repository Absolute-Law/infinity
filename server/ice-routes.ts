import type { Express, Request, Response } from "express";
import OpenAI from "openai";
import { iceEngine } from "./ice-engine";
import { startWorker, stopWorker, isWorkerRunning, listFiles, readAllFiles, getWorkspaceSize } from "./ice-worker";
import { db } from "./db";
import { iceJobs, executionSteps, executionReplays, agentConfigs, iceAgents, agentLogs, qualityGates, riskReports, ethicalViolations, systemSettings } from "@shared/schema";
import { eq, desc, and, sql } from "drizzle-orm";

const openrouter = new OpenAI({
  baseURL: process.env.AI_INTEGRATIONS_OPENROUTER_BASE_URL,
  apiKey: process.env.AI_INTEGRATIONS_OPENROUTER_API_KEY,
});

async function invokeLLM(agentKey: string, model: string, systemPrompt: string, userPrompt: string): Promise<string> {
  try {
    const response = await openrouter.chat.completions.create({
      model,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
      max_tokens: 4096,
      temperature: 0.7,
    });
    return response.choices?.[0]?.message?.content || "";
  } catch (err) {
    console.error(`[ICE LLM] Error invoking ${model} for ${agentKey}:`, (err as Error).message);
    return "";
  }
}

export function registerIceRoutes(app: Express): void {
  iceEngine.initialize().then(() => {
    console.log("[ICE] Engine initialized");
    startWorker(invokeLLM);
  }).catch(err => {
    console.error("[ICE] Engine init error:", err);
  });

  // ─────────────────────────────────────────────────────────
  // ICE Engine Status
  // ─────────────────────────────────────────────────────────

  app.get("/api/ice/status", async (_req: Request, res: Response) => {
    const stats = iceEngine.getEngineStats();
    const chain = iceEngine.verifyAuditChain();
    const memory = iceEngine.getMemoryStore();

    res.json({
      initialized: iceEngine.isInitialized(),
      workerRunning: isWorkerRunning(),
      engineStats: stats,
      auditChain: {
        ...chain,
        lastEntry: iceEngine.getAuditChain().slice(-1)[0] || null,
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
      models: iceEngine.getModelRegistry().length,
    });
  });

  // ─────────────────────────────────────────────────────────
  // ICE Routing Engine (test routing)
  // ─────────────────────────────────────────────────────────

  app.post("/api/ice/route", async (req: Request, res: Response) => {
    const { input } = req.body;
    if (!input) return res.status(400).json({ error: "Input is required" });
    const result = iceEngine.routeToEngine(input);
    res.json(result);
  });

  // ─────────────────────────────────────────────────────────
  // ICE Reasoning Engine
  // ─────────────────────────────────────────────────────────

  app.post("/api/ice/reason", async (req: Request, res: Response) => {
    const { input } = req.body;
    if (!input) return res.status(400).json({ error: "Input is required" });
    const result = await iceEngine.reason(input);
    res.json(result);
  });

  // ─────────────────────────────────────────────────────────
  // ICE Planning Engine — Build DAG
  // ─────────────────────────────────────────────────────────

  app.post("/api/ice/plan", async (req: Request, res: Response) => {
    const { goal, requirements } = req.body;
    if (!goal) return res.status(400).json({ error: "Goal is required" });
    const result = iceEngine.buildDAG(goal, requirements || []);
    res.json(result);
  });

  // ─────────────────────────────────────────────────────────
  // ICE Verification Engine
  // ─────────────────────────────────────────────────────────

  app.post("/api/ice/verify", async (req: Request, res: Response) => {
    const { output, criteria } = req.body;
    if (!output) return res.status(400).json({ error: "Output is required" });
    const result = iceEngine.verify(output, criteria);
    res.json(result);
  });

  // ─────────────────────────────────────────────────────────
  // ICE Safety Check
  // ─────────────────────────────────────────────────────────

  app.post("/api/ice/safety-check", async (req: Request, res: Response) => {
    const { input } = req.body;
    if (!input) return res.status(400).json({ error: "Input is required" });
    const result = iceEngine.checkSafety(input);
    res.json(result);
  });

  // ─────────────────────────────────────────────────────────
  // ICE Knowledge / Memory
  // ─────────────────────────────────────────────────────────

  app.get("/api/ice/memory", async (_req: Request, res: Response) => {
    const memory = iceEngine.getMemoryStore();
    res.json({ entries: memory, total: memory.length });
  });

  app.post("/api/ice/memory", async (req: Request, res: Response) => {
    const { type, content, tags, importance, pinned } = req.body;
    if (!content) return res.status(400).json({ error: "Content is required" });
    const entry = await iceEngine.addMemory(
      type || "PINNED",
      content,
      tags || [],
      importance || "MEDIUM",
      pinned !== undefined ? pinned : false,
    );
    res.json(entry);
  });

  app.post("/api/ice/memory/recall", async (req: Request, res: Response) => {
    const { query, limit } = req.body;
    if (!query) return res.status(400).json({ error: "Query is required" });
    const result = await iceEngine.queryKnowledge(query);
    res.json(result);
  });

  // ─────────────────────────────────────────────────────────
  // ICE Simulation Engine
  // ─────────────────────────────────────────────────────────

  app.post("/api/ice/simulate", async (req: Request, res: Response) => {
    const { goal } = req.body;
    if (!goal) return res.status(400).json({ error: "Goal is required" });
    const dag = iceEngine.buildDAG(goal);
    const result = iceEngine.simulate(dag.steps);
    res.json({ dag, simulation: result });
  });

  // ─────────────────────────────────────────────────────────
  // ICE Audit Chain
  // ─────────────────────────────────────────────────────────

  app.get("/api/ice/audit", async (_req: Request, res: Response) => {
    const chain = iceEngine.getAuditChain();
    const integrity = iceEngine.verifyAuditChain();
    res.json({ entries: chain.slice(-50), integrity });
  });

  // ─────────────────────────────────────────────────────────
  // ICE Jobs — Submit, List, Get
  // ─────────────────────────────────────────────────────────

  app.post("/api/ice/jobs", async (req: Request, res: Response) => {
    const { projectId, instruction, priority } = req.body;
    if (!instruction) return res.status(400).json({ error: "Instruction is required" });

    const safety = iceEngine.checkSafety(instruction);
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

    const [job] = await db.insert(iceJobs).values({
      projectId: projectId || `project-${Date.now().toString(36)}`,
      instruction,
      priority: priority || "MEDIUM",
      status: "QUEUED",
    }).returning();

    res.status(201).json(job);
  });

  app.get("/api/ice/jobs", async (_req: Request, res: Response) => {
    const jobs = await db.select().from(iceJobs).orderBy(desc(iceJobs.createdAt)).limit(50);
    res.json(jobs);
  });

  app.get("/api/ice/jobs/:id", async (req: Request, res: Response) => {
    const [job] = await db.select().from(iceJobs).where(sql`${iceJobs.id} = ${req.params.id}`);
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
  // ICE Workspace Files
  // ─────────────────────────────────────────────────────────

  app.get("/api/ice/workspace/:projectId/files", async (req: Request, res: Response) => {
    const pid = req.params.projectId as string;
    const files = listFiles(pid);
    const size = getWorkspaceSize(pid);
    res.json({ files, ...size });
  });

  app.get("/api/ice/workspace/:projectId/file", async (req: Request, res: Response) => {
    const pid = req.params.projectId as string;
    const filePath = req.query.path as string;
    if (!filePath) return res.status(400).json({ error: "Path query param required" });
    const allFiles = readAllFiles(pid);
    const file = allFiles.find(f => f.path === filePath);
    if (!file) return res.status(404).json({ error: "File not found" });
    res.json(file);
  });

  // ─────────────────────────────────────────────────────────
  // ICE Model Registry
  // ─────────────────────────────────────────────────────────

  app.get("/api/ice/models", async (_req: Request, res: Response) => {
    res.json(iceEngine.getModelRegistry());
  });

  // ─────────────────────────────────────────────────────────
  // ICE Worker Control (Admin Only)
  // ─────────────────────────────────────────────────────────

  app.post("/api/ice/worker/start", async (_req: Request, res: Response) => {
    startWorker(invokeLLM);
    res.json({ running: true, message: "Worker started" });
  });

  app.post("/api/ice/worker/stop", async (_req: Request, res: Response) => {
    stopWorker();
    res.json({ running: false, message: "Worker stopped" });
  });

  // ─────────────────────────────────────────────────────────
  // ICE Execute Pipeline (Direct, without job queue)
  // ─────────────────────────────────────────────────────────

  app.post("/api/ice/execute", async (req: Request, res: Response) => {
    const { instruction, projectId } = req.body;
    if (!instruction) return res.status(400).json({ error: "Instruction is required" });

    const safety = iceEngine.checkSafety(instruction);
    if (!safety.safe) {
      return res.status(403).json({
        error: "SAFETY_VIOLATION",
        violations: safety.violations,
        alternatives: safety.alternatives,
      });
    }

    try {
      const result = await iceEngine.executePipeline(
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
  // ICE Quality Gates & Risk Reports
  // ─────────────────────────────────────────────────────────

  app.get("/api/ice/quality-gates/:projectId", async (req: Request, res: Response) => {
    const pid = req.params.projectId as string;
    const gates = await db.select().from(qualityGates).where(sql`${qualityGates.projectId} = ${pid}`);
    res.json(gates);
  });

  app.get("/api/ice/risk-reports/:projectId", async (req: Request, res: Response) => {
    const pid = req.params.projectId as string;
    const reports = await db.select().from(riskReports).where(sql`${riskReports.projectId} = ${pid}`);
    res.json(reports);
  });

  // ─────────────────────────────────────────────────────────
  // ICE Ethical Violations Log
  // ─────────────────────────────────────────────────────────

  app.get("/api/ice/violations", async (_req: Request, res: Response) => {
    const violations = await db.select().from(ethicalViolations).orderBy(desc(ethicalViolations.createdAt)).limit(50);
    res.json(violations);
  });
}

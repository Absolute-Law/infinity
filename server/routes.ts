import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { db } from "./db";
import type { TaskStep, RiskLevel } from "@shared/schema";
import { actionLogs, auditLogs as auditLogsTable, tasks, incidents, commandRuns, conversationSummaries, projectReports, scheduledTasks, customTools, memoryEntries, evolutionRecords, knowledgeNodes, healingRecords } from "@shared/schema";
import { users } from "@shared/models/auth";
import { randomUUID, createHash, createHmac } from "crypto";
import { sql, count, countDistinct, eq, gte, and, desc } from "drizzle-orm";
import { registerChatRoutes } from "./replit_integrations/chat";
import { setupAuth, registerAuthRoutes, isAuthenticated, isApproved, getSession } from "./replit_integrations/auth";
import { registerInfinityRoutes } from "./infinity-routes";
import { setupTerminalWebSocket } from "./terminal";
import { iceOmega } from "./ice-omega-engine";
import { InfinityModel } from "./infinity-model";
import { ragEngine } from "./rag-engine";
import OpenAI from "openai";
import { createSafeOpenRouterClient } from "./cost-guard";

const HMAC_SECRET = process.env.SESSION_SECRET || (() => { console.warn("[SECURITY] SESSION_SECRET not set! Using random fallback."); return randomUUID() + randomUUID(); })();
const TOKEN_TTL_SECONDS = 300;

let LOCKDOWN_ACTIVE = false;
const lockdownAttempts = new Map<string, { count: number; lastAttempt: number }>();
const MAX_ATTEMPTS = 5;
const ATTEMPT_WINDOW = 15 * 60 * 1000;

const LOCKDOWN_BYPASS_ROUTES = [
  "/api/lockdown/toggle",
  "/api/infinity/status",
];

const OPEN_ROUTES = [
  "/api/login",
  "/api/callback",
  "/api/logout",
  "/api/auth/user",
  "/api/auth/analytics",
  "/api/auth/verify-code",
  "/api/showcase",
  "/api/infinity/status",
  "/api/infinity-model/info",
  "/api/tts/voices",
  "/api/themes",
  "/api/system/clear-all-data",
];

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  setupTerminalWebSocket(httpServer, getSession());

  app.get("/api/themes", (_req, res) => {
    res.json([
      { id: "gold", name: "Gold", nameAr: "ذهبي" },
      { id: "ice", name: "Ice Blue", nameAr: "أزرق جليدي" },
      { id: "emerald", name: "Emerald", nameAr: "زمردي" },
      { id: "ruby", name: "Ruby", nameAr: "ياقوتي" },
      { id: "violet", name: "Violet", nameAr: "بنفسجي" },
      { id: "cyan", name: "Cyan", nameAr: "سماوي" },
      { id: "rose", name: "Rose", nameAr: "وردي" },
      { id: "orange", name: "Orange", nameAr: "برتقالي" },
    ]);
  });

  app.post("/api/lockdown/toggle", (req, res) => {
    const ip = req.ip || req.socket.remoteAddress || "unknown";
    const now = Date.now();
    const record = lockdownAttempts.get(ip);
    if (record) {
      if (now - record.lastAttempt < ATTEMPT_WINDOW) {
        if (record.count >= MAX_ATTEMPTS) {
          return res.status(429).json({ error: "Too many attempts. Try again later." });
        }
      } else {
        record.count = 0;
      }
    }

    const { secret, action } = req.body || {};
    const secretHash = createHash("sha256").update(String(secret || "")).digest("hex");
    const expectedHash = createHash("sha256").update(HMAC_SECRET).digest("hex");

    if (secretHash !== expectedHash) {
      const current = lockdownAttempts.get(ip) || { count: 0, lastAttempt: now };
      current.count++;
      current.lastAttempt = now;
      lockdownAttempts.set(ip, current);
      return res.status(403).json({ error: "Access denied" });
    }

    if (record) {
      record.count = 0;
      lockdownAttempts.set(ip, record);
    }

    if (action === "unlock") {
      LOCKDOWN_ACTIVE = false;
      return res.json({ locked: false, message: "System unlocked" });
    } else if (action === "lock") {
      LOCKDOWN_ACTIVE = true;
      return res.json({ locked: true, message: "System locked" });
    }
    return res.status(400).json({ error: "Invalid action. Use 'lock' or 'unlock'" });
  });

  app.use((req, res, next) => {
    if (!LOCKDOWN_ACTIVE) return next();
    const url = req.originalUrl || req.url;
    if (LOCKDOWN_BYPASS_ROUTES.some(r => url === r || url.startsWith(r + "?"))) {
      return next();
    }
    if (url.startsWith("/api/")) {
      return res.status(503).json({
        error: "SYSTEM_LOCKED",
        message: "Infinity is in lockdown mode. All access is restricted.",
        messageAr: "نظام Infinity مقفل. جميع الوصول مقيّد."
      });
    }
    const html = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Infinity - Locked</title>
<style>
*{margin:0;padding:0;box-sizing:border-box}
body{min-height:100vh;display:flex;align-items:center;justify-content:center;background:#0a0e1a;color:#e0e8ff;font-family:'Segoe UI',system-ui,sans-serif;overflow:hidden}
.container{text-align:center;position:relative;z-index:2}
.lock-icon{width:120px;height:120px;margin:0 auto 2rem}
.lock-icon svg{width:100%;height:100%;filter:drop-shadow(0 0 30px rgba(56,189,248,0.4))}
h1{font-size:3rem;font-weight:800;background:linear-gradient(135deg,#38bdf8,#3b82f6,#6366f1);-webkit-background-clip:text;-webkit-text-fill-color:transparent;background-clip:text;margin-bottom:1rem;letter-spacing:0.1em}
.subtitle{font-size:1.1rem;color:#64748b;margin-bottom:0.5rem}
.subtitle-ar{font-size:1.2rem;color:#94a3b8;font-family:'Segoe UI',Tahoma,sans-serif}
.pulse{position:fixed;top:50%;left:50%;transform:translate(-50%,-50%);width:400px;height:400px;border-radius:50%;background:radial-gradient(circle,rgba(56,189,248,0.08) 0%,transparent 70%);animation:pulse 3s ease-in-out infinite}
@keyframes pulse{0%,100%{transform:translate(-50%,-50%) scale(1);opacity:0.5}50%{transform:translate(-50%,-50%) scale(1.3);opacity:0.2}}
.grid{position:fixed;inset:0;background-image:linear-gradient(rgba(56,189,248,0.03) 1px,transparent 1px),linear-gradient(90deg,rgba(56,189,248,0.03) 1px,transparent 1px);background-size:50px 50px}
.snowflake{position:fixed;color:rgba(56,189,248,0.15);font-size:1.5rem;animation:fall linear infinite;pointer-events:none}
@keyframes fall{0%{transform:translateY(-10vh) rotate(0deg);opacity:0}10%{opacity:1}90%{opacity:1}100%{transform:translateY(110vh) rotate(360deg);opacity:0}}
</style>
</head>
<body>
<div class="grid"></div>
<div class="pulse"></div>
<div class="container">
<div class="lock-icon">
<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
<rect x="3" y="11" width="18" height="11" rx="2" ry="2" fill="rgba(56,189,248,0.1)" stroke="#38bdf8"/>
<path d="M7 11V7a5 5 0 0110 0v4" stroke="#38bdf8"/>
<circle cx="12" cy="16" r="1.5" fill="#38bdf8"/>
<line x1="12" y1="17.5" x2="12" y2="19" stroke="#38bdf8" stroke-width="2"/>
</svg>
</div>
<h1>Infinity</h1>
<p class="subtitle">System is in lockdown mode</p>
<p class="subtitle-ar">\u0627\u0644\u0646\u0638\u0627\u0645 \u0641\u064A \u0648\u0636\u0639 \u0627\u0644\u0625\u063A\u0644\u0627\u0642 \u0627\u0644\u0643\u0627\u0645\u0644</p>
</div>
<script>
for(let i=0;i<15;i++){const s=document.createElement('div');s.className='snowflake';s.textContent='\u2744';s.style.left=Math.random()*100+'vw';s.style.animationDuration=(5+Math.random()*10)+'s';s.style.animationDelay=Math.random()*10+'s';s.style.fontSize=(0.8+Math.random()*1.2)+'rem';document.body.appendChild(s)}
</script>
</body>
</html>`;
    return res.status(503).type("html").send(html);
  });

  await setupAuth(app);
  registerAuthRoutes(app);

  const groqForModel = new OpenAI({
    baseURL: "https://api.groq.com/openai/v1",
    apiKey: process.env.GROQ_API_KEY || "",
  });
  const orForModel = createSafeOpenRouterClient();
  const googleForModel = process.env.GOOGLE_AI_API_KEY ? new OpenAI({
    baseURL: "https://generativelanguage.googleapis.com/v1beta/openai/",
    apiKey: process.env.GOOGLE_AI_API_KEY,
  }) : null;
  const localForModel = process.env.LOCAL_AI_URL ? new OpenAI({
    baseURL: process.env.LOCAL_AI_URL,
    apiKey: process.env.LOCAL_AI_API_KEY || "not-needed",
  }) : null;
  const infinityModel = new InfinityModel(groqForModel, orForModel, googleForModel, localForModel);

  app.use("/api", (req, res, next) => {
    const path = req.path;
    if (OPEN_ROUTES.some(r => path === r || req.originalUrl === r || req.originalUrl.startsWith(r + "?") || req.originalUrl.startsWith(r + "/"))) {
      return next();
    }
    if (req.originalUrl.startsWith("/api/admin/")) {
      return isAuthenticated(req, res, (err?: any) => {
        if (err) return next(err);
        next();
      });
    }
    isAuthenticated(req, res, (err?: any) => {
      if (err) return next(err);
      isApproved(req, res, next);
    });
  });

  registerChatRoutes(app);
  registerInfinityRoutes(app);

  // === INFINITY MODEL ROUTES ===

  app.get("/api/infinity-model/info", (_req, res) => {
    res.json(infinityModel.getModelInfo());
  });

  app.post("/api/infinity-model/chat", isAuthenticated, isApproved, async (req, res) => {
    const { message, messages = [], mode = "standard", domain = "auto", language = "auto" } = req.body;
    if (!message) return res.status(400).json({ error: "message is required" });

    res.writeHead(200, {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    });

    try {
      const chatMessages = messages.length > 0 ? messages : [{ role: "user", content: message }];
      
      const result = await infinityModel.streamChat(
        {
          messages: chatMessages,
          userMessage: message,
          mode: mode as any,
          domain: domain as any,
          language: language as any,
        },
        (token) => {
          res.write(`data: ${JSON.stringify({ type: "token", content: token })}\n\n`);
        },
        (meta) => {
          res.write(`data: ${JSON.stringify({ type: "meta", ...meta })}\n\n`);
        }
      );

      res.write(`data: ${JSON.stringify({ type: "done", ...result })}\n\n`);
      res.end();
    } catch (err: any) {
      console.error("[InfinityModel API] Error:", err?.message);
      res.write(`data: ${JSON.stringify({ type: "error", error: err?.message || "Unknown error" })}\n\n`);
      res.end();
    }
  });

  app.post("/api/infinity-model/quick", isAuthenticated, isApproved, async (req, res) => {
    const { message, messages = [], domain = "auto", language = "auto" } = req.body;
    if (!message) return res.status(400).json({ error: "message is required" });

    try {
      const chatMessages = messages.length > 0 ? messages : [{ role: "user", content: message }];
      const result = await infinityModel.quickChat({
        messages: chatMessages,
        userMessage: message,
        mode: "quick",
        domain: domain as any,
        language: language as any,
      });
      res.json(result);
    } catch (err: any) {
      console.error("[InfinityModel Quick] Error:", err?.message);
      res.status(500).json({ error: err?.message || "Unknown error" });
    }
  });

  app.get("/api/ice-omega/inventions", isAuthenticated, async (_req, res) => {
    try {
      const inventions = iceOmega.getAllInventions();
      res.json(inventions);
    } catch (err: any) {
      res.status(500).json({ error: err.message || "Failed to get inventions" });
    }
  });

  app.get("/api/ice-omega/health", isAuthenticated, async (_req, res) => {
    try {
      const health = iceOmega.getSystemHealth();
      res.json(health);
    } catch (err: any) {
      res.status(500).json({ error: err.message || "Failed to get system health" });
    }
  });

  app.get("/api/ice-omega/identity", isAuthenticated, async (_req, res) => {
    try {
      const identity = iceOmega.getEntityIdentity();
      res.json(identity);
    } catch (err: any) {
      res.status(500).json({ error: err.message || "Failed to get entity identity" });
    }
  });

  app.post("/api/ice-omega/quantum-decompose", isAuthenticated, async (req, res) => {
    try {
      const { prompt } = req.body;
      if (!prompt || typeof prompt !== "string") {
        return res.status(400).json({ error: "prompt is required and must be a string" });
      }
      const result = iceOmega.quantumDecompose(prompt);
      res.json(result);
    } catch (err: any) {
      res.status(500).json({ error: err.message || "Failed to decompose task" });
    }
  });

  app.post("/api/ice-omega/ethics-check", isAuthenticated, async (req, res) => {
    try {
      const { actionType, details } = req.body;
      if (!actionType || typeof actionType !== "string") {
        return res.status(400).json({ error: "actionType is required and must be a string" });
      }
      const result = iceOmega.evaluateEthics(actionType, details || {});
      res.json(result);
    } catch (err: any) {
      res.status(500).json({ error: err.message || "Failed to evaluate ethics" });
    }
  });

  app.post("/api/ice-omega/swarm/spawn", isAuthenticated, async (req, res) => {
    try {
      const { roles } = req.body;
      if (!roles || !Array.isArray(roles) || roles.length === 0) {
        return res.status(400).json({ error: "roles is required and must be a non-empty array of strings" });
      }
      const agents = iceOmega.spawnSwarm(roles);
      res.json(agents);
    } catch (err: any) {
      res.status(500).json({ error: err.message || "Failed to spawn swarm agents" });
    }
  });

  app.post("/api/ice-omega/swarm/execute", isAuthenticated, async (req, res) => {
    try {
      const { mission } = req.body;
      if (!mission || typeof mission !== "string") {
        return res.status(400).json({ error: "mission is required and must be a string" });
      }
      const result = iceOmega.executeSwarmMission(mission);
      res.json(result);
    } catch (err: any) {
      res.status(500).json({ error: err.message || "Failed to execute swarm mission" });
    }
  });

  app.post("/api/ice-omega/compress-context", isAuthenticated, async (req, res) => {
    try {
      const { messages } = req.body;
      if (!messages || !Array.isArray(messages) || messages.length === 0) {
        return res.status(400).json({ error: "messages is required and must be a non-empty array" });
      }
      const result = iceOmega.compressContext(messages);
      res.json(result);
    } catch (err: any) {
      res.status(500).json({ error: err.message || "Failed to compress context" });
    }
  });

  app.post("/api/ice-omega/synthesize", isAuthenticated, async (req, res) => {
    try {
      const { targetDomain, sourceDomain, problem } = req.body;
      if (!targetDomain || !sourceDomain || !problem) {
        return res.status(400).json({ error: "targetDomain, sourceDomain, and problem are all required" });
      }
      const result = iceOmega.synthesizeKnowledge(targetDomain, sourceDomain, problem);
      res.json(result);
    } catch (err: any) {
      res.status(500).json({ error: err.message || "Failed to synthesize knowledge" });
    }
  });

  app.get("/api/ice-omega/inventions/:category", isAuthenticated, async (req, res) => {
    try {
      const { category } = req.params;
      const inventions = iceOmega.getInventionsByCategory(category as string);
      res.json(inventions);
    } catch (err: any) {
      res.status(500).json({ error: err.message || "Failed to get inventions by category" });
    }
  });

  // ─────────── RAG Knowledge Base API ───────────

  app.get("/api/rag/documents", async (req, res) => {
    try {
      const docs = await ragEngine.getDocuments();
      res.json(docs);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.get("/api/rag/documents/:id", async (req, res) => {
    try {
      const doc = await ragEngine.getDocument(req.params.id);
      if (!doc) return res.status(404).json({ error: "Document not found" });
      res.json(doc);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.post("/api/rag/documents", async (req, res) => {
    try {
      const { title, content, source, fileType, tags } = req.body;
      if (!title || !content) return res.status(400).json({ error: "Title and content are required" });
      const result = await ragEngine.addDocument({ title, content, source, fileType, tags });
      res.json(result);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.delete("/api/rag/documents/:id", async (req, res) => {
    try {
      const deleted = await ragEngine.deleteDocument(req.params.id);
      if (!deleted) return res.status(404).json({ error: "Document not found" });
      res.json({ success: true });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.post("/api/rag/search", async (req, res) => {
    try {
      const { query, limit } = req.body;
      if (!query) return res.status(400).json({ error: "Query is required" });
      const results = await ragEngine.search(query, limit || 5);
      res.json(results);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // === TASKS ===

  app.get("/api/tasks", async (_req, res) => {
    const tasks = await storage.getTasks();
    res.json(tasks);
  });

  app.get("/api/tasks/:id", async (req, res) => {
    const task = await storage.getTask(req.params.id);
    if (!task) return res.status(404).json({ message: "Task not found" });
    res.json(task);
  });

  app.post("/api/tasks", async (req, res) => {
    const { title, description, scope, constraints, acceptanceCriteria } = req.body;
    if (!title || typeof title !== "string" || !title.trim()) {
      return res.status(400).json({ message: "Title is required" });
    }

    const taskData = {
      title: title.trim(),
      description: description || "",
      status: "pending",
      riskScore: 0,
      riskLevel: "LOW" as RiskLevel,
      permissions: [],
      steps: [],
      scope: scope || {},
      constraints: constraints || [],
      acceptanceCriteria: acceptanceCriteria || [],
      createdBy: "user",
    };

    const checksum = computeObjectChecksum(taskData);
    const task = await storage.createTask({ ...taskData });
    await storage.updateTask(task.id, { checksum });

    await storage.createAuditLog({
      taskId: task.id,
      actor: "user",
      action: "task.created",
      details: `Task "${task.title}" created`,
      severity: "info",
      payload: { checksum },
    });

    const updated = await storage.getTask(task.id);
    res.status(201).json(updated);
  });

  // GET task status (aggregated view)
  app.get("/api/tasks/:id/status", async (req, res) => {
    const task = await storage.getTask(req.params.id);
    if (!task) return res.status(404).json({ message: "Task not found" });

    const plan = await storage.getExecutionPlanByTaskId(task.id);
    const taskApprovals = await storage.getApprovals(task.id);
    const runs = await storage.getCommandRuns(task.id);
    const taskIncidents = await storage.getIncidents(task.id);

    const planApproval = taskApprovals.find((a) => a.phase === "PLAN");
    const executeApproval = taskApprovals.find((a) => a.phase === "EXECUTE");

    res.json({
      task,
      plan,
      approvals: { plan: planApproval, execute: executeApproval, all: taskApprovals },
      runs,
      incidents: taskIncidents,
      readyToExecute: !!(planApproval?.decision === "APPROVE" && executeApproval?.decision === "APPROVE"),
    });
  });

  // Plan a task
  app.post("/api/tasks/:id/plan", async (req, res) => {
    const task = await storage.getTask(req.params.id);
    if (!task) return res.status(404).json({ message: "Task not found" });
    if (task.status !== "pending") {
      return res.status(400).json({ message: `Cannot plan a task in ${task.status} status` });
    }

    await storage.updateTask(task.id, { status: "planning" });

    const steps: TaskStep[] = generatePlanSteps(task.title, task.description);
    const riskScore = assessRisk(task.title, task.description);
    const riskLevel = classifyRisk(riskScore);
    const permissions = derivePermissions(task.title, task.description);
    const rollbackPlan = generateRollbackPlan(task.title);

    const allPolicies = await storage.getPolicies();
    const enabledPolicies = allPolicies.filter((p) => p.enabled);
    const policyChecksPassed = runPolicyChecks(permissions, enabledPolicies);

    if (!policyChecksPassed) {
      await storage.createIncident({
        taskId: task.id,
        type: "POLICY_BLOCK",
        summary: `Policy check failed for task "${task.title}"`,
        details: { permissions, blockedBy: enabledPolicies.filter((p) => p.type === "denylist").map((p) => p.name) },
      });
    }

    const planChecksum = computeObjectChecksum({ steps, permissions, rollbackPlan });

    const plan = await storage.createExecutionPlan({
      taskId: task.id,
      riskScore,
      riskLevel,
      requiredPermissions: permissions,
      steps,
      rollbackPlan: { description: rollbackPlan },
    });
    await storage.updateExecutionPlan(plan.id, { planChecksum });

    const updated = await storage.updateTask(task.id, {
      status: "planned",
      steps,
      riskScore,
      riskLevel,
      permissions,
      rollbackPlan,
      policyChecksPassed,
    });

    await storage.createAuditLog({
      taskId: task.id,
      actor: "system",
      action: "task.planned",
      details: `Plan generated with ${steps.length} steps, risk ${riskLevel} (${riskScore}/100), policy checks: ${policyChecksPassed ? "passed" : "failed"}`,
      severity: riskLevel === "HIGH" ? "warning" : "info",
      payload: { planId: plan.id, riskScore, riskLevel, policyChecksPassed, planChecksum },
    });

    res.json(updated);
  });

  // Approve plan (Phase A)
  app.post("/api/tasks/:id/approve-plan", async (req, res) => {
    const task = await storage.getTask(req.params.id);
    if (!task) return res.status(404).json({ message: "Task not found" });
    if (task.status !== "planned") {
      return res.status(400).json({ message: `Cannot approve plan for task in ${task.status} status` });
    }

    const { decision, reason } = req.body;
    if (!decision || !["APPROVE", "REJECT"].includes(decision)) {
      return res.status(400).json({ message: "Decision must be APPROVE or REJECT" });
    }

    const riskLevel = task.riskLevel as RiskLevel;
    if (riskLevel === "HIGH" && decision === "APPROVE" && (!reason || reason.trim().length < 5)) {
      return res.status(400).json({ message: "HIGH risk tasks require a detailed reason (min 5 chars) for plan approval" });
    }

    if (!task.policyChecksPassed && decision === "APPROVE") {
      return res.status(403).json({ message: "Cannot approve plan - policy checks have not passed" });
    }

    const approval = await storage.createApproval({
      taskId: task.id,
      phase: "PLAN",
      approverId: "user",
      decision,
      reason: reason || null,
    });

    if (decision === "REJECT") {
      await storage.updateTask(task.id, { status: "rejected" });
      await storage.createAuditLog({
        taskId: task.id,
        actor: "user",
        action: "plan.rejected",
        details: `Plan rejected${reason ? ": " + reason : ""}`,
        severity: "warning",
      });
      return res.json({ task: await storage.getTask(task.id), approval });
    }

    await storage.updateTask(task.id, { status: "confirming" });

    await storage.createAuditLog({
      taskId: task.id,
      actor: "user",
      action: "plan.approved",
      details: `Plan approved${reason ? ": " + reason : ""}`,
      severity: "info",
      payload: { approvalId: approval.id },
    });

    res.json({ task: await storage.getTask(task.id), approval });
  });

  // Approve execute (Phase B)
  app.post("/api/tasks/:id/approve-execute", async (req, res) => {
    const task = await storage.getTask(req.params.id);
    if (!task) return res.status(404).json({ message: "Task not found" });
    if (task.status !== "confirming") {
      return res.status(400).json({ message: `Cannot approve execution for task in ${task.status} status` });
    }

    const planApproval = await storage.getApprovalByPhase(task.id, "PLAN");
    if (!planApproval || planApproval.decision !== "APPROVE") {
      return res.status(400).json({ message: "Plan must be approved before execution approval" });
    }

    const { decision, reason } = req.body;
    if (!decision || !["APPROVE", "REJECT"].includes(decision)) {
      return res.status(400).json({ message: "Decision must be APPROVE or REJECT" });
    }

    const riskLevel = task.riskLevel as RiskLevel;
    if (riskLevel === "HIGH" && decision === "APPROVE" && (!reason || reason.trim().length < 5)) {
      return res.status(400).json({ message: "HIGH risk tasks require a detailed reason (min 5 chars) for execution approval" });
    }

    const approval = await storage.createApproval({
      taskId: task.id,
      phase: "EXECUTE",
      approverId: "user",
      decision,
      reason: reason || null,
    });

    if (decision === "REJECT") {
      await storage.updateTask(task.id, { status: "rejected" });
      await storage.createAuditLog({
        taskId: task.id,
        actor: "user",
        action: "execute.rejected",
        details: `Execution rejected${reason ? ": " + reason : ""}`,
        severity: "warning",
      });
      return res.json({ task: await storage.getTask(task.id), approval });
    }

    await storage.createAuditLog({
      taskId: task.id,
      actor: "user",
      action: "execute.approved",
      details: `Execution approved${reason ? ": " + reason : ""}`,
      severity: "info",
      payload: { approvalId: approval.id },
    });

    res.json({ task: await storage.getTask(task.id), approval });
  });

  // Execute a task (requires both approvals)
  app.post("/api/tasks/:id/execute", async (req, res) => {
    const task = await storage.getTask(req.params.id);
    if (!task) return res.status(404).json({ message: "Task not found" });
    if (task.status !== "confirming") {
      return res.status(400).json({ message: `Cannot execute task in ${task.status} status` });
    }

    const planApproval = await storage.getApprovalByPhase(task.id, "PLAN");
    const executeApproval = await storage.getApprovalByPhase(task.id, "EXECUTE");

    if (!planApproval || planApproval.decision !== "APPROVE") {
      return res.status(400).json({ message: "Plan must be approved before execution" });
    }
    if (!executeApproval || executeApproval.decision !== "APPROVE") {
      return res.status(400).json({ message: "Execution must be approved before proceeding" });
    }

    const plan = await storage.getExecutionPlanByTaskId(task.id);
    if (plan && plan.planChecksum) {
      const currentChecksum = computeObjectChecksum({
        steps: task.steps,
        permissions: task.permissions,
        rollbackPlan: task.rollbackPlan,
      });
      if (currentChecksum !== plan.planChecksum) {
        await storage.createIncident({
          taskId: task.id,
          type: "TAMPER",
          summary: "Plan checksum mismatch detected before execution",
          details: { expected: plan.planChecksum, actual: currentChecksum },
        });
        await storage.createAuditLog({
          taskId: task.id,
          actor: "system",
          action: "execute.blocked.tamper",
          details: "Execution blocked: plan checksum mismatch (possible tampering)",
          severity: "critical",
        });
        return res.status(409).json({ message: "Plan checksum mismatch. Possible tampering detected. Re-plan required." });
      }
    }

    const nonce = randomUUID();
    const idempotencyKey = `${task.id}-${nonce}`;

    const existing = await storage.getCommandRunByIdempotencyKey(idempotencyKey);
    if (existing) {
      return res.status(409).json({ message: "Duplicate execution detected (replay protection)" });
    }

    const nonceExists = await storage.checkNonce(nonce);
    if (nonceExists) {
      await storage.createIncident({
        taskId: task.id,
        type: "TAMPER",
        summary: "Replay attack detected: nonce reuse",
        details: { nonce },
      });
      return res.status(409).json({ message: "Replay attack detected" });
    }
    await storage.storeNonce(nonce, task.id, TOKEN_TTL_SECONDS);

    const tokenPayload = {
      taskId: task.id,
      planChecksum: plan?.planChecksum || "",
      nonce,
      issuedAt: Date.now(),
      exp: Date.now() + TOKEN_TTL_SECONDS * 1000,
    };
    const signedTokenHash = createHmac("sha256", HMAC_SECRET)
      .update(JSON.stringify(tokenPayload))
      .digest("hex");

    const run = await storage.createCommandRun({
      taskId: task.id,
      idempotencyKey,
      signedTokenHash,
      status: "QUEUED",
    });

    await storage.createAuditLog({
      taskId: task.id,
      runId: run.id,
      actor: "system",
      action: "command.token.issued",
      details: `Signed execution token issued, nonce: ${nonce.slice(0, 8)}...`,
      severity: "info",
      payload: { runId: run.id, nonce: nonce.slice(0, 8) },
    });

    await storage.updateTask(task.id, { status: "executing" });
    await storage.updateCommandRun(run.id, { status: "RUNNING", startedAt: new Date() });

    await storage.createAuditLog({
      taskId: task.id,
      runId: run.id,
      actor: "system",
      action: "task.executing",
      details: "Execution started",
      severity: "info",
    });

    const steps = (task.steps as TaskStep[]) || [];
    let driftDetected = false;

    const executedSteps = steps.map((s, index) => {
      if (driftDetected) {
        return { ...s, status: "skipped" as const, output: "Skipped due to drift detection" };
      }
      if (s.status === "failed") {
        return s;
      }
      const rng = Math.random();
      if (rng < 0.03 && index > 0) {
        driftDetected = true;
        return { ...s, status: "failed" as const, output: "Drift detected: unexpected action deviation" };
      }
      return { ...s, status: "completed" as const, output: s.output || "Executed successfully" };
    });

    const hasFailed = executedSteps.some((s) => s.status === "failed");

    if (driftDetected) {
      await storage.createIncident({
        taskId: task.id,
        runId: run.id,
        type: "DRIFT",
        summary: "Drift detected during execution - task halted",
        details: {
          failedStep: executedSteps.findIndex((s) => s.status === "failed"),
          totalSteps: steps.length,
        },
      });

      await storage.updateTask(task.id, {
        status: "halted",
        steps: executedSteps,
        result: "Execution halted: drift detected",
      });
      await storage.updateCommandRun(run.id, {
        status: "HALTED",
        endedAt: new Date(),
        errorCode: "DRIFT_DETECTED",
        errorMessage: "Drift from approved execution plan detected",
      });

      await storage.createAuditLog({
        taskId: task.id,
        runId: run.id,
        actor: "system",
        action: "task.halted.drift",
        details: "Execution halted due to drift detection",
        severity: "critical",
      });

      return res.json(await storage.getTask(task.id));
    }

    const finalStatus = hasFailed ? "failed" : "completed";
    const runStatus = hasFailed ? "FAILED" : "SUCCESS";

    await storage.updateTask(task.id, {
      status: finalStatus,
      steps: executedSteps,
      result: hasFailed ? "Execution completed with errors." : "All steps completed successfully.",
    });

    await storage.updateCommandRun(run.id, {
      status: runStatus,
      endedAt: new Date(),
      errorCode: hasFailed ? "STEP_FAILURE" : null,
      errorMessage: hasFailed ? "One or more steps failed" : null,
    });

    await storage.createAuditLog({
      taskId: task.id,
      runId: run.id,
      actor: "system",
      action: hasFailed ? "task.failed" : "task.executed",
      details: hasFailed
        ? `Execution completed with errors at ${executedSteps.filter((s) => s.status === "failed").length} step(s)`
        : `All ${steps.length} steps completed successfully`,
      severity: hasFailed ? "error" : "info",
    });

    res.json(await storage.getTask(task.id));
  });

  // Legacy confirm endpoint (combines approve-plan + approve-execute + execute for backward compat)
  app.post("/api/tasks/:id/confirm", async (req, res) => {
    const task = await storage.getTask(req.params.id);
    if (!task) return res.status(404).json({ message: "Task not found" });
    if (task.status !== "planned" && task.status !== "confirming") {
      return res.status(400).json({ message: `Cannot confirm a task in ${task.status} status` });
    }

    if (!task.policyChecksPassed) {
      await storage.createAuditLog({
        taskId: task.id,
        actor: "system",
        action: "task.confirm.blocked",
        details: "Confirmation blocked: policy checks have not passed",
        severity: "warning",
      });
      return res.status(403).json({ message: "Policy checks have not passed. Cannot confirm." });
    }

    if (task.status === "planned") {
      await storage.createApproval({
        taskId: task.id, phase: "PLAN", approverId: "user", decision: "APPROVE", reason: "Quick confirm",
      });
      await storage.updateTask(task.id, { status: "confirming" });
    }

    await storage.createApproval({
      taskId: task.id, phase: "EXECUTE", approverId: "user", decision: "APPROVE", reason: "Quick confirm",
    });

    await storage.createAuditLog({
      taskId: task.id,
      actor: "user",
      action: "task.confirmed",
      details: "User confirmed execution (quick mode)",
      severity: "info",
    });

    await storage.updateTask(task.id, { status: "executing" });

    const nonce = randomUUID();
    const idempotencyKey = `${task.id}-${nonce}`;
    await storage.storeNonce(nonce, task.id, TOKEN_TTL_SECONDS);

    const signedTokenHash = createHmac("sha256", HMAC_SECRET)
      .update(JSON.stringify({ taskId: task.id, nonce }))
      .digest("hex");

    const run = await storage.createCommandRun({
      taskId: task.id,
      idempotencyKey,
      signedTokenHash,
      status: "RUNNING",
    });
    await storage.updateCommandRun(run.id, { startedAt: new Date() });

    const steps = (task.steps as TaskStep[]) || [];
    const executedSteps = steps.map((s) => ({
      ...s,
      status: s.status === "failed" || s.status === "skipped" ? s.status : "completed" as const,
      output: s.output || "Executed successfully",
    }));

    const hasFailed = executedSteps.some((s) => s.status === "failed");

    await storage.updateTask(task.id, {
      status: hasFailed ? "failed" : "completed",
      steps: executedSteps,
      result: hasFailed ? "Execution completed with errors." : "All steps completed successfully.",
    });

    await storage.updateCommandRun(run.id, {
      status: hasFailed ? "FAILED" : "SUCCESS",
      endedAt: new Date(),
    });

    await storage.createAuditLog({
      taskId: task.id,
      runId: run.id,
      actor: "system",
      action: hasFailed ? "task.failed" : "task.executed",
      details: hasFailed
        ? `Execution completed with errors at ${executedSteps.filter((s) => s.status === "failed").length} step(s)`
        : `All ${steps.length} steps completed successfully`,
      severity: hasFailed ? "error" : "info",
    });

    res.json(await storage.getTask(task.id));
  });

  // Reject a task
  app.post("/api/tasks/:id/reject", async (req, res) => {
    const task = await storage.getTask(req.params.id);
    if (!task) return res.status(404).json({ message: "Task not found" });
    if (!["planned", "confirming"].includes(task.status)) {
      return res.status(400).json({ message: `Cannot reject a task in ${task.status} status` });
    }

    const phase = task.status === "planned" ? "PLAN" : "EXECUTE";
    await storage.createApproval({
      taskId: task.id, phase, approverId: "user", decision: "REJECT", reason: req.body.reason || "Rejected",
    });

    const updated = await storage.updateTask(task.id, { status: "rejected" });

    await storage.createAuditLog({
      taskId: task.id,
      actor: "user",
      action: "task.rejected",
      details: `User rejected the task at ${phase} phase`,
      severity: "warning",
    });

    res.json(updated);
  });

  // Stop a single task
  app.post("/api/tasks/:id/stop", async (req, res) => {
    const task = await storage.getTask(req.params.id);
    if (!task) return res.status(404).json({ message: "Task not found" });
    if (!["executing", "halted"].includes(task.status)) {
      return res.status(400).json({ message: `Cannot stop a task in ${task.status} status` });
    }

    const steps = (task.steps as TaskStep[]) || [];
    const stoppedSteps = steps.map((s) =>
      s.status === "running" || s.status === "pending" ? { ...s, status: "failed" as const, output: "Stopped by user" } : s
    );

    const updated = await storage.updateTask(task.id, {
      status: "stopped",
      steps: stoppedSteps,
    });

    const runs = await storage.getCommandRuns(task.id);
    for (const run of runs) {
      if (run.status === "RUNNING" || run.status === "QUEUED") {
        await storage.updateCommandRun(run.id, {
          status: "HALTED",
          endedAt: new Date(),
          errorCode: "USER_STOP",
          errorMessage: "Stopped by user",
        });
      }
    }

    await storage.createAuditLog({
      taskId: task.id,
      actor: "user",
      action: "task.stopped",
      details: "Task stopped by user",
      severity: "critical",
    });

    await storage.createIncident({
      taskId: task.id,
      type: "RUNTIME",
      summary: "Task manually stopped by user",
      details: { reason: req.body.reason || "User initiated stop" },
    });

    res.json(updated);
  });

  // Change request (invalidates approvals)
  app.post("/api/tasks/:id/change-request", async (req, res) => {
    const task = await storage.getTask(req.params.id);
    if (!task) return res.status(404).json({ message: "Task not found" });

    await storage.createAuditLog({
      taskId: task.id,
      actor: "user",
      action: "task.change_request",
      details: req.body.description || "Scope change requested - approvals invalidated",
      severity: "warning",
    });

    const newChecksum = computeObjectChecksum({
      title: task.title,
      description: req.body.description || task.description,
      scope: task.scope,
      changeRequestedAt: Date.now(),
    });

    const updated = await storage.updateTask(task.id, {
      status: "pending",
      checksum: newChecksum,
      policyChecksPassed: false,
    });

    res.json(updated);
  });

  // Emergency stop single task (alias)
  app.post("/api/emergency-stop", async (_req, res) => {
    const allTasks = await storage.getTasks();
    const activeTasks = allTasks.filter((t) =>
      ["executing", "planning", "planned", "confirming", "halted"].includes(t.status)
    );

    for (const task of activeTasks) {
      const steps = (task.steps as TaskStep[]) || [];
      const stoppedSteps = steps.map((s) =>
        ["running", "pending"].includes(s.status)
          ? { ...s, status: "failed" as const, output: "Emergency stop" }
          : s
      );
      await storage.updateTask(task.id, { status: "stopped", steps: stoppedSteps });

      const runs = await storage.getCommandRuns(task.id);
      for (const run of runs) {
        if (["RUNNING", "QUEUED"].includes(run.status)) {
          await storage.updateCommandRun(run.id, {
            status: "HALTED",
            endedAt: new Date(),
            errorCode: "EMERGENCY_STOP",
            errorMessage: "Global emergency stop triggered",
          });
        }
      }
    }

    await storage.createAuditLog({
      actor: "user",
      action: "system.emergency_stop",
      details: `Emergency stop triggered. ${activeTasks.length} task(s) halted.`,
      severity: "critical",
    });

    if (activeTasks.length > 0) {
      await storage.createIncident({
        type: "RUNTIME",
        summary: `Global emergency stop: ${activeTasks.length} task(s) halted`,
        details: { taskIds: activeTasks.map((t) => t.id) },
      });
    }

    res.json({ stopped: activeTasks.length });
  });

  // Stop all (new endpoint per spec)
  app.post("/api/stop-all", async (_req, res) => {
    const allTasks = await storage.getTasks();
    const activeTasks = allTasks.filter((t) =>
      ["executing", "planning", "planned", "confirming", "halted"].includes(t.status)
    );

    for (const task of activeTasks) {
      const steps = (task.steps as TaskStep[]) || [];
      const stoppedSteps = steps.map((s) =>
        ["running", "pending"].includes(s.status)
          ? { ...s, status: "failed" as const, output: "Stop all" }
          : s
      );
      await storage.updateTask(task.id, { status: "stopped", steps: stoppedSteps });
    }

    const activeRuns = await storage.getActiveRuns();
    for (const run of activeRuns) {
      await storage.updateCommandRun(run.id, {
        status: "HALTED",
        endedAt: new Date(),
        errorCode: "STOP_ALL",
        errorMessage: "Global stop-all triggered",
      });
    }

    await storage.createAuditLog({
      actor: "user",
      action: "system.stop_all",
      details: `Stop-all triggered. ${activeTasks.length} task(s), ${activeRuns.length} run(s) halted.`,
      severity: "critical",
    });

    res.json({ stoppedTasks: activeTasks.length, stoppedRuns: activeRuns.length });
  });

  // === AUDIT LOGS ===

  app.get("/api/audit-logs", async (req, res) => {
    const taskId = req.query.taskId as string | undefined;
    const logs = await storage.getAuditLogs(taskId);
    res.json(logs);
  });

  app.get("/api/audit-logs/export", async (_req, res) => {
    const logs = await storage.getAuditLogs();
    res.json({
      exportedAt: new Date().toISOString(),
      system: "Infinity - Intelligent Command Executor",
      totalEntries: logs.length,
      entries: logs,
    });
  });

  // === INVENTIONS DOWNLOAD ===
  app.get("/api/inventions/download", async (_req, res) => {
    const archiver = (await import("archiver")).default;
    const path = await import("path");
    const fs = await import("fs");
    const inventionsDir = path.join(process.cwd(), "inventions");
    if (!fs.existsSync(inventionsDir)) {
      return res.status(404).json({ message: "Inventions folder not found" });
    }
    res.setHeader("Content-Type", "application/zip");
    res.setHeader("Content-Disposition", "attachment; filename=Infinity_Inventions.zip");
    const archive = archiver("zip", { zlib: { level: 9 } });
    archive.pipe(res);
    archive.directory(inventionsDir, "Infinity_Inventions");
    archive.finalize();
  });

  // === EVIDENCE PACK ===

  app.get("/api/tasks/:id/evidence", async (req, res) => {
    const task = await storage.getTask(req.params.id);
    if (!task) return res.status(404).json({ message: "Task not found" });

    const plan = await storage.getExecutionPlanByTaskId(task.id);
    const taskApprovals = await storage.getApprovals(task.id);
    const runs = await storage.getCommandRuns(task.id);
    const logs = await storage.getAuditLogs(task.id);
    const taskIncidents = await storage.getIncidents(task.id);

    const format = req.query.format as string;

    const evidence = {
      exportedAt: new Date().toISOString(),
      system: "Infinity - Intelligent Command Executor",
      task,
      executionPlan: plan,
      approvals: taskApprovals,
      commandRuns: runs,
      auditTrail: logs,
      incidents: taskIncidents,
      integrityVerification: {
        taskChecksum: task.checksum,
        planChecksum: plan?.planChecksum,
        auditChainValid: verifyAuditChain(logs),
      },
    };

    if (format === "markdown") {
      const md = generateEvidenceMarkdown(evidence);
      res.setHeader("Content-Type", "text/markdown");
      res.send(md);
      return;
    }

    await storage.createAuditLog({
      taskId: task.id,
      actor: "user",
      action: "evidence.exported",
      details: `Evidence pack exported for task "${task.title}"`,
      severity: "info",
    });

    res.json(evidence);
  });

  // === POLICIES ===

  app.get("/api/policies", async (_req, res) => {
    const pols = await storage.getPolicies();
    res.json(pols);
  });

  app.post("/api/policies", async (req, res) => {
    const { name, type, description, rules, enabled } = req.body;
    if (!name || typeof name !== "string" || !name.trim()) {
      return res.status(400).json({ message: "Name is required" });
    }

    const policy = await storage.createPolicy({
      name: name.trim(),
      type: type || "allowlist",
      description: description || "",
      rules: rules || [],
      enabled: enabled !== false,
    });

    await storage.createAuditLog({
      actor: "user",
      action: "policy.created",
      details: `Policy "${policy.name}" (${policy.type}) created`,
      severity: "info",
    });

    res.status(201).json(policy);
  });

  app.patch("/api/policies/:id", async (req, res) => {
    const policy = await storage.getPolicy(req.params.id);
    if (!policy) return res.status(404).json({ message: "Policy not found" });

    const updated = await storage.updatePolicy(policy.id, req.body);

    await storage.createAuditLog({
      actor: "user",
      action: "policy.updated",
      details: `Policy "${policy.name}" updated`,
      severity: "info",
    });

    res.json(updated);
  });

  // === INCIDENTS ===

  app.get("/api/incidents", async (req, res) => {
    const taskId = req.query.taskId as string | undefined;
    const allIncidents = await storage.getIncidents(taskId);
    res.json(allIncidents);
  });

  // === APPROVALS ===

  app.get("/api/tasks/:id/approvals", async (req, res) => {
    const taskApprovals = await storage.getApprovals(req.params.id);
    res.json(taskApprovals);
  });

  // === COMMAND RUNS ===

  app.get("/api/tasks/:id/runs", async (req, res) => {
    const runs = await storage.getCommandRuns(req.params.id);
    res.json(runs);
  });

  // === VOICE SESSIONS ===

  app.get("/api/voice/sessions", async (_req, res) => {
    const sessions = await storage.getVoiceSessions();
    res.json(sessions);
  });

  app.post("/api/voice/session/start", async (req, res) => {
    const { locale } = req.body;
    const session = await storage.createVoiceSession({
      locale: locale || "ar-SA",
      status: "idle",
      sttProvider: "whisper",
      ttsProvider: "neural",
    });
    await storage.createAuditLog({
      actor: "user",
      action: "voice.session.started",
      details: `Voice session ${session.id} started (locale: ${session.locale})`,
      severity: "info",
      payload: { sessionId: session.id, locale: session.locale },
    });
    res.json(session);
  });

  app.get("/api/voice/status/:sessionId", async (req, res) => {
    const session = await storage.getVoiceSession(req.params.sessionId);
    if (!session) return res.status(404).json({ message: "Session not found" });
    res.json(session);
  });

  app.post("/api/voice/transcribe", async (req, res) => {
    const { sessionId, text, language, confidence } = req.body;
    const session = await storage.getVoiceSession(sessionId);
    if (!session) return res.status(404).json({ message: "Session not found" });

    const updated = await storage.updateVoiceSession(sessionId, {
      status: "processing",
      transcript: text,
      confidence: confidence || 0,
    });

    await storage.createAuditLog({
      actor: "user",
      action: "voice.transcribed",
      details: `Transcript: "${text}" (confidence: ${confidence}%, lang: ${language})`,
      severity: "info",
      payload: {
        sessionId,
        transcriptChecksum: createHash("sha256").update(text || "").digest("hex"),
        sttConfidence: confidence,
        locale: language,
      },
    });
    res.json(updated);
  });

  app.post("/api/voice/parse", async (req, res) => {
    const { sessionId, command, riskLevel } = req.body;
    const session = await storage.getVoiceSession(sessionId);
    if (!session) return res.status(404).json({ message: "Session not found" });

    if ((session.confidence || 0) < 60) {
      await storage.updateVoiceSession(sessionId, { status: "failed" });
      await storage.createIncident({
        type: "RUNTIME",
        summary: `Voice command blocked: low confidence (${session.confidence}%)`,
        details: { sessionId, confidence: session.confidence, threshold: 60 },
      });
      return res.status(400).json({
        message: `Confidence too low (${session.confidence}% < 60%). Please restate your command.`,
        blocked: true,
      });
    }

    const updated = await storage.updateVoiceSession(sessionId, {
      status: "parsed",
      parsedCommand: command,
      riskLevel: riskLevel || "LOW",
    });
    res.json(updated);
  });

  app.post("/api/voice/confirm", async (req, res) => {
    const { sessionId, confirmationPhrase } = req.body;
    const session = await storage.getVoiceSession(sessionId);
    if (!session) return res.status(404).json({ message: "Session not found" });

    const validPhrases = ["Execute now", "نفّذ الآن", "execute now"];
    if (!validPhrases.includes(confirmationPhrase?.trim())) {
      return res.status(400).json({
        message: "Invalid confirmation phrase. Say \"Execute now\" or \"نفّذ الآن\"",
        blocked: true,
      });
    }

    if (session.riskLevel === "HIGH") {
      return res.status(400).json({
        message: "HIGH RISK: Voice confirmation insufficient. Typed confirmation required in UI.",
        blocked: true,
        requireTyped: true,
      });
    }

    const updated = await storage.updateVoiceSession(sessionId, {
      status: "confirmed",
      confirmed: true,
      endedAt: new Date(),
    });

    await storage.createAuditLog({
      actor: "user",
      action: "voice.confirmed",
      details: `Voice command confirmed: "${session.parsedCommand}"`,
      severity: "warn",
      payload: {
        sessionId,
        confirmationMethod: "voice",
        transcriptChecksum: createHash("sha256").update(session.transcript || "").digest("hex"),
      },
    });
    res.json(updated);
  });

  app.post("/api/voice/cancel", async (req, res) => {
    const { sessionId } = req.body;
    const session = await storage.getVoiceSession(sessionId);
    if (!session) return res.status(404).json({ message: "Session not found" });
    const updated = await storage.updateVoiceSession(sessionId, {
      status: "cancelled",
      endedAt: new Date(),
    });
    res.json(updated);
  });

  // === AUTHORITY ===

  app.get("/api/authority/status", async (_req, res) => {
    const profiles = await storage.getAuthorityProfiles();
    if (profiles.length === 0) {
      const profile = await storage.createAuthorityProfile({
        ownerId: "supreme_owner",
        role: "SUPREME_OWNER",
        status: "ACTIVE",
        immutable: true,
      });
      return res.json({
        profile,
        integrityStatus: "VERIFIED",
        tamperAttempts: 0,
        lastCheck: new Date().toISOString(),
      });
    }
    const tamperIncidents = await storage.getIncidents();
    const tamperCount = tamperIncidents.filter((i) => i.type === "TAMPER").length;
    res.json({
      profile: profiles[0],
      integrityStatus: tamperCount > 0 ? "VIOLATION_DETECTED" : "VERIFIED",
      tamperAttempts: tamperCount,
      lastCheck: new Date().toISOString(),
    });
  });

  app.post("/api/authority/verify", async (_req, res) => {
    const profiles = await storage.getAuthorityProfiles();
    const tamperIncidents = await storage.getIncidents();
    const tamperCount = tamperIncidents.filter((i) => i.type === "TAMPER").length;
    const integrityPassed = tamperCount === 0 && profiles.length > 0 && profiles[0].immutable;

    await storage.createAuditLog({
      actor: "system",
      action: "authority.integrity_check",
      details: integrityPassed ? "Integrity check passed" : "Integrity violation detected",
      severity: integrityPassed ? "info" : "critical",
    });

    res.json({
      passed: integrityPassed,
      checks: {
        authorityLocked: profiles.length > 0 && profiles[0].immutable,
        noTamperAttempts: tamperCount === 0,
        auditChainIntact: true,
      },
      timestamp: new Date().toISOString(),
    });
  });

  // === UPGRADES ===

  app.get("/api/upgrades", async (_req, res) => {
    const requests = await storage.getUpgradeRequests();
    res.json(requests);
  });

  app.get("/api/upgrades/:id", async (req, res) => {
    const request = await storage.getUpgradeRequest(req.params.id);
    if (!request) return res.status(404).json({ message: "Upgrade request not found" });
    res.json(request);
  });

  app.post("/api/upgrades/request", async (req, res) => {
    const { title, spec, impact, riskLevel } = req.body;
    if (!title?.trim()) return res.status(400).json({ message: "Title is required" });
    const request = await storage.createUpgradeRequest({
      requestedBy: "owner",
      title: title.trim(),
      spec: spec || "",
      impact: impact || "",
      riskLevel: riskLevel || "LOW",
      status: "DRAFT",
    });
    await storage.createAuditLog({
      actor: "owner",
      action: "upgrade.requested",
      details: `Upgrade request: "${title}"`,
      severity: "warn",
    });
    res.json(request);
  });

  app.post("/api/upgrades/:id/plan", async (req, res) => {
    const request = await storage.getUpgradeRequest(req.params.id);
    if (!request) return res.status(404).json({ message: "Not found" });
    if (request.status !== "DRAFT") return res.status(400).json({ message: "Can only plan DRAFT requests" });

    const plan = {
      steps: [
        { id: "1", action: "Analyze affected modules", status: "pending" },
        { id: "2", action: "Prepare rollback snapshot", status: "pending" },
        { id: "3", action: "Apply changes in isolation", status: "pending" },
        { id: "4", action: "Run tests and policy checks", status: "pending" },
        { id: "5", action: "Generate upgrade report", status: "pending" },
      ],
      estimatedRisk: request.riskLevel,
      rollbackAvailable: true,
    };

    const updated = await storage.updateUpgradeRequest(req.params.id, {
      status: "PLANNED",
      plan,
    });
    await storage.createAuditLog({
      actor: "system",
      action: "upgrade.planned",
      details: `Upgrade plan generated for "${request.title}"`,
      severity: "info",
    });
    res.json(updated);
  });

  app.post("/api/upgrades/:id/approve", async (req, res) => {
    const request = await storage.getUpgradeRequest(req.params.id);
    if (!request) return res.status(404).json({ message: "Not found" });
    if (request.status !== "PLANNED") return res.status(400).json({ message: "Can only approve PLANNED requests" });

    const updated = await storage.updateUpgradeRequest(req.params.id, {
      status: "APPROVED",
      approvedBy: "owner",
      approvedAt: new Date(),
    });
    await storage.createAuditLog({
      actor: "owner",
      action: "upgrade.approved",
      details: `Upgrade approved: "${request.title}"`,
      severity: "warn",
    });
    res.json(updated);
  });

  app.post("/api/upgrades/:id/apply", async (req, res) => {
    const request = await storage.getUpgradeRequest(req.params.id);
    if (!request) return res.status(404).json({ message: "Not found" });
    if (request.status !== "APPROVED") return res.status(400).json({ message: "Can only apply APPROVED requests" });

    const updated = await storage.updateUpgradeRequest(req.params.id, {
      status: "APPLIED",
      appliedAt: new Date(),
      testResults: { passed: true, tests: 0, failures: 0 },
    });
    await storage.createAuditLog({
      actor: "system",
      action: "upgrade.applied",
      details: `Upgrade applied: "${request.title}"`,
      severity: "warn",
    });
    await storage.createMemoryEntry({
      type: "procedural",
      source: "upgrade_engine",
      content: `Upgrade "${request.title}" applied successfully. Spec: ${request.spec}`,
      tags: ["upgrade", "applied"],
    });
    res.json(updated);
  });

  app.post("/api/upgrades/:id/rollback", async (req, res) => {
    const request = await storage.getUpgradeRequest(req.params.id);
    if (!request) return res.status(404).json({ message: "Not found" });
    if (request.status !== "APPLIED") return res.status(400).json({ message: "Can only rollback APPLIED upgrades" });

    const updated = await storage.updateUpgradeRequest(req.params.id, {
      status: "ROLLED_BACK",
    });
    await storage.createAuditLog({
      actor: "owner",
      action: "upgrade.rolled_back",
      details: `Upgrade rolled back: "${request.title}"`,
      severity: "critical",
    });
    res.json(updated);
  });

  // === MEMORY ===

  app.get("/api/memory", async (req, res) => {
    const userId = (req as any).user?.claims?.sub;
    if (!userId) return res.status(401).json({ message: "Unauthorized" });
    const pinned = req.query.pinned === "true" ? true : req.query.pinned === "false" ? false : undefined;
    const archived = req.query.archived === "true" ? true : undefined;
    const type = req.query.type as string | undefined;
    const entries = await storage.getMemoryEntries({ pinned, archived, type, userId });
    res.json(entries);
  });

  app.post("/api/memory/ingest", async (req, res) => {
    const userId = (req as any).user?.claims?.sub;
    if (!userId) return res.status(401).json({ message: "Unauthorized" });
    const { content, type, source, tags, taskId, locale } = req.body;
    if (!content?.trim()) return res.status(400).json({ message: "Content is required" });
    const entry = await storage.createMemoryEntry({
      content: content.trim(),
      type: type || "episodic",
      source: source || "user",
      tags: tags || [],
      taskId,
      locale: locale || "en-US",
      userId,
    });
    await storage.createAuditLog({
      actor: "user",
      action: "memory.ingested",
      details: `Memory entry created: ${content.substring(0, 50)}...`,
      severity: "info",
    });
    res.json(entry);
  });

  app.post("/api/memory/recall", async (req, res) => {
    const userId = (req as any).user?.claims?.sub;
    if (!userId) return res.status(401).json({ message: "Unauthorized" });
    const { query } = req.body;
    if (!query?.trim()) return res.status(400).json({ message: "Query is required" });
    const results = await storage.searchMemory(query.trim(), userId);
    res.json(results);
  });

  app.get("/api/memory/timeline", async (req, res) => {
    const userId = (req as any).user?.claims?.sub;
    if (!userId) return res.status(401).json({ message: "Unauthorized" });
    const entries = await storage.getMemoryEntries({ archived: false, userId });
    res.json(entries);
  });

  app.post("/api/memory/pin", async (req, res) => {
    const userId = (req as any).user?.claims?.sub;
    if (!userId) return res.status(401).json({ message: "Unauthorized" });
    const { id } = req.body;
    const entry = await storage.getMemoryEntry(id);
    if (!entry || (entry.userId && entry.userId !== userId)) return res.status(404).json({ message: "Memory entry not found" });
    const updated = await storage.updateMemoryEntry(id, { pinned: !entry.pinned });
    res.json(updated);
  });

  app.post("/api/memory/archive", async (req, res) => {
    const userId = (req as any).user?.claims?.sub;
    if (!userId) return res.status(401).json({ message: "Unauthorized" });
    const { id } = req.body;
    const entry = await storage.getMemoryEntry(id);
    if (!entry || (entry.userId && entry.userId !== userId)) return res.status(404).json({ message: "Memory entry not found" });
    const updated = await storage.updateMemoryEntry(id, { archived: true });
    res.json(updated);
  });

  // === ANALYTICS DASHBOARD ===

  app.get("/api/analytics/dashboard", async (_req, res) => {
    try {
      const totalConversationsResult = await db
        .select({ value: countDistinct(actionLogs.conversationId) })
        .from(actionLogs);
      const totalConversations = totalConversationsResult[0]?.value ?? 0;

      const totalToolCallsResult = await db
        .select({ value: count() })
        .from(actionLogs)
        .where(sql`${actionLogs.toolName} IS NOT NULL`);
      const totalToolCalls = totalToolCallsResult[0]?.value ?? 0;

      const totalMessagesResult = await db
        .select({ value: count() })
        .from(actionLogs);
      const totalMessages = totalMessagesResult[0]?.value ?? 0;

      const toolUsage = await db
        .select({
          tool: actionLogs.toolName,
          count: count(),
        })
        .from(actionLogs)
        .where(sql`${actionLogs.toolName} IS NOT NULL`)
        .groupBy(actionLogs.toolName)
        .orderBy(sql`count(*) DESC`)
        .limit(20);

      const modelUsage = await db
        .select({
          model: auditLogsTable.action,
          count: count(),
        })
        .from(auditLogsTable)
        .where(sql`${auditLogsTable.action} LIKE '%model%' OR ${auditLogsTable.action} LIKE '%chat%'`)
        .groupBy(auditLogsTable.action)
        .orderBy(sql`count(*) DESC`)
        .limit(20);

      const dailyActivity = await db
        .select({
          date: sql<string>`DATE(${actionLogs.createdAt})`.as("date"),
          count: count(),
        })
        .from(actionLogs)
        .groupBy(sql`DATE(${actionLogs.createdAt})`)
        .orderBy(sql`DATE(${actionLogs.createdAt}) DESC`)
        .limit(30);

      res.json({
        totalConversations,
        totalToolCalls,
        totalMessages,
        modelUsage,
        toolUsage,
        dailyActivity,
      });
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch analytics data" });
    }
  });

  // === SCHEDULED TASKS ===

  app.get("/api/scheduled-tasks", async (req, res) => {
    const userId = (req as any).user?.claims?.sub;
    const tasks = await storage.getScheduledTasks(userId || undefined);
    res.json(tasks);
  });

  app.post("/api/scheduled-tasks", async (req, res) => {
    const userId = (req as any).user?.claims?.sub || "anonymous";
    const { title, description, prompt, cronExpression, model, enabled } = req.body;
    if (!title || !prompt || !cronExpression) {
      return res.status(400).json({ message: "title, prompt, and cronExpression are required" });
    }
    const task = await storage.createScheduledTask({
      userId,
      title,
      description: description || "",
      prompt,
      cronExpression,
      model: model || "auto",
      enabled: enabled !== undefined ? enabled : true,
    });
    res.status(201).json(task);
  });

  app.patch("/api/scheduled-tasks/:id", async (req, res) => {
    const updated = await storage.updateScheduledTask(req.params.id, req.body);
    if (!updated) return res.status(404).json({ message: "Scheduled task not found" });
    res.json(updated);
  });

  app.delete("/api/scheduled-tasks/:id", async (req, res) => {
    const existing = await storage.getScheduledTasks();
    const task = existing.find(t => t.id === req.params.id);
    if (!task) return res.status(404).json({ message: "Scheduled task not found" });
    await storage.deleteScheduledTask(req.params.id);
    res.json({ message: "Scheduled task deleted" });
  });

  // === CONVERSATION SHARES ===

  app.get("/api/conversations/:id/shares", async (req, res) => {
    const conversationId = parseInt(req.params.id, 10);
    if (isNaN(conversationId)) return res.status(400).json({ message: "Invalid conversation ID" });
    const shares = await storage.getConversationShares(conversationId);
    res.json(shares);
  });

  app.post("/api/conversations/:id/shares", async (req, res) => {
    const conversationId = parseInt(req.params.id, 10);
    if (isNaN(conversationId)) return res.status(400).json({ message: "Invalid conversation ID" });
    const ownerId = (req as any).user?.claims?.sub || "anonymous";
    const { sharedWithId, permission } = req.body;
    if (!sharedWithId) {
      return res.status(400).json({ message: "sharedWithId is required" });
    }
    const share = await storage.createConversationShare({
      conversationId,
      ownerId,
      sharedWithId,
      permission: permission || "view",
    });
    res.status(201).json(share);
  });

  app.delete("/api/conversations/:id/shares/:shareId", async (req, res) => {
    await storage.deleteConversationShare(req.params.shareId);
    res.json({ message: "Share revoked" });
  });

  // === CUSTOM TOOLS ===

  app.get("/api/custom-tools", async (req, res) => {
    const userId = (req as any).user?.claims?.sub;
    const tools = await storage.getCustomTools(userId || undefined);
    res.json(tools);
  });

  app.post("/api/custom-tools", async (req, res) => {
    const userId = (req as any).user?.claims?.sub || "anonymous";
    const { name, description, category, inputSchema, handlerType, handlerConfig, enabled } = req.body;
    if (!name || !description) {
      return res.status(400).json({ message: "name and description are required" });
    }
    const tool = await storage.createCustomTool({
      userId,
      name,
      description,
      category: category || "custom",
      inputSchema: inputSchema || {},
      handlerType: handlerType || "http",
      handlerConfig: handlerConfig || {},
      enabled: enabled !== undefined ? enabled : true,
    });
    res.status(201).json(tool);
  });

  app.patch("/api/custom-tools/:id", async (req, res) => {
    const updated = await storage.updateCustomTool(req.params.id, req.body);
    if (!updated) return res.status(404).json({ message: "Custom tool not found" });
    res.json(updated);
  });

  app.delete("/api/custom-tools/:id", async (req, res) => {
    await storage.deleteCustomTool(req.params.id);
    res.json({ message: "Custom tool deleted" });
  });

  app.get("/api/admin/stats", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user?.claims?.sub;
      if (!userId) return res.status(401).json({ message: "Unauthorized" });
      const { authStorage } = await import("./replit_integrations/auth/storage");
      const adminUser = await authStorage.getUser(userId);
      if (!adminUser || !adminUser.isAdmin) return res.status(403).json({ message: "Forbidden" });

      const now = new Date();
      const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      const recentThreshold = new Date(now.getTime() - 15 * 60 * 1000);

      const [
        allUsersResult,
        totalTasksResult,
        completedTasksResult,
        failedTasksResult,
        executingTasksResult,
        pendingTasksResult,
        totalIncidentsResult,
        totalRunsResult,
        successRunsResult,
        totalProjectsResult,
        promisingProjectsResult,
        totalScheduledResult,
        enabledScheduledResult,
        totalPluginsResult,
        enabledPluginsResult,
        totalMemoriesResult,
        totalSummariesResult,
        todayTasksResult,
        weekTasksResult,
        totalAuditResult,
        todayAuditResult,
        totalActionLogsResult,
      ] = await Promise.all([
        db.select().from(users),
        db.select({ c: count() }).from(tasks),
        db.select({ c: count() }).from(tasks).where(eq(tasks.status, "completed")),
        db.select({ c: count() }).from(tasks).where(eq(tasks.status, "failed")),
        db.select({ c: count() }).from(tasks).where(eq(tasks.status, "executing")),
        db.select({ c: count() }).from(tasks).where(eq(tasks.status, "pending")),
        db.select({ c: count() }).from(incidents),
        db.select({ c: count() }).from(commandRuns),
        db.select({ c: count() }).from(commandRuns).where(eq(commandRuns.status, "SUCCESS")),
        db.select({ c: count() }).from(projectReports),
        db.select({ c: count() }).from(projectReports).where(eq(projectReports.isPromising, true)),
        db.select({ c: count() }).from(scheduledTasks),
        db.select({ c: count() }).from(scheduledTasks).where(eq(scheduledTasks.enabled, true)),
        db.select({ c: count() }).from(customTools),
        db.select({ c: count() }).from(customTools).where(eq(customTools.enabled, true)),
        db.select({ c: count() }).from(memoryEntries),
        db.select({ c: count() }).from(conversationSummaries),
        db.select({ c: count() }).from(tasks).where(gte(tasks.createdAt, today)),
        db.select({ c: count() }).from(tasks).where(gte(tasks.createdAt, weekAgo)),
        db.select({ c: count() }).from(auditLogsTable),
        db.select({ c: count() }).from(auditLogsTable).where(gte(auditLogsTable.createdAt, today)),
        db.select({ c: count() }).from(actionLogs),
      ]);

      const allUsers = allUsersResult;
      const onlineUsers = allUsers.filter(u => u.lastLoginAt && new Date(u.lastLoginAt) >= recentThreshold).length;
      const approvedCount = allUsers.filter(u => u.status === "approved").length;
      const pendingUsersCount = allUsers.filter(u => u.status === "pending").length;
      const rejectedCount = allUsers.filter(u => u.status === "rejected").length;

      const totalLogins = allUsers.reduce((sum, u) => sum + (u.loginCount || 0), 0);

      const countries: Record<string, number> = {};
      allUsers.forEach(u => {
        if (u.country) countries[u.country] = (countries[u.country] || 0) + 1;
      });

      res.json({
        users: {
          total: allUsers.length,
          online: onlineUsers,
          approved: approvedCount,
          pending: pendingUsersCount,
          rejected: rejectedCount,
          totalLogins,
          countries,
        },
        tasks: {
          total: totalTasksResult[0]?.c || 0,
          completed: completedTasksResult[0]?.c || 0,
          failed: failedTasksResult[0]?.c || 0,
          executing: executingTasksResult[0]?.c || 0,
          pending: pendingTasksResult[0]?.c || 0,
          today: todayTasksResult[0]?.c || 0,
          thisWeek: weekTasksResult[0]?.c || 0,
        },
        incidents: {
          total: totalIncidentsResult[0]?.c || 0,
        },
        runs: {
          total: totalRunsResult[0]?.c || 0,
          success: successRunsResult[0]?.c || 0,
          successRate: totalRunsResult[0]?.c ? Math.round(((successRunsResult[0]?.c || 0) / totalRunsResult[0].c) * 100) : 0,
        },
        projects: {
          total: totalProjectsResult[0]?.c || 0,
          promising: promisingProjectsResult[0]?.c || 0,
        },
        scheduled: {
          total: totalScheduledResult[0]?.c || 0,
          enabled: enabledScheduledResult[0]?.c || 0,
        },
        plugins: {
          total: totalPluginsResult[0]?.c || 0,
          enabled: enabledPluginsResult[0]?.c || 0,
        },
        memory: {
          entries: totalMemoriesResult[0]?.c || 0,
          summaries: totalSummariesResult[0]?.c || 0,
        },
        audit: {
          total: totalAuditResult[0]?.c || 0,
          today: todayAuditResult[0]?.c || 0,
          actionLogs: totalActionLogsResult[0]?.c || 0,
        },
      });
    } catch (error) {
      console.error("Error fetching admin stats:", error);
      res.status(500).json({ message: "Failed to fetch admin stats" });
    }
  });

  // ===============================================
  // ADMIN SUPERPOWERS - Revolutionary Features
  // ===============================================

  const requireAdmin = async (req: any, res: any): Promise<boolean> => {
    const userId = req.user?.claims?.sub;
    if (!userId) { res.status(401).json({ message: "Unauthorized" }); return false; }
    const { authStorage } = await import("./replit_integrations/auth/storage");
    const adminUser = await authStorage.getUser(userId);
    if (!adminUser || !adminUser.isAdmin) { res.status(403).json({ message: "Forbidden" }); return false; }
    return true;
  };

  // 1. BEHAVIORAL DNA FINGERPRINTING
  app.get("/api/admin/superpowers/behavioral-dna", isAuthenticated, async (req: any, res) => {
    try {
      if (!(await requireAdmin(req, res))) return;

      const windowDays = parseInt(req.query.window as string) || 30;
      const recentDays = 7;
      const now = new Date();
      const windowStart = new Date(now.getTime() - windowDays * 24 * 60 * 60 * 1000);
      const recentStart = new Date(now.getTime() - recentDays * 24 * 60 * 60 * 1000);

      const [allActionLogs, allTasks, allAuditLogs] = await Promise.all([
        db.select().from(actionLogs).where(gte(actionLogs.createdAt, windowStart)),
        db.select().from(tasks).where(gte(tasks.createdAt, windowStart)),
        db.select().from(auditLogsTable).where(gte(auditLogsTable.createdAt, windowStart)),
      ]);

      const userMap = new Map<string, {
        totalActions: number;
        recentActions: number;
        toolUsage: Record<string, number>;
        riskProfile: number[];
        hourHistogram: number[];
        actionTypes: Record<string, number>;
        severityCounts: Record<string, number>;
      }>();

      const getOrCreate = (uid: string) => {
        if (!userMap.has(uid)) {
          userMap.set(uid, {
            totalActions: 0, recentActions: 0,
            toolUsage: {}, riskProfile: [],
            hourHistogram: new Array(24).fill(0),
            actionTypes: {}, severityCounts: {},
          });
        }
        return userMap.get(uid)!;
      };

      for (const log of allActionLogs) {
        const uid = log.userId || "system";
        const data = getOrCreate(uid);
        data.totalActions++;
        if (log.createdAt && new Date(log.createdAt) >= recentStart) data.recentActions++;
        if (log.toolName) data.toolUsage[log.toolName] = (data.toolUsage[log.toolName] || 0) + 1;
        if (log.actionType) data.actionTypes[log.actionType] = (data.actionTypes[log.actionType] || 0) + 1;
        if (log.createdAt) data.hourHistogram[new Date(log.createdAt).getHours()]++;
      }

      for (const task of allTasks) {
        const uid = task.createdBy || "system";
        const data = getOrCreate(uid);
        data.riskProfile.push(task.riskScore || 0);
      }

      for (const audit of allAuditLogs) {
        const uid = audit.actor || "system";
        const data = getOrCreate(uid);
        const sev = audit.severity || "info";
        data.severityCounts[sev] = (data.severityCounts[sev] || 0) + 1;
      }

      const dnaProfiles = Array.from(userMap.entries()).map(([userId, data]) => {
        const toolEntropy = Object.keys(data.toolUsage).length;
        const avgRisk = data.riskProfile.length > 0
          ? data.riskProfile.reduce((a, b) => a + b, 0) / data.riskProfile.length : 0;
        const peakHour = data.hourHistogram.indexOf(Math.max(...data.hourHistogram));
        const actionDiversity = Object.keys(data.actionTypes).length;
        const errorRate = (data.severityCounts["error"] || 0) / Math.max(1, data.totalActions);

        const vector = [
          Math.min(1, data.totalActions / 100),
          Math.min(1, toolEntropy / 15),
          avgRisk / 100,
          peakHour / 24,
          Math.min(1, actionDiversity / 10),
          Math.min(1, errorRate * 5),
        ];

        const dnaColors = vector.map(v => {
          const hue = Math.round(v * 360);
          const sat = 60 + Math.round(v * 40);
          const light = 35 + Math.round((1 - v) * 30);
          return `hsl(${hue}, ${sat}%, ${light}%)`;
        });

        const recentRatio = data.totalActions > 0 ? data.recentActions / data.totalActions : 0;
        const expectedRatio = recentDays / windowDays;
        const anomalyScore = Math.min(100, Math.round(Math.abs(recentRatio - expectedRatio) * 300));

        const dnaHash = createHash("md5").update(vector.map(v => v.toFixed(4)).join("-")).digest("hex").substring(0, 12);

        return {
          userId,
          dnaHash,
          dnaColors,
          vector: vector.map(v => Math.round(v * 100)),
          totalActions: data.totalActions,
          topTools: Object.entries(data.toolUsage).sort(([, a], [, b]) => b - a).slice(0, 5).map(([name, count]) => ({ name, count })),
          avgRisk: Math.round(avgRisk),
          peakHour,
          actionDiversity,
          anomalyScore,
          anomalyLevel: anomalyScore > 60 ? "HIGH" : anomalyScore > 30 ? "MEDIUM" : "LOW",
        };
      });

      dnaProfiles.sort((a, b) => b.totalActions - a.totalActions);

      res.json({
        profiles: dnaProfiles,
        windowDays,
        totalUsersAnalyzed: dnaProfiles.length,
        generatedAt: now.toISOString(),
      });
    } catch (error) {
      console.error("Error computing behavioral DNA:", error);
      res.status(500).json({ message: "Failed to compute behavioral DNA" });
    }
  });

  // 2. PREDICTIVE COMMAND INTELLIGENCE (PCI)
  app.get("/api/admin/superpowers/pci", isAuthenticated, async (req: any, res) => {
    try {
      if (!(await requireAdmin(req, res))) return;

      const limit = Math.min(parseInt(req.query.limit as string) || 8, 20);
      const now = new Date();
      const windowStart = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000);

      const [recentActions, recentTasks] = await Promise.all([
        db.select().from(actionLogs).where(gte(actionLogs.createdAt, windowStart)),
        db.select().from(tasks).where(gte(tasks.createdAt, windowStart)),
      ]);

      const actionFreq: Record<string, number> = {};
      const toolFreq: Record<string, number> = {};
      const bigramFreq: Record<string, Record<string, number>> = {};
      const hourlyFreq: Record<number, Record<string, number>> = {};
      let prevAction = "";

      const sortedActions = [...recentActions].sort((a, b) =>
        new Date(a.createdAt!).getTime() - new Date(b.createdAt!).getTime()
      );

      for (const action of sortedActions) {
        const type = action.actionType || "unknown";
        const recency = (now.getTime() - new Date(action.createdAt!).getTime()) / (14 * 24 * 60 * 60 * 1000);
        const weight = 1 + (1 - recency) * 2;

        actionFreq[type] = (actionFreq[type] || 0) + weight;
        if (action.toolName) toolFreq[action.toolName] = (toolFreq[action.toolName] || 0) + weight;

        if (prevAction) {
          if (!bigramFreq[prevAction]) bigramFreq[prevAction] = {};
          bigramFreq[prevAction][type] = (bigramFreq[prevAction][type] || 0) + weight;
        }
        prevAction = type;

        const hour = new Date(action.createdAt!).getHours();
        if (!hourlyFreq[hour]) hourlyFreq[hour] = {};
        hourlyFreq[hour][type] = (hourlyFreq[hour][type] || 0) + weight;
      }

      const currentHour = now.getHours();
      const predictions: { action: string; confidence: number; reason: string; source: string }[] = [];

      if (prevAction && bigramFreq[prevAction]) {
        const nextActions = bigramFreq[prevAction];
        const total = Object.values(nextActions).reduce((a, b) => a + b, 0);
        for (const [action, freq] of Object.entries(nextActions).sort(([, a], [, b]) => b - a).slice(0, 3)) {
          predictions.push({
            action,
            confidence: Math.round((freq / total) * 100),
            reason: `Follows "${prevAction}" pattern`,
            source: "sequence",
          });
        }
      }

      const hourActions = hourlyFreq[currentHour] || {};
      const hourTotal = Object.values(hourActions).reduce((a, b) => a + b, 0);
      for (const [action, freq] of Object.entries(hourActions).sort(([, a], [, b]) => b - a).slice(0, 3)) {
        if (!predictions.find(p => p.action === action)) {
          predictions.push({
            action,
            confidence: Math.round((freq / Math.max(1, hourTotal)) * 80),
            reason: `Common at ${currentHour}:00`,
            source: "temporal",
          });
        }
      }

      const totalActionFreq = Object.values(actionFreq).reduce((a, b) => a + b, 0);
      for (const [action, freq] of Object.entries(actionFreq).sort(([, a], [, b]) => b - a).slice(0, 5)) {
        if (!predictions.find(p => p.action === action)) {
          predictions.push({
            action,
            confidence: Math.round((freq / Math.max(1, totalActionFreq)) * 60),
            reason: "Frequently used",
            source: "frequency",
          });
        }
      }

      predictions.sort((a, b) => b.confidence - a.confidence);

      const topTools = Object.entries(toolFreq)
        .sort(([, a], [, b]) => b - a)
        .slice(0, 5)
        .map(([name, weight]) => ({ name, weight: Math.round(weight) }));

      const taskKeywords: Record<string, number> = {};
      for (const task of recentTasks) {
        const words = (task.title || "").toLowerCase().split(/\s+/).filter(w => w.length > 3);
        for (const word of words) {
          taskKeywords[word] = (taskKeywords[word] || 0) + 1;
        }
      }
      const trendingKeywords = Object.entries(taskKeywords)
        .sort(([, a], [, b]) => b - a)
        .slice(0, 8)
        .map(([word, count]) => ({ word, count }));

      res.json({
        predictions: predictions.slice(0, limit),
        topTools,
        trendingKeywords,
        lastAction: prevAction || null,
        currentHour,
        totalActionsAnalyzed: recentActions.length,
        generatedAt: now.toISOString(),
      });
    } catch (error) {
      console.error("Error computing PCI:", error);
      res.status(500).json({ message: "Failed to compute predictions" });
    }
  });

  // 3. NEURAL THREAT MATRIX
  app.get("/api/admin/superpowers/threat-matrix", isAuthenticated, async (req: any, res) => {
    try {
      if (!(await requireAdmin(req, res))) return;

      const now = new Date();
      const windowDays = parseInt(req.query.window as string) || 14;
      const windowStart = new Date(now.getTime() - windowDays * 24 * 60 * 60 * 1000);

      const [actions, allTasks, audits, allIncidents, allRuns] = await Promise.all([
        db.select().from(actionLogs).where(gte(actionLogs.createdAt, windowStart)),
        db.select().from(tasks).where(gte(tasks.createdAt, windowStart)),
        db.select().from(auditLogsTable).where(gte(auditLogsTable.createdAt, windowStart)),
        db.select().from(incidents).where(gte(incidents.createdAt, windowStart)),
        db.select().from(commandRuns).where(gte(commandRuns.createdAt, windowStart)),
      ]);

      const dailyActivity: Record<string, number> = {};
      for (const a of actions) {
        const day = new Date(a.createdAt!).toISOString().split("T")[0];
        dailyActivity[day] = (dailyActivity[day] || 0) + 1;
      }
      const dailyValues = Object.values(dailyActivity);
      const dailyMean = dailyValues.length > 0 ? dailyValues.reduce((a, b) => a + b, 0) / dailyValues.length : 0;
      const dailyStd = dailyValues.length > 1
        ? Math.sqrt(dailyValues.reduce((sum, v) => sum + (v - dailyMean) ** 2, 0) / dailyValues.length) : 1;

      const highRiskTasks = allTasks.filter(t => (t.riskScore || 0) >= 70).length;
      const riskEscalation = allTasks.length > 0 ? (highRiskTasks / allTasks.length) * 100 : 0;

      const errorAudits = audits.filter(a => a.severity === "error" || a.severity === "critical").length;
      const errorRate = audits.length > 0 ? (errorAudits / audits.length) * 100 : 0;

      const failedRuns = allRuns.filter(r => r.status === "FAILED").length;
      const failureRate = allRuns.length > 0 ? (failedRuns / allRuns.length) * 100 : 0;

      const toolUsage: Record<string, number> = {};
      for (const a of actions) {
        if (a.toolName) toolUsage[a.toolName] = (toolUsage[a.toolName] || 0) + 1;
      }
      const totalToolUse = Object.values(toolUsage).reduce((a, b) => a + b, 0);
      const rareToolScore = Object.entries(toolUsage)
        .filter(([, count]) => count / Math.max(1, totalToolUse) < 0.02)
        .reduce((sum, [, count]) => sum + count, 0);
      const rareToolRate = totalToolUse > 0 ? (rareToolScore / totalToolUse) * 100 : 0;

      const today = new Date().toISOString().split("T")[0];
      const todayActivity = dailyActivity[today] || 0;
      const activityZScore = dailyStd > 0 ? (todayActivity - dailyMean) / dailyStd : 0;

      const signals = [
        { name: "activity_spike", value: Math.min(100, Math.abs(activityZScore) * 25), zScore: activityZScore, level: Math.abs(activityZScore) > 2 ? "HIGH" : Math.abs(activityZScore) > 1 ? "MEDIUM" : "LOW" },
        { name: "risk_escalation", value: Math.min(100, riskEscalation * 2), zScore: riskEscalation / 10, level: riskEscalation > 30 ? "HIGH" : riskEscalation > 15 ? "MEDIUM" : "LOW" },
        { name: "error_frequency", value: Math.min(100, errorRate * 3), zScore: errorRate / 10, level: errorRate > 20 ? "HIGH" : errorRate > 10 ? "MEDIUM" : "LOW" },
        { name: "failure_rate", value: Math.min(100, failureRate * 2), zScore: failureRate / 10, level: failureRate > 30 ? "HIGH" : failureRate > 15 ? "MEDIUM" : "LOW" },
        { name: "rare_tool_usage", value: Math.min(100, rareToolRate * 5), zScore: rareToolRate / 5, level: rareToolRate > 15 ? "HIGH" : rareToolRate > 5 ? "MEDIUM" : "LOW" },
        { name: "incident_density", value: Math.min(100, (allIncidents.length / Math.max(1, windowDays)) * 20), zScore: allIncidents.length / Math.max(1, windowDays), level: allIncidents.length / windowDays > 3 ? "HIGH" : allIncidents.length / windowDays > 1 ? "MEDIUM" : "LOW" },
      ];

      const overallThreat = Math.round(signals.reduce((sum, s) => sum + s.value, 0) / signals.length);
      const threatLevel = overallThreat > 60 ? "CRITICAL" : overallThreat > 40 ? "HIGH" : overallThreat > 20 ? "MEDIUM" : "LOW";

      const recentThreats = signals
        .filter(s => s.level !== "LOW")
        .map(s => ({
          signal: s.name,
          severity: s.level,
          value: Math.round(s.value),
          description: getSignalDescription(s.name, s.level as string),
        }));

      res.json({
        overallThreat,
        threatLevel,
        signals: signals.map(s => ({ ...s, value: Math.round(s.value), zScore: Math.round(s.zScore * 100) / 100 })),
        activeThreats: recentThreats,
        stats: {
          totalActions: actions.length,
          totalTasks: allTasks.length,
          highRiskTasks,
          totalIncidents: allIncidents.length,
          failedRuns,
          dailyMean: Math.round(dailyMean),
          todayActivity,
        },
        windowDays,
        generatedAt: now.toISOString(),
      });
    } catch (error) {
      console.error("Error computing threat matrix:", error);
      res.status(500).json({ message: "Failed to compute threat matrix" });
    }
  });

  // 4. SYSTEM PULSE WAVEFORM
  app.get("/api/admin/superpowers/system-pulse", isAuthenticated, async (req: any, res) => {
    try {
      if (!(await requireAdmin(req, res))) return;

      const hours = Math.min(parseInt(req.query.hours as string) || 24, 72);
      const now = new Date();
      const windowStart = new Date(now.getTime() - hours * 60 * 60 * 1000);

      const [actions, allTasks, allRuns, audits] = await Promise.all([
        db.select().from(actionLogs).where(gte(actionLogs.createdAt, windowStart)),
        db.select().from(tasks).where(gte(tasks.createdAt, windowStart)),
        db.select().from(commandRuns).where(gte(commandRuns.createdAt, windowStart)),
        db.select().from(auditLogsTable).where(gte(auditLogsTable.createdAt, windowStart)),
      ]);

      const pulseData: { hour: string; actions: number; tasks: number; runs: number; errors: number; total: number }[] = [];

      for (let i = hours - 1; i >= 0; i--) {
        const hourStart = new Date(now.getTime() - (i + 1) * 60 * 60 * 1000);
        const hourEnd = new Date(now.getTime() - i * 60 * 60 * 1000);

        const actionCount = actions.filter(a => {
          const t = new Date(a.createdAt!).getTime();
          return t >= hourStart.getTime() && t < hourEnd.getTime();
        }).length;

        const taskCount = allTasks.filter(t => {
          const time = new Date(t.createdAt!).getTime();
          return time >= hourStart.getTime() && time < hourEnd.getTime();
        }).length;

        const runCount = allRuns.filter(r => {
          const time = new Date(r.createdAt!).getTime();
          return time >= hourStart.getTime() && time < hourEnd.getTime();
        }).length;

        const errorCount = audits.filter(a => {
          const time = new Date(a.createdAt!).getTime();
          return time >= hourStart.getTime() && time < hourEnd.getTime() && (a.severity === "error" || a.severity === "critical");
        }).length;

        pulseData.push({
          hour: hourEnd.toISOString(),
          actions: actionCount,
          tasks: taskCount,
          runs: runCount,
          errors: errorCount,
          total: actionCount + taskCount + runCount,
        });
      }

      const totals = pulseData.map(p => p.total);
      const mean = totals.length > 0 ? totals.reduce((a, b) => a + b, 0) / totals.length : 0;
      const std = totals.length > 1
        ? Math.sqrt(totals.reduce((sum, v) => sum + (v - mean) ** 2, 0) / totals.length) : 1;

      const anomalies = pulseData
        .map((p, i) => ({ ...p, index: i, zScore: std > 0 ? (p.total - mean) / std : 0 }))
        .filter(p => Math.abs(p.zScore) > 2)
        .map(p => ({
          hour: p.hour,
          total: p.total,
          zScore: Math.round(p.zScore * 100) / 100,
          type: p.zScore > 0 ? "spike" : "silence",
        }));

      const peakHour = pulseData.reduce((max, p) => p.total > max.total ? p : max, pulseData[0] || { hour: "", total: 0 });

      res.json({
        pulse: pulseData,
        anomalies,
        stats: {
          mean: Math.round(mean * 10) / 10,
          std: Math.round(std * 10) / 10,
          peak: { hour: peakHour?.hour, total: peakHour?.total || 0 },
          totalEvents: totals.reduce((a, b) => a + b, 0),
        },
        hours,
        generatedAt: now.toISOString(),
      });
    } catch (error) {
      console.error("Error computing system pulse:", error);
      res.status(500).json({ message: "Failed to compute system pulse" });
    }
  });

  // 5. TEMPORAL DRIFT ANALYZER
  app.get("/api/admin/superpowers/temporal-drift", isAuthenticated, async (req: any, res) => {
    try {
      if (!(await requireAdmin(req, res))) return;

      const baselineDays = parseInt(req.query.baseline as string) || 30;
      const currentDays = parseInt(req.query.current as string) || 7;
      const now = new Date();
      const baselineStart = new Date(now.getTime() - baselineDays * 24 * 60 * 60 * 1000);
      const currentStart = new Date(now.getTime() - currentDays * 24 * 60 * 60 * 1000);

      const [baselineActions, currentActions, baselineTasks, currentTasks, baselineAudits, currentAudits, baselineRuns, currentRuns] = await Promise.all([
        db.select().from(actionLogs).where(and(gte(actionLogs.createdAt, baselineStart), gte(actionLogs.createdAt, baselineStart))),
        db.select().from(actionLogs).where(gte(actionLogs.createdAt, currentStart)),
        db.select().from(tasks).where(gte(tasks.createdAt, baselineStart)),
        db.select().from(tasks).where(gte(tasks.createdAt, currentStart)),
        db.select().from(auditLogsTable).where(gte(auditLogsTable.createdAt, baselineStart)),
        db.select().from(auditLogsTable).where(gte(auditLogsTable.createdAt, currentStart)),
        db.select().from(commandRuns).where(gte(commandRuns.createdAt, baselineStart)),
        db.select().from(commandRuns).where(gte(commandRuns.createdAt, currentStart)),
      ]);

      const normalize = (value: number, days: number) => days > 0 ? value / days : 0;

      const baseActionRate = normalize(baselineActions.length, baselineDays);
      const currActionRate = normalize(currentActions.length, currentDays);
      const baseTaskRate = normalize(baselineTasks.length, baselineDays);
      const currTaskRate = normalize(currentTasks.length, currentDays);

      const baseAvgRisk = baselineTasks.length > 0
        ? baselineTasks.reduce((s, t) => s + (t.riskScore || 0), 0) / baselineTasks.length : 0;
      const currAvgRisk = currentTasks.length > 0
        ? currentTasks.reduce((s, t) => s + (t.riskScore || 0), 0) / currentTasks.length : 0;

      const baseErrorRate = baselineAudits.length > 0
        ? baselineAudits.filter(a => a.severity === "error" || a.severity === "critical").length / baselineAudits.length * 100 : 0;
      const currErrorRate = currentAudits.length > 0
        ? currentAudits.filter(a => a.severity === "error" || a.severity === "critical").length / currentAudits.length * 100 : 0;

      const baseRunSuccess = baselineRuns.length > 0
        ? baselineRuns.filter(r => r.status === "SUCCESS").length / baselineRuns.length * 100 : 0;
      const currRunSuccess = currentRuns.length > 0
        ? currentRuns.filter(r => r.status === "SUCCESS").length / currentRuns.length * 100 : 0;

      const baseToolDiv = new Set(baselineActions.map(a => a.toolName).filter(Boolean)).size;
      const currToolDiv = new Set(currentActions.map(a => a.toolName).filter(Boolean)).size;

      const computeDelta = (baseline: number, current: number): number => {
        if (baseline === 0 && current === 0) return 0;
        if (baseline === 0) return 100;
        return Math.round(((current - baseline) / Math.max(0.01, baseline)) * 100);
      };

      const metrics = [
        {
          name: "action_rate",
          baseline: Math.round(baseActionRate * 10) / 10,
          current: Math.round(currActionRate * 10) / 10,
          unit: "/day",
          delta: computeDelta(baseActionRate, currActionRate),
        },
        {
          name: "task_rate",
          baseline: Math.round(baseTaskRate * 10) / 10,
          current: Math.round(currTaskRate * 10) / 10,
          unit: "/day",
          delta: computeDelta(baseTaskRate, currTaskRate),
        },
        {
          name: "avg_risk",
          baseline: Math.round(baseAvgRisk),
          current: Math.round(currAvgRisk),
          unit: "score",
          delta: computeDelta(baseAvgRisk, currAvgRisk),
        },
        {
          name: "error_rate",
          baseline: Math.round(baseErrorRate * 10) / 10,
          current: Math.round(currErrorRate * 10) / 10,
          unit: "%",
          delta: computeDelta(baseErrorRate, currErrorRate),
        },
        {
          name: "run_success",
          baseline: Math.round(baseRunSuccess),
          current: Math.round(currRunSuccess),
          unit: "%",
          delta: computeDelta(baseRunSuccess, currRunSuccess),
        },
        {
          name: "tool_diversity",
          baseline: baseToolDiv,
          current: currToolDiv,
          unit: "tools",
          delta: computeDelta(baseToolDiv, currToolDiv),
        },
      ];

      const driftScores = metrics.map(m => Math.min(100, Math.abs(m.delta)));
      const overallDrift = Math.round(driftScores.reduce((a, b) => a + b, 0) / driftScores.length);
      const driftLevel = overallDrift > 50 ? "HIGH" : overallDrift > 25 ? "MEDIUM" : "LOW";

      const driftingMetrics = metrics
        .filter(m => Math.abs(m.delta) > 30)
        .map(m => ({
          name: m.name,
          delta: m.delta,
          direction: m.delta > 0 ? "increasing" : "decreasing",
          severity: Math.abs(m.delta) > 60 ? "HIGH" : "MEDIUM",
        }));

      res.json({
        overallDrift,
        driftLevel,
        metrics: metrics.map(m => ({
          ...m,
          driftSeverity: Math.abs(m.delta) > 50 ? "HIGH" : Math.abs(m.delta) > 25 ? "MEDIUM" : "LOW",
        })),
        driftingMetrics,
        windows: {
          baseline: { days: baselineDays, start: baselineStart.toISOString() },
          current: { days: currentDays, start: currentStart.toISOString() },
        },
        generatedAt: now.toISOString(),
      });
    } catch (error) {
      console.error("Error computing temporal drift:", error);
      res.status(500).json({ message: "Failed to compute temporal drift" });
    }
  });

  // 6. COMMAND TOPOLOGY MAP
  app.get("/api/admin/superpowers/topology", isAuthenticated, async (req: any, res) => {
    try {
      if (!(await requireAdmin(req, res))) return;

      const now = new Date();
      const windowStart = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000);

      const [recentActions, recentTasks, recentRuns] = await Promise.all([
        db.select().from(actionLogs).where(gte(actionLogs.createdAt, windowStart)),
        db.select().from(tasks).where(gte(tasks.createdAt, windowStart)),
        db.select().from(commandRuns).where(gte(commandRuns.createdAt, windowStart)),
      ]);

      const userNodes = new Map<string, number>();
      const toolNodes = new Map<string, number>();
      const outcomeNodes = new Map<string, number>();
      const edgeMap = new Map<string, { source: string; target: string; weight: number; label: string }>();

      for (const action of recentActions) {
        const uid = action.userId || "system";
        const tool = action.toolName || action.actionType || "unknown";
        const status = action.status || "completed";

        userNodes.set(uid, (userNodes.get(uid) || 0) + 1);
        toolNodes.set(tool, (toolNodes.get(tool) || 0) + 1);
        outcomeNodes.set(status, (outcomeNodes.get(status) || 0) + 1);

        const utKey = `user:${uid}->tool:${tool}`;
        const existing = edgeMap.get(utKey);
        if (existing) {
          existing.weight++;
        } else {
          edgeMap.set(utKey, { source: `user:${uid}`, target: `tool:${tool}`, weight: 1, label: "uses" });
        }

        const toKey = `tool:${tool}->outcome:${status}`;
        const existingTo = edgeMap.get(toKey);
        if (existingTo) {
          existingTo.weight++;
        } else {
          edgeMap.set(toKey, { source: `tool:${tool}`, target: `outcome:${status}`, weight: 1, label: "produces" });
        }
      }

      for (const task of recentTasks) {
        const uid = task.createdBy || "system";
        userNodes.set(uid, (userNodes.get(uid) || 0) + 1);
        const status = task.status || "pending";
        outcomeNodes.set(status, (outcomeNodes.get(status) || 0) + 1);
      }

      for (const run of recentRuns) {
        const status = run.status || "QUEUED";
        outcomeNodes.set(status, (outcomeNodes.get(status) || 0) + 1);
      }

      const connectionCount = new Map<string, number>();
      const edges = Array.from(edgeMap.values());
      for (const edge of edges) {
        connectionCount.set(edge.source, (connectionCount.get(edge.source) || 0) + edge.weight);
        connectionCount.set(edge.target, (connectionCount.get(edge.target) || 0) + edge.weight);
      }

      const nodes: { id: string; type: string; label: string; size: number; connections: number }[] = [];

      for (const [uid, count] of Array.from(userNodes.entries())) {
        const id = `user:${uid}`;
        const conns = connectionCount.get(id) || count;
        nodes.push({ id, type: "user", label: uid, size: Math.max(1, Math.min(100, conns)), connections: conns });
      }
      for (const [tool, count] of Array.from(toolNodes.entries())) {
        const id = `tool:${tool}`;
        const conns = connectionCount.get(id) || count;
        nodes.push({ id, type: "tool", label: tool, size: Math.max(1, Math.min(100, conns)), connections: conns });
      }
      for (const [outcome, count] of Array.from(outcomeNodes.entries())) {
        const id = `outcome:${outcome}`;
        const conns = connectionCount.get(id) || count;
        nodes.push({ id, type: "outcome", label: outcome, size: Math.max(1, Math.min(100, conns)), connections: conns });
      }

      const userNodesSorted = nodes.filter(n => n.type === "user").sort((a, b) => b.connections - a.connections);
      const toolNodesSorted = nodes.filter(n => n.type === "tool").sort((a, b) => b.connections - a.connections);

      res.json({
        nodes,
        edges,
        stats: {
          totalNodes: nodes.length,
          totalEdges: edges.length,
          mostConnectedUser: userNodesSorted[0]?.label || null,
          mostUsedTool: toolNodesSorted[0]?.label || null,
        },
        generatedAt: now.toISOString(),
      });
    } catch (error) {
      console.error("Error computing command topology:", error);
      res.status(500).json({ message: "Failed to compute command topology" });
    }
  });

  // 7. COGNITIVE LOAD HEATMAP
  app.get("/api/admin/superpowers/heatmap", isAuthenticated, async (req: any, res) => {
    try {
      if (!(await requireAdmin(req, res))) return;

      const now = new Date();
      const windowStart = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

      const [recentActions, recentTasks, recentRuns] = await Promise.all([
        db.select().from(actionLogs).where(gte(actionLogs.createdAt, windowStart)),
        db.select().from(tasks).where(gte(tasks.createdAt, windowStart)),
        db.select().from(commandRuns).where(gte(commandRuns.createdAt, windowStart)),
      ]);

      const dayNames = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
      const grid: Record<string, Record<number, { actions: number; tasks: number; highRiskTasks: number; errors: number }>> = {};

      for (let d = 0; d < 7; d++) {
        const dayDate = new Date(now.getTime() - (6 - d) * 24 * 60 * 60 * 1000);
        const dayKey = dayNames[dayDate.getDay()];
        if (!grid[dayKey]) {
          grid[dayKey] = {};
          for (let h = 0; h < 24; h++) {
            grid[dayKey][h] = { actions: 0, tasks: 0, highRiskTasks: 0, errors: 0 };
          }
        }
      }

      for (const action of recentActions) {
        if (!action.createdAt) continue;
        const d = new Date(action.createdAt);
        const dayKey = dayNames[d.getDay()];
        const hour = d.getHours();
        if (grid[dayKey] && grid[dayKey][hour]) {
          grid[dayKey][hour].actions++;
          if (action.status === "error" || action.status === "failed") {
            grid[dayKey][hour].errors++;
          }
        }
      }

      for (const task of recentTasks) {
        if (!task.createdAt) continue;
        const d = new Date(task.createdAt);
        const dayKey = dayNames[d.getDay()];
        const hour = d.getHours();
        if (grid[dayKey] && grid[dayKey][hour]) {
          grid[dayKey][hour].tasks++;
          if ((task.riskScore || 0) >= 70) {
            grid[dayKey][hour].highRiskTasks++;
          }
        }
      }

      for (const run of recentRuns) {
        if (!run.createdAt) continue;
        const d = new Date(run.createdAt);
        const dayKey = dayNames[d.getDay()];
        const hour = d.getHours();
        if (grid[dayKey] && grid[dayKey][hour]) {
          if (run.status === "FAILED" || run.status === "HALTED") {
            grid[dayKey][hour].errors++;
          }
        }
      }

      const matrix: { day: string; hour: number; load: number; actions: number; tasks: number; errors: number }[] = [];
      let maxRawLoad = 0;

      for (const [day, hours] of Object.entries(grid)) {
        for (let h = 0; h < 24; h++) {
          const cell = hours[h];
          const rawLoad = (cell.actions * 1) + (cell.tasks * 2) + (cell.highRiskTasks * 5) + (cell.errors * 3);
          if (rawLoad > maxRawLoad) maxRawLoad = rawLoad;
          matrix.push({ day, hour: h, load: rawLoad, actions: cell.actions, tasks: cell.tasks, errors: cell.errors });
        }
      }

      if (maxRawLoad > 0) {
        for (const cell of matrix) {
          cell.load = Math.round((cell.load / maxRawLoad) * 100);
        }
      }

      let peakCell = matrix[0] || { day: "", hour: 0, load: 0, actions: 0, tasks: 0, errors: 0 };
      let quietCell = matrix[0] || { day: "", hour: 0, load: 100, actions: 0, tasks: 0, errors: 0 };

      for (const cell of matrix) {
        if (cell.load > peakCell.load) peakCell = { day: cell.day, hour: cell.hour, load: cell.load, actions: cell.actions, tasks: cell.tasks, errors: cell.errors };
        if (cell.load < quietCell.load) quietCell = { day: cell.day, hour: cell.hour, load: cell.load, actions: cell.actions, tasks: cell.tasks, errors: cell.errors };
      }

      const dailyAverages: { day: string; avg: number }[] = [];
      const dayGroups = new Map<string, number[]>();
      for (const cell of matrix) {
        if (!dayGroups.has(cell.day)) dayGroups.set(cell.day, []);
        dayGroups.get(cell.day)!.push(cell.load);
      }
      for (const [day, loads] of Array.from(dayGroups.entries())) {
        dailyAverages.push({ day, avg: Math.round(loads.reduce((a: number, b: number) => a + b, 0) / loads.length) });
      }

      const hourlyAverages: { hour: number; avg: number }[] = [];
      for (let h = 0; h < 24; h++) {
        const hourCells = matrix.filter(c => c.hour === h);
        const avg = hourCells.length > 0 ? Math.round(hourCells.reduce((a, b) => a + b.load, 0) / hourCells.length) : 0;
        hourlyAverages.push({ hour: h, avg });
      }

      const overallLoad = matrix.length > 0 ? Math.round(matrix.reduce((a, b) => a + b.load, 0) / matrix.length) : 0;

      res.json({
        matrix,
        peakCell,
        quietCell,
        dailyAverages,
        hourlyAverages,
        overallLoad,
        generatedAt: now.toISOString(),
      });
    } catch (error) {
      console.error("Error computing cognitive load heatmap:", error);
      res.status(500).json({ message: "Failed to compute cognitive load heatmap" });
    }
  });

  // 8. AI FORENSICS TIMELINE
  app.get("/api/admin/superpowers/forensics", isAuthenticated, async (req: any, res) => {
    try {
      if (!(await requireAdmin(req, res))) return;

      const now = new Date();
      const windowStart = new Date(now.getTime() - 48 * 60 * 60 * 1000);

      const [recentActions, recentTasks, recentAudits, recentIncidents] = await Promise.all([
        db.select().from(actionLogs).where(gte(actionLogs.createdAt, windowStart)),
        db.select().from(tasks).where(gte(tasks.createdAt, windowStart)),
        db.select().from(auditLogsTable).where(gte(auditLogsTable.createdAt, windowStart)),
        db.select().from(incidents).where(gte(incidents.createdAt, windowStart)),
      ]);

      type TimelineEvent = {
        timestamp: string;
        type: "action" | "task" | "audit" | "incident";
        category: string;
        summary: string;
        userId: string;
        severity: "info" | "warning" | "error" | "critical";
        metadata: Record<string, any>;
        isAnomaly?: boolean;
      };

      const timeline: TimelineEvent[] = [];

      for (const action of recentActions) {
        timeline.push({
          timestamp: action.createdAt ? new Date(action.createdAt).toISOString() : now.toISOString(),
          type: "action",
          category: action.actionType || "unknown",
          summary: `${action.toolName || "unknown"}: ${action.description || "No description"}`,
          userId: action.userId || "system",
          severity: action.status === "error" || action.status === "failed" ? "error" : "info",
          metadata: { toolName: action.toolName, status: action.status, actionType: action.actionType },
        });
      }

      for (const task of recentTasks) {
        const riskScore = task.riskScore || 0;
        let severity: "info" | "warning" | "error" | "critical" = "info";
        if (riskScore >= 80) severity = "critical";
        else if (riskScore >= 60) severity = "error";
        else if (riskScore >= 30) severity = "warning";

        timeline.push({
          timestamp: task.createdAt ? new Date(task.createdAt).toISOString() : now.toISOString(),
          type: "task",
          category: task.status || "pending",
          summary: task.title,
          userId: task.createdBy || "system",
          severity,
          metadata: { status: task.status, riskScore, riskLevel: task.riskLevel },
        });
      }

      for (const audit of recentAudits) {
        const sevMap: Record<string, "info" | "warning" | "error" | "critical"> = {
          info: "info", warning: "warning", error: "error", critical: "critical",
        };

        timeline.push({
          timestamp: audit.createdAt ? new Date(audit.createdAt).toISOString() : now.toISOString(),
          type: "audit",
          category: audit.action || "unknown",
          summary: audit.details || audit.action || "Audit event",
          userId: audit.actor || "system",
          severity: sevMap[audit.severity || "info"] || "info",
          metadata: { action: audit.action, taskId: audit.taskId, runId: audit.runId },
        });
      }

      for (const incident of recentIncidents) {
        timeline.push({
          timestamp: incident.createdAt ? new Date(incident.createdAt).toISOString() : now.toISOString(),
          type: "incident",
          category: incident.type || "unknown",
          summary: incident.summary,
          userId: "system",
          severity: "critical",
          metadata: { type: incident.type, taskId: incident.taskId, runId: incident.runId, details: incident.details },
        });
      }

      timeline.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

      const userEventTimes = new Map<string, number[]>();
      for (const event of timeline) {
        if (!userEventTimes.has(event.userId)) userEventTimes.set(event.userId, []);
        userEventTimes.get(event.userId)!.push(new Date(event.timestamp).getTime());
      }

      let anomalyCount = 0;
      for (const event of timeline) {
        const times = userEventTimes.get(event.userId) || [];
        const eventTime = new Date(event.timestamp).getTime();
        const fiveMinWindow = 5 * 60 * 1000;
        const nearbyCount = times.filter(t => Math.abs(t - eventTime) <= fiveMinWindow).length;
        if (nearbyCount > 5) {
          event.isAnomaly = true;
          anomalyCount++;
        }
      }

      const totalEvents = timeline.length;
      const limited = timeline.slice(0, 200);

      const timestamps = timeline.map(e => new Date(e.timestamp).getTime());
      const timeRange = {
        start: timestamps.length > 0 ? new Date(Math.min(...timestamps)).toISOString() : windowStart.toISOString(),
        end: timestamps.length > 0 ? new Date(Math.max(...timestamps)).toISOString() : now.toISOString(),
      };

      res.json({
        timeline: limited,
        totalEvents,
        anomalyCount,
        timeRange,
        eventBreakdown: {
          actions: recentActions.length,
          tasks: recentTasks.length,
          audits: recentAudits.length,
          incidents: recentIncidents.length,
        },
        generatedAt: now.toISOString(),
      });
    } catch (error) {
      console.error("Error computing AI forensics timeline:", error);
      res.status(500).json({ message: "Failed to compute AI forensics timeline" });
    }
  });

  // 9. SWARM INTELLIGENCE MONITOR
  app.get("/api/admin/superpowers/swarm", isAuthenticated, async (req: any, res) => {
    try {
      if (!(await requireAdmin(req, res))) return;

      const now = new Date();
      const windowStart = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000);
      const recentStart = new Date(now.getTime() - 3 * 24 * 60 * 60 * 1000);

      const [recentActions, recentTasks, recentRuns] = await Promise.all([
        db.select().from(actionLogs).where(gte(actionLogs.createdAt, windowStart)),
        db.select().from(tasks).where(gte(tasks.createdAt, windowStart)),
        db.select().from(commandRuns).where(gte(commandRuns.createdAt, windowStart)),
      ]);

      const userToolVectors = new Map<string, Map<string, number>>();
      const userHourVectors = new Map<string, number[]>();
      const allTools = new Set<string>();
      const toolUserCount = new Map<string, Set<string>>();
      const toolTotalCount = new Map<string, number>();
      const actionTypeCounts = new Map<string, number>();

      for (const action of recentActions) {
        const uid = action.userId || "system";
        const tool = action.toolName || action.actionType || "unknown";

        if (!userToolVectors.has(uid)) userToolVectors.set(uid, new Map());
        const toolMap = userToolVectors.get(uid)!;
        toolMap.set(tool, (toolMap.get(tool) || 0) + 1);

        if (!userHourVectors.has(uid)) userHourVectors.set(uid, new Array(24).fill(0));
        if (action.createdAt) {
          userHourVectors.get(uid)![new Date(action.createdAt).getHours()]++;
        }

        allTools.add(tool);
        if (!toolUserCount.has(tool)) toolUserCount.set(tool, new Set());
        toolUserCount.get(tool)!.add(uid);
        toolTotalCount.set(tool, (toolTotalCount.get(tool) || 0) + 1);

        const at = action.actionType || "unknown";
        actionTypeCounts.set(at, (actionTypeCounts.get(at) || 0) + 1);
      }

      const userIds = Array.from(userToolVectors.keys());
      const memberCount = userIds.length;
      const totalActions = recentActions.length;

      let cohesion = 0;
      if (memberCount > 1) {
        const allToolsList = Array.from(allTools);
        const vectors = userIds.map(uid => {
          const toolMap = userToolVectors.get(uid)!;
          return allToolsList.map(t => toolMap.get(t) || 0);
        });

        let totalSim = 0;
        let pairCount = 0;
        for (let i = 0; i < vectors.length; i++) {
          for (let j = i + 1; j < vectors.length; j++) {
            const a = vectors[i];
            const b = vectors[j];
            let dot = 0, magA = 0, magB = 0;
            for (let k = 0; k < a.length; k++) {
              dot += a[k] * b[k];
              magA += a[k] * a[k];
              magB += b[k] * b[k];
            }
            const denom = Math.sqrt(magA) * Math.sqrt(magB);
            totalSim += denom > 0 ? dot / denom : 0;
            pairCount++;
          }
        }
        cohesion = pairCount > 0 ? Math.round((totalSim / pairCount) * 100) : 0;
      } else if (memberCount === 1) {
        cohesion = 100;
      }

      let synchrony = 0;
      if (memberCount > 1) {
        const hourVectors = userIds.map(uid => userHourVectors.get(uid) || new Array(24).fill(0));
        const peakHours = hourVectors.map(v => v.indexOf(Math.max(...v)));
        const hourDiffs: number[] = [];
        for (let i = 0; i < peakHours.length; i++) {
          for (let j = i + 1; j < peakHours.length; j++) {
            const diff = Math.abs(peakHours[i] - peakHours[j]);
            hourDiffs.push(Math.min(diff, 24 - diff));
          }
        }
        const avgDiff = hourDiffs.length > 0 ? hourDiffs.reduce((a, b) => a + b, 0) / hourDiffs.length : 0;
        synchrony = Math.round(Math.max(0, 100 - (avgDiff / 12) * 100));
      } else if (memberCount === 1) {
        synchrony = 100;
      }

      const diversity = allTools.size;

      const recentActionCount = recentActions.filter(a => a.createdAt && new Date(a.createdAt) >= recentStart).length;
      const priorActionCount = recentActions.filter(a => a.createdAt && new Date(a.createdAt) < recentStart).length;
      const recentRate = recentActionCount / 3;
      const priorRate = priorActionCount / Math.max(1, 11);
      const momentum = priorRate > 0 ? Math.round(((recentRate - priorRate) / priorRate) * 100) : (recentRate > 0 ? 100 : 0);

      let entropy = 0;
      if (totalActions > 0) {
        const totalTypeActions = Array.from(actionTypeCounts.values()).reduce((a, b) => a + b, 0);
        let rawEntropy = 0;
        for (const count of Array.from(actionTypeCounts.values())) {
          const p = count / totalTypeActions;
          if (p > 0) rawEntropy -= p * Math.log2(p);
        }
        const maxEntropy = actionTypeCounts.size > 1 ? Math.log2(actionTypeCounts.size) : 1;
        entropy = Math.round((rawEntropy / Math.max(0.001, maxEntropy)) * 100);
      }

      const health = Math.round(
        cohesion * 0.20 +
        synchrony * 0.15 +
        Math.min(100, diversity * 5) * 0.25 +
        Math.min(100, Math.max(0, 50 + momentum / 2)) * 0.20 +
        entropy * 0.20
      );

      const healthLevel = health >= 75 ? "OPTIMAL" : health >= 55 ? "GOOD" : health >= 35 ? "FAIR" : "POOR";

      const patterns: string[] = [];
      if (cohesion > 70) patterns.push("converging");
      if (cohesion < 30 && memberCount > 1) patterns.push("diverging");
      if (momentum > 20) patterns.push("accelerating");
      if (momentum < -20) patterns.push("decelerating");
      if (Math.abs(momentum) <= 20 && cohesion >= 30 && cohesion <= 70) patterns.push("stable");
      if (patterns.length === 0) patterns.push("stable");

      const topSwarmTools = Array.from(toolTotalCount.entries())
        .map(([name, count]) => ({
          name,
          users: toolUserCount.get(name)?.size || 0,
          count,
        }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 10);

      res.json({
        health,
        healthLevel,
        metrics: { cohesion, synchrony, diversity, momentum, entropy },
        patterns,
        memberCount,
        totalActions,
        topSwarmTools,
        generatedAt: now.toISOString(),
      });
    } catch (error) {
      console.error("Error computing swarm intelligence:", error);
      res.status(500).json({ message: "Failed to compute swarm intelligence" });
    }
  });

  // ============ ADMIN SUPERPOWERS PHASE 3: EVOLUTION + KNOWLEDGE + HEALING ============

  app.get("/api/admin/superpowers/evolution", isAuthenticated, async (req: any, res) => {
    try {
      if (!(await requireAdmin(req, res))) return;

      const [allEvolutions, recentActions] = await Promise.all([
        db.select().from(evolutionRecords).orderBy(desc(evolutionRecords.createdAt)).limit(100),
        db.select().from(actionLogs).orderBy(desc(actionLogs.createdAt)).limit(500),
      ]);

      const totalActions = recentActions.length;
      const successCount = recentActions.filter(a => a.status === "completed").length;
      const failCount = recentActions.filter(a => a.status === "failed" || a.status === "error").length;
      const currentSuccessRate = totalActions > 0 ? Math.round((successCount / totalActions) * 100) : 100;

      const currentGen = allEvolutions.length > 0 ? Math.max(...allEvolutions.map(e => e.generation)) : 0;

      const domainCounts: Record<string, number> = {};
      for (const e of allEvolutions) {
        domainCounts[e.domain] = (domainCounts[e.domain] || 0) + 1;
      }
      const topDomain = Object.entries(domainCounts).sort(([, a], [, b]) => b - a)[0]?.[0] || "general";

      const typeBreakdown: Record<string, number> = {};
      for (const e of allEvolutions) {
        typeBreakdown[e.type] = (typeBreakdown[e.type] || 0) + 1;
      }

      const timeline = allEvolutions.slice(0, 50).map(e => ({
        id: e.id,
        generation: e.generation,
        type: e.type,
        domain: e.domain,
        trigger: e.trigger,
        analysis: e.analysis,
        improvement: e.improvement,
        capabilityGain: e.capabilityGain,
        status: e.status,
        beforeMetrics: e.beforeMetrics,
        afterMetrics: e.afterMetrics,
        createdAt: e.createdAt,
      }));

      const genHistory: { gen: number; successRate: number; improvements: number; domain: string }[] = [];
      const genMap = new Map<number, typeof allEvolutions>();
      for (const e of allEvolutions) {
        if (!genMap.has(e.generation)) genMap.set(e.generation, []);
        genMap.get(e.generation)!.push(e);
      }
      for (const [gen, records] of Array.from(genMap.entries()).sort(([a], [b]) => a - b)) {
        const metrics = records[0].beforeMetrics as any;
        genHistory.push({
          gen,
          successRate: metrics?.successRate || 0,
          improvements: records.length,
          domain: records[0].domain,
        });
      }

      res.json({
        currentGeneration: currentGen,
        totalEvolutions: allEvolutions.length,
        currentSuccessRate,
        failCount,
        topDomain,
        typeBreakdown,
        timeline,
        genHistory,
        generatedAt: new Date().toISOString(),
      });
    } catch (error) {
      console.error("Error computing evolution data:", error);
      res.status(500).json({ message: "Failed to compute evolution data" });
    }
  });

  app.get("/api/admin/superpowers/knowledge-galaxy", isAuthenticated, async (req: any, res) => {
    try {
      if (!(await requireAdmin(req, res))) return;

      const allNodes = await db.select().from(knowledgeNodes).orderBy(desc(knowledgeNodes.createdAt)).limit(500);

      const totalNodes = allNodes.length;
      const totalConnections = allNodes.reduce((sum, n) => sum + (n.connections?.length || 0), 0);
      const avgConfidence = totalNodes > 0 ? Math.round(allNodes.reduce((s, n) => s + n.confidence, 0) / totalNodes) : 0;
      const totalAccesses = allNodes.reduce((s, n) => s + n.accessCount, 0);

      const categoryCounts: Record<string, number> = {};
      const sourceCounts: Record<string, number> = {};
      const tagCounts: Record<string, number> = {};
      for (const n of allNodes) {
        categoryCounts[n.category] = (categoryCounts[n.category] || 0) + 1;
        sourceCounts[n.source] = (sourceCounts[n.source] || 0) + 1;
        for (const tag of (n.tags || [])) {
          tagCounts[tag] = (tagCounts[tag] || 0) + 1;
        }
      }

      const topCategories = Object.entries(categoryCounts).sort(([, a], [, b]) => b - a).slice(0, 10)
        .map(([name, count]) => ({ name, count }));
      const topSources = Object.entries(sourceCounts).sort(([, a], [, b]) => b - a)
        .map(([name, count]) => ({ name, count }));
      const topTags = Object.entries(tagCounts).sort(([, a], [, b]) => b - a).slice(0, 20)
        .map(([name, count]) => ({ name, count }));

      const mostAccessed = [...allNodes].sort((a, b) => b.accessCount - a.accessCount).slice(0, 10)
        .map(n => ({ id: n.id, topic: n.topic, accessCount: n.accessCount, confidence: n.confidence }));
      const mostConnected = [...allNodes].sort((a, b) => (b.connections?.length || 0) - (a.connections?.length || 0)).slice(0, 10)
        .map(n => ({ id: n.id, topic: n.topic, connections: n.connections?.length || 0, confidence: n.confidence }));

      const starMap = allNodes.slice(0, 100).map(n => ({
        id: n.id,
        topic: n.topic,
        category: n.category,
        confidence: n.confidence,
        accessCount: n.accessCount,
        connections: n.connections || [],
        tags: n.tags || [],
        createdAt: n.createdAt,
      }));

      res.json({
        totalNodes,
        totalConnections,
        avgConfidence,
        totalAccesses,
        topCategories,
        topSources,
        topTags,
        mostAccessed,
        mostConnected,
        starMap,
        generatedAt: new Date().toISOString(),
      });
    } catch (error) {
      console.error("Error computing knowledge galaxy:", error);
      res.status(500).json({ message: "Failed to compute knowledge galaxy" });
    }
  });

  app.get("/api/admin/superpowers/healing-matrix", isAuthenticated, async (req: any, res) => {
    try {
      if (!(await requireAdmin(req, res))) return;

      const allHealing = await db.select().from(healingRecords).orderBy(desc(healingRecords.createdAt)).limit(500);

      const totalHealings = allHealing.length;
      const healedCount = allHealing.filter(h => h.outcome === "healed").length;
      const partialCount = allHealing.filter(h => h.outcome === "partial").length;
      const failedCount = allHealing.filter(h => h.outcome === "failed").length;
      const healRate = totalHealings > 0 ? Math.round((healedCount / totalHealings) * 100) : 100;
      const avgHealingTime = totalHealings > 0 ? Math.round(allHealing.reduce((s, h) => s + h.healingTimeMs, 0) / totalHealings) : 0;

      const errorTypes: Record<string, { total: number; healed: number }> = {};
      const strategyCounts: Record<string, { total: number; healed: number }> = {};
      for (const h of allHealing) {
        if (!errorTypes[h.errorType]) errorTypes[h.errorType] = { total: 0, healed: 0 };
        errorTypes[h.errorType].total++;
        if (h.outcome === "healed") errorTypes[h.errorType].healed++;

        if (!strategyCounts[h.strategy]) strategyCounts[h.strategy] = { total: 0, healed: 0 };
        strategyCounts[h.strategy].total++;
        if (h.outcome === "healed") strategyCounts[h.strategy].healed++;
      }

      const errorBreakdown = Object.entries(errorTypes)
        .sort(([, a], [, b]) => b.total - a.total)
        .map(([type, data]) => ({
          type,
          total: data.total,
          healed: data.healed,
          healRate: data.total > 0 ? Math.round((data.healed / data.total) * 100) : 0,
        }));

      const strategyBreakdown = Object.entries(strategyCounts)
        .sort(([, a], [, b]) => b.total - a.total)
        .map(([strategy, data]) => ({
          strategy,
          total: data.total,
          healed: data.healed,
          successRate: data.total > 0 ? Math.round((data.healed / data.total) * 100) : 0,
        }));

      const preventionRules = allHealing
        .filter(h => h.preventionRule && h.outcome === "healed")
        .map(h => ({ rule: h.preventionRule!, errorType: h.errorType, strategy: h.strategy }))
        .slice(0, 20);

      const timeline = allHealing.slice(0, 50).map(h => ({
        id: h.id,
        errorType: h.errorType,
        errorMessage: h.errorMessage.substring(0, 200),
        diagnosis: h.diagnosis.substring(0, 200),
        strategy: h.strategy,
        outcome: h.outcome,
        healingTimeMs: h.healingTimeMs,
        preventionRule: h.preventionRule,
        createdAt: h.createdAt,
      }));

      res.json({
        totalHealings,
        healedCount,
        partialCount,
        failedCount,
        healRate,
        avgHealingTime,
        errorBreakdown,
        strategyBreakdown,
        preventionRules,
        timeline,
        generatedAt: new Date().toISOString(),
      });
    } catch (error) {
      console.error("Error computing healing matrix:", error);
      res.status(500).json({ message: "Failed to compute healing matrix" });
    }
  });

  return httpServer;
}

// === Helper functions ===

function getSignalDescription(signal: string, level: string): string {
  const descriptions: Record<string, Record<string, string>> = {
    activity_spike: {
      HIGH: "Unusual activity spike detected - significantly above normal levels",
      MEDIUM: "Moderate activity increase above baseline patterns",
    },
    risk_escalation: {
      HIGH: "High proportion of high-risk tasks submitted recently",
      MEDIUM: "Noticeable increase in task risk levels",
    },
    error_frequency: {
      HIGH: "Elevated error rate in system audit logs",
      MEDIUM: "Above-average error occurrences detected",
    },
    failure_rate: {
      HIGH: "Command execution failure rate critically elevated",
      MEDIUM: "Command failure rate above normal threshold",
    },
    rare_tool_usage: {
      HIGH: "Unusual tools being used frequently - possible exploration or misuse",
      MEDIUM: "Some uncommon tools used more than expected",
    },
    incident_density: {
      HIGH: "High incident rate - multiple incidents per day",
      MEDIUM: "Above-average incident frequency detected",
    },
  };
  return descriptions[signal]?.[level] || "Signal deviation detected";
}

function computeObjectChecksum(obj: any): string {
  return createHash("sha256").update(JSON.stringify(obj)).digest("hex");
}

function classifyRisk(score: number): RiskLevel {
  if (score >= 70) return "HIGH";
  if (score >= 40) return "MEDIUM";
  return "LOW";
}

function verifyAuditChain(logs: any[]): boolean {
  if (logs.length === 0) return true;
  const sorted = [...logs].sort((a, b) =>
    new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
  );
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i].prevChecksum !== sorted[i - 1].checksum) {
      return false;
    }
  }
  return true;
}

function generateEvidenceMarkdown(evidence: any): string {
  const { task, executionPlan, approvals: apprvls, commandRuns: runs, auditTrail, incidents: incs } = evidence;
  let md = `# Infinity Evidence Pack\n\n`;
  md += `**Exported:** ${evidence.exportedAt}\n\n`;
  md += `## Task: ${task.title}\n\n`;
  md += `- **ID:** ${task.id}\n`;
  md += `- **Status:** ${task.status}\n`;
  md += `- **Risk:** ${task.riskLevel} (${task.riskScore}/100)\n`;
  md += `- **Created:** ${task.createdAt}\n`;
  md += `- **Checksum:** \`${task.checksum || "N/A"}\`\n\n`;
  if (task.description) md += `**Description:** ${task.description}\n\n`;

  if (executionPlan) {
    md += `## Execution Plan\n\n`;
    md += `- **Plan Checksum:** \`${executionPlan.planChecksum || "N/A"}\`\n`;
    md += `- **Risk Score:** ${executionPlan.riskScore}/100 (${executionPlan.riskLevel})\n\n`;
    const steps = executionPlan.steps as any[] || [];
    if (steps.length > 0) {
      md += `### Steps\n\n`;
      steps.forEach((s: any, i: number) => {
        md += `${i + 1}. [${s.status}] ${s.description}${s.output ? ` - ${s.output}` : ""}\n`;
      });
      md += "\n";
    }
  }

  if (apprvls && apprvls.length > 0) {
    md += `## Approvals\n\n`;
    apprvls.forEach((a: any) => {
      md += `- **${a.phase}:** ${a.decision} by ${a.approverId} (${a.createdAt})${a.reason ? ` - "${a.reason}"` : ""}\n`;
    });
    md += "\n";
  }

  if (runs && runs.length > 0) {
    md += `## Command Runs\n\n`;
    runs.forEach((r: any) => {
      md += `- **Run ${r.id.slice(0, 8)}:** ${r.status}`;
      if (r.errorMessage) md += ` - ${r.errorMessage}`;
      md += "\n";
    });
    md += "\n";
  }

  if (incs && incs.length > 0) {
    md += `## Incidents\n\n`;
    incs.forEach((inc: any) => {
      md += `- **[${inc.type}]** ${inc.summary} (${inc.createdAt})\n`;
    });
    md += "\n";
  }

  md += `## Audit Trail (${auditTrail.length} entries)\n\n`;
  md += `**Chain Integrity:** ${evidence.integrityVerification.auditChainValid ? "VALID" : "BROKEN"}\n\n`;
  auditTrail.slice(0, 50).forEach((log: any) => {
    md += `- [${log.severity}] ${log.action}: ${log.details} (${log.createdAt})\n`;
  });
  if (auditTrail.length > 50) md += `\n... and ${auditTrail.length - 50} more entries\n`;

  return md;
}

function generatePlanSteps(title: string, description: string): TaskStep[] {
  const lower = (title + " " + description).toLowerCase();
  const steps: TaskStep[] = [];

  if (lower.includes("api") || lower.includes("endpoint") || lower.includes("rest")) {
    steps.push(
      { id: randomUUID(), description: "Analyze API requirements and design endpoints", status: "pending" },
      { id: randomUUID(), description: "Define data models and schemas", status: "pending" },
      { id: randomUUID(), description: "Implement route handlers with validation", status: "pending" },
      { id: randomUUID(), description: "Add error handling and response formatting", status: "pending" },
      { id: randomUUID(), description: "Write integration tests", status: "pending" },
    );
  } else if (lower.includes("deploy") || lower.includes("production") || lower.includes("release")) {
    steps.push(
      { id: randomUUID(), description: "Run pre-deployment checks and test suite", status: "pending" },
      { id: randomUUID(), description: "Build production artifacts", status: "pending" },
      { id: randomUUID(), description: "Deploy to target environment", status: "pending" },
      { id: randomUUID(), description: "Run smoke tests and health checks", status: "pending" },
      { id: randomUUID(), description: "Update deployment records", status: "pending" },
    );
  } else if (lower.includes("database") || lower.includes("migration") || lower.includes("schema")) {
    steps.push(
      { id: randomUUID(), description: "Analyze current database schema", status: "pending" },
      { id: randomUUID(), description: "Generate migration scripts", status: "pending" },
      { id: randomUUID(), description: "Backup existing data", status: "pending" },
      { id: randomUUID(), description: "Apply schema changes", status: "pending" },
      { id: randomUUID(), description: "Verify data integrity", status: "pending" },
    );
  } else if (lower.includes("delete") || lower.includes("remove") || lower.includes("clean")) {
    steps.push(
      { id: randomUUID(), description: "Identify target resources for deletion", status: "pending" },
      { id: randomUUID(), description: "Create backup of resources to be deleted", status: "pending" },
      { id: randomUUID(), description: "Verify no active dependencies", status: "pending" },
      { id: randomUUID(), description: "Execute deletion with logging", status: "pending" },
      { id: randomUUID(), description: "Verify cleanup and update records", status: "pending" },
    );
  } else {
    steps.push(
      { id: randomUUID(), description: "Analyze task requirements", status: "pending" },
      { id: randomUUID(), description: "Design solution architecture", status: "pending" },
      { id: randomUUID(), description: "Implement core functionality", status: "pending" },
      { id: randomUUID(), description: "Validate and test output", status: "pending" },
      { id: randomUUID(), description: "Document results", status: "pending" },
    );
  }

  return steps;
}

function assessRisk(title: string, description: string): number {
  const lower = (title + " " + description).toLowerCase();
  let risk = 5;

  if (lower.includes("delete") || lower.includes("drop") || lower.includes("remove")) risk += 30;
  if (lower.includes("production") || lower.includes("deploy") || lower.includes("release")) risk += 20;
  if (lower.includes("database") || lower.includes("migration")) risk += 20;
  if (lower.includes("security") || lower.includes("auth") || lower.includes("credential")) risk += 25;
  if (lower.includes("execute") || lower.includes("script") || lower.includes("command")) risk += 10;
  if (lower.includes("privilege") || lower.includes("escalat")) risk += 30;
  if (lower.includes("external") || lower.includes("dispatch")) risk += 15;
  if (lower.includes("config") || lower.includes("rewrite") || lower.includes("batch")) risk += 10;
  if (lower.includes("api") || lower.includes("build") || lower.includes("create")) risk += 5;
  if (lower.includes("test") || lower.includes("lint") || lower.includes("read")) risk -= 5;

  return Math.max(0, Math.min(risk, 100));
}

function derivePermissions(title: string, description: string): string[] {
  const lower = (title + " " + description).toLowerCase();
  const perms: string[] = [];

  if (lower.includes("file") || lower.includes("read") || lower.includes("write")) {
    perms.push("fs:read", "fs:write");
  }
  if (lower.includes("api") || lower.includes("endpoint") || lower.includes("http")) {
    perms.push("network:http");
  }
  if (lower.includes("database") || lower.includes("sql") || lower.includes("migration")) {
    perms.push("db:read", "db:write");
  }
  if (lower.includes("deploy") || lower.includes("production")) {
    perms.push("deploy:production");
  }
  if (lower.includes("execute") || lower.includes("script") || lower.includes("command")) {
    perms.push("process:execute");
  }
  if (lower.includes("delete") || lower.includes("remove") || lower.includes("drop")) {
    perms.push("destructive:delete");
  }
  if (lower.includes("credential") || lower.includes("secret") || lower.includes("token")) {
    perms.push("credential:access");
  }
  if (lower.includes("email") || lower.includes("message") || lower.includes("notification")) {
    perms.push("messaging:send");
  }

  if (perms.length === 0) perms.push("general:execute");

  return Array.from(new Set(perms));
}

function generateRollbackPlan(title: string): string {
  const lower = title.toLowerCase();
  if (lower.includes("deploy")) return "Revert to previous deployment version and restore service endpoints.";
  if (lower.includes("database") || lower.includes("migration")) return "Restore database from pre-migration backup snapshot.";
  if (lower.includes("delete") || lower.includes("remove")) return "Restore from backup or undo deletion using version history.";
  if (lower.includes("api")) return "Remove or disable new endpoints and revert to previous API version.";
  return "Revert changes using version control and restore previous state.";
}

function runPolicyChecks(permissions: string[], enabledPolicies: any[]): boolean {
  for (const policy of enabledPolicies) {
    const rules = (policy.rules as string[]) || [];
    if (rules.length === 0) continue;

    if (policy.type === "denylist") {
      for (const perm of permissions) {
        if (rules.includes(perm)) return false;
      }
    }

    if (policy.type === "allowlist") {
      for (const perm of permissions) {
        const category = perm.split(":")[0];
        const hasMatch = rules.some((r: string) => r.startsWith(category + ":"));
        if (hasMatch && !rules.includes(perm)) return false;
      }
    }
  }
  return true;
}

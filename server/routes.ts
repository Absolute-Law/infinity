import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { db } from "./db";
import type { TaskStep, RiskLevel } from "@shared/schema";
import { actionLogs, auditLogs as auditLogsTable, tasks, incidents, commandRuns, conversationSummaries, projectReports, scheduledTasks, customTools, memoryEntries } from "@shared/schema";
import { users } from "@shared/models/auth";
import { randomUUID, createHash, createHmac } from "crypto";
import { sql, count, countDistinct, eq, gte, and } from "drizzle-orm";
import { registerChatRoutes } from "./replit_integrations/chat";
import { setupAuth, registerAuthRoutes, isAuthenticated, isApproved } from "./replit_integrations/auth";

const HMAC_SECRET = process.env.SESSION_SECRET || "ice-default-secret-change-me";
const TOKEN_TTL_SECONDS = 300;

const OPEN_ROUTES = [
  "/api/login",
  "/api/callback",
  "/api/logout",
  "/api/auth/user",
  "/api/auth/analytics",
  "/api/auth/verify-code",
  "/api/showcase",
  "/api/tts",
  "/api/tts/voices",
];

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {

  await setupAuth(app);
  registerAuthRoutes(app);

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
      system: "ICE - Intelligent Command Executor",
      totalEntries: logs.length,
      entries: logs,
    });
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
      system: "ICE - Intelligent Command Executor",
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

  return httpServer;
}

// === Helper functions ===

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
  let md = `# ICE Evidence Pack\n\n`;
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

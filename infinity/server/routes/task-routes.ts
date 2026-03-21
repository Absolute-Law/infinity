import type { Express } from "express";
import { db } from "../db";
import { storage } from "../storage";
import { slog } from "../logger";
import { isAuthenticated } from "../replit_integrations/auth";
import type { TaskStep, RiskLevel } from "@shared/schema";
import { actionLogs, auditLogs as auditLogsTable, tasks, incidents, commandRuns } from "@shared/schema";
import { randomUUID, createHash, createHmac } from "crypto";
import { sql, eq, gte, and, desc } from "drizzle-orm";
import { computeObjectChecksum, classifyRisk, generatePlanSteps, assessRisk, derivePermissions, generateRollbackPlan, runPolicyChecks, HMAC_SECRET, TOKEN_TTL_SECONDS } from "./route-helpers";

export function registerTaskRoutes(app: Express) {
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

  const executedSteps = steps.map((s) => {
    if (driftDetected) {
      return { ...s, status: "skipped" as const, output: "Skipped due to drift detection" };
    }
    if (s.status === "failed") {
      driftDetected = true;
      return s;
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

}

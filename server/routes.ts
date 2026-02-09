import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import type { TaskStep } from "@shared/schema";
import { randomUUID } from "crypto";

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {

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
    const { title, description } = req.body;
    if (!title || typeof title !== "string" || !title.trim()) {
      return res.status(400).json({ message: "Title is required" });
    }

    const task = await storage.createTask({
      title: title.trim(),
      description: description || "",
      status: "pending",
      riskScore: 0,
      permissions: [],
      steps: [],
    });

    await storage.createAuditLog({
      taskId: task.id,
      action: "task.created",
      details: `Task "${task.title}" created`,
      severity: "info",
    });

    res.status(201).json(task);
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
    const permissions = derivePermissions(task.title, task.description);
    const rollbackPlan = generateRollbackPlan(task.title);

    const allPolicies = await storage.getPolicies();
    const enabledPolicies = allPolicies.filter((p) => p.enabled);
    const policyChecksPassed = runPolicyChecks(permissions, enabledPolicies);

    const updated = await storage.updateTask(task.id, {
      status: "planned",
      steps,
      riskScore,
      permissions,
      rollbackPlan,
      policyChecksPassed,
    });

    await storage.createAuditLog({
      taskId: task.id,
      action: "task.planned",
      details: `Plan generated with ${steps.length} steps, risk score ${riskScore}/10, policy checks: ${policyChecksPassed ? "passed" : "failed"}`,
      severity: riskScore >= 7 ? "warning" : "info",
    });

    res.json(updated);
  });

  // Confirm a task (two-phase: confirm then execute)
  app.post("/api/tasks/:id/confirm", async (req, res) => {
    const task = await storage.getTask(req.params.id);
    if (!task) return res.status(404).json({ message: "Task not found" });
    if (task.status !== "planned" && task.status !== "confirming") {
      return res.status(400).json({ message: `Cannot confirm a task in ${task.status} status` });
    }

    if (!task.policyChecksPassed) {
      await storage.createAuditLog({
        taskId: task.id,
        action: "task.confirm.blocked",
        details: "Confirmation blocked: policy checks have not passed",
        severity: "warning",
      });
      return res.status(403).json({ message: "Policy checks have not passed. Cannot confirm." });
    }

    await storage.createAuditLog({
      taskId: task.id,
      action: "task.confirmed",
      details: "User confirmed execution",
      severity: "info",
    });

    // Transition to executing
    await storage.updateTask(task.id, { status: "executing" });

    // Simulate execution (in production this would be async)
    const steps = (task.steps as TaskStep[]) || [];
    const executedSteps = steps.map((s) => ({
      ...s,
      status: s.status === "failed" || s.status === "skipped" ? s.status : "completed" as const,
      output: s.output || "Executed successfully",
    }));

    const hasFailed = executedSteps.some((s) => s.status === "failed");

    const updated = await storage.updateTask(task.id, {
      status: hasFailed ? "failed" : "completed",
      steps: executedSteps,
      result: hasFailed ? "Execution completed with errors." : "All steps completed successfully.",
    });

    await storage.createAuditLog({
      taskId: task.id,
      action: hasFailed ? "task.failed" : "task.executed",
      details: hasFailed
        ? `Execution completed with errors at ${executedSteps.filter((s) => s.status === "failed").length} step(s)`
        : `All ${steps.length} steps completed successfully`,
      severity: hasFailed ? "error" : "info",
    });

    res.json(updated);
  });

  // Reject a task
  app.post("/api/tasks/:id/reject", async (req, res) => {
    const task = await storage.getTask(req.params.id);
    if (!task) return res.status(404).json({ message: "Task not found" });
    if (task.status !== "planned" && task.status !== "confirming") {
      return res.status(400).json({ message: `Cannot reject a task in ${task.status} status` });
    }

    const updated = await storage.updateTask(task.id, { status: "rejected" });

    await storage.createAuditLog({
      taskId: task.id,
      action: "task.rejected",
      details: "User rejected the planned task",
      severity: "warning",
    });

    res.json(updated);
  });

  // Stop a task
  app.post("/api/tasks/:id/stop", async (req, res) => {
    const task = await storage.getTask(req.params.id);
    if (!task) return res.status(404).json({ message: "Task not found" });
    if (task.status !== "executing") {
      return res.status(400).json({ message: `Cannot stop a task in ${task.status} status` });
    }

    const steps = (task.steps as TaskStep[]) || [];
    const stoppedSteps = steps.map((s) =>
      s.status === "running" ? { ...s, status: "failed" as const, output: "Stopped by user" } : s
    );

    const updated = await storage.updateTask(task.id, {
      status: "stopped",
      steps: stoppedSteps,
    });

    await storage.createAuditLog({
      taskId: task.id,
      action: "task.stopped",
      details: "Emergency stop triggered by user",
      severity: "critical",
    });

    res.json(updated);
  });

  // Change request
  app.post("/api/tasks/:id/change-request", async (req, res) => {
    const task = await storage.getTask(req.params.id);
    if (!task) return res.status(404).json({ message: "Task not found" });

    await storage.createAuditLog({
      taskId: task.id,
      action: "task.change_request",
      details: req.body.description || "Scope change requested",
      severity: "warning",
    });

    const updated = await storage.updateTask(task.id, { status: "pending" });
    res.json(updated);
  });

  // Emergency stop all
  app.post("/api/emergency-stop", async (_req, res) => {
    const allTasks = await storage.getTasks();
    const activeTasks = allTasks.filter((t) =>
      ["executing", "planning", "planned", "confirming"].includes(t.status)
    );

    for (const task of activeTasks) {
      const steps = (task.steps as TaskStep[]) || [];
      const stoppedSteps = steps.map((s) =>
        s.status === "running" ? { ...s, status: "failed" as const, output: "Emergency stop" } : s
      );
      await storage.updateTask(task.id, { status: "stopped", steps: stoppedSteps });
    }

    await storage.createAuditLog({
      action: "system.emergency_stop",
      details: `Emergency stop triggered. ${activeTasks.length} task(s) halted.`,
      severity: "critical",
    });

    res.json({ stopped: activeTasks.length });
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
      action: "policy.updated",
      details: `Policy "${policy.name}" updated`,
      severity: "info",
    });

    res.json(updated);
  });

  return httpServer;
}

// === Helper functions for task planning ===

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
  } else if (lower.includes("test") || lower.includes("testing")) {
    steps.push(
      { id: randomUUID(), description: "Identify test coverage gaps", status: "pending" },
      { id: randomUUID(), description: "Write unit tests", status: "pending" },
      { id: randomUUID(), description: "Write integration tests", status: "pending" },
      { id: randomUUID(), description: "Run full test suite", status: "pending" },
      { id: randomUUID(), description: "Generate coverage report", status: "pending" },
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
  let risk = 1;

  if (lower.includes("delete") || lower.includes("drop") || lower.includes("remove")) risk += 3;
  if (lower.includes("production") || lower.includes("deploy") || lower.includes("release")) risk += 2;
  if (lower.includes("database") || lower.includes("migration")) risk += 2;
  if (lower.includes("security") || lower.includes("auth") || lower.includes("credential")) risk += 2;
  if (lower.includes("execute") || lower.includes("script") || lower.includes("command")) risk += 1;
  if (lower.includes("api") || lower.includes("build") || lower.includes("create")) risk += 1;

  return Math.min(risk, 10);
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
  if (lower.includes("email") || lower.includes("message") || lower.includes("notification")) {
    perms.push("messaging:send");
  }

  if (perms.length === 0) perms.push("general:execute");

  return [...new Set(perms)];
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
        const hasMatch = rules.some((r) => r.startsWith(category + ":"));
        if (hasMatch && !rules.includes(perm)) return false;
      }
    }
  }
  return true;
}

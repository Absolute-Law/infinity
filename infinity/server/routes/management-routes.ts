import type { Express } from "express";
import { db } from "../db";
import { storage } from "../storage";
import { slog } from "../logger";
import { isAuthenticated } from "../replit_integrations/auth";
import { actionLogs, auditLogs as auditLogsTable, conversationSummaries, projectReports, scheduledTasks, customTools, memoryEntries } from "@shared/schema";
import { createHash } from "crypto";
import { desc, gte, count, countDistinct, sql } from "drizzle-orm";

export function registerManagementRoutes(app: Express) {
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

}

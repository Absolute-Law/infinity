import { storage } from "./storage";
import { randomUUID, createHash } from "crypto";
import type { TaskStep } from "@shared/schema";

export async function seedDatabase() {
  const existingTasks = await storage.getTasks();
  if (existingTasks.length > 0) return;

  await storage.createPolicy({
    name: "Production Safety Guard",
    type: "denylist",
    description: "Prevents direct production deployments without review",
    rules: ["deploy:production"],
    enabled: true,
  });

  await storage.createPolicy({
    name: "File System Allowlist",
    type: "allowlist",
    description: "Permitted file system operations for project directories",
    rules: ["fs:read", "fs:write", "fs:list"],
    enabled: true,
  });

  await storage.createPolicy({
    name: "Sensitive Action Classifier",
    type: "classifier",
    description: "Classifies actions involving credentials, secrets, or auth tokens as HIGH risk",
    rules: ["credential:access", "secret:read", "token:generate", "destructive:delete"],
    enabled: true,
  });

  await storage.createPolicy({
    name: "Network Request Control",
    type: "allowlist",
    description: "Controls outbound HTTP requests to approved domains",
    rules: ["network:http", "network:https"],
    enabled: false,
  });

  // === Completed task with full lifecycle ===
  const completedSteps: TaskStep[] = [
    { id: randomUUID(), description: "Analyze API requirements and design endpoints", status: "completed", output: "6 REST endpoints identified" },
    { id: randomUUID(), description: "Define data models and schemas", status: "completed", output: "User, Post, Comment models created" },
    { id: randomUUID(), description: "Implement route handlers with validation", status: "completed", output: "All handlers implemented with Zod validation" },
    { id: randomUUID(), description: "Add error handling and response formatting", status: "completed", output: "Global error handler and response wrapper added" },
    { id: randomUUID(), description: "Write integration tests", status: "completed", output: "24 tests passing" },
  ];

  const completedTask = await storage.createTask({
    title: "Build REST API for user management service",
    description: "Create CRUD endpoints for user profiles with authentication middleware and rate limiting",
    status: "completed",
    riskScore: 15,
    riskLevel: "LOW",
    permissions: ["network:http", "db:read", "db:write"],
    steps: completedSteps,
    scope: { module: "user-service", environment: "staging" },
    constraints: ["Must not modify existing authentication flow"],
    acceptanceCriteria: ["All CRUD endpoints operational", "Test coverage > 80%"],
    createdBy: "user",
  });
  const completedChecksum = createHash("sha256").update(JSON.stringify({ title: completedTask.title })).digest("hex");
  await storage.updateTask(completedTask.id, { checksum: completedChecksum, result: "All steps completed successfully." });

  const completedPlan = await storage.createExecutionPlan({
    taskId: completedTask.id,
    riskScore: 15,
    riskLevel: "LOW",
    requiredPermissions: ["network:http", "db:read", "db:write"],
    steps: completedSteps,
    rollbackPlan: { description: "Remove or disable new endpoints and revert to previous API version." },
  });
  const planChecksum = createHash("sha256").update(JSON.stringify({ steps: completedSteps, permissions: ["network:http", "db:read", "db:write"] })).digest("hex");
  await storage.updateExecutionPlan(completedPlan.id, { planChecksum });

  await storage.createApproval({ taskId: completedTask.id, phase: "PLAN", approverId: "user", decision: "APPROVE", reason: "Low risk API task" });
  await storage.createApproval({ taskId: completedTask.id, phase: "EXECUTE", approverId: "user", decision: "APPROVE", reason: "Approved for execution" });

  const completedRun = await storage.createCommandRun({
    taskId: completedTask.id,
    idempotencyKey: `${completedTask.id}-${randomUUID()}`,
    signedTokenHash: createHash("sha256").update("demo-token-1").digest("hex"),
    status: "SUCCESS",
  });
  await storage.updateCommandRun(completedRun.id, { startedAt: new Date(Date.now() - 60000), endedAt: new Date() });

  // === Planned task (waiting for approval) ===
  const plannedSteps: TaskStep[] = [
    { id: randomUUID(), description: "Run pre-deployment checks and test suite", status: "pending" },
    { id: randomUUID(), description: "Build production artifacts", status: "pending" },
    { id: randomUUID(), description: "Deploy to staging environment", status: "pending" },
    { id: randomUUID(), description: "Run smoke tests and health checks", status: "pending" },
    { id: randomUUID(), description: "Update deployment records", status: "pending" },
  ];

  const deployTask = await storage.createTask({
    title: "Deploy analytics dashboard to staging",
    description: "Package and deploy the analytics dashboard with new charting features to the staging environment",
    status: "planned",
    riskScore: 45,
    riskLevel: "MEDIUM",
    permissions: ["network:http", "fs:read"],
    steps: plannedSteps,
    scope: { module: "analytics", environment: "staging" },
    constraints: ["Must not affect production traffic", "Deploy during low-traffic window"],
    acceptanceCriteria: ["Dashboard loads within 3s", "All charts render correctly"],
    createdBy: "user",
  });
  await storage.updateTask(deployTask.id, {
    policyChecksPassed: true,
    rollbackPlan: "Revert to previous deployment version and restore service endpoints.",
    checksum: createHash("sha256").update(JSON.stringify({ title: deployTask.title })).digest("hex"),
  });

  await storage.createExecutionPlan({
    taskId: deployTask.id,
    riskScore: 45,
    riskLevel: "MEDIUM",
    requiredPermissions: ["network:http", "fs:read"],
    steps: plannedSteps,
    rollbackPlan: { description: "Revert to previous deployment version." },
  });

  // === Pending task ===
  await storage.createTask({
    title: "Refactor database connection pooling",
    description: "Optimize connection pool settings and implement connection health monitoring",
    status: "pending",
    riskScore: 0,
    riskLevel: "LOW",
    permissions: [],
    steps: [],
    createdBy: "user",
  });

  // === Failed task ===
  const failedSteps: TaskStep[] = [
    { id: randomUUID(), description: "Backup current schema", status: "completed", output: "Backup created successfully" },
    { id: randomUUID(), description: "Generate migration files", status: "completed", output: "3 migration files generated" },
    { id: randomUUID(), description: "Apply schema changes", status: "failed", output: "Error: Foreign key constraint violation on orders table" },
    { id: randomUUID(), description: "Verify data integrity", status: "skipped" },
  ];

  const failedTask = await storage.createTask({
    title: "Run database migration for order system",
    description: "Apply schema changes to support multi-currency orders and new payment methods",
    status: "failed",
    riskScore: 75,
    riskLevel: "HIGH",
    permissions: ["db:read", "db:write"],
    steps: failedSteps,
    scope: { module: "order-service", environment: "staging" },
    createdBy: "user",
  });

  const failedRun = await storage.createCommandRun({
    taskId: failedTask.id,
    idempotencyKey: `${failedTask.id}-${randomUUID()}`,
    signedTokenHash: createHash("sha256").update("demo-token-2").digest("hex"),
    status: "FAILED",
  });
  await storage.updateCommandRun(failedRun.id, {
    startedAt: new Date(Date.now() - 120000),
    endedAt: new Date(Date.now() - 60000),
    errorCode: "STEP_FAILURE",
    errorMessage: "Foreign key constraint violation on orders table",
  });

  await storage.createIncident({
    taskId: failedTask.id,
    runId: failedRun.id,
    type: "RUNTIME",
    summary: "Database migration failed due to foreign key constraint violation",
    details: {
      failedStep: 3,
      error: "Foreign key constraint violation on orders table",
      recommendation: "Review dependent tables before applying schema changes",
    },
  });

  // === Pending task 2 ===
  await storage.createTask({
    title: "Set up automated test pipeline",
    description: "Configure CI/CD pipeline with unit tests, integration tests, and code coverage reporting",
    status: "pending",
    riskScore: 0,
    riskLevel: "LOW",
    permissions: [],
    steps: [],
    createdBy: "user",
  });

  // === High risk task (confirming - ready for execute approval) ===
  const highRiskSteps: TaskStep[] = [
    { id: randomUUID(), description: "Identify target resources for deletion", status: "pending" },
    { id: randomUUID(), description: "Create backup of resources to be deleted", status: "pending" },
    { id: randomUUID(), description: "Verify no active dependencies", status: "pending" },
    { id: randomUUID(), description: "Execute deletion with logging", status: "pending" },
    { id: randomUUID(), description: "Verify cleanup and update records", status: "pending" },
  ];

  const highRiskTask = await storage.createTask({
    title: "Delete old production logs and archive data",
    description: "Remove outdated log files and archive historical data from production servers",
    status: "confirming",
    riskScore: 80,
    riskLevel: "HIGH",
    permissions: ["destructive:delete", "fs:read", "fs:write"],
    steps: highRiskSteps,
    scope: { module: "infrastructure", environment: "production" },
    constraints: ["Must not delete logs less than 90 days old", "Archive must be verified before deletion"],
    acceptanceCriteria: ["All target logs removed", "Archive integrity verified", "No data loss for recent logs"],
    createdBy: "user",
  });
  await storage.updateTask(highRiskTask.id, {
    policyChecksPassed: true,
    rollbackPlan: "Restore from backup or undo deletion using version history.",
    checksum: createHash("sha256").update(JSON.stringify({ title: highRiskTask.title })).digest("hex"),
  });

  await storage.createExecutionPlan({
    taskId: highRiskTask.id,
    riskScore: 80,
    riskLevel: "HIGH",
    requiredPermissions: ["destructive:delete", "fs:read", "fs:write"],
    steps: highRiskSteps,
    rollbackPlan: { description: "Restore from backup or undo deletion using version history." },
  });

  await storage.createApproval({
    taskId: highRiskTask.id,
    phase: "PLAN",
    approverId: "user",
    decision: "APPROVE",
    reason: "Production cleanup approved - verified backup exists and logs are > 90 days old",
  });

  // Seed audit logs
  await storage.createAuditLog({
    actor: "system",
    action: "system.startup",
    details: "Infinity system initialized in MANUAL_ONLY mode",
    severity: "info",
  });

  await storage.createAuditLog({
    actor: "system",
    action: "policy.created",
    details: 'Policy "Production Safety Guard" (denylist) created',
    severity: "info",
  });

  await storage.createAuditLog({
    actor: "system",
    action: "policy.created",
    details: 'Policy "Sensitive Action Classifier" (classifier) created',
    severity: "info",
  });

  await storage.createAuditLog({
    taskId: completedTask.id,
    actor: "user",
    action: "task.created",
    details: 'Task "Build REST API for user management service" created',
    severity: "info",
  });

  await storage.createAuditLog({
    taskId: completedTask.id,
    actor: "system",
    action: "task.planned",
    details: "Plan generated with 5 steps, risk LOW (15/100), policy checks: passed",
    severity: "info",
  });

  await storage.createAuditLog({
    taskId: completedTask.id,
    actor: "user",
    action: "plan.approved",
    details: "Plan approved: Low risk API task",
    severity: "info",
  });

  await storage.createAuditLog({
    taskId: completedTask.id,
    actor: "user",
    action: "execute.approved",
    details: "Execution approved",
    severity: "info",
  });

  await storage.createAuditLog({
    taskId: completedTask.id,
    actor: "system",
    action: "task.executed",
    details: "All 5 steps completed successfully",
    severity: "info",
  });

  await storage.createAuditLog({
    taskId: deployTask.id,
    actor: "user",
    action: "task.created",
    details: 'Task "Deploy analytics dashboard to staging" created',
    severity: "info",
  });

  await storage.createAuditLog({
    taskId: deployTask.id,
    actor: "system",
    action: "task.planned",
    details: "Plan generated with 5 steps, risk MEDIUM (45/100), policy checks: passed",
    severity: "warning",
  });

  await storage.createAuditLog({
    taskId: failedTask.id,
    actor: "system",
    action: "task.failed",
    details: "Execution failed at step 3: Foreign key constraint violation",
    severity: "error",
  });

  await storage.createAuditLog({
    taskId: highRiskTask.id,
    actor: "user",
    action: "task.created",
    details: 'Task "Delete old production logs and archive data" created',
    severity: "info",
  });

  await storage.createAuditLog({
    taskId: highRiskTask.id,
    actor: "system",
    action: "task.planned",
    details: "Plan generated with 5 steps, risk HIGH (80/100), policy checks: passed",
    severity: "warning",
  });

  await storage.createAuditLog({
    taskId: highRiskTask.id,
    actor: "user",
    action: "plan.approved",
    details: "Plan approved: Production cleanup approved - verified backup exists",
    severity: "info",
  });

  // Seed a drift incident for demo
  await storage.createIncident({
    taskId: completedTask.id,
    type: "DRIFT",
    summary: "Minor scope deviation detected during API testing phase (auto-resolved)",
    details: {
      detectedAt: "Step 4",
      deviation: "Additional endpoint /api/users/search was created outside plan scope",
      resolution: "Deviation within acceptable threshold - continued execution",
    },
  });

  // Seed authority profile
  await storage.createAuthorityProfile({
    ownerId: "supreme_owner",
    role: "SUPREME_OWNER",
    status: "ACTIVE",
    immutable: true,
  });

  // Seed upgrade requests
  await storage.createUpgradeRequest({
    requestedBy: "owner",
    title: "Add Arabic Language Support",
    spec: "Implement full i18n with RTL layout support for Arabic locale",
    impact: "UI layout changes, new translation files, RTL CSS adjustments",
    riskLevel: "MEDIUM",
    status: "APPLIED",
  });

  await storage.createUpgradeRequest({
    requestedBy: "owner",
    title: "Voice Pipeline Integration",
    spec: "Add STT/TTS voice command interface with governance gating",
    impact: "New voice session management, audio processing, command parsing",
    riskLevel: "HIGH",
    status: "DRAFT",
  });

  // Seed memory entries
  await storage.createMemoryEntry({
    type: "decision",
    source: "governance",
    content: "All voice commands require explicit confirmation phrase before execution. HIGH risk commands additionally require typed UI confirmation.",
    tags: ["governance", "voice", "security"],
    pinned: true,
    locale: "en-US",
  });

  await storage.createMemoryEntry({
    type: "episodic",
    source: "system",
    content: "Initial Infinity deployment completed with 6 seed tasks, 3 policies, and full two-phase approval workflow active.",
    tags: ["deployment", "initialization"],
    locale: "en-US",
  });

  await storage.createMemoryEntry({
    type: "procedural",
    source: "upgrade_engine",
    content: "Arabic language support upgrade applied: RTL layout, bilingual translations, locale persistence in localStorage.",
    tags: ["upgrade", "i18n", "arabic"],
    locale: "ar-SA",
  });

  await storage.createMemoryEntry({
    type: "semantic",
    source: "policy_engine",
    content: "نظام القيادة الذكي يتطلب موافقة ثنائية المرحلة لجميع الإجراءات. المرحلة أ: الموافقة على الخطة. المرحلة ب: الموافقة على التنفيذ.",
    tags: ["governance", "arabic", "policy"],
    pinned: true,
    locale: "ar-SA",
  });

  console.log("Database seeded with production-grade demo data");
}

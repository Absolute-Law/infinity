import { storage } from "./storage";
import { randomUUID } from "crypto";
import type { TaskStep } from "@shared/schema";

export async function seedDatabase() {
  const existingTasks = await storage.getTasks();
  if (existingTasks.length > 0) return;

  // Seed policies
  const strictPolicy = await storage.createPolicy({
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
    description: "Classifies actions involving credentials, secrets, or auth tokens",
    rules: ["credential:access", "secret:read", "token:generate"],
    enabled: true,
  });

  await storage.createPolicy({
    name: "Network Request Control",
    type: "allowlist",
    description: "Controls outbound HTTP requests to approved domains",
    rules: ["network:http", "network:https"],
    enabled: false,
  });

  // Seed tasks
  const completedSteps: TaskStep[] = [
    { id: randomUUID(), description: "Analyze API requirements and design endpoints", status: "completed", output: "6 REST endpoints identified" },
    { id: randomUUID(), description: "Define data models and schemas", status: "completed", output: "User, Post, Comment models created" },
    { id: randomUUID(), description: "Implement route handlers with validation", status: "completed", output: "All handlers implemented with Zod validation" },
    { id: randomUUID(), description: "Add error handling and response formatting", status: "completed", output: "Global error handler and response wrapper added" },
    { id: randomUUID(), description: "Write integration tests", status: "completed", output: "24 tests passing" },
  ];

  await storage.createTask({
    title: "Build REST API for user management service",
    description: "Create CRUD endpoints for user profiles with authentication middleware and rate limiting",
    status: "completed",
    riskScore: 3,
    permissions: ["network:http", "db:read", "db:write"],
    steps: completedSteps,
  });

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
    riskScore: 6,
    permissions: ["network:http", "fs:read"],
    steps: plannedSteps,
  });
  await storage.updateTask(deployTask.id, { policyChecksPassed: true, rollbackPlan: "Revert to previous deployment version and restore service endpoints." });

  await storage.createTask({
    title: "Refactor database connection pooling",
    description: "Optimize connection pool settings and implement connection health monitoring",
    status: "pending",
    riskScore: 0,
    permissions: [],
    steps: [],
  });

  const failedSteps: TaskStep[] = [
    { id: randomUUID(), description: "Backup current schema", status: "completed", output: "Backup created successfully" },
    { id: randomUUID(), description: "Generate migration files", status: "completed", output: "3 migration files generated" },
    { id: randomUUID(), description: "Apply schema changes", status: "failed", output: "Error: Foreign key constraint violation on orders table" },
    { id: randomUUID(), description: "Verify data integrity", status: "skipped" },
  ];

  await storage.createTask({
    title: "Run database migration for order system",
    description: "Apply schema changes to support multi-currency orders and new payment methods",
    status: "failed",
    riskScore: 8,
    permissions: ["db:read", "db:write"],
    steps: failedSteps,
  });

  await storage.createTask({
    title: "Set up automated test pipeline",
    description: "Configure CI/CD pipeline with unit tests, integration tests, and code coverage reporting",
    status: "pending",
    riskScore: 0,
    permissions: [],
    steps: [],
  });

  // Seed audit logs
  await storage.createAuditLog({
    action: "system.startup",
    details: "ICE system initialized in MANUAL_ONLY mode",
    severity: "info",
  });

  await storage.createAuditLog({
    action: "policy.created",
    details: 'Policy "Production Safety Guard" (denylist) created',
    severity: "info",
  });

  await storage.createAuditLog({
    action: "policy.created",
    details: 'Policy "File System Allowlist" (allowlist) created',
    severity: "info",
  });

  await storage.createAuditLog({
    action: "task.created",
    details: 'Task "Build REST API for user management service" created',
    severity: "info",
  });

  await storage.createAuditLog({
    action: "task.planned",
    details: "Plan generated with 5 steps, risk score 3/10, policy checks: passed",
    severity: "info",
  });

  await storage.createAuditLog({
    action: "task.confirmed",
    details: "User confirmed execution",
    severity: "info",
  });

  await storage.createAuditLog({
    action: "task.executed",
    details: "All 5 steps completed successfully",
    severity: "info",
  });

  await storage.createAuditLog({
    action: "task.created",
    details: 'Task "Deploy analytics dashboard to staging" created',
    severity: "info",
  });

  await storage.createAuditLog({
    action: "task.planned",
    details: "Plan generated with 5 steps, risk score 6/10, policy checks: passed",
    severity: "warning",
  });

  await storage.createAuditLog({
    action: "task.created",
    details: 'Task "Run database migration for order system" created',
    severity: "info",
  });

  await storage.createAuditLog({
    action: "task.planned",
    details: "Plan generated with 4 steps, risk score 8/10",
    severity: "warning",
  });

  await storage.createAuditLog({
    action: "task.executed",
    details: "Execution failed at step 3: Foreign key constraint violation",
    severity: "error",
  });

  console.log("Database seeded with sample data");
}

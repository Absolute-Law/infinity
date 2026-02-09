import { sql } from "drizzle-orm";
import { pgTable, text, varchar, integer, timestamp, jsonb, boolean } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const tasks = pgTable("tasks", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  title: text("title").notNull(),
  description: text("description").notNull().default(""),
  status: text("status").notNull().default("pending"),
  riskScore: integer("risk_score").notNull().default(0),
  permissions: text("permissions").array().notNull().default(sql`'{}'::text[]`),
  steps: jsonb("steps").notNull().default(sql`'[]'::jsonb`),
  result: text("result"),
  rollbackPlan: text("rollback_plan"),
  policyChecksPassed: boolean("policy_checks_passed").default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const auditLogs = pgTable("audit_logs", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  taskId: varchar("task_id"),
  action: text("action").notNull(),
  details: text("details").notNull().default(""),
  severity: text("severity").notNull().default("info"),
  checksum: text("checksum"),
  prevChecksum: text("prev_checksum"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const policies = pgTable("policies", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  type: text("type").notNull().default("allowlist"),
  description: text("description").notNull().default(""),
  rules: jsonb("rules").notNull().default(sql`'[]'::jsonb`),
  enabled: boolean("enabled").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertTaskSchema = createInsertSchema(tasks).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  policyChecksPassed: true,
  result: true,
  rollbackPlan: true,
});

export const insertAuditLogSchema = createInsertSchema(auditLogs).omit({
  id: true,
  createdAt: true,
  checksum: true,
  prevChecksum: true,
});

export const insertPolicySchema = createInsertSchema(policies).omit({
  id: true,
  createdAt: true,
});

export type InsertTask = z.infer<typeof insertTaskSchema>;
export type Task = typeof tasks.$inferSelect;
export type InsertAuditLog = z.infer<typeof insertAuditLogSchema>;
export type AuditLog = typeof auditLogs.$inferSelect;
export type InsertPolicy = z.infer<typeof insertPolicySchema>;
export type Policy = typeof policies.$inferSelect;

export type TaskStep = {
  id: string;
  description: string;
  status: "pending" | "running" | "completed" | "failed" | "skipped";
  output?: string;
};

export type TaskStatus = "pending" | "planning" | "planned" | "confirming" | "executing" | "completed" | "failed" | "stopped" | "rejected";

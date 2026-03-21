import { sql } from "drizzle-orm";
import { pgTable, text, varchar, integer, timestamp, jsonb, boolean, serial, real } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const tasks = pgTable("tasks", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  title: text("title").notNull(),
  description: text("description").notNull().default(""),
  status: text("status").notNull().default("pending"),
  riskScore: integer("risk_score").notNull().default(0),
  riskLevel: text("risk_level").notNull().default("LOW"),
  permissions: text("permissions").array().notNull().default(sql`'{}'::text[]`),
  steps: jsonb("steps").notNull().default(sql`'[]'::jsonb`),
  result: text("result"),
  rollbackPlan: text("rollback_plan"),
  policyChecksPassed: boolean("policy_checks_passed").default(false),
  scope: jsonb("scope").default(sql`'{}'::jsonb`),
  constraints: jsonb("constraints").default(sql`'[]'::jsonb`),
  acceptanceCriteria: jsonb("acceptance_criteria").default(sql`'[]'::jsonb`),
  checksum: text("checksum"),
  createdBy: text("created_by").notNull().default("user"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const executionPlans = pgTable("execution_plans", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  taskId: varchar("task_id").notNull(),
  riskScore: integer("risk_score").notNull().default(0),
  riskLevel: text("risk_level").notNull().default("LOW"),
  requiredPermissions: jsonb("required_permissions").notNull().default(sql`'[]'::jsonb`),
  steps: jsonb("steps").notNull().default(sql`'[]'::jsonb`),
  rollbackPlan: jsonb("rollback_plan").default(sql`'{}'::jsonb`),
  planChecksum: text("plan_checksum"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const approvals = pgTable("approvals", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  taskId: varchar("task_id").notNull(),
  phase: text("phase").notNull(),
  approverId: text("approver_id").notNull().default("user"),
  decision: text("decision").notNull(),
  reason: text("reason"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const commandRuns = pgTable("command_runs", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  taskId: varchar("task_id").notNull(),
  idempotencyKey: varchar("idempotency_key").notNull().unique(),
  signedTokenHash: text("signed_token_hash"),
  status: text("status").notNull().default("QUEUED"),
  startedAt: timestamp("started_at"),
  endedAt: timestamp("ended_at"),
  errorCode: text("error_code"),
  errorMessage: text("error_message"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const auditLogs = pgTable("audit_logs", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  taskId: varchar("task_id"),
  runId: varchar("run_id"),
  actor: text("actor").notNull().default("system"),
  action: text("action").notNull(),
  details: text("details").notNull().default(""),
  severity: text("severity").notNull().default("info"),
  payload: jsonb("payload"),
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

export const incidents = pgTable("incidents", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  taskId: varchar("task_id"),
  runId: varchar("run_id"),
  type: text("type").notNull(),
  summary: text("summary").notNull(),
  details: jsonb("details").default(sql`'{}'::jsonb`),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const nonceStore = pgTable("nonce_store", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  nonce: varchar("nonce").notNull().unique(),
  taskId: varchar("task_id"),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertTaskSchema = createInsertSchema(tasks).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  policyChecksPassed: true,
  result: true,
  rollbackPlan: true,
  checksum: true,
});

export const insertExecutionPlanSchema = createInsertSchema(executionPlans).omit({
  id: true,
  createdAt: true,
  planChecksum: true,
});

export const insertApprovalSchema = createInsertSchema(approvals).omit({
  id: true,
  createdAt: true,
});

export const insertCommandRunSchema = createInsertSchema(commandRuns).omit({
  id: true,
  createdAt: true,
  startedAt: true,
  endedAt: true,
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

export const insertIncidentSchema = createInsertSchema(incidents).omit({
  id: true,
  createdAt: true,
});

export type InsertTask = z.infer<typeof insertTaskSchema>;
export type Task = typeof tasks.$inferSelect;
export type InsertExecutionPlan = z.infer<typeof insertExecutionPlanSchema>;
export type ExecutionPlan = typeof executionPlans.$inferSelect;
export type InsertApproval = z.infer<typeof insertApprovalSchema>;
export type Approval = typeof approvals.$inferSelect;
export type InsertCommandRun = z.infer<typeof insertCommandRunSchema>;
export type CommandRun = typeof commandRuns.$inferSelect;
export type InsertAuditLog = z.infer<typeof insertAuditLogSchema>;
export type AuditLog = typeof auditLogs.$inferSelect;
export type InsertPolicy = z.infer<typeof insertPolicySchema>;
export type Policy = typeof policies.$inferSelect;
export type InsertIncident = z.infer<typeof insertIncidentSchema>;
export type Incident = typeof incidents.$inferSelect;

export const voiceSessions = pgTable("voice_sessions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  locale: text("locale").notNull().default("ar-SA"),
  status: text("status").notNull().default("idle"),
  sttProvider: text("stt_provider").default("whisper"),
  ttsProvider: text("tts_provider").default("neural"),
  transcript: text("transcript"),
  parsedCommand: text("parsed_command"),
  confidence: integer("confidence").default(0),
  riskLevel: text("risk_level"),
  confirmed: boolean("confirmed").default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  endedAt: timestamp("ended_at"),
});

export const authorityProfiles = pgTable("authority_profiles", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  ownerId: text("owner_id").notNull().default("supreme_owner"),
  role: text("role").notNull().default("SUPREME_OWNER"),
  status: text("status").notNull().default("ACTIVE"),
  publicKey: text("public_key"),
  immutable: boolean("immutable").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const upgradeRequests = pgTable("upgrade_requests", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  requestedBy: text("requested_by").notNull().default("owner"),
  title: text("title").notNull(),
  spec: text("spec").notNull().default(""),
  impact: text("impact").default(""),
  affectedModules: jsonb("affected_modules").default(sql`'[]'::jsonb`),
  riskLevel: text("risk_level").notNull().default("LOW"),
  status: text("status").notNull().default("DRAFT"),
  plan: jsonb("plan").default(sql`'{}'::jsonb`),
  testResults: jsonb("test_results").default(sql`'{}'::jsonb`),
  rollbackPlan: text("rollback_plan"),
  approvedBy: text("approved_by"),
  approvedAt: timestamp("approved_at"),
  appliedAt: timestamp("applied_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const memoryEntries = pgTable("memory_entries", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: text("user_id"),
  type: text("type").notNull().default("episodic"),
  source: text("source").notNull().default("system"),
  content: text("content").notNull(),
  tags: text("tags").array().default(sql`'{}'::text[]`),
  taskId: varchar("task_id"),
  locale: text("locale").default("en-US"),
  pinned: boolean("pinned").default(false),
  archived: boolean("archived").default(false),
  confidence: integer("confidence").default(100),
  checksum: text("checksum"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const conversationSummaries = pgTable("conversation_summaries", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  conversationId: integer("conversation_id").notNull(),
  userId: text("user_id"),
  summary: text("summary").notNull(),
  messageRange: text("message_range").notNull(),
  messageCount: integer("message_count").notNull().default(0),
  keyTopics: text("key_topics").array().default(sql`'{}'::text[]`),
  toolsUsed: text("tools_used").array().default(sql`'{}'::text[]`),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const actionLogs = pgTable("action_logs", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: text("user_id"),
  conversationId: integer("conversation_id"),
  actionType: text("action_type").notNull(),
  description: text("description").notNull(),
  toolName: text("tool_name"),
  input: jsonb("input").default(sql`'{}'::jsonb`),
  output: jsonb("output").default(sql`'{}'::jsonb`),
  status: text("status").notNull().default("completed"),
  filesAffected: text("files_affected").array().default(sql`'{}'::text[]`),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const projectReports = pgTable("project_reports", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: text("user_id").notNull(),
  userEmail: text("user_email"),
  projectName: text("project_name").notNull(),
  projectPath: text("project_path"),
  category: text("category").notNull().default("general"),
  evaluation: text("evaluation").notNull(),
  score: integer("score").notNull().default(0),
  strengths: text("strengths").array().default(sql`'{}'::text[]`),
  challenges: text("challenges").array().default(sql`'{}'::text[]`),
  recommendation: text("recommendation"),
  isPromising: boolean("is_promising").notNull().default(false),
  sponsorshipStatus: text("sponsorship_status").notNull().default("pending"),
  adminNotes: text("admin_notes"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const scheduledTasks = pgTable("scheduled_tasks", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: text("user_id").notNull(),
  title: text("title").notNull(),
  description: text("description").notNull().default(""),
  prompt: text("prompt").notNull(),
  cronExpression: text("cron_expression").notNull(),
  model: text("model").notNull().default("auto"),
  enabled: boolean("enabled").notNull().default(true),
  lastRunAt: timestamp("last_run_at"),
  nextRunAt: timestamp("next_run_at"),
  runCount: integer("run_count").notNull().default(0),
  lastResult: text("last_result"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const conversationShares = pgTable("conversation_shares", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  conversationId: integer("conversation_id").notNull(),
  ownerId: text("owner_id").notNull(),
  sharedWithId: text("shared_with_id").notNull(),
  permission: text("permission").notNull().default("view"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const customTools = pgTable("custom_tools", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: text("user_id").notNull(),
  name: text("name").notNull(),
  description: text("description").notNull(),
  category: text("category").notNull().default("custom"),
  inputSchema: jsonb("input_schema").notNull().default(sql`'{}'::jsonb`),
  handlerType: text("handler_type").notNull().default("http"),
  handlerConfig: jsonb("handler_config").notNull().default(sql`'{}'::jsonb`),
  enabled: boolean("enabled").notNull().default(true),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertConversationSummarySchema = createInsertSchema(conversationSummaries).omit({
  id: true,
  createdAt: true,
});

export const insertActionLogSchema = createInsertSchema(actionLogs).omit({
  id: true,
  createdAt: true,
});

export const insertProjectReportSchema = createInsertSchema(projectReports).omit({
  id: true,
  createdAt: true,
});

export const insertScheduledTaskSchema = createInsertSchema(scheduledTasks).omit({
  id: true,
  createdAt: true,
});

export const insertConversationShareSchema = createInsertSchema(conversationShares).omit({
  id: true,
  createdAt: true,
});

export const insertCustomToolSchema = createInsertSchema(customTools).omit({
  id: true,
  createdAt: true,
});

export type ConversationSummary = typeof conversationSummaries.$inferSelect;
export type InsertConversationSummary = z.infer<typeof insertConversationSummarySchema>;
export type ActionLog = typeof actionLogs.$inferSelect;
export type InsertActionLog = z.infer<typeof insertActionLogSchema>;
export type ProjectReport = typeof projectReports.$inferSelect;
export type InsertProjectReport = z.infer<typeof insertProjectReportSchema>;
export type ScheduledTask = typeof scheduledTasks.$inferSelect;
export type InsertScheduledTask = z.infer<typeof insertScheduledTaskSchema>;
export type ConversationShare = typeof conversationShares.$inferSelect;
export type InsertConversationShare = z.infer<typeof insertConversationShareSchema>;
export type CustomTool = typeof customTools.$inferSelect;
export type InsertCustomTool = z.infer<typeof insertCustomToolSchema>;

export const insertVoiceSessionSchema = createInsertSchema(voiceSessions).omit({
  id: true,
  createdAt: true,
  endedAt: true,
});

export const insertAuthorityProfileSchema = createInsertSchema(authorityProfiles).omit({
  id: true,
  createdAt: true,
});

export const insertUpgradeRequestSchema = createInsertSchema(upgradeRequests).omit({
  id: true,
  createdAt: true,
  approvedAt: true,
  appliedAt: true,
});

export const insertMemoryEntrySchema = createInsertSchema(memoryEntries).omit({
  id: true,
  createdAt: true,
  checksum: true,
});

export type InsertVoiceSession = z.infer<typeof insertVoiceSessionSchema>;
export type VoiceSession = typeof voiceSessions.$inferSelect;
export type InsertAuthorityProfile = z.infer<typeof insertAuthorityProfileSchema>;
export type AuthorityProfile = typeof authorityProfiles.$inferSelect;
export type InsertUpgradeRequest = z.infer<typeof insertUpgradeRequestSchema>;
export type UpgradeRequest = typeof upgradeRequests.$inferSelect;
export type InsertMemoryEntry = z.infer<typeof insertMemoryEntrySchema>;
export type MemoryEntry = typeof memoryEntries.$inferSelect;

export type TaskStep = {
  id: string;
  description: string;
  status: "pending" | "running" | "completed" | "failed" | "skipped";
  output?: string;
};

export type TaskStatus = "pending" | "planning" | "planned" | "confirming" | "executing" | "completed" | "failed" | "stopped" | "rejected" | "halted";

export const evolutionRecords = pgTable("evolution_records", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: text("user_id"),
  generation: integer("generation").notNull().default(1),
  type: text("type").notNull().default("performance_analysis"),
  trigger: text("trigger").notNull().default("auto"),
  analysis: text("analysis").notNull(),
  improvement: text("improvement").notNull(),
  domain: text("domain").notNull().default("general"),
  beforeMetrics: jsonb("before_metrics").default(sql`'{}'::jsonb`),
  afterMetrics: jsonb("after_metrics").default(sql`'{}'::jsonb`),
  capabilityGain: text("capability_gain"),
  status: text("status").notNull().default("applied"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const knowledgeNodes = pgTable("knowledge_nodes", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: text("user_id"),
  topic: text("topic").notNull(),
  content: text("content").notNull(),
  source: text("source").notNull().default("conversation"),
  category: text("category").notNull().default("general"),
  confidence: integer("confidence").notNull().default(80),
  connections: text("connections").array().default(sql`'{}'::text[]`),
  accessCount: integer("access_count").notNull().default(0),
  lastAccessed: timestamp("last_accessed"),
  tags: text("tags").array().default(sql`'{}'::text[]`),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const healingRecords = pgTable("healing_records", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: text("user_id"),
  errorType: text("error_type").notNull(),
  errorMessage: text("error_message").notNull(),
  diagnosis: text("diagnosis").notNull(),
  strategy: text("strategy").notNull().default("retry"),
  fixApplied: text("fix_applied").notNull(),
  outcome: text("outcome").notNull().default("healed"),
  healingTimeMs: integer("healing_time_ms").notNull().default(0),
  preventionRule: text("prevention_rule"),
  context: text("context"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertEvolutionRecordSchema = createInsertSchema(evolutionRecords).omit({
  id: true,
  createdAt: true,
});

export const insertKnowledgeNodeSchema = createInsertSchema(knowledgeNodes).omit({
  id: true,
  createdAt: true,
  lastAccessed: true,
});

export const insertHealingRecordSchema = createInsertSchema(healingRecords).omit({
  id: true,
  createdAt: true,
});

export type EvolutionRecord = typeof evolutionRecords.$inferSelect;
export type InsertEvolutionRecord = z.infer<typeof insertEvolutionRecordSchema>;
export type KnowledgeNode = typeof knowledgeNodes.$inferSelect;
export type InsertKnowledgeNode = z.infer<typeof insertKnowledgeNodeSchema>;
export type HealingRecord = typeof healingRecords.$inferSelect;
export type InsertHealingRecord = z.infer<typeof insertHealingRecordSchema>;

export type EvolutionType = "performance_analysis" | "capability_expansion" | "strategy_update" | "prompt_improvement" | "tool_optimization";
export type EvolutionStatus = "proposed" | "applied" | "measured" | "reverted";
export type HealingOutcome = "healed" | "partial" | "failed";
export type HealingStrategy = "retry" | "fallback_model" | "simplify" | "decompose" | "skip" | "patch";
export type KnowledgeSource = "conversation" | "wikipedia" | "web_search" | "synthesis" | "user_teaching";

export type RiskLevel = "LOW" | "MEDIUM" | "HIGH";
export type ApprovalPhase = "PLAN" | "EXECUTE";
export type ApprovalDecision = "APPROVE" | "REJECT";
export type RunStatus = "QUEUED" | "RUNNING" | "SUCCESS" | "FAILED" | "HALTED" | "CANCELLED";
export type IncidentType = "DRIFT" | "POLICY_BLOCK" | "TAMPER" | "PERMISSION" | "RUNTIME";
export type VoiceSessionStatus = "idle" | "listening" | "processing" | "parsed" | "confirming" | "confirmed" | "cancelled" | "failed";
export type UpgradeStatus = "DRAFT" | "PLANNED" | "APPROVED" | "APPLIED" | "REJECTED" | "ROLLED_BACK";
export type MemoryType = "episodic" | "semantic" | "procedural" | "decision";

// ─────────────────────────────────────────────────────────────
// INFINITY SYSTEM TABLES — Pipeline, Worker, Quality, Risk
// ─────────────────────────────────────────────────────────────

export const infinityJobs = pgTable("infinity_jobs", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  projectId: varchar("project_id").notNull(),
  instruction: text("instruction").notNull(),
  status: text("status").notNull().default("QUEUED"),
  priority: text("priority").notNull().default("MEDIUM"),
  attempts: integer("attempts").notNull().default(0),
  maxAttempts: integer("max_attempts").notNull().default(3),
  lockedBy: text("locked_by"),
  result: jsonb("result"),
  error: text("error"),
  startedAt: timestamp("started_at"),
  completedAt: timestamp("completed_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const executionSteps = pgTable("execution_steps", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  jobId: varchar("job_id").notNull(),
  stepNumber: integer("step_number").notNull(),
  name: text("name").notNull(),
  agentKey: text("agent_key").notNull(),
  status: text("status").notNull().default("PENDING"),
  input: text("input"),
  output: text("output"),
  error: text("error"),
  retries: integer("retries").notNull().default(0),
  maxRetries: integer("max_retries").notNull().default(3),
  dependsOn: text("depends_on").array().default(sql`'{}'::text[]`),
  successCriteria: text("success_criteria"),
  duration: integer("duration"),
  startedAt: timestamp("started_at"),
  completedAt: timestamp("completed_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const executionReplays = pgTable("execution_replays", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  jobId: varchar("job_id").notNull(),
  projectId: varchar("project_id").notNull(),
  totalSteps: integer("total_steps").notNull().default(0),
  completedSteps: integer("completed_steps").notNull().default(0),
  status: text("status").notNull().default("RUNNING"),
  totalDuration: integer("total_duration"),
  replayLog: text("replay_log"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  completedAt: timestamp("completed_at"),
});

export const agentConfigs = pgTable("agent_configs", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: text("user_id").notNull(),
  agentKey: text("agent_key").notNull(),
  modelKey: text("model_key").notNull(),
  maxTokens: integer("max_tokens").default(32768),
  temperature: real("temperature").default(0.7),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const infinityAgents = pgTable("infinity_agents", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  type: text("type").notNull(),
  status: text("status").notNull().default("ACTIVE"),
  modelId: text("model_id"),
  tasksCompleted: integer("tasks_completed").notNull().default(0),
  tasksFailed: integer("tasks_failed").notNull().default(0),
  successRate: real("success_rate").notNull().default(0),
  avgDuration: integer("avg_duration").notNull().default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const agentLogs = pgTable("agent_logs", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  agentId: varchar("agent_id").notNull(),
  jobId: varchar("job_id"),
  action: text("action").notNull(),
  input: text("input"),
  output: text("output"),
  duration: integer("duration"),
  success: boolean("success").notNull().default(true),
  error: text("error"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const qualityGates = pgTable("quality_gates", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  projectId: varchar("project_id").notNull(),
  jobId: varchar("job_id"),
  gateName: text("gate_name").notNull(),
  gateType: text("gate_type").notNull(),
  status: text("status").notNull().default("PENDING"),
  score: integer("score"),
  maxScore: integer("max_score").default(100),
  details: jsonb("details"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const riskReports = pgTable("risk_reports", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  projectId: varchar("project_id").notNull(),
  jobId: varchar("job_id"),
  totalRisks: integer("total_risks").notNull().default(0),
  highRisks: integer("high_risks").notNull().default(0),
  mediumRisks: integer("medium_risks").notNull().default(0),
  lowRisks: integer("low_risks").notNull().default(0),
  overallScore: integer("overall_score").notNull().default(0),
  recommendations: jsonb("recommendations"),
  vulnerabilities: jsonb("vulnerabilities"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const ethicalViolations = pgTable("ethical_violations", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: text("user_id"),
  violationType: text("violation_type").notNull(),
  severity: text("severity").notNull().default("LOW"),
  input: text("input"),
  details: text("details"),
  action: text("action").notNull().default("BLOCKED"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const systemSettings = pgTable("system_settings", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  key: text("key").notNull().unique(),
  value: text("value").notNull(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const insertInfinityJobSchema = createInsertSchema(infinityJobs).omit({ id: true, createdAt: true, updatedAt: true });
export const insertExecutionStepSchema = createInsertSchema(executionSteps).omit({ id: true, createdAt: true });
export const insertExecutionReplaySchema = createInsertSchema(executionReplays).omit({ id: true, createdAt: true });
export const insertAgentConfigSchema = createInsertSchema(agentConfigs).omit({ id: true, createdAt: true, updatedAt: true });
export const insertInfinityAgentSchema = createInsertSchema(infinityAgents).omit({ id: true, createdAt: true, updatedAt: true });
export const insertAgentLogSchema = createInsertSchema(agentLogs).omit({ id: true, createdAt: true });
export const insertQualityGateSchema = createInsertSchema(qualityGates).omit({ id: true, createdAt: true });
export const insertRiskReportSchema = createInsertSchema(riskReports).omit({ id: true, createdAt: true });
export const insertEthicalViolationSchema = createInsertSchema(ethicalViolations).omit({ id: true, createdAt: true });
export const insertSystemSettingSchema = createInsertSchema(systemSettings).omit({ id: true, updatedAt: true });

export type InfinityJob = typeof infinityJobs.$inferSelect;
export type InsertInfinityJob = z.infer<typeof insertInfinityJobSchema>;
export type ExecutionStep = typeof executionSteps.$inferSelect;
export type InsertExecutionStep = z.infer<typeof insertExecutionStepSchema>;
export type ExecutionReplay = typeof executionReplays.$inferSelect;
export type InsertExecutionReplay = z.infer<typeof insertExecutionReplaySchema>;
export type AgentConfig = typeof agentConfigs.$inferSelect;
export type InsertAgentConfig = z.infer<typeof insertAgentConfigSchema>;
export type InfinityAgent = typeof infinityAgents.$inferSelect;
export type InsertInfinityAgent = z.infer<typeof insertInfinityAgentSchema>;
export type AgentLog = typeof agentLogs.$inferSelect;
export type InsertAgentLog = z.infer<typeof insertAgentLogSchema>;
export type QualityGate = typeof qualityGates.$inferSelect;
export type InsertQualityGate = z.infer<typeof insertQualityGateSchema>;
export type RiskReport = typeof riskReports.$inferSelect;
export type InsertRiskReport = z.infer<typeof insertRiskReportSchema>;
export type EthicalViolation = typeof ethicalViolations.$inferSelect;
export type InsertEthicalViolation = z.infer<typeof insertEthicalViolationSchema>;
export type SystemSetting = typeof systemSettings.$inferSelect;
export type InsertSystemSetting = z.infer<typeof insertSystemSettingSchema>;

// ─────────────────────────────────────────────────────────────
// RAG (Retrieval-Augmented Generation) TABLES
// ─────────────────────────────────────────────────────────────

export const ragDocuments = pgTable("rag_documents", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: text("user_id"),
  title: text("title").notNull(),
  content: text("content").notNull(),
  source: text("source").notNull().default("upload"),
  fileType: text("file_type").notNull().default("text"),
  chunkCount: integer("chunk_count").notNull().default(0),
  totalTokens: integer("total_tokens").notNull().default(0),
  tags: text("tags").array().default(sql`'{}'::text[]`),
  metadata: jsonb("metadata").default(sql`'{}'::jsonb`),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const ragChunks = pgTable("rag_chunks", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  documentId: varchar("document_id").notNull(),
  chunkIndex: integer("chunk_index").notNull(),
  content: text("content").notNull(),
  keywords: text("keywords").array().default(sql`'{}'::text[]`),
  metadata: jsonb("metadata").default(sql`'{}'::jsonb`),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertRagDocumentSchema = createInsertSchema(ragDocuments).omit({ id: true, createdAt: true, chunkCount: true, totalTokens: true });
export const insertRagChunkSchema = createInsertSchema(ragChunks).omit({ id: true, createdAt: true });

export type RagDocument = typeof ragDocuments.$inferSelect;
export type InsertRagDocument = z.infer<typeof insertRagDocumentSchema>;
export type RagChunk = typeof ragChunks.$inferSelect;
export type InsertRagChunk = z.infer<typeof insertRagChunkSchema>;

export type InfinityJobStatus = "QUEUED" | "PROCESSING" | "COMPLETED" | "FAILED";
export type InfinityStepStatus = "PENDING" | "RUNNING" | "COMPLETED" | "FAILED" | "SKIPPED";
export type InfinityAgentType = "planner" | "coder" | "reviewer" | "security" | "meta";
export type GateType = "CODE_QUALITY" | "SECURITY_SCAN" | "TEST_COVERAGE" | "PERFORMANCE";
export type GateStatus = "PENDING" | "PASS" | "FAIL" | "WARN" | "SKIP";

export * from "./models/chat";
export * from "./models/auth";

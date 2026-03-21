import { eq, desc, and, lt } from "drizzle-orm";
import { db } from "./db";
import {
  tasks, auditLogs, policies, executionPlans, approvals,
  commandRuns, incidents, nonceStore, voiceSessions,
  authorityProfiles, upgradeRequests, memoryEntries,
  scheduledTasks, conversationShares, customTools,
} from "@shared/schema";
import type {
  Task, InsertTask, AuditLog, InsertAuditLog, Policy, InsertPolicy,
  ExecutionPlan, InsertExecutionPlan, Approval, InsertApproval,
  CommandRun, InsertCommandRun, Incident, InsertIncident,
  VoiceSession, InsertVoiceSession, AuthorityProfile, InsertAuthorityProfile,
  UpgradeRequest, InsertUpgradeRequest, MemoryEntry, InsertMemoryEntry,
  ScheduledTask, InsertScheduledTask, ConversationShare, InsertConversationShare,
  CustomTool, InsertCustomTool,
} from "@shared/schema";
import { createHash } from "crypto";

export interface IStorage {
  getTasks(): Promise<Task[]>;
  getTask(id: string): Promise<Task | undefined>;
  createTask(task: InsertTask): Promise<Task>;
  updateTask(id: string, data: Partial<Task>): Promise<Task | undefined>;

  getExecutionPlan(id: string): Promise<ExecutionPlan | undefined>;
  getExecutionPlanByTaskId(taskId: string): Promise<ExecutionPlan | undefined>;
  createExecutionPlan(plan: InsertExecutionPlan): Promise<ExecutionPlan>;
  updateExecutionPlan(id: string, data: Partial<ExecutionPlan>): Promise<ExecutionPlan | undefined>;

  getApprovals(taskId: string): Promise<Approval[]>;
  getApprovalByPhase(taskId: string, phase: string): Promise<Approval | undefined>;
  createApproval(approval: InsertApproval): Promise<Approval>;

  getCommandRuns(taskId?: string): Promise<CommandRun[]>;
  getCommandRun(id: string): Promise<CommandRun | undefined>;
  getCommandRunByIdempotencyKey(key: string): Promise<CommandRun | undefined>;
  createCommandRun(run: InsertCommandRun): Promise<CommandRun>;
  updateCommandRun(id: string, data: Partial<CommandRun>): Promise<CommandRun | undefined>;
  getActiveRuns(): Promise<CommandRun[]>;

  getAuditLogs(taskId?: string): Promise<AuditLog[]>;
  createAuditLog(log: InsertAuditLog): Promise<AuditLog>;
  getLastAuditLog(): Promise<AuditLog | undefined>;

  getPolicies(): Promise<Policy[]>;
  getPolicy(id: string): Promise<Policy | undefined>;
  createPolicy(policy: InsertPolicy): Promise<Policy>;
  updatePolicy(id: string, data: Partial<Policy>): Promise<Policy | undefined>;

  getIncidents(taskId?: string): Promise<Incident[]>;
  getIncident(id: string): Promise<Incident | undefined>;
  createIncident(incident: InsertIncident): Promise<Incident>;

  checkNonce(nonce: string): Promise<boolean>;
  storeNonce(nonce: string, taskId: string, ttlSeconds: number): Promise<void>;
  cleanExpiredNonces(): Promise<void>;

  getVoiceSessions(): Promise<VoiceSession[]>;
  getVoiceSession(id: string): Promise<VoiceSession | undefined>;
  createVoiceSession(session: InsertVoiceSession): Promise<VoiceSession>;
  updateVoiceSession(id: string, data: Partial<VoiceSession>): Promise<VoiceSession | undefined>;

  getAuthorityProfiles(): Promise<AuthorityProfile[]>;
  getAuthorityProfile(id: string): Promise<AuthorityProfile | undefined>;
  createAuthorityProfile(profile: InsertAuthorityProfile): Promise<AuthorityProfile>;

  getUpgradeRequests(): Promise<UpgradeRequest[]>;
  getUpgradeRequest(id: string): Promise<UpgradeRequest | undefined>;
  createUpgradeRequest(request: InsertUpgradeRequest): Promise<UpgradeRequest>;
  updateUpgradeRequest(id: string, data: Partial<UpgradeRequest>): Promise<UpgradeRequest | undefined>;

  getMemoryEntries(filter?: { pinned?: boolean; archived?: boolean; type?: string; userId?: string }): Promise<MemoryEntry[]>;
  getMemoryEntry(id: string): Promise<MemoryEntry | undefined>;
  createMemoryEntry(entry: InsertMemoryEntry): Promise<MemoryEntry>;
  updateMemoryEntry(id: string, data: Partial<MemoryEntry>): Promise<MemoryEntry | undefined>;
  searchMemory(query: string, userId?: string): Promise<MemoryEntry[]>;

  getScheduledTasks(userId?: string): Promise<ScheduledTask[]>;
  createScheduledTask(task: InsertScheduledTask): Promise<ScheduledTask>;
  updateScheduledTask(id: string, data: Partial<ScheduledTask>): Promise<ScheduledTask | undefined>;
  deleteScheduledTask(id: string): Promise<void>;

  getConversationShares(conversationId: number): Promise<ConversationShare[]>;
  createConversationShare(share: InsertConversationShare): Promise<ConversationShare>;
  deleteConversationShare(id: string): Promise<void>;

  getCustomTools(userId?: string): Promise<CustomTool[]>;
  createCustomTool(tool: InsertCustomTool): Promise<CustomTool>;
  updateCustomTool(id: string, data: Partial<CustomTool>): Promise<CustomTool | undefined>;
  deleteCustomTool(id: string): Promise<void>;
}

function computeChecksum(action: string, details: string, prevChecksum: string | null): string {
  const data = `${action}|${details}|${prevChecksum || "genesis"}|${Date.now()}`;
  return createHash("sha256").update(data).digest("hex");
}

export class DatabaseStorage implements IStorage {
  async getTasks(): Promise<Task[]> {
    return db.select().from(tasks).orderBy(desc(tasks.createdAt));
  }

  async getTask(id: string): Promise<Task | undefined> {
    const [task] = await db.select().from(tasks).where(eq(tasks.id, id));
    return task;
  }

  async createTask(task: InsertTask): Promise<Task> {
    const [created] = await db.insert(tasks).values(task).returning();
    return created;
  }

  async updateTask(id: string, data: Partial<Task>): Promise<Task | undefined> {
    const [updated] = await db
      .update(tasks)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(tasks.id, id))
      .returning();
    return updated;
  }

  async getExecutionPlan(id: string): Promise<ExecutionPlan | undefined> {
    const [plan] = await db.select().from(executionPlans).where(eq(executionPlans.id, id));
    return plan;
  }

  async getExecutionPlanByTaskId(taskId: string): Promise<ExecutionPlan | undefined> {
    const [plan] = await db
      .select()
      .from(executionPlans)
      .where(eq(executionPlans.taskId, taskId))
      .orderBy(desc(executionPlans.createdAt))
      .limit(1);
    return plan;
  }

  async createExecutionPlan(plan: InsertExecutionPlan): Promise<ExecutionPlan> {
    const [created] = await db.insert(executionPlans).values(plan).returning();
    return created;
  }

  async updateExecutionPlan(id: string, data: Partial<ExecutionPlan>): Promise<ExecutionPlan | undefined> {
    const [updated] = await db
      .update(executionPlans)
      .set(data)
      .where(eq(executionPlans.id, id))
      .returning();
    return updated;
  }

  async getApprovals(taskId: string): Promise<Approval[]> {
    return db
      .select()
      .from(approvals)
      .where(eq(approvals.taskId, taskId))
      .orderBy(desc(approvals.createdAt));
  }

  async getApprovalByPhase(taskId: string, phase: string): Promise<Approval | undefined> {
    const [approval] = await db
      .select()
      .from(approvals)
      .where(and(eq(approvals.taskId, taskId), eq(approvals.phase, phase)))
      .orderBy(desc(approvals.createdAt))
      .limit(1);
    return approval;
  }

  async createApproval(approval: InsertApproval): Promise<Approval> {
    const [created] = await db.insert(approvals).values(approval).returning();
    return created;
  }

  async getCommandRuns(taskId?: string): Promise<CommandRun[]> {
    if (taskId) {
      return db.select().from(commandRuns).where(eq(commandRuns.taskId, taskId)).orderBy(desc(commandRuns.createdAt));
    }
    return db.select().from(commandRuns).orderBy(desc(commandRuns.createdAt));
  }

  async getCommandRun(id: string): Promise<CommandRun | undefined> {
    const [run] = await db.select().from(commandRuns).where(eq(commandRuns.id, id));
    return run;
  }

  async getCommandRunByIdempotencyKey(key: string): Promise<CommandRun | undefined> {
    const [run] = await db.select().from(commandRuns).where(eq(commandRuns.idempotencyKey, key));
    return run;
  }

  async createCommandRun(run: InsertCommandRun): Promise<CommandRun> {
    const [created] = await db.insert(commandRuns).values(run).returning();
    return created;
  }

  async updateCommandRun(id: string, data: Partial<CommandRun>): Promise<CommandRun | undefined> {
    const [updated] = await db
      .update(commandRuns)
      .set(data)
      .where(eq(commandRuns.id, id))
      .returning();
    return updated;
  }

  async getActiveRuns(): Promise<CommandRun[]> {
    return db
      .select()
      .from(commandRuns)
      .where(eq(commandRuns.status, "RUNNING"));
  }

  async getAuditLogs(taskId?: string): Promise<AuditLog[]> {
    if (taskId) {
      return db.select().from(auditLogs).where(eq(auditLogs.taskId, taskId)).orderBy(desc(auditLogs.createdAt));
    }
    return db.select().from(auditLogs).orderBy(desc(auditLogs.createdAt));
  }

  async createAuditLog(log: InsertAuditLog): Promise<AuditLog> {
    const last = await this.getLastAuditLog();
    const prevChecksum = last?.checksum || null;
    const checksum = computeChecksum(log.action, log.details || "", prevChecksum);

    const [created] = await db
      .insert(auditLogs)
      .values({
        ...log,
        checksum,
        prevChecksum,
      })
      .returning();
    return created;
  }

  async getLastAuditLog(): Promise<AuditLog | undefined> {
    const [last] = await db.select().from(auditLogs).orderBy(desc(auditLogs.createdAt)).limit(1);
    return last;
  }

  async getPolicies(): Promise<Policy[]> {
    return db.select().from(policies).orderBy(desc(policies.createdAt));
  }

  async getPolicy(id: string): Promise<Policy | undefined> {
    const [policy] = await db.select().from(policies).where(eq(policies.id, id));
    return policy;
  }

  async createPolicy(policy: InsertPolicy): Promise<Policy> {
    const [created] = await db.insert(policies).values(policy).returning();
    return created;
  }

  async updatePolicy(id: string, data: Partial<Policy>): Promise<Policy | undefined> {
    const [updated] = await db
      .update(policies)
      .set(data)
      .where(eq(policies.id, id))
      .returning();
    return updated;
  }

  async getIncidents(taskId?: string): Promise<Incident[]> {
    if (taskId) {
      return db.select().from(incidents).where(eq(incidents.taskId, taskId)).orderBy(desc(incidents.createdAt));
    }
    return db.select().from(incidents).orderBy(desc(incidents.createdAt));
  }

  async getIncident(id: string): Promise<Incident | undefined> {
    const [incident] = await db.select().from(incidents).where(eq(incidents.id, id));
    return incident;
  }

  async createIncident(incident: InsertIncident): Promise<Incident> {
    const [created] = await db.insert(incidents).values(incident).returning();
    return created;
  }

  async checkNonce(nonce: string): Promise<boolean> {
    const [existing] = await db
      .select()
      .from(nonceStore)
      .where(eq(nonceStore.nonce, nonce));
    return !!existing;
  }

  async storeNonce(nonce: string, taskId: string, ttlSeconds: number): Promise<void> {
    const expiresAt = new Date(Date.now() + ttlSeconds * 1000);
    await db.insert(nonceStore).values({ nonce, taskId, expiresAt });
  }

  async cleanExpiredNonces(): Promise<void> {
    await db.delete(nonceStore).where(lt(nonceStore.expiresAt, new Date()));
  }

  async getVoiceSessions(): Promise<VoiceSession[]> {
    return db.select().from(voiceSessions).orderBy(desc(voiceSessions.createdAt));
  }

  async getVoiceSession(id: string): Promise<VoiceSession | undefined> {
    const [session] = await db.select().from(voiceSessions).where(eq(voiceSessions.id, id));
    return session;
  }

  async createVoiceSession(session: InsertVoiceSession): Promise<VoiceSession> {
    const [created] = await db.insert(voiceSessions).values(session).returning();
    return created;
  }

  async updateVoiceSession(id: string, data: Partial<VoiceSession>): Promise<VoiceSession | undefined> {
    const [updated] = await db.update(voiceSessions).set(data).where(eq(voiceSessions.id, id)).returning();
    return updated;
  }

  async getAuthorityProfiles(): Promise<AuthorityProfile[]> {
    return db.select().from(authorityProfiles).orderBy(desc(authorityProfiles.createdAt));
  }

  async getAuthorityProfile(id: string): Promise<AuthorityProfile | undefined> {
    const [profile] = await db.select().from(authorityProfiles).where(eq(authorityProfiles.id, id));
    return profile;
  }

  async createAuthorityProfile(profile: InsertAuthorityProfile): Promise<AuthorityProfile> {
    const [created] = await db.insert(authorityProfiles).values(profile).returning();
    return created;
  }

  async getUpgradeRequests(): Promise<UpgradeRequest[]> {
    return db.select().from(upgradeRequests).orderBy(desc(upgradeRequests.createdAt));
  }

  async getUpgradeRequest(id: string): Promise<UpgradeRequest | undefined> {
    const [request] = await db.select().from(upgradeRequests).where(eq(upgradeRequests.id, id));
    return request;
  }

  async createUpgradeRequest(request: InsertUpgradeRequest): Promise<UpgradeRequest> {
    const [created] = await db.insert(upgradeRequests).values(request).returning();
    return created;
  }

  async updateUpgradeRequest(id: string, data: Partial<UpgradeRequest>): Promise<UpgradeRequest | undefined> {
    const [updated] = await db.update(upgradeRequests).set(data).where(eq(upgradeRequests.id, id)).returning();
    return updated;
  }

  async getMemoryEntries(filter?: { pinned?: boolean; archived?: boolean; type?: string; userId?: string }): Promise<MemoryEntry[]> {
    const conditions = [];
    if (filter?.userId) conditions.push(eq(memoryEntries.userId, filter.userId));
    if (filter?.pinned !== undefined) conditions.push(eq(memoryEntries.pinned, filter.pinned));
    if (filter?.archived !== undefined) conditions.push(eq(memoryEntries.archived, filter.archived));
    if (filter?.type) conditions.push(eq(memoryEntries.type, filter.type));
    if (conditions.length > 0) {
      return db.select().from(memoryEntries).where(and(...conditions)).orderBy(desc(memoryEntries.createdAt));
    }
    return db.select().from(memoryEntries).orderBy(desc(memoryEntries.createdAt));
  }

  async getMemoryEntry(id: string): Promise<MemoryEntry | undefined> {
    const [entry] = await db.select().from(memoryEntries).where(eq(memoryEntries.id, id));
    return entry;
  }

  async createMemoryEntry(entry: InsertMemoryEntry): Promise<MemoryEntry> {
    const checksum = createHash("sha256").update(entry.content).digest("hex");
    const [created] = await db.insert(memoryEntries).values({ ...entry, checksum }).returning();
    return created;
  }

  async updateMemoryEntry(id: string, data: Partial<MemoryEntry>): Promise<MemoryEntry | undefined> {
    const [updated] = await db.update(memoryEntries).set(data).where(eq(memoryEntries.id, id)).returning();
    return updated;
  }

  async searchMemory(query: string, userId?: string): Promise<MemoryEntry[]> {
    const conditions = [eq(memoryEntries.archived, false)];
    if (userId) conditions.push(eq(memoryEntries.userId, userId));
    const results = await db
      .select()
      .from(memoryEntries)
      .where(and(...conditions))
      .orderBy(desc(memoryEntries.createdAt));
    const lowerQuery = query.toLowerCase();
    return results.filter(
      (m) =>
        m.content.toLowerCase().includes(lowerQuery) ||
        (m.tags && m.tags.some((t) => t.toLowerCase().includes(lowerQuery)))
    );
  }

  async getScheduledTasks(userId?: string): Promise<ScheduledTask[]> {
    if (userId) {
      return db.select().from(scheduledTasks).where(eq(scheduledTasks.userId, userId)).orderBy(desc(scheduledTasks.createdAt));
    }
    return db.select().from(scheduledTasks).orderBy(desc(scheduledTasks.createdAt));
  }

  async createScheduledTask(task: InsertScheduledTask): Promise<ScheduledTask> {
    const [created] = await db.insert(scheduledTasks).values(task).returning();
    return created;
  }

  async updateScheduledTask(id: string, data: Partial<ScheduledTask>): Promise<ScheduledTask | undefined> {
    const [updated] = await db.update(scheduledTasks).set(data).where(eq(scheduledTasks.id, id)).returning();
    return updated;
  }

  async deleteScheduledTask(id: string): Promise<void> {
    await db.delete(scheduledTasks).where(eq(scheduledTasks.id, id));
  }

  async getConversationShares(conversationId: number): Promise<ConversationShare[]> {
    return db.select().from(conversationShares).where(eq(conversationShares.conversationId, conversationId)).orderBy(desc(conversationShares.createdAt));
  }

  async createConversationShare(share: InsertConversationShare): Promise<ConversationShare> {
    const [created] = await db.insert(conversationShares).values(share).returning();
    return created;
  }

  async deleteConversationShare(id: string): Promise<void> {
    await db.delete(conversationShares).where(eq(conversationShares.id, id));
  }

  async getCustomTools(userId?: string): Promise<CustomTool[]> {
    if (userId) {
      return db.select().from(customTools).where(eq(customTools.userId, userId)).orderBy(desc(customTools.createdAt));
    }
    return db.select().from(customTools).orderBy(desc(customTools.createdAt));
  }

  async createCustomTool(tool: InsertCustomTool): Promise<CustomTool> {
    const [created] = await db.insert(customTools).values(tool).returning();
    return created;
  }

  async updateCustomTool(id: string, data: Partial<CustomTool>): Promise<CustomTool | undefined> {
    const [updated] = await db.update(customTools).set(data).where(eq(customTools.id, id)).returning();
    return updated;
  }

  async deleteCustomTool(id: string): Promise<void> {
    await db.delete(customTools).where(eq(customTools.id, id));
  }
}

export const storage = new DatabaseStorage();

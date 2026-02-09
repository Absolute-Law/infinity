import { eq, desc, and, lt } from "drizzle-orm";
import { db } from "./db";
import {
  tasks, auditLogs, policies, executionPlans, approvals,
  commandRuns, incidents, nonceStore,
} from "@shared/schema";
import type {
  Task, InsertTask, AuditLog, InsertAuditLog, Policy, InsertPolicy,
  ExecutionPlan, InsertExecutionPlan, Approval, InsertApproval,
  CommandRun, InsertCommandRun, Incident, InsertIncident,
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
}

export const storage = new DatabaseStorage();

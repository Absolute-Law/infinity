import { eq, desc, and } from "drizzle-orm";
import { db } from "./db";
import { tasks, auditLogs, policies } from "@shared/schema";
import type { Task, InsertTask, AuditLog, InsertAuditLog, Policy, InsertPolicy } from "@shared/schema";
import { createHash } from "crypto";

export interface IStorage {
  getTasks(): Promise<Task[]>;
  getTask(id: string): Promise<Task | undefined>;
  createTask(task: InsertTask): Promise<Task>;
  updateTask(id: string, data: Partial<Task>): Promise<Task | undefined>;

  getAuditLogs(taskId?: string): Promise<AuditLog[]>;
  createAuditLog(log: InsertAuditLog): Promise<AuditLog>;
  getLastAuditLog(): Promise<AuditLog | undefined>;

  getPolicies(): Promise<Policy[]>;
  getPolicy(id: string): Promise<Policy | undefined>;
  createPolicy(policy: InsertPolicy): Promise<Policy>;
  updatePolicy(id: string, data: Partial<Policy>): Promise<Policy | undefined>;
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
}

export const storage = new DatabaseStorage();

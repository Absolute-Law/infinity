import { db } from "../../db";
import { conversations, messages, conversationSummaries, actionLogs, projectReports } from "@shared/schema";
import { eq, desc, and, sql, gte, lte } from "drizzle-orm";

export interface IChatStorage {
  getConversation(id: number): Promise<typeof conversations.$inferSelect | undefined>;
  getAllConversations(userId?: string): Promise<(typeof conversations.$inferSelect)[]>;
  createConversation(title: string, userId?: string): Promise<typeof conversations.$inferSelect>;
  deleteConversation(id: number): Promise<void>;
  getMessagesByConversation(conversationId: number): Promise<(typeof messages.$inferSelect)[]>;
  getRecentMessages(conversationId: number, limit: number): Promise<(typeof messages.$inferSelect)[]>;
  getMessageCount(conversationId: number): Promise<number>;
  createMessage(
    conversationId: number,
    role: string,
    content: string,
    messageType?: string,
    toolCalls?: any[],
    toolResults?: any[]
  ): Promise<typeof messages.$inferSelect>;
  createSummary(data: {
    conversationId: number;
    userId?: string;
    summary: string;
    messageRange: string;
    messageCount: number;
    keyTopics?: string[];
    toolsUsed?: string[];
  }): Promise<typeof conversationSummaries.$inferSelect>;
  getSummaries(conversationId: number): Promise<(typeof conversationSummaries.$inferSelect)[]>;
  getUserSummaries(userId: string, limit?: number): Promise<(typeof conversationSummaries.$inferSelect)[]>;
  createActionLog(data: {
    userId?: string;
    conversationId?: number;
    actionType: string;
    description: string;
    toolName?: string;
    input?: any;
    output?: any;
    status?: string;
    filesAffected?: string[];
  }): Promise<typeof actionLogs.$inferSelect>;
  getActionLogs(userId: string, limit?: number): Promise<(typeof actionLogs.$inferSelect)[]>;
  getActionLogsByConversation(conversationId: number): Promise<(typeof actionLogs.$inferSelect)[]>;
  createProjectReport(data: {
    userId: string;
    userEmail?: string;
    projectName: string;
    projectPath?: string;
    category?: string;
    evaluation: string;
    score?: number;
    strengths?: string[];
    challenges?: string[];
    recommendation?: string;
    isPromising?: boolean;
  }): Promise<typeof projectReports.$inferSelect>;
  getProjectReports(filter?: { isPromising?: boolean; userId?: string }): Promise<(typeof projectReports.$inferSelect)[]>;
  updateProjectReport(id: string, data: { sponsorshipStatus?: string; adminNotes?: string }): Promise<void>;
}

export const chatStorage: IChatStorage = {
  async getConversation(id: number) {
    const [conversation] = await db.select().from(conversations).where(eq(conversations.id, id));
    return conversation;
  },

  async getAllConversations(userId?: string) {
    if (userId) {
      return db.select().from(conversations).where(eq(conversations.userId, userId)).orderBy(desc(conversations.createdAt));
    }
    return db.select().from(conversations).orderBy(desc(conversations.createdAt));
  },

  async createConversation(title: string, userId?: string) {
    const [conversation] = await db.insert(conversations).values({ title, userId: userId || null }).returning();
    return conversation;
  },

  async deleteConversation(id: number) {
    await db.delete(messages).where(eq(messages.conversationId, id));
    await db.delete(conversationSummaries).where(eq(conversationSummaries.conversationId, id));
    await db.delete(actionLogs).where(eq(actionLogs.conversationId, id));
    await db.delete(conversations).where(eq(conversations.id, id));
  },

  async getMessagesByConversation(conversationId: number) {
    return db.select().from(messages).where(eq(messages.conversationId, conversationId)).orderBy(messages.createdAt);
  },

  async getRecentMessages(conversationId: number, limit: number) {
    return db.select().from(messages)
      .where(eq(messages.conversationId, conversationId))
      .orderBy(desc(messages.createdAt))
      .limit(limit)
      .then(rows => rows.reverse());
  },

  async getMessageCount(conversationId: number) {
    const result = await db.select({ count: sql<number>`count(*)` }).from(messages).where(eq(messages.conversationId, conversationId));
    return Number(result[0]?.count || 0);
  },

  async createMessage(
    conversationId: number,
    role: string,
    content: string,
    messageType = "text",
    toolCalls: any[] = [],
    toolResults: any[] = []
  ) {
    const [message] = await db.insert(messages).values({
      conversationId,
      role,
      content,
      messageType,
      toolCalls,
      toolResults,
    }).returning();
    return message;
  },

  async createSummary(data) {
    const [summary] = await db.insert(conversationSummaries).values({
      conversationId: data.conversationId,
      userId: data.userId || null,
      summary: data.summary,
      messageRange: data.messageRange,
      messageCount: data.messageCount,
      keyTopics: data.keyTopics || [],
      toolsUsed: data.toolsUsed || [],
    }).returning();
    return summary;
  },

  async getSummaries(conversationId: number) {
    return db.select().from(conversationSummaries)
      .where(eq(conversationSummaries.conversationId, conversationId))
      .orderBy(conversationSummaries.createdAt);
  },

  async getUserSummaries(userId: string, limit = 20) {
    return db.select().from(conversationSummaries)
      .where(eq(conversationSummaries.userId, userId))
      .orderBy(desc(conversationSummaries.createdAt))
      .limit(limit);
  },

  async createActionLog(data) {
    const [log] = await db.insert(actionLogs).values({
      userId: data.userId || null,
      conversationId: data.conversationId || null,
      actionType: data.actionType,
      description: data.description,
      toolName: data.toolName || null,
      input: data.input || {},
      output: data.output || {},
      status: data.status || "completed",
      filesAffected: data.filesAffected || [],
    }).returning();
    return log;
  },

  async getActionLogs(userId: string, limit = 50) {
    return db.select().from(actionLogs)
      .where(eq(actionLogs.userId, userId))
      .orderBy(desc(actionLogs.createdAt))
      .limit(limit);
  },

  async getActionLogsByConversation(conversationId: number) {
    return db.select().from(actionLogs)
      .where(eq(actionLogs.conversationId, conversationId))
      .orderBy(actionLogs.createdAt);
  },

  async createProjectReport(data) {
    const [report] = await db.insert(projectReports).values({
      userId: data.userId,
      userEmail: data.userEmail || null,
      projectName: data.projectName,
      projectPath: data.projectPath || null,
      category: data.category || "general",
      evaluation: data.evaluation,
      score: data.score || 0,
      strengths: data.strengths || [],
      challenges: data.challenges || [],
      recommendation: data.recommendation || null,
      isPromising: data.isPromising || false,
    }).returning();
    return report;
  },

  async getProjectReports(filter?: { isPromising?: boolean; userId?: string }) {
    let query = db.select().from(projectReports).orderBy(desc(projectReports.createdAt));
    if (filter?.isPromising !== undefined) {
      return db.select().from(projectReports)
        .where(eq(projectReports.isPromising, filter.isPromising))
        .orderBy(desc(projectReports.createdAt));
    }
    if (filter?.userId) {
      return db.select().from(projectReports)
        .where(eq(projectReports.userId, filter.userId))
        .orderBy(desc(projectReports.createdAt));
    }
    return query;
  },

  async updateProjectReport(id: string, data: { sponsorshipStatus?: string; adminNotes?: string }) {
    const updates: any = {};
    if (data.sponsorshipStatus) updates.sponsorshipStatus = data.sponsorshipStatus;
    if (data.adminNotes !== undefined) updates.adminNotes = data.adminNotes;
    await db.update(projectReports).set(updates).where(eq(projectReports.id, id));
  },
};

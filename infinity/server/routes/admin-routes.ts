import type { Express } from "express";
import { db } from "../db";
import { slog } from "../logger";
import { isAuthenticated } from "../replit_integrations/auth";
import { iceOmega } from "../ice-omega-engine";
import { actionLogs, auditLogs as auditLogsTable, tasks, incidents, commandRuns, conversationSummaries, projectReports, scheduledTasks, customTools, memoryEntries, evolutionRecords, knowledgeNodes, healingRecords } from "@shared/schema";
import { users } from "@shared/models/auth";
import { count, countDistinct, eq, gte } from "drizzle-orm";

export function registerAdminRoutes(app: Express) {
app.get("/api/admin/stats", isAuthenticated, async (req: any, res) => {
  try {
    const userId = req.user?.claims?.sub;
    if (!userId) return res.status(401).json({ message: "Unauthorized" });
    const { authStorage } = await import("../replit_integrations/auth/storage");
    const adminUser = await authStorage.getUser(userId);
    if (!adminUser || !adminUser.isAdmin) return res.status(403).json({ message: "Forbidden" });

    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const recentThreshold = new Date(now.getTime() - 15 * 60 * 1000);

    const [
      allUsersResult,
      totalTasksResult,
      completedTasksResult,
      failedTasksResult,
      executingTasksResult,
      pendingTasksResult,
      totalIncidentsResult,
      totalRunsResult,
      successRunsResult,
      totalProjectsResult,
      promisingProjectsResult,
      totalScheduledResult,
      enabledScheduledResult,
      totalPluginsResult,
      enabledPluginsResult,
      totalMemoriesResult,
      totalSummariesResult,
      todayTasksResult,
      weekTasksResult,
      totalAuditResult,
      todayAuditResult,
      totalActionLogsResult,
    ] = await Promise.all([
      db.select().from(users),
      db.select({ c: count() }).from(tasks),
      db.select({ c: count() }).from(tasks).where(eq(tasks.status, "completed")),
      db.select({ c: count() }).from(tasks).where(eq(tasks.status, "failed")),
      db.select({ c: count() }).from(tasks).where(eq(tasks.status, "executing")),
      db.select({ c: count() }).from(tasks).where(eq(tasks.status, "pending")),
      db.select({ c: count() }).from(incidents),
      db.select({ c: count() }).from(commandRuns),
      db.select({ c: count() }).from(commandRuns).where(eq(commandRuns.status, "SUCCESS")),
      db.select({ c: count() }).from(projectReports),
      db.select({ c: count() }).from(projectReports).where(eq(projectReports.isPromising, true)),
      db.select({ c: count() }).from(scheduledTasks),
      db.select({ c: count() }).from(scheduledTasks).where(eq(scheduledTasks.enabled, true)),
      db.select({ c: count() }).from(customTools),
      db.select({ c: count() }).from(customTools).where(eq(customTools.enabled, true)),
      db.select({ c: count() }).from(memoryEntries),
      db.select({ c: count() }).from(conversationSummaries),
      db.select({ c: count() }).from(tasks).where(gte(tasks.createdAt, today)),
      db.select({ c: count() }).from(tasks).where(gte(tasks.createdAt, weekAgo)),
      db.select({ c: count() }).from(auditLogsTable),
      db.select({ c: count() }).from(auditLogsTable).where(gte(auditLogsTable.createdAt, today)),
      db.select({ c: count() }).from(actionLogs),
    ]);

    const allUsers = allUsersResult;
    const onlineUsers = allUsers.filter(u => u.lastLoginAt && new Date(u.lastLoginAt) >= recentThreshold).length;
    const approvedCount = allUsers.filter(u => u.status === "approved").length;
    const pendingUsersCount = allUsers.filter(u => u.status === "pending").length;
    const rejectedCount = allUsers.filter(u => u.status === "rejected").length;

    const totalLogins = allUsers.reduce((sum, u) => sum + (u.loginCount || 0), 0);

    const countries: Record<string, number> = {};
    allUsers.forEach(u => {
      if (u.country) countries[u.country] = (countries[u.country] || 0) + 1;
    });

    res.json({
      users: {
        total: allUsers.length,
        online: onlineUsers,
        approved: approvedCount,
        pending: pendingUsersCount,
        rejected: rejectedCount,
        totalLogins,
        countries,
      },
      tasks: {
        total: totalTasksResult[0]?.c || 0,
        completed: completedTasksResult[0]?.c || 0,
        failed: failedTasksResult[0]?.c || 0,
        executing: executingTasksResult[0]?.c || 0,
        pending: pendingTasksResult[0]?.c || 0,
        today: todayTasksResult[0]?.c || 0,
        thisWeek: weekTasksResult[0]?.c || 0,
      },
      incidents: {
        total: totalIncidentsResult[0]?.c || 0,
      },
      runs: {
        total: totalRunsResult[0]?.c || 0,
        success: successRunsResult[0]?.c || 0,
        successRate: totalRunsResult[0]?.c ? Math.round(((successRunsResult[0]?.c || 0) / totalRunsResult[0].c) * 100) : 0,
      },
      projects: {
        total: totalProjectsResult[0]?.c || 0,
        promising: promisingProjectsResult[0]?.c || 0,
      },
      scheduled: {
        total: totalScheduledResult[0]?.c || 0,
        enabled: enabledScheduledResult[0]?.c || 0,
      },
      plugins: {
        total: totalPluginsResult[0]?.c || 0,
        enabled: enabledPluginsResult[0]?.c || 0,
      },
      memory: {
        entries: totalMemoriesResult[0]?.c || 0,
        summaries: totalSummariesResult[0]?.c || 0,
      },
      audit: {
        total: totalAuditResult[0]?.c || 0,
        today: todayAuditResult[0]?.c || 0,
        actionLogs: totalActionLogsResult[0]?.c || 0,
      },
    });
  } catch (error) {
    slog(String(error), "admin", "error");
    res.status(500).json({ message: "Failed to fetch admin stats" });
  }
});

app.get("/api/admin/database-stats", isAuthenticated, async (req: any, res) => {
  try {
    const userId = req.user?.claims?.sub;
    if (!userId) return res.status(401).json({ message: "Unauthorized" });
    const { authStorage } = await import("../replit_integrations/auth/storage");
    const adminUser = await authStorage.getUser(userId);
    if (!adminUser || !adminUser.isAdmin) return res.status(403).json({ message: "Forbidden" });

    const tableQueries = [
      { name: "tasks", nameAr: "المهام", query: db.select({ c: count() }).from(tasks) },
      { name: "users", nameAr: "المستخدمون", query: db.select({ c: count() }).from(users) },
      { name: "incidents", nameAr: "الحوادث", query: db.select({ c: count() }).from(incidents) },
      { name: "command_runs", nameAr: "التنفيذات", query: db.select({ c: count() }).from(commandRuns) },
      { name: "conversation_summaries", nameAr: "ملخصات المحادثات", query: db.select({ c: count() }).from(conversationSummaries) },
      { name: "memory_entries", nameAr: "الذاكرة", query: db.select({ c: count() }).from(memoryEntries) },
      { name: "action_logs", nameAr: "سجل الأفعال", query: db.select({ c: count() }).from(actionLogs) },
      { name: "audit_logs", nameAr: "سجل التدقيق", query: db.select({ c: count() }).from(auditLogsTable) },
      { name: "scheduled_tasks", nameAr: "المهام المجدولة", query: db.select({ c: count() }).from(scheduledTasks) },
      { name: "project_reports", nameAr: "تقارير المشاريع", query: db.select({ c: count() }).from(projectReports) },
      { name: "custom_tools", nameAr: "الأدوات المخصصة", query: db.select({ c: count() }).from(customTools) },
      { name: "evolution_records", nameAr: "سجل التطور", query: db.select({ c: count() }).from(evolutionRecords) },
      { name: "knowledge_nodes", nameAr: "عقد المعرفة", query: db.select({ c: count() }).from(knowledgeNodes) },
      { name: "healing_records", nameAr: "سجل الإصلاح الذاتي", query: db.select({ c: count() }).from(healingRecords) },
    ];

    const results = await Promise.all(tableQueries.map(async (tq) => {
      try {
        const result = await tq.query;
        return { name: tq.name, nameAr: tq.nameAr, count: result[0]?.c || 0 };
      } catch {
        return { name: tq.name, nameAr: tq.nameAr, count: -1 };
      }
    }));

    const settingsResult = await db.select().from(
      (await import("@shared/schema")).systemSettings
    );

    res.json({
      tables: results,
      totalRecords: results.reduce((s, r) => s + (r.count > 0 ? r.count : 0), 0),
      settings: settingsResult,
    });
  } catch (error) {
    slog(String(error), "admin-db", "error");
    res.status(500).json({ message: "Failed to fetch database stats" });
  }
});

app.get("/api/admin/agents", isAuthenticated, async (req: any, res) => {
  try {
    const userId = req.user?.claims?.sub;
    if (!userId) return res.status(401).json({ message: "Unauthorized" });
    const { authStorage } = await import("../replit_integrations/auth/storage");
    const adminUser = await authStorage.getUser(userId);
    if (!adminUser || !adminUser.isAdmin) return res.status(403).json({ message: "Forbidden" });

    const health = iceOmega.getSystemHealth();

    const { executionSteps } = await import("@shared/schema");
    const activeSteps = await db
      .select({ agentKey: executionSteps.agentKey })
      .from(executionSteps)
      .where(eq(executionSteps.status, "RUNNING"));

    const activeAgentIds = new Set(activeSteps.map(s => s.agentKey).filter(Boolean));

    const agentDefs: { id: string; name: string; nameAr: string; role: string; roleAr: string; icon: string; isOrchestrator: boolean }[] = [
      { id: "ice", name: "ICE (آيس)", nameAr: "آيس", role: "المُنسِّق الرئيسي", roleAr: "المُنسِّق الرئيسي — يناقش، يخطط، ينسّق، يراجع، يسلّم", icon: "crown", isOrchestrator: true },
      { id: "coder", name: "Infinity Coder", nameAr: "إنفينيتي — البرمجة", role: "وكيل تنفيذ البرمجة", roleAr: "كتابة الكود، إصلاح الأخطاء، بناء الميزات", icon: "code", isOrchestrator: false },
      { id: "architect", name: "Infinity Architect", nameAr: "إنفينيتي — المعمارية", role: "وكيل التصميم المعماري", roleAr: "تصميم البنية، التخطيط التقني، هيكلة النظام", icon: "building", isOrchestrator: false },
      { id: "ui_designer", name: "Infinity UI/UX", nameAr: "إنفينيتي — التصميم", role: "وكيل تصميم الواجهات", roleAr: "تصميم الواجهات، تجربة المستخدم، الأنماط البصرية", icon: "palette", isOrchestrator: false },
      { id: "mobile_designer", name: "Infinity Mobile", nameAr: "إنفينيتي — الجوال", role: "وكيل تطوير الجوال", roleAr: "تطوير تطبيقات الجوال، React Native، Flutter", icon: "smartphone", isOrchestrator: false },
      { id: "reasoner", name: "Infinity Reasoner", nameAr: "إنفينيتي — التحليل", role: "وكيل التفكير المنطقي", roleAr: "التحليل المنطقي، حل المشكلات المعقدة، الرياضيات", icon: "brain", isOrchestrator: false },
      { id: "creative", name: "Infinity Creative", nameAr: "إنفينيتي — الإبداع", role: "وكيل المحتوى الإبداعي", roleAr: "الكتابة الإبداعية، توليد الأفكار، المحتوى", icon: "sparkles", isOrchestrator: false },
      { id: "data", name: "Infinity Data", nameAr: "إنفينيتي — البيانات", role: "وكيل تحليل البيانات", roleAr: "تحليل البيانات، الإحصاء، التصور البياني", icon: "database", isOrchestrator: false },
      { id: "researcher", name: "Infinity Researcher", nameAr: "إنفينيتي — البحث", role: "وكيل البحث والاستقصاء", roleAr: "البحث، جمع المعلومات، التوثيق", icon: "search", isOrchestrator: false },
    ];

    const agents = agentDefs.map(a => ({
      ...a,
      status: a.isOrchestrator ? "active" : activeAgentIds.has(a.id) ? "active" : "standby",
    }));

    res.json({
      agents,
      systemHealth: health.overallHealthAr,
      overallHealthScore: health.overallHealth,
      uptime: health.uptime,
      activeInventions: health.activeInventions,
      totalInventions: health.totalInventions,
    });
  } catch (error) {
    slog(String(error), "admin-agents", "error");
    res.status(500).json({ message: "Failed to fetch agents" });
  }
});

app.put("/api/admin/settings/:key", isAuthenticated, async (req: any, res) => {
  try {
    const userId = req.user?.claims?.sub;
    if (!userId) return res.status(401).json({ message: "Unauthorized" });
    const { authStorage } = await import("../replit_integrations/auth/storage");
    const adminUser = await authStorage.getUser(userId);
    if (!adminUser || !adminUser.isAdmin) return res.status(403).json({ message: "Forbidden" });

    const { key } = req.params;
    const { value } = req.body;
    if (!value || typeof value !== "string") return res.status(400).json({ message: "value is required" });

    const { systemSettings } = await import("@shared/schema");
    const existing = await db.select().from(systemSettings).where(eq(systemSettings.key, key));
    if (existing.length > 0) {
      await db.update(systemSettings).set({ value, updatedAt: new Date() }).where(eq(systemSettings.key, key));
    } else {
      await db.insert(systemSettings).values({ key, value });
    }

    res.json({ success: true, key, value });
  } catch (error) {
    slog(String(error), "admin-settings", "error");
    res.status(500).json({ message: "Failed to update setting" });
  }
});
}

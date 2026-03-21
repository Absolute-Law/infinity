import type { Express } from "express";
import { db } from "../db";
import { slog } from "../logger";
import { isAuthenticated } from "../replit_integrations/auth";
import { actionLogs, auditLogs as auditLogsTable, tasks, incidents, commandRuns, evolutionRecords, knowledgeNodes, healingRecords } from "@shared/schema";
import { createHash } from "crypto";
import { gte, desc, and } from "drizzle-orm";

function getSignalDescription(signal: string, level: string): string {
  const descriptions: Record<string, Record<string, string>> = {
    activity_spike: {
      HIGH: "Unusual activity spike detected - significantly above normal levels",
      MEDIUM: "Moderate activity increase above baseline patterns",
    },
    risk_escalation: {
      HIGH: "High proportion of high-risk tasks submitted recently",
      MEDIUM: "Noticeable increase in task risk levels",
    },
    error_frequency: {
      HIGH: "Elevated error rate in system audit logs",
      MEDIUM: "Above-average error occurrences detected",
    },
    failure_rate: {
      HIGH: "Command execution failure rate critically elevated",
      MEDIUM: "Command failure rate above normal threshold",
    },
    rare_tool_usage: {
      HIGH: "Unusual tools being used frequently - possible exploration or misuse",
      MEDIUM: "Some uncommon tools used more than expected",
    },
    incident_density: {
      HIGH: "High incident rate - multiple incidents per day",
      MEDIUM: "Above-average incident frequency detected",
    },
  };
  return descriptions[signal]?.[level] || "Signal deviation detected";
}

export function registerSuperpowersRoutes(app: Express) {
// ===============================================
// ADMIN SUPERPOWERS - Revolutionary Features
// ===============================================

const requireAdmin = async (req: any, res: any): Promise<boolean> => {
  const userId = req.user?.claims?.sub;
  if (!userId) { res.status(401).json({ message: "Unauthorized" }); return false; }
  const { authStorage } = await import("../replit_integrations/auth/storage");
  const adminUser = await authStorage.getUser(userId);
  if (!adminUser || !adminUser.isAdmin) { res.status(403).json({ message: "Forbidden" }); return false; }
  return true;
};

// 1. BEHAVIORAL DNA FINGERPRINTING
app.get("/api/admin/superpowers/behavioral-dna", isAuthenticated, async (req: any, res) => {
  try {
    if (!(await requireAdmin(req, res))) return;

    const windowDays = parseInt(req.query.window as string) || 30;
    const recentDays = 7;
    const now = new Date();
    const windowStart = new Date(now.getTime() - windowDays * 24 * 60 * 60 * 1000);
    const recentStart = new Date(now.getTime() - recentDays * 24 * 60 * 60 * 1000);

    const [allActionLogs, allTasks, allAuditLogs] = await Promise.all([
      db.select().from(actionLogs).where(gte(actionLogs.createdAt, windowStart)),
      db.select().from(tasks).where(gte(tasks.createdAt, windowStart)),
      db.select().from(auditLogsTable).where(gte(auditLogsTable.createdAt, windowStart)),
    ]);

    const userMap = new Map<string, {
      totalActions: number;
      recentActions: number;
      toolUsage: Record<string, number>;
      riskProfile: number[];
      hourHistogram: number[];
      actionTypes: Record<string, number>;
      severityCounts: Record<string, number>;
    }>();

    const getOrCreate = (uid: string) => {
      if (!userMap.has(uid)) {
        userMap.set(uid, {
          totalActions: 0, recentActions: 0,
          toolUsage: {}, riskProfile: [],
          hourHistogram: new Array(24).fill(0),
          actionTypes: {}, severityCounts: {},
        });
      }
      return userMap.get(uid)!;
    };

    for (const log of allActionLogs) {
      const uid = log.userId || "system";
      const data = getOrCreate(uid);
      data.totalActions++;
      if (log.createdAt && new Date(log.createdAt) >= recentStart) data.recentActions++;
      if (log.toolName) data.toolUsage[log.toolName] = (data.toolUsage[log.toolName] || 0) + 1;
      if (log.actionType) data.actionTypes[log.actionType] = (data.actionTypes[log.actionType] || 0) + 1;
      if (log.createdAt) data.hourHistogram[new Date(log.createdAt).getHours()]++;
    }

    for (const task of allTasks) {
      const uid = task.createdBy || "system";
      const data = getOrCreate(uid);
      data.riskProfile.push(task.riskScore || 0);
    }

    for (const audit of allAuditLogs) {
      const uid = audit.actor || "system";
      const data = getOrCreate(uid);
      const sev = audit.severity || "info";
      data.severityCounts[sev] = (data.severityCounts[sev] || 0) + 1;
    }

    const dnaProfiles = Array.from(userMap.entries()).map(([userId, data]) => {
      const toolEntropy = Object.keys(data.toolUsage).length;
      const avgRisk = data.riskProfile.length > 0
        ? data.riskProfile.reduce((a, b) => a + b, 0) / data.riskProfile.length : 0;
      const peakHour = data.hourHistogram.indexOf(Math.max(...data.hourHistogram));
      const actionDiversity = Object.keys(data.actionTypes).length;
      const errorRate = (data.severityCounts["error"] || 0) / Math.max(1, data.totalActions);

      const vector = [
        Math.min(1, data.totalActions / 100),
        Math.min(1, toolEntropy / 15),
        avgRisk / 100,
        peakHour / 24,
        Math.min(1, actionDiversity / 10),
        Math.min(1, errorRate * 5),
      ];

      const dnaColors = vector.map(v => {
        const hue = Math.round(v * 360);
        const sat = 60 + Math.round(v * 40);
        const light = 35 + Math.round((1 - v) * 30);
        return `hsl(${hue}, ${sat}%, ${light}%)`;
      });

      const recentRatio = data.totalActions > 0 ? data.recentActions / data.totalActions : 0;
      const expectedRatio = recentDays / windowDays;
      const anomalyScore = Math.min(100, Math.round(Math.abs(recentRatio - expectedRatio) * 300));

      const dnaHash = createHash("md5").update(vector.map(v => v.toFixed(4)).join("-")).digest("hex").substring(0, 12);

      return {
        userId,
        dnaHash,
        dnaColors,
        vector: vector.map(v => Math.round(v * 100)),
        totalActions: data.totalActions,
        topTools: Object.entries(data.toolUsage).sort(([, a], [, b]) => b - a).slice(0, 5).map(([name, count]) => ({ name, count })),
        avgRisk: Math.round(avgRisk),
        peakHour,
        actionDiversity,
        anomalyScore,
        anomalyLevel: anomalyScore > 60 ? "HIGH" : anomalyScore > 30 ? "MEDIUM" : "LOW",
      };
    });

    dnaProfiles.sort((a, b) => b.totalActions - a.totalActions);

    res.json({
      profiles: dnaProfiles,
      windowDays,
      totalUsersAnalyzed: dnaProfiles.length,
      generatedAt: now.toISOString(),
    });
  } catch (error) {
    slog(String(error), "superpowers", "error");
    res.status(500).json({ message: "Failed to compute behavioral DNA" });
  }
});

// 2. PREDICTIVE COMMAND INTELLIGENCE (PCI)
app.get("/api/admin/superpowers/pci", isAuthenticated, async (req: any, res) => {
  try {
    if (!(await requireAdmin(req, res))) return;

    const limit = Math.min(parseInt(req.query.limit as string) || 8, 20);
    const now = new Date();
    const windowStart = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000);

    const [recentActions, recentTasks] = await Promise.all([
      db.select().from(actionLogs).where(gte(actionLogs.createdAt, windowStart)),
      db.select().from(tasks).where(gte(tasks.createdAt, windowStart)),
    ]);

    const actionFreq: Record<string, number> = {};
    const toolFreq: Record<string, number> = {};
    const bigramFreq: Record<string, Record<string, number>> = {};
    const hourlyFreq: Record<number, Record<string, number>> = {};
    let prevAction = "";

    const sortedActions = [...recentActions].sort((a, b) =>
      new Date(a.createdAt!).getTime() - new Date(b.createdAt!).getTime()
    );

    for (const action of sortedActions) {
      const type = action.actionType || "unknown";
      const recency = (now.getTime() - new Date(action.createdAt!).getTime()) / (14 * 24 * 60 * 60 * 1000);
      const weight = 1 + (1 - recency) * 2;

      actionFreq[type] = (actionFreq[type] || 0) + weight;
      if (action.toolName) toolFreq[action.toolName] = (toolFreq[action.toolName] || 0) + weight;

      if (prevAction) {
        if (!bigramFreq[prevAction]) bigramFreq[prevAction] = {};
        bigramFreq[prevAction][type] = (bigramFreq[prevAction][type] || 0) + weight;
      }
      prevAction = type;

      const hour = new Date(action.createdAt!).getHours();
      if (!hourlyFreq[hour]) hourlyFreq[hour] = {};
      hourlyFreq[hour][type] = (hourlyFreq[hour][type] || 0) + weight;
    }

    const currentHour = now.getHours();
    const predictions: { action: string; confidence: number; reason: string; source: string }[] = [];

    if (prevAction && bigramFreq[prevAction]) {
      const nextActions = bigramFreq[prevAction];
      const total = Object.values(nextActions).reduce((a, b) => a + b, 0);
      for (const [action, freq] of Object.entries(nextActions).sort(([, a], [, b]) => b - a).slice(0, 3)) {
        predictions.push({
          action,
          confidence: Math.round((freq / total) * 100),
          reason: `Follows "${prevAction}" pattern`,
          source: "sequence",
        });
      }
    }

    const hourActions = hourlyFreq[currentHour] || {};
    const hourTotal = Object.values(hourActions).reduce((a, b) => a + b, 0);
    for (const [action, freq] of Object.entries(hourActions).sort(([, a], [, b]) => b - a).slice(0, 3)) {
      if (!predictions.find(p => p.action === action)) {
        predictions.push({
          action,
          confidence: Math.round((freq / Math.max(1, hourTotal)) * 80),
          reason: `Common at ${currentHour}:00`,
          source: "temporal",
        });
      }
    }

    const totalActionFreq = Object.values(actionFreq).reduce((a, b) => a + b, 0);
    for (const [action, freq] of Object.entries(actionFreq).sort(([, a], [, b]) => b - a).slice(0, 5)) {
      if (!predictions.find(p => p.action === action)) {
        predictions.push({
          action,
          confidence: Math.round((freq / Math.max(1, totalActionFreq)) * 60),
          reason: "Frequently used",
          source: "frequency",
        });
      }
    }

    predictions.sort((a, b) => b.confidence - a.confidence);

    const topTools = Object.entries(toolFreq)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 5)
      .map(([name, weight]) => ({ name, weight: Math.round(weight) }));

    const taskKeywords: Record<string, number> = {};
    for (const task of recentTasks) {
      const words = (task.title || "").toLowerCase().split(/\s+/).filter(w => w.length > 3);
      for (const word of words) {
        taskKeywords[word] = (taskKeywords[word] || 0) + 1;
      }
    }
    const trendingKeywords = Object.entries(taskKeywords)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 8)
      .map(([word, count]) => ({ word, count }));

    res.json({
      predictions: predictions.slice(0, limit),
      topTools,
      trendingKeywords,
      lastAction: prevAction || null,
      currentHour,
      totalActionsAnalyzed: recentActions.length,
      generatedAt: now.toISOString(),
    });
  } catch (error) {
    slog(String(error), "superpowers", "error");
    res.status(500).json({ message: "Failed to compute predictions" });
  }
});

// 3. NEURAL THREAT MATRIX
app.get("/api/admin/superpowers/threat-matrix", isAuthenticated, async (req: any, res) => {
  try {
    if (!(await requireAdmin(req, res))) return;

    const now = new Date();
    const windowDays = parseInt(req.query.window as string) || 14;
    const windowStart = new Date(now.getTime() - windowDays * 24 * 60 * 60 * 1000);

    const [actions, allTasks, audits, allIncidents, allRuns] = await Promise.all([
      db.select().from(actionLogs).where(gte(actionLogs.createdAt, windowStart)),
      db.select().from(tasks).where(gte(tasks.createdAt, windowStart)),
      db.select().from(auditLogsTable).where(gte(auditLogsTable.createdAt, windowStart)),
      db.select().from(incidents).where(gte(incidents.createdAt, windowStart)),
      db.select().from(commandRuns).where(gte(commandRuns.createdAt, windowStart)),
    ]);

    const dailyActivity: Record<string, number> = {};
    for (const a of actions) {
      const day = new Date(a.createdAt!).toISOString().split("T")[0];
      dailyActivity[day] = (dailyActivity[day] || 0) + 1;
    }
    const dailyValues = Object.values(dailyActivity);
    const dailyMean = dailyValues.length > 0 ? dailyValues.reduce((a, b) => a + b, 0) / dailyValues.length : 0;
    const dailyStd = dailyValues.length > 1
      ? Math.sqrt(dailyValues.reduce((sum, v) => sum + (v - dailyMean) ** 2, 0) / dailyValues.length) : 1;

    const highRiskTasks = allTasks.filter(t => (t.riskScore || 0) >= 70).length;
    const riskEscalation = allTasks.length > 0 ? (highRiskTasks / allTasks.length) * 100 : 0;

    const errorAudits = audits.filter(a => a.severity === "error" || a.severity === "critical").length;
    const errorRate = audits.length > 0 ? (errorAudits / audits.length) * 100 : 0;

    const failedRuns = allRuns.filter(r => r.status === "FAILED").length;
    const failureRate = allRuns.length > 0 ? (failedRuns / allRuns.length) * 100 : 0;

    const toolUsage: Record<string, number> = {};
    for (const a of actions) {
      if (a.toolName) toolUsage[a.toolName] = (toolUsage[a.toolName] || 0) + 1;
    }
    const totalToolUse = Object.values(toolUsage).reduce((a, b) => a + b, 0);
    const rareToolScore = Object.entries(toolUsage)
      .filter(([, count]) => count / Math.max(1, totalToolUse) < 0.02)
      .reduce((sum, [, count]) => sum + count, 0);
    const rareToolRate = totalToolUse > 0 ? (rareToolScore / totalToolUse) * 100 : 0;

    const today = new Date().toISOString().split("T")[0];
    const todayActivity = dailyActivity[today] || 0;
    const activityZScore = dailyStd > 0 ? (todayActivity - dailyMean) / dailyStd : 0;

    const signals = [
      { name: "activity_spike", value: Math.min(100, Math.abs(activityZScore) * 25), zScore: activityZScore, level: Math.abs(activityZScore) > 2 ? "HIGH" : Math.abs(activityZScore) > 1 ? "MEDIUM" : "LOW" },
      { name: "risk_escalation", value: Math.min(100, riskEscalation * 2), zScore: riskEscalation / 10, level: riskEscalation > 30 ? "HIGH" : riskEscalation > 15 ? "MEDIUM" : "LOW" },
      { name: "error_frequency", value: Math.min(100, errorRate * 3), zScore: errorRate / 10, level: errorRate > 20 ? "HIGH" : errorRate > 10 ? "MEDIUM" : "LOW" },
      { name: "failure_rate", value: Math.min(100, failureRate * 2), zScore: failureRate / 10, level: failureRate > 30 ? "HIGH" : failureRate > 15 ? "MEDIUM" : "LOW" },
      { name: "rare_tool_usage", value: Math.min(100, rareToolRate * 5), zScore: rareToolRate / 5, level: rareToolRate > 15 ? "HIGH" : rareToolRate > 5 ? "MEDIUM" : "LOW" },
      { name: "incident_density", value: Math.min(100, (allIncidents.length / Math.max(1, windowDays)) * 20), zScore: allIncidents.length / Math.max(1, windowDays), level: allIncidents.length / windowDays > 3 ? "HIGH" : allIncidents.length / windowDays > 1 ? "MEDIUM" : "LOW" },
    ];

    const overallThreat = Math.round(signals.reduce((sum, s) => sum + s.value, 0) / signals.length);
    const threatLevel = overallThreat > 60 ? "CRITICAL" : overallThreat > 40 ? "HIGH" : overallThreat > 20 ? "MEDIUM" : "LOW";

    const recentThreats = signals
      .filter(s => s.level !== "LOW")
      .map(s => ({
        signal: s.name,
        severity: s.level,
        value: Math.round(s.value),
        description: getSignalDescription(s.name, s.level as string),
      }));

    res.json({
      overallThreat,
      threatLevel,
      signals: signals.map(s => ({ ...s, value: Math.round(s.value), zScore: Math.round(s.zScore * 100) / 100 })),
      activeThreats: recentThreats,
      stats: {
        totalActions: actions.length,
        totalTasks: allTasks.length,
        highRiskTasks,
        totalIncidents: allIncidents.length,
        failedRuns,
        dailyMean: Math.round(dailyMean),
        todayActivity,
      },
      windowDays,
      generatedAt: now.toISOString(),
    });
  } catch (error) {
    slog(String(error), "superpowers", "error");
    res.status(500).json({ message: "Failed to compute threat matrix" });
  }
});

// 4. SYSTEM PULSE WAVEFORM
app.get("/api/admin/superpowers/system-pulse", isAuthenticated, async (req: any, res) => {
  try {
    if (!(await requireAdmin(req, res))) return;

    const hours = Math.min(parseInt(req.query.hours as string) || 24, 72);
    const now = new Date();
    const windowStart = new Date(now.getTime() - hours * 60 * 60 * 1000);

    const [actions, allTasks, allRuns, audits] = await Promise.all([
      db.select().from(actionLogs).where(gte(actionLogs.createdAt, windowStart)),
      db.select().from(tasks).where(gte(tasks.createdAt, windowStart)),
      db.select().from(commandRuns).where(gte(commandRuns.createdAt, windowStart)),
      db.select().from(auditLogsTable).where(gte(auditLogsTable.createdAt, windowStart)),
    ]);

    const pulseData: { hour: string; actions: number; tasks: number; runs: number; errors: number; total: number }[] = [];

    for (let i = hours - 1; i >= 0; i--) {
      const hourStart = new Date(now.getTime() - (i + 1) * 60 * 60 * 1000);
      const hourEnd = new Date(now.getTime() - i * 60 * 60 * 1000);

      const actionCount = actions.filter(a => {
        const t = new Date(a.createdAt!).getTime();
        return t >= hourStart.getTime() && t < hourEnd.getTime();
      }).length;

      const taskCount = allTasks.filter(t => {
        const time = new Date(t.createdAt!).getTime();
        return time >= hourStart.getTime() && time < hourEnd.getTime();
      }).length;

      const runCount = allRuns.filter(r => {
        const time = new Date(r.createdAt!).getTime();
        return time >= hourStart.getTime() && time < hourEnd.getTime();
      }).length;

      const errorCount = audits.filter(a => {
        const time = new Date(a.createdAt!).getTime();
        return time >= hourStart.getTime() && time < hourEnd.getTime() && (a.severity === "error" || a.severity === "critical");
      }).length;

      pulseData.push({
        hour: hourEnd.toISOString(),
        actions: actionCount,
        tasks: taskCount,
        runs: runCount,
        errors: errorCount,
        total: actionCount + taskCount + runCount,
      });
    }

    const totals = pulseData.map(p => p.total);
    const mean = totals.length > 0 ? totals.reduce((a, b) => a + b, 0) / totals.length : 0;
    const std = totals.length > 1
      ? Math.sqrt(totals.reduce((sum, v) => sum + (v - mean) ** 2, 0) / totals.length) : 1;

    const anomalies = pulseData
      .map((p, i) => ({ ...p, index: i, zScore: std > 0 ? (p.total - mean) / std : 0 }))
      .filter(p => Math.abs(p.zScore) > 2)
      .map(p => ({
        hour: p.hour,
        total: p.total,
        zScore: Math.round(p.zScore * 100) / 100,
        type: p.zScore > 0 ? "spike" : "silence",
      }));

    const peakHour = pulseData.reduce((max, p) => p.total > max.total ? p : max, pulseData[0] || { hour: "", total: 0 });

    res.json({
      pulse: pulseData,
      anomalies,
      stats: {
        mean: Math.round(mean * 10) / 10,
        std: Math.round(std * 10) / 10,
        peak: { hour: peakHour?.hour, total: peakHour?.total || 0 },
        totalEvents: totals.reduce((a, b) => a + b, 0),
      },
      hours,
      generatedAt: now.toISOString(),
    });
  } catch (error) {
    slog(String(error), "superpowers", "error");
    res.status(500).json({ message: "Failed to compute system pulse" });
  }
});

// 5. TEMPORAL DRIFT ANALYZER
app.get("/api/admin/superpowers/temporal-drift", isAuthenticated, async (req: any, res) => {
  try {
    if (!(await requireAdmin(req, res))) return;

    const baselineDays = parseInt(req.query.baseline as string) || 30;
    const currentDays = parseInt(req.query.current as string) || 7;
    const now = new Date();
    const baselineStart = new Date(now.getTime() - baselineDays * 24 * 60 * 60 * 1000);
    const currentStart = new Date(now.getTime() - currentDays * 24 * 60 * 60 * 1000);

    const [baselineActions, currentActions, baselineTasks, currentTasks, baselineAudits, currentAudits, baselineRuns, currentRuns] = await Promise.all([
      db.select().from(actionLogs).where(and(gte(actionLogs.createdAt, baselineStart), gte(actionLogs.createdAt, baselineStart))),
      db.select().from(actionLogs).where(gte(actionLogs.createdAt, currentStart)),
      db.select().from(tasks).where(gte(tasks.createdAt, baselineStart)),
      db.select().from(tasks).where(gte(tasks.createdAt, currentStart)),
      db.select().from(auditLogsTable).where(gte(auditLogsTable.createdAt, baselineStart)),
      db.select().from(auditLogsTable).where(gte(auditLogsTable.createdAt, currentStart)),
      db.select().from(commandRuns).where(gte(commandRuns.createdAt, baselineStart)),
      db.select().from(commandRuns).where(gte(commandRuns.createdAt, currentStart)),
    ]);

    const normalize = (value: number, days: number) => days > 0 ? value / days : 0;

    const baseActionRate = normalize(baselineActions.length, baselineDays);
    const currActionRate = normalize(currentActions.length, currentDays);
    const baseTaskRate = normalize(baselineTasks.length, baselineDays);
    const currTaskRate = normalize(currentTasks.length, currentDays);

    const baseAvgRisk = baselineTasks.length > 0
      ? baselineTasks.reduce((s, t) => s + (t.riskScore || 0), 0) / baselineTasks.length : 0;
    const currAvgRisk = currentTasks.length > 0
      ? currentTasks.reduce((s, t) => s + (t.riskScore || 0), 0) / currentTasks.length : 0;

    const baseErrorRate = baselineAudits.length > 0
      ? baselineAudits.filter(a => a.severity === "error" || a.severity === "critical").length / baselineAudits.length * 100 : 0;
    const currErrorRate = currentAudits.length > 0
      ? currentAudits.filter(a => a.severity === "error" || a.severity === "critical").length / currentAudits.length * 100 : 0;

    const baseRunSuccess = baselineRuns.length > 0
      ? baselineRuns.filter(r => r.status === "SUCCESS").length / baselineRuns.length * 100 : 0;
    const currRunSuccess = currentRuns.length > 0
      ? currentRuns.filter(r => r.status === "SUCCESS").length / currentRuns.length * 100 : 0;

    const baseToolDiv = new Set(baselineActions.map(a => a.toolName).filter(Boolean)).size;
    const currToolDiv = new Set(currentActions.map(a => a.toolName).filter(Boolean)).size;

    const computeDelta = (baseline: number, current: number): number => {
      if (baseline === 0 && current === 0) return 0;
      if (baseline === 0) return 100;
      return Math.round(((current - baseline) / Math.max(0.01, baseline)) * 100);
    };

    const metrics = [
      {
        name: "action_rate",
        baseline: Math.round(baseActionRate * 10) / 10,
        current: Math.round(currActionRate * 10) / 10,
        unit: "/day",
        delta: computeDelta(baseActionRate, currActionRate),
      },
      {
        name: "task_rate",
        baseline: Math.round(baseTaskRate * 10) / 10,
        current: Math.round(currTaskRate * 10) / 10,
        unit: "/day",
        delta: computeDelta(baseTaskRate, currTaskRate),
      },
      {
        name: "avg_risk",
        baseline: Math.round(baseAvgRisk),
        current: Math.round(currAvgRisk),
        unit: "score",
        delta: computeDelta(baseAvgRisk, currAvgRisk),
      },
      {
        name: "error_rate",
        baseline: Math.round(baseErrorRate * 10) / 10,
        current: Math.round(currErrorRate * 10) / 10,
        unit: "%",
        delta: computeDelta(baseErrorRate, currErrorRate),
      },
      {
        name: "run_success",
        baseline: Math.round(baseRunSuccess),
        current: Math.round(currRunSuccess),
        unit: "%",
        delta: computeDelta(baseRunSuccess, currRunSuccess),
      },
      {
        name: "tool_diversity",
        baseline: baseToolDiv,
        current: currToolDiv,
        unit: "tools",
        delta: computeDelta(baseToolDiv, currToolDiv),
      },
    ];

    const driftScores = metrics.map(m => Math.min(100, Math.abs(m.delta)));
    const overallDrift = Math.round(driftScores.reduce((a, b) => a + b, 0) / driftScores.length);
    const driftLevel = overallDrift > 50 ? "HIGH" : overallDrift > 25 ? "MEDIUM" : "LOW";

    const driftingMetrics = metrics
      .filter(m => Math.abs(m.delta) > 30)
      .map(m => ({
        name: m.name,
        delta: m.delta,
        direction: m.delta > 0 ? "increasing" : "decreasing",
        severity: Math.abs(m.delta) > 60 ? "HIGH" : "MEDIUM",
      }));

    res.json({
      overallDrift,
      driftLevel,
      metrics: metrics.map(m => ({
        ...m,
        driftSeverity: Math.abs(m.delta) > 50 ? "HIGH" : Math.abs(m.delta) > 25 ? "MEDIUM" : "LOW",
      })),
      driftingMetrics,
      windows: {
        baseline: { days: baselineDays, start: baselineStart.toISOString() },
        current: { days: currentDays, start: currentStart.toISOString() },
      },
      generatedAt: now.toISOString(),
    });
  } catch (error) {
    slog(String(error), "superpowers", "error");
    res.status(500).json({ message: "Failed to compute temporal drift" });
  }
});

// 6. COMMAND TOPOLOGY MAP
app.get("/api/admin/superpowers/topology", isAuthenticated, async (req: any, res) => {
  try {
    if (!(await requireAdmin(req, res))) return;

    const now = new Date();
    const windowStart = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000);

    const [recentActions, recentTasks, recentRuns] = await Promise.all([
      db.select().from(actionLogs).where(gte(actionLogs.createdAt, windowStart)),
      db.select().from(tasks).where(gte(tasks.createdAt, windowStart)),
      db.select().from(commandRuns).where(gte(commandRuns.createdAt, windowStart)),
    ]);

    const userNodes = new Map<string, number>();
    const toolNodes = new Map<string, number>();
    const outcomeNodes = new Map<string, number>();
    const edgeMap = new Map<string, { source: string; target: string; weight: number; label: string }>();

    for (const action of recentActions) {
      const uid = action.userId || "system";
      const tool = action.toolName || action.actionType || "unknown";
      const status = action.status || "completed";

      userNodes.set(uid, (userNodes.get(uid) || 0) + 1);
      toolNodes.set(tool, (toolNodes.get(tool) || 0) + 1);
      outcomeNodes.set(status, (outcomeNodes.get(status) || 0) + 1);

      const utKey = `user:${uid}->tool:${tool}`;
      const existing = edgeMap.get(utKey);
      if (existing) {
        existing.weight++;
      } else {
        edgeMap.set(utKey, { source: `user:${uid}`, target: `tool:${tool}`, weight: 1, label: "uses" });
      }

      const toKey = `tool:${tool}->outcome:${status}`;
      const existingTo = edgeMap.get(toKey);
      if (existingTo) {
        existingTo.weight++;
      } else {
        edgeMap.set(toKey, { source: `tool:${tool}`, target: `outcome:${status}`, weight: 1, label: "produces" });
      }
    }

    for (const task of recentTasks) {
      const uid = task.createdBy || "system";
      userNodes.set(uid, (userNodes.get(uid) || 0) + 1);
      const status = task.status || "pending";
      outcomeNodes.set(status, (outcomeNodes.get(status) || 0) + 1);
    }

    for (const run of recentRuns) {
      const status = run.status || "QUEUED";
      outcomeNodes.set(status, (outcomeNodes.get(status) || 0) + 1);
    }

    const connectionCount = new Map<string, number>();
    const edges = Array.from(edgeMap.values());
    for (const edge of edges) {
      connectionCount.set(edge.source, (connectionCount.get(edge.source) || 0) + edge.weight);
      connectionCount.set(edge.target, (connectionCount.get(edge.target) || 0) + edge.weight);
    }

    const nodes: { id: string; type: string; label: string; size: number; connections: number }[] = [];

    for (const [uid, count] of Array.from(userNodes.entries())) {
      const id = `user:${uid}`;
      const conns = connectionCount.get(id) || count;
      nodes.push({ id, type: "user", label: uid, size: Math.max(1, Math.min(100, conns)), connections: conns });
    }
    for (const [tool, count] of Array.from(toolNodes.entries())) {
      const id = `tool:${tool}`;
      const conns = connectionCount.get(id) || count;
      nodes.push({ id, type: "tool", label: tool, size: Math.max(1, Math.min(100, conns)), connections: conns });
    }
    for (const [outcome, count] of Array.from(outcomeNodes.entries())) {
      const id = `outcome:${outcome}`;
      const conns = connectionCount.get(id) || count;
      nodes.push({ id, type: "outcome", label: outcome, size: Math.max(1, Math.min(100, conns)), connections: conns });
    }

    const userNodesSorted = nodes.filter(n => n.type === "user").sort((a, b) => b.connections - a.connections);
    const toolNodesSorted = nodes.filter(n => n.type === "tool").sort((a, b) => b.connections - a.connections);

    res.json({
      nodes,
      edges,
      stats: {
        totalNodes: nodes.length,
        totalEdges: edges.length,
        mostConnectedUser: userNodesSorted[0]?.label || null,
        mostUsedTool: toolNodesSorted[0]?.label || null,
      },
      generatedAt: now.toISOString(),
    });
  } catch (error) {
    slog(String(error), "superpowers", "error");
    res.status(500).json({ message: "Failed to compute command topology" });
  }
});

// 7. COGNITIVE LOAD HEATMAP
app.get("/api/admin/superpowers/heatmap", isAuthenticated, async (req: any, res) => {
  try {
    if (!(await requireAdmin(req, res))) return;

    const now = new Date();
    const windowStart = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

    const [recentActions, recentTasks, recentRuns] = await Promise.all([
      db.select().from(actionLogs).where(gte(actionLogs.createdAt, windowStart)),
      db.select().from(tasks).where(gte(tasks.createdAt, windowStart)),
      db.select().from(commandRuns).where(gte(commandRuns.createdAt, windowStart)),
    ]);

    const dayNames = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
    const grid: Record<string, Record<number, { actions: number; tasks: number; highRiskTasks: number; errors: number }>> = {};

    for (let d = 0; d < 7; d++) {
      const dayDate = new Date(now.getTime() - (6 - d) * 24 * 60 * 60 * 1000);
      const dayKey = dayNames[dayDate.getDay()];
      if (!grid[dayKey]) {
        grid[dayKey] = {};
        for (let h = 0; h < 24; h++) {
          grid[dayKey][h] = { actions: 0, tasks: 0, highRiskTasks: 0, errors: 0 };
        }
      }
    }

    for (const action of recentActions) {
      if (!action.createdAt) continue;
      const d = new Date(action.createdAt);
      const dayKey = dayNames[d.getDay()];
      const hour = d.getHours();
      if (grid[dayKey] && grid[dayKey][hour]) {
        grid[dayKey][hour].actions++;
        if (action.status === "error" || action.status === "failed") {
          grid[dayKey][hour].errors++;
        }
      }
    }

    for (const task of recentTasks) {
      if (!task.createdAt) continue;
      const d = new Date(task.createdAt);
      const dayKey = dayNames[d.getDay()];
      const hour = d.getHours();
      if (grid[dayKey] && grid[dayKey][hour]) {
        grid[dayKey][hour].tasks++;
        if ((task.riskScore || 0) >= 70) {
          grid[dayKey][hour].highRiskTasks++;
        }
      }
    }

    for (const run of recentRuns) {
      if (!run.createdAt) continue;
      const d = new Date(run.createdAt);
      const dayKey = dayNames[d.getDay()];
      const hour = d.getHours();
      if (grid[dayKey] && grid[dayKey][hour]) {
        if (run.status === "FAILED" || run.status === "HALTED") {
          grid[dayKey][hour].errors++;
        }
      }
    }

    const matrix: { day: string; hour: number; load: number; actions: number; tasks: number; errors: number }[] = [];
    let maxRawLoad = 0;

    for (const [day, hours] of Object.entries(grid)) {
      for (let h = 0; h < 24; h++) {
        const cell = hours[h];
        const rawLoad = (cell.actions * 1) + (cell.tasks * 2) + (cell.highRiskTasks * 5) + (cell.errors * 3);
        if (rawLoad > maxRawLoad) maxRawLoad = rawLoad;
        matrix.push({ day, hour: h, load: rawLoad, actions: cell.actions, tasks: cell.tasks, errors: cell.errors });
      }
    }

    if (maxRawLoad > 0) {
      for (const cell of matrix) {
        cell.load = Math.round((cell.load / maxRawLoad) * 100);
      }
    }

    let peakCell = matrix[0] || { day: "", hour: 0, load: 0, actions: 0, tasks: 0, errors: 0 };
    let quietCell = matrix[0] || { day: "", hour: 0, load: 100, actions: 0, tasks: 0, errors: 0 };

    for (const cell of matrix) {
      if (cell.load > peakCell.load) peakCell = { day: cell.day, hour: cell.hour, load: cell.load, actions: cell.actions, tasks: cell.tasks, errors: cell.errors };
      if (cell.load < quietCell.load) quietCell = { day: cell.day, hour: cell.hour, load: cell.load, actions: cell.actions, tasks: cell.tasks, errors: cell.errors };
    }

    const dailyAverages: { day: string; avg: number }[] = [];
    const dayGroups = new Map<string, number[]>();
    for (const cell of matrix) {
      if (!dayGroups.has(cell.day)) dayGroups.set(cell.day, []);
      dayGroups.get(cell.day)!.push(cell.load);
    }
    for (const [day, loads] of Array.from(dayGroups.entries())) {
      dailyAverages.push({ day, avg: Math.round(loads.reduce((a: number, b: number) => a + b, 0) / loads.length) });
    }

    const hourlyAverages: { hour: number; avg: number }[] = [];
    for (let h = 0; h < 24; h++) {
      const hourCells = matrix.filter(c => c.hour === h);
      const avg = hourCells.length > 0 ? Math.round(hourCells.reduce((a, b) => a + b.load, 0) / hourCells.length) : 0;
      hourlyAverages.push({ hour: h, avg });
    }

    const overallLoad = matrix.length > 0 ? Math.round(matrix.reduce((a, b) => a + b.load, 0) / matrix.length) : 0;

    res.json({
      matrix,
      peakCell,
      quietCell,
      dailyAverages,
      hourlyAverages,
      overallLoad,
      generatedAt: now.toISOString(),
    });
  } catch (error) {
    slog(String(error), "superpowers", "error");
    res.status(500).json({ message: "Failed to compute cognitive load heatmap" });
  }
});

// 8. AI FORENSICS TIMELINE
app.get("/api/admin/superpowers/forensics", isAuthenticated, async (req: any, res) => {
  try {
    if (!(await requireAdmin(req, res))) return;

    const now = new Date();
    const windowStart = new Date(now.getTime() - 48 * 60 * 60 * 1000);

    const [recentActions, recentTasks, recentAudits, recentIncidents] = await Promise.all([
      db.select().from(actionLogs).where(gte(actionLogs.createdAt, windowStart)),
      db.select().from(tasks).where(gte(tasks.createdAt, windowStart)),
      db.select().from(auditLogsTable).where(gte(auditLogsTable.createdAt, windowStart)),
      db.select().from(incidents).where(gte(incidents.createdAt, windowStart)),
    ]);

    type TimelineEvent = {
      timestamp: string;
      type: "action" | "task" | "audit" | "incident";
      category: string;
      summary: string;
      userId: string;
      severity: "info" | "warning" | "error" | "critical";
      metadata: Record<string, any>;
      isAnomaly?: boolean;
    };

    const timeline: TimelineEvent[] = [];

    for (const action of recentActions) {
      timeline.push({
        timestamp: action.createdAt ? new Date(action.createdAt).toISOString() : now.toISOString(),
        type: "action",
        category: action.actionType || "unknown",
        summary: `${action.toolName || "unknown"}: ${action.description || "No description"}`,
        userId: action.userId || "system",
        severity: action.status === "error" || action.status === "failed" ? "error" : "info",
        metadata: { toolName: action.toolName, status: action.status, actionType: action.actionType },
      });
    }

    for (const task of recentTasks) {
      const riskScore = task.riskScore || 0;
      let severity: "info" | "warning" | "error" | "critical" = "info";
      if (riskScore >= 80) severity = "critical";
      else if (riskScore >= 60) severity = "error";
      else if (riskScore >= 30) severity = "warning";

      timeline.push({
        timestamp: task.createdAt ? new Date(task.createdAt).toISOString() : now.toISOString(),
        type: "task",
        category: task.status || "pending",
        summary: task.title,
        userId: task.createdBy || "system",
        severity,
        metadata: { status: task.status, riskScore, riskLevel: task.riskLevel },
      });
    }

    for (const audit of recentAudits) {
      const sevMap: Record<string, "info" | "warning" | "error" | "critical"> = {
        info: "info", warning: "warning", error: "error", critical: "critical",
      };

      timeline.push({
        timestamp: audit.createdAt ? new Date(audit.createdAt).toISOString() : now.toISOString(),
        type: "audit",
        category: audit.action || "unknown",
        summary: audit.details || audit.action || "Audit event",
        userId: audit.actor || "system",
        severity: sevMap[audit.severity || "info"] || "info",
        metadata: { action: audit.action, taskId: audit.taskId, runId: audit.runId },
      });
    }

    for (const incident of recentIncidents) {
      timeline.push({
        timestamp: incident.createdAt ? new Date(incident.createdAt).toISOString() : now.toISOString(),
        type: "incident",
        category: incident.type || "unknown",
        summary: incident.summary,
        userId: "system",
        severity: "critical",
        metadata: { type: incident.type, taskId: incident.taskId, runId: incident.runId, details: incident.details },
      });
    }

    timeline.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

    const userEventTimes = new Map<string, number[]>();
    for (const event of timeline) {
      if (!userEventTimes.has(event.userId)) userEventTimes.set(event.userId, []);
      userEventTimes.get(event.userId)!.push(new Date(event.timestamp).getTime());
    }

    let anomalyCount = 0;
    for (const event of timeline) {
      const times = userEventTimes.get(event.userId) || [];
      const eventTime = new Date(event.timestamp).getTime();
      const fiveMinWindow = 5 * 60 * 1000;
      const nearbyCount = times.filter(t => Math.abs(t - eventTime) <= fiveMinWindow).length;
      if (nearbyCount > 5) {
        event.isAnomaly = true;
        anomalyCount++;
      }
    }

    const totalEvents = timeline.length;
    const limited = timeline.slice(0, 200);

    const timestamps = timeline.map(e => new Date(e.timestamp).getTime());
    const timeRange = {
      start: timestamps.length > 0 ? new Date(Math.min(...timestamps)).toISOString() : windowStart.toISOString(),
      end: timestamps.length > 0 ? new Date(Math.max(...timestamps)).toISOString() : now.toISOString(),
    };

    res.json({
      timeline: limited,
      totalEvents,
      anomalyCount,
      timeRange,
      eventBreakdown: {
        actions: recentActions.length,
        tasks: recentTasks.length,
        audits: recentAudits.length,
        incidents: recentIncidents.length,
      },
      generatedAt: now.toISOString(),
    });
  } catch (error) {
    slog(String(error), "superpowers", "error");
    res.status(500).json({ message: "Failed to compute AI forensics timeline" });
  }
});

// 9. SWARM INTELLIGENCE MONITOR
app.get("/api/admin/superpowers/swarm", isAuthenticated, async (req: any, res) => {
  try {
    if (!(await requireAdmin(req, res))) return;

    const now = new Date();
    const windowStart = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000);
    const recentStart = new Date(now.getTime() - 3 * 24 * 60 * 60 * 1000);

    const [recentActions, recentTasks, recentRuns] = await Promise.all([
      db.select().from(actionLogs).where(gte(actionLogs.createdAt, windowStart)),
      db.select().from(tasks).where(gte(tasks.createdAt, windowStart)),
      db.select().from(commandRuns).where(gte(commandRuns.createdAt, windowStart)),
    ]);

    const userToolVectors = new Map<string, Map<string, number>>();
    const userHourVectors = new Map<string, number[]>();
    const allTools = new Set<string>();
    const toolUserCount = new Map<string, Set<string>>();
    const toolTotalCount = new Map<string, number>();
    const actionTypeCounts = new Map<string, number>();

    for (const action of recentActions) {
      const uid = action.userId || "system";
      const tool = action.toolName || action.actionType || "unknown";

      if (!userToolVectors.has(uid)) userToolVectors.set(uid, new Map());
      const toolMap = userToolVectors.get(uid)!;
      toolMap.set(tool, (toolMap.get(tool) || 0) + 1);

      if (!userHourVectors.has(uid)) userHourVectors.set(uid, new Array(24).fill(0));
      if (action.createdAt) {
        userHourVectors.get(uid)![new Date(action.createdAt).getHours()]++;
      }

      allTools.add(tool);
      if (!toolUserCount.has(tool)) toolUserCount.set(tool, new Set());
      toolUserCount.get(tool)!.add(uid);
      toolTotalCount.set(tool, (toolTotalCount.get(tool) || 0) + 1);

      const at = action.actionType || "unknown";
      actionTypeCounts.set(at, (actionTypeCounts.get(at) || 0) + 1);
    }

    const userIds = Array.from(userToolVectors.keys());
    const memberCount = userIds.length;
    const totalActions = recentActions.length;

    let cohesion = 0;
    if (memberCount > 1) {
      const allToolsList = Array.from(allTools);
      const vectors = userIds.map(uid => {
        const toolMap = userToolVectors.get(uid)!;
        return allToolsList.map(t => toolMap.get(t) || 0);
      });

      let totalSim = 0;
      let pairCount = 0;
      for (let i = 0; i < vectors.length; i++) {
        for (let j = i + 1; j < vectors.length; j++) {
          const a = vectors[i];
          const b = vectors[j];
          let dot = 0, magA = 0, magB = 0;
          for (let k = 0; k < a.length; k++) {
            dot += a[k] * b[k];
            magA += a[k] * a[k];
            magB += b[k] * b[k];
          }
          const denom = Math.sqrt(magA) * Math.sqrt(magB);
          totalSim += denom > 0 ? dot / denom : 0;
          pairCount++;
        }
      }
      cohesion = pairCount > 0 ? Math.round((totalSim / pairCount) * 100) : 0;
    } else if (memberCount === 1) {
      cohesion = 100;
    }

    let synchrony = 0;
    if (memberCount > 1) {
      const hourVectors = userIds.map(uid => userHourVectors.get(uid) || new Array(24).fill(0));
      const peakHours = hourVectors.map(v => v.indexOf(Math.max(...v)));
      const hourDiffs: number[] = [];
      for (let i = 0; i < peakHours.length; i++) {
        for (let j = i + 1; j < peakHours.length; j++) {
          const diff = Math.abs(peakHours[i] - peakHours[j]);
          hourDiffs.push(Math.min(diff, 24 - diff));
        }
      }
      const avgDiff = hourDiffs.length > 0 ? hourDiffs.reduce((a, b) => a + b, 0) / hourDiffs.length : 0;
      synchrony = Math.round(Math.max(0, 100 - (avgDiff / 12) * 100));
    } else if (memberCount === 1) {
      synchrony = 100;
    }

    const diversity = allTools.size;

    const recentActionCount = recentActions.filter(a => a.createdAt && new Date(a.createdAt) >= recentStart).length;
    const priorActionCount = recentActions.filter(a => a.createdAt && new Date(a.createdAt) < recentStart).length;
    const recentRate = recentActionCount / 3;
    const priorRate = priorActionCount / Math.max(1, 11);
    const momentum = priorRate > 0 ? Math.round(((recentRate - priorRate) / priorRate) * 100) : (recentRate > 0 ? 100 : 0);

    let entropy = 0;
    if (totalActions > 0) {
      const totalTypeActions = Array.from(actionTypeCounts.values()).reduce((a, b) => a + b, 0);
      let rawEntropy = 0;
      for (const count of Array.from(actionTypeCounts.values())) {
        const p = count / totalTypeActions;
        if (p > 0) rawEntropy -= p * Math.log2(p);
      }
      const maxEntropy = actionTypeCounts.size > 1 ? Math.log2(actionTypeCounts.size) : 1;
      entropy = Math.round((rawEntropy / Math.max(0.001, maxEntropy)) * 100);
    }

    const health = Math.round(
      cohesion * 0.20 +
      synchrony * 0.15 +
      Math.min(100, diversity * 5) * 0.25 +
      Math.min(100, Math.max(0, 50 + momentum / 2)) * 0.20 +
      entropy * 0.20
    );

    const healthLevel = health >= 75 ? "OPTIMAL" : health >= 55 ? "GOOD" : health >= 35 ? "FAIR" : "POOR";

    const patterns: string[] = [];
    if (cohesion > 70) patterns.push("converging");
    if (cohesion < 30 && memberCount > 1) patterns.push("diverging");
    if (momentum > 20) patterns.push("accelerating");
    if (momentum < -20) patterns.push("decelerating");
    if (Math.abs(momentum) <= 20 && cohesion >= 30 && cohesion <= 70) patterns.push("stable");
    if (patterns.length === 0) patterns.push("stable");

    const topSwarmTools = Array.from(toolTotalCount.entries())
      .map(([name, count]) => ({
        name,
        users: toolUserCount.get(name)?.size || 0,
        count,
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);

    res.json({
      health,
      healthLevel,
      metrics: { cohesion, synchrony, diversity, momentum, entropy },
      patterns,
      memberCount,
      totalActions,
      topSwarmTools,
      generatedAt: now.toISOString(),
    });
  } catch (error) {
    slog(String(error), "superpowers", "error");
    res.status(500).json({ message: "Failed to compute swarm intelligence" });
  }
});

// ============ ADMIN SUPERPOWERS PHASE 3: EVOLUTION + KNOWLEDGE + HEALING ============

app.get("/api/admin/superpowers/evolution", isAuthenticated, async (req: any, res) => {
  try {
    if (!(await requireAdmin(req, res))) return;

    const [allEvolutions, recentActions] = await Promise.all([
      db.select().from(evolutionRecords).orderBy(desc(evolutionRecords.createdAt)).limit(100),
      db.select().from(actionLogs).orderBy(desc(actionLogs.createdAt)).limit(500),
    ]);

    const totalActions = recentActions.length;
    const successCount = recentActions.filter(a => a.status === "completed").length;
    const failCount = recentActions.filter(a => a.status === "failed" || a.status === "error").length;
    const currentSuccessRate = totalActions > 0 ? Math.round((successCount / totalActions) * 100) : 100;

    const currentGen = allEvolutions.length > 0 ? Math.max(...allEvolutions.map(e => e.generation)) : 0;

    const domainCounts: Record<string, number> = {};
    for (const e of allEvolutions) {
      domainCounts[e.domain] = (domainCounts[e.domain] || 0) + 1;
    }
    const topDomain = Object.entries(domainCounts).sort(([, a], [, b]) => b - a)[0]?.[0] || "general";

    const typeBreakdown: Record<string, number> = {};
    for (const e of allEvolutions) {
      typeBreakdown[e.type] = (typeBreakdown[e.type] || 0) + 1;
    }

    const timeline = allEvolutions.slice(0, 50).map(e => ({
      id: e.id,
      generation: e.generation,
      type: e.type,
      domain: e.domain,
      trigger: e.trigger,
      analysis: e.analysis,
      improvement: e.improvement,
      capabilityGain: e.capabilityGain,
      status: e.status,
      beforeMetrics: e.beforeMetrics,
      afterMetrics: e.afterMetrics,
      createdAt: e.createdAt,
    }));

    const genHistory: { gen: number; successRate: number; improvements: number; domain: string }[] = [];
    const genMap = new Map<number, typeof allEvolutions>();
    for (const e of allEvolutions) {
      if (!genMap.has(e.generation)) genMap.set(e.generation, []);
      genMap.get(e.generation)!.push(e);
    }
    for (const [gen, records] of Array.from(genMap.entries()).sort(([a], [b]) => a - b)) {
      const metrics = records[0].beforeMetrics as any;
      genHistory.push({
        gen,
        successRate: metrics?.successRate || 0,
        improvements: records.length,
        domain: records[0].domain,
      });
    }

    res.json({
      currentGeneration: currentGen,
      totalEvolutions: allEvolutions.length,
      currentSuccessRate,
      failCount,
      topDomain,
      typeBreakdown,
      timeline,
      genHistory,
      generatedAt: new Date().toISOString(),
    });
  } catch (error) {
    slog(String(error), "superpowers", "error");
    res.status(500).json({ message: "Failed to compute evolution data" });
  }
});

app.get("/api/admin/superpowers/knowledge-galaxy", isAuthenticated, async (req: any, res) => {
  try {
    if (!(await requireAdmin(req, res))) return;

    const allNodes = await db.select().from(knowledgeNodes).orderBy(desc(knowledgeNodes.createdAt)).limit(500);

    const totalNodes = allNodes.length;
    const totalConnections = allNodes.reduce((sum, n) => sum + (n.connections?.length || 0), 0);
    const avgConfidence = totalNodes > 0 ? Math.round(allNodes.reduce((s, n) => s + n.confidence, 0) / totalNodes) : 0;
    const totalAccesses = allNodes.reduce((s, n) => s + n.accessCount, 0);

    const categoryCounts: Record<string, number> = {};
    const sourceCounts: Record<string, number> = {};
    const tagCounts: Record<string, number> = {};
    for (const n of allNodes) {
      categoryCounts[n.category] = (categoryCounts[n.category] || 0) + 1;
      sourceCounts[n.source] = (sourceCounts[n.source] || 0) + 1;
      for (const tag of (n.tags || [])) {
        tagCounts[tag] = (tagCounts[tag] || 0) + 1;
      }
    }

    const topCategories = Object.entries(categoryCounts).sort(([, a], [, b]) => b - a).slice(0, 10)
      .map(([name, count]) => ({ name, count }));
    const topSources = Object.entries(sourceCounts).sort(([, a], [, b]) => b - a)
      .map(([name, count]) => ({ name, count }));
    const topTags = Object.entries(tagCounts).sort(([, a], [, b]) => b - a).slice(0, 20)
      .map(([name, count]) => ({ name, count }));

    const mostAccessed = [...allNodes].sort((a, b) => b.accessCount - a.accessCount).slice(0, 10)
      .map(n => ({ id: n.id, topic: n.topic, accessCount: n.accessCount, confidence: n.confidence }));
    const mostConnected = [...allNodes].sort((a, b) => (b.connections?.length || 0) - (a.connections?.length || 0)).slice(0, 10)
      .map(n => ({ id: n.id, topic: n.topic, connections: n.connections?.length || 0, confidence: n.confidence }));

    const starMap = allNodes.slice(0, 100).map(n => ({
      id: n.id,
      topic: n.topic,
      category: n.category,
      confidence: n.confidence,
      accessCount: n.accessCount,
      connections: n.connections || [],
      tags: n.tags || [],
      createdAt: n.createdAt,
    }));

    res.json({
      totalNodes,
      totalConnections,
      avgConfidence,
      totalAccesses,
      topCategories,
      topSources,
      topTags,
      mostAccessed,
      mostConnected,
      starMap,
      generatedAt: new Date().toISOString(),
    });
  } catch (error) {
    slog(String(error), "superpowers", "error");
    res.status(500).json({ message: "Failed to compute knowledge galaxy" });
  }
});

app.get("/api/admin/superpowers/healing-matrix", isAuthenticated, async (req: any, res) => {
  try {
    if (!(await requireAdmin(req, res))) return;

    const allHealing = await db.select().from(healingRecords).orderBy(desc(healingRecords.createdAt)).limit(500);

    const totalHealings = allHealing.length;
    const healedCount = allHealing.filter(h => h.outcome === "healed").length;
    const partialCount = allHealing.filter(h => h.outcome === "partial").length;
    const failedCount = allHealing.filter(h => h.outcome === "failed").length;
    const healRate = totalHealings > 0 ? Math.round((healedCount / totalHealings) * 100) : 100;
    const avgHealingTime = totalHealings > 0 ? Math.round(allHealing.reduce((s, h) => s + h.healingTimeMs, 0) / totalHealings) : 0;

    const errorTypes: Record<string, { total: number; healed: number }> = {};
    const strategyCounts: Record<string, { total: number; healed: number }> = {};
    for (const h of allHealing) {
      if (!errorTypes[h.errorType]) errorTypes[h.errorType] = { total: 0, healed: 0 };
      errorTypes[h.errorType].total++;
      if (h.outcome === "healed") errorTypes[h.errorType].healed++;

      if (!strategyCounts[h.strategy]) strategyCounts[h.strategy] = { total: 0, healed: 0 };
      strategyCounts[h.strategy].total++;
      if (h.outcome === "healed") strategyCounts[h.strategy].healed++;
    }

    const errorBreakdown = Object.entries(errorTypes)
      .sort(([, a], [, b]) => b.total - a.total)
      .map(([type, data]) => ({
        type,
        total: data.total,
        healed: data.healed,
        healRate: data.total > 0 ? Math.round((data.healed / data.total) * 100) : 0,
      }));

    const strategyBreakdown = Object.entries(strategyCounts)
      .sort(([, a], [, b]) => b.total - a.total)
      .map(([strategy, data]) => ({
        strategy,
        total: data.total,
        healed: data.healed,
        successRate: data.total > 0 ? Math.round((data.healed / data.total) * 100) : 0,
      }));

    const preventionRules = allHealing
      .filter(h => h.preventionRule && h.outcome === "healed")
      .map(h => ({ rule: h.preventionRule!, errorType: h.errorType, strategy: h.strategy }))
      .slice(0, 20);

    const timeline = allHealing.slice(0, 50).map(h => ({
      id: h.id,
      errorType: h.errorType,
      errorMessage: h.errorMessage.substring(0, 200),
      diagnosis: h.diagnosis.substring(0, 200),
      strategy: h.strategy,
      outcome: h.outcome,
      healingTimeMs: h.healingTimeMs,
      preventionRule: h.preventionRule,
      createdAt: h.createdAt,
    }));

    res.json({
      totalHealings,
      healedCount,
      partialCount,
      failedCount,
      healRate,
      avgHealingTime,
      errorBreakdown,
      strategyBreakdown,
      preventionRules,
      timeline,
      generatedAt: new Date().toISOString(),
    });
  } catch (error) {
    slog(String(error), "superpowers", "error");
    res.status(500).json({ message: "Failed to compute healing matrix" });
  }
});
}

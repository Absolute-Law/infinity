import type { Express } from "express";
import { storage } from "../storage";
import { verifyAuditChain, generateEvidenceMarkdown } from "./route-helpers";

export function registerAuditRoutes(app: Express) {
// === AUDIT LOGS ===

app.get("/api/audit-logs", async (req, res) => {
  const taskId = req.query.taskId as string | undefined;
  const logs = await storage.getAuditLogs(taskId);
  res.json(logs);
});

app.get("/api/audit-logs/export", async (_req, res) => {
  const logs = await storage.getAuditLogs();
  res.json({
    exportedAt: new Date().toISOString(),
    system: "Infinity - Intelligent Command Executor",
    totalEntries: logs.length,
    entries: logs,
  });
});

// === INVENTIONS DOWNLOAD ===
app.get("/api/inventions/download", async (_req, res) => {
  const archiver = (await import("archiver")).default;
  const path = await import("path");
  const fs = await import("fs");
  const inventionsDir = path.join(process.cwd(), "inventions");
  if (!fs.existsSync(inventionsDir)) {
    return res.status(404).json({ message: "Inventions folder not found" });
  }
  res.setHeader("Content-Type", "application/zip");
  res.setHeader("Content-Disposition", "attachment; filename=Infinity_Inventions.zip");
  const archive = archiver("zip", { zlib: { level: 9 } });
  archive.pipe(res);
  archive.directory(inventionsDir, "Infinity_Inventions");
  archive.finalize();
});

// === EVIDENCE PACK ===

app.get("/api/tasks/:id/evidence", async (req, res) => {
  const task = await storage.getTask(req.params.id);
  if (!task) return res.status(404).json({ message: "Task not found" });

  const plan = await storage.getExecutionPlanByTaskId(task.id);
  const taskApprovals = await storage.getApprovals(task.id);
  const runs = await storage.getCommandRuns(task.id);
  const logs = await storage.getAuditLogs(task.id);
  const taskIncidents = await storage.getIncidents(task.id);

  const format = req.query.format as string;

  const evidence = {
    exportedAt: new Date().toISOString(),
    system: "Infinity - Intelligent Command Executor",
    task,
    executionPlan: plan,
    approvals: taskApprovals,
    commandRuns: runs,
    auditTrail: logs,
    incidents: taskIncidents,
    integrityVerification: {
      taskChecksum: task.checksum,
      planChecksum: plan?.planChecksum,
      auditChainValid: verifyAuditChain(logs),
    },
  };

  if (format === "markdown") {
    const md = generateEvidenceMarkdown(evidence);
    res.setHeader("Content-Type", "text/markdown");
    res.send(md);
    return;
  }

  await storage.createAuditLog({
    taskId: task.id,
    actor: "user",
    action: "evidence.exported",
    details: `Evidence pack exported for task "${task.title}"`,
    severity: "info",
  });

  res.json(evidence);
});

}

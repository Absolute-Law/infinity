import { db } from "./db";
import { infinityJobs, executionSteps, executionReplays, agentLogs, qualityGates, riskReports, infinityAgents } from "@shared/schema";
import { eq, and, sql, asc } from "drizzle-orm";
import { infinityEngine } from "./infinity-engine";
import { createHash } from "crypto";
import * as fs from "fs";
import * as path from "path";

// ─────────────────────────────────────────────────────────────
// Workspace Filesystem
// ─────────────────────────────────────────────────────────────

const WORKSPACE_ROOT = path.join(process.cwd(), "workspaces");
const MAX_FILE_SIZE = 1024 * 1024;
const MAX_FILES_PER_WORKSPACE = 500;

const ALLOWED_EXTENSIONS = new Set([
  ".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs",
  ".py", ".go", ".rs", ".c", ".cpp", ".h", ".hpp",
  ".java", ".cs", ".php", ".rb", ".dart", ".lua",
  ".sh", ".bash", ".zsh", ".ps1",
  ".sql", ".graphql", ".prisma",
  ".html", ".css", ".scss", ".less", ".sass",
  ".json", ".yaml", ".yml", ".toml", ".ini", ".env",
  ".xml", ".csv", ".md", ".txt", ".rst",
  ".dockerfile", ".dockerignore", ".gitignore",
  ".lock", ".config", ".rc",
]);

function sanitizePath(filePath: string): string | null {
  const cleaned = filePath.replace(/\0/g, "").normalize("NFC");
  if (path.isAbsolute(cleaned)) return null;
  if (cleaned.includes("..")) return null;
  if (cleaned.includes("~")) return null;
  return cleaned;
}

function isExtensionAllowed(filePath: string): boolean {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === "") return true;
  return ALLOWED_EXTENSIONS.has(ext);
}

export function getWorkspacePath(projectId: string): string {
  return path.join(WORKSPACE_ROOT, projectId);
}

export function ensureWorkspace(projectId: string): string {
  const wsPath = getWorkspacePath(projectId);
  fs.mkdirSync(wsPath, { recursive: true });
  return wsPath;
}

export function writeWorkspaceFile(projectId: string, relativePath: string, content: string): boolean {
  const sanitized = sanitizePath(relativePath);
  if (!sanitized) {
    console.error(`[Workspace] Path traversal blocked: ${relativePath}`);
    return false;
  }
  if (!isExtensionAllowed(sanitized)) {
    console.error(`[Workspace] Extension not allowed: ${sanitized}`);
    return false;
  }
  if (content.length > MAX_FILE_SIZE) {
    console.error(`[Workspace] File too large: ${sanitized} (${content.length} bytes)`);
    return false;
  }

  const wsPath = ensureWorkspace(projectId);
  const fullPath = path.join(wsPath, sanitized);
  const fullResolved = path.resolve(fullPath);
  if (!fullResolved.startsWith(path.resolve(wsPath))) {
    console.error(`[Workspace] Path escape blocked: ${sanitized}`);
    return false;
  }

  fs.mkdirSync(path.dirname(fullPath), { recursive: true });
  fs.writeFileSync(fullPath, content, "utf-8");
  return true;
}

export function readWorkspaceFiles(projectId: string): { path: string; content: string }[] {
  const wsPath = getWorkspacePath(projectId);
  if (!fs.existsSync(wsPath)) return [];

  const files: { path: string; content: string }[] = [];
  const walk = (dir: string, prefix: string) => {
    if (files.length >= MAX_FILES_PER_WORKSPACE) return;
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      if (files.length >= MAX_FILES_PER_WORKSPACE) break;
      const relative = prefix ? `${prefix}/${entry.name}` : entry.name;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full, relative);
      } else {
        try {
          const content = fs.readFileSync(full, "utf-8");
          files.push({ path: relative, content: content.substring(0, 500) });
        } catch {}
      }
    }
  };
  walk(wsPath, "");
  return files;
}

export function readAllFiles(projectId: string): { path: string; content: string }[] {
  const wsPath = getWorkspacePath(projectId);
  if (!fs.existsSync(wsPath)) return [];

  const files: { path: string; content: string }[] = [];
  const walk = (dir: string, prefix: string) => {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      const relative = prefix ? `${prefix}/${entry.name}` : entry.name;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full, relative);
      } else {
        try {
          files.push({ path: relative, content: fs.readFileSync(full, "utf-8") });
        } catch {}
      }
    }
  };
  walk(wsPath, "");
  return files;
}

export function getWorkspaceSize(projectId: string): { fileCount: number; totalBytes: number } {
  const files = readAllFiles(projectId);
  const totalBytes = files.reduce((sum, f) => sum + f.content.length, 0);
  return { fileCount: files.length, totalBytes };
}

export function listFiles(projectId: string): string[] {
  const wsPath = getWorkspacePath(projectId);
  if (!fs.existsSync(wsPath)) return [];

  const files: string[] = [];
  const walk = (dir: string, prefix: string) => {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      const relative = prefix ? `${prefix}/${entry.name}` : entry.name;
      if (entry.isDirectory()) walk(path.join(dir, entry.name), relative);
      else files.push(relative);
    }
  };
  walk(wsPath, "");
  return files;
}

// ─────────────────────────────────────────────────────────────
// Replay Engine
// ─────────────────────────────────────────────────────────────

export async function createReplay(jobId: string, projectId: string, totalSteps: number): Promise<string> {
  const [replay] = await db.insert(executionReplays).values({
    jobId,
    projectId,
    totalSteps,
    status: "RUNNING",
  }).returning();

  const replayDir = path.join(getWorkspacePath(projectId), `replay-${replay.id}`);
  fs.mkdirSync(replayDir, { recursive: true });
  fs.writeFileSync(path.join(replayDir, "replay.log"), `[${new Date().toISOString()}] [executor] Replay started — job #${jobId}, project: ${projectId}\n`);

  return replay.id;
}

export function appendReplayLog(projectId: string, replayId: string, agent: string, message: string): void {
  const logPath = path.join(getWorkspacePath(projectId), `replay-${replayId}`, "replay.log");
  try {
    fs.appendFileSync(logPath, `[${new Date().toISOString()}] [${agent}] ${message}\n`);
  } catch {}
}

// ─────────────────────────────────────────────────────────────
// Infinity Worker — Dual Poll Architecture
// ─────────────────────────────────────────────────────────────

let workerRunning = false;
let workerInterval: NodeJS.Timeout | null = null;
const WORKER_ID = `worker-${Date.now().toString(36)}`;

export async function claimNextJob(): Promise<typeof infinityJobs.$inferSelect | null> {
  const [job] = await db
    .select()
    .from(infinityJobs)
    .where(eq(infinityJobs.status, "QUEUED"))
    .orderBy(asc(infinityJobs.createdAt))
    .limit(1);

  if (!job) return null;

  const [claimed] = await db
    .update(infinityJobs)
    .set({
      status: "PROCESSING",
      lockedBy: WORKER_ID,
      startedAt: new Date(),
      attempts: sql`${infinityJobs.attempts} + 1`,
      updatedAt: new Date(),
    })
    .where(and(eq(infinityJobs.id, job.id), eq(infinityJobs.status, "QUEUED")))
    .returning();

  return claimed || null;
}

export async function executeJob(
  job: typeof infinityJobs.$inferSelect,
  invokeAgent: (agentKey: string, model: string, systemPrompt: string, userPrompt: string) => Promise<string>
): Promise<void> {
  const projectId = job.projectId;

  ensureWorkspace(projectId);

  const replayId = await createReplay(job.id, projectId, 5);
  appendReplayLog(projectId, replayId, "executor", `Executor started — job #${job.id}, project: ${projectId}`);

  try {
    const result = await infinityEngine.executePipeline(projectId, job.instruction, async (agentKey, model, systemPrompt, userPrompt) => {
      appendReplayLog(projectId, replayId, agentKey, `Agent ${agentKey} started`);

      const stepStart = Date.now();
      const response = await invokeAgent(agentKey, model, systemPrompt, userPrompt);
      const duration = Date.now() - stepStart;

      appendReplayLog(projectId, replayId, agentKey, `Agent ${agentKey} completed in ${duration}ms`);

      try {
        await db.insert(agentLogs).values({
          agentId: agentKey,
          jobId: job.id,
          action: `execute_${agentKey}`,
          input: userPrompt.substring(0, 500),
          output: response.substring(0, 500),
          duration,
          success: true,
        });
      } catch {}

      if (agentKey === "coder") {
        try {
          const parsed = JSON.parse(response);
          if (Array.isArray(parsed.files)) {
            for (const file of parsed.files) {
              if (file.path && file.content) {
                const written = writeWorkspaceFile(projectId, file.path, file.content);
                if (written) {
                  appendReplayLog(projectId, replayId, "coder", `Wrote: ${file.path}`);
                }
              }
            }
          }
        } catch {}
      }

      if (agentKey === "planner") {
        try {
          const parsed = JSON.parse(response);
          if (parsed.plan) {
            writeWorkspaceFile(projectId, "plan.md", parsed.plan);
            appendReplayLog(projectId, replayId, "planner", `Plan: ${parsed.plan.substring(0, 100)}...`);
            if (Array.isArray(parsed.scaffold)) {
              appendReplayLog(projectId, replayId, "planner", `Scaffold: ${parsed.scaffold.length} files planned`);
            }
          }
        } catch {}
      }

      if (agentKey === "reviewer") {
        try {
          const parsed = JSON.parse(response);
          const reviewContent = `# Code Review\n\nApproved: ${parsed.approved}\nScore: ${parsed.score}/100\n\n## Issues\n${(parsed.issues || []).map((i: string) => `- ${i}`).join("\n")}\n`;
          writeWorkspaceFile(projectId, "review.md", reviewContent);
          appendReplayLog(projectId, replayId, "reviewer", `Review: ${parsed.approved ? "APPROVED" : "REJECTED"} (${parsed.score}/100)`);

          await db.insert(qualityGates).values({
            projectId,
            jobId: job.id,
            gateName: "CODE_REVIEW",
            gateType: "CODE_QUALITY",
            status: parsed.approved ? "PASS" : "FAIL",
            score: parsed.score || 0,
            details: { issues: parsed.issues || [] },
          });
        } catch {}
      }

      if (agentKey === "security") {
        try {
          const parsed = JSON.parse(response);
          const secContent = `# Security Report\n\nSecure: ${parsed.secure}\nRisk Score: ${parsed.riskScore}/100\n\n## Vulnerabilities\n${(parsed.vulnerabilities || []).map((v: string) => `- ${v}`).join("\n")}\n`;
          writeWorkspaceFile(projectId, "security-report.md", secContent);
          appendReplayLog(projectId, replayId, "security", `Security: risk ${parsed.riskScore}/100, vulns: ${(parsed.vulnerabilities || []).length}`);

          await db.insert(riskReports).values({
            projectId,
            jobId: job.id,
            totalRisks: (parsed.vulnerabilities || []).length,
            highRisks: 0,
            mediumRisks: 0,
            lowRisks: (parsed.vulnerabilities || []).length,
            overallScore: parsed.riskScore || 0,
            vulnerabilities: parsed.vulnerabilities || [],
            recommendations: [],
          });

          await db.insert(qualityGates).values({
            projectId,
            jobId: job.id,
            gateName: "SECURITY_SCAN",
            gateType: "SECURITY_SCAN",
            status: parsed.secure ? "PASS" : "FAIL",
            score: 100 - (parsed.riskScore || 0),
          });
        } catch {}
      }

      return response;
    });

    const summary = `# Execution Summary\n\nDecision: ${result.decision}\n\n${result.summary}\n\nFiles Written: ${result.filesWritten}\nQuality Score: ${result.qualityScore}/100\nRisk Score: ${result.riskScore}/100\nDuration: ${(result.duration / 1000).toFixed(1)}s\n`;
    writeWorkspaceFile(projectId, "execution-summary.md", summary);

    appendReplayLog(projectId, replayId, "executor", `Finished — ${result.decision.toUpperCase()}, workspace: ${listFiles(projectId).length} files`);

    await db.update(infinityJobs).set({
      status: result.decision === "done" ? "COMPLETED" : "FAILED",
      result: result as any,
      completedAt: new Date(),
      updatedAt: new Date(),
    }).where(eq(infinityJobs.id, job.id));

    await db.update(executionReplays).set({
      status: result.decision === "done" ? "COMPLETED" : "FAILED",
      completedSteps: 5,
      totalDuration: result.duration,
      completedAt: new Date(),
    }).where(and(eq(executionReplays.jobId, job.id)));

  } catch (err) {
    const errorMsg = (err as Error).message;
    appendReplayLog(projectId, replayId, "executor", `FATAL ERROR: ${errorMsg}`);

    if (job.attempts < job.maxAttempts) {
      await db.update(infinityJobs).set({
        status: "QUEUED",
        lockedBy: null,
        error: errorMsg,
        updatedAt: new Date(),
      }).where(eq(infinityJobs.id, job.id));
    } else {
      await db.update(infinityJobs).set({
        status: "FAILED",
        error: `Max retries exceeded: ${errorMsg}`,
        completedAt: new Date(),
        updatedAt: new Date(),
      }).where(eq(infinityJobs.id, job.id));
    }

    await db.update(executionReplays).set({
      status: "FAILED",
      completedAt: new Date(),
    }).where(eq(executionReplays.jobId, job.id));
  }
}

export function startWorker(
  invokeAgent: (agentKey: string, model: string, systemPrompt: string, userPrompt: string) => Promise<string>
): void {
  if (workerRunning) return;
  workerRunning = true;

  console.log(`[Infinity Worker] Started (${WORKER_ID}), polling every 2s`);

  workerInterval = setInterval(async () => {
    try {
      const job = await claimNextJob();
      if (job) {
        console.log(`[Infinity Worker] Claimed job ${job.id}: ${job.instruction.substring(0, 80)}...`);
        await executeJob(job, invokeAgent);
      }
    } catch (err) {
      console.error("[Infinity Worker] Poll error:", (err as Error).message);
    }
  }, 2000);
}

export function stopWorker(): void {
  if (workerInterval) {
    clearInterval(workerInterval);
    workerInterval = null;
  }
  workerRunning = false;
  console.log("[Infinity Worker] Stopped");
}

export function isWorkerRunning(): boolean {
  return workerRunning;
}

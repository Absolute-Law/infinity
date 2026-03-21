import type { TaskStep, RiskLevel } from "@shared/schema";
import { randomUUID, createHash } from "crypto";

export const HMAC_SECRET = process.env.SESSION_SECRET || (() => { console.warn("[SECURITY] SESSION_SECRET not set! Using random fallback."); return randomUUID() + randomUUID(); })();
export const TOKEN_TTL_SECONDS = 300;


export function computeObjectChecksum(obj: any): string {
  return createHash("sha256").update(JSON.stringify(obj)).digest("hex");
}

export function classifyRisk(score: number): RiskLevel {
  if (score >= 70) return "HIGH";
  if (score >= 40) return "MEDIUM";
  return "LOW";
}

export function verifyAuditChain(logs: any[]): boolean {
  if (logs.length === 0) return true;
  const sorted = [...logs].sort((a, b) =>
    new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
  );
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i].prevChecksum !== sorted[i - 1].checksum) {
      return false;
    }
  }
  return true;
}

export function generateEvidenceMarkdown(evidence: any): string {
  const { task, executionPlan, approvals: apprvls, commandRuns: runs, auditTrail, incidents: incs } = evidence;
  let md = `# Infinity Evidence Pack\n\n`;
  md += `**Exported:** ${evidence.exportedAt}\n\n`;
  md += `## Task: ${task.title}\n\n`;
  md += `- **ID:** ${task.id}\n`;
  md += `- **Status:** ${task.status}\n`;
  md += `- **Risk:** ${task.riskLevel} (${task.riskScore}/100)\n`;
  md += `- **Created:** ${task.createdAt}\n`;
  md += `- **Checksum:** \`${task.checksum || "N/A"}\`\n\n`;
  if (task.description) md += `**Description:** ${task.description}\n\n`;

  if (executionPlan) {
    md += `## Execution Plan\n\n`;
    md += `- **Plan Checksum:** \`${executionPlan.planChecksum || "N/A"}\`\n`;
    md += `- **Risk Score:** ${executionPlan.riskScore}/100 (${executionPlan.riskLevel})\n\n`;
    const steps = executionPlan.steps as any[] || [];
    if (steps.length > 0) {
      md += `### Steps\n\n`;
      steps.forEach((s: any, i: number) => {
        md += `${i + 1}. [${s.status}] ${s.description}${s.output ? ` - ${s.output}` : ""}\n`;
      });
      md += "\n";
    }
  }

  if (apprvls && apprvls.length > 0) {
    md += `## Approvals\n\n`;
    apprvls.forEach((a: any) => {
      md += `- **${a.phase}:** ${a.decision} by ${a.approverId} (${a.createdAt})${a.reason ? ` - "${a.reason}"` : ""}\n`;
    });
    md += "\n";
  }

  if (runs && runs.length > 0) {
    md += `## Command Runs\n\n`;
    runs.forEach((r: any) => {
      md += `- **Run ${r.id.slice(0, 8)}:** ${r.status}`;
      if (r.errorMessage) md += ` - ${r.errorMessage}`;
      md += "\n";
    });
    md += "\n";
  }

  if (incs && incs.length > 0) {
    md += `## Incidents\n\n`;
    incs.forEach((inc: any) => {
      md += `- **[${inc.type}]** ${inc.summary} (${inc.createdAt})\n`;
    });
    md += "\n";
  }

  md += `## Audit Trail (${auditTrail.length} entries)\n\n`;
  md += `**Chain Integrity:** ${evidence.integrityVerification.auditChainValid ? "VALID" : "BROKEN"}\n\n`;
  auditTrail.slice(0, 50).forEach((log: any) => {
    md += `- [${log.severity}] ${log.action}: ${log.details} (${log.createdAt})\n`;
  });
  if (auditTrail.length > 50) md += `\n... and ${auditTrail.length - 50} more entries\n`;

  return md;
}

export function generatePlanSteps(title: string, description: string): TaskStep[] {
  const lower = (title + " " + description).toLowerCase();
  const steps: TaskStep[] = [];

  if (lower.includes("api") || lower.includes("endpoint") || lower.includes("rest")) {
    steps.push(
      { id: randomUUID(), description: "Analyze API requirements and design endpoints", status: "pending" },
      { id: randomUUID(), description: "Define data models and schemas", status: "pending" },
      { id: randomUUID(), description: "Implement route handlers with validation", status: "pending" },
      { id: randomUUID(), description: "Add error handling and response formatting", status: "pending" },
      { id: randomUUID(), description: "Write integration tests", status: "pending" },
    );
  } else if (lower.includes("deploy") || lower.includes("production") || lower.includes("release")) {
    steps.push(
      { id: randomUUID(), description: "Run pre-deployment checks and test suite", status: "pending" },
      { id: randomUUID(), description: "Build production artifacts", status: "pending" },
      { id: randomUUID(), description: "Deploy to target environment", status: "pending" },
      { id: randomUUID(), description: "Run smoke tests and health checks", status: "pending" },
      { id: randomUUID(), description: "Update deployment records", status: "pending" },
    );
  } else if (lower.includes("database") || lower.includes("migration") || lower.includes("schema")) {
    steps.push(
      { id: randomUUID(), description: "Analyze current database schema", status: "pending" },
      { id: randomUUID(), description: "Generate migration scripts", status: "pending" },
      { id: randomUUID(), description: "Backup existing data", status: "pending" },
      { id: randomUUID(), description: "Apply schema changes", status: "pending" },
      { id: randomUUID(), description: "Verify data integrity", status: "pending" },
    );
  } else if (lower.includes("delete") || lower.includes("remove") || lower.includes("clean")) {
    steps.push(
      { id: randomUUID(), description: "Identify target resources for deletion", status: "pending" },
      { id: randomUUID(), description: "Create backup of resources to be deleted", status: "pending" },
      { id: randomUUID(), description: "Verify no active dependencies", status: "pending" },
      { id: randomUUID(), description: "Execute deletion with logging", status: "pending" },
      { id: randomUUID(), description: "Verify cleanup and update records", status: "pending" },
    );
  } else {
    steps.push(
      { id: randomUUID(), description: "Analyze task requirements", status: "pending" },
      { id: randomUUID(), description: "Design solution architecture", status: "pending" },
      { id: randomUUID(), description: "Implement core functionality", status: "pending" },
      { id: randomUUID(), description: "Validate and test output", status: "pending" },
      { id: randomUUID(), description: "Document results", status: "pending" },
    );
  }

  return steps;
}

export function assessRisk(title: string, description: string): number {
  const lower = (title + " " + description).toLowerCase();
  let risk = 5;

  if (lower.includes("delete") || lower.includes("drop") || lower.includes("remove")) risk += 30;
  if (lower.includes("production") || lower.includes("deploy") || lower.includes("release")) risk += 20;
  if (lower.includes("database") || lower.includes("migration")) risk += 20;
  if (lower.includes("security") || lower.includes("auth") || lower.includes("credential")) risk += 25;
  if (lower.includes("execute") || lower.includes("script") || lower.includes("command")) risk += 10;
  if (lower.includes("privilege") || lower.includes("escalat")) risk += 30;
  if (lower.includes("external") || lower.includes("dispatch")) risk += 15;
  if (lower.includes("config") || lower.includes("rewrite") || lower.includes("batch")) risk += 10;
  if (lower.includes("api") || lower.includes("build") || lower.includes("create")) risk += 5;
  if (lower.includes("test") || lower.includes("lint") || lower.includes("read")) risk -= 5;

  return Math.max(0, Math.min(risk, 100));
}

export function derivePermissions(title: string, description: string): string[] {
  const lower = (title + " " + description).toLowerCase();
  const perms: string[] = [];

  if (lower.includes("file") || lower.includes("read") || lower.includes("write")) {
    perms.push("fs:read", "fs:write");
  }
  if (lower.includes("api") || lower.includes("endpoint") || lower.includes("http")) {
    perms.push("network:http");
  }
  if (lower.includes("database") || lower.includes("sql") || lower.includes("migration")) {
    perms.push("db:read", "db:write");
  }
  if (lower.includes("deploy") || lower.includes("production")) {
    perms.push("deploy:production");
  }
  if (lower.includes("execute") || lower.includes("script") || lower.includes("command")) {
    perms.push("process:execute");
  }
  if (lower.includes("delete") || lower.includes("remove") || lower.includes("drop")) {
    perms.push("destructive:delete");
  }
  if (lower.includes("credential") || lower.includes("secret") || lower.includes("token")) {
    perms.push("credential:access");
  }
  if (lower.includes("email") || lower.includes("message") || lower.includes("notification")) {
    perms.push("messaging:send");
  }

  if (perms.length === 0) perms.push("general:execute");

  return Array.from(new Set(perms));
}

export function generateRollbackPlan(title: string): string {
  const lower = title.toLowerCase();
  if (lower.includes("deploy")) return "Revert to previous deployment version and restore service endpoints.";
  if (lower.includes("database") || lower.includes("migration")) return "Restore database from pre-migration backup snapshot.";
  if (lower.includes("delete") || lower.includes("remove")) return "Restore from backup or undo deletion using version history.";
  if (lower.includes("api")) return "Remove or disable new endpoints and revert to previous API version.";
  return "Revert changes using version control and restore previous state.";
}

export function runPolicyChecks(permissions: string[], enabledPolicies: any[]): boolean {
  for (const policy of enabledPolicies) {
    const rules = (policy.rules as string[]) || [];
    if (rules.length === 0) continue;

    if (policy.type === "denylist") {
      for (const perm of permissions) {
        if (rules.includes(perm)) return false;
      }
    }

    if (policy.type === "allowlist") {
      for (const perm of permissions) {
        const category = perm.split(":")[0];
        const hasMatch = rules.some((r: string) => r.startsWith(category + ":"));
        if (hasMatch && !rules.includes(perm)) return false;
      }
    }
  }
  return true;
}


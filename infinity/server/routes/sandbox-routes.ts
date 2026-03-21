import type { Express } from "express";
import { spawn } from "child_process";
import { mkdirSync, writeFileSync, unlinkSync } from "fs";
import { join } from "path";
import { randomUUID } from "crypto";
import { slog } from "../logger";
import { isAuthenticated, isApproved } from "../replit_integrations/auth";

const EXECUTION_TIMEOUT = 15000;
const MAX_OUTPUT_SIZE = 50000;
const MAX_CODE_SIZE = 50000;
const SANDBOX_DIR = "/tmp/sandbox";

const STRIPPED_ENV_KEYS = new Set([
  "AI_INTEGRATIONS_OPENROUTER_KEY", "OPENROUTER_API_KEY",
  "GROQ_API_KEY", "HF_API_KEY", "HUGGINGFACE_API_KEY",
  "CEREBRAS_API_KEY", "CHUTES_API_KEY", "SAMBANOVA_API_KEY",
  "LOCAL_AI_API_KEY", "HMAC_SECRET", "SESSION_SECRET",
  "DATABASE_URL", "PGHOST", "PGPASSWORD", "PGUSER", "PGDATABASE", "PGPORT",
  "REPL_ID", "REPL_SLUG", "REPL_OWNER", "REPLIT_DB_URL",
]);

const JS_BLOCKED_IMPORTS = [
  /require\s*\(\s*['"]child_process['"]\)/,
  /require\s*\(\s*['"]net['"]\)/,
  /require\s*\(\s*['"]http['"]\)/,
  /require\s*\(\s*['"]https['"]\)/,
  /require\s*\(\s*['"]dgram['"]\)/,
  /require\s*\(\s*['"]cluster['"]\)/,
  /require\s*\(\s*['"]worker_threads['"]\)/,
  /import\s*\(\s*['"]child_process['"]\)/,
  /import\s*\(\s*['"]net['"]\)/,
  /import\s*\(\s*['"]http['"]\)/,
  /import\s*\(\s*['"]https['"]\)/,
  /import\s+.*from\s+['"]child_process['"]/,
  /import\s+.*from\s+['"]net['"]/,
  /import\s+.*from\s+['"]http['"]/,
  /import\s+.*from\s+['"]https['"]/,
  /process\.env/,
  /process\.exit/,
  /process\.kill/,
  /globalThis\.__/,
];

const PYTHON_BLOCKED_IMPORTS = [
  /import\s+subprocess/,
  /from\s+subprocess/,
  /import\s+socket/,
  /from\s+socket/,
  /import\s+http/,
  /from\s+http/,
  /import\s+urllib/,
  /from\s+urllib/,
  /import\s+requests/,
  /from\s+requests/,
  /import\s+shutil/,
  /from\s+shutil/,
  /__import__/,
  /exec\s*\(/,
  /compile\s*\(/,
  /os\.system/,
  /os\.popen/,
  /os\.exec/,
  /os\.spawn/,
  /os\.environ/,
];

const BASH_ALLOWED_COMMANDS = new Set([
  "echo", "printf", "cat", "head", "tail", "wc", "sort", "uniq",
  "grep", "awk", "sed", "cut", "tr", "date", "cal", "bc", "expr",
  "seq", "yes", "true", "false", "test", "[", "[[",
  "ls", "pwd", "basename", "dirname", "realpath",
  "diff", "comm", "paste", "join", "tee", "xargs",
  "jq", "base64", "md5sum", "sha256sum",
]);

const BASH_BLOCKED_PATTERNS = [
  /rm\s/i,
  /mkfs/i,
  /dd\s/i,
  /chmod/i,
  /chown/i,
  /curl/i,
  /wget/i,
  /nc\b/i,
  /ncat/i,
  /socat/i,
  /sudo/i,
  /su\s/i,
  /chroot/i,
  /mount/i,
  /umount/i,
  /systemctl/i,
  /service\s/i,
  /kill\b/i,
  /pkill/i,
  /killall/i,
  /shutdown/i,
  /reboot/i,
  /node\b/i,
  /python/i,
  /bash\b/i,
  /sh\b/i,
  /eval\b/i,
  /source\b/i,
  /\.\s/,
  /\/etc\//i,
  /\/proc\//i,
  /\/sys\//i,
  /\/home\//i,
  /\/root\//i,
  /\/var\//i,
  /\/tmp\/(?!sandbox)/i,
  />\s*\//,
  /\.\.\//,
  /\.\.$/,
  /\|\s*bash/i,
  /\|\s*sh\b/i,
];

function getSafeEnv(): Record<string, string> {
  const safe: Record<string, string> = {};
  for (const [key, val] of Object.entries(process.env)) {
    if (!val) continue;
    if (STRIPPED_ENV_KEYS.has(key)) continue;
    const upper = key.toUpperCase();
    if (upper.startsWith("AI_INTEGRATIONS_")) continue;
    if (upper.startsWith("REPLIT_")) continue;
    if (upper.startsWith("REPL_")) continue;
    if (upper.startsWith("PG")) continue;
    if (upper.includes("SECRET") || upper.includes("API_KEY") || upper.includes("TOKEN")) continue;
    safe[key] = val;
  }
  safe["NODE_NO_WARNINGS"] = "1";
  safe["HOME"] = SANDBOX_DIR;
  safe["TMPDIR"] = SANDBOX_DIR;
  return safe;
}

function ensureSandboxDir() {
  try { mkdirSync(SANDBOX_DIR, { recursive: true }); } catch {}
}

function validateBashCode(code: string): string | null {
  for (const pattern of BASH_BLOCKED_PATTERNS) {
    if (pattern.test(code)) {
      return `Blocked pattern: ${pattern.source}`;
    }
  }

  const lines = code.split("\n").map(l => l.trim()).filter(l => l && !l.startsWith("#"));
  for (const line of lines) {
    const parts = line.split(/[|;&]/).map(p => p.trim()).filter(Boolean);
    for (const part of parts) {
      const cmd = part.split(/\s+/)[0].replace(/^[(\[{]*/, "");
      if (cmd && !BASH_ALLOWED_COMMANDS.has(cmd) && !cmd.startsWith("$") && !cmd.startsWith("\"") && !cmd.startsWith("'") && cmd !== "if" && cmd !== "then" && cmd !== "else" && cmd !== "fi" && cmd !== "for" && cmd !== "do" && cmd !== "done" && cmd !== "while" && cmd !== "until" && cmd !== "case" && cmd !== "esac" && cmd !== "in") {
        return `Command not allowed: ${cmd}. Only these commands are available: ${Array.from(BASH_ALLOWED_COMMANDS).join(", ")}`;
      }
    }
  }
  return null;
}

export function registerSandboxRoutes(app: Express) {
  app.post("/api/sandbox/run", isAuthenticated, isApproved, async (req, res) => {
    const { code, language } = req.body;
    const userId = (req as any).user?.claims?.sub || "anonymous";

    if (!code || typeof code !== "string") {
      return res.status(400).json({ error: "code is required" });
    }
    if (code.length > MAX_CODE_SIZE) {
      return res.status(400).json({ error: `Code exceeds maximum size of ${MAX_CODE_SIZE} characters` });
    }
    if (!language || !["javascript", "python", "bash"].includes(language)) {
      return res.status(400).json({ error: "language must be javascript, python, or bash" });
    }

    ensureSandboxDir();

    const fileId = randomUUID();
    let tempFile: string;
    let cmd: string;
    let args: string[];

    switch (language) {
      case "javascript": {
        for (const pattern of JS_BLOCKED_IMPORTS) {
          if (pattern.test(code)) {
            return res.status(403).json({ error: `Blocked: ${pattern.source.slice(0, 40)}` });
          }
        }
        tempFile = join(SANDBOX_DIR, `${fileId}.mjs`);
        writeFileSync(tempFile, code, "utf-8");
        cmd = "node";
        args = [
          "--experimental-permission",
          "--allow-fs-read=" + SANDBOX_DIR,
          "--allow-fs-write=" + SANDBOX_DIR,
          "--max-old-space-size=128",
          "--no-warnings",
          tempFile,
        ];
        break;
      }
      case "python": {
        for (const pattern of PYTHON_BLOCKED_IMPORTS) {
          if (pattern.test(code)) {
            return res.status(403).json({ error: `Blocked: ${pattern.source.slice(0, 40)}` });
          }
        }
        const pythonHarness = `
import builtins as _builtins
import os as _os

_SANDBOX = "/tmp/sandbox"
_original_open = _builtins.open

def _safe_open(file, mode='r', *args, **kwargs):
    path = _os.path.realpath(str(file))
    if not path.startswith(_SANDBOX):
        raise PermissionError(f"Access denied: file operations restricted to {_SANDBOX}")
    if any(c in str(mode) for c in ('w', 'a', 'x')) and not path.startswith(_SANDBOX):
        raise PermissionError(f"Write access denied outside sandbox")
    return _original_open(file, mode, *args, **kwargs)

_builtins.open = _safe_open

_blocked_os = ['system', 'popen', 'exec', 'execl', 'execle', 'execlp',
               'execv', 'execve', 'execvp', 'execvpe', 'spawn', 'spawnl',
               'spawnle', 'spawnlp', 'spawnlpe', 'spawnv', 'spawnve',
               'spawnvp', 'spawnvpe', 'fork', 'forkpty', 'kill', 'killpg',
               'listdir', 'scandir', 'walk', 'fwalk']
for _fn in _blocked_os:
    if hasattr(_os, _fn):
        setattr(_os, _fn, lambda *a, **k: (_ for _ in ()).throw(PermissionError("os." + _fn + " is disabled")))

_os.environ.clear()

del _builtins, _os, _original_open, _blocked_os, _SANDBOX
`;
        tempFile = join(SANDBOX_DIR, `${fileId}.py`);
        writeFileSync(tempFile, pythonHarness + "\n" + code, "utf-8");
        cmd = "python3";
        args = ["-I", "-u", tempFile];
        break;
      }
      case "bash": {
        const bashError = validateBashCode(code);
        if (bashError) {
          return res.status(403).json({ error: bashError });
        }
        tempFile = join(SANDBOX_DIR, `${fileId}.sh`);
        writeFileSync(tempFile, code, "utf-8");
        cmd = "bash";
        args = ["--restricted", "--norc", "--noprofile", tempFile];
        break;
      }
      default:
        return res.status(400).json({ error: "Unsupported language" });
    }

    slog(`Sandbox exec: ${language} by ${userId} (${code.length} chars)`, "sandbox", "info");

    try {
      const result = await executeCode(cmd, args);
      try { unlinkSync(tempFile); } catch {}
      res.json(result);
    } catch (err: any) {
      try { unlinkSync(tempFile); } catch {}
      slog(`Sandbox error: ${err.message}`, "sandbox", "error");
      res.status(500).json({ error: err.message || "Execution failed" });
    }
  });
}

function executeCode(cmd: string, args: string[]): Promise<{ output: string; error: string; exitCode: number; timedOut: boolean }> {
  return new Promise((resolve) => {
    let stdout = "";
    let stderr = "";
    let timedOut = false;

    const proc = spawn(cmd, args, {
      timeout: EXECUTION_TIMEOUT,
      env: getSafeEnv(),
      cwd: SANDBOX_DIR,
      stdio: ["ignore", "pipe", "pipe"],
    });

    proc.stdout?.on("data", (data: Buffer) => {
      if (stdout.length < MAX_OUTPUT_SIZE) stdout += data.toString();
    });

    proc.stderr?.on("data", (data: Buffer) => {
      if (stderr.length < MAX_OUTPUT_SIZE) stderr += data.toString();
    });

    const timer = setTimeout(() => {
      timedOut = true;
      if (!proc.killed) proc.kill("SIGKILL");
    }, EXECUTION_TIMEOUT);

    proc.on("close", (code) => {
      clearTimeout(timer);
      resolve({
        output: stdout.slice(0, MAX_OUTPUT_SIZE),
        error: stderr.slice(0, MAX_OUTPUT_SIZE),
        exitCode: code ?? 1,
        timedOut,
      });
    });

    proc.on("error", (err) => {
      clearTimeout(timer);
      resolve({ output: "", error: err.message, exitCode: 1, timedOut: false });
    });
  });
}

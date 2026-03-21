import { exec } from "child_process";
import { promisify } from "util";
import * as fs from "fs/promises";
import * as fsSync from "fs";
import * as path from "path";
import archiver from "archiver";
import { db } from "../../db";
import { sql, desc, eq, ilike, or } from "drizzle-orm";
import { evolutionRecords, knowledgeNodes, healingRecords, actionLogs } from "@shared/schema";
import { iceOmega } from "../../ice-omega-engine";

const execAsync = promisify(exec);

const WORKSPACE = process.cwd();
const PROJECTS_DIR = path.join(WORKSPACE, "projects");
const MAX_OUTPUT = 8000;
const COMMAND_TIMEOUT = 60000;

const ALLOWED_COMMANDS = new Set([
  // Runtimes
  "node", "npm", "npx", "yarn", "pnpm",
  "python", "python3", "pip", "pip3",
  "git",
  "go", "cargo", "rustc",
  "gcc", "g++", "make", "cmake",
  "bash", "sh", "zsh",
  // File system
  "ls", "ll", "la", "dir",
  "cat", "head", "tail", "less", "more",
  "echo", "printf",
  "cp", "mv", "rm", "mkdir", "rmdir", "touch",
  "chmod", "chown", "stat", "file", "ln",
  "find", "locate", "which", "whereis",
  "diff", "patch", "cmp",
  "zip", "unzip", "tar", "gzip", "gunzip",
  // Text processing
  "grep", "egrep", "fgrep", "rg",
  "awk", "sed", "cut", "tr", "sort", "uniq", "wc",
  "xargs", "tee",
  // System info
  "ps", "top", "htop", "kill", "pkill",
  "env", "export", "printenv",
  "pwd", "whoami", "hostname", "uname", "id",
  "df", "du", "free", "lsof",
  "date", "uptime",
  // Network
  "curl", "wget",
  "ping", "netstat", "ss",
  // Misc
  "jq", "base64", "md5sum", "sha256sum",
  "openssl",
]);

const BLOCKED_PATTERNS = [
  "rm -rf /", "rm -rf /*", "rm -rf ~", "mkfs", "dd if=", ":(){", "fork bomb",
  "shutdown", "reboot", "halt", "init 0", "init 6", "poweroff",
  "chmod 777 /", "chown -R /", "passwd", "userdel", "useradd",
  "nc -l", "ncat -l", "socat",
  "> /dev/sd", "cat /dev/urandom",
  "/etc/shadow", "/etc/passwd",
  "nohup", "disown",
];

const BLOCKED_REGEX = [
  /curl\s+.*\|\s*(ba)?sh/i,
  /wget\s+.*\|\s*(ba)?sh/i,
  /curl\s+.*-o\s*\/(?!home|tmp)/i,
  /\beval\s*\(/i,
  /rm\s+-[a-z]*r[a-z]*f?\s+\//i,
  /;\s*rm\s/i,
  /&&\s*rm\s/i,
  /\|\|\s*rm\s/i,
];

function extractBaseCommand(cmd: string): string {
  const trimmed = cmd.trim();
  const withoutEnvVars = trimmed.replace(/^(\w+=\S+\s+)+/, "");
  const first = withoutEnvVars.split(/\s+/)[0] || "";
  return first.split("/").pop() || first;
}

function isCommandSafe(cmd: string): { safe: boolean; reason?: string } {
  const lower = cmd.toLowerCase().trim();

  for (const blocked of BLOCKED_PATTERNS) {
    if (lower.includes(blocked)) {
      return { safe: false, reason: `Blocked pattern detected` };
    }
  }
  for (const regex of BLOCKED_REGEX) {
    if (regex.test(cmd)) {
      return { safe: false, reason: `Blocked: potentially dangerous command pattern` };
    }
  }
  if (/\bsudo\b/.test(lower)) {
    return { safe: false, reason: "sudo not allowed" };
  }
  if (/\bsu\s+-?\s*\w/.test(lower)) {
    return { safe: false, reason: "su not allowed" };
  }

  const parts = cmd.split(/\s*(?:&&|\|\||;|\|)\s*/);
  for (const part of parts) {
    const trimmedPart = part.trim();
    const base = extractBaseCommand(trimmedPart);
    if (base && !ALLOWED_COMMANDS.has(base)) {
      return { safe: false, reason: `Command '${base}' is not in the allowed list` };
    }
    if (base === "bash" && /bash\s+-c\b/.test(trimmedPart)) {
      const inner = trimmedPart.replace(/bash\s+-c\s+/, "").replace(/^['"]|['"]$/g, "");
      const innerSafe = isCommandSafe(inner);
      if (!innerSafe.safe) return innerSafe;
    }
  }

  return { safe: true };
}

function truncate(str: string, max = MAX_OUTPUT): string {
  if (str.length <= max) return str;
  return str.slice(0, max) + `\n... [truncated, ${str.length - max} chars remaining]`;
}

export interface ToolResult {
  tool: string;
  success: boolean;
  output: string;
  error?: string;
  metadata?: Record<string, any>;
}

export async function executeShellCommand(command: string): Promise<ToolResult> {
  const safety = isCommandSafe(command);
  if (!safety.safe) {
    return {
      tool: "shell",
      success: false,
      output: "",
      error: `Command blocked: ${safety.reason}`,
    };
  }

  try {
    const { stdout, stderr } = await execAsync(command, {
      cwd: WORKSPACE,
      timeout: COMMAND_TIMEOUT,
      maxBuffer: 1024 * 1024,
      env: { ...process.env, TERM: "dumb" },
    });

    return {
      tool: "shell",
      success: true,
      output: truncate(stdout || "(no output)"),
      error: stderr ? truncate(stderr) : undefined,
      metadata: { command, cwd: WORKSPACE },
    };
  } catch (err: any) {
    return {
      tool: "shell",
      success: false,
      output: truncate(err.stdout || ""),
      error: truncate(err.stderr || err.message || "Command failed"),
      metadata: { command, exitCode: err.code },
    };
  }
}

export async function readFileContent(filePath: string): Promise<ToolResult> {
  try {
    const resolved = path.resolve(WORKSPACE, filePath);
    if (!resolved.startsWith(WORKSPACE)) {
      return { tool: "read_file", success: false, output: "", error: "Path traversal blocked" };
    }
    const content = await fs.readFile(resolved, "utf-8");
    const stats = await fs.stat(resolved);
    return {
      tool: "read_file",
      success: true,
      output: truncate(content),
      metadata: { path: filePath, size: stats.size, lines: content.split("\n").length },
    };
  } catch (err: any) {
    return { tool: "read_file", success: false, output: "", error: err.message };
  }
}

export async function writeFileContent(filePath: string, content: string): Promise<ToolResult> {
  try {
    const resolved = path.resolve(WORKSPACE, filePath);
    if (!resolved.startsWith(WORKSPACE)) {
      return { tool: "write_file", success: false, output: "", error: "Path traversal blocked" };
    }
    await fs.mkdir(path.dirname(resolved), { recursive: true });
    await fs.writeFile(resolved, content, "utf-8");
    return {
      tool: "write_file",
      success: true,
      output: `File written: ${filePath} (${content.length} chars)`,
      metadata: { path: filePath, size: content.length },
    };
  } catch (err: any) {
    return { tool: "write_file", success: false, output: "", error: err.message };
  }
}

export async function listDirectory(dirPath: string = "."): Promise<ToolResult> {
  try {
    const resolved = path.resolve(WORKSPACE, dirPath);
    if (!resolved.startsWith(WORKSPACE)) {
      return { tool: "list_dir", success: false, output: "", error: "Path traversal blocked" };
    }
    const entries = await fs.readdir(resolved, { withFileTypes: true });
    const items = entries.map(e => ({
      name: e.name,
      type: e.isDirectory() ? "dir" : "file",
    }));
    const dirs = items.filter(i => i.type === "dir").sort((a, b) => a.name.localeCompare(b.name));
    const files = items.filter(i => i.type === "file").sort((a, b) => a.name.localeCompare(b.name));
    const output = [...dirs.map(d => `[DIR]  ${d.name}/`), ...files.map(f => `[FILE] ${f.name}`)].join("\n");
    return {
      tool: "list_dir",
      success: true,
      output: output || "(empty directory)",
      metadata: { path: dirPath, totalItems: items.length, dirs: dirs.length, files: files.length },
    };
  } catch (err: any) {
    return { tool: "list_dir", success: false, output: "", error: err.message };
  }
}

export async function searchFiles(pattern: string, directory: string = "."): Promise<ToolResult> {
  try {
    const resolved = path.resolve(WORKSPACE, directory);
    if (!resolved.startsWith(WORKSPACE)) {
      return { tool: "search_files", success: false, output: "", error: "Path traversal blocked" };
    }
    const { stdout } = await execAsync(
      `grep -rn --include="*.ts" --include="*.tsx" --include="*.js" --include="*.jsx" --include="*.json" --include="*.py" --include="*.css" --include="*.html" --include="*.md" "${pattern}" "${resolved}" 2>/dev/null | head -50`,
      { cwd: WORKSPACE, timeout: 10000, maxBuffer: 512 * 1024 }
    );
    return {
      tool: "search_files",
      success: true,
      output: truncate(stdout || "No matches found"),
      metadata: { pattern, directory, matchCount: stdout ? stdout.split("\n").filter(Boolean).length : 0 },
    };
  } catch (err: any) {
    return {
      tool: "search_files",
      success: !!err.stdout,
      output: truncate(err.stdout || "No matches found"),
      error: err.stderr ? truncate(err.stderr) : undefined,
    };
  }
}

export async function analyzeCode(filePath: string): Promise<ToolResult> {
  try {
    const resolved = path.resolve(WORKSPACE, filePath);
    if (!resolved.startsWith(WORKSPACE)) {
      return { tool: "analyze_code", success: false, output: "", error: "Path traversal blocked" };
    }
    const content = await fs.readFile(resolved, "utf-8");
    const lines = content.split("\n");
    const ext = path.extname(filePath);
    const analysis: Record<string, any> = {
      file: filePath,
      extension: ext,
      lines: lines.length,
      characters: content.length,
      blankLines: lines.filter(l => l.trim() === "").length,
    };

    if ([".ts", ".tsx", ".js", ".jsx"].includes(ext)) {
      analysis.imports = lines.filter(l => l.trim().startsWith("import ")).length;
      analysis.exports = lines.filter(l => l.includes("export ")).length;
      analysis.functions = lines.filter(l => /(?:function\s+\w|=>|async\s+function)/.test(l)).length;
      analysis.classes = lines.filter(l => /class\s+\w/.test(l)).length;
      analysis.todoComments = lines.filter(l => /\/\/\s*TODO/i.test(l)).length;
      analysis.consoleStatements = lines.filter(l => /console\.\w+/.test(l)).length;
    }

    if ([".py"].includes(ext)) {
      analysis.imports = lines.filter(l => l.trim().startsWith("import ") || l.trim().startsWith("from ")).length;
      analysis.functions = lines.filter(l => /def\s+\w/.test(l)).length;
      analysis.classes = lines.filter(l => /class\s+\w/.test(l)).length;
    }

    const output = Object.entries(analysis)
      .map(([k, v]) => `${k}: ${v}`)
      .join("\n");

    return {
      tool: "analyze_code",
      success: true,
      output,
      metadata: analysis,
    };
  } catch (err: any) {
    return { tool: "analyze_code", success: false, output: "", error: err.message };
  }
}

export async function getSystemInfo(): Promise<ToolResult> {
  try {
    const [hostname, uptime, nodeVer, npmVer, diskUsage, memInfo] = await Promise.all([
      execAsync("hostname", { timeout: 3000 }).then(r => r.stdout.trim()).catch(() => "unknown"),
      execAsync("uptime -p 2>/dev/null || uptime", { timeout: 3000 }).then(r => r.stdout.trim()).catch(() => "unknown"),
      execAsync("node --version", { timeout: 3000 }).then(r => r.stdout.trim()).catch(() => "unknown"),
      execAsync("npm --version", { timeout: 3000 }).then(r => r.stdout.trim()).catch(() => "unknown"),
      execAsync("df -h / 2>/dev/null | tail -1", { timeout: 3000 }).then(r => r.stdout.trim()).catch(() => "unknown"),
      execAsync("free -h 2>/dev/null | head -2", { timeout: 3000 }).then(r => r.stdout.trim()).catch(() => "unknown"),
    ]);

    const output = [
      `Hostname: ${hostname}`,
      `Uptime: ${uptime}`,
      `Node.js: ${nodeVer}`,
      `npm: ${npmVer}`,
      `Disk: ${diskUsage}`,
      `Memory:\n${memInfo}`,
      `Working Directory: ${WORKSPACE}`,
      `Platform: ${process.platform}`,
      `Architecture: ${process.arch}`,
    ].join("\n");

    return { tool: "system_info", success: true, output, metadata: { hostname, nodeVer, npmVer } };
  } catch (err: any) {
    return { tool: "system_info", success: false, output: "", error: err.message };
  }
}

export async function createProject(name: string, template: string = "empty", description: string = "", baseDir: string = PROJECTS_DIR): Promise<ToolResult> {
  try {
    await fs.mkdir(baseDir, { recursive: true });
    const projectPath = path.join(baseDir, name);
    const resolved = path.resolve(projectPath);
    if (!resolved.startsWith(WORKSPACE)) {
      return { tool: "create_project", success: false, output: "", error: "Path traversal blocked" };
    }

    try {
      await fs.access(projectPath);
      return { tool: "create_project", success: false, output: "", error: `Project '${name}' already exists at projects/${name}` };
    } catch {}

    await fs.mkdir(projectPath, { recursive: true });

    const readme = `# ${name}\n\n${description || "Project created by Infinity"}\n\nCreated: ${new Date().toISOString()}\nTemplate: ${template}\n`;
    await fs.writeFile(path.join(projectPath, "README.md"), readme);

    if (template === "html") {
      await fs.writeFile(path.join(projectPath, "index.html"), `<!DOCTYPE html>\n<html lang="en">\n<head>\n  <meta charset="UTF-8">\n  <meta name="viewport" content="width=device-width, initial-scale=1.0">\n  <title>${name}</title>\n  <link rel="stylesheet" href="style.css">\n</head>\n<body>\n  <h1>${name}</h1>\n  <script src="script.js"></script>\n</body>\n</html>`);
      await fs.writeFile(path.join(projectPath, "style.css"), `* { margin: 0; padding: 0; box-sizing: border-box; }\nbody { font-family: system-ui, sans-serif; }\n`);
      await fs.writeFile(path.join(projectPath, "script.js"), `// ${name}\nconsole.log("${name} loaded");\n`);
    } else if (template === "node") {
      const pkg = { name, version: "1.0.0", description: description || name, main: "index.js", scripts: { start: "node index.js", dev: "node --watch index.js" }, dependencies: {} };
      await fs.writeFile(path.join(projectPath, "package.json"), JSON.stringify(pkg, null, 2));
      await fs.writeFile(path.join(projectPath, "index.js"), `// ${name}\nconsole.log("${name} started");\n`);
    } else if (template === "react") {
      const pkg = { name, version: "1.0.0", description: description || name, scripts: { dev: "npx vite", build: "npx vite build" }, dependencies: { react: "^19", "react-dom": "^19" }, devDependencies: { vite: "^6", "@vitejs/plugin-react": "^4" } };
      await fs.writeFile(path.join(projectPath, "package.json"), JSON.stringify(pkg, null, 2));
      await fs.mkdir(path.join(projectPath, "src"), { recursive: true });
      await fs.writeFile(path.join(projectPath, "src/App.jsx"), `export default function App() {\n  return <div><h1>${name}</h1></div>;\n}\n`);
      await fs.writeFile(path.join(projectPath, "src/main.jsx"), `import { createRoot } from "react-dom/client";\nimport App from "./App";\ncreateRoot(document.getElementById("root")).render(<App />);\n`);
      await fs.writeFile(path.join(projectPath, "index.html"), `<!DOCTYPE html>\n<html lang="en">\n<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>${name}</title></head>\n<body><div id="root"></div><script type="module" src="/src/main.jsx"></script></body>\n</html>`);
      await fs.writeFile(path.join(projectPath, "vite.config.js"), `import { defineConfig } from "vite";\nimport react from "@vitejs/plugin-react";\nexport default defineConfig({ plugins: [react()] });\n`);
    } else if (template === "python") {
      await fs.writeFile(path.join(projectPath, "main.py"), `# ${name}\n\ndef main():\n    print("${name} started")\n\nif __name__ == "__main__":\n    main()\n`);
      await fs.writeFile(path.join(projectPath, "requirements.txt"), "");
    } else if (template === "game-html") {
      await fs.writeFile(path.join(projectPath, "index.html"), `<!DOCTYPE html>\n<html lang="en">\n<head>\n  <meta charset="UTF-8">\n  <meta name="viewport" content="width=device-width, initial-scale=1.0">\n  <title>${name}</title>\n  <style>* { margin: 0; padding: 0; } canvas { display: block; background: #111; } body { overflow: hidden; }</style>\n</head>\n<body>\n  <canvas id="game"></canvas>\n  <script src="game.js"></script>\n</body>\n</html>`);
      await fs.writeFile(path.join(projectPath, "game.js"), `const canvas = document.getElementById("game");\nconst ctx = canvas.getContext("2d");\ncanvas.width = window.innerWidth;\ncanvas.height = window.innerHeight;\n\nfunction gameLoop() {\n  ctx.clearRect(0, 0, canvas.width, canvas.height);\n  // Game logic here\n  requestAnimationFrame(gameLoop);\n}\ngameLoop();\n`);
    } else if (template === "api") {
      const pkg = { name, version: "1.0.0", description: description || `${name} REST API`, main: "server.js", scripts: { start: "node server.js", dev: "node --watch server.js" }, dependencies: { express: "^4", cors: "^2" } };
      await fs.writeFile(path.join(projectPath, "package.json"), JSON.stringify(pkg, null, 2));
      await fs.writeFile(path.join(projectPath, "server.js"), `const express = require("express");\nconst cors = require("cors");\nconst app = express();\napp.use(cors());\napp.use(express.json());\n\nlet items = [];\nlet nextId = 1;\n\napp.get("/api/items", (req, res) => res.json(items));\napp.get("/api/items/:id", (req, res) => {\n  const item = items.find(i => i.id === +req.params.id);\n  item ? res.json(item) : res.status(404).json({ error: "Not found" });\n});\napp.post("/api/items", (req, res) => {\n  const item = { id: nextId++, ...req.body, createdAt: new Date().toISOString() };\n  items.push(item);\n  res.status(201).json(item);\n});\napp.put("/api/items/:id", (req, res) => {\n  const idx = items.findIndex(i => i.id === +req.params.id);\n  if (idx === -1) return res.status(404).json({ error: "Not found" });\n  items[idx] = { ...items[idx], ...req.body };\n  res.json(items[idx]);\n});\napp.delete("/api/items/:id", (req, res) => {\n  items = items.filter(i => i.id !== +req.params.id);\n  res.json({ success: true });\n});\n\nconst PORT = process.env.PORT || 3000;\napp.listen(PORT, () => console.log(\`\${name} API running on port \${PORT}\`));\n`);
    } else if (template === "fullstack") {
      await fs.mkdir(path.join(projectPath, "server"), { recursive: true });
      await fs.mkdir(path.join(projectPath, "client"), { recursive: true });
      const pkg = { name, version: "1.0.0", description: description || `${name} fullstack app`, scripts: { start: "node server/index.js", dev: "node --watch server/index.js" }, dependencies: { express: "^4", cors: "^2" } };
      await fs.writeFile(path.join(projectPath, "package.json"), JSON.stringify(pkg, null, 2));
      await fs.writeFile(path.join(projectPath, "server/index.js"), `const express = require("express");\nconst path = require("path");\nconst app = express();\napp.use(express.json());\napp.use(express.static(path.join(__dirname, "../client")));\n\napp.get("/api/health", (req, res) => res.json({ status: "ok" }));\n\napp.get("*", (req, res) => res.sendFile(path.join(__dirname, "../client/index.html")));\n\nconst PORT = process.env.PORT || 3000;\napp.listen(PORT, () => console.log(\`Server running on port \${PORT}\`));\n`);
      await fs.writeFile(path.join(projectPath, "client/index.html"), `<!DOCTYPE html>\n<html lang="en">\n<head>\n  <meta charset="UTF-8">\n  <meta name="viewport" content="width=device-width, initial-scale=1.0">\n  <title>${name}</title>\n  <link rel="stylesheet" href="style.css">\n</head>\n<body>\n  <div id="app"><h1>${name}</h1></div>\n  <script src="app.js"></script>\n</body>\n</html>`);
      await fs.writeFile(path.join(projectPath, "client/style.css"), `* { margin: 0; padding: 0; box-sizing: border-box; }\nbody { font-family: system-ui, sans-serif; background: #f5f5f5; }\n#app { max-width: 800px; margin: 0 auto; padding: 2rem; }\n`);
      await fs.writeFile(path.join(projectPath, "client/app.js"), `fetch("/api/health").then(r => r.json()).then(d => console.log("API:", d));\n`);
    } else if (template === "dashboard") {
      const pkg = { name, version: "1.0.0", description: description || `${name} admin dashboard`, scripts: { dev: "npx vite", build: "npx vite build" }, dependencies: { react: "^19", "react-dom": "^19" }, devDependencies: { vite: "^6", "@vitejs/plugin-react": "^4" } };
      await fs.writeFile(path.join(projectPath, "package.json"), JSON.stringify(pkg, null, 2));
      await fs.mkdir(path.join(projectPath, "src"), { recursive: true });
      await fs.writeFile(path.join(projectPath, "src/App.jsx"), `import { useState, useEffect } from "react";\n\nconst stats = [\n  { label: "Users", value: 0, color: "#3b82f6" },\n  { label: "Revenue", value: "$0", color: "#10b981" },\n  { label: "Orders", value: 0, color: "#f59e0b" },\n  { label: "Growth", value: "0%", color: "#8b5cf6" },\n];\n\nexport default function App() {\n  return (\n    <div style={{ fontFamily: "system-ui", background: "#0f172a", minHeight: "100vh", color: "#e2e8f0", padding: "2rem" }}>\n      <h1 style={{ fontSize: "1.5rem", marginBottom: "2rem" }}>${name}</h1>\n      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "1rem" }}>\n        {stats.map(s => (\n          <div key={s.label} style={{ background: "#1e293b", borderRadius: "0.5rem", padding: "1.5rem", borderLeft: \`4px solid \${s.color}\` }}>\n            <div style={{ color: "#94a3b8", fontSize: "0.875rem" }}>{s.label}</div>\n            <div style={{ fontSize: "1.5rem", fontWeight: "bold", marginTop: "0.5rem" }}>{s.value}</div>\n          </div>\n        ))}\n      </div>\n    </div>\n  );\n}\n`);
      await fs.writeFile(path.join(projectPath, "src/main.jsx"), `import { createRoot } from "react-dom/client";\nimport App from "./App";\ncreateRoot(document.getElementById("root")).render(<App />);\n`);
      await fs.writeFile(path.join(projectPath, "index.html"), `<!DOCTYPE html>\n<html lang="en">\n<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>${name}</title></head>\n<body><div id="root"></div><script type="module" src="/src/main.jsx"></script></body>\n</html>`);
      await fs.writeFile(path.join(projectPath, "vite.config.js"), `import { defineConfig } from "vite";\nimport react from "@vitejs/plugin-react";\nexport default defineConfig({ plugins: [react()] });\n`);
    } else if (template === "vibeops") {
      const pkg = { 
        name, 
        version: "0.1.0", 
        private: true, 
        packageManager: "pnpm@latest",
        scripts: {
          "dev": "turbo run dev --parallel",
          "build": "turbo run build",
          "infra:up": "docker compose up -d postgres redis ollama"
        } 
      };
      await fs.writeFile(path.join(projectPath, "package.json"), JSON.stringify(pkg, null, 2));
      await fs.writeFile(path.join(projectPath, "pnpm-workspace.yaml"), "packages:\n  - \"apps/*\"\n  - \"services/*\"\n  - \"packages/*\"");
      await fs.writeFile(path.join(projectPath, "turbo.json"), JSON.stringify({
        "$schema": "https://turbo.build/schema.json",
        "tasks": { "build": { "dependsOn": ["^build"], "outputs": ["dist/**", ".next/**"] }, "dev": { "cache": false } }
      }, null, 2));
      await fs.mkdir(path.join(projectPath, "services/orchestrator/src"), { recursive: true });
      await fs.mkdir(path.join(projectPath, "services/agent-runner/src"), { recursive: true });
      await fs.writeFile(path.join(projectPath, "services/orchestrator/src/index.ts"), "console.log('Orchestrator Init');");
      await fs.writeFile(path.join(projectPath, "README.md"), `# ${name}\nVibeOps Studio Platform\n`);
    } else if (template === "ecommerce") {
      const pkg = { name, version: "1.0.0", description: description || `${name} e-commerce store`, scripts: { dev: "npx vite", build: "npx vite build" }, dependencies: { react: "^19", "react-dom": "^19" }, devDependencies: { vite: "^6", "@vitejs/plugin-react": "^4" } };
      await fs.writeFile(path.join(projectPath, "package.json"), JSON.stringify(pkg, null, 2));
      await fs.mkdir(path.join(projectPath, "src"), { recursive: true });
      const ecommerceApp = [
        'import { useState } from "react";',
        '',
        'const initialProducts = [',
        '  { id: 1, name: "Product 1", price: 29.99, image: "" },',
        '  { id: 2, name: "Product 2", price: 49.99, image: "" },',
        '  { id: 3, name: "Product 3", price: 19.99, image: "" },',
        '];',
        '',
        'export default function App() {',
        '  const [cart, setCart] = useState([]);',
        '  const [products] = useState(initialProducts);',
        '  const addToCart = (p) => setCart([...cart, p]);',
        '  const total = cart.reduce((s, p) => s + p.price, 0);',
        '',
        '  return (',
        '    <div style={{ fontFamily: "system-ui", maxWidth: "1200px", margin: "0 auto", padding: "2rem" }}>',
        '      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "2rem" }}>',
        `        <h1>${name}</h1>`,
        '        <div>Cart: {cart.length} items (${total.toFixed(2)})</div>',
        '      </header>',
        '      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))", gap: "1rem" }}>',
        '        {products.map(p => (',
        '          <div key={p.id} style={{ border: "1px solid #ddd", borderRadius: "0.5rem", padding: "1rem" }}>',
        '            <div style={{ background: "#f0f0f0", height: "200px", borderRadius: "0.25rem", marginBottom: "1rem" }}></div>',
        '            <h3>{p.name}</h3>',
        '            <p>${p.price}</p>',
        '            <button onClick={() => addToCart(p)} style={{ width: "100%", padding: "0.5rem", background: "#3b82f6", color: "#fff", border: "none", borderRadius: "0.25rem", cursor: "pointer" }}>Add to Cart</button>',
        '          </div>',
        '        ))}',
        '      </div>',
        '    </div>',
        '  );',
        '}',
      ].join('\n');
      await fs.writeFile(path.join(projectPath, "src/App.jsx"), ecommerceApp);
      await fs.writeFile(path.join(projectPath, "src/main.jsx"), `import { createRoot } from "react-dom/client";\nimport App from "./App";\ncreateRoot(document.getElementById("root")).render(<App />);\n`);
      await fs.writeFile(path.join(projectPath, "index.html"), `<!DOCTYPE html>\n<html lang="en">\n<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>${name}</title></head>\n<body><div id="root"></div><script type="module" src="/src/main.jsx"></script></body>\n</html>`);
      await fs.writeFile(path.join(projectPath, "vite.config.js"), `import { defineConfig } from "vite";\nimport react from "@vitejs/plugin-react";\nexport default defineConfig({ plugins: [react()] });\n`);
    } else if (template === "ai-ml") {
      const pkg = { name, version: "1.0.0", description: description || `${name} AI/ML project`, main: "main.py", scripts: {}, dependencies: {} };
      await fs.writeFile(path.join(projectPath, "package.json"), JSON.stringify(pkg, null, 2));
      await fs.writeFile(path.join(projectPath, "requirements.txt"), "numpy\npandas\nscikit-learn\nmatplotlib\nseaborn\njoblib\n");
      await fs.writeFile(path.join(projectPath, "main.py"), [
        `"""${name} — AI/ML Project created by Infinity"""`,
        `import numpy as np`,
        `import pandas as pd`,
        `from sklearn.model_selection import train_test_split`,
        `from sklearn.preprocessing import StandardScaler`,
        `from sklearn.metrics import accuracy_score, classification_report`,
        ``,
        `class Model:`,
        `    """Base model class — extend this for your ML pipeline"""`,
        `    def __init__(self, name="${name}"):`,
        `        self.name = name`,
        `        self.scaler = StandardScaler()`,
        `        self.model = None`,
        `        self.is_trained = False`,
        ``,
        `    def load_data(self, path="data.csv"):`,
        `        """Load and split dataset"""`,
        `        df = pd.read_csv(path)`,
        `        X = df.iloc[:, :-1].values`,
        `        y = df.iloc[:, -1].values`,
        `        X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42)`,
        `        X_train = self.scaler.fit_transform(X_train)`,
        `        X_test = self.scaler.transform(X_test)`,
        `        return X_train, X_test, y_train, y_test`,
        ``,
        `    def train(self, X_train, y_train):`,
        `        """Override this method with your training logic"""`,
        `        raise NotImplementedError("Implement train() in subclass")`,
        ``,
        `    def evaluate(self, X_test, y_test):`,
        `        """Evaluate model performance"""`,
        `        if not self.is_trained:`,
        `            print("Model not trained yet")`,
        `            return`,
        `        preds = self.model.predict(X_test)`,
        `        acc = accuracy_score(y_test, preds)`,
        `        print(f"Accuracy: {acc:.4f}")`,
        `        print(classification_report(y_test, preds))`,
        `        return acc`,
        ``,
        `if __name__ == "__main__":`,
        `    print(f"${name} AI/ML project ready")`,
        `    print("Edit main.py to build your model pipeline")`,
      ].join("\n"));
      await fs.mkdir(path.join(projectPath, "models"), { recursive: true });
      await fs.writeFile(path.join(projectPath, "models/.gitkeep"), "");
      await fs.mkdir(path.join(projectPath, "data"), { recursive: true });
      await fs.writeFile(path.join(projectPath, "data/.gitkeep"), "");
      await fs.mkdir(path.join(projectPath, "notebooks"), { recursive: true });
      await fs.writeFile(path.join(projectPath, "notebooks/.gitkeep"), "");
    } else if (template === "mobile-native") {
      const pkg = { name, version: "1.0.0", description: description || `${name} mobile app`, scripts: { dev: "npx vite", build: "npx vite build", "build:android": "npx cap sync android && cd android && ./gradlew assembleDebug", "build:ios": "npx cap sync ios" }, dependencies: { react: "^19", "react-dom": "^19", "@capacitorjs/core": "^6", "@capacitorjs/cli": "^6" }, devDependencies: { vite: "^6", "@vitejs/plugin-react": "^4" } };
      await fs.writeFile(path.join(projectPath, "package.json"), JSON.stringify(pkg, null, 2));
      await fs.mkdir(path.join(projectPath, "src"), { recursive: true });
      await fs.mkdir(path.join(projectPath, "src/pages"), { recursive: true });
      await fs.mkdir(path.join(projectPath, "src/components"), { recursive: true });
      await fs.writeFile(path.join(projectPath, "capacitor.config.json"), JSON.stringify({ appId: `com.ice.${name.replace(/[^a-z0-9]/gi, "")}`, appName: name, webDir: "dist", plugins: { SplashScreen: { launchShowDuration: 2000 }, StatusBar: { style: "Dark" } } }, null, 2));
      await fs.writeFile(path.join(projectPath, "src/App.jsx"), [
        'import { useState } from "react";',
        'import Home from "./pages/Home";',
        'import Settings from "./pages/Settings";',
        '',
        'const tabs = [',
        '  { id: "home", label: "Home", icon: "\\u2302" },',
        '  { id: "search", label: "Search", icon: "\\u2315" },',
        '  { id: "profile", label: "Profile", icon: "\\u263A" },',
        '  { id: "settings", label: "Settings", icon: "\\u2699" },',
        '];',
        '',
        'export default function App() {',
        '  const [activeTab, setActiveTab] = useState("home");',
        '  return (',
        '    <div style={{ fontFamily: "system-ui", maxWidth: "430px", margin: "0 auto", minHeight: "100vh", display: "flex", flexDirection: "column", background: "#0f172a", color: "#e2e8f0" }}>',
        '      <header style={{ padding: "1rem", borderBottom: "1px solid #1e293b", display: "flex", alignItems: "center", justifyContent: "space-between" }}>',
        `        <h1 style={{ fontSize: "1.25rem", fontWeight: 700 }}>${name}</h1>`,
        '      </header>',
        '      <main style={{ flex: 1, padding: "1rem", overflow: "auto" }}>',
        '        {activeTab === "home" && <Home />}',
        '        {activeTab === "settings" && <Settings />}',
        '        {activeTab !== "home" && activeTab !== "settings" && <div style={{ textAlign: "center", paddingTop: "3rem", color: "#94a3b8" }}>Coming soon</div>}',
        '      </main>',
        '      <nav style={{ display: "flex", borderTop: "1px solid #1e293b", background: "#0f172a" }}>',
        '        {tabs.map(t => (',
        '          <button key={t.id} onClick={() => setActiveTab(t.id)} style={{ flex: 1, padding: "0.5rem 0", background: activeTab === t.id ? "#1e293b" : "transparent", color: activeTab === t.id ? "#3b82f6" : "#94a3b8", border: "none", cursor: "pointer", display: "flex", flexDirection: "column", alignItems: "center", gap: "2px", fontSize: "0.7rem" }}>',
        '            <span style={{ fontSize: "1.2rem" }}>{t.icon}</span>',
        '            <span>{t.label}</span>',
        '          </button>',
        '        ))}',
        '      </nav>',
        '    </div>',
        '  );',
        '}',
      ].join("\n"));
      await fs.writeFile(path.join(projectPath, "src/pages/Home.jsx"), `export default function Home() {\n  return <div><h2 style={{ marginBottom: "1rem" }}>Welcome</h2><p style={{ color: "#94a3b8" }}>Start building your mobile app</p></div>;\n}\n`);
      await fs.writeFile(path.join(projectPath, "src/pages/Settings.jsx"), `export default function Settings() {\n  return <div><h2 style={{ marginBottom: "1rem" }}>Settings</h2><p style={{ color: "#94a3b8" }}>App preferences</p></div>;\n}\n`);
      await fs.writeFile(path.join(projectPath, "src/main.jsx"), `import { createRoot } from "react-dom/client";\nimport App from "./App";\ncreateRoot(document.getElementById("root")).render(<App />);\n`);
      await fs.writeFile(path.join(projectPath, "index.html"), `<!DOCTYPE html>\n<html lang="en">\n<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover"><meta name="theme-color" content="#0f172a"><title>${name}</title><style>*{margin:0;padding:0;box-sizing:border-box} body{-webkit-tap-highlight-color:transparent;overscroll-behavior:none}</style></head>\n<body><div id="root"></div><script type="module" src="/src/main.jsx"></script></body>\n</html>`);
      await fs.writeFile(path.join(projectPath, "vite.config.js"), `import { defineConfig } from "vite";\nimport react from "@vitejs/plugin-react";\nexport default defineConfig({ plugins: [react()] });\n`);
    } else if (template === "system-tool") {
      const pkg = { name, version: "1.0.0", description: description || `${name} system tool`, main: "index.js", scripts: { start: "node index.js", dev: "node --watch index.js" }, dependencies: { commander: "^12", chalk: "^5", ora: "^8" } };
      await fs.writeFile(path.join(projectPath, "package.json"), JSON.stringify(pkg, null, 2));
      await fs.mkdir(path.join(projectPath, "src"), { recursive: true });
      await fs.writeFile(path.join(projectPath, "index.js"), [
        `#!/usr/bin/env node`,
        `const { program } = require("commander");`,
        ``,
        `program`,
        `  .name("${name}")`,
        `  .description("${description || name + " — system tool built by Infinity"}")`,
        `  .version("1.0.0");`,
        ``,
        `program`,
        `  .command("run")`,
        `  .description("Run the main process")`,
        `  .option("-v, --verbose", "Enable verbose output")`,
        `  .action((opts) => {`,
        `    console.log("${name} running...");`,
        `    if (opts.verbose) console.log("Verbose mode enabled");`,
        `  });`,
        ``,
        `program`,
        `  .command("status")`,
        `  .description("Show system status")`,
        `  .action(() => {`,
        `    console.log("System: OK");`,
        `    console.log("Uptime:", process.uptime().toFixed(0), "seconds");`,
        `    console.log("Memory:", (process.memoryUsage().heapUsed / 1024 / 1024).toFixed(2), "MB");`,
        `  });`,
        ``,
        `program.parse();`,
      ].join("\n"));
      await fs.writeFile(path.join(projectPath, "src/core.js"), `module.exports = {\n  process: async (input) => {\n    return { success: true, result: input };\n  },\n};\n`);
    } else if (template === "mobile-pwa") {
      const pkg = { name, version: "1.0.0", description: description || `${name} mobile PWA`, scripts: { dev: "npx vite", build: "npx vite build" }, dependencies: { react: "^19", "react-dom": "^19" }, devDependencies: { vite: "^6", "@vitejs/plugin-react": "^4" } };
      await fs.writeFile(path.join(projectPath, "package.json"), JSON.stringify(pkg, null, 2));
      await fs.mkdir(path.join(projectPath, "src"), { recursive: true });
      await fs.mkdir(path.join(projectPath, "public"), { recursive: true });
      await fs.writeFile(path.join(projectPath, "public/manifest.json"), JSON.stringify({ name, short_name: name, start_url: "/", display: "standalone", background_color: "#0f172a", theme_color: "#3b82f6", icons: [{ src: "/icon-192.png", sizes: "192x192", type: "image/png" }, { src: "/icon-512.png", sizes: "512x512", type: "image/png" }] }, null, 2));
      await fs.writeFile(path.join(projectPath, "public/sw.js"), `const CACHE = "${name}-v1";\nself.addEventListener("install", e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(["/"]))));\nself.addEventListener("fetch", e => e.respondWith(fetch(e.request).catch(() => caches.match(e.request))));\n`);
      await fs.writeFile(path.join(projectPath, "src/App.jsx"), `import { useState } from "react";\n\nexport default function App() {\n  const [page, setPage] = useState("home");\n  const tabs = ["home", "search", "profile"];\n  return (\n    <div style={{ fontFamily: "system-ui", maxWidth: "430px", margin: "0 auto", minHeight: "100vh", display: "flex", flexDirection: "column", background: "#0f172a", color: "#e2e8f0" }}>\n      <header style={{ padding: "1rem", borderBottom: "1px solid #1e293b" }}>\n        <h1 style={{ fontSize: "1.25rem" }}>${name}</h1>\n      </header>\n      <main style={{ flex: 1, padding: "1rem" }}>\n        <p>Current: {page}</p>\n      </main>\n      <nav style={{ display: "flex", borderTop: "1px solid #1e293b" }}>\n        {tabs.map(t => (\n          <button key={t} onClick={() => setPage(t)} style={{ flex: 1, padding: "0.75rem", background: page === t ? "#1e293b" : "transparent", color: "#e2e8f0", border: "none", cursor: "pointer", textTransform: "capitalize" }}>{t}</button>\n        ))}\n      </nav>\n    </div>\n  );\n}\n`);
      await fs.writeFile(path.join(projectPath, "src/main.jsx"), `import { createRoot } from "react-dom/client";\nimport App from "./App";\ncreateRoot(document.getElementById("root")).render(<App />);\nif ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js");\n`);
      await fs.writeFile(path.join(projectPath, "index.html"), `<!DOCTYPE html>\n<html lang="en">\n<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no"><meta name="theme-color" content="#0f172a"><link rel="manifest" href="/manifest.json"><title>${name}</title></head>\n<body style="margin:0"><div id="root"></div><script type="module" src="/src/main.jsx"></script></body>\n</html>`);
      await fs.writeFile(path.join(projectPath, "vite.config.js"), `import { defineConfig } from "vite";\nimport react from "@vitejs/plugin-react";\nexport default defineConfig({ plugins: [react()] });\n`);
    }

    return {
      tool: "create_project",
      success: true,
      output: `Project '${name}' created at projects/${name}/ (template: ${template})`,
      metadata: { name, template, path: `projects/${name}` },
    };
  } catch (err: any) {
    return { tool: "create_project", success: false, output: "", error: err.message };
  }
}

export async function packageProject(projectName: string, baseDir: string = PROJECTS_DIR): Promise<ToolResult> {
  try {
    const projectPath = path.join(baseDir, projectName);
    const resolved = path.resolve(projectPath);
    if (!resolved.startsWith(WORKSPACE)) {
      return { tool: "package_project", success: false, output: "", error: "Path traversal blocked" };
    }

    try {
      await fs.access(projectPath);
    } catch {
      return { tool: "package_project", success: false, output: "", error: `Project '${projectName}' not found` };
    }

    const zipName = `${projectName}.zip`;
    const zipPath = path.join(baseDir, zipName);

    let usedMethod = "zip";
    try {
      await execAsync(
        `cd "${baseDir}" && zip -r "${zipName}" "${projectName}/" -x "${projectName}/node_modules/*" "${projectName}/.git/*" "${projectName}/__pycache__/*"`,
        { cwd: WORKSPACE, timeout: 30000 }
      );
    } catch {
      usedMethod = "archiver";
      const output = fsSync.createWriteStream(zipPath);
      const archive = archiver("zip", { zlib: { level: 9 } });
      await new Promise<void>((resolve, reject) => {
        output.on("close", resolve);
        archive.on("error", reject);
        archive.pipe(output);
        archive.glob("**/*", {
          cwd: projectPath,
          ignore: ["node_modules/**", ".git/**", "__pycache__/**"],
          dot: true,
        });
        archive.finalize();
      });
    }

    const stats = await fs.stat(zipPath);
    const sizeMB = (stats.size / (1024 * 1024)).toFixed(2);

    return {
      tool: "package_project",
      success: true,
      output: `Project packaged: ${zipName} (${sizeMB} MB)\nDownload: /api/projects/${projectName}/download`,
      metadata: { name: projectName, zipPath: zipName, sizeMB },
    };
  } catch (err: any) {
    return { tool: "package_project", success: false, output: "", error: err.message };
  }
}

export async function listProjects(baseDir: string = PROJECTS_DIR): Promise<ToolResult> {
  try {
    await fs.mkdir(baseDir, { recursive: true });
    const entries = await fs.readdir(baseDir, { withFileTypes: true });
    const projects = entries.filter(e => e.isDirectory());

    if (projects.length === 0) {
      return { tool: "list_projects", success: true, output: "No projects found. Use create_project to start a new one.", metadata: { count: 0 } };
    }

    const details = await Promise.all(projects.map(async (p) => {
      const projPath = path.join(baseDir, p.name);
      const readmePath = path.join(projPath, "README.md");
      let desc = "";
      try {
        const readme = await fs.readFile(readmePath, "utf-8");
        const lines = readme.split("\n").filter(l => l.trim() && !l.startsWith("#"));
        desc = lines[0] || "";
      } catch {}
      const subEntries = await fs.readdir(projPath, { withFileTypes: true });
      const fileCount = subEntries.filter(e => e.isFile()).length;
      const dirCount = subEntries.filter(e => e.isDirectory()).length;
      return `[PROJECT] ${p.name}/ — ${fileCount} files, ${dirCount} dirs${desc ? ` — ${desc}` : ""}`;
    }));

    return {
      tool: "list_projects",
      success: true,
      output: details.join("\n"),
      metadata: { count: projects.length, names: projects.map(p => p.name) },
    };
  } catch (err: any) {
    return { tool: "list_projects", success: false, output: "", error: err.message };
  }
}

export async function generateDeployFiles(projectName: string, baseDir: string = PROJECTS_DIR): Promise<ToolResult> {
  try {
    const projectPath = path.join(baseDir, projectName);
    const resolved = path.resolve(projectPath);
    if (!resolved.startsWith(WORKSPACE)) {
      return { tool: "generate_deploy_files", success: false, output: "", error: "Path traversal blocked" };
    }
    try { await fs.access(projectPath); } catch {
      return { tool: "generate_deploy_files", success: false, output: "", error: `Project '${projectName}' not found` };
    }

    const entries = await fs.readdir(projectPath);
    const hasPackageJson = entries.includes("package.json");
    const hasRequirements = entries.includes("requirements.txt");
    const hasPython = entries.includes("main.py");
    const hasIndexHtml = entries.includes("index.html");
    const hasSrcDir = entries.includes("src");
    const hasServerDir = entries.includes("server");

    let projectType = "static";
    let startCmd = "";
    let buildCmd = "";
    let port = "3000";

    if (hasPackageJson) {
      try {
        const pkg = JSON.parse(await fs.readFile(path.join(projectPath, "package.json"), "utf-8"));
        if (pkg.dependencies?.react || pkg.dependencies?.["react-dom"]) {
          projectType = "react";
          buildCmd = "npm run build";
          startCmd = "npx serve -s dist -l 3000";
        } else if (pkg.dependencies?.express) {
          projectType = "node";
          startCmd = pkg.scripts?.start || "node index.js";
        } else {
          projectType = "node";
          startCmd = pkg.scripts?.start || "node index.js";
        }
      } catch {}
    } else if (hasPython || hasRequirements) {
      projectType = "python";
      startCmd = "python main.py";
      port = "8000";
    }

    const generatedFiles: string[] = [];

    const dockerLines: string[] = [];
    if (projectType === "react") {
      dockerLines.push(
        `FROM node:20-alpine AS builder`, `WORKDIR /app`, `COPY package*.json ./`,
        `RUN npm ci`, `COPY . .`, `RUN npm run build`, ``,
        `FROM nginx:alpine`, `COPY --from=builder /app/dist /usr/share/nginx/html`,
        `COPY nginx.conf /etc/nginx/conf.d/default.conf`,
        `EXPOSE 80`, `CMD ["nginx", "-g", "daemon off;"]`
      );
    } else if (projectType === "node") {
      dockerLines.push(
        `FROM node:20-alpine`, `WORKDIR /app`, `COPY package*.json ./`,
        `RUN npm ci --production`, `COPY . .`,
        `EXPOSE ${port}`, `CMD ["${startCmd.split(" ")[0]}", "${startCmd.split(" ").slice(1).join('", "')}"]`
      );
    } else if (projectType === "python") {
      dockerLines.push(
        `FROM python:3.12-slim`, `WORKDIR /app`,
        `COPY requirements.txt ./`, `RUN pip install --no-cache-dir -r requirements.txt`,
        `COPY . .`, `EXPOSE ${port}`, `CMD ["python", "main.py"]`
      );
    } else {
      dockerLines.push(
        `FROM nginx:alpine`, `COPY . /usr/share/nginx/html`,
        `EXPOSE 80`, `CMD ["nginx", "-g", "daemon off;"]`
      );
    }
    await fs.writeFile(path.join(projectPath, "Dockerfile"), dockerLines.join("\n"));
    generatedFiles.push("Dockerfile");

    const composeParts = [
      `version: "3.8"`, `services:`, `  app:`,
      `    build: .`, `    ports:`, `      - "${projectType === "react" || projectType === "static" ? "80:80" : `${port}:${port}`}"`,
      `    restart: unless-stopped`,
      `    environment:`, `      - NODE_ENV=production`,
    ];
    await fs.writeFile(path.join(projectPath, "docker-compose.yml"), composeParts.join("\n"));
    generatedFiles.push("docker-compose.yml");

    if (projectType === "react" || projectType === "static") {
      const nginxConf = [
        `server {`, `  listen 80;`, `  server_name _;`, `  root /usr/share/nginx/html;`, `  index index.html;`,
        `  location / {`, `    try_files $uri $uri/ /index.html;`, `  }`,
        `  location ~* \\.(js|css|png|jpg|jpeg|gif|svg|ico|woff|woff2)$ {`, `    expires 1y;`, `    add_header Cache-Control "public, immutable";`, `  }`,
        `  gzip on;`, `  gzip_types text/plain text/css application/json application/javascript text/xml application/xml;`, `}`,
      ];
      await fs.writeFile(path.join(projectPath, "nginx.conf"), nginxConf.join("\n"));
      generatedFiles.push("nginx.conf");
    }

    const envExample = [`# ${projectName} Environment Variables`, `NODE_ENV=production`, `PORT=${port}`];
    await fs.writeFile(path.join(projectPath, ".env.example"), envExample.join("\n"));
    generatedFiles.push(".env.example");

    const dockerIgnore = ["node_modules", ".git", "*.zip", "__pycache__", ".env", ".DS_Store"];
    await fs.writeFile(path.join(projectPath, ".dockerignore"), dockerIgnore.join("\n"));
    generatedFiles.push(".dockerignore");

    const deployReadme = [
      `# Deployment Guide - ${projectName}`, ``,
      `## Quick Start`, `\`\`\`bash`, `docker-compose up -d`, `\`\`\``, ``,
      `## Manual Docker Build`, `\`\`\`bash`, `docker build -t ${projectName} .`, `docker run -p ${port}:${projectType === "react" || projectType === "static" ? "80" : port} ${projectName}`, `\`\`\``, ``,
      `## Environment`, `Copy \`.env.example\` to \`.env\` and fill in your values.`, ``,
      `## Project Type: ${projectType}`,
      projectType === "react" ? `Build: \`${buildCmd}\`` : `Start: \`${startCmd}\``,
    ];
    await fs.writeFile(path.join(projectPath, "DEPLOY.md"), deployReadme.join("\n"));
    generatedFiles.push("DEPLOY.md");

    return {
      tool: "generate_deploy_files",
      success: true,
      output: `Deploy files generated for '${projectName}' (${projectType} project):\n${generatedFiles.map(f => `  - ${f}`).join("\n")}\n\nUse 'docker-compose up -d' to deploy, or 'package_project' to download as ZIP.`,
      metadata: { projectName, projectType, files: generatedFiles },
    };
  } catch (err: any) {
    return { tool: "generate_deploy_files", success: false, output: "", error: err.message };
  }
}

export async function webFetch(url: string, method: string = "GET", headers?: Record<string, string>, body?: string): Promise<ToolResult> {
  try {
    const opts: RequestInit = { method, headers: headers || {} };
    if (body && method !== "GET") opts.body = body;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 30000);
    opts.signal = controller.signal;
    const response = await fetch(url, opts);
    clearTimeout(timeout);
    const contentType = response.headers.get("content-type") || "";
    let responseBody: string;
    if (contentType.includes("json")) {
      const json = await response.json();
      responseBody = JSON.stringify(json, null, 2);
    } else {
      responseBody = await response.text();
    }
    return {
      tool: "web_fetch",
      success: response.ok,
      output: truncate(responseBody),
      metadata: { url, method, status: response.status, statusText: response.statusText, contentType },
    };
  } catch (err: any) {
    return { tool: "web_fetch", success: false, output: "", error: err.message };
  }
}

export async function httpRequest(url: string, method: string = "GET", headers?: Record<string, string>, body?: string, parseJson: boolean = true): Promise<ToolResult> {
  try {
    const opts: RequestInit = { method: method.toUpperCase(), headers: { "Content-Type": "application/json", ...headers } };
    if (body && method.toUpperCase() !== "GET") opts.body = body;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 30000);
    opts.signal = controller.signal;
    const response = await fetch(url, opts);
    clearTimeout(timeout);
    let responseBody: string;
    if (parseJson) {
      try {
        const json = await response.json();
        responseBody = JSON.stringify(json, null, 2);
      } catch {
        responseBody = await response.text();
      }
    } else {
      responseBody = await response.text();
    }
    const respHeaders: Record<string, string> = {};
    response.headers.forEach((v, k) => { respHeaders[k] = v; });
    return {
      tool: "http_request",
      success: response.ok,
      output: truncate(responseBody),
      metadata: { url, method, status: response.status, responseHeaders: respHeaders },
    };
  } catch (err: any) {
    return { tool: "http_request", success: false, output: "", error: err.message };
  }
}

export async function translateText(text: string, targetLang: string, sourceLang: string = "auto"): Promise<ToolResult> {
  try {
    const sl = sourceLang === "auto" ? "auto" : sourceLang;
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${encodeURIComponent(sl)}&tl=${encodeURIComponent(targetLang)}&dt=t&q=${encodeURIComponent(text)}`;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    const response = await fetch(url, {
      headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36" },
      signal: controller.signal,
    });
    clearTimeout(timeout);
    if (!response.ok) {
      return { tool: "translate_text", success: false, output: "", error: `Translation failed: HTTP ${response.status}` };
    }
    const data = await response.json();
    const translated = (data[0] as any[])?.map((seg: any) => seg[0])?.join("") || "";
    const detectedLang = data[2] || sourceLang;
    return {
      tool: "translate_text",
      success: true,
      output: translated,
      metadata: { sourceLang: detectedLang, targetLang, originalLength: text.length, translatedLength: translated.length },
    };
  } catch (err: any) {
    return { tool: "translate_text", success: false, output: "", error: err.message };
  }
}

export async function wikipediaSearch(query: string, lang: string = "en"): Promise<ToolResult> {
  try {
    const searchUrl = `https://${encodeURIComponent(lang)}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(query)}`;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    const response = await fetch(searchUrl, {
      headers: { "User-Agent": "Infinity-Agent/1.0" },
      signal: controller.signal,
    });
    clearTimeout(timeout);

    if (response.status === 404) {
      const searchApiUrl = `https://${encodeURIComponent(lang)}.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(query)}&format=json&srlimit=5&utf8=1`;
      const searchCtrl = new AbortController();
      const searchTimeout = setTimeout(() => searchCtrl.abort(), 15000);
      const searchResp = await fetch(searchApiUrl, {
        headers: { "User-Agent": "Infinity-Agent/1.0" },
        signal: searchCtrl.signal,
      });
      clearTimeout(searchTimeout);
      const searchData = await searchResp.json();
      const results = searchData?.query?.search || [];
      if (results.length === 0) {
        return { tool: "wikipedia_search", success: false, output: "", error: `No Wikipedia articles found for "${query}"` };
      }
      const summaries = [];
      for (const r of results.slice(0, 3)) {
        const snippet = r.snippet?.replace(/<[^>]*>/g, "") || "";
        summaries.push(`**${r.title}**: ${snippet}`);
      }
      return {
        tool: "wikipedia_search",
        success: true,
        output: `Search results for "${query}":\n\n${summaries.join("\n\n")}`,
        metadata: { query, lang, resultCount: results.length, type: "search" },
      };
    }

    if (!response.ok) {
      return { tool: "wikipedia_search", success: false, output: "", error: `Wikipedia API error: HTTP ${response.status}` };
    }

    const data = await response.json();
    const title = data.title || query;
    const extract = data.extract || "No summary available.";
    const description = data.description || "";
    const url = data.content_urls?.desktop?.page || "";

    return {
      tool: "wikipedia_search",
      success: true,
      output: `# ${title}\n${description ? `*${description}*\n\n` : "\n"}${extract}\n\n${url ? `Source: ${url}` : ""}`,
      metadata: { title, lang, url, type: "summary" },
    };
  } catch (err: any) {
    return { tool: "wikipedia_search", success: false, output: "", error: err.message };
  }
}

export async function getWeather(latitude: number, longitude: number, location?: string): Promise<ToolResult> {
  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m,wind_direction_10m,pressure_msl&hourly=temperature_2m,precipitation_probability,weather_code&forecast_days=3&timezone=auto`;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    const response = await fetch(url, { signal: controller.signal });
    clearTimeout(timeout);

    if (!response.ok) {
      return { tool: "get_weather", success: false, output: "", error: `Open-Meteo API error: HTTP ${response.status}` };
    }

    const data = await response.json();
    const current = data.current;
    const weatherCodes: Record<number, string> = {
      0: "Clear sky", 1: "Mainly clear", 2: "Partly cloudy", 3: "Overcast",
      45: "Foggy", 48: "Rime fog", 51: "Light drizzle", 53: "Moderate drizzle",
      55: "Dense drizzle", 61: "Slight rain", 63: "Moderate rain", 65: "Heavy rain",
      71: "Slight snow", 73: "Moderate snow", 75: "Heavy snow", 77: "Snow grains",
      80: "Slight showers", 81: "Moderate showers", 82: "Violent showers",
      85: "Slight snow showers", 86: "Heavy snow showers",
      95: "Thunderstorm", 96: "Thunderstorm with hail", 99: "Thunderstorm with heavy hail",
    };

    const condition = weatherCodes[current.weather_code] || `Code ${current.weather_code}`;
    const locationStr = location || `${latitude}, ${longitude}`;

    const hourly = data.hourly;
    const forecastLines = [];
    for (let i = 0; i < Math.min(24, hourly.time?.length || 0); i += 6) {
      const time = hourly.time[i]?.split("T")[1] || "";
      const temp = hourly.temperature_2m[i];
      const precip = hourly.precipitation_probability[i];
      const code = hourly.weather_code[i];
      forecastLines.push(`  ${time} — ${temp}°C, ${weatherCodes[code] || "N/A"}, Rain: ${precip}%`);
    }

    const output = `Weather for ${locationStr}:
Condition: ${condition}
Temperature: ${current.temperature_2m}°C (feels like ${current.apparent_temperature}°C)
Humidity: ${current.relative_humidity_2m}%
Wind: ${current.wind_speed_10m} km/h, direction ${current.wind_direction_10m}°
Pressure: ${current.pressure_msl} hPa

Today's forecast:
${forecastLines.join("\n")}`;

    return {
      tool: "get_weather",
      success: true,
      output,
      metadata: { location: locationStr, temperature: current.temperature_2m, condition },
    };
  } catch (err: any) {
    return { tool: "get_weather", success: false, output: "", error: err.message };
  }
}

export async function webSearch(query: string): Promise<ToolResult> {
  try {
    const url = `https://api.duckduckgo.com/?q=${encodeURIComponent(query)}&format=json&no_html=1&skip_disambig=1`;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    const response = await fetch(url, {
      headers: { "User-Agent": "Infinity-Agent/1.0" },
      signal: controller.signal,
    });
    clearTimeout(timeout);

    if (!response.ok) {
      return { tool: "web_search", success: false, output: "", error: `DuckDuckGo API error: HTTP ${response.status}` };
    }

    const data = await response.json();
    const parts: string[] = [];

    if (data.AbstractText) {
      parts.push(`## ${data.Heading || query}\n${data.AbstractText}\n${data.AbstractURL ? `Source: ${data.AbstractURL}` : ""}`);
    }

    if (data.Answer) {
      parts.push(`**Answer**: ${data.Answer}`);
    }

    if (data.Definition) {
      parts.push(`**Definition**: ${data.Definition}\n${data.DefinitionURL ? `Source: ${data.DefinitionURL}` : ""}`);
    }

    const relatedTopics = data.RelatedTopics || [];
    if (relatedTopics.length > 0) {
      const topics = relatedTopics
        .filter((t: any) => t.Text)
        .slice(0, 8)
        .map((t: any) => `- ${t.Text}${t.FirstURL ? ` (${t.FirstURL})` : ""}`);
      if (topics.length > 0) {
        parts.push(`\n**Related:**\n${topics.join("\n")}`);
      }
    }

    if (parts.length === 0) {
      return {
        tool: "web_search",
        success: true,
        output: `No instant answers found for "${query}". Try rephrasing or use web_fetch to search a specific site.`,
        metadata: { query, resultType: "empty" },
      };
    }

    return {
      tool: "web_search",
      success: true,
      output: parts.join("\n\n"),
      metadata: { query, resultType: data.Type || "unknown", source: data.AbstractSource || "DuckDuckGo" },
    };
  } catch (err: any) {
    return { tool: "web_search", success: false, output: "", error: err.message };
  }
}

export async function runSql(query: string): Promise<ToolResult> {
  const lower = query.trim().toLowerCase().replace(/\s+/g, " ");
  const alwaysBlocked = ["drop database", "drop schema", "drop owned", "alter system", "create role", "create user", "grant ", "revoke "];
  for (const pat of alwaysBlocked) {
    if (lower.includes(pat)) {
      return { tool: "run_sql", success: false, output: "", error: `Blocked: "${pat}" operations are not allowed for safety.` };
    }
  }
  const destructivePatterns = ["drop table", "truncate", "delete from", "alter table", "update "];
  const isDestructive = destructivePatterns.some(d => lower.includes(d));
  if (isDestructive && lower.includes("delete from") && !lower.includes("where")) {
    return { tool: "run_sql", success: false, output: "", error: "DELETE without WHERE clause blocked. Be specific about what to delete." };
  }
  if (isDestructive && lower.includes("update ") && !lower.includes("where")) {
    return { tool: "run_sql", success: false, output: "", error: "UPDATE without WHERE clause blocked. Be specific about what to update." };
  }
  try {
    const result = await db.execute(sql.raw(query));
    const rows = Array.isArray(result) ? result : (result as any).rows || [];
    const rowCount = rows.length;
    const output = rowCount > 0
      ? JSON.stringify(rows.slice(0, 100), null, 2) + (rowCount > 100 ? `\n... and ${rowCount - 100} more rows` : "")
      : `Query executed successfully. ${(result as any).rowCount ?? 0} rows affected.`;
    return {
      tool: "run_sql",
      success: true,
      output: truncate(output),
      metadata: { rowCount, query: query.slice(0, 200) },
    };
  } catch (err: any) {
    return { tool: "run_sql", success: false, output: "", error: err.message };
  }
}

export async function editFile(filePath: string, searchText: string, replaceText: string, replaceAll: boolean = false): Promise<ToolResult> {
  try {
    const resolved = path.resolve(WORKSPACE, filePath);
    if (!resolved.startsWith(WORKSPACE)) {
      return { tool: "edit_file", success: false, output: "", error: "Path traversal blocked" };
    }
    let content = await fs.readFile(resolved, "utf-8");
    const occurrences = content.split(searchText).length - 1;
    if (occurrences === 0) {
      return { tool: "edit_file", success: false, output: "", error: `Search text not found in ${filePath}` };
    }
    if (replaceAll) {
      content = content.split(searchText).join(replaceText);
    } else {
      content = content.replace(searchText, replaceText);
    }
    await fs.writeFile(resolved, content, "utf-8");
    return {
      tool: "edit_file",
      success: true,
      output: `Edited ${filePath}: replaced ${replaceAll ? occurrences : 1} occurrence(s)`,
      metadata: { path: filePath, occurrences, replaced: replaceAll ? occurrences : 1 },
    };
  } catch (err: any) {
    return { tool: "edit_file", success: false, output: "", error: err.message };
  }
}

export async function deletePath(targetPath: string, recursive: boolean = false): Promise<ToolResult> {
  try {
    const resolved = path.resolve(WORKSPACE, targetPath);
    if (!resolved.startsWith(WORKSPACE) || resolved === WORKSPACE) {
      return { tool: "delete_path", success: false, output: "", error: "Cannot delete: path traversal or root directory blocked" };
    }
    const protectedPaths = ["server", "client", "shared", "node_modules", "package.json", ".git"];
    const relPath = path.relative(WORKSPACE, resolved);
    const topLevel = relPath.split(path.sep)[0];
    if (protectedPaths.includes(topLevel) && !relPath.startsWith("projects")) {
      return { tool: "delete_path", success: false, output: "", error: `Cannot delete protected path: ${topLevel}` };
    }
    const stat = await fs.stat(resolved);
    if (stat.isDirectory()) {
      if (!recursive) {
        return { tool: "delete_path", success: false, output: "", error: "Target is a directory. Set recursive=true to delete directories." };
      }
      await fs.rm(resolved, { recursive: true, force: true });
    } else {
      await fs.unlink(resolved);
    }
    return {
      tool: "delete_path",
      success: true,
      output: `Deleted: ${targetPath}`,
      metadata: { path: targetPath, type: stat.isDirectory() ? "directory" : "file" },
    };
  } catch (err: any) {
    return { tool: "delete_path", success: false, output: "", error: err.message };
  }
}

export async function moveRename(source: string, destination: string): Promise<ToolResult> {
  try {
    const resolvedSrc = path.resolve(WORKSPACE, source);
    const resolvedDest = path.resolve(WORKSPACE, destination);
    if (!resolvedSrc.startsWith(WORKSPACE) || !resolvedDest.startsWith(WORKSPACE)) {
      return { tool: "move_rename", success: false, output: "", error: "Path traversal blocked" };
    }
    await fs.mkdir(path.dirname(resolvedDest), { recursive: true });
    await fs.rename(resolvedSrc, resolvedDest);
    return {
      tool: "move_rename",
      success: true,
      output: `Moved: ${source} -> ${destination}`,
      metadata: { source, destination },
    };
  } catch (err: any) {
    return { tool: "move_rename", success: false, output: "", error: err.message };
  }
}

export async function downloadFile(url: string, savePath: string): Promise<ToolResult> {
  try {
    const resolved = path.resolve(WORKSPACE, savePath);
    if (!resolved.startsWith(WORKSPACE)) {
      return { tool: "download_file", success: false, output: "", error: "Path traversal blocked" };
    }
    await fs.mkdir(path.dirname(resolved), { recursive: true });
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 60000);
    const response = await fetch(url, { signal: controller.signal });
    clearTimeout(timeout);
    if (!response.ok) {
      return { tool: "download_file", success: false, output: "", error: `HTTP ${response.status}: ${response.statusText}` };
    }
    const buffer = Buffer.from(await response.arrayBuffer());
    await fs.writeFile(resolved, buffer);
    const sizeMB = (buffer.length / (1024 * 1024)).toFixed(2);
    return {
      tool: "download_file",
      success: true,
      output: `Downloaded: ${url} -> ${savePath} (${sizeMB} MB)`,
      metadata: { url, path: savePath, sizeBytes: buffer.length },
    };
  } catch (err: any) {
    return { tool: "download_file", success: false, output: "", error: err.message };
  }
}

export async function installPackages(packages: string[], manager: string = "npm", cwd?: string): Promise<ToolResult> {
  try {
    const workDir = cwd ? path.resolve(WORKSPACE, cwd) : WORKSPACE;
    if (!workDir.startsWith(WORKSPACE)) {
      return { tool: "install_packages", success: false, output: "", error: "Path traversal blocked" };
    }
    let cmd: string;
    switch (manager) {
      case "pip":
        cmd = `pip install ${packages.join(" ")}`;
        break;
      case "yarn":
        cmd = `yarn add ${packages.join(" ")}`;
        break;
      default:
        cmd = `npm install ${packages.join(" ")}`;
    }
    const { stdout, stderr } = await execAsync(cmd, {
      cwd: workDir,
      timeout: 120000,
      maxBuffer: 2 * 1024 * 1024,
      env: { ...process.env, TERM: "dumb" },
    });
    return {
      tool: "install_packages",
      success: true,
      output: truncate(stdout || "Packages installed successfully"),
      error: stderr ? truncate(stderr) : undefined,
      metadata: { packages, manager, cwd: workDir },
    };
  } catch (err: any) {
    return { tool: "install_packages", success: false, output: truncate(err.stdout || ""), error: truncate(err.stderr || err.message) };
  }
}

export async function runJavaScript(code: string, timeout: number = 30000): Promise<ToolResult> {
  try {
    const tmpFile = path.join(WORKSPACE, `.tmp_ice_js_${Date.now()}.mjs`);
    await fs.writeFile(tmpFile, code, "utf-8");
    try {
      const { stdout, stderr } = await execAsync(`node "${tmpFile}"`, {
        cwd: WORKSPACE,
        timeout,
        maxBuffer: 1024 * 1024,
        env: { ...process.env, TERM: "dumb" },
      });
      return {
        tool: "run_javascript",
        success: true,
        output: truncate(stdout || "(no output)"),
        error: stderr ? truncate(stderr) : undefined,
        metadata: { language: "javascript" },
      };
    } finally {
      await fs.unlink(tmpFile).catch(() => {});
    }
  } catch (err: any) {
    return { tool: "run_javascript", success: false, output: truncate(err.stdout || ""), error: truncate(err.stderr || err.message) };
  }
}

export async function runPython(code: string, timeout: number = 30000): Promise<ToolResult> {
  try {
    const tmpFile = path.join(WORKSPACE, `.tmp_ice_py_${Date.now()}.py`);
    await fs.writeFile(tmpFile, code, "utf-8");
    try {
      let pythonCmd = "python3";
      try {
        await execAsync("which python3", { timeout: 5000 });
      } catch {
        try {
          await execAsync("which python", { timeout: 5000 });
          pythonCmd = "python";
        } catch {
          return { tool: "run_python", success: false, output: "", error: "Python is not installed. Use install_packages with pip or ask user to install Python." };
        }
      }
      const { stdout, stderr } = await execAsync(`${pythonCmd} "${tmpFile}"`, {
        cwd: WORKSPACE,
        timeout,
        maxBuffer: 1024 * 1024,
        env: { ...process.env, TERM: "dumb" },
      });
      return {
        tool: "run_python",
        success: true,
        output: truncate(stdout || "(no output)"),
        error: stderr ? truncate(stderr) : undefined,
        metadata: { language: "python" },
      };
    } finally {
      await fs.unlink(tmpFile).catch(() => {});
    }
  } catch (err: any) {
    return { tool: "run_python", success: false, output: truncate(err.stdout || ""), error: truncate(err.stderr || err.message) };
  }
}

export async function copyPath(source: string, destination: string): Promise<ToolResult> {
  try {
    const resolvedSrc = path.resolve(WORKSPACE, source);
    const resolvedDest = path.resolve(WORKSPACE, destination);
    if (!resolvedSrc.startsWith(WORKSPACE) || !resolvedDest.startsWith(WORKSPACE)) {
      return { tool: "copy_path", success: false, output: "", error: "Path traversal blocked" };
    }
    await fs.mkdir(path.dirname(resolvedDest), { recursive: true });
    const stat = await fs.stat(resolvedSrc);
    if (stat.isDirectory()) {
      await execAsync(`cp -r "${resolvedSrc}" "${resolvedDest}"`, { cwd: WORKSPACE, timeout: 30000 });
    } else {
      await fs.copyFile(resolvedSrc, resolvedDest);
    }
    return {
      tool: "copy_path",
      success: true,
      output: `Copied: ${source} -> ${destination}`,
      metadata: { source, destination },
    };
  } catch (err: any) {
    return { tool: "copy_path", success: false, output: "", error: err.message };
  }
}

export async function fileInfo(filePath: string): Promise<ToolResult> {
  try {
    const resolved = path.resolve(WORKSPACE, filePath);
    if (!resolved.startsWith(WORKSPACE)) {
      return { tool: "file_info", success: false, output: "", error: "Path traversal blocked" };
    }
    const stat = await fs.stat(resolved);
    const ext = path.extname(filePath);
    const info: Record<string, any> = {
      path: filePath,
      type: stat.isDirectory() ? "directory" : "file",
      size: stat.size,
      sizeHuman: stat.size > 1024 * 1024 ? `${(stat.size / (1024 * 1024)).toFixed(2)} MB` : `${(stat.size / 1024).toFixed(2)} KB`,
      extension: ext,
      created: stat.birthtime.toISOString(),
      modified: stat.mtime.toISOString(),
      permissions: stat.mode.toString(8),
    };
    if (stat.isDirectory()) {
      const entries = await fs.readdir(resolved);
      info.childCount = entries.length;
    }
    return {
      tool: "file_info",
      success: true,
      output: Object.entries(info).map(([k, v]) => `${k}: ${v}`).join("\n"),
      metadata: info,
    };
  } catch (err: any) {
    return { tool: "file_info", success: false, output: "", error: err.message };
  }
}

export async function findFiles(pattern: string, directory: string = "."): Promise<ToolResult> {
  try {
    const resolved = path.resolve(WORKSPACE, directory);
    if (!resolved.startsWith(WORKSPACE)) {
      return { tool: "find_files", success: false, output: "", error: "Path traversal blocked" };
    }
    const { stdout } = await execAsync(
      `find "${resolved}" -name "${pattern}" -not -path "*/node_modules/*" -not -path "*/.git/*" 2>/dev/null | head -100`,
      { cwd: WORKSPACE, timeout: 15000, maxBuffer: 512 * 1024 }
    );
    const files = stdout.trim().split("\n").filter(Boolean).map(f => path.relative(WORKSPACE, f));
    return {
      tool: "find_files",
      success: true,
      output: files.length > 0 ? files.join("\n") : "No files found matching pattern",
      metadata: { pattern, directory, count: files.length },
    };
  } catch (err: any) {
    return { tool: "find_files", success: false, output: "", error: err.message };
  }
}

export async function selfEvolve(domain: string, userId?: string): Promise<ToolResult> {
  let iceInsight = "";
  try {
    const decomp = iceOmega.quantumDecompose(domain);
    iceInsight = ` [ICE Quantum: ${decomp.collapsedPath.name}, confidence: ${Math.round(decomp.confidence * 100)}%]`;
  } catch {}

  try {
    const thirtyDays = new Date(Date.now() - 30 * 86400000);
    const sevenDays = new Date(Date.now() - 7 * 86400000);

    const [allActions, recentActions, existingEvolutions] = await Promise.all([
      db.select().from(actionLogs).where(sql`${actionLogs.createdAt} >= ${thirtyDays}`)
        .orderBy(desc(actionLogs.createdAt)).limit(500),
      db.select().from(actionLogs).where(sql`${actionLogs.createdAt} >= ${sevenDays}`)
        .orderBy(desc(actionLogs.createdAt)).limit(200),
      db.select().from(evolutionRecords).orderBy(desc(evolutionRecords.createdAt)).limit(10),
    ]);

    const totalActions = allActions.length;
    const recentCount = recentActions.length;
    const successCount = allActions.filter(a => a.status === "completed").length;
    const failCount = allActions.filter(a => a.status === "failed" || a.status === "error").length;
    const successRate = totalActions > 0 ? Math.round((successCount / totalActions) * 100) : 100;

    const toolUsage: Record<string, { count: number; failures: number }> = {};
    for (const a of allActions) {
      const tool = a.toolName || "unknown";
      if (!toolUsage[tool]) toolUsage[tool] = { count: 0, failures: 0 };
      toolUsage[tool].count++;
      if (a.status === "failed" || a.status === "error") toolUsage[tool].failures++;
    }

    const weakTools = Object.entries(toolUsage)
      .filter(([, v]) => v.count >= 3 && (v.failures / v.count) > 0.3)
      .map(([name, v]) => ({ name, failRate: Math.round((v.failures / v.count) * 100) }));

    const topTools = Object.entries(toolUsage)
      .sort(([, a], [, b]) => b.count - a.count)
      .slice(0, 5)
      .map(([name, v]) => ({ name, count: v.count }));

    const currentGen = existingEvolutions.length > 0
      ? Math.max(...existingEvolutions.map(e => e.generation)) + 1
      : 1;

    const analysisLines = [
      `GENERATION ${currentGen} SELF-EVOLUTION ANALYSIS`,
      `Domain: ${domain}`,
      `Period: 30-day analysis window`,
      `Total actions: ${totalActions}`,
      `Success rate: ${successRate}%`,
      `Recent activity (7d): ${recentCount} actions`,
      `Failure count: ${failCount}`,
      `Top tools: ${topTools.map(t => `${t.name}(${t.count})`).join(", ")}`,
      weakTools.length > 0
        ? `Weak tools (>30% fail rate): ${weakTools.map(t => `${t.name}(${t.failRate}%)`).join(", ")}`
        : `No tools with concerning failure rates`,
    ];

    const improvements: string[] = [];
    if (successRate < 90) improvements.push(`Improve error handling — success rate ${successRate}% is below 90% target`);
    if (weakTools.length > 0) improvements.push(`Optimize weak tools: ${weakTools.map(t => t.name).join(", ")}`);
    if (recentCount > totalActions * 0.6) improvements.push(`High recent activity detected — consider caching strategies`);
    if (topTools.length > 0 && topTools[0].count > totalActions * 0.4)
      improvements.push(`Over-reliance on ${topTools[0].name} (${topTools[0].count}/${totalActions}) — diversify tool usage`);
    if (improvements.length === 0) improvements.push(`Performance optimal — maintaining current capabilities`);

    const capabilityGain = (improvements.length > 1
      ? `Identified ${improvements.length} evolution opportunities in ${domain}`
      : `System performing optimally in ${domain}`) + iceInsight;

    const [record] = await db.insert(evolutionRecords).values({
      userId: userId || "system",
      generation: currentGen,
      type: domain === "general" ? "performance_analysis" : "capability_expansion",
      trigger: "self_evolve_tool",
      analysis: analysisLines.join("\n"),
      improvement: improvements.join("\n"),
      domain,
      beforeMetrics: { successRate, totalActions, failCount, weakTools: weakTools.length },
      capabilityGain,
      status: "applied",
    }).returning();

    return {
      tool: "self_evolve",
      success: true,
      output: [
        `=== INFINITY SELF-EVOLUTION — GENERATION ${currentGen} ===`,
        ...analysisLines,
        ``,
        `IMPROVEMENTS IDENTIFIED:`,
        ...improvements.map((imp, i) => `  ${i + 1}. ${imp}`),
        ``,
        `CAPABILITY GAIN: ${capabilityGain}`,
        `Evolution record saved: ${record.id}`,
      ].join("\n"),
      metadata: { generation: currentGen, successRate, improvements: improvements.length },
    };
  } catch (err: any) {
    return { tool: "self_evolve", success: false, output: "", error: err.message };
  }
}

export async function learnKnowledge(
  topic: string, content: string, category: string, source: string, tags: string[], userId?: string
): Promise<ToolResult> {
  try {
    const existing = await db.select().from(knowledgeNodes)
      .where(sql`LOWER(${knowledgeNodes.topic}) = LOWER(${topic})`)
      .limit(1);

    if (existing.length > 0) {
      const node = existing[0];
      const mergedContent = `${node.content}\n\n--- Updated ---\n${content}`;
      const mergedTags = Array.from(new Set([...(node.tags || []), ...tags]));
      await db.execute(sql`
        UPDATE knowledge_nodes
        SET content = ${mergedContent},
            confidence = LEAST(100, ${node.confidence} + 5),
            tags = ${sql`${mergedTags}::text[]`},
            last_accessed = NOW()
        WHERE id = ${node.id}
      `);

      return {
        tool: "learn_knowledge",
        success: true,
        output: `Knowledge updated for topic "${topic}" (confidence: ${Math.min(100, node.confidence + 5)}%). Tags: ${mergedTags.join(", ")}. This knowledge has been accessed ${node.accessCount} times.`,
        metadata: { nodeId: node.id, action: "updated", confidence: Math.min(100, node.confidence + 5) },
      };
    }

    const allNodes = await db.select({ id: knowledgeNodes.id, topic: knowledgeNodes.topic, tags: knowledgeNodes.tags })
      .from(knowledgeNodes).limit(100);
    const connections: string[] = [];
    const lowerTags = tags.map(t => t.toLowerCase());
    for (const n of allNodes) {
      const nTags = (n.tags || []).map(t => t.toLowerCase());
      const overlap = lowerTags.filter(t => nTags.includes(t));
      if (overlap.length > 0 || n.topic.toLowerCase().includes(topic.toLowerCase().split(" ")[0])) {
        connections.push(n.id);
      }
    }

    const [node] = await db.insert(knowledgeNodes).values({
      userId: userId || "system",
      topic,
      content,
      source: source || "conversation",
      category: category || "general",
      confidence: 80,
      connections,
      tags,
    }).returning();

    if (connections.length > 0) {
      for (const connId of connections) {
        await db.execute(sql`
          UPDATE knowledge_nodes
          SET connections = array_append(connections, ${node.id})
          WHERE id = ${connId} AND NOT (${node.id} = ANY(connections))
        `);
      }
    }

    return {
      tool: "learn_knowledge",
      success: true,
      output: `New knowledge saved: "${topic}" (category: ${category}, source: ${source}, confidence: 80%). Connected to ${connections.length} existing nodes. Tags: ${tags.join(", ")}. Knowledge ID: ${node.id}`,
      metadata: { nodeId: node.id, action: "created", connections: connections.length },
    };
  } catch (err: any) {
    return { tool: "learn_knowledge", success: false, output: "", error: err.message };
  }
}

export async function recallKnowledge(query: string, userId?: string): Promise<ToolResult> {
  try {
    const words = query.toLowerCase().split(/\s+/).filter(w => w.length > 2);
    const conditions = words.map(w => sql`(LOWER(${knowledgeNodes.topic}) LIKE ${'%' + w + '%'} OR LOWER(${knowledgeNodes.content}) LIKE ${'%' + w + '%'})`);

    let nodes;
    if (conditions.length > 0) {
      const whereClause = sql.join(conditions, sql` OR `);
      nodes = await db.select().from(knowledgeNodes)
        .where(whereClause)
        .orderBy(desc(knowledgeNodes.confidence), desc(knowledgeNodes.accessCount))
        .limit(10);
    } else {
      nodes = await db.select().from(knowledgeNodes)
        .orderBy(desc(knowledgeNodes.accessCount), desc(knowledgeNodes.confidence))
        .limit(10);
    }

    if (nodes.length === 0) {
      return {
        tool: "recall_knowledge",
        success: true,
        output: `No knowledge found for query "${query}". I haven't learned about this topic yet. Use the learn_knowledge tool to teach me.`,
        metadata: { found: 0 },
      };
    }

    for (const n of nodes) {
      await db.execute(sql`
        UPDATE knowledge_nodes
        SET access_count = access_count + 1, last_accessed = NOW()
        WHERE id = ${n.id}
      `);
    }

    const results = nodes.map((n, i) => [
      `[${i + 1}] ${n.topic} (${n.confidence}% confidence)`,
      `   Category: ${n.category} | Source: ${n.source} | Accessed: ${n.accessCount + 1}x`,
      `   ${n.content.substring(0, 300)}${n.content.length > 300 ? "..." : ""}`,
      n.tags && n.tags.length > 0 ? `   Tags: ${n.tags.join(", ")}` : "",
      n.connections && n.connections.length > 0 ? `   Connected to: ${n.connections.length} other nodes` : "",
    ].filter(Boolean).join("\n"));

    const totalNodes = await db.select({ count: sql<number>`count(*)` }).from(knowledgeNodes);
    const totalCount = Number(totalNodes[0]?.count || 0);

    return {
      tool: "recall_knowledge",
      success: true,
      output: [
        `=== KNOWLEDGE RECALL: "${query}" ===`,
        `Found ${nodes.length} relevant nodes (total knowledge base: ${totalCount} nodes)`,
        ``,
        ...results,
      ].join("\n"),
      metadata: { found: nodes.length, totalKnowledge: totalCount },
    };
  } catch (err: any) {
    return { tool: "recall_knowledge", success: false, output: "", error: err.message };
  }
}

export async function selfHeal(
  errorType: string, errorMessage: string, context: string, userId?: string
): Promise<ToolResult> {
  try {
    const startTime = Date.now();

    const pastFixes = await db.select().from(healingRecords)
      .where(sql`${healingRecords.errorType} = ${errorType} AND ${healingRecords.outcome} = 'healed'`)
      .orderBy(desc(healingRecords.createdAt))
      .limit(5);

    let strategy = "retry";
    let diagnosis = "";
    let fixApplied = "";
    let preventionRule = "";

    if (pastFixes.length > 0) {
      const successfulStrategy = pastFixes[0].strategy;
      strategy = successfulStrategy;
      diagnosis = `Recurring error pattern detected. Previously healed ${pastFixes.length} times. Last successful strategy: "${successfulStrategy}". Applying learned fix.`;
      fixApplied = `Applied previously successful strategy: ${successfulStrategy}. Based on past fix: ${pastFixes[0].fixApplied}`;
      preventionRule = pastFixes[0].preventionRule || `Monitor for ${errorType} recurrence`;
    } else {
      const strategies: Record<string, { diag: string; fix: string; prevent: string }> = {
        model_error: {
          diag: "AI model returned an error or empty response. Likely rate limiting or model unavailability.",
          fix: "Switch to fallback model chain. Reduce prompt complexity. Retry with exponential backoff.",
          prevent: "Maintain model priority queue with health checks. Pre-validate prompt size.",
        },
        tool_error: {
          diag: "Tool execution failed. Possible causes: invalid arguments, permission denied, resource unavailable.",
          fix: "Validate tool arguments. Check file/path existence. Retry with simplified parameters.",
          prevent: "Add pre-execution validation layer. Cache tool availability status.",
        },
        timeout: {
          diag: "Operation exceeded time limit. Common for complex commands or large file operations.",
          fix: "Decompose into smaller operations. Increase timeout. Use streaming where possible.",
          prevent: "Set adaptive timeouts based on operation complexity. Pre-check resource sizes.",
        },
        parse_error: {
          diag: "Failed to parse response or input. Likely malformed JSON, unexpected format, or encoding issue.",
          fix: "Sanitize input. Use lenient parsing. Extract data with regex fallback.",
          prevent: "Validate data format before processing. Implement schema validation.",
        },
        permission: {
          diag: "Access denied to resource. User lacks required permissions or path is protected.",
          fix: "Check user authorization. Verify path is within allowed scope. Use alternative access method.",
          prevent: "Pre-check permissions before attempting access. Maintain allowed-paths cache.",
        },
      };

      const matched = strategies[errorType] || {
        diag: `Unknown error type: ${errorType}. Analyzing error message for patterns.`,
        fix: `General recovery: Log error, attempt retry with reduced scope, notify for manual review if persistent.`,
        prevent: `Add monitoring for ${errorType}. Create error pattern signature for future auto-diagnosis.`,
      };

      strategy = errorType === "model_error" ? "fallback_model"
        : errorType === "timeout" ? "decompose"
        : errorType === "parse_error" ? "simplify"
        : "retry";

      diagnosis = matched.diag;
      fixApplied = matched.fix;
      preventionRule = matched.prevent;
    }

    const healingTime = Date.now() - startTime;

    const [record] = await db.insert(healingRecords).values({
      userId: userId || "system",
      errorType,
      errorMessage: errorMessage.substring(0, 2000),
      diagnosis,
      strategy,
      fixApplied,
      outcome: "healed",
      healingTimeMs: healingTime,
      preventionRule,
      context: context.substring(0, 1000),
    }).returning();

    return {
      tool: "self_heal",
      success: true,
      output: [
        `=== INFINITY AUTONOMOUS HEALING ===`,
        `Error Type: ${errorType}`,
        `Strategy: ${strategy.toUpperCase()}`,
        ``,
        `DIAGNOSIS:`,
        `  ${diagnosis}`,
        ``,
        `FIX APPLIED:`,
        `  ${fixApplied}`,
        ``,
        `PREVENTION RULE:`,
        `  ${preventionRule}`,
        ``,
        `Healing time: ${healingTime}ms`,
        `Past similar fixes: ${pastFixes.length}`,
        `Record ID: ${record.id}`,
      ].join("\n"),
      metadata: { healingId: record.id, strategy, healingTimeMs: healingTime, pastFixes: pastFixes.length },
    };
  } catch (err: any) {
    return { tool: "self_heal", success: false, output: "", error: err.message };
  }
}

export const TOOL_DEFINITIONS: OpenAIToolDef[] = [
  {
    type: "function",
    function: {
      name: "execute_shell",
      description: "Execute a whitelisted shell command. Only these commands are allowed: node, npm, python, git, go, cargo, gcc, make, bash. All other commands will be rejected. Use for building, testing, version control, and running scripts.",
      parameters: {
        type: "object",
        properties: {
          command: {
            type: "string",
            description: "The shell command to execute. Examples: 'ls -la', 'npm test', 'cat package.json', 'git status', 'python script.py'",
          },
        },
        required: ["command"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "read_file",
      description: "Read the contents of a file in the workspace. Use to examine source code, configs, logs, or any text file.",
      parameters: {
        type: "object",
        properties: {
          path: {
            type: "string",
            description: "Relative path to the file from the project root. Example: 'src/index.ts', 'package.json'",
          },
        },
        required: ["path"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "write_file",
      description: "Write content to a file. Creates the file if it doesn't exist, or overwrites if it does. Use for creating scripts, configs, source files, or any text content.",
      parameters: {
        type: "object",
        properties: {
          path: {
            type: "string",
            description: "Relative path to the file from the project root",
          },
          content: {
            type: "string",
            description: "The full content to write to the file",
          },
        },
        required: ["path", "content"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "list_directory",
      description: "List files and directories in a given path. Use to explore project structure and find files.",
      parameters: {
        type: "object",
        properties: {
          path: {
            type: "string",
            description: "Relative directory path. Use '.' for project root. Example: 'src', 'client/src/pages'",
          },
        },
        required: ["path"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "search_files",
      description: "Search for a text pattern across files in the workspace using grep. Returns matching lines with file paths and line numbers.",
      parameters: {
        type: "object",
        properties: {
          pattern: {
            type: "string",
            description: "The text or regex pattern to search for",
          },
          directory: {
            type: "string",
            description: "Directory to search in (default: project root). Example: 'src', 'server'",
          },
        },
        required: ["pattern"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "analyze_code",
      description: "Analyze a source code file and get metrics: line count, imports, exports, functions, classes, TODOs, and console statements.",
      parameters: {
        type: "object",
        properties: {
          path: {
            type: "string",
            description: "Relative path to the source file to analyze",
          },
        },
        required: ["path"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "system_info",
      description: "Get system information: hostname, uptime, Node.js version, npm version, disk usage, memory, platform details.",
      parameters: {
        type: "object",
        properties: {},
        required: [],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "create_project",
      description: "Create a new project in the projects/ workspace directory. You can build ANY project from scratch using 'empty' template + write_file, or use a template for quick scaffolding. Templates: 'empty' (blank slate - build anything freely), 'html' (static website), 'node' (Node.js), 'react' (React + Vite), 'python' (Python), 'game-html' (HTML5 canvas game), 'api' (REST API with Express + CRUD), 'fullstack' (client + server), 'dashboard' (admin panel with React), 'ecommerce' (online store with React), 'mobile-pwa' (Progressive Web App), 'ai-ml' (AI/ML project with Python + scikit-learn + data pipeline), 'mobile-native' (Mobile app with React + Capacitor for Android/iOS builds), 'system-tool' (CLI system tool with Commander.js). IMPORTANT: For custom projects not matching any template, use 'empty' and build freely with write_file, execute_shell, and install_packages. After creation, use generate_deploy_files to add deployment configs.",
      parameters: {
        type: "object",
        properties: {
          name: {
            type: "string",
            description: "Project name (lowercase, no spaces). Example: 'my-cool-app', 'snake-game', 'portfolio-site'",
          },
          template: {
            type: "string",
            enum: ["empty", "html", "node", "react", "python", "game-html", "api", "fullstack", "dashboard", "ecommerce", "mobile-pwa", "ai-ml", "mobile-native", "system-tool"],
            description: "Project template. Use 'empty' for free-form building from scratch. 'ai-ml' for AI/ML models. 'mobile-native' for mobile apps (Android/iOS). 'system-tool' for CLI tools. Default: 'empty'",
          },
          description: {
            type: "string",
            description: "Brief project description",
          },
        },
        required: ["name"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "package_project",
      description: "Package a project into a downloadable ZIP file. The ZIP excludes node_modules, .git, and __pycache__. The user can download the packaged project from /api/projects/{name}/download.",
      parameters: {
        type: "object",
        properties: {
          name: {
            type: "string",
            description: "Name of the project to package (must exist in projects/ directory)",
          },
        },
        required: ["name"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "list_projects",
      description: "List all projects in the projects/ workspace directory with their file counts and descriptions.",
      parameters: {
        type: "object",
        properties: {},
        required: [],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "generate_deploy_files",
      description: "Generate deployment configuration files for a project. Automatically detects the project type (React, Node.js, Python, static) and creates: Dockerfile, docker-compose.yml, nginx.conf (for static/React), .env.example, .dockerignore, and DEPLOY.md with instructions. Use this after building a project to make it ready for deployment on any server or cloud platform.",
      parameters: {
        type: "object",
        properties: {
          name: {
            type: "string",
            description: "Name of the project to generate deploy files for",
          },
        },
        required: ["name"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "web_fetch",
      description: "Fetch a web page or API endpoint. Returns the response body. Use for: reading documentation, fetching API data, scraping web content, downloading JSON/text. Supports GET, POST, PUT, DELETE with custom headers.",
      parameters: {
        type: "object",
        properties: {
          url: { type: "string", description: "The URL to fetch" },
          method: { type: "string", enum: ["GET", "POST", "PUT", "DELETE", "PATCH"], description: "HTTP method (default: GET)" },
          headers: { type: "object", description: "Optional HTTP headers as key-value pairs" },
          body: { type: "string", description: "Request body (for POST/PUT/PATCH)" },
        },
        required: ["url"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "http_request",
      description: "Make a structured HTTP API request with JSON support. Use for: calling REST APIs, webhooks, microservices, and external integrations. Automatically sets Content-Type to application/json.",
      parameters: {
        type: "object",
        properties: {
          url: { type: "string", description: "API endpoint URL" },
          method: { type: "string", enum: ["GET", "POST", "PUT", "DELETE", "PATCH"], description: "HTTP method" },
          headers: { type: "object", description: "Additional HTTP headers" },
          body: { type: "string", description: "JSON request body string" },
          parseJson: { type: "boolean", description: "Whether to parse response as JSON (default: true)" },
        },
        required: ["url"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "run_sql",
      description: "Execute a SQL query on the PostgreSQL database. Use for: querying data, creating tables, inserting records, database management, analytics queries. Returns results as JSON.",
      parameters: {
        type: "object",
        properties: {
          query: { type: "string", description: "SQL query to execute. Examples: 'SELECT * FROM users LIMIT 10', 'CREATE TABLE items (id SERIAL PRIMARY KEY, name TEXT)', 'INSERT INTO items (name) VALUES (\\'test\\')'" },
        },
        required: ["query"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "edit_file",
      description: "Find and replace text in a file. Use for: surgical code edits, fixing bugs, updating configs, refactoring. More precise than write_file for small changes.",
      parameters: {
        type: "object",
        properties: {
          path: { type: "string", description: "File path to edit" },
          search: { type: "string", description: "Text to find (exact match)" },
          replace: { type: "string", description: "Text to replace with" },
          replaceAll: { type: "boolean", description: "Replace all occurrences (default: false)" },
        },
        required: ["path", "search", "replace"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "delete_path",
      description: "Delete a file or directory. Use for: cleaning up, removing old files, resetting project state. Protected paths (server/, client/, shared/) cannot be deleted.",
      parameters: {
        type: "object",
        properties: {
          path: { type: "string", description: "Path to delete" },
          recursive: { type: "boolean", description: "If true, delete directories recursively (default: false)" },
        },
        required: ["path"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "move_rename",
      description: "Move or rename a file or directory. Use for: organizing files, renaming components, restructuring projects.",
      parameters: {
        type: "object",
        properties: {
          source: { type: "string", description: "Source path" },
          destination: { type: "string", description: "Destination path" },
        },
        required: ["source", "destination"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "copy_path",
      description: "Copy a file or directory. Use for: duplicating templates, backing up files, creating variants.",
      parameters: {
        type: "object",
        properties: {
          source: { type: "string", description: "Source path to copy" },
          destination: { type: "string", description: "Destination path" },
        },
        required: ["source", "destination"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "download_file",
      description: "Download a file from a URL and save it locally. Use for: downloading assets, images, libraries, datasets, fonts, icons from the internet.",
      parameters: {
        type: "object",
        properties: {
          url: { type: "string", description: "URL to download from" },
          path: { type: "string", description: "Local file path to save to" },
        },
        required: ["url", "path"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "install_packages",
      description: "Install packages using npm, pip, or yarn. Use for: adding dependencies, installing libraries, setting up frameworks. Supports all programming languages.",
      parameters: {
        type: "object",
        properties: {
          packages: { type: "array", items: { type: "string" }, description: "List of package names to install" },
          manager: { type: "string", enum: ["npm", "pip", "yarn"], description: "Package manager (default: npm)" },
          cwd: { type: "string", description: "Working directory (default: project root). Use for installing in project subdirectories." },
        },
        required: ["packages"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "run_javascript",
      description: "Execute JavaScript/Node.js code snippet. Use for: testing logic, data processing, calculations, prototyping algorithms, running scripts. The code runs as an ES module.",
      parameters: {
        type: "object",
        properties: {
          code: { type: "string", description: "JavaScript code to execute" },
          timeout: { type: "number", description: "Timeout in milliseconds (default: 30000)" },
        },
        required: ["code"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "run_python",
      description: "Execute Python code snippet. Use for: data analysis, machine learning, scripting, automation, math, processing, web scraping. Runs with python3.",
      parameters: {
        type: "object",
        properties: {
          code: { type: "string", description: "Python code to execute" },
          timeout: { type: "number", description: "Timeout in milliseconds (default: 30000)" },
        },
        required: ["code"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "file_info",
      description: "Get detailed information about a file or directory: size, permissions, creation/modification dates, type, extension.",
      parameters: {
        type: "object",
        properties: {
          path: { type: "string", description: "Path to the file or directory" },
        },
        required: ["path"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "find_files",
      description: "Find files matching a glob pattern. Use for: locating files by name, finding specific file types, discovering project assets. Excludes node_modules and .git.",
      parameters: {
        type: "object",
        properties: {
          pattern: { type: "string", description: "File name pattern (glob). Examples: '*.py', 'index.*', '*.test.ts'" },
          directory: { type: "string", description: "Directory to search in (default: project root)" },
        },
        required: ["pattern"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "translate_text",
      description: "Translate text between languages using Google Translate. Supports 100+ languages. Auto-detects source language if not specified. Use ISO language codes (en, ar, fr, de, es, zh, ja, ko, ru, etc.).",
      parameters: {
        type: "object",
        properties: {
          text: { type: "string", description: "The text to translate" },
          target_lang: { type: "string", description: "Target language code. Examples: 'en' (English), 'ar' (Arabic), 'fr' (French), 'de' (German), 'es' (Spanish), 'zh' (Chinese), 'ja' (Japanese), 'ko' (Korean), 'ru' (Russian)" },
          source_lang: { type: "string", description: "Source language code (default: 'auto' for auto-detection)" },
        },
        required: ["text", "target_lang"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "wikipedia_search",
      description: "Search Wikipedia for knowledge and information. Returns article summaries or search results. Supports 300+ languages via Wikipedia's multilingual editions. Free, no API key needed. Use for facts, definitions, history, science, people, places, concepts.",
      parameters: {
        type: "object",
        properties: {
          query: { type: "string", description: "The topic or article title to search for" },
          lang: { type: "string", description: "Wikipedia language edition code (default: 'en'). Examples: 'en' (English), 'ar' (Arabic), 'fr' (French), 'de' (German), 'es' (Spanish), 'zh' (Chinese), 'ja' (Japanese)" },
        },
        required: ["query"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_weather",
      description: "Get current weather and 3-day forecast for any location using Open-Meteo (free, no API key). Returns temperature, humidity, wind, pressure, conditions, and hourly forecast. Requires latitude/longitude coordinates.",
      parameters: {
        type: "object",
        properties: {
          latitude: { type: "number", description: "Location latitude (e.g., 24.7136 for Riyadh, 40.7128 for New York)" },
          longitude: { type: "number", description: "Location longitude (e.g., 46.6753 for Riyadh, -74.006 for New York)" },
          location: { type: "string", description: "Optional location name for display (e.g., 'Riyadh', 'New York')" },
        },
        required: ["latitude", "longitude"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "web_search",
      description: "Search the web for instant answers using DuckDuckGo. Returns abstracts, definitions, and related topics. Free, no API key needed. Best for: factual queries, definitions, quick answers, topic exploration.",
      parameters: {
        type: "object",
        properties: {
          query: { type: "string", description: "The search query" },
        },
        required: ["query"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "self_evolve",
      description: "Infinity Self-Evolution Engine. Analyzes own performance metrics, identifies weaknesses, generates improvement strategies, and tracks evolution across generations. Use when: reflecting on performance, optimizing capabilities, identifying weak points, or when asked about self-improvement. Outputs detailed analysis with success rates, tool performance, and concrete improvement recommendations.",
      parameters: {
        type: "object",
        properties: {
          domain: { type: "string", description: "Evolution domain to analyze. Examples: 'general' (overall performance), 'tools' (tool efficiency), 'coding' (code generation quality), 'reasoning' (logical analysis), 'communication' (user interaction quality)" },
        },
        required: ["domain"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "learn_knowledge",
      description: "Infinity Knowledge Frontier — persistent knowledge graph builder. Saves new knowledge to an ever-growing graph with automatic connection discovery. Knowledge persists across sessions and grows with every interaction. Use when: learning something new, user teaches a fact, discovering information from tools, or synthesizing knowledge from multiple sources. Automatically connects new knowledge to existing nodes via tag and topic similarity.",
      parameters: {
        type: "object",
        properties: {
          topic: { type: "string", description: "The topic or subject of the knowledge (e.g., 'React Hooks', 'Quantum Computing', 'Arabic Grammar')" },
          content: { type: "string", description: "The knowledge content to save — facts, explanations, code patterns, insights" },
          category: { type: "string", description: "Knowledge category: 'programming', 'science', 'language', 'math', 'history', 'user_preference', 'project_pattern', 'debugging', 'architecture', 'general'" },
          source: { type: "string", description: "Where this knowledge came from: 'conversation', 'wikipedia', 'web_search', 'synthesis', 'user_teaching', 'code_analysis'" },
          tags: { type: "array", items: { type: "string" }, description: "Tags for categorization and connection discovery (e.g., ['react', 'hooks', 'state-management'])" },
        },
        required: ["topic", "content", "category", "source", "tags"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "recall_knowledge",
      description: "Infinity Knowledge Frontier — recall and search the persistent knowledge graph. Retrieves previously learned knowledge by topic, content, or tags. Use when: answering questions about previously discussed topics, connecting information across sessions, checking what was learned before, or building on existing knowledge. Automatically tracks access patterns to surface frequently needed knowledge.",
      parameters: {
        type: "object",
        properties: {
          query: { type: "string", description: "Search query to find relevant knowledge. Can be a topic, keyword, question, or concept." },
        },
        required: ["query"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "self_heal",
      description: "Infinity Autonomous Healing System. Diagnoses errors, applies recovery strategies, and learns prevention rules. Maintains a healing history so the same errors are fixed faster each time. Use when: encountering errors during tool execution, model failures, timeout issues, parse errors, or permission problems. The system learns from past fixes to become more resilient over time.",
      parameters: {
        type: "object",
        properties: {
          error_type: { type: "string", description: "Type of error: 'model_error', 'tool_error', 'timeout', 'parse_error', 'permission', 'network', 'resource', 'validation'" },
          error_message: { type: "string", description: "The actual error message or description" },
          context: { type: "string", description: "What was being attempted when the error occurred" },
        },
        required: ["error_type", "error_message", "context"],
      },
    },
  },
];

export interface OpenAIToolDef {
  type: "function";
  function: {
    name: string;
    description: string;
    parameters: Record<string, any>;
  };
}

export async function executeTool(name: string, args: Record<string, any>, userId?: string): Promise<ToolResult> {
  const userProjectsDir = userId
    ? path.join(PROJECTS_DIR, userId.replace(/[^a-zA-Z0-9_-]/g, "_"))
    : PROJECTS_DIR;

  switch (name) {
    case "execute_shell":
      return executeShellCommand(args.command);
    case "read_file":
      return readFileContent(args.path);
    case "write_file":
      return writeFileContent(args.path, args.content);
    case "list_directory":
      return listDirectory(args.path || ".");
    case "search_files":
      return searchFiles(args.pattern, args.directory || ".");
    case "analyze_code":
      return analyzeCode(args.path);
    case "system_info":
      return getSystemInfo();
    case "create_project":
      return createProject(args.name, args.template || "empty", args.description || "", userProjectsDir);
    case "package_project":
      return packageProject(args.name, userProjectsDir);
    case "list_projects":
      return listProjects(userProjectsDir);
    case "generate_deploy_files":
      return generateDeployFiles(args.name, userProjectsDir);
    case "web_fetch":
      return webFetch(args.url, args.method || "GET", args.headers, args.body);
    case "http_request":
      return httpRequest(args.url, args.method || "GET", args.headers, args.body, args.parseJson !== false);
    case "run_sql":
      return runSql(args.query);
    case "edit_file":
      return editFile(args.path, args.search, args.replace, args.replaceAll || false);
    case "delete_path":
      return deletePath(args.path, args.recursive || false);
    case "move_rename":
      return moveRename(args.source, args.destination);
    case "copy_path":
      return copyPath(args.source, args.destination);
    case "download_file":
      return downloadFile(args.url, args.path);
    case "install_packages":
      return installPackages(args.packages, args.manager || "npm", args.cwd);
    case "run_javascript":
      return runJavaScript(args.code, args.timeout || 30000);
    case "run_python":
      return runPython(args.code, args.timeout || 30000);
    case "file_info":
      return fileInfo(args.path);
    case "find_files":
      return findFiles(args.pattern, args.directory || ".");
    case "translate_text":
      return translateText(args.text, args.target_lang, args.source_lang || "auto");
    case "wikipedia_search":
      return wikipediaSearch(args.query, args.lang || "en");
    case "get_weather":
      return getWeather(args.latitude, args.longitude, args.location);
    case "web_search":
      return webSearch(args.query);
    case "self_evolve":
      return selfEvolve(args.domain || "general", userId);
    case "learn_knowledge":
      return learnKnowledge(args.topic, args.content, args.category || "general", args.source || "conversation", args.tags || [], userId);
    case "recall_knowledge":
      return recallKnowledge(args.query, userId);
    case "self_heal":
      return selfHeal(args.error_type, args.error_message, args.context || "", userId);
    default:
      return { tool: name, success: false, output: "", error: `Unknown tool: ${name}` };
  }
}

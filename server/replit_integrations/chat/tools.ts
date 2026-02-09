import { exec } from "child_process";
import { promisify } from "util";
import * as fs from "fs/promises";
import * as path from "path";
import { db } from "../../db";
import { sql } from "drizzle-orm";

const execAsync = promisify(exec);

const WORKSPACE = process.cwd();
const PROJECTS_DIR = path.join(WORKSPACE, "projects");
const MAX_OUTPUT = 8000;
const COMMAND_TIMEOUT = 60000;

const BLOCKED_PATTERNS = [
  "rm -rf /", "rm -rf /*", "rm -rf ~", "mkfs", "dd if=", ":(){", "fork bomb",
  "shutdown", "reboot", "halt", "init 0", "init 6", "poweroff",
  "chmod 777 /", "chown -R /", "passwd", "userdel", "useradd",
  "nc -l", "ncat -l", "socat", "python -m http.server",
  "> /dev/sd", "> /dev/null", "cat /dev/urandom",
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

    const readme = `# ${name}\n\n${description || "Project created by ICE"}\n\nCreated: ${new Date().toISOString()}\nTemplate: ${template}\n`;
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

    await execAsync(
      `cd "${baseDir}" && zip -r "${zipName}" "${projectName}/" -x "${projectName}/node_modules/*" "${projectName}/.git/*" "${projectName}/__pycache__/*"`,
      { cwd: WORKSPACE, timeout: 30000 }
    );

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
      headers: { "User-Agent": "ICE-Agent/1.0 (Intelligent Command Executor)" },
      signal: controller.signal,
    });
    clearTimeout(timeout);

    if (response.status === 404) {
      const searchApiUrl = `https://${encodeURIComponent(lang)}.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(query)}&format=json&srlimit=5&utf8=1`;
      const searchCtrl = new AbortController();
      const searchTimeout = setTimeout(() => searchCtrl.abort(), 15000);
      const searchResp = await fetch(searchApiUrl, {
        headers: { "User-Agent": "ICE-Agent/1.0 (Intelligent Command Executor)" },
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
      headers: { "User-Agent": "ICE-Agent/1.0 (Intelligent Command Executor)" },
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
      const { stdout, stderr } = await execAsync(`python3 "${tmpFile}"`, {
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

export const TOOL_DEFINITIONS: OpenAIToolDef[] = [
  {
    type: "function",
    function: {
      name: "execute_shell",
      description: "Execute a shell command in the workspace. Use for running scripts, installing packages, building projects, checking logs, git operations, and system tasks. Commands run in the project root directory.",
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
      description: "Create a new project in the projects/ workspace directory. Use this to scaffold new applications, games, websites, or any software project. Available templates: 'empty', 'html' (static website), 'node' (Node.js), 'react' (React + Vite), 'python' (Python), 'game-html' (HTML5 canvas game). After creation, use write_file to add more files and execute_shell to install dependencies.",
      parameters: {
        type: "object",
        properties: {
          name: {
            type: "string",
            description: "Project name (lowercase, no spaces). Example: 'my-cool-app', 'snake-game', 'portfolio-site'",
          },
          template: {
            type: "string",
            enum: ["empty", "html", "node", "react", "python", "game-html"],
            description: "Project template to use. Default: 'empty'",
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
    default:
      return { tool: name, success: false, output: "", error: `Unknown tool: ${name}` };
  }
}

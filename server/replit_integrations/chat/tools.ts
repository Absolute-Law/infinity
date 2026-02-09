import { exec } from "child_process";
import { promisify } from "util";
import * as fs from "fs/promises";
import * as path from "path";

const execAsync = promisify(exec);

const WORKSPACE = process.cwd();
const PROJECTS_DIR = path.join(WORKSPACE, "projects");
const MAX_OUTPUT = 8000;
const COMMAND_TIMEOUT = 60000;

const BLOCKED_COMMANDS = [
  "rm -rf /", "rm -rf /*", "mkfs", "dd if=", ":(){", "fork",
  "shutdown", "reboot", "halt", "init 0", "init 6",
  "chmod 777 /", "chown -R", "passwd", "userdel", "useradd",
  "curl.*|.*sh", "wget.*|.*sh", "eval", "nc -l",
];

function isCommandSafe(cmd: string): { safe: boolean; reason?: string } {
  const lower = cmd.toLowerCase().trim();
  for (const blocked of BLOCKED_COMMANDS) {
    if (lower.includes(blocked) || new RegExp(blocked).test(lower)) {
      return { safe: false, reason: `Blocked pattern: ${blocked}` };
    }
  }
  if (lower.includes("sudo ")) {
    return { safe: false, reason: "sudo not allowed" };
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
    default:
      return { tool: name, success: false, output: "", error: `Unknown tool: ${name}` };
  }
}

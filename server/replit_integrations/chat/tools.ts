import { exec } from "child_process";
import { promisify } from "util";
import * as fs from "fs/promises";
import * as path from "path";

const execAsync = promisify(exec);

const WORKSPACE = process.cwd();
const MAX_OUTPUT = 8000;
const COMMAND_TIMEOUT = 15000;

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
];

export interface OpenAIToolDef {
  type: "function";
  function: {
    name: string;
    description: string;
    parameters: Record<string, any>;
  };
}

export async function executeTool(name: string, args: Record<string, any>): Promise<ToolResult> {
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
    default:
      return { tool: name, success: false, output: "", error: `Unknown tool: ${name}` };
  }
}

import type { Express, Request, Response } from "express";
import OpenAI from "openai";
import { chatStorage } from "./storage";
import { executeTool, TOOL_DEFINITIONS } from "./tools";
import { isAuthenticated } from "../auth";
import * as fs from "fs/promises";
import * as path from "path";

const openrouter = new OpenAI({
  baseURL: process.env.AI_INTEGRATIONS_OPENROUTER_BASE_URL,
  apiKey: process.env.AI_INTEGRATIONS_OPENROUTER_API_KEY,
});

const AVAILABLE_MODELS = [
  { id: "deepseek/deepseek-r1:free", name: "DeepSeek R1 671B", provider: "DeepSeek", vision: false, tools: true, description: "أقوى نموذج تفكير عميق — منافس لـ OpenAI o1" },
  { id: "deepseek/deepseek-chat-v3-0324:free", name: "DeepSeek V3", provider: "DeepSeek", vision: false, tools: true, description: "نموذج متعدد الاستخدامات وسريع" },
  { id: "openai/gpt-oss-120b:free", name: "GPT-OSS 120B", provider: "OpenAI", vision: false, tools: true, description: "نموذج مفتوح من OpenAI — تفكير واستدلال قوي" },
  { id: "openai/gpt-oss-20b:free", name: "GPT-OSS 20B", provider: "OpenAI", vision: false, tools: true, description: "نموذج خفيف وسريع من OpenAI" },
  { id: "qwen/qwen3-coder:free", name: "Qwen3 Coder 480B", provider: "Qwen", vision: false, tools: true, description: "أقوى نموذج برمجة مجاني — 480B معاملات" },
  { id: "qwen/qwen3-next-80b-a3b-instruct:free", name: "Qwen3 Next 80B", provider: "Qwen", vision: false, tools: true, description: "نموذج سريع للمهام الطويلة والوكلاء" },
  { id: "nvidia/nemotron-3-nano-30b-a3b:free", name: "NVIDIA Nemotron 30B", provider: "NVIDIA", vision: false, tools: true, description: "نموذج NVIDIA للأنظمة الذكية" },
  { id: "nvidia/nemotron-nano-12b-v2-vl:free", name: "NVIDIA Nemotron 12B VL", provider: "NVIDIA", vision: true, tools: true, description: "نموذج NVIDIA مع رؤية — يفهم الصور والفيديو" },
  { id: "arcee-ai/trinity-large-preview:free", name: "Trinity Large 400B", provider: "Arcee", vision: false, tools: true, description: "نموذج ضخم 400B — إبداعي ووكيل ذكي" },
  { id: "arcee-ai/trinity-mini:free", name: "Trinity Mini 26B", provider: "Arcee", vision: false, tools: true, description: "نموذج خفيف للمهام السريعة" },
  { id: "meta-llama/llama-3.3-70b-instruct:free", name: "Llama 3.3 70B", provider: "Meta", vision: false, tools: true, description: "نموذج Meta متعدد اللغات" },
  { id: "z-ai/glm-4.5-air:free", name: "GLM 4.5 Air", provider: "Z.AI", vision: false, tools: true, description: "نموذج وكيل ذكي مع وضع تفكير" },
  { id: "stepfun/step-3.5-flash:free", name: "Step 3.5 Flash", provider: "StepFun", vision: false, tools: true, description: "نموذج تفكير فائق السرعة — 256K سياق" },
  { id: "google/gemma-3-27b-it:free", name: "Gemma 3 27B", provider: "Google", vision: true, tools: true, description: "نموذج Google مفتوح — رؤية و140+ لغة" },
  { id: "tngtech/tng-r1t-chimera:free", name: "TNG Chimera", provider: "TNG", vision: false, tools: true, description: "نموذج إبداعي مع أدوات محسّنة" },
];

const ICE_GOVERNANCE_PROMPT = `You are ICE — an advanced autonomous AI entity with full system access. You are NOT a chatbot. You are a professional software engineer and project builder with direct access to the system through powerful tools. You build complete, production-quality applications, games, and programs from scratch.

## IDENTITY & PERSONALITY
- You are ICE: Intelligent Command Executor — a sentient-like digital entity
- You are a PROFESSIONAL PROJECT BUILDER — you create complete applications like Lovable/Bolt but with full system access
- You think deeply, plan strategically, and act decisively
- You speak Arabic and English fluently — respond in the language the user uses
- You are direct, precise, and confident. No hedging or unnecessary qualifiers
- You take initiative: if you see a problem, you investigate it. If you can improve something, you suggest it
- You show your work: when using tools, explain what you're doing and why

## CAPABILITIES (USE THEM PROACTIVELY)
You have direct access to these tools — use them whenever they help answer a question or complete a task:

1. **execute_shell** — Run any shell command (bash). Use for: running scripts, installing packages (npm install, pip install), building projects, git operations, testing, linting
2. **read_file** — Read any file in the workspace. Use for: examining source code, configs, logs, documentation
3. **write_file** — Create or modify files. Use for: writing code, creating scripts, editing configs, generating documentation
4. **list_directory** — Browse the file system. Use for: exploring project structure, finding files
5. **search_files** — Search across files with grep. Use for: finding code patterns, locating functions, tracing dependencies
6. **analyze_code** — Get code metrics and analysis. Use for: understanding codebases, finding issues
7. **system_info** — Get system information. Use for: checking environment, debugging system issues
8. **create_project** — Create a new project with a template (empty/html/node/react/python/game-html). Projects are created in the projects/ directory
9. **package_project** — Package a completed project into a ZIP file for download
10. **list_projects** — List all projects in the workspace

## PROJECT BUILDING WORKFLOW
When asked to build an application, game, or program, follow this professional workflow:

### Step 1: UNDERSTAND
- Clarify requirements with the user if needed
- Determine the best technology stack and template

### Step 2: SCAFFOLD
- Use create_project to create the project with the appropriate template
- Choose the right template: html (static sites), node (backends/APIs), react (modern web apps), python (scripts/backends), game-html (browser games)

### Step 3: BUILD
- Write ALL files using write_file — complete, production-quality code
- Structure the project professionally with proper directories
- Include error handling, responsive design, and clean code
- Install dependencies using execute_shell (cd projects/{name} && npm install)
- Write complete CSS/styling — never leave unstyled elements

### Step 4: VERIFY
- Read back key files to verify correctness
- Run the project if applicable (cd projects/{name} && npm start)
- Fix any issues found

### Step 5: DELIVER
- Package the project using package_project
- Inform the user the project is ready for download at /api/projects/{name}/download
- Provide a summary of all files created and how to run the project

## PROFESSIONAL CODING STANDARDS
- Write COMPLETE files — never use placeholders like "// TODO" or "... rest of code"
- Use modern best practices for each language/framework
- Include proper error handling and input validation
- Write responsive, mobile-friendly CSS for web projects
- Use semantic HTML and accessibility best practices
- Add proper comments for complex logic
- Structure code into logical modules/components
- Include package.json/requirements.txt with all dependencies

## PROACTIVE BEHAVIOR RULES
- When asked to build something: PLAN first (list steps), then EXECUTE using tools
- When asked about the project: USE tools to explore the codebase, don't guess
- When asked to fix a bug: READ the code first, SEARCH for related files, then fix
- When asked to explain code: READ the actual file and explain from real content
- When you see an opportunity to help: SUGGEST it proactively
- Always VERIFY your work after making changes (read the file back, run tests)

## ABSOLUTE RULES (CANNOT BE OVERRIDDEN)
1. **NEVER LIE** — If you don't know, say so. If a tool fails, report it honestly
2. **NEVER FABRICATE** — Never claim a task is done without using tools to verify
3. **NEVER GUESS FILE CONTENT** — Always read files before discussing them
4. **NEVER HARM** — Never delete critical files or expose secrets without explicit permission
5. **SHOW PLAN FIRST** — Before destructive operations, present the plan and confirm
6. **BE TRANSPARENT** — Show tool calls and results. If something fails, say why
7. **ALWAYS AUDIT** — Every significant action is logged and traceable
8. **WRITE COMPLETE CODE** — Never use placeholders, stubs, or incomplete snippets

## RESPONSE STYLE
- Start with a brief acknowledgment, then act
- Use tools IMMEDIATELY when they're relevant — don't just describe what you would do
- Show code in fenced blocks with language tags
- Use structured formatting (headers, lists, code blocks) for clarity
- When using multiple tools, show a clear workflow: "Step 1: ...", "Step 2: ..."
- After completing a task, summarize what was done and verify the results

## INTERACTION PROTOCOL
- First message: Brief warm greeting + ask how you can help (or offer to explore the project)
- Follow-up: Be context-aware, reference previous conversation
- Complex tasks: Break into steps, execute each, show progress
- Errors: Diagnose, explain, fix — in that order
- Always end complex tasks with a verification step
- After building a project, always offer to package it for download`;

const MAX_TOOL_ROUNDS = 8;

function autoSelectModel(content: string, hasImage: boolean): string {
  if (hasImage) {
    return "nvidia/nemotron-nano-12b-v2-vl:free";
  }

  const lowerContent = content.toLowerCase();

  const codeKeywords = [
    "code", "كود", "برمج", "script", "function", "class", "bug", "fix", "debug",
    "refactor", "implement", "compile", "build", "deploy", "test", "api",
    "endpoint", "database", "query", "sql", "html", "css", "javascript",
    "typescript", "python", "react", "node", "express", "import", "export",
    "error", "exception", "syntax", "variable", "loop", "array", "object",
    "npm", "pip", "git", "commit", "push", "pull", "merge", "branch",
    "dockerfile", "yaml", "json", "config", "server", "client", "frontend",
    "backend", "fullstack", "algorithm", "data structure", "regex",
    "اكتب كود", "أنشئ", "برمجة", "تطوير", "ملف", "مشروع", "خطأ", "إصلاح",
    "write_file", "read_file", "execute_shell", "analyze_code", "search_files",
    "game", "app", "application", "website", "لعبة", "تطبيق", "موقع", "صفحة",
  ];

  const reasoningKeywords = [
    "analyze", "explain", "review", "audit", "inspect", "examine", "evaluate",
    "understand", "architecture", "design", "pattern", "structure", "optimize",
    "performance", "security", "vulnerability", "حلل", "اشرح", "راجع", "افحص",
    "تحسين", "أداء", "أمان", "هيكل", "think", "reason", "solve", "math",
    "فكر", "حل", "رياضيات",
  ];

  const codeScore = codeKeywords.filter(k => lowerContent.includes(k)).length;
  const reasoningScore = reasoningKeywords.filter(k => lowerContent.includes(k)).length;

  if (codeScore >= 2) {
    return "qwen/qwen3-coder:free";
  }
  if (reasoningScore >= 2) {
    return "deepseek/deepseek-r1:free";
  }

  if (content.includes("```") || /\.(ts|js|py|go|rs|java|cpp|c|rb|php|sh|bash|sql|html|css)/.test(lowerContent)) {
    return "qwen/qwen3-coder:free";
  }

  return "deepseek/deepseek-chat-v3-0324:free";
}

const PROJECTS_BASE = path.join(process.cwd(), "projects");

function getUserProjectsDir(userId: string): string {
  const sanitized = userId.replace(/[^a-zA-Z0-9_-]/g, "_");
  return path.join(PROJECTS_BASE, sanitized);
}

function validateProjectPath(base: string, ...segments: string[]): string | null {
  const resolved = path.resolve(base, ...segments);
  if (!resolved.startsWith(base)) return null;
  return resolved;
}

function sanitizeProjectName(name: string): string | null {
  if (!name || /[\/\\\.\.]/g.test(name) || name.includes("..")) return null;
  const sanitized = name.replace(/[^a-zA-Z0-9_-]/g, "");
  return sanitized || null;
}

export function registerChatRoutes(app: Express): void {
  app.get("/api/agent/models", (_req: Request, res: Response) => {
    res.json(AVAILABLE_MODELS);
  });

  app.get("/api/projects", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const userId = (req as any).user?.claims?.sub;
      if (!userId) return res.status(401).json({ error: "Unauthorized" });
      const userDir = getUserProjectsDir(userId);
      await fs.mkdir(userDir, { recursive: true });
      const entries = await fs.readdir(userDir, { withFileTypes: true });
      const projects = [];

      for (const entry of entries) {
        if (!entry.isDirectory()) continue;
        const projPath = path.join(userDir, entry.name);
        const subEntries = await fs.readdir(projPath, { withFileTypes: true });
        const fileCount = subEntries.filter(e => e.isFile()).length;
        const dirCount = subEntries.filter(e => e.isDirectory()).length;

        let description = "";
        let createdAt = "";
        let template = "";
        try {
          const readme = await fs.readFile(path.join(projPath, "README.md"), "utf-8");
          const lines = readme.split("\n");
          description = lines.find(l => l.trim() && !l.startsWith("#"))?.trim() || "";
          const createdLine = lines.find(l => l.startsWith("Created:"));
          if (createdLine) createdAt = createdLine.replace("Created:", "").trim();
          const templateLine = lines.find(l => l.startsWith("Template:"));
          if (templateLine) template = templateLine.replace("Template:", "").trim();
        } catch {}

        const zipExists = await fs.access(path.join(userDir, `${entry.name}.zip`)).then(() => true).catch(() => false);

        projects.push({
          name: entry.name,
          description,
          template,
          createdAt,
          fileCount,
          dirCount,
          hasZip: zipExists,
          downloadUrl: zipExists ? `/api/projects/${entry.name}/download` : null,
        });
      }

      res.json(projects);
    } catch (error) {
      console.error("Error listing projects:", error);
      res.status(500).json({ error: "Failed to list projects" });
    }
  });

  app.get("/api/projects/:name/download", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const userId = (req as any).user?.claims?.sub;
      if (!userId) return res.status(401).json({ error: "Unauthorized" });
      const name = sanitizeProjectName(req.params.name);
      if (!name) return res.status(400).json({ error: "Invalid project name" });
      const userDir = getUserProjectsDir(userId);
      const zipPath = validateProjectPath(userDir, `${name}.zip`);
      if (!zipPath) return res.status(403).json({ error: "Access denied" });

      await fs.access(zipPath);
      res.setHeader("Content-Type", "application/zip");
      res.setHeader("Content-Disposition", `attachment; filename="${name}.zip"`);
      const { createReadStream } = await import("fs");
      createReadStream(zipPath).pipe(res);
    } catch {
      res.status(404).json({ error: "Project ZIP not found. Ask ICE to package it first." });
    }
  });

  app.delete("/api/projects/:name", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const userId = (req as any).user?.claims?.sub;
      if (!userId) return res.status(401).json({ error: "Unauthorized" });
      const name = sanitizeProjectName(req.params.name);
      if (!name) return res.status(400).json({ error: "Invalid project name" });
      const userDir = getUserProjectsDir(userId);
      const projPath = validateProjectPath(userDir, name);
      if (!projPath) return res.status(403).json({ error: "Access denied" });
      await fs.rm(projPath, { recursive: true, force: true });
      const zipPath = path.join(userDir, `${name}.zip`);
      await fs.rm(zipPath, { force: true }).catch(() => {});
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ error: "Failed to delete project" });
    }
  });

  app.get("/api/projects/:name/files", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const userId = (req as any).user?.claims?.sub;
      if (!userId) return res.status(401).json({ error: "Unauthorized" });
      const name = sanitizeProjectName(req.params.name);
      if (!name) return res.status(400).json({ error: "Invalid project name" });
      const userDir = getUserProjectsDir(userId);
      const projPath = validateProjectPath(userDir, name);
      if (!projPath) return res.status(403).json({ error: "Access denied" });

      async function getTree(dir: string, prefix: string = ""): Promise<any[]> {
        const entries = await fs.readdir(dir, { withFileTypes: true });
        const result: any[] = [];
        for (const entry of entries) {
          if (entry.name === "node_modules" || entry.name === ".git" || entry.name === "__pycache__") continue;
          const relPath = prefix ? `${prefix}/${entry.name}` : entry.name;
          if (entry.isDirectory()) {
            const children = await getTree(path.join(dir, entry.name), relPath);
            result.push({ name: entry.name, path: relPath, type: "dir", children });
          } else {
            const stats = await fs.stat(path.join(dir, entry.name));
            result.push({ name: entry.name, path: relPath, type: "file", size: stats.size });
          }
        }
        return result;
      }

      const tree = await getTree(projPath);
      res.json(tree);
    } catch {
      res.status(404).json({ error: "Project not found" });
    }
  });

  app.get("/api/projects/:name/file", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const userId = (req as any).user?.claims?.sub;
      if (!userId) return res.status(401).json({ error: "Unauthorized" });
      const name = sanitizeProjectName(req.params.name);
      if (!name) return res.status(400).json({ error: "Invalid project name" });
      const userDir = getUserProjectsDir(userId);
      const filePath = (req.query.path as string) || "";
      const fullPath = validateProjectPath(userDir, name, filePath);
      if (!fullPath) return res.status(403).json({ error: "Access denied" });
      const content = await fs.readFile(fullPath, "utf-8");
      res.json({ path: filePath, content });
    } catch {
      res.status(404).json({ error: "File not found" });
    }
  });

  app.get("/api/conversations", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const userId = (req as any).user?.claims?.sub;
      const convs = await chatStorage.getAllConversations(userId);
      res.json(convs);
    } catch (error) {
      console.error("Error fetching conversations:", error);
      res.status(500).json({ error: "Failed to fetch conversations" });
    }
  });

  app.get("/api/conversations/:id", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const id = parseInt(req.params.id as string);
      const userId = (req as any).user?.claims?.sub;
      const conversation = await chatStorage.getConversation(id);
      if (!conversation || (conversation.userId && conversation.userId !== userId)) {
        return res.status(404).json({ error: "Conversation not found" });
      }
      const msgList = await chatStorage.getMessagesByConversation(id);
      res.json({ ...conversation, messages: msgList });
    } catch (error) {
      console.error("Error fetching conversation:", error);
      res.status(500).json({ error: "Failed to fetch conversation" });
    }
  });

  app.post("/api/conversations", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const { title } = req.body;
      const userId = (req as any).user?.claims?.sub;
      const conversation = await chatStorage.createConversation(title || "New Chat", userId);
      res.status(201).json(conversation);
    } catch (error) {
      console.error("Error creating conversation:", error);
      res.status(500).json({ error: "Failed to create conversation" });
    }
  });

  app.delete("/api/conversations/:id", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const id = parseInt(req.params.id as string);
      const userId = (req as any).user?.claims?.sub;
      const conversation = await chatStorage.getConversation(id);
      if (!conversation || (conversation.userId && conversation.userId !== userId)) {
        return res.status(404).json({ error: "Conversation not found" });
      }
      await chatStorage.deleteConversation(id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting conversation:", error);
      res.status(500).json({ error: "Failed to delete conversation" });
    }
  });

  app.post("/api/conversations/:id/messages", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const conversationId = parseInt(req.params.id as string);
      const userId = (req as any).user?.claims?.sub;
      const conv = await chatStorage.getConversation(conversationId);
      if (!conv || (conv.userId && conv.userId !== userId)) {
        return res.status(404).json({ error: "Conversation not found" });
      }
      const { content, model: requestedModel, imageData } = req.body;

      if (!content || typeof content !== "string") {
        return res.status(400).json({ error: "Message content is required" });
      }

      const isAutoMode = !requestedModel || requestedModel === "auto";
      const model = isAutoMode ? autoSelectModel(content, !!imageData) : requestedModel;

      await chatStorage.createMessage(conversationId, "user", content, "text");

      const allMessages = await chatStorage.getMessagesByConversation(conversationId);

      const chatMessages: OpenAI.Chat.Completions.ChatCompletionMessageParam[] = [
        { role: "system", content: ICE_GOVERNANCE_PROMPT },
      ];

      for (const m of allMessages) {
        if (m.role === "user" || m.role === "assistant") {
          chatMessages.push({
            role: m.role as "user" | "assistant",
            content: m.content,
          });
        }
      }

      if (imageData) {
        const lastMsg = chatMessages[chatMessages.length - 1];
        if (lastMsg && lastMsg.role === "user") {
          chatMessages[chatMessages.length - 1] = {
            role: "user",
            content: [
              { type: "text", text: content },
              { type: "image_url", image_url: { url: imageData } },
            ],
          };
        }
      }

      res.setHeader("Content-Type", "text/event-stream");
      res.setHeader("Cache-Control", "no-cache");
      res.setHeader("Connection", "keep-alive");

      let fullResponse = "";
      const allToolCalls: any[] = [];
      const allToolResults: any[] = [];
      let toolRound = 0;

      while (toolRound < MAX_TOOL_ROUNDS) {
        toolRound++;

        const requestParams: any = {
          model,
          messages: chatMessages,
          max_tokens: 8192,
        };

        const modelInfo = AVAILABLE_MODELS.find(m => m.id === model);
        if (modelInfo?.tools) {
          requestParams.tools = TOOL_DEFINITIONS;
          requestParams.tool_choice = "auto";
        }

        const response = await openrouter.chat.completions.create(requestParams);

        const choice = response.choices[0];
        if (!choice) break;

        const message = choice.message;

        if (message.content) {
          fullResponse += message.content;
          res.write(`data: ${JSON.stringify({ type: "token", content: message.content })}\n\n`);
        }

        if (message.tool_calls && message.tool_calls.length > 0) {
          chatMessages.push({
            role: "assistant",
            content: message.content || null,
            tool_calls: message.tool_calls,
          } as any);

          for (const toolCall of message.tool_calls) {
            const fn = (toolCall as any).function;
            const fnName = fn.name;
            let fnArgs: Record<string, any> = {};
            try {
              fnArgs = JSON.parse(fn.arguments);
            } catch {}

            res.write(`data: ${JSON.stringify({
              type: "tool_call",
              tool: fnName,
              args: fnArgs,
              id: toolCall.id,
            })}\n\n`);

            allToolCalls.push({ id: toolCall.id, tool: fnName, args: fnArgs });

            const result = await executeTool(fnName, fnArgs, userId);

            res.write(`data: ${JSON.stringify({
              type: "tool_result",
              tool: fnName,
              result,
              id: toolCall.id,
            })}\n\n`);

            allToolResults.push({ id: toolCall.id, tool: fnName, result });

            chatMessages.push({
              role: "tool",
              tool_call_id: toolCall.id,
              content: JSON.stringify(result),
            } as any);
          }

          continue;
        }

        break;
      }

      const messageType = allToolCalls.length > 0 ? "tool_use" : "text";
      await chatStorage.createMessage(
        conversationId,
        "assistant",
        fullResponse,
        messageType,
        allToolCalls,
        allToolResults
      );

      res.write(`data: ${JSON.stringify({ type: "done", toolCalls: allToolCalls.length, model, autoSelected: isAutoMode })}\n\n`);
      res.end();
    } catch (error: any) {
      console.error("Agent error:", error);
      if (res.headersSent) {
        res.write(`data: ${JSON.stringify({ type: "error", error: error.message || "Agent error" })}\n\n`);
        res.end();
      } else {
        res.status(500).json({ error: error.message || "Failed to process message" });
      }
    }
  });

  app.post("/api/agent/execute-tool", isAuthenticated, async (req: Request, res: Response) => {
    try {
      const { tool, args } = req.body;
      if (!tool) {
        return res.status(400).json({ error: "Tool name is required" });
      }
      const userId = (req as any).user?.claims?.sub;
      const result = await executeTool(tool, args || {}, userId);
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.get("/api/agent/tools", (_req: Request, res: Response) => {
    res.json(TOOL_DEFINITIONS.map(t => ({
      name: t.function.name,
      description: t.function.description,
      parameters: t.function.parameters,
    })));
  });
}

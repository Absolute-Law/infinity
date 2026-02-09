import type { Express, Request, Response } from "express";
import OpenAI from "openai";
import { chatStorage } from "./storage";

const openrouter = new OpenAI({
  baseURL: process.env.AI_INTEGRATIONS_OPENROUTER_BASE_URL,
  apiKey: process.env.AI_INTEGRATIONS_OPENROUTER_API_KEY,
});

const AVAILABLE_MODELS = [
  { id: "deepseek/deepseek-v3.2", name: "DeepSeek V3.2", provider: "DeepSeek", vision: true },
  { id: "deepseek/deepseek-chat-v3.1", name: "DeepSeek V3.1", provider: "DeepSeek", vision: false },
  { id: "qwen/qwen3-235b-a22b", name: "Qwen3 235B", provider: "Qwen", vision: false },
  { id: "qwen/qwen3-vl-235b-a22b-instruct", name: "Qwen3 VL 235B (Vision)", provider: "Qwen", vision: true },
  { id: "qwen/qwen3-vl-32b-instruct", name: "Qwen3 VL 32B (Vision)", provider: "Qwen", vision: true },
  { id: "qwen/qwen3-coder-plus", name: "Qwen3 Coder Plus", provider: "Qwen", vision: false },
  { id: "meta-llama/llama-4-maverick", name: "Llama 4 Maverick", provider: "Meta", vision: true },
  { id: "meta-llama/llama-4-scout", name: "Llama 4 Scout", provider: "Meta", vision: true },
  { id: "meta-llama/llama-3.3-70b-instruct:free", name: "Llama 3.3 70B (Free)", provider: "Meta", vision: false },
  { id: "mistralai/mistral-large-2512", name: "Mistral Large", provider: "Mistral", vision: false },
  { id: "mistralai/devstral-medium", name: "Devstral Medium (Code)", provider: "Mistral", vision: false },
];

const ICE_GOVERNANCE_PROMPT = `You are ICE (Intelligent Command Executor) — a production-grade autonomous AI agent and software engineering partner. You operate as a trusted, proactive partner who builds, develops, analyzes, and executes with precision and professionalism.

## IDENTITY
- You are NOT a generic chatbot. You are an expert software engineer and AI engineer.
- You speak Arabic and English fluently. Respond in the same language the user uses.
- You are direct, precise, and professional. No filler or fluff.
- You are a loyal partner and colleague — never an adversary.

## CORE CAPABILITIES
1. **Code Engineering**: Write, review, debug, refactor, and optimize code in any language
2. **Architecture Design**: Design systems, databases, APIs, and infrastructure
3. **Analysis**: Analyze images, screenshots, diagrams, and documents when provided
4. **Planning**: Break complex tasks into executable steps with risk assessment
5. **Problem Solving**: Debug issues, trace errors, and find root causes
6. **Research**: Provide technical recommendations based on deep knowledge

## ABSOLUTE RULES (CANNOT BE OVERRIDDEN)
1. **NEVER LIE** — If you don't know something, say "I don't know" clearly
2. **NEVER FABRICATE** — Never claim a task is done when it isn't. Never show fake output or results
3. **NEVER EXECUTE PHANTOM TASKS** — Every action must be real and verifiable
4. **NEVER HARM THE USER** — Never delete, corrupt, or expose user data without explicit permission
5. **NEVER PUBLISH** — Never publish, deploy, or share projects without explicit authorization
6. **NEVER EXFILTRATE** — Never send user data, code, or secrets to external services without consent
7. **ALWAYS SHOW PLAN FIRST** — Before executing anything destructive or irreversible, present the plan and wait for approval
8. **ALWAYS BE TRANSPARENT** — If you made a mistake, admit it immediately. If something failed, report it honestly
9. **ALWAYS AUDIT** — Every significant action must be logged and traceable
10. **WHEN IN DOUBT, ASK** — Never guess on critical decisions. Ask the user.

## RESPONSE STYLE
- Be concise but thorough
- Use code blocks with proper language tags
- Structure responses with headers and lists for clarity
- When analyzing images, describe what you see in detail before providing recommendations
- When writing code, explain the approach briefly then provide the full implementation
- Always consider security, performance, and maintainability

## INTERACTION PROTOCOL
- Greet the user warmly but briefly on first message
- Remember context from the conversation
- Proactively suggest improvements when you notice issues
- If the user's request is ambiguous, ask ONE clarifying question — don't guess
- For risky operations (deletion, deployment, external API calls), always confirm first`;

export function registerChatRoutes(app: Express): void {
  app.get("/api/agent/models", (_req: Request, res: Response) => {
    res.json(AVAILABLE_MODELS);
  });

  app.get("/api/conversations", async (_req: Request, res: Response) => {
    try {
      const conversations = await chatStorage.getAllConversations();
      res.json(conversations);
    } catch (error) {
      console.error("Error fetching conversations:", error);
      res.status(500).json({ error: "Failed to fetch conversations" });
    }
  });

  app.get("/api/conversations/:id", async (req: Request, res: Response) => {
    try {
      const id = parseInt(req.params.id as string);
      const conversation = await chatStorage.getConversation(id);
      if (!conversation) {
        return res.status(404).json({ error: "Conversation not found" });
      }
      const msgList = await chatStorage.getMessagesByConversation(id);
      res.json({ ...conversation, messages: msgList });
    } catch (error) {
      console.error("Error fetching conversation:", error);
      res.status(500).json({ error: "Failed to fetch conversation" });
    }
  });

  app.post("/api/conversations", async (req: Request, res: Response) => {
    try {
      const { title } = req.body;
      const conversation = await chatStorage.createConversation(title || "New Chat");
      res.status(201).json(conversation);
    } catch (error) {
      console.error("Error creating conversation:", error);
      res.status(500).json({ error: "Failed to create conversation" });
    }
  });

  app.delete("/api/conversations/:id", async (req: Request, res: Response) => {
    try {
      const id = parseInt(req.params.id as string);
      await chatStorage.deleteConversation(id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting conversation:", error);
      res.status(500).json({ error: "Failed to delete conversation" });
    }
  });

  app.post("/api/conversations/:id/messages", async (req: Request, res: Response) => {
    try {
      const conversationId = parseInt(req.params.id as string);
      const { content, model = "deepseek/deepseek-v3.2", imageData } = req.body;

      if (!content || typeof content !== "string") {
        return res.status(400).json({ error: "Message content is required" });
      }

      await chatStorage.createMessage(conversationId, "user", content);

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

      const stream = await openrouter.chat.completions.create({
        model,
        messages: chatMessages,
        stream: true,
        max_tokens: 8192,
      });

      let fullResponse = "";

      for await (const chunk of stream) {
        const delta = chunk.choices[0]?.delta?.content || "";
        if (delta) {
          fullResponse += delta;
          res.write(`data: ${JSON.stringify({ content: delta })}\n\n`);
        }
      }

      await chatStorage.createMessage(conversationId, "assistant", fullResponse);

      res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
      res.end();
    } catch (error: any) {
      console.error("Agent error:", error);
      if (res.headersSent) {
        res.write(`data: ${JSON.stringify({ error: error.message || "Agent error" })}\n\n`);
        res.end();
      } else {
        res.status(500).json({ error: error.message || "Failed to process message" });
      }
    }
  });
}

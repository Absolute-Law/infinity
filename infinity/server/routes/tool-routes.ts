import type { Express } from "express";
import { slog } from "../logger";
import { isAuthenticated, isApproved } from "../replit_integrations/auth";
import { iceOmega } from "../ice-omega-engine";
import { ragEngine } from "../rag-engine";
import type { InfinityModel } from "../infinity-model";

export function registerToolRoutes(app: Express, infinityModel: InfinityModel) {
  app.get("/api/infinity-model/info", (_req, res) => {
    res.json(infinityModel.getModelInfo());
  });

  app.post("/api/infinity-model/chat", isAuthenticated, isApproved, async (req, res) => {
    const { message, messages = [], mode = "standard", domain = "auto", language = "auto" } = req.body;
    if (!message) return res.status(400).json({ error: "message is required" });

    res.writeHead(200, {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    });

    try {
      const chatMessages = messages.length > 0 ? messages : [{ role: "user", content: message }];
      
      const result = await infinityModel.streamChat(
        {
          messages: chatMessages,
          userMessage: message,
          mode: mode as any,
          domain: domain as any,
          language: language as any,
        },
        (token) => {
          res.write(`data: ${JSON.stringify({ type: "token", content: token })}\n\n`);
        },
        (meta) => {
          res.write(`data: ${JSON.stringify({ type: "meta", ...meta })}\n\n`);
        }
      );

      res.write(`data: ${JSON.stringify({ type: "done", ...result })}\n\n`);
      res.end();
    } catch (err: any) {
      slog(err?.message || "InfinityModel API error", "infinity-model", "error");
      res.write(`data: ${JSON.stringify({ type: "error", error: err?.message || "Unknown error" })}\n\n`);
      res.end();
    }
  });

  app.post("/api/infinity-model/quick", isAuthenticated, isApproved, async (req, res) => {
    const { message, messages = [], domain = "auto", language = "auto" } = req.body;
    if (!message) return res.status(400).json({ error: "message is required" });

    try {
      const chatMessages = messages.length > 0 ? messages : [{ role: "user", content: message }];
      const result = await infinityModel.quickChat({
        messages: chatMessages,
        userMessage: message,
        domain: domain as any,
        language: language as any,
      });
      res.json(result);
    } catch (err: any) {
      slog(err?.message || "InfinityModel Quick error", "infinity-model", "error");
      res.status(500).json({ error: err?.message || "Unknown error" });
    }
  });

  app.get("/api/ice-omega/inventions", isAuthenticated, async (_req, res) => {
    try {
      const inventions = iceOmega.getAllInventions();
      res.json(inventions);
    } catch (err: any) {
      res.status(500).json({ error: err.message || "Failed to get inventions" });
    }
  });

  app.get("/api/ice-omega/health", isAuthenticated, async (_req, res) => {
    try {
      const health = iceOmega.getSystemHealth();
      res.json(health);
    } catch (err: any) {
      res.status(500).json({ error: err.message || "Failed to get system health" });
    }
  });

  app.get("/api/ice-omega/identity", isAuthenticated, async (_req, res) => {
    try {
      const identity = iceOmega.getEntityIdentity();
      res.json(identity);
    } catch (err: any) {
      res.status(500).json({ error: err.message || "Failed to get entity identity" });
    }
  });

  app.post("/api/ice-omega/quantum-decompose", isAuthenticated, async (req, res) => {
    try {
      const { prompt } = req.body;
      if (!prompt || typeof prompt !== "string") {
        return res.status(400).json({ error: "prompt is required and must be a string" });
      }
      const result = iceOmega.quantumDecompose(prompt);
      res.json(result);
    } catch (err: any) {
      res.status(500).json({ error: err.message || "Failed to decompose task" });
    }
  });

  app.post("/api/ice-omega/synthesize", isAuthenticated, async (req, res) => {
    try {
      const { targetDomain, sourceDomain, problem } = req.body;
      if (!targetDomain || !sourceDomain || !problem) {
        return res.status(400).json({ error: "targetDomain, sourceDomain, and problem are all required" });
      }
      const result = iceOmega.synthesizeKnowledge(targetDomain, sourceDomain, problem);
      res.json(result);
    } catch (err: any) {
      res.status(500).json({ error: err.message || "Failed to synthesize knowledge" });
    }
  });

  app.get("/api/ice-omega/inventions/:category", isAuthenticated, async (req, res) => {
    try {
      const { category } = req.params;
      const inventions = iceOmega.getInventionsByCategory(category as string);
      res.json(inventions);
    } catch (err: any) {
      res.status(500).json({ error: err.message || "Failed to get inventions by category" });
    }
  });

  app.get("/api/rag/documents", async (req, res) => {
    try {
      const docs = await ragEngine.getDocuments();
      res.json(docs);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.get("/api/rag/documents/:id", async (req, res) => {
    try {
      const doc = await ragEngine.getDocument(req.params.id);
      if (!doc) return res.status(404).json({ error: "Document not found" });
      res.json(doc);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.post("/api/rag/documents", async (req, res) => {
    try {
      const { title, content, source, fileType, tags } = req.body;
      if (!title || !content) return res.status(400).json({ error: "Title and content are required" });
      const result = await ragEngine.addDocument({ title, content, source, fileType, tags });
      res.json(result);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.delete("/api/rag/documents/:id", async (req, res) => {
    try {
      const deleted = await ragEngine.deleteDocument(req.params.id);
      if (!deleted) return res.status(404).json({ error: "Document not found" });
      res.json({ success: true });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.post("/api/rag/search", async (req, res) => {
    try {
      const { query, limit } = req.body;
      if (!query) return res.status(400).json({ error: "Query is required" });
      const results = await ragEngine.search(query, limit || 5);
      res.json(results);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });
}

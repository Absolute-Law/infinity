import type { Express } from "express";
import { storage } from "../storage";
import { createHash } from "crypto";

export function registerVoiceRoutes(app: Express) {
  app.get("/api/voice/sessions", async (_req, res) => {
    const sessions = await storage.getVoiceSessions();
    res.json(sessions);
  });

  app.post("/api/voice/session/start", async (req, res) => {
    const { locale } = req.body;
    const session = await storage.createVoiceSession({
      locale: locale || "ar-SA",
      status: "idle",
      sttProvider: "whisper",
      ttsProvider: "neural",
    });
    await storage.createAuditLog({
      actor: "user",
      action: "voice.session.started",
      details: `Voice session ${session.id} started (locale: ${session.locale})`,
      severity: "info",
      payload: { sessionId: session.id, locale: session.locale },
    });
    res.json(session);
  });

  app.get("/api/voice/status/:sessionId", async (req, res) => {
    const session = await storage.getVoiceSession(req.params.sessionId);
    if (!session) return res.status(404).json({ message: "Session not found" });
    res.json(session);
  });

  app.post("/api/voice/transcribe", async (req, res) => {
    const { sessionId, text, language, confidence } = req.body;
    const session = await storage.getVoiceSession(sessionId);
    if (!session) return res.status(404).json({ message: "Session not found" });

    const updated = await storage.updateVoiceSession(sessionId, {
      status: "processing",
      transcript: text,
      confidence: confidence || 0,
    });

    await storage.createAuditLog({
      actor: "user",
      action: "voice.transcribed",
      details: `Transcript: "${text}" (confidence: ${confidence}%, lang: ${language})`,
      severity: "info",
      payload: {
        sessionId,
        transcriptChecksum: createHash("sha256").update(text || "").digest("hex"),
        sttConfidence: confidence,
        locale: language,
      },
    });
    res.json(updated);
  });

  app.post("/api/voice/parse", async (req, res) => {
    const { sessionId, command, riskLevel } = req.body;
    const session = await storage.getVoiceSession(sessionId);
    if (!session) return res.status(404).json({ message: "Session not found" });

    if ((session.confidence || 0) < 60) {
      await storage.updateVoiceSession(sessionId, { status: "failed" });
      await storage.createIncident({
        type: "RUNTIME",
        summary: `Voice command blocked: low confidence (${session.confidence}%)`,
        details: { sessionId, confidence: session.confidence, threshold: 60 },
      });
      return res.status(400).json({
        message: `Confidence too low (${session.confidence}% < 60%). Please restate your command.`,
        blocked: true,
      });
    }

    const updated = await storage.updateVoiceSession(sessionId, {
      status: "parsed",
      parsedCommand: command,
      riskLevel: riskLevel || "LOW",
    });
    res.json(updated);
  });

  app.post("/api/voice/confirm", async (req, res) => {
    const { sessionId, confirmationPhrase } = req.body;
    const session = await storage.getVoiceSession(sessionId);
    if (!session) return res.status(404).json({ message: "Session not found" });

    const validPhrases = ["Execute now", "نفّذ الآن", "execute now"];
    if (!validPhrases.includes(confirmationPhrase?.trim())) {
      return res.status(400).json({
        message: "Invalid confirmation phrase. Say \"Execute now\" or \"نفّذ الآن\"",
        blocked: true,
      });
    }

    if (session.riskLevel === "HIGH") {
      return res.status(400).json({
        message: "HIGH RISK: Voice confirmation insufficient. Typed confirmation required in UI.",
        blocked: true,
        requireTyped: true,
      });
    }

    const updated = await storage.updateVoiceSession(sessionId, {
      status: "confirmed",
      confirmed: true,
      endedAt: new Date(),
    });

    await storage.createAuditLog({
      actor: "user",
      action: "voice.confirmed",
      details: `Voice command confirmed: "${session.parsedCommand}"`,
      severity: "warn",
      payload: {
        sessionId,
        confirmationMethod: "voice",
        transcriptChecksum: createHash("sha256").update(session.transcript || "").digest("hex"),
      },
    });
    res.json(updated);
  });

  app.post("/api/voice/cancel", async (req, res) => {
    const { sessionId } = req.body;
    const session = await storage.getVoiceSession(sessionId);
    if (!session) return res.status(404).json({ message: "Session not found" });
    const updated = await storage.updateVoiceSession(sessionId, {
      status: "cancelled",
      endedAt: new Date(),
    });
    res.json(updated);
  });
}

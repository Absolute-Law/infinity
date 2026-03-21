import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { db } from "./db";
import { slog } from "./logger";
import { randomUUID, createHash, createHmac } from "crypto";
import { sql } from "drizzle-orm";
import { registerChatRoutes } from "./replit_integrations/chat";
import { setupAuth, registerAuthRoutes, isAuthenticated, isApproved, getSession } from "./replit_integrations/auth";
import { registerInfinityRoutes } from "./infinity-routes";
import { setupTerminalWebSocket } from "./terminal";
import { InfinityModel } from "./infinity-model";
import OpenAI from "openai";
import { createSafeOpenRouterClient } from "./cost-guard";
import { registerToolRoutes } from "./routes/tool-routes";
import { registerTaskRoutes } from "./routes/task-routes";
import { registerAuditRoutes } from "./routes/audit-routes";
import { registerManagementRoutes } from "./routes/management-routes";
import { registerVoiceRoutes } from "./routes/voice-routes";
import { registerAdminRoutes } from "./routes/admin-routes";
import { registerSuperpowersRoutes } from "./routes/superpowers-routes";
import { registerSandboxRoutes } from "./routes/sandbox-routes";
import { getDailyTokenTotal } from "./replit_integrations/chat/routes";
import { HMAC_SECRET } from "./routes/route-helpers";

let LOCKDOWN_ACTIVE = false;
const lockdownAttempts = new Map<string, { count: number; lastAttempt: number }>();
const MAX_ATTEMPTS = 5;
const ATTEMPT_WINDOW = 15 * 60 * 1000;

const LOCKDOWN_BYPASS_ROUTES = [
  "/api/lockdown/toggle",
  "/api/infinity/status",
];

const OPEN_ROUTES = [
  "/api/login",
  "/api/callback",
  "/api/logout",
  "/api/auth/user",
  "/api/auth/analytics",
  "/api/auth/verify-code",
  "/api/showcase",
  "/api/infinity/status",
  "/api/infinity-model/info",
  "/api/tts/voices",
  "/api/themes",
  "/api/health",
];

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  setupTerminalWebSocket(httpServer, getSession());

  app.get("/api/health", async (_req, res) => {
    const checks: Record<string, { status: string; latencyMs?: number }> = {};
    const start = Date.now();

    try {
      await db.execute(sql`SELECT 1`);
      checks.database = { status: "ok", latencyMs: Date.now() - start };
    } catch {
      checks.database = { status: "down", latencyMs: Date.now() - start };
    }

    const llmStart = Date.now();
    try {
      const openrouterKey = process.env.OPENROUTER_API_KEY;
      if (openrouterKey) {
        const resp = await fetch("https://openrouter.ai/api/v1/models", {
          headers: { "Authorization": `Bearer ${openrouterKey}` },
          signal: AbortSignal.timeout(5000),
        });
        checks.llm = { status: resp.ok ? "ok" : "degraded", latencyMs: Date.now() - llmStart };
      } else {
        const groqKey = process.env.GROQ_API_KEY;
        if (groqKey) {
          const resp = await fetch("https://api.groq.com/openai/v1/models", {
            headers: { "Authorization": `Bearer ${groqKey}` },
            signal: AbortSignal.timeout(5000),
          });
          checks.llm = { status: resp.ok ? "ok" : "degraded", latencyMs: Date.now() - llmStart };
        } else {
          checks.llm = { status: "no_key", latencyMs: 0 };
        }
      }
    } catch {
      checks.llm = { status: "down", latencyMs: Date.now() - llmStart };
    }

    checks.memory = {
      status: "ok",
      latencyMs: 0,
    };

    const allOk = Object.values(checks).every(c => c.status === "ok" || c.status === "no_key");
    const uptime = process.uptime();

    res.status(allOk ? 200 : 503).json({
      status: allOk ? "healthy" : "degraded",
      statusAr: allOk ? "سليم" : "متدهور",
      uptime: Math.floor(uptime),
      uptimeFormatted: `${Math.floor(uptime / 3600)}h ${Math.floor((uptime % 3600) / 60)}m`,
      checks,
      memoryMB: Math.round(process.memoryUsage().heapUsed / 1024 / 1024),
      timestamp: new Date().toISOString(),
    });
  });

  app.get("/api/themes", (_req, res) => {
    res.json([
      { id: "gold", name: "Gold", nameAr: "ذهبي" },
      { id: "ice", name: "Ice Blue", nameAr: "أزرق جليدي" },
      { id: "emerald", name: "Emerald", nameAr: "زمردي" },
      { id: "ruby", name: "Ruby", nameAr: "ياقوتي" },
      { id: "violet", name: "Violet", nameAr: "بنفسجي" },
      { id: "cyan", name: "Cyan", nameAr: "سماوي" },
      { id: "rose", name: "Rose", nameAr: "وردي" },
      { id: "orange", name: "Orange", nameAr: "برتقالي" },
    ]);
  });

  app.post("/api/lockdown/toggle", (req, res) => {
    const ip = req.ip || req.socket.remoteAddress || "unknown";
    const now = Date.now();
    const record = lockdownAttempts.get(ip);
    if (record) {
      if (now - record.lastAttempt < ATTEMPT_WINDOW) {
        if (record.count >= MAX_ATTEMPTS) {
          return res.status(429).json({ error: "Too many attempts. Try again later." });
        }
      } else {
        record.count = 0;
      }
    }

    const { secret, action } = req.body || {};
    const secretHash = createHash("sha256").update(String(secret || "")).digest("hex");
    const expectedHash = createHash("sha256").update(HMAC_SECRET).digest("hex");

    if (secretHash !== expectedHash) {
      const current = lockdownAttempts.get(ip) || { count: 0, lastAttempt: now };
      current.count++;
      current.lastAttempt = now;
      lockdownAttempts.set(ip, current);
      return res.status(403).json({ error: "Access denied" });
    }

    if (record) {
      record.count = 0;
      lockdownAttempts.set(ip, record);
    }

    if (action === "unlock") {
      LOCKDOWN_ACTIVE = false;
      return res.json({ locked: false, message: "System unlocked" });
    } else if (action === "lock") {
      LOCKDOWN_ACTIVE = true;
      return res.json({ locked: true, message: "System locked" });
    }
    return res.status(400).json({ error: "Invalid action. Use 'lock' or 'unlock'" });
  });

  app.use((req, res, next) => {
    if (!LOCKDOWN_ACTIVE) return next();
    const url = req.originalUrl || req.url;
    if (LOCKDOWN_BYPASS_ROUTES.some(r => url === r || url.startsWith(r + "?"))) {
      return next();
    }
    if (url.startsWith("/api/")) {
      return res.status(503).json({
        error: "SYSTEM_LOCKED",
        message: "Infinity is in lockdown mode. All access is restricted.",
        messageAr: "نظام Infinity مقفل. جميع الوصول مقيّد."
      });
    }
    const html = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Infinity - Locked</title>
<style>
*{margin:0;padding:0;box-sizing:border-box}
body{min-height:100vh;display:flex;align-items:center;justify-content:center;background:#0a0e1a;color:#e0e8ff;font-family:'Segoe UI',system-ui,sans-serif;overflow:hidden}
.container{text-align:center;position:relative;z-index:2}
.lock-icon{width:120px;height:120px;margin:0 auto 2rem}
.lock-icon svg{width:100%;height:100%;filter:drop-shadow(0 0 30px rgba(56,189,248,0.4))}
h1{font-size:3rem;font-weight:800;background:linear-gradient(135deg,#38bdf8,#3b82f6,#6366f1);-webkit-background-clip:text;-webkit-text-fill-color:transparent;background-clip:text;margin-bottom:1rem;letter-spacing:0.1em}
.subtitle{font-size:1.1rem;color:#64748b;margin-bottom:0.5rem}
.subtitle-ar{font-size:1.2rem;color:#94a3b8;font-family:'Segoe UI',Tahoma,sans-serif}
.pulse{position:fixed;top:50%;left:50%;transform:translate(-50%,-50%);width:400px;height:400px;border-radius:50%;background:radial-gradient(circle,rgba(56,189,248,0.08) 0%,transparent 70%);animation:pulse 3s ease-in-out infinite}
@keyframes pulse{0%,100%{transform:translate(-50%,-50%) scale(1);opacity:0.5}50%{transform:translate(-50%,-50%) scale(1.3);opacity:0.2}}
.grid{position:fixed;inset:0;background-image:linear-gradient(rgba(56,189,248,0.03) 1px,transparent 1px),linear-gradient(90deg,rgba(56,189,248,0.03) 1px,transparent 1px);background-size:50px 50px}
.snowflake{position:fixed;color:rgba(56,189,248,0.15);font-size:1.5rem;animation:fall linear infinite;pointer-events:none}
@keyframes fall{0%{transform:translateY(-10vh) rotate(0deg);opacity:0}10%{opacity:1}90%{opacity:1}100%{transform:translateY(110vh) rotate(360deg);opacity:0}}
</style>
</head>
<body>
<div class="grid"></div>
<div class="pulse"></div>
<div class="container">
<div class="lock-icon">
<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
<rect x="3" y="11" width="18" height="11" rx="2" ry="2" fill="rgba(56,189,248,0.1)" stroke="#38bdf8"/>
<path d="M7 11V7a5 5 0 0110 0v4" stroke="#38bdf8"/>
<circle cx="12" cy="16" r="1.5" fill="#38bdf8"/>
<line x1="12" y1="17.5" x2="12" y2="19" stroke="#38bdf8" stroke-width="2"/>
</svg>
</div>
<h1>Infinity</h1>
<p class="subtitle">System is in lockdown mode</p>
<p class="subtitle-ar">\u0627\u0644\u0646\u0638\u0627\u0645 \u0641\u064A \u0648\u0636\u0639 \u0627\u0644\u0625\u063A\u0644\u0627\u0642 \u0627\u0644\u0643\u0627\u0645\u0644</p>
</div>
<script>
for(let i=0;i<15;i++){const s=document.createElement('div');s.className='snowflake';s.textContent='\u2744';s.style.left=Math.random()*100+'vw';s.style.animationDuration=(5+Math.random()*10)+'s';s.style.animationDelay=Math.random()*10+'s';s.style.fontSize=(0.8+Math.random()*1.2)+'rem';document.body.appendChild(s)}
</script>
</body>
</html>`;
    return res.status(503).type("html").send(html);
  });

  await setupAuth(app);
  registerAuthRoutes(app);

  const groqForModel = new OpenAI({
    baseURL: "https://api.groq.com/openai/v1",
    apiKey: process.env.GROQ_API_KEY || "",
  });
  const orForModel = createSafeOpenRouterClient();
  const localForModel = process.env.LOCAL_AI_URL ? new OpenAI({
    baseURL: process.env.LOCAL_AI_URL,
    apiKey: process.env.LOCAL_AI_API_KEY || "not-needed",
  }) : null;
  const infinityModel = new InfinityModel(groqForModel, orForModel, null, localForModel);

  app.use("/api", (req, res, next) => {
    const path = req.path;
    if (OPEN_ROUTES.some(r => path === r || req.originalUrl === r || req.originalUrl.startsWith(r + "?") || req.originalUrl.startsWith(r + "/"))) {
      return next();
    }
    if (req.originalUrl.startsWith("/api/admin/")) {
      return isAuthenticated(req, res, (err?: any) => {
        if (err) return next(err);
        next();
      });
    }
    isAuthenticated(req, res, (err?: any) => {
      if (err) return next(err);
      isApproved(req, res, next);
    });
  });

  registerChatRoutes(app);
  registerInfinityRoutes(app);
  registerToolRoutes(app, infinityModel);
  registerTaskRoutes(app);
  registerAuditRoutes(app);
  registerManagementRoutes(app);
  registerVoiceRoutes(app);
  registerAdminRoutes(app);
  registerSuperpowersRoutes(app);
  registerSandboxRoutes(app);

  app.get("/api/tokens/daily", isAuthenticated, (req, res) => {
    const userId = (req as any).user?.claims?.sub;
    const stats = getDailyTokenTotal(userId);
    res.json({ ...stats, date: new Date().toDateString() });
  });

  return httpServer;
}

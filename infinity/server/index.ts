import express, { type Request, Response, NextFunction } from "express";
import { registerRoutes } from "./routes";
import { serveStatic } from "./static";
import { createServer } from "http";
import { seedDatabase } from "./seed";
import rateLimit from "express-rate-limit";
import cors from "cors";

const app = express();
const httpServer = createServer(app);

declare module "http" {
  interface IncomingMessage {
    rawBody: unknown;
  }
}

app.set("trust proxy", 1);

const replitDomains = process.env.REPLIT_DOMAINS
  ? process.env.REPLIT_DOMAINS.split(",").map(d => d.trim()).filter(Boolean)
  : [];

app.use(cors({
  origin: (origin, callback) => {
    if (!origin) {
      return callback(null, true);
    }
    let hostname: string;
    try {
      hostname = new URL(origin).hostname;
    } catch {
      return callback(new Error("CORS: invalid origin"), false);
    }
    const isDev = process.env.NODE_ENV !== "production";
    const isReplitDev = /\.replit\.dev$/.test(hostname);
    const isReplitCo = /\.repl\.co$/.test(hostname);
    const isLocalhost = hostname === "localhost" || hostname === "127.0.0.1";
    const isExplicitlyAllowed = replitDomains.some(d => origin === `https://${d}`);
    if (isExplicitlyAllowed) {
      return callback(null, true);
    }
    if (isDev && (isReplitDev || isReplitCo || isLocalhost)) {
      return callback(null, true);
    }
    if (!isDev && replitDomains.length === 0 && (isReplitDev || isReplitCo)) {
      return callback(null, true);
    }
    return callback(new Error("CORS: origin not allowed"), false);
  },
  credentials: true,
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"],
}));

const globalLimiter = rateLimit({
  windowMs: 1 * 60 * 1000,
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many requests, please try again later." },
  skip: (req) => !req.path.startsWith("/api"),
});

const chatLimiter = rateLimit({
  windowMs: 1 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many chat requests. Please wait a moment." },
});

const ttsLimiter = rateLimit({
  windowMs: 1 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many TTS requests. Please wait." },
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many auth attempts. Please try again later." },
});

app.use(globalLimiter);
app.use("/api/agent/chat", chatLimiter);
app.use("/api/conversations", chatLimiter);
app.use("/api/tts", ttsLimiter);
app.use("/api/login", authLimiter);
app.use("/api/callback", authLimiter);

app.use(
  express.json({
    limit: "10mb",
    verify: (req, _res, buf) => {
      req.rawBody = buf;
    },
  }),
);

app.use(express.urlencoded({ extended: false, limit: "10mb" }));

type LogLevel = "info" | "warn" | "error" | "debug";

export function log(message: string, source = "express", level: LogLevel = "info") {
  const entry = {
    ts: new Date().toISOString(),
    level,
    module: source,
    msg: message,
  };
  if (level === "error") {
    console.error(JSON.stringify(entry));
  } else if (level === "warn") {
    console.warn(JSON.stringify(entry));
  } else {
    console.log(JSON.stringify(entry));
  }
}

function sanitizeString(val: string): string {
  return val
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/javascript:/gi, "")
    .replace(/on\w+\s*=/gi, "")
    .replace(/data:\s*text\/html/gi, "")
    .replace(/['";]\s*(?:DROP|ALTER|DELETE|INSERT|UPDATE|TRUNCATE|EXEC)\s/gi, "")
    .replace(/(\b(?:UNION|SELECT)\b.*\b(?:FROM|WHERE)\b)/gi, "")
    .replace(/--\s/g, "")
    .replace(/\/\*[\s\S]*?\*\//g, "");
}

function sanitizeBody(val: unknown, _key?: string): unknown {
  if (typeof val === "string") return sanitizeString(val);
  if (Array.isArray(val)) return val.map((v, i) => sanitizeBody(v, String(i)));
  if (val && typeof val === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      out[sanitizeString(k)] = sanitizeBody(v, k);
    }
    return out;
  }
  return val;
}

app.use((req, _res, next) => {
  if (req.body && typeof req.body === "object" && req.path.startsWith("/api")) {
    req.body = sanitizeBody(req.body);
  }
  next();
});

app.use((req, res, next) => {
  const start = Date.now();
  const path = req.path;
  let capturedJsonResponse: Record<string, unknown> | undefined = undefined;

  const originalResJson = res.json;
  res.json = function (bodyJson, ...args) {
    capturedJsonResponse = bodyJson;
    return originalResJson.apply(res, [bodyJson, ...args]);
  };

  res.on("finish", () => {
    const duration = Date.now() - start;
    if (path.startsWith("/api")) {
      const level: LogLevel = res.statusCode >= 500 ? "error" : res.statusCode >= 400 ? "warn" : "info";
      const logData: Record<string, unknown> = {
        ts: new Date().toISOString(),
        level,
        module: "http",
        method: req.method,
        path,
        status: res.statusCode,
        durationMs: duration,
      };
      if (capturedJsonResponse && res.statusCode >= 400) {
        logData.response = JSON.stringify(capturedJsonResponse).slice(0, 500);
      }
      if (level === "error") {
        console.error(JSON.stringify(logData));
      } else if (level === "warn") {
        console.warn(JSON.stringify(logData));
      } else {
        console.log(JSON.stringify(logData));
      }
    }
  });

  next();
});

(async () => {
  await registerRoutes(httpServer, app);

  try {
    await seedDatabase();
  } catch (err: any) {
    log(err?.message || String(err), "seed", "error");
  }

  app.use((err: any, _req: Request, res: Response, next: NextFunction) => {
    const status = err.status || err.statusCode || 500;
    const message = err.message || "Internal Server Error";

    const errorEntry = {
      ts: new Date().toISOString(),
      level: "error",
      module: "error-handler",
      msg: message,
      status,
      stack: err.stack || undefined,
    };
    console.error(JSON.stringify(errorEntry));

    if (res.headersSent) {
      return next(err);
    }

    return res.status(status).json({ message });
  });

  // importantly only setup vite in development and after
  // setting up all the other routes so the catch-all route
  // doesn't interfere with the other routes
  if (process.env.NODE_ENV === "production") {
    serveStatic(app);
  } else {
    const { setupVite } = await import("./vite");
    await setupVite(httpServer, app);
  }

  // ALWAYS serve the app on the port specified in the environment variable PORT
  // Other ports are firewalled. Default to 5000 if not specified.
  // this serves both the API and the client.
  // It is the only port that is not firewalled.
  const port = parseInt(process.env.PORT || "5000", 10);

  let retryCount = 0;
  const MAX_RETRIES = 2;

  httpServer.on("error", (err: NodeJS.ErrnoException) => {
    if (err.code === "EADDRINUSE" && retryCount < MAX_RETRIES) {
      retryCount++;
      log(`Port ${port} in use — retry ${retryCount}/${MAX_RETRIES} in 2s...`, "express", "warn");
      setTimeout(() => {
        httpServer.listen({ port, host: "0.0.0.0", reusePort: true }, () => {
          log(`serving on port ${port} (retry #${retryCount})`);
        });
      }, 2000);
    } else if (err.code === "EADDRINUSE") {
      log(`Port ${port} still in use after ${MAX_RETRIES} retries — exiting`, "express", "error");
      process.exit(1);
    } else {
      log(`Server error: ${err.message}`, "express", "error");
      process.exit(1);
    }
  });

  httpServer.listen(
    { port, host: "0.0.0.0", reusePort: true },
    () => { log(`serving on port ${port}`); },
  );
})();

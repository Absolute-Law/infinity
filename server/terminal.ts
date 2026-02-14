import { Server } from "http";
import { WebSocketServer, WebSocket } from "ws";
import { spawn } from "child_process";
import { log } from "./index";
import { URL } from "url";
import type { IncomingMessage } from "http";
import type { Duplex } from "stream";

const MAX_SESSIONS = 3;
const IDLE_TIMEOUT = 10 * 60 * 1000;
let activeSessionCount = 0;

export function setupTerminalWebSocket(httpServer: Server, sessionParser: any) {
  const wss = new WebSocketServer({ noServer: true });

  httpServer.on("upgrade", (request: IncomingMessage, socket: Duplex, head: Buffer) => {
    const pathname = new URL(request.url || "", `http://${request.headers.host}`).pathname;
    if (pathname !== "/ws/terminal") return;

    sessionParser(request as any, {} as any, () => {
      const user = (request as any).session?.passport?.user;
      if (!user) {
        log("Terminal WebSocket rejected: no auth", "terminal");
        socket.write("HTTP/1.1 401 Unauthorized\r\n\r\n");
        socket.destroy();
        return;
      }

      if (activeSessionCount >= MAX_SESSIONS) {
        log("Terminal WebSocket rejected: max sessions", "terminal");
        socket.write("HTTP/1.1 429 Too Many Requests\r\n\r\n");
        socket.destroy();
        return;
      }

      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit("connection", ws, request);
      });
    });
  });

  wss.on("connection", (ws: WebSocket) => {
    activeSessionCount++;
    log(`Terminal connected (active: ${activeSessionCount})`, "terminal");

    const shell = spawn("bash", ["-i"], {
      env: { ...process.env, TERM: "xterm-256color", PS1: "\\u@infinity:\\w$ " },
      cwd: process.env.HOME || "/home/runner",
      stdio: ["pipe", "pipe", "pipe"],
    });

    let idleTimer = setTimeout(() => {
      log("Terminal idle timeout", "terminal");
      if (!shell.killed) shell.kill();
      ws.close();
    }, IDLE_TIMEOUT);

    const resetIdle = () => {
      clearTimeout(idleTimer);
      idleTimer = setTimeout(() => {
        log("Terminal idle timeout", "terminal");
        if (!shell.killed) shell.kill();
        ws.close();
      }, IDLE_TIMEOUT);
    };

    shell.stdout?.on("data", (data: Buffer) => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(data);
      }
    });

    shell.stderr?.on("data", (data: Buffer) => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(data);
      }
    });

    ws.on("message", (data: Buffer | string) => {
      resetIdle();
      const msg = data.toString();
      try {
        const parsed = JSON.parse(msg);
        if (parsed.type === "resize") return;
      } catch {}
      shell.stdin?.write(msg);
    });

    shell.on("exit", (code) => {
      clearTimeout(idleTimer);
      activeSessionCount = Math.max(0, activeSessionCount - 1);
      log(`Shell exited code ${code} (active: ${activeSessionCount})`, "terminal");
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(`\r\n[Process exited with code ${code}]\r\n`);
        ws.close();
      }
    });

    ws.on("close", () => {
      clearTimeout(idleTimer);
      activeSessionCount = Math.max(0, activeSessionCount - 1);
      log(`Terminal disconnected (active: ${activeSessionCount})`, "terminal");
      if (!shell.killed) shell.kill();
    });

    ws.on("error", (err) => {
      clearTimeout(idleTimer);
      log(`Terminal error: ${err.message}`, "terminal");
      if (!shell.killed) shell.kill();
    });
  });
}

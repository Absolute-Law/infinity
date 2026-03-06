import { useEffect, useRef, useState, useCallback } from "react";
import { useTranslation } from "react-i18next";
import { Terminal as XTerm } from "@xterm/xterm";
import { FitAddon } from "@xterm/addon-fit";
import "@xterm/xterm/css/xterm.css";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Terminal as TerminalIcon, Power, PowerOff, Trash2, Plus } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";

const PROMPT = "\x1b[33m\u221E \u276F \x1b[0m";

const WELCOME_BANNER = [
  "\x1b[33m\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\x1b[0m",
  "\x1b[33m  \u221E  Infinity Platform Terminal\x1b[0m",
  "\x1b[90m  Powered by Infinity Agent | All tools available\x1b[0m",
  "\x1b[90m  Type commands or questions in any language\x1b[0m",
  "\x1b[33m\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\u2501\x1b[0m",
].join("\r\n");

export default function TerminalPage() {
  const { t } = useTranslation();
  const termRef = useRef<HTMLDivElement>(null);
  const xtermRef = useRef<XTerm | null>(null);
  const fitAddonRef = useRef<FitAddon | null>(null);
  const [connected, setConnected] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const conversationIdRef = useRef<number | null>(null);
  const inputBufferRef = useRef("");
  const isStreamingRef = useRef(false);
  const [isStreaming, setIsStreaming] = useState(false);

  const writePrompt = useCallback(() => {
    xtermRef.current?.write(PROMPT);
  }, []);

  const initTerminal = useCallback(() => {
    if (xtermRef.current) {
      xtermRef.current.dispose();
    }

    const term = new XTerm({
      cursorBlink: true,
      fontSize: 14,
      fontFamily: "'JetBrains Mono', 'Fira Code', 'Cascadia Code', Menlo, Monaco, 'Courier New', monospace",
      theme: {
        background: "#0a0a0a",
        foreground: "#e4e4e7",
        cursor: "#38bdf8",
        selectionBackground: "#38bdf833",
        black: "#09090b",
        red: "#ef4444",
        green: "#22c55e",
        yellow: "#eab308",
        blue: "#3b82f6",
        magenta: "#a855f7",
        cyan: "#06b6d4",
        white: "#e4e4e7",
      },
      allowTransparency: true,
      scrollback: 5000,
    });

    const fitAddon = new FitAddon();
    term.loadAddon(fitAddon);

    if (termRef.current) {
      termRef.current.innerHTML = "";
      term.open(termRef.current);
      fitAddon.fit();
    }

    xtermRef.current = term;
    fitAddonRef.current = fitAddon;

    return term;
  }, []);

  const sendToAgent = useCallback(async (inputLine: string) => {
    const convId = conversationIdRef.current;
    if (!convId || !xtermRef.current) return;

    isStreamingRef.current = true;
    setIsStreaming(true);
    const term = xtermRef.current;

    try {
      const response = await fetch(`/api/conversations/${convId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: inputLine, model: "auto" }),
      });

      if (!response.ok) {
        term.write("\r\n\x1b[31mError: Failed to send message\x1b[0m\r\n");
        writePrompt();
        isStreamingRef.current = false;
        setIsStreaming(false);
        return;
      }

      const reader = response.body?.getReader();
      const decoder = new TextDecoder();
      let sseBuffer = "";
      let gotDoneOrError = false;

      if (reader) {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          sseBuffer += decoder.decode(value, { stream: true });
          const lines = sseBuffer.split("\n");
          sseBuffer = lines.pop() || "";

          for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed || !trimmed.startsWith("data: ")) continue;
            try {
              const event = JSON.parse(trimmed.slice(6));

              switch (event.type) {
                case "token": {
                  const content = (event.content || "").replace(/\n/g, "\r\n");
                  term.write(content);
                  break;
                }
                case "tool_call": {
                  const toolName = event.tool || "unknown";
                  const argsStr = event.args
                    ? (event.args.command || event.args.path || event.args.url || event.args.query || JSON.stringify(event.args).slice(0, 80))
                    : "";
                  term.write(`\r\n\x1b[33m\u26A1 [${toolName}] \x1b[0m\x1b[90m${argsStr}\x1b[0m\r\n`);
                  break;
                }
                case "tool_result": {
                  const result = event.result;
                  if (result) {
                    if (result.error && !result.success) {
                      const errText = (result.error || "").replace(/\n/g, "\r\n");
                      term.write(`\x1b[31m${errText}\x1b[0m\r\n`);
                    } else if (result.output) {
                      const output = result.output.replace(/\n/g, "\r\n");
                      term.write(`${output}\r\n`);
                    }
                  }
                  break;
                }
                case "orchestration": {
                  const orchEvent = event.event || "";
                  if (orchEvent === "plan") {
                    const subtaskCount = event.totalSubtasks || 0;
                    term.write(`\r\n\x1b[36m[Plan] ${subtaskCount} subtasks\x1b[0m\r\n`);
                  } else if (orchEvent === "subtask_start") {
                    const agentName = event.agentNameAr || event.agentName || "";
                    term.write(`\x1b[36m[${agentName}] ${event.subtaskDesc || "working..."}\x1b[0m\r\n`);
                  } else if (orchEvent === "subtask_done") {
                    term.write(`\x1b[32m[Done]\x1b[0m\r\n`);
                  }
                  break;
                }
                case "done": {
                  gotDoneOrError = true;
                  term.write("\r\n");
                  writePrompt();
                  break;
                }
                case "error": {
                  gotDoneOrError = true;
                  const errMsg = (event.error || "Unknown error").replace(/\n/g, "\r\n");
                  term.write(`\r\n\x1b[31mError: ${errMsg}\x1b[0m\r\n`);
                  writePrompt();
                  break;
                }
              }
            } catch {
            }
          }
        }
      }

      if (!gotDoneOrError) {
        term.write("\r\n");
        writePrompt();
      }
    } catch (err: any) {
      term.write(`\r\n\x1b[31mError: ${err.message || "Connection failed"}\x1b[0m\r\n`);
      writePrompt();
    } finally {
      isStreamingRef.current = false;
      setIsStreaming(false);
    }
  }, [writePrompt]);

  const setupInputHandler = useCallback((term: XTerm) => {
    term.onData((data) => {
      if (isStreamingRef.current) return;

      if (data === "\r" || data === "\n") {
        const line = inputBufferRef.current;
        inputBufferRef.current = "";
        term.write("\r\n");
        if (line) {
          sendToAgent(line);
        } else {
          writePrompt();
        }
      } else if (data === "\x7f" || data === "\b") {
        if (inputBufferRef.current.length > 0) {
          inputBufferRef.current = inputBufferRef.current.slice(0, -1);
          term.write("\b \b");
        }
      } else if (data >= " " || data === "\t") {
        inputBufferRef.current += data;
        term.write(data);
      }
    });
  }, [sendToAgent, writePrompt]);

  const connect = useCallback(async () => {
    if (connecting) return;
    setConnecting(true);

    try {
      const term = initTerminal();

      const res = await fetch("/api/conversations");
      if (!res.ok) throw new Error("Failed to fetch conversations");
      const conversations = await res.json();

      let convId: number | null = null;
      const existing = conversations.find((c: any) => c.title === "Terminal Session");
      if (existing) {
        convId = existing.id;
      } else {
        const createRes = await apiRequest("POST", "/api/conversations", { title: "Terminal Session" });
        const newConv = await createRes.json();
        convId = newConv.id;
      }

      conversationIdRef.current = convId;
      setConnected(true);

      term.write(WELCOME_BANNER);
      term.write("\r\n\r\n");
      writePrompt();

      setupInputHandler(term);
      term.focus();
    } catch (err: any) {
      xtermRef.current?.write(`\r\n\x1b[31mConnection failed: ${err.message}\x1b[0m\r\n`);
    } finally {
      setConnecting(false);
    }
  }, [connecting, initTerminal, writePrompt, setupInputHandler]);

  const disconnect = useCallback(() => {
    conversationIdRef.current = null;
    inputBufferRef.current = "";
    isStreamingRef.current = false;
    setIsStreaming(false);
    setConnected(false);
    if (xtermRef.current) {
      xtermRef.current.write("\r\n\x1b[31m[Disconnected]\x1b[0m\r\n");
    }
  }, []);

  const clearTerminal = useCallback(() => {
    if (xtermRef.current) {
      xtermRef.current.clear();
      xtermRef.current.write("\x1b[2J\x1b[H");
      writePrompt();
    }
  }, [writePrompt]);

  const newSession = useCallback(async () => {
    if (isStreamingRef.current) return;
    setConnecting(true);

    try {
      const createRes = await apiRequest("POST", "/api/conversations", { title: "Terminal Session" });
      const newConv = await createRes.json();
      conversationIdRef.current = newConv.id;
      inputBufferRef.current = "";

      if (xtermRef.current) {
        xtermRef.current.clear();
        xtermRef.current.write("\x1b[2J\x1b[H");
        xtermRef.current.write(WELCOME_BANNER);
        xtermRef.current.write("\r\n\r\n");
        writePrompt();
        xtermRef.current.focus();
      }

      setConnected(true);
    } catch (err: any) {
      xtermRef.current?.write(`\r\n\x1b[31mFailed to create session: ${err.message}\x1b[0m\r\n`);
    } finally {
      setConnecting(false);
    }
  }, [writePrompt]);

  useEffect(() => {
    connect();

    const handleResize = () => {
      if (fitAddonRef.current) {
        fitAddonRef.current.fit();
      }
    };

    window.addEventListener("resize", handleResize);

    return () => {
      window.removeEventListener("resize", handleResize);
      if (xtermRef.current) {
        xtermRef.current.dispose();
      }
    };
  }, []);

  return (
    <div className="h-full flex flex-col" data-testid="terminal-page">
      <div className="flex items-center justify-between gap-4 p-4 border-b border-border flex-wrap">
        <div className="flex items-center gap-3">
          <TerminalIcon className="w-6 h-6" />
          <div>
            <h1 className="text-xl font-bold" data-testid="text-terminal-title">
              {t("terminal.title", "Infinity Platform Terminal")}
            </h1>
            <p className="text-sm text-muted-foreground">
              {t("terminal.subtitle", "AI-powered terminal with full agent capabilities")}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Badge
            variant={connected ? "default" : "secondary"}
            className={connected ? "bg-emerald-500/20 text-emerald-500 border-emerald-500/30" : ""}
            data-testid="badge-terminal-status"
          >
            {connected
              ? t("terminal.connected", "Connected")
              : connecting
                ? t("terminal.connecting", "Connecting...")
                : t("terminal.disconnected", "Disconnected")}
          </Badge>
          {connected && (
            <>
              <Button size="sm" variant="outline" onClick={clearTerminal} disabled={isStreaming} data-testid="button-terminal-clear">
                <Trash2 className="w-4 h-4 me-1" />
                {t("terminal.clear", "Clear")}
              </Button>
              <Button size="sm" variant="outline" onClick={newSession} disabled={isStreaming || connecting} data-testid="button-terminal-new-session">
                <Plus className="w-4 h-4 me-1" />
                {t("terminal.newSession", "New Session")}
              </Button>
              <Button size="sm" variant="outline" onClick={disconnect} data-testid="button-terminal-disconnect">
                <PowerOff className="w-4 h-4 me-1" />
                {t("terminal.disconnect", "Disconnect")}
              </Button>
            </>
          )}
          {!connected && (
            <Button size="sm" onClick={connect} disabled={connecting} data-testid="button-terminal-connect">
              <Power className="w-4 h-4 me-1" />
              {t("terminal.connect", "Connect")}
            </Button>
          )}
        </div>
      </div>
      <div className="flex-1 p-2 bg-[#0a0a0a] overflow-hidden" dir="ltr">
        <div
          ref={termRef}
          className="h-full w-full"
          data-testid="terminal-container"
        />
      </div>
    </div>
  );
}
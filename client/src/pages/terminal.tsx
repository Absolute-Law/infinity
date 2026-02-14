import { useEffect, useRef, useState, useCallback } from "react";
import { useTranslation } from "react-i18next";
import { Terminal as XTerm } from "@xterm/xterm";
import { FitAddon } from "@xterm/addon-fit";
import "@xterm/xterm/css/xterm.css";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Terminal as TerminalIcon, Power, PowerOff, RefreshCw } from "lucide-react";

export default function TerminalPage() {
  const { t } = useTranslation();
  const termRef = useRef<HTMLDivElement>(null);
  const xtermRef = useRef<XTerm | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const fitAddonRef = useRef<FitAddon | null>(null);
  const [connected, setConnected] = useState(false);
  const [connecting, setConnecting] = useState(false);

  const connect = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) return;
    setConnecting(true);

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

    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    const ws = new WebSocket(`${protocol}//${window.location.host}/ws/terminal`);
    ws.binaryType = "arraybuffer";

    ws.onopen = () => {
      setConnected(true);
      setConnecting(false);
      term.focus();
    };

    ws.onmessage = (event) => {
      const data = event.data instanceof ArrayBuffer
        ? new TextDecoder().decode(event.data)
        : event.data;
      term.write(data);
    };

    ws.onclose = () => {
      setConnected(false);
      setConnecting(false);
      term.write("\r\n\x1b[31m[Disconnected]\x1b[0m\r\n");
    };

    ws.onerror = () => {
      setConnected(false);
      setConnecting(false);
    };

    term.onData((data) => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(data);
      }
    });

    wsRef.current = ws;
  }, []);

  const disconnect = useCallback(() => {
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
    setConnected(false);
  }, []);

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
      disconnect();
      if (xtermRef.current) {
        xtermRef.current.dispose();
      }
    };
  }, [connect, disconnect]);

  return (
    <div className="h-full flex flex-col" data-testid="terminal-page">
      <div className="flex items-center justify-between gap-4 p-4 border-b border-border flex-wrap">
        <div className="flex items-center gap-3">
          <TerminalIcon className="w-6 h-6" />
          <div>
            <h1 className="text-xl font-bold" data-testid="text-terminal-title">
              {t("terminal.title", "Shell to Web")}
            </h1>
            <p className="text-sm text-muted-foreground">
              {t("terminal.subtitle", "Full interactive terminal in your browser")}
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
          {connected ? (
            <Button size="sm" variant="outline" onClick={disconnect} data-testid="button-terminal-disconnect">
              <PowerOff className="w-4 h-4 me-1" />
              {t("terminal.disconnect", "Disconnect")}
            </Button>
          ) : (
            <Button size="sm" onClick={connect} disabled={connecting} data-testid="button-terminal-connect">
              {connecting ? (
                <RefreshCw className="w-4 h-4 me-1 animate-spin" />
              ) : (
                <Power className="w-4 h-4 me-1" />
              )}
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

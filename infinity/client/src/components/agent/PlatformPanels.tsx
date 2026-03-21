import { useState, useRef, useEffect, useCallback } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Terminal,
  Code2,
  Globe,
  GitBranch,
  X,
  Play,
  Loader2,
  ArrowLeft,
  ArrowRight,
  RotateCw,
  ExternalLink,
  CheckCircle2,
  AlertCircle,
  Clock,
  Trash2,
  Copy,
} from "lucide-react";
import { Terminal as XTerm } from "@xterm/xterm";
import { FitAddon } from "@xterm/addon-fit";
import "@xterm/xterm/css/xterm.css";
import { useToast } from "@/hooks/use-toast";
import type { WorkflowStep } from "./AgentToolbar";

export type PanelType = "terminal" | "sandbox" | "browser" | "workflow";

interface PanelTabConfig {
  id: PanelType;
  icon: typeof Terminal;
  labelKey: string;
  labelDefault: string;
}

const PANEL_TABS: PanelTabConfig[] = [
  { id: "terminal", icon: Terminal, labelKey: "panels.terminal", labelDefault: "Terminal" },
  { id: "sandbox", icon: Code2, labelKey: "panels.sandbox", labelDefault: "Sandbox" },
  { id: "browser", icon: Globe, labelKey: "panels.browser", labelDefault: "Browser" },
  { id: "workflow", icon: GitBranch, labelKey: "panels.workflow", labelDefault: "Workflow" },
];

interface PlatformPanelsProps {
  activePanel: PanelType | null;
  onSetActivePanel: (panel: PanelType | null) => void;
  workflowSteps: WorkflowStep[];
  browserUrl?: string;
}

export function PanelToolbar({ activePanel, onSetActivePanel }: { activePanel: PanelType | null; onSetActivePanel: (panel: PanelType | null) => void }) {
  const { t } = useTranslation();

  return (
    <div className="flex items-center gap-0.5" data-testid="panel-toolbar">
      {PANEL_TABS.map((tab) => {
        const Icon = tab.icon;
        const isActive = activePanel === tab.id;
        return (
          <Button
            key={tab.id}
            size="icon"
            variant={isActive ? "default" : "ghost"}
            className={`w-7 h-7 ${isActive ? "" : "text-muted-foreground"}`}
            title={t(tab.labelKey, tab.labelDefault)}
            onClick={() => onSetActivePanel(isActive ? null : tab.id)}
            data-testid={`button-panel-${tab.id}`}
          >
            <Icon className="w-3.5 h-3.5" />
          </Button>
        );
      })}
    </div>
  );
}

export function PanelContainer({ activePanel, onSetActivePanel, workflowSteps, browserUrl }: PlatformPanelsProps) {
  if (!activePanel) return null;

  return (
    <div className="bg-background flex flex-col h-full min-h-0" data-testid="panel-container">
      <div className="h-10 flex items-center justify-between px-2 border-b border-border bg-muted/30 shrink-0 gap-1">
        <Button
          size="sm"
          variant="ghost"
          className="lg:hidden h-8 px-2 text-xs gap-1 text-muted-foreground shrink-0"
          onClick={() => onSetActivePanel(null)}
          data-testid="button-panel-back"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>رجوع</span>
        </Button>
        <div className="flex items-center gap-0.5 overflow-x-auto scrollbar-none flex-1">
          {PANEL_TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activePanel === tab.id;
            return (
              <PanelTabButton
                key={tab.id}
                icon={Icon}
                label={tab.labelDefault}
                isActive={isActive}
                onClick={() => onSetActivePanel(tab.id)}
                testId={`panel-tab-${tab.id}`}
              />
            );
          })}
        </div>
        <Button size="icon" variant="ghost" className="w-7 h-7 shrink-0" onClick={() => onSetActivePanel(null)} data-testid="button-close-panel">
          <X className="w-3.5 h-3.5" />
        </Button>
      </div>
      <div className="flex-1 min-h-0 overflow-hidden">
        {activePanel === "terminal" && <TerminalPanel />}
        {activePanel === "sandbox" && <SandboxPanel />}
        {activePanel === "browser" && <BrowserPanel initialUrl={browserUrl} />}
        {activePanel === "workflow" && <WorkflowPanel steps={workflowSteps} />}
      </div>
    </div>
  );
}

function PanelTabButton({ icon: Icon, label, isActive, onClick, testId }: { icon: typeof Terminal; label: string; isActive: boolean; onClick: () => void; testId: string }) {
  return (
    <button
      className={`flex items-center gap-1 px-2 py-1 rounded text-[10px] font-medium transition-colors shrink-0 ${
        isActive ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
      }`}
      onClick={onClick}
      data-testid={testId}
      title={label}
    >
      <Icon className="w-3 h-3" />
      <span>{label}</span>
    </button>
  );
}

function TerminalPanel() {
  const termRef = useRef<HTMLDivElement>(null);
  const xtermRef = useRef<XTerm | null>(null);
  const fitAddonRef = useRef<FitAddon | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const [connected, setConnected] = useState(false);

  const connect = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) return;

    const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
    const ws = new WebSocket(`${proto}//${window.location.host}/ws/terminal`);
    wsRef.current = ws;

    ws.onopen = () => {
      setConnected(true);
      xtermRef.current?.write("\r\n\x1b[32mConnected to terminal\x1b[0m\r\n");
    };

    ws.binaryType = "arraybuffer";
    ws.onmessage = (evt) => {
      if (typeof evt.data === "string") {
        xtermRef.current?.write(evt.data);
      } else if (evt.data instanceof ArrayBuffer) {
        xtermRef.current?.write(new Uint8Array(evt.data));
      }
    };

    ws.onclose = () => {
      setConnected(false);
      xtermRef.current?.write("\r\n\x1b[31m[Disconnected]\x1b[0m\r\n");
    };

    ws.onerror = () => {
      setConnected(false);
    };
  }, []);

  useEffect(() => {
    const term = new XTerm({
      cursorBlink: true,
      fontSize: 13,
      fontFamily: "'JetBrains Mono', 'Fira Code', Menlo, Monaco, monospace",
      theme: {
        background: "#0a0a0a",
        foreground: "#e4e4e7",
        cursor: "#d4af37",
        selectionBackground: "#d4af3733",
      },
      allowTransparency: true,
      scrollback: 3000,
    });

    const fitAddon = new FitAddon();
    term.loadAddon(fitAddon);

    if (termRef.current) {
      termRef.current.innerHTML = "";
      term.open(termRef.current);
      setTimeout(() => fitAddon.fit(), 50);
    }

    xtermRef.current = term;
    fitAddonRef.current = fitAddon;

    term.onData((data) => {
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(data);
      }
    });

    term.write("\x1b[33m∞ Infinity Terminal Panel\x1b[0m\r\n");

    connect();

    const handleResize = () => fitAddon.fit();
    window.addEventListener("resize", handleResize);
    const resizeObserver = new ResizeObserver(() => setTimeout(() => fitAddon.fit(), 50));
    if (termRef.current) resizeObserver.observe(termRef.current);

    return () => {
      window.removeEventListener("resize", handleResize);
      resizeObserver.disconnect();
      wsRef.current?.close();
      term.dispose();
    };
  }, []);

  return (
    <div className="h-full flex flex-col">
      <div className="flex items-center gap-2 px-2 py-1 bg-[#0a0a0a]">
        <Badge variant={connected ? "default" : "secondary"} className={`text-[9px] h-4 ${connected ? "bg-emerald-500/20 text-emerald-500 border-emerald-500/30" : ""}`}>
          {connected ? "Connected" : "Disconnected"}
        </Badge>
        {!connected && (
          <Button size="sm" variant="ghost" className="h-5 text-[10px] px-1.5" onClick={connect} data-testid="button-terminal-reconnect">
            Reconnect
          </Button>
        )}
      </div>
      <div ref={termRef} className="flex-1 bg-[#0a0a0a] px-1" dir="ltr" data-testid="panel-terminal-container" />
    </div>
  );
}

function SandboxPanel() {
  const { t } = useTranslation();
  const { toast } = useToast();
  const [language, setLanguage] = useState<string>("javascript");
  const [code, setCode] = useState("");
  const [output, setOutput] = useState("");
  const [error, setError] = useState("");
  const [running, setRunning] = useState(false);
  const [exitCode, setExitCode] = useState<number | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const run = async () => {
    if (!code.trim() || running) return;
    setRunning(true);
    setOutput("");
    setError("");
    setExitCode(null);

    try {
      const res = await fetch("/api/sandbox/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, language }),
      });

      if (!res.ok) {
        const err = await res.json();
        setError(err.error || "Execution failed");
        setExitCode(1);
        return;
      }

      const result = await res.json();
      setOutput(result.output || "");
      setError(result.error || "");
      setExitCode(result.exitCode);

      if (result.timedOut) {
        setError((prev) => prev + "\n[Execution timed out after 15s]");
      }
    } catch (err: any) {
      setError(err.message || "Network error");
      setExitCode(1);
    } finally {
      setRunning(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      run();
    }
    if (e.key === "Tab") {
      e.preventDefault();
      const textarea = textareaRef.current;
      if (textarea) {
        const start = textarea.selectionStart;
        const end = textarea.selectionEnd;
        const newValue = code.substring(0, start) + "  " + code.substring(end);
        setCode(newValue);
        setTimeout(() => {
          textarea.selectionStart = textarea.selectionEnd = start + 2;
        }, 0);
      }
    }
  };

  return (
    <div className="h-full flex flex-col" data-testid="panel-sandbox">
      <div className="flex items-center gap-2 px-2 py-1.5 border-b border-border shrink-0">
        <Select value={language} onValueChange={setLanguage}>
          <SelectTrigger className="w-[120px] h-7 text-[11px]" data-testid="select-sandbox-language">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="javascript">JavaScript</SelectItem>
            <SelectItem value="python">Python</SelectItem>
            <SelectItem value="bash">Bash</SelectItem>
          </SelectContent>
        </Select>
        <Button size="sm" className="h-7 text-[11px] gap-1" onClick={run} disabled={running || !code.trim()} data-testid="button-sandbox-run">
          {running ? <Loader2 className="w-3 h-3 animate-spin" /> : <Play className="w-3 h-3" />}
          {running ? t("sandbox.running", "Running...") : t("sandbox.run", "Run")}
        </Button>
        <span className="text-[10px] text-muted-foreground ms-auto">Ctrl+Enter</span>
        <Button size="icon" variant="ghost" className="w-6 h-6" onClick={() => { setCode(""); setOutput(""); setError(""); setExitCode(null); }} data-testid="button-sandbox-clear">
          <Trash2 className="w-3 h-3" />
        </Button>
        <Button
          size="icon"
          variant="ghost"
          className="w-6 h-6"
          onClick={() => { navigator.clipboard.writeText(output || error); toast({ title: t("common.copied", "Copied") }); }}
          data-testid="button-sandbox-copy"
        >
          <Copy className="w-3 h-3" />
        </Button>
      </div>
      <div className="flex-1 flex min-h-0">
        <div className="flex-1 min-w-0 border-e border-border">
          <textarea
            ref={textareaRef}
            value={code}
            onChange={(e) => setCode(e.target.value)}
            onKeyDown={handleKeyDown}
            className="w-full h-full resize-none bg-[#0a0a0a] text-emerald-400 font-mono text-xs p-3 outline-none"
            placeholder={language === "javascript" ? "console.log('Hello, world!');" : language === "python" ? "print('Hello, world!')" : "echo 'Hello, world!'"}
            spellCheck={false}
            dir="ltr"
            data-testid="textarea-sandbox-code"
          />
        </div>
        <div className="flex-1 min-w-0 bg-[#0a0a0a] overflow-auto">
          <div className="p-3">
            {exitCode !== null && (
              <div className={`flex items-center gap-1.5 mb-2 text-[10px] ${exitCode === 0 ? "text-emerald-400" : "text-red-400"}`}>
                {exitCode === 0 ? <CheckCircle2 className="w-3 h-3" /> : <AlertCircle className="w-3 h-3" />}
                Exit code: {exitCode}
              </div>
            )}
            {output && <pre className="text-xs font-mono text-zinc-300 whitespace-pre-wrap" data-testid="sandbox-output">{output}</pre>}
            {error && <pre className="text-xs font-mono text-red-400 whitespace-pre-wrap mt-1" data-testid="sandbox-error">{error}</pre>}
            {!output && !error && exitCode === null && (
              <p className="text-xs text-zinc-600 font-mono">{t("sandbox.placeholder", "Output will appear here...")}</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function BrowserPanel({ initialUrl }: { initialUrl?: string }) {
  const { t } = useTranslation();
  const [url, setUrl] = useState(initialUrl || "");
  const [loadedUrl, setLoadedUrl] = useState(initialUrl || "");
  const [history, setHistory] = useState<string[]>(initialUrl ? [initialUrl] : []);
  const [historyIndex, setHistoryIndex] = useState(initialUrl ? 0 : -1);
  const iframeRef = useRef<HTMLIFrameElement>(null);

  const navigate = (newUrl: string) => {
    if (!newUrl.trim()) return;
    let normalized = newUrl.trim();
    if (!/^https?:\/\//i.test(normalized)) {
      normalized = "https://" + normalized;
    }
    setLoadedUrl(normalized);
    setUrl(normalized);
    const newHistory = [...history.slice(0, historyIndex + 1), normalized];
    setHistory(newHistory);
    setHistoryIndex(newHistory.length - 1);
  };

  const goBack = () => {
    if (historyIndex > 0) {
      const newIndex = historyIndex - 1;
      setHistoryIndex(newIndex);
      setLoadedUrl(history[newIndex]);
      setUrl(history[newIndex]);
    }
  };

  const goForward = () => {
    if (historyIndex < history.length - 1) {
      const newIndex = historyIndex + 1;
      setHistoryIndex(newIndex);
      setLoadedUrl(history[newIndex]);
      setUrl(history[newIndex]);
    }
  };

  const refresh = () => {
    if (iframeRef.current && loadedUrl) {
      iframeRef.current.src = loadedUrl;
    }
  };

  useEffect(() => {
    if (initialUrl && initialUrl !== loadedUrl) {
      navigate(initialUrl);
    }
  }, [initialUrl]);

  return (
    <div className="h-full flex flex-col" data-testid="panel-browser">
      <div className="flex items-center gap-1.5 px-2 py-1.5 border-b border-border shrink-0">
        <Button size="icon" variant="ghost" className="w-6 h-6" onClick={goBack} disabled={historyIndex <= 0} data-testid="button-browser-back">
          <ArrowLeft className="w-3 h-3" />
        </Button>
        <Button size="icon" variant="ghost" className="w-6 h-6" onClick={goForward} disabled={historyIndex >= history.length - 1} data-testid="button-browser-forward">
          <ArrowRight className="w-3 h-3" />
        </Button>
        <Button size="icon" variant="ghost" className="w-6 h-6" onClick={refresh} data-testid="button-browser-refresh">
          <RotateCw className="w-3 h-3" />
        </Button>
        <form
          className="flex-1"
          onSubmit={(e) => { e.preventDefault(); navigate(url); }}
        >
          <Input
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder={t("browser.urlPlaceholder", "Enter URL...")}
            className="h-7 text-xs font-mono"
            dir="ltr"
            data-testid="input-browser-url"
          />
        </form>
        {loadedUrl && (
          <Button size="icon" variant="ghost" className="w-6 h-6" onClick={() => window.open(loadedUrl, "_blank")} data-testid="button-browser-external">
            <ExternalLink className="w-3 h-3" />
          </Button>
        )}
      </div>
      <div className="flex-1 min-h-0 bg-background">
        {loadedUrl ? (
          <iframe
            ref={iframeRef}
            src={loadedUrl}
            className="w-full h-full border-0"
            sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
            title="Browser Preview"
            data-testid="iframe-browser-preview"
          />
        ) : (
          <div className="flex items-center justify-center h-full text-sm text-muted-foreground">
            <div className="text-center space-y-2">
              <Globe className="w-8 h-8 mx-auto text-muted-foreground/30" />
              <p>{t("browser.empty", "Enter a URL above to preview")}</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function WorkflowPanel({ steps }: { steps: WorkflowStep[] }) {
  const { t } = useTranslation();

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "done":
        return <CheckCircle2 className="w-4 h-4 text-emerald-500" />;
      case "running":
        return <Loader2 className="w-4 h-4 text-primary animate-spin" />;
      case "failed":
        return <AlertCircle className="w-4 h-4 text-destructive" />;
      default:
        return <Clock className="w-4 h-4 text-muted-foreground" />;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "done": return "border-emerald-500/30 bg-emerald-500/5";
      case "running": return "border-primary/30 bg-primary/5";
      case "failed": return "border-destructive/30 bg-destructive/5";
      default: return "border-border bg-muted/30";
    }
  };

  const getConnectorColor = (status: string) => {
    switch (status) {
      case "done": return "bg-emerald-500";
      case "running": return "bg-primary";
      case "failed": return "bg-destructive";
      default: return "bg-border";
    }
  };

  if (steps.length === 0) {
    return (
      <div className="h-full flex items-center justify-center" data-testid="panel-workflow-empty">
        <div className="text-center space-y-2">
          <GitBranch className="w-8 h-8 mx-auto text-muted-foreground/30" />
          <p className="text-sm text-muted-foreground">{t("workflow.empty", "No workflow steps yet")}</p>
          <p className="text-xs text-muted-foreground">{t("workflow.emptyHint", "Workflow steps will appear here during task execution")}</p>
        </div>
      </div>
    );
  }

  return (
    <ScrollArea className="h-full" data-testid="panel-workflow">
      <div className="p-4 space-y-0">
        {steps.map((step, i) => (
          <div key={i} className="flex gap-3" data-testid={`workflow-step-${i}`}>
            <div className="flex flex-col items-center">
              <div className={`w-8 h-8 rounded-full border flex items-center justify-center ${getStatusColor(step.status)}`}>
                {getStatusIcon(step.status)}
              </div>
              {i < steps.length - 1 && (
                <div className={`w-0.5 flex-1 my-1 ${getConnectorColor(step.status)}`} />
              )}
            </div>
            <div className={`flex-1 pb-4 ${i < steps.length - 1 ? "" : ""}`}>
              <div className="flex items-center gap-2">
                <p className="text-sm font-medium">{step.stepAr || step.step}</p>
                <Badge
                  variant="outline"
                  className={`text-[9px] h-4 px-1.5 ${
                    step.status === "done" ? "text-emerald-500 border-emerald-500/30" :
                    step.status === "running" ? "text-primary border-primary/30" :
                    step.status === "failed" ? "text-destructive border-destructive/30" :
                    "text-muted-foreground"
                  }`}
                >
                  {step.status}
                </Badge>
              </div>
              {step.detail && (
                <p className="text-xs text-muted-foreground mt-1">{step.detail}</p>
              )}
              {step.timestamp > 0 && (
                <p className="text-[10px] text-muted-foreground mt-0.5">
                  {new Date(step.timestamp).toLocaleTimeString()}
                </p>
              )}
            </div>
          </div>
        ))}
      </div>
    </ScrollArea>
  );
}

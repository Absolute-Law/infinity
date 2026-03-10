import { useState, useRef, useCallback, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  X,
  Minus,
  Send,
  Loader2,
  Sparkles,
  User,
  GripHorizontal,
  Maximize2,
  Terminal,
  FileCode,
  FolderOpen,
  Search,
  BarChart3,
  Monitor,
  PenLine,
  Wrench,
  CheckCircle2,
  XCircle,
  ChevronDown,
  ChevronRight,
  Cpu,
  Package,
} from "lucide-react";
import DOMPurify from "dompurify";
import type { Conversation } from "@shared/schema";
import { MiniAnimatedLogo } from "@/components/infinity-entity-overlay";

interface AgentModel {
  id: string;
  name: string;
  provider: string;
  vision: boolean;
  tools: boolean;
}

interface FloatingWidgetProps {
  visible: boolean;
  onClose: () => void;
  onOpen: () => void;
  syncConversationId?: number | null;
}

interface MiniToolCall {
  type: "tool_call";
  tool: string;
  args: Record<string, any>;
  id: string;
}

interface MiniToolResult {
  type: "tool_result";
  tool: string;
  result: { success: boolean; output: string; error?: string };
  id: string;
}

interface MiniMessage {
  role: "user" | "assistant";
  content: string;
  toolCalls?: MiniToolCall[];
  toolResults?: MiniToolResult[];
}

const TOOL_ICONS: Record<string, any> = {
  execute_shell: Terminal,
  read_file: FileCode,
  write_file: PenLine,
  list_directory: FolderOpen,
  search_files: Search,
  analyze_code: BarChart3,
  system_info: Monitor,
  create_project: FolderOpen,
  package_project: Package,
  list_projects: FolderOpen,
};

function getToolLabel(tool: string, t: (key: string, fallback: string) => string): string {
  return t(`agent.toolLabel_${tool}`, tool);
}

function MiniToolBlock({ tc, tr }: { tc: MiniToolCall; tr?: MiniToolResult }) {
  const { t } = useTranslation();
  const [expanded, setExpanded] = useState(false);
  const Icon = TOOL_ICONS[tc.tool] || Wrench;
  const label = getToolLabel(tc.tool, t);
  const result = tr?.result;

  return (
    <div className="border border-border rounded text-[10px] overflow-hidden my-1 bg-muted/20">
      <button
        className="flex items-center gap-1.5 w-full px-2 py-1 hover-elevate"
        onClick={() => setExpanded(!expanded)}
        data-testid={`widget-tool-${tc.id}`}
      >
        <Icon className="w-2.5 h-2.5 text-primary" />
        <span className="font-mono">{label}</span>
        {result?.success && <CheckCircle2 className="w-2.5 h-2.5 text-emerald-400 ml-auto" />}
        {result && !result.success && <XCircle className="w-2.5 h-2.5 text-red-400 ml-auto" />}
        {!result && <Loader2 className="w-2.5 h-2.5 animate-spin text-primary ml-auto" />}
        {expanded ? <ChevronDown className="w-2.5 h-2.5" /> : <ChevronRight className="w-2.5 h-2.5" />}
      </button>
      {expanded && result && (
        <pre className="px-2 py-1 border-t border-border text-[9px] font-mono whitespace-pre-wrap break-all max-h-24 overflow-y-auto">
          {result.output?.slice(0, 500) || result.error || t("agent.noOutput", "(no output)")}
        </pre>
      )}
    </div>
  );
}

function MiniMarkdown({ content }: { content: string }) {
  const truncated = content.length > 2000 ? content.slice(0, 2000) + "..." : content;
  const parts = truncated.split(/(```[\s\S]*?```)/g);
  return (
    <div className="text-[11px] leading-relaxed space-y-1">
      {parts.map((part, i) => {
        if (part.startsWith("```")) {
          const code = part.slice(3, -3).split("\n").slice(1).join("\n") || part.slice(3, -3);
          return (
            <pre key={i} className="bg-muted/40 rounded p-1.5 text-[10px] font-mono overflow-x-auto max-h-32 overflow-y-auto">
              {code}
            </pre>
          );
        }
        const formatted = part
          .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
          .replace(/`(.*?)`/g, '<code class="bg-muted px-1 rounded text-[10px] font-mono text-primary">$1</code>');
        return <div key={i} className="whitespace-pre-wrap" dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(formatted) }} />;
      })}
    </div>
  );
}

export function FloatingWidget({ visible, onClose, onOpen, syncConversationId }: FloatingWidgetProps) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const [minimized, setMinimized] = useState(false);
  const [position, setPosition] = useState({ x: 20, y: 100 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<MiniMessage[]>([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamingContent, setStreamingContent] = useState("");
  const [liveToolCalls, setLiveToolCalls] = useState<MiniToolCall[]>([]);
  const [liveToolResults, setLiveToolResults] = useState<MiniToolResult[]>([]);
  const [status, setStatus] = useState("");
  const [lastModel, setLastModel] = useState("");
  const [conversationId, setConversationId] = useState<number | null>(null);
  const [avatarState, setAvatarState] = useState<"idle" | "thinking" | "processing" | "success" | "error" | "listening">("idle");
  const widgetRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const lastSyncedIdRef = useRef<number | null>(null);

  const { data: models } = useQuery<AgentModel[]>({
    queryKey: ["/api/agent/models"],
  });

  const { data: conversations } = useQuery<Conversation[]>({
    queryKey: ["/api/conversations"],
    refetchInterval: 5000,
  });

  useEffect(() => {
    if (!visible || isStreaming) return;

    const targetId = syncConversationId || null;
    let convToLoad: number | null = targetId;

    if (!convToLoad && conversations && conversations.length > 0) {
      const sorted = [...conversations].sort((a, b) => {
        const da = new Date((a as any).updatedAt || a.createdAt).getTime();
        const db = new Date((b as any).updatedAt || b.createdAt).getTime();
        return db - da;
      });
      convToLoad = sorted[0]?.id || null;
    }

    if (convToLoad && convToLoad !== lastSyncedIdRef.current) {
      lastSyncedIdRef.current = convToLoad;
      setConversationId(convToLoad);
      fetch(`/api/conversations/${convToLoad}`)
        .then(r => { if (!r.ok) throw new Error("Failed"); return r.json(); })
        .then(data => {
          if (data?.messages?.length > 0) {
            const mapped: MiniMessage[] = data.messages.map((m: any) => ({
              role: m.role === "user" ? "user" as const : "assistant" as const,
              content: m.content || "",
              toolCalls: m.toolCalls,
              toolResults: m.toolResults,
            }));
            setMessages(mapped);
          }
        })
        .catch(() => {});
    }
  }, [visible, conversations, isStreaming, syncConversationId]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, streamingContent, liveToolCalls]);

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    if (widgetRef.current) {
      setIsDragging(true);
      setDragOffset({
        x: e.clientX - position.x,
        y: e.clientY - position.y,
      });
    }
  }, [position]);

  useEffect(() => {
    if (!isDragging) return;

    const handleMouseMove = (e: MouseEvent) => {
      const newX = Math.max(0, Math.min(window.innerWidth - 380, e.clientX - dragOffset.x));
      const newY = Math.max(0, Math.min(window.innerHeight - 100, e.clientY - dragOffset.y));
      setPosition({ x: newX, y: newY });
    };

    const handleMouseUp = () => {
      setIsDragging(false);
    };

    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);
    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
    };
  }, [isDragging, dragOffset]);

  const ensureConversation = async (): Promise<number> => {
    if (conversationId) return conversationId;
    const res = await fetch("/api/conversations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: t("widget.title", "Infinity Quick Chat") }),
    });
    const conv: Conversation = await res.json();
    setConversationId(conv.id);
    return conv.id;
  };

  const sendMessage = async () => {
    if (!input.trim() || isStreaming) return;
    const content = input.trim();
    setInput("");
    setIsStreaming(true);
    setStreamingContent("");
    setLiveToolCalls([]);
    setLiveToolResults([]);
    setStatus(t("agent.thinking", "Thinking..."));

    setMessages(prev => [...prev, { role: "user", content }]);
    setAvatarState("thinking");

    try {
      const convId = await ensureConversation();
      const response = await fetch(`/api/conversations/${convId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content, model: "auto" }),
      });

      if (!response.ok) throw new Error("Failed");

      const reader = response.body?.getReader();
      const decoder = new TextDecoder();
      let accumulated = "";
      let sseBuffer = "";
      let hasError = false;
      const toolCalls: MiniToolCall[] = [];
      const toolResults: MiniToolResult[] = [];

      if (reader) {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          sseBuffer += decoder.decode(value, { stream: true });
          const lines = sseBuffer.split("\n");
          sseBuffer = lines.pop() || "";
          for (const line of lines) {
            if (line.startsWith("data: ")) {
              try {
                const event = JSON.parse(line.slice(6));
                if (event.type === "token" && event.content) {
                  accumulated += event.content;
                  setStreamingContent(accumulated);
                  setStatus("");
                  setAvatarState("processing");
                }
                if (event.type === "tool_call") {
                  setStatus(t("agent.usingTool", "Using tool: {{tool}}", { tool: getToolLabel(event.tool, t) }));
                  const tc: MiniToolCall = { type: "tool_call", tool: event.tool, args: event.args, id: event.id };
                  toolCalls.push(tc);
                  setLiveToolCalls([...toolCalls]);
                  setAvatarState("processing");
                }
                if (event.type === "tool_result") {
                  setStatus(t("agent.processing", "Processing..."));
                  const tr: MiniToolResult = { type: "tool_result", tool: event.tool, result: event.result, id: event.id };
                  toolResults.push(tr);
                  setLiveToolResults([...toolResults]);
                }
                if (event.type === "done") {
                  setStatus("");
                  if (event.model) setLastModel(event.model);
                  setAvatarState("success");
                  setTimeout(() => setAvatarState("idle"), 3000);
                }
                if (event.type === "error") {
                  hasError = true;
                  accumulated = event.error || t("common.error", "Error occurred");
                  setStatus("");
                  setAvatarState("error");
                  setTimeout(() => setAvatarState("idle"), 3000);
                }
              } catch {}
            }
          }
        }
      }

      if (!accumulated.trim() && !hasError) {
        accumulated = t("agent.emptyResponse", "No response was received. Please try again.");
        setAvatarState("error");
        setTimeout(() => setAvatarState("idle"), 3000);
      }

      setMessages(prev => [...prev, {
        role: "assistant",
        content: accumulated,
        toolCalls: toolCalls.length > 0 ? toolCalls : undefined,
        toolResults: toolResults.length > 0 ? toolResults : undefined,
      }]);
    } catch {
      setMessages(prev => [...prev, { role: "assistant", content: t("common.error", "Error occurred") }]);
      setAvatarState("error");
      setTimeout(() => setAvatarState("idle"), 3000);
    } finally {
      setIsStreaming(false);
      setStreamingContent("");
      setLiveToolCalls([]);
      setLiveToolResults([]);
      setStatus("");
      qc.invalidateQueries({ queryKey: ["/api/conversations"] });
      if (conversationId) {
        qc.invalidateQueries({ queryKey: ["/api/conversations", conversationId] });
      }
    }
  };

  if (!visible) {
    return (
      <button
        className="fixed bottom-4 start-4 z-[9999] w-10 h-10 sm:w-11 sm:h-11 rounded-full flex items-center justify-center transition-all duration-300 hover:scale-110 active:scale-95"
        onClick={onOpen}
        data-testid="button-open-widget"
        style={{
          zIndex: 9999,
          background: "hsla(200,80%,50%,0.2)",
          backdropFilter: "blur(12px)",
          boxShadow: "0 0 20px -5px hsla(200,80%,50%,0.25)",
          border: "1.5px solid hsla(200,80%,50%,0.35)",
        }}
      >
        <Sparkles className="w-4 h-4 sm:w-5 sm:h-5 text-[hsl(200,80%,50%)]" />
      </button>
    );
  }

  if (minimized) {
    return (
      <div
        ref={widgetRef}
        className="fixed z-[9999] flex items-center gap-2 flex-wrap rounded-full bg-card border border-border shadow-xl px-4 py-2 cursor-move select-none"
        style={{ left: position.x, top: position.y, zIndex: 9999 }}
        onMouseDown={handleMouseDown}
        data-testid="widget-minimized"
      >
        <MiniAnimatedLogo size={22} />
        <span className="text-xs font-semibold">ICE</span>
        {isStreaming && <Loader2 className="w-3 h-3 animate-spin text-primary" />}
        {lastModel && (
          <Badge variant="outline" className="text-[9px] font-mono" data-testid="widget-badge-model">
            {models?.find(m => m.id === lastModel)?.name?.split(" ")[0] || t("widget.autoModel", "Auto Select")}
          </Badge>
        )}
        <Button size="icon" variant="ghost" onClick={(e) => { e.stopPropagation(); setMinimized(false); }} data-testid="button-widget-expand">
          <Maximize2 className="w-3.5 h-3.5" />
        </Button>
        <Button size="icon" variant="ghost" onClick={(e) => { e.stopPropagation(); onClose(); }} data-testid="button-widget-close-mini">
          <X className="w-3.5 h-3.5" />
        </Button>
      </div>
    );
  }

  return (
    <div
      ref={widgetRef}
      className="fixed z-[9999] w-[360px] rounded-xl border border-border bg-card shadow-2xl flex flex-col overflow-hidden"
      style={{ left: position.x, top: position.y, zIndex: 9999, maxHeight: "min(520px, calc(100vh - 40px))" }}
      data-testid="widget-expanded"
    >
      <div
        className="flex items-center gap-2 flex-wrap px-3 py-2 bg-primary/5 border-b border-border cursor-move select-none"
        onMouseDown={handleMouseDown}
      >
        <GripHorizontal className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
        <MiniAnimatedLogo size={28} />
        <div className="flex-1 min-w-0">
          <div className="text-xs font-semibold truncate" data-testid="widget-title">{t("widget.iceTitle", "آيس — ICE")}</div>
          <div className="text-[9px] text-muted-foreground flex items-center gap-1 flex-wrap">
            <Cpu className="w-2.5 h-2.5" />
            {lastModel ? (
              <span data-testid="widget-model-name">{models?.find(m => m.id === lastModel)?.name || "Auto"}</span>
            ) : (
              <span data-testid="widget-model-name">{t("widget.autoModel", "Auto Select")}</span>
            )}
          </div>
        </div>
        <Button size="icon" variant="ghost" onClick={() => setMinimized(true)} data-testid="button-widget-minimize">
          <Minus className="w-3.5 h-3.5" />
        </Button>
        <Button size="icon" variant="ghost" onClick={onClose} data-testid="button-widget-close">
          <X className="w-3.5 h-3.5" />
        </Button>
      </div>

      <div ref={scrollRef} className="flex-1 overflow-y-auto p-3 space-y-3" style={{ maxHeight: "360px" }}>
        {messages.length === 0 && !isStreaming && (
          <div className="text-center py-6">
            <div className="flex justify-center mb-2">
              <MiniAnimatedLogo size={40} />
            </div>
            <p className="text-[11px] text-muted-foreground" data-testid="widget-empty-text">
              {t("widget.emptyMessage", "اسألني أي شيء يا ملكي. أنا آيس.")}
            </p>
            <div className="flex flex-wrap justify-center gap-1 mt-3">
              {[Terminal, FileCode, Search, BarChart3].map((Icon, i) => (
                <Badge key={i} variant="outline" className="text-[9px] gap-1">
                  <Icon className="w-2.5 h-2.5 text-primary" />
                  {["Shell", "Code", "Search", "Analyze"][i]}
                </Badge>
              ))}
            </div>
          </div>
        )}

        {messages.map((msg, i) => (
          <div key={i} className={`flex gap-2 ${msg.role === "user" ? "justify-end" : "justify-start"}`} data-testid={`widget-msg-${msg.role}-${i}`}>
            {msg.role === "assistant" && (
              <MiniAnimatedLogo size={18} />
            )}
            <div className={`max-w-[85%] rounded-lg px-2.5 py-1.5 ${
              msg.role === "user"
                ? "bg-primary text-primary-foreground text-[11px]"
                : "bg-muted/30 border border-border"
            }`}>
              {msg.role === "assistant" && msg.toolCalls && msg.toolCalls.length > 0 && (
                <div>
                  {msg.toolCalls.map((tc, j) => (
                    <MiniToolBlock key={tc.id || j} tc={tc} tr={msg.toolResults?.find(r => r.id === tc.id) || msg.toolResults?.[j]} />
                  ))}
                </div>
              )}
              {msg.role === "assistant" ? (
                <MiniMarkdown content={msg.content} />
              ) : (
                <span className="whitespace-pre-wrap">{msg.content}</span>
              )}
            </div>
            {msg.role === "user" && (
              <div className="w-5 h-5 rounded bg-secondary flex items-center justify-center shrink-0 mt-0.5">
                <User className="w-3 h-3 text-secondary-foreground" />
              </div>
            )}
          </div>
        ))}

        {isStreaming && (
          <div className="flex gap-2 justify-start" data-testid="widget-streaming">
            <MiniAnimatedLogo size={18} />
            <div className="max-w-[85%] rounded-lg px-2.5 py-1.5 bg-muted/30 border border-border">
              {liveToolCalls.length > 0 && (
                <div>
                  {liveToolCalls.map((tc, i) => (
                    <MiniToolBlock key={tc.id || i} tc={tc} tr={liveToolResults.find(r => r.id === tc.id)} />
                  ))}
                </div>
              )}
              {streamingContent ? (
                <MiniMarkdown content={streamingContent} />
              ) : (
                <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground py-0.5">
                  <Loader2 className="w-3 h-3 animate-spin text-primary" />
                  {status || t("agent.thinking", "Thinking...")}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      <div className="border-t border-border p-2">
        <div className="flex items-end gap-1.5">
          <Textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                sendMessage();
              }
            }}
            placeholder={t("widget.placeholder", "اسأل آيس...")}
            className="resize-none min-h-[36px] max-h-[80px] text-[11px] rounded-lg"
            rows={1}
            disabled={isStreaming}
            data-testid="widget-input"
          />
          <Button
            size="icon"
            onClick={sendMessage}
            disabled={isStreaming || !input.trim()}
            data-testid="widget-send"
          >
            {isStreaming ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
          </Button>
        </div>
        <div className="flex items-center justify-center gap-1.5 mt-1.5 text-[9px] text-muted-foreground flex-wrap">
          <Cpu className="w-2.5 h-2.5" />
          {t("widget.autoNote", "آيس — الاختيار التلقائي مفعّل")}
        </div>
      </div>
    </div>
  );
}
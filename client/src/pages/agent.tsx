import { useState, useRef, useEffect, useCallback } from "react";
import { useTranslation } from "react-i18next";
import { useQuery, useMutation } from "@tanstack/react-query";
import DOMPurify from "dompurify";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import {
  Send,
  Plus,
  Trash2,
  Bot,
  User,
  ImagePlus,
  Camera,
  Loader2,
  MessageSquare,
  Cpu,
  Eye,
  X,
  Terminal,
  FileCode,
  FolderOpen,
  Search,
  BarChart3,
  Monitor,
  CheckCircle2,
  XCircle,
  ChevronDown,
  ChevronRight,
  Wrench,
  Zap,
  PenLine,
  Sparkles,
  Package,
  Globe,
  Database,
  Download,
  Scissors,
  Move,
  Copy,
  Info,
  FileSearch,
  Play,
  PackagePlus,
  Mic,
  MicOff,
  Bell,
  BellOff,
  Share2,
  Users,
  FileText,
  ArrowLeft,
  PanelLeftOpen,
  Settings2,
  Crown,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import type { Conversation, Message } from "@shared/schema";
import { useNotifications } from "@/hooks/use-notifications";
import { useInfinityEntity } from "@/hooks/use-infinity-entity";

interface AgentModel {
  id: string;
  name: string;
  provider: string;
  vision: boolean;
  tools: boolean;
  description?: string;
}

interface ConversationWithMessages extends Conversation {
  messages: Message[];
}

interface ToolCallEvent {
  type: "tool_call";
  tool: string;
  args: Record<string, any>;
  id: string;
}

interface ToolResultEvent {
  type: "tool_result";
  tool: string;
  result: {
    tool: string;
    success: boolean;
    output: string;
    error?: string;
    metadata?: Record<string, any>;
  };
  id: string;
}

interface StreamEvent {
  type: "token" | "tool_call" | "tool_result" | "done" | "error" | "orchestration";
  content?: string;
  tool?: string;
  args?: Record<string, any>;
  result?: any;
  id?: string;
  error?: string;
  toolCalls?: number;
  event?: string;
  orchestration?: any;
}

interface OrchestrationInfo {
  strategy: string;
  totalSubtasks: number;
  completedSubtasks: number;
  currentAgent: string;
  currentAgentAr: string;
  currentModel: string;
  chief?: { name: string; nameAr: string; icon: string; toolCount: number };
  subtasks: { id: number; description: string; agent: string; agentName: string; agentNameAr: string; icon?: string; model: string }[];
  agentsUsed: { id: string; name?: string; nameAr?: string; icon?: string }[];
}

const TOOL_ICONS: Record<string, any> = {
  execute_shell: Terminal,
  read_file: FileCode,
  write_file: PenLine,
  edit_file: Scissors,
  list_directory: FolderOpen,
  search_files: Search,
  find_files: FileSearch,
  analyze_code: BarChart3,
  system_info: Monitor,
  file_info: Info,
  create_project: FolderOpen,
  package_project: Package,
  list_projects: FolderOpen,
  web_fetch: Globe,
  http_request: Globe,
  run_sql: Database,
  delete_path: Trash2,
  move_rename: Move,
  copy_path: Copy,
  download_file: Download,
  install_packages: PackagePlus,
  run_javascript: Play,
  run_python: Play,
};

function getToolLabel(tool: string, t: (key: string, fallback: string) => string): string {
  return t(`agent.toolLabel_${tool}`, tool);
}

function ToolCallBlock({ toolCall, toolResult, isLive }: {
  toolCall: ToolCallEvent;
  toolResult?: ToolResultEvent;
  isLive?: boolean;
}) {
  const { t } = useTranslation();
  const [expanded, setExpanded] = useState(false);
  const Icon = TOOL_ICONS[toolCall.tool] || Wrench;
  const label = getToolLabel(toolCall.tool, t);
  const result = toolResult?.result;
  const isSuccess = result?.success;

  let argsPreview = "";
  if (toolCall.args.command) argsPreview = toolCall.args.command;
  else if (toolCall.args.url) argsPreview = toolCall.args.url;
  else if (toolCall.args.query) argsPreview = toolCall.args.query.slice(0, 80);
  else if (toolCall.args.code) argsPreview = toolCall.args.code.split("\n")[0]?.slice(0, 60) || "";
  else if (toolCall.args.source) argsPreview = `${toolCall.args.source} -> ${toolCall.args.destination || ""}`;
  else if (toolCall.args.packages) argsPreview = (toolCall.args.packages as string[]).join(", ");
  else if (toolCall.args.search) argsPreview = `"${toolCall.args.search.slice(0, 40)}" in ${toolCall.args.path || ""}`;
  else if (toolCall.args.path) argsPreview = toolCall.args.path;
  else if (toolCall.args.pattern) argsPreview = `"${toolCall.args.pattern}"`;
  else if (toolCall.args.name) argsPreview = toolCall.args.name;

  return (
    <div className="border border-border rounded-md overflow-hidden my-2 bg-card/50" data-testid={`tool-block-${toolCall.id}`}>
      <button
        className="flex items-center gap-2 w-full px-3 py-2 text-xs hover-elevate"
        onClick={() => setExpanded(!expanded)}
        data-testid={`button-toggle-tool-${toolCall.id}`}
      >
        <div className="w-5 h-5 rounded bg-primary/10 flex items-center justify-center shrink-0">
          <Icon className="w-3 h-3 text-primary" />
        </div>
        <Badge variant="outline" className="text-[10px] shrink-0 font-mono">{label}</Badge>
        {argsPreview && (
          <code className="text-muted-foreground truncate text-[11px] font-mono flex-1 text-left" data-testid={`text-tool-args-${toolCall.id}`}>
            {argsPreview}
          </code>
        )}
        <span className="ml-auto flex items-center gap-1 shrink-0">
          {isLive && !result && (
            <Loader2 className="w-3 h-3 animate-spin text-primary" />
          )}
          {result && isSuccess && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" data-testid={`status-tool-success-${toolCall.id}`} />}
          {result && !isSuccess && <XCircle className="w-3.5 h-3.5 text-red-400" data-testid={`status-tool-error-${toolCall.id}`} />}
          {expanded ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
        </span>
      </button>
      {expanded && (
        <div className="border-t border-border">
          {toolCall.args && Object.keys(toolCall.args).length > 0 && (
            <div className="px-3 py-2 bg-muted/30">
              <div className="text-[10px] text-muted-foreground uppercase tracking-wider mb-1 font-semibold">{t("agent.toolInput", "Input")}</div>
              <pre className="text-[11px] font-mono whitespace-pre-wrap break-all text-foreground" data-testid={`text-tool-input-${toolCall.id}`}>
                {toolCall.args.command || toolCall.args.query || toolCall.args.code || toolCall.args.content?.slice(0, 500) || JSON.stringify(toolCall.args, null, 2)}
              </pre>
            </div>
          )}
          {result && (
            <div className={`px-3 py-2 ${isSuccess ? "bg-emerald-500/5" : "bg-red-500/5"}`}>
              <div className="text-[10px] text-muted-foreground uppercase tracking-wider mb-1 font-semibold">
                {isSuccess ? t("agent.toolOutput", "Output") : t("agent.toolError", "Error")}
              </div>
              <pre className="text-[11px] font-mono whitespace-pre-wrap break-all max-h-64 overflow-y-auto text-foreground" data-testid={`text-tool-output-${toolCall.id}`}>
                {result.output || result.error || t("agent.noOutput", "(no output)")}
              </pre>
              {result.error && result.output && (
                <>
                  <div className="text-[10px] text-red-400 uppercase tracking-wider mt-2 mb-1 font-semibold">{t("agent.stderr", "Stderr")}</div>
                  <pre className="text-[11px] font-mono whitespace-pre-wrap break-all text-red-400">
                    {result.error}
                  </pre>
                </>
              )}
            </div>
          )}
          {isLive && !result && (
            <div className="px-3 py-3 flex items-center gap-2 text-xs text-muted-foreground">
              <Loader2 className="w-3 h-3 animate-spin text-primary" />
              {t("agent.executing", "Executing...")}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function LivePreview({ code, lang }: { code: string; lang: string }) {
  const [showPreview, setShowPreview] = useState(false);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const { t } = useTranslation();

  const isPreviewable = /^(html|htm|svg|css|javascript|js|tsx|jsx)$/i.test(lang);

  const buildPreviewContent = () => {
    const darkBase = `body{font-family:system-ui,-apple-system,sans-serif;margin:12px;color:#e4e4e7;background:#18181b}*{box-sizing:border-box}`;
    if (/^(html|htm|svg)$/i.test(lang)) {
      const hasFullHtml = /<html|<!doctype/i.test(code);
      return hasFullHtml
        ? code
        : `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>${darkBase}</style></head><body>${code}</body></html>`;
    }
    if (/^css$/i.test(lang)) {
      return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>${darkBase}\n${code}</style></head><body><div class="preview-root"><h3>CSS Preview</h3><p>Sample paragraph text</p><button>Sample Button</button><div class="box">Box Element</div></div></body></html>`;
    }
    if (/^(javascript|js|tsx|jsx)$/i.test(lang)) {
      return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>${darkBase}</style></head><body><div id="root"></div><div id="output"></div><script>try{${code}}catch(e){document.getElementById('output').textContent='Error: '+e.message;}</script></body></html>`;
    }
    return "";
  };

  const previewContent = buildPreviewContent();
  if (!isPreviewable) return null;

  return (
    <div className="border-t border-border">
      <button
        className="flex items-center gap-1.5 w-full px-3 py-1.5 text-[10px] text-muted-foreground hover-elevate font-mono uppercase tracking-wider"
        onClick={() => setShowPreview(!showPreview)}
        data-testid="button-toggle-preview"
      >
        <Monitor className="w-3 h-3" />
        {showPreview ? t("agent.hidePreview", "Hide Preview") : t("agent.showPreview", "Live Preview")}
        {showPreview ? <ChevronDown className="w-3 h-3 ml-auto" /> : <ChevronRight className="w-3 h-3 ml-auto" />}
      </button>
      {showPreview && (
        <div className="bg-background border-t border-border">
          <iframe
            ref={iframeRef}
            srcDoc={previewContent}
            sandbox="allow-scripts"
            className="w-full border-0 rounded-b-md bg-white"
            style={{ minHeight: "200px", maxHeight: "500px", height: "300px" }}
            title="Live Preview"
            data-testid="iframe-live-preview"
          />
        </div>
      )}
    </div>
  );
}

function MarkdownContent({ content }: { content: string }) {
  const { t } = useTranslation();
  const parts = content.split(/(```[\s\S]*?```)/g);
  return (
    <div className="space-y-2 text-sm leading-relaxed">
      {parts.map((part, i) => {
        if (part.startsWith("```")) {
          const lines = part.slice(3, -3).split("\n");
          const lang = lines[0]?.trim() || "";
          const code = lang ? lines.slice(1).join("\n") : lines.join("\n");
          const isPreviewable = /^(html|htm|svg|css|javascript|js|tsx|jsx)$/i.test(lang);
          return (
            <div key={i} className="rounded-md overflow-hidden border border-border">
              {lang && (
                <div className="bg-muted/80 px-3 py-1.5 text-[10px] text-muted-foreground font-mono uppercase tracking-wider flex items-center gap-1.5">
                  <FileCode className="w-3 h-3" />
                  {lang}
                  {isPreviewable && (
                    <Badge variant="secondary" className="text-[8px] px-1 py-0 ml-auto no-default-hover-elevate no-default-active-elevate">
                      <Play className="w-2 h-2 mr-0.5" />
                      {t("projects.preview", "Preview")}
                    </Badge>
                  )}
                </div>
              )}
              <pre className="bg-muted/30 p-3 overflow-x-auto text-xs">
                <code className="font-mono">{code}</code>
              </pre>
              <LivePreview code={code} lang={lang} />
            </div>
          );
        }
        return (
          <div key={i} className="whitespace-pre-wrap">
            {part.split("\n").map((line, j) => {
              if (line.startsWith("### ")) return <h3 key={j} className="font-semibold text-base mt-3 mb-1">{line.slice(4)}</h3>;
              if (line.startsWith("## ")) return <h2 key={j} className="font-semibold text-lg mt-4 mb-1">{line.slice(3)}</h2>;
              if (line.startsWith("# ")) return <h1 key={j} className="font-bold text-xl mt-4 mb-2">{line.slice(2)}</h1>;
              if (line.startsWith("- ")) return <div key={j} className="flex gap-2 ml-2"><span className="text-primary/60">-</span><span>{line.slice(2)}</span></div>;
              if (/^\d+\. /.test(line)) return <div key={j} className="flex gap-2 ml-2"><span className="text-primary/60">{line.match(/^\d+/)?.[0]}.</span><span>{line.replace(/^\d+\.\s*/, "")}</span></div>;
              if (line.startsWith("> ")) return <div key={j} className="border-l-2 border-primary/40 pl-3 italic text-muted-foreground">{line.slice(2)}</div>;
              if (line.startsWith("**") && line.endsWith("**")) return <strong key={j}>{line.slice(2, -2)}</strong>;
              if (line.trim() === "") return <div key={j} className="h-2" />;
              const formatted = line
                .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
                .replace(/`(.*?)`/g, '<code class="bg-muted px-1.5 py-0.5 rounded text-xs font-mono text-primary">$1</code>');
              return <div key={j} dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(formatted) }} />;
            })}
          </div>
        );
      })}
    </div>
  );
}

function SavedToolBlocks({ toolCalls, toolResults }: { toolCalls: any[]; toolResults: any[] }) {
  if (!toolCalls || toolCalls.length === 0) return null;
  return (
    <div className="space-y-1">
      {toolCalls.map((tc: any, i: number) => {
        const stableId = tc.id || `saved-${i}`;
        const tr = toolResults?.find((r: any) => r.id === tc.id) || toolResults?.[i];
        return (
          <ToolCallBlock
            key={stableId}
            toolCall={{ type: "tool_call", tool: tc.tool, args: tc.args || {}, id: stableId }}
            toolResult={tr ? { type: "tool_result", tool: tr.tool, result: tr.result, id: tr.id || stableId } : undefined}
          />
        );
      })}
    </div>
  );
}

export default function AgentPage() {
  const { t } = useTranslation();
  const { toast } = useToast();
  const { notify, requestPermission, isSupported, isGranted } = useNotifications();
  const [selectedConversation, setSelectedConversation] = useState<number | null>(null);
  const [selectedModel, setSelectedModel] = useState("auto");
  const [input, setInput] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamingContent, setStreamingContent] = useState("");
  const [liveToolCalls, setLiveToolCalls] = useState<ToolCallEvent[]>([]);
  const [liveToolResults, setLiveToolResults] = useState<ToolResultEvent[]>([]);
  const [agentStatus, setAgentStatus] = useState<string>("");
  const [currentRound, setCurrentRound] = useState(0);
  const [maxRounds, setMaxRounds] = useState(15);
  const [completedSteps, setCompletedSteps] = useState(0);
  const [orchestration, setOrchestration] = useState<OrchestrationInfo | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [entityStarted, setEntityStarted] = useState(false);
  const [shareDialogOpen, setShareDialogOpen] = useState(false);
  const [shareUserId, setShareUserId] = useState("");
  const [convDrawerOpen, setConvDrawerOpen] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pendingVoiceRef = useRef<string | null>(null);

  const sendMessageRef = useRef<(() => void) | null>(null);

  const handleVoiceInput = useCallback((transcript: string) => {
    if (isStreaming) return;
    setInput(transcript);
    setTimeout(() => {
      sendMessageRef.current?.();
    }, 100);
  }, [isStreaming]);

  const entity = useInfinityEntity({
    onVoiceInput: handleVoiceInput,
  });

  const entityRef = useRef(entity);
  entityRef.current = entity;

  const startEntitySystems = useCallback(async () => {
    setEntityStarted(true);
  }, []);

  useEffect(() => {
    return () => {
      entityRef.current.stopCamera();
      entityRef.current.stopMic();
      entityRef.current.stopSpeaking();
    };
  }, []);

  const { data: models } = useQuery<AgentModel[]>({
    queryKey: ["/api/agent/models"],
  });

  const { data: conversations, isLoading: convLoading } = useQuery<Conversation[]>({
    queryKey: ["/api/conversations"],
  });

  const { data: activeConversation } = useQuery<ConversationWithMessages>({
    queryKey: ["/api/conversations", selectedConversation],
    enabled: !!selectedConversation,
  });

  const createConversation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/conversations", { title: "New Chat" });
      return res.json();
    },
    onSuccess: (data: Conversation) => {
      queryClient.invalidateQueries({ queryKey: ["/api/conversations"] });
      setSelectedConversation(data.id);
      setConvDrawerOpen(false);
    },
  });

  const deleteConversation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/conversations/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/conversations"] });
      setSelectedConversation(null);
    },
  });

  const shareConversation = useMutation({
    mutationFn: async ({ conversationId, sharedWithId }: { conversationId: number; sharedWithId: string }) => {
      const res = await apiRequest("POST", `/api/conversations/${conversationId}/shares`, {
        sharedWithId,
        permission: "view",
      });
      return res.json();
    },
    onSuccess: () => {
      toast({ title: t("agent.shareSuccess", "Conversation shared successfully") });
      setShareDialogOpen(false);
      setShareUserId("");
    },
    onError: (err: Error) => {
      toast({ title: err.message, variant: "destructive" });
    },
  });

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [activeConversation?.messages, streamingContent, liveToolCalls, liveToolResults]);

  const currentModel = models?.find(m => m.id === selectedModel);

  const [uploadedFileName, setUploadedFileName] = useState<string>("");

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setUploadedFileName(file.name);
      if (file.type.startsWith("image/")) {
        const reader = new FileReader();
        reader.onloadend = () => setImagePreview(reader.result as string);
        reader.readAsDataURL(file);
      } else if (file.type === "application/pdf") {
        const reader = new FileReader();
        reader.onloadend = () => {
          const base64 = reader.result as string;
          setImagePreview(base64);
          setInput((prev) => prev || `[Attached PDF: ${file.name}] Please analyze this document.`);
        };
        reader.readAsDataURL(file);
      } else {
        const reader = new FileReader();
        reader.onloadend = () => {
          const text = reader.result as string;
          const prefix = `[Attached file: ${file.name}]\n\n`;
          setInput((prev) => prefix + text.slice(0, 10000) + (text.length > 10000 ? "\n...(truncated)" : ""));
        };
        reader.readAsText(file);
      }
    }
  };

  const captureFromCamera = useCallback(async () => {
    if (!entity.isCameraOn) {
      if (!entityStarted) {
        await startEntitySystems();
      }
      await entity.startCamera();
      for (let i = 0; i < 10; i++) {
        await new Promise(r => setTimeout(r, 300));
        const v = entity.videoRef?.current;
        if (v && v.videoWidth > 0 && v.videoHeight > 0) break;
      }
    }
    const videoEl = entity.videoRef?.current;
    if (!videoEl || !canvasRef.current) {
      toast({ title: t("agent.cameraNotReady", "Camera not ready yet, please wait a moment"), variant: "destructive" });
      return;
    }
    if (videoEl.videoWidth === 0 || videoEl.videoHeight === 0) {
      toast({ title: t("agent.cameraNotReady", "Camera not ready yet, please wait a moment"), variant: "destructive" });
      return;
    }
    const ctx = canvasRef.current.getContext("2d");
    if (ctx) {
      canvasRef.current.width = videoEl.videoWidth;
      canvasRef.current.height = videoEl.videoHeight;
      ctx.drawImage(videoEl, 0, 0);
      const dataUrl = canvasRef.current.toDataURL("image/jpeg", 0.8);
      setImagePreview(dataUrl);
      toast({ title: t("agent.captured", "Photo captured!") });
    }
  }, [entity.isCameraOn, entity.startCamera, entity.videoRef, entityStarted, toast, t]);

  const sendMessage = async () => {
    if (!input.trim() && !imagePreview) return;
    if (!selectedConversation) return;
    if (isStreaming) return;

    entity.stopSpeaking();

    const content = input.trim();
    setInput("");
    setIsStreaming(true);
    setStreamingContent("");
    setLiveToolCalls([]);
    setLiveToolResults([]);
    setCurrentRound(0);
    setMaxRounds(15);
    setCompletedSteps(0);
    setOrchestration(null);
    setAgentStatus(t("agent.thinking", "Thinking..."));

    try {
      const body: any = { content, model: selectedModel };
      if (imagePreview) {
        body.imageData = imagePreview;
        setImagePreview(null);
      }

      const response = await fetch(`/api/conversations/${selectedConversation}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      if (!response.ok) {
        throw new Error("Failed to send message");
      }

      const reader = response.body?.getReader();
      const decoder = new TextDecoder();
      let accumulated = "";
      let sseBuffer = "";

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
                const event: StreamEvent = JSON.parse(line.slice(6));

                if (event.type === "orchestration") {
                  const e = event as any;
                  if (e.event === "plan") {
                    setOrchestration({
                      strategy: e.strategy,
                      totalSubtasks: e.totalSubtasks,
                      completedSubtasks: 0,
                      currentAgent: e.subtasks?.[0]?.agentName || "",
                      currentAgentAr: e.subtasks?.[0]?.agentNameAr || "",
                      currentModel: e.subtasks?.[0]?.model || "",
                      chief: e.chief || null,
                      subtasks: e.subtasks || [],
                      agentsUsed: e.agents || [],
                    });
                    setAgentStatus(t("agent.orchestrating", "Chief Engineer planning..."));
                  }
                  if (e.event === "subtask_start") {
                    setOrchestration(prev => prev ? {
                      ...prev,
                      currentAgent: e.agentName,
                      currentAgentAr: e.agentNameAr,
                      currentModel: e.model,
                    } : null);
                    setAgentStatus(`${e.agentNameAr || e.agentName} → ${e.subtaskDesc}`);
                  }
                  if (e.event === "subtask_done") {
                    setOrchestration(prev => prev ? {
                      ...prev,
                      completedSubtasks: prev.completedSubtasks + 1,
                    } : null);
                  }
                }

                if (event.type === "token" && event.content) {
                  accumulated += event.content;
                  setStreamingContent(accumulated);
                  setAgentStatus("");
                }

                if (event.type === "tool_call") {
                  setAgentStatus(t("agent.usingTool", "Using tool: {{tool}}", { tool: getToolLabel(event.tool!, t) }));
                  setLiveToolCalls(prev => [...prev, event as ToolCallEvent]);
                  if ((event as any).round) setCurrentRound((event as any).round);
                  if ((event as any).maxRounds) setMaxRounds((event as any).maxRounds);
                }

                if (event.type === "tool_result") {
                  setAgentStatus(t("agent.processing", "Processing results..."));
                  setLiveToolResults(prev => [...prev, event as ToolResultEvent]);
                  setCompletedSteps(prev => prev + 1);
                }

                if (event.type === "done") {
                  setAgentStatus("");
                  const orch = (event as any).orchestration;
                  if (orch?.orchestrated) {
                    setOrchestration(prev => prev ? {
                      ...prev,
                      completedSubtasks: orch.subtasksCompleted,
                      agentsUsed: orch.agentsUsed || [],
                    } : null);
                  }
                  notify(t("agent.taskComplete", "Infinity completed your task"), {
                    body: accumulated.slice(0, 120) + (accumulated.length > 120 ? "..." : ""),
                    tag: "infinity-done",
                  });
                  if (entityRef.current.isTtsEnabled && accumulated.trim()) {
                    entityRef.current.speak(accumulated);
                  }
                  break;
                }

                if (event.type === "error") {
                  toast({ title: event.error || t("common.error"), variant: "destructive" });
                  setAgentStatus("");
                }
              } catch {}
            }
          }
        }
      }
    } catch (err: any) {
      toast({ title: err.message || t("common.error"), variant: "destructive" });
    } finally {
      setIsStreaming(false);
      setStreamingContent("");
      setLiveToolCalls([]);
      setLiveToolResults([]);
      setAgentStatus("");
      queryClient.invalidateQueries({ queryKey: ["/api/conversations", selectedConversation] });
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  sendMessageRef.current = sendMessage;

  const allMessages = activeConversation?.messages || [];

  const entityVideoCallback = useCallback((node: HTMLVideoElement | null) => {
    if (entity.videoRef && 'current' in entity.videoRef) {
      (entity.videoRef as React.MutableRefObject<HTMLVideoElement | null>).current = node;
    }
    if (node && entity.cameraStream) {
      node.srcObject = entity.cameraStream;
    }
  }, [entity.cameraStream, entity.videoRef]);

  return (
    <div className="flex flex-col h-full" data-testid="agent-page-wrapper">
      <div className="border-b border-border bg-card/30 px-3 py-2" data-testid="agent-toolbar">
        <div className="flex items-center gap-2 flex-wrap">
          <Sheet open={convDrawerOpen} onOpenChange={setConvDrawerOpen}>
            <SheetTrigger asChild>
              <Button size="icon" variant="ghost" data-testid="button-open-conversations" title={t("agent.conversations", "Conversations")}>
                <PanelLeftOpen className="w-4 h-4" />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-80 p-0">
              <SheetHeader className="p-4 border-b border-border">
                <SheetTitle className="flex items-center gap-2">
                  <MessageSquare className="w-4 h-4 text-primary" />
                  {t("agent.conversations", "Conversations")}
                </SheetTitle>
              </SheetHeader>
              <div className="flex flex-col h-[calc(100%-65px)]">
                <div className="p-3">
                  <Button
                    className="w-full gap-2"
                    onClick={() => {
                      startEntitySystems();
                      createConversation.mutate();
                    }}
                    disabled={createConversation.isPending}
                    data-testid="button-new-conversation-drawer"
                  >
                    <Plus className="w-4 h-4" />
                    {t("agent.newChat", "New Conversation")}
                  </Button>
                </div>
                <ScrollArea className="flex-1">
                  <div className="px-3 pb-3 space-y-0.5">
                    {convLoading ? (
                      Array.from({ length: 3 }).map((_, i) => (
                        <Skeleton key={i} className="h-10 w-full rounded-md" />
                      ))
                    ) : conversations?.length === 0 ? (
                      <div className="text-center py-12 px-4">
                        <MessageSquare className="w-8 h-8 text-muted-foreground/30 mx-auto mb-3" />
                        <p className="text-xs text-muted-foreground">{t("agent.noConversations", "No conversations yet")}</p>
                      </div>
                    ) : (
                      conversations?.map((conv) => (
                        <div
                          key={conv.id}
                          className={`flex items-center gap-2 rounded-md px-3 py-2.5 cursor-pointer group hover-elevate transition-colors ${
                            selectedConversation === conv.id ? "bg-accent" : ""
                          }`}
                          onClick={() => {
                            setSelectedConversation(conv.id);
                            setConvDrawerOpen(false);
                          }}
                          data-testid={`conversation-item-${conv.id}`}
                        >
                          <MessageSquare className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                          <span className="text-sm truncate flex-1">{conv.title}</span>
                          <div className="invisible group-hover:visible shrink-0 flex gap-0.5">
                            <Button
                              size="icon"
                              variant="ghost"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedConversation(conv.id);
                                setShareDialogOpen(true);
                              }}
                              data-testid={`button-share-conversation-${conv.id}`}
                            >
                              <Share2 className="w-3 h-3" />
                            </Button>
                            <Button
                              size="icon"
                              variant="ghost"
                              onClick={(e) => {
                                e.stopPropagation();
                                deleteConversation.mutate(conv.id);
                              }}
                              data-testid={`button-delete-conversation-${conv.id}`}
                            >
                              <Trash2 className="w-3 h-3" />
                            </Button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </ScrollArea>
              </div>
            </SheetContent>
          </Sheet>

          <div className="flex items-center gap-2 ml-auto">
            <Select value={selectedModel} onValueChange={setSelectedModel}>
              <SelectTrigger className="w-[160px] text-[11px]" data-testid="select-model">
                <Cpu className="w-3 h-3 shrink-0" />
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="auto" data-testid="select-model-auto">
                  <div className="flex items-center gap-2">
                    <Zap className="w-3 h-3 text-primary" />
                    <span>{t("agent.autoSelect", "Auto Select")}</span>
                  </div>
                </SelectItem>
                {(() => {
                  const nvidiaModels = models?.filter(m => m.provider === "NVIDIA") || [];
                  const googleModels = models?.filter(m => m.provider === "Google") || [];
                  const metaModels = models?.filter(m => m.provider === "Meta") || [];
                  const otherModels = models?.filter(m => m.provider !== "NVIDIA" && m.provider !== "Google" && m.provider !== "Meta") || [];
                  const partnerGroups = [
                    { name: t("agent.nvidiaModels", "NVIDIA models"), color: "text-green-500", borderColor: "border-green-500/30", dotColor: "bg-green-500", models: nvidiaModels },
                    { name: t("agent.googleModels", "Google models"), color: "text-blue-400", borderColor: "border-blue-400/30", dotColor: "bg-blue-400", models: googleModels },
                    { name: t("agent.metaModels", "Meta models"), color: "text-indigo-400", borderColor: "border-indigo-400/30", dotColor: "bg-indigo-400", models: metaModels },
                  ];
                  return (
                    <>
                      {partnerGroups.map((group) => group.models.length > 0 && (
                        <div key={group.name}>
                          <div className={`px-2 py-1.5 text-[10px] font-semibold ${group.color} uppercase tracking-wider flex items-center gap-1.5`}>
                            <span className={`inline-block w-1.5 h-1.5 rounded-full ${group.dotColor}`} />
                            {group.name}
                          </div>
                          {group.models.map((m) => (
                            <SelectItem key={m.id} value={m.id}>
                              <div className="flex flex-col gap-0.5">
                                <div className="flex items-center gap-2">
                                  <span className="font-medium">{m.name}</span>
                                  {m.vision && <Eye className="w-3 h-3 text-blue-400" />}
                                  <Badge variant="outline" className={`text-[9px] px-1 py-0 ${group.borderColor} ${group.color} no-default-hover-elevate no-default-active-elevate`}>{group.name}</Badge>
                                </div>
                                {m.description && <span className="text-[10px] text-muted-foreground">{m.description}</span>}
                              </div>
                            </SelectItem>
                          ))}
                          <div className="mx-2 my-1 border-t border-border" />
                        </div>
                      ))}
                      {otherModels.map((m) => (
                        <SelectItem key={m.id} value={m.id}>
                          <div className="flex flex-col gap-0.5">
                            <div className="flex items-center gap-2">
                              <span className="font-medium">{m.name}</span>
                              {m.vision && <Eye className="w-3 h-3 text-blue-400" />}
                              <Badge variant="outline" className="text-[9px] px-1 py-0 no-default-hover-elevate no-default-active-elevate">{m.provider}</Badge>
                            </div>
                            {m.description && <span className="text-[10px] text-muted-foreground">{m.description}</span>}
                          </div>
                        </SelectItem>
                      ))}
                    </>
                  );
                })()}
              </SelectContent>
            </Select>

            {isSupported && (
              <Button
                size="icon"
                variant="ghost"
                onClick={() => {
                  if (!isGranted) requestPermission();
                }}
                title={isGranted ? t("agent.notificationsOn", "Notifications enabled") : t("agent.notificationsOff", "Enable notifications")}
                data-testid="button-notifications-toggle"
              >
                {isGranted ? <Bell className="w-4 h-4 text-primary" /> : <BellOff className="w-4 h-4 text-muted-foreground" />}
              </Button>
            )}
          </div>
        </div>

        {isStreaming && orchestration && (
          <div className="mt-2 p-2.5 rounded-md bg-primary/5 border border-primary/20 space-y-2" data-testid="container-orchestration">
            <div className="flex items-center gap-2 text-[11px]">
              <div className="flex items-center justify-center w-5 h-5 rounded-full bg-primary/20">
                <Crown className="w-3 h-3 text-primary" />
              </div>
              <span className="font-semibold text-primary">{orchestration.chief?.nameAr || t("agent.chiefEngineer", "Chief Engineer")}</span>
              {orchestration.chief?.toolCount && (
                <Badge variant="outline" className="text-[8px] font-mono">{orchestration.chief.toolCount} {t("agent.tools", "Tools")}</Badge>
              )}
            </div>
            <div className="text-[10px] text-muted-foreground">{orchestration.strategy}</div>
            <div className="flex items-center gap-1.5 flex-wrap">
              {orchestration.subtasks.map((st, idx) => {
                const isDone = idx < orchestration.completedSubtasks;
                const isCurrent = idx === orchestration.completedSubtasks && isStreaming;
                return (
                  <Badge
                    key={st.id}
                    variant={isDone ? "default" : isCurrent ? "secondary" : "outline"}
                    className={`text-[9px] gap-1 ${isCurrent ? "animate-pulse" : ""}`}
                  >
                    {isDone ? <CheckCircle2 className="w-2.5 h-2.5" /> : isCurrent ? <Loader2 className="w-2.5 h-2.5 animate-spin" /> : null}
                    {st.agentNameAr || st.agentName}
                  </Badge>
                );
              })}
            </div>
            {orchestration.currentAgent && (
              <div className="text-[10px] text-muted-foreground flex items-center gap-1.5">
                <Zap className="w-2.5 h-2.5 text-primary" />
                {orchestration.currentAgentAr || orchestration.currentAgent} • {orchestration.currentModel.split("/").pop()?.replace(":free", "")}
              </div>
            )}
          </div>
        )}

        {isStreaming && agentStatus && (
          <div className="flex items-center gap-1.5 mt-2 text-[11px]">
            <Loader2 className="w-3 h-3 animate-spin text-primary" />
            <span className="text-muted-foreground">{agentStatus}</span>
            {currentRound > 0 && (
              <Badge variant="outline" className="text-[9px] font-mono">
                {currentRound}/{maxRounds}
              </Badge>
            )}
          </div>
        )}

        {selectedModel !== "auto" && currentModel && (
          <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
            <Badge variant="outline" className={`text-[10px] font-mono ${currentModel.provider === "NVIDIA" ? "border-green-500/30 text-green-500" : currentModel.provider === "Google" ? "border-blue-400/30 text-blue-400" : currentModel.provider === "Meta" ? "border-indigo-400/30 text-indigo-400" : ""}`} data-testid="badge-model-provider">{currentModel.provider}</Badge>
            {currentModel.vision && <Badge variant="secondary" className="text-[10px]" data-testid="badge-model-vision">{t("agent.vision", "Vision")}</Badge>}
            {currentModel.tools && <Badge variant="secondary" className="text-[10px]" data-testid="badge-model-tools">{t("agent.tools", "Tools")}</Badge>}
          </div>
        )}
      </div>

      {entity.isCameraOn && (
        <div className="flex justify-center py-2 bg-card/20 border-b border-border">
          <div className="w-48 h-36 rounded-lg overflow-hidden border border-border bg-black relative">
            <video
              ref={entityVideoCallback}
              autoPlay
              playsInline
              muted
              className="w-full h-full object-cover"
              data-testid="video-entity-camera"
            />
          </div>
        </div>
      )}

      <div className="flex-1 flex flex-col min-h-0" data-testid="agent-page">
        {!selectedConversation ? (
          <div className="flex-1 overflow-y-auto bg-background">
            <div className="max-w-2xl mx-auto px-6 pt-6 pb-8">
              <div className="flex gap-3 mb-6" data-testid="entity-greeting">
                <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center shrink-0 border border-primary/30">
                  <Sparkles className="w-5 h-5 text-primary" />
                </div>
                <div className="flex-1 rounded-xl bg-card border border-border px-4 py-3">
                  <p className="text-sm font-semibold text-primary mb-1" data-testid="text-entity-name">
                    {t("agent.title", "ICE")}
                  </p>
                  <p className="text-sm text-foreground leading-relaxed" data-testid="text-entity-greeting">
                    {t("agent.entityGreeting", "مرحباً! أنا آيس — مهندس البرمجيات الخاص بك. اكتب فكرتك وسأناقشك فيها وأحسّنها، ثم أبني لك التطبيق كاملاً. لديّ ٢٨ أداة ووكلاء متخصصون لتنفيذ أي شيء.")}
                  </p>
                  <p className="text-[11px] text-muted-foreground mt-2" data-testid="text-entity-desc">
                    {t("agent.descriptionAdvanced")}
                  </p>
                </div>
              </div>

              <div className="rounded-xl border border-primary/40 overflow-hidden" data-testid="home-prompt-panel">
                <div className="p-4 space-y-3">
                  <Textarea
                    ref={textareaRef}
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey) {
                        e.preventDefault();
                        if (input.trim()) {
                          startEntitySystems();
                          createConversation.mutate();
                        }
                      }
                    }}
                    placeholder={t("agent.homePlaceholder", "Describe your idea, '/' for integrations...")}
                    className="resize-none min-h-[120px] border-0 text-sm focus-visible:ring-0 shadow-none"
                    data-testid="input-home-prompt"
                  />

                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2">
                      <Select value={selectedModel} onValueChange={setSelectedModel}>
                        <SelectTrigger className="text-[11px] w-auto gap-1.5 border-0 shadow-none" data-testid="select-build-model">
                          <Globe className="w-3.5 h-3.5" />
                          <SelectValue placeholder={t("agent.build", "Build")} />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="auto" data-testid="select-model-auto">
                            <div className="flex items-center gap-2">
                              <Zap className="w-3 h-3 text-primary" />
                              <span>{t("agent.autoSelect", "Auto Select")}</span>
                            </div>
                          </SelectItem>
                          {models?.map((m) => (
                            <SelectItem key={m.id} value={m.id}>
                              <span className="font-medium">{m.name}</span>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>

                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*,.pdf,.txt,.csv,.json,.md"
                        className="hidden"
                        onChange={handleImageUpload}
                      />
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => fileInputRef.current?.click()}
                        title={t("agent.uploadFile", "Upload File")}
                        data-testid="button-upload-file-home"
                      >
                        <ImagePlus className="w-4 h-4" />
                      </Button>
                    </div>

                    <div className="flex items-center gap-2">
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => {
                          if (!entityStarted) startEntitySystems();
                          else entity.toggleMic();
                        }}
                        title={t("agent.startListening", "Voice Input")}
                        data-testid="button-mic-home"
                      >
                        {entity.isMicOn ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        data-testid="button-settings-home"
                      >
                        <Settings2 className="w-4 h-4" />
                      </Button>
                      <Button
                        className="gap-2"
                        onClick={async () => {
                          await startEntitySystems();
                          createConversation.mutate();
                        }}
                        disabled={createConversation.isPending}
                        data-testid="button-start-conversation"
                      >
                        {createConversation.isPending ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <>
                            {t("agent.start", "Start")}
                            <Send className="w-3.5 h-3.5" />
                          </>
                        )}
                      </Button>
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-4 mt-4 flex-wrap" data-testid="text-partnerships">
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground" data-testid="text-nvidia-partnership">
                  <Globe className="w-3.5 h-3.5" />
                  {t("agent.webApp", "Web app")}
                </div>
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground" data-testid="text-google-partnership">
                  <Sparkles className="w-3.5 h-3.5" />
                  {t("agent.autoModel", "Auto")}
                </div>
              </div>

              {imagePreview && (
                <div className="mt-4 relative inline-block">
                  <img src={imagePreview} alt="Upload preview" className="h-20 rounded-lg border border-border" data-testid="img-upload-preview-home" />
                  <Button size="icon" variant="destructive" className="absolute -top-2 -right-2 h-5 w-5 rounded-full" onClick={() => setImagePreview(null)}>
                    <X className="w-3 h-3" />
                  </Button>
                </div>
              )}

              {conversations && conversations.length > 0 && (
                <div className="mt-12">
                  <div className="flex items-center justify-between mb-4">
                    <h2 className="text-lg font-bold text-foreground" data-testid="text-recent-conversations">
                      {t("agent.recentConversations", "Your recent conversations")}
                    </h2>
                    <Button
                      variant="ghost"
                      className="text-xs gap-1 text-muted-foreground"
                      onClick={() => setConvDrawerOpen(true)}
                      data-testid="button-view-all-conversations"
                    >
                      {t("agent.viewAll", "View All")}
                      <ChevronRight className="w-3 h-3" />
                    </Button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {conversations.slice(0, 4).map((conv) => (
                      <div
                        key={conv.id}
                        className="flex items-center gap-3 p-3 rounded-lg border border-border hover-elevate cursor-pointer"
                        onClick={() => {
                          setSelectedConversation(conv.id);
                        }}
                        data-testid={`card-recent-conv-${conv.id}`}
                      >
                        <div className="w-10 h-10 rounded-md bg-primary/10 flex items-center justify-center shrink-0">
                          <Sparkles className="w-5 h-5 text-primary" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium truncate">{conv.title}</p>
                          <p className="text-[11px] text-muted-foreground">
                            {new Date(conv.createdAt).toLocaleDateString()}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="px-6 py-3 border-t border-border flex items-center justify-center">
              <p className="text-[11px] text-muted-foreground/50" data-testid="text-stats-footer">
                {t("agent.statsFooter", "28 tools · 21 AI models · unlimited usage")}
              </p>
            </div>
          </div>
        ) : (
          <>
            <div className="flex items-center gap-2 flex-wrap px-4 py-2 border-b border-border">
              <Button
                size="icon"
                variant="ghost"
                onClick={() => setSelectedConversation(null)}
                data-testid="button-back-to-home"
                title={t("common.back", "Back")}
              >
                <ArrowLeft className="w-4 h-4" />
              </Button>
              <span className="text-sm text-muted-foreground truncate">
                {conversations?.find(c => c.id === selectedConversation)?.title || t("agent.newChat", "New Conversation")}
              </span>
            </div>
            <ScrollArea className="flex-1">
              <div className="max-w-3xl mx-auto p-6 space-y-6">
                <div className="flex gap-3 mb-4" data-testid="entity-conv-greeting">
                  <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0 mt-1 border border-primary/20">
                    <Sparkles className="w-4 h-4 text-primary" />
                  </div>
                  <div className="max-w-[80%] rounded-xl px-4 py-3 bg-card border border-border">
                    <p className="text-xs font-semibold text-primary mb-1">{t("agent.title", "ICE")}</p>
                    <p className="text-sm text-foreground leading-relaxed">
                      {t("agent.entityGreeting", "مرحباً! أنا آيس — مهندس البرمجيات الخاص بك. اكتب فكرتك وسأناقشك فيها وأحسّنها، ثم أبني لك التطبيق كاملاً. لديّ ٢٨ أداة ووكلاء متخصصون لتنفيذ أي شيء.")}
                    </p>
                  </div>
                </div>
                {allMessages.length === 0 && !isStreaming && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-2xl mx-auto mt-4">
                    {[
                      { icon: Zap, text: t("agent.ex1", "Build me a Snake game with HTML/CSS/JS"), color: "text-emerald-400" },
                      { icon: Globe, text: t("agent.ex2", "Create a portfolio website with modern design"), color: "text-blue-400" },
                      { icon: Database, text: t("agent.ex3", "Build a to-do app with database storage"), color: "text-amber-400" },
                      { icon: FileCode, text: t("agent.ex4", "Write a Python script that analyzes CSV data"), color: "text-purple-400" },
                      { icon: Terminal, text: t("agent.ex5", "Create a REST API with Express.js"), color: "text-cyan-400" },
                      { icon: Package, text: t("agent.ex6", "Build a calculator app with React"), color: "text-pink-400" },
                    ].map(({ icon: Icon, text, color }) => (
                      <button
                        key={text}
                        className="flex items-start gap-3 p-3 rounded-lg border border-border text-left text-sm hover-elevate active-elevate-2 transition-colors"
                        onClick={() => { setInput(text); textareaRef.current?.focus(); }}
                        data-testid={`button-example-prompt`}
                      >
                        <Icon className={`w-4 h-4 mt-0.5 shrink-0 ${color}`} />
                        <span className="text-foreground/80">{text}</span>
                      </button>
                    ))}
                  </div>
                )}
                {allMessages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex gap-3 ${msg.role === "user" ? "justify-end" : "justify-start"}`}
                    data-testid={`message-${msg.role}-${msg.id}`}
                  >
                    {msg.role === "assistant" && (
                      <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0 mt-1 border border-primary/20">
                        <Bot className="w-4 h-4 text-primary" />
                      </div>
                    )}
                    <div
                      className={`max-w-[80%] rounded-xl px-4 py-3 ${
                        msg.role === "user"
                          ? "bg-primary text-primary-foreground"
                          : "bg-card border border-border"
                      }`}
                    >
                      {msg.role === "assistant" && (
                        <>
                          <SavedToolBlocks
                            toolCalls={(msg as any).toolCalls || []}
                            toolResults={(msg as any).toolResults || []}
                          />
                          <MarkdownContent content={msg.content} />
                        </>
                      )}
                      {msg.role === "user" && (
                        <p className="text-sm whitespace-pre-wrap">{msg.content}</p>
                      )}
                    </div>
                    {msg.role === "user" && (
                      <div className="w-8 h-8 rounded-lg bg-secondary flex items-center justify-center shrink-0 mt-1 border border-border">
                        <User className="w-4 h-4 text-secondary-foreground" />
                      </div>
                    )}
                  </div>
                ))}

                {isStreaming && (
                  <div className="flex gap-3 justify-start" data-testid="message-streaming">
                    <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0 mt-1 border border-primary/20">
                      <Bot className="w-4 h-4 text-primary animate-pulse" />
                    </div>
                    <div className="max-w-[80%] rounded-xl px-4 py-3 bg-card border border-border space-y-2">
                      {isStreaming && (
                        <div className="space-y-1.5 pb-2 border-b border-border" data-testid="progress-bar-container">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
                              {t("agent.progress", "Progress")}
                            </span>
                            <span className="text-[10px] text-muted-foreground" data-testid="text-step-counter">
                              {currentRound > 0 ? (
                                <>
                                  {t("agent.roundOf", "Round {{current}} / {{max}}", { current: currentRound, max: maxRounds })}
                                  {" · "}
                                  {maxRounds - currentRound > 0
                                    ? `${maxRounds - currentRound} ${t("agent.stepsRemaining", "remaining")}`
                                    : t("agent.finishing", "Finishing...")}
                                  {completedSteps > 0 && ` · ${completedSteps} ${t("agent.stepsCompleted", "steps done")}`}
                                </>
                              ) : (
                                t("agent.analyzing", "Analyzing...")
                              )}
                            </span>
                          </div>
                          <div className="h-1.5 bg-muted rounded-full overflow-hidden" data-testid="progress-bar">
                            <div
                              className="h-full bg-primary rounded-full transition-all duration-500 ease-out"
                              style={{ width: currentRound > 0 ? `${Math.min(100, (currentRound / Math.max(1, maxRounds)) * 100)}%` : "5%" }}
                            />
                          </div>
                        </div>
                      )}
                      {liveToolCalls.length > 0 && (
                        <div className="space-y-1">
                          {liveToolCalls.map((tc, i) => {
                            const tr = liveToolResults.find(r => r.id === tc.id);
                            return (
                              <ToolCallBlock
                                key={tc.id || i}
                                toolCall={tc}
                                toolResult={tr}
                                isLive
                              />
                            );
                          })}
                        </div>
                      )}
                      {streamingContent ? (
                        <MarkdownContent content={streamingContent} />
                      ) : agentStatus ? (
                        <div className="flex items-center gap-2.5 text-sm text-muted-foreground py-1">
                          <div className="relative">
                            <Loader2 className="w-4 h-4 animate-spin text-primary" />
                          </div>
                          {agentStatus}
                        </div>
                      ) : (
                        <div className="flex items-center gap-2.5 text-sm text-muted-foreground py-1">
                          <div className="relative">
                            <Loader2 className="w-4 h-4 animate-spin text-primary" />
                          </div>
                          {t("agent.thinking", "Thinking...")}
                        </div>
                      )}
                    </div>
                  </div>
                )}
                <div ref={messagesEndRef} />
              </div>
            </ScrollArea>

            <div className="border-t border-border p-4 bg-background/80 glass-effect">
              <div className="max-w-3xl mx-auto space-y-3">
                {imagePreview && (
                  <div className="relative inline-block">
                    <img
                      src={imagePreview}
                      alt="Upload preview"
                      className="h-20 rounded-lg border border-border"
                      data-testid="img-upload-preview"
                    />
                    <Button
                      size="icon"
                      variant="destructive"
                      className="absolute -top-2 -right-2 h-5 w-5 rounded-full"
                      onClick={() => setImagePreview(null)}
                      data-testid="button-remove-image"
                    >
                      <X className="w-3 h-3" />
                    </Button>
                  </div>
                )}
                <div className="flex items-end gap-2">
                  <div className="flex gap-1">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*,.pdf,.txt,.csv,.json,.md"
                      className="hidden"
                      onChange={handleImageUpload}
                    />
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={isStreaming}
                      title={t("agent.uploadFile", "Upload File (Image, PDF, Text)")}
                      data-testid="button-upload-file"
                    >
                      <ImagePlus className="w-4 h-4" />
                    </Button>
                    <Button
                      size="icon"
                      variant={entity.isMicOn ? "default" : "ghost"}
                      onClick={() => {
                        if (!entityStarted) startEntitySystems();
                        else entity.toggleMic();
                      }}
                      disabled={isStreaming}
                      title={entity.isMicOn ? t("agent.stopListening", "Stop Listening") : t("agent.startListening", "Voice Input")}
                      data-testid="button-mic"
                    >
                      {entity.isMicOn ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={captureFromCamera}
                      disabled={isStreaming}
                      title={t("agent.capture", "Capture Photo")}
                      data-testid="button-camera"
                    >
                      <Camera className="w-4 h-4" />
                    </Button>
                    <canvas ref={canvasRef} className="hidden" />
                  </div>
                  <Textarea
                    ref={textareaRef}
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder={t("agent.placeholder", "Message ICE...")}
                    className="resize-none min-h-[44px] max-h-[200px] text-sm rounded-xl"
                    rows={1}
                    disabled={isStreaming}
                    data-testid="input-agent-message"
                  />
                  <Button
                    size="icon"
                    onClick={sendMessage}
                    disabled={isStreaming || (!input.trim() && !imagePreview)}
                    data-testid="button-send-message"
                  >
                    {isStreaming ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                  </Button>
                </div>
                <div className="flex items-center justify-center gap-2 flex-wrap text-[10px] text-muted-foreground" data-testid="text-tools-note">
                  <Zap className="w-3 h-3 text-primary/50" />
                  {t("agent.toolsNote", "Infinity — 24 tools: shell, files, web, SQL, code execution, projects, and more. All languages. Zero limits.")}
                </div>
              </div>
            </div>
          </>
        )}
      </div>

      <Dialog open={shareDialogOpen} onOpenChange={setShareDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Share2 className="w-4 h-4" />
              {t("agent.shareConversation", "Share Conversation")}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">{t("agent.shareWithUser", "Share with User ID")}</label>
              <Input
                value={shareUserId}
                onChange={(e) => setShareUserId(e.target.value)}
                placeholder={t("agent.enterUserId", "Enter user ID or email...")}
                data-testid="input-share-user-id"
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setShareDialogOpen(false)}>
                {t("common.cancel", "Cancel")}
              </Button>
              <Button
                onClick={() => {
                  if (selectedConversation && shareUserId.trim()) {
                    shareConversation.mutate({
                      conversationId: selectedConversation,
                      sharedWithId: shareUserId.trim(),
                    });
                  }
                }}
                disabled={!shareUserId.trim() || shareConversation.isPending}
                data-testid="button-confirm-share"
              >
                {shareConversation.isPending ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Share2 className="w-4 h-4 mr-1" />
                )}
                {t("agent.share", "Share")}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

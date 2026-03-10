import { useState, useRef, useEffect, useCallback } from "react";
import { useTranslation } from "react-i18next";
import { useLocation } from "wouter";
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
import { PreviewPanel, extractPreviewContent, extractProjectPreview } from "@/components/preview-panel";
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
  PenLine,
  Sparkles,
  Puzzle,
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
  PanelRightOpen,
  Settings2,
  Crown,
  Brain,
  BookOpen,
  Lightbulb,
  Code2,
  Shield,
  ShieldCheck,
  UserCog,
  Activity,
  Clock,
  AlertTriangle,
  ScrollText,
  LayoutDashboard,
  Volume2,
  VolumeX,
  ChevronUp,
  Palette,
  AppWindow,
} from "lucide-react";
import { useTheme, COLOR_THEMES } from "@/components/theme-provider";
import { Input } from "@/components/ui/input";
import type { Conversation, Message } from "@shared/schema";
import { useNotifications } from "@/hooks/use-notifications";
import { useInfinityEntity } from "@/hooks/use-infinity-entity";
import { useICEBridgeListener } from "@/hooks/use-ice-bridge";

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

interface WorkflowStep {
  step: string;
  stepAr: string;
  status: string;
  detail?: string;
  timestamp: number;
}

interface TokenUsage {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
}

interface StreamEvent {
  type: "token" | "tool_call" | "tool_result" | "done" | "error" | "orchestration" | "workflow_step" | "status";
  content?: string;
  tool?: string;
  args?: Record<string, any>;
  result?: any;
  id?: string;
  error?: string;
  toolCalls?: number;
  event?: string;
  orchestration?: any;
  tokenUsage?: TokenUsage;
  workflowSteps?: WorkflowStep[];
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
  const { t, i18n } = useTranslation();
  const { toast } = useToast();
  const { notify, requestPermission, isSupported, isGranted } = useNotifications();
  const searchStr = typeof window !== "undefined" ? window.location.search : "";
  const urlParams = new URLSearchParams(searchStr);
  const initialConvId = urlParams.get("conv") ? Number(urlParams.get("conv")) : null;
  const initialPrompt = urlParams.get("prompt") || "";
  const [selectedConversation, setSelectedConversation] = useState<number | null>(initialConvId);
  const [selectedModel, setSelectedModel] = useState("auto");
  const [input, setInput] = useState(initialPrompt);
  const [autoSendDone, setAutoSendDone] = useState(false);
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamingContent, setStreamingContent] = useState("");
  const [liveToolCalls, setLiveToolCalls] = useState<ToolCallEvent[]>([]);
  const [liveToolResults, setLiveToolResults] = useState<ToolResultEvent[]>([]);
  const [agentStatus, setAgentStatus] = useState<string>("");
  const [currentRound, setCurrentRound] = useState(0);
  const [maxRounds, setMaxRounds] = useState(15);
  const [completedSteps, setCompletedSteps] = useState(0);
  const [orchestration, setOrchestration] = useState<OrchestrationInfo | null>(null);
  const [workflowSteps, setWorkflowSteps] = useState<WorkflowStep[]>([]);
  const [tokenUsage, setTokenUsage] = useState<TokenUsage | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [entityStarted, setEntityStarted] = useState(false);
  const [shareDialogOpen, setShareDialogOpen] = useState(false);
  const [shareUserId, setShareUserId] = useState("");
  const [convDrawerOpen, setConvDrawerOpen] = useState(false);
  const [featuresDrawerOpen, setFeaturesDrawerOpen] = useState(false);
  const [workflowBarOpen, setWorkflowBarOpen] = useState(false);
  const [previewContent, setPreviewContent] = useState<string | null>(null);
  const [previewProjectUrl, setPreviewProjectUrl] = useState<string | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const colorThemeActions = useTheme();
  const [, navigate] = useLocation();
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pendingVoiceRef = useRef<string | null>(null);

  const sendMessageRef = useRef<((convId?: string) => void) | null>(null);
  const liveToolCallsRef = useRef<ToolCallEvent[]>([]);
  const liveToolResultsRef = useRef<ToolResultEvent[]>([]);

  useEffect(() => {
    if (initialConvId && initialPrompt && !autoSendDone && !isStreaming) {
      setAutoSendDone(true);
      if (typeof window !== "undefined" && window.history.replaceState) {
        window.history.replaceState({}, "", "/agent");
      }
      setTimeout(() => {
        sendMessageRef.current?.(String(initialConvId));
      }, 500);
    }
  }, [initialConvId, initialPrompt, autoSendDone, isStreaming]);

  const handleVoiceInput = useCallback((transcript: string) => {
    if (isStreaming) return;
    setInput(transcript);
    setTimeout(() => {
      sendMessageRef.current?.();
    }, 100);
  }, [isStreaming]);

  const pendingBridgePromptRef = useRef<string | null>(null);

  const handleICEBridgePrompt = useCallback((prompt: string) => {
    if (isStreaming) {
      pendingBridgePromptRef.current = prompt;
      return;
    }
    setInput(prompt);
    setTimeout(() => {
      textareaRef.current?.focus();
    }, 100);
  }, [isStreaming]);

  useEffect(() => {
    if (!isStreaming && pendingBridgePromptRef.current) {
      const p = pendingBridgePromptRef.current;
      pendingBridgePromptRef.current = null;
      setInput(p);
      setTimeout(() => textareaRef.current?.focus(), 100);
    }
  }, [isStreaming]);

  useICEBridgeListener(handleICEBridgePrompt);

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
      const res = await apiRequest("POST", "/api/conversations", { 
        title: input.trim().slice(0, 40) || t("agent.newChat", "New Conversation")
      });
      return res.json();
    },
    onSuccess: (data: Conversation) => {
      queryClient.invalidateQueries({ queryKey: ["/api/conversations"] });
      setSelectedConversation(data.id);
      setConvDrawerOpen(false);
      // Wait for state to update then send
      setTimeout(() => sendMessage(data.id), 100);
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

  const sendMessage = async (overrideConvId?: string) => {
    const convId = overrideConvId || selectedConversation;
    if (!input.trim() && !imagePreview) return;
    if (!convId) return;
    if (isStreaming) return;

    entity.stopSpeaking();

    const content = input.trim();
    setInput("");
    setIsStreaming(true);
    setStreamingContent("");
    setLiveToolCalls([]);
    setLiveToolResults([]);
    liveToolCallsRef.current = [];
    liveToolResultsRef.current = [];
    setCurrentRound(0);
    setMaxRounds(15);
    setCompletedSteps(0);
    setOrchestration(null);
    setWorkflowSteps([]);
    setTokenUsage(null);
    setAgentStatus(t("agent.thinking", "Thinking..."));

    try {
      const body: any = { content, model: selectedModel };
      if (imagePreview) {
        body.imageData = imagePreview;
        setImagePreview(null);
      }

      const response = await fetch(`/api/conversations/${convId}/messages`, {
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
                  setLiveToolCalls(prev => {
                    const updated = [...prev, event as ToolCallEvent];
                    liveToolCallsRef.current = updated;
                    return updated;
                  });
                  if ((event as any).round) setCurrentRound((event as any).round);
                  if ((event as any).maxRounds) setMaxRounds((event as any).maxRounds);
                }

                if (event.type === "tool_result") {
                  setAgentStatus(t("agent.processing", "Processing results..."));
                  setLiveToolResults(prev => {
                    const updated = [...prev, event as ToolResultEvent];
                    liveToolResultsRef.current = updated;
                    return updated;
                  });
                  setCompletedSteps(prev => prev + 1);
                }

                if (event.type === "workflow_step") {
                  const ws = event as any;
                  setWorkflowSteps(prev => {
                    const existing = prev.findIndex(s => s.step === ws.step && s.status !== "done");
                    if (existing >= 0) {
                      const updated = [...prev];
                      updated[existing] = { step: ws.step, stepAr: ws.stepAr, status: ws.status, detail: ws.detail, timestamp: ws.timestamp };
                      return updated;
                    }
                    return [...prev, { step: ws.step, stepAr: ws.stepAr, status: ws.status, detail: ws.detail, timestamp: ws.timestamp }];
                  });
                }

                if (event.type === "done") {
                  setAgentStatus("");
                  if (event.tokenUsage) {
                    setTokenUsage(event.tokenUsage);
                  }
                  const orch = (event as any).orchestration;
                  if (orch?.orchestrated) {
                    setOrchestration(prev => prev ? {
                      ...prev,
                      completedSubtasks: orch.subtasksCompleted,
                      agentsUsed: orch.agentsUsed || [],
                    } : null);
                  }

                  const themeMatch = accumulated.match(/\[THEME:(\w+)\]/);
                  if (themeMatch) {
                    const themeId = themeMatch[1].toLowerCase();
                    const validTheme = COLOR_THEMES.find(ct => ct.id === themeId);
                    if (validTheme) {
                      colorThemeActions.setColorTheme(themeId);
                      toast({ title: `${t("agent.themeChanged", "Theme changed to")} ${validTheme.nameAr}` });
                    }
                  }

                  const preview = extractPreviewContent(accumulated);
                  if (preview) {
                    setPreviewContent(preview);
                    setPreviewProjectUrl(null);
                    setPreviewOpen(true);
                  }

                  const projUrl = extractProjectPreview(
                    liveToolCallsRef.current,
                    liveToolResultsRef.current
                  );
                  if (projUrl) {
                    setPreviewProjectUrl(projUrl);
                    setPreviewContent(null);
                    setPreviewOpen(true);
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
      liveToolCallsRef.current = [];
      liveToolResultsRef.current = [];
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

          <Button size="icon" variant="ghost" onClick={() => setFeaturesDrawerOpen(true)} data-testid="button-open-features" title={t("agent.allFeatures", "All Features")}>
            <PanelRightOpen className="w-4 h-4" />
          </Button>

          <div className="flex items-center gap-2 ml-auto">
            <Select value={selectedModel} onValueChange={setSelectedModel}>
              <SelectTrigger className="w-[160px] text-[11px]" data-testid="select-model">
                <Cpu className="w-3 h-3 shrink-0" />
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="auto" data-testid="select-model-auto">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-3 h-3 text-primary" />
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

            {(previewContent || previewProjectUrl) && (
              <Button
                size="icon"
                variant={previewOpen ? "default" : "ghost"}
                onClick={() => setPreviewOpen(!previewOpen)}
                title={previewOpen ? t("agent.hidePreview", "إخفاء المعاينة") : t("agent.showPreview", "عرض المعاينة")}
                data-testid="button-toggle-preview"
              >
                <AppWindow className="w-4 h-4" />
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
                <Activity className="w-2.5 h-2.5 text-primary" />
                {orchestration.currentAgentAr || orchestration.currentAgent} • {orchestration.currentModel.split("/").pop()?.replace(":free", "")}
              </div>
            )}
          </div>
        )}

        {workflowSteps.length > 0 && (
          <div className="mt-2 p-2.5 rounded-md bg-card border border-border space-y-1" data-testid="container-workflow">
            <div className="flex items-center justify-between mb-1">
              <div className="flex items-center gap-1.5 text-[11px]">
                <Activity className="w-3.5 h-3.5 text-primary" />
                <span className="font-semibold text-primary">{t("agent.workflowSteps", "خطوات التنفيذ")}</span>
              </div>
              {tokenUsage && tokenUsage.totalTokens > 0 && (
                <div className="flex items-center gap-1.5" data-testid="container-token-usage">
                  <Badge variant="outline" className="text-[9px] font-mono gap-1 border-primary/30">
                    <Activity className="w-2.5 h-2.5 text-primary" />
                    {tokenUsage.totalTokens.toLocaleString()} tokens
                  </Badge>
                  <Badge variant="outline" className="text-[8px] font-mono text-muted-foreground">
                    ↑{tokenUsage.promptTokens.toLocaleString()} ↓{tokenUsage.completionTokens.toLocaleString()}
                  </Badge>
                </div>
              )}
            </div>
            {workflowSteps.map((ws, idx) => {
              const stepIcons: Record<string, any> = {
                analyze: Brain,
                orchestrate: Crown,
                model_select: Cpu,
                generate: Sparkles,
                tool_exec: Terminal,
                complete: CheckCircle2,
              };
              const StepIcon = stepIcons[ws.step] || Activity;
              const isDone = ws.status === "done";
              const isRunning = ws.status === "running";
              return (
                <div key={`${ws.step}-${idx}`} className="flex items-center gap-2 text-[10px]" data-testid={`workflow-step-${ws.step}-${idx}`}>
                  <div className={`w-4 h-4 rounded-full flex items-center justify-center shrink-0 ${isDone ? "bg-emerald-500/20" : isRunning ? "bg-primary/20" : "bg-muted"}`}>
                    {isRunning ? (
                      <Loader2 className="w-2.5 h-2.5 animate-spin text-primary" />
                    ) : isDone ? (
                      <StepIcon className="w-2.5 h-2.5 text-emerald-500" />
                    ) : (
                      <StepIcon className="w-2.5 h-2.5 text-muted-foreground" />
                    )}
                  </div>
                  <span className={`${isDone ? "text-foreground" : isRunning ? "text-primary font-medium" : "text-muted-foreground"}`}>
                    {ws.stepAr}
                  </span>
                  {ws.detail && (
                    <span className="text-[9px] text-muted-foreground truncate max-w-[200px]" title={ws.detail}>
                      — {ws.detail}
                    </span>
                  )}
                </div>
              );
            })}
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

      <div className="flex-1 flex min-h-0" data-testid="agent-content-split">
        <div className={`flex flex-col min-h-0 ${previewOpen ? "w-1/2" : "flex-1"} transition-all duration-300`} data-testid="agent-page">
        <ScrollArea className="flex-1">
          <div className={`max-w-3xl mx-auto p-6 space-y-6 ${workflowBarOpen ? "pb-20" : ""}`}>
            <div className="flex gap-3 mb-4" data-testid="entity-greeting-unified">
              <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center shrink-0 border border-primary/30">
                <Sparkles className="w-5 h-5 text-primary" />
              </div>
              <div className="flex-1 rounded-xl bg-card border border-border px-4 py-3">
                <p className="text-sm font-semibold text-primary mb-1">{t("agent.title", "ICE")}</p>
                <p className="text-sm text-foreground leading-relaxed">
                  {t("agent.entityGreeting", "مرحباً يا ملكي! أنا آيس — مهندسة البرمجيات الخاصة بك. اكتب فكرتك وسأناقشكَ فيها وأحسّنها، ثم أبني لك التطبيق كاملاً.")}
                </p>
                <p className="text-[11px] text-muted-foreground mt-2">
                  {t("agent.descriptionAdvanced", "نظام ذكاء اصطناعي متطور بقدرات 7 مراحل استدلال، 28 أداة برمجية، واستخدام غير محدود.")}
                </p>
              </div>
            </div>

            {allMessages.map((msg) => (
              <div
                key={msg.id}
                className={`flex gap-3 ${msg.role === "user" ? "justify-end" : "justify-start"}`}
                data-testid={`message-${msg.role}-${msg.id}`}
              >
                {msg.role === "assistant" && (
                  <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0 mt-1 border border-primary/20">
                    <Sparkles className="w-4 h-4 text-primary" />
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
                  <Sparkles className="w-4 h-4 text-primary animate-pulse" />
                </div>
                <div className="max-w-[80%] rounded-xl px-4 py-3 bg-card border border-border space-y-2">
                  <div className="space-y-1.5 pb-2 border-b border-border">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
                        {t("agent.progress", "Progress")}
                      </span>
                    </div>
                    <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                      <div
                        className="h-full bg-primary rounded-full transition-all duration-500 ease-out"
                        style={{ width: currentRound > 0 ? `${Math.min(100, (currentRound / Math.max(1, maxRounds)) * 100)}%` : "5%" }}
                      />
                    </div>
                  </div>
                  {streamingContent ? (
                    <MarkdownContent content={streamingContent} />
                  ) : (
                    <div className="flex items-center gap-2.5 text-sm text-muted-foreground py-1">
                      <Loader2 className="w-4 h-4 animate-spin text-primary" />
                      {agentStatus || t("agent.thinking", "Thinking...")}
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
                <img src={imagePreview} alt="Upload preview" className="h-20 rounded-lg border border-border" />
                <Button size="icon" variant="destructive" className="absolute -top-2 -right-2 h-5 w-5 rounded-full" onClick={() => setImagePreview(null)}>
                  <X className="w-3 h-3" />
                </Button>
              </div>
            )}
            <div className="flex items-end gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*,.pdf,.txt,.csv,.json,.md"
                className="hidden"
                onChange={handleImageUpload}
              />
              <Button size="icon" variant="ghost" onClick={() => fileInputRef.current?.click()} disabled={isStreaming}>
                <ImagePlus className="w-4 h-4" />
              </Button>
              <Textarea
                ref={textareaRef}
                value={input}
                onChange={(e) => {
                  const prev = input;
                  const val = e.target.value;
                  setInput(val);
                  if (!prev.trim() && val.trim() && !workflowBarOpen) {
                    setWorkflowBarOpen(true);
                  }
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    if (!selectedConversation) {
                      createConversation.mutate();
                    } else {
                      sendMessage();
                    }
                  }
                }}
                placeholder={t("agent.placeholder", "Message ICE...")}
                className="resize-none min-h-[60px] text-sm rounded-xl border-primary/20 focus-visible:ring-primary/30"
                rows={2}
                disabled={isStreaming}
              />
              <Button
                size="icon"
                className="h-10 w-10 rounded-full"
                onClick={() => {
                  if (!selectedConversation) createConversation.mutate();
                  else sendMessage();
                }}
                disabled={isStreaming || (!input.trim() && !imagePreview)}
              >
                {isStreaming ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              </Button>
            </div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1">
                <button
                  onClick={() => entity.toggleTts()}
                  className={`p-2 rounded-lg transition-all ${entity.isTtsEnabled ? "text-primary bg-primary/10 border border-primary/20" : "text-muted-foreground hover:text-foreground hover:bg-muted"}`}
                  title={entity.isTtsEnabled ? "TTS ON" : "TTS OFF"}
                  data-testid="input-toggle-tts"
                >
                  {entity.isTtsEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
                </button>
                <button
                  onClick={() => entity.toggleMic()}
                  className={`p-2 rounded-lg transition-all ${entity.isMicOn ? "text-primary bg-primary/10 border border-primary/20" : "text-muted-foreground hover:text-foreground hover:bg-muted"}`}
                  data-testid="input-toggle-mic"
                >
                  {entity.isMicOn ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
                </button>
                <button
                  onClick={() => { if (entity.isCameraOn) entity.stopCamera(); else entity.startCamera(); }}
                  className={`p-2 rounded-lg transition-all ${entity.isCameraOn ? "text-primary bg-primary/10 border border-primary/20" : "text-muted-foreground hover:text-foreground hover:bg-muted"}`}
                  data-testid="input-toggle-camera"
                >
                  <Camera className="w-4 h-4" />
                </button>

                {entity.isTtsEnabled && (
                  <Select value={entity.selectedVoiceId || "lulwa"} onValueChange={(v) => entity.setSelectedVoiceId(v)}>
                    <SelectTrigger className="w-[100px] text-[10px] h-7 border-primary/20 ms-1" data-testid="input-select-voice">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {entity.availableVoices.map((v) => (
                        <SelectItem key={v.id} value={v.id}>
                          <span className="text-[10px]">{v.name}</span>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </div>

              <div className="flex items-center gap-2 text-[10px] text-muted-foreground">
                <Sparkles className="w-3 h-3 text-primary/50" />
                <span className="hidden sm:inline">{t("agent.toolsNote", "Infinity — 24 tools")}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

        {previewOpen && (previewContent || previewProjectUrl) && (
          <PreviewPanel
            content={previewContent || ""}
            projectUrl={previewProjectUrl || undefined}
            onClose={() => setPreviewOpen(false)}
          />
        )}
      </div>

      <Sheet open={featuresDrawerOpen} onOpenChange={setFeaturesDrawerOpen}>
        <SheetContent side="right" className="w-80 sm:w-96 p-0 overflow-hidden">
          <SheetHeader className="p-4 border-b border-border">
            <SheetTitle className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-primary" />
              {t("agent.allFeatures", "All Features")}
            </SheetTitle>
          </SheetHeader>
          <ScrollArea className="h-[calc(100%-65px)]">
            <div className="p-3 space-y-4">
              {[
                {
                  titleAr: "إنشاء",
                  titleEn: "Create",
                  icon: Sparkles,
                  items: [
                    { labelAr: "بناء تطبيق", labelEn: "App Builder", path: "/builder", icon: Sparkles },
                    { labelAr: "طرفية", labelEn: "Terminal", path: "/terminal", icon: Terminal },
                    { labelAr: "محرك إنفينتي", labelEn: "Infinity Engine", path: "/infinity-engine", icon: Brain },
                    { labelAr: "قاعدة المعرفة", labelEn: "Knowledge Base", path: "/knowledge-base", icon: BookOpen },
                    { labelAr: "اختراعات", labelEn: "Inventions", path: "/inventions", icon: Lightbulb },
                    { labelAr: "صوتي", labelEn: "Voice", path: "/voice", icon: Mic },
                  ],
                },
                {
                  titleAr: "بناء",
                  titleEn: "Build",
                  icon: Code2,
                  items: [
                    { labelAr: "مشاريع", labelEn: "Projects", path: "/projects", icon: FolderOpen },
                    { labelAr: "منشورة", labelEn: "Published", path: "/published", icon: Globe },
                    { labelAr: "أطر عمل", labelEn: "Frameworks", path: "/frameworks", icon: Code2 },
                    { labelAr: "معرض", labelEn: "Showcase", path: "/showcase", icon: Lightbulb },
                    { labelAr: "إضافات", labelEn: "Plugins", path: "/plugins", icon: Package },
                  ],
                },
                {
                  titleAr: "مراقبة",
                  titleEn: "Monitor",
                  icon: LayoutDashboard,
                  items: [
                    { labelAr: "مركز القيادة", labelEn: "Command Center", path: "/dashboard", icon: LayoutDashboard },
                    { labelAr: "تحليلات", labelEn: "Analytics", path: "/analytics", icon: BarChart3 },
                    { labelAr: "لوحة AI", labelEn: "AI Dashboard", path: "/ai-dashboard", icon: Cpu },
                    { labelAr: "سجلات", labelEn: "Audit Logs", path: "/audit", icon: ScrollText },
                    { labelAr: "حوادث", labelEn: "Incidents", path: "/incidents", icon: AlertTriangle },
                    { labelAr: "ذاكرة", labelEn: "Memory", path: "/memory", icon: Activity },
                    { labelAr: "مهام مجدولة", labelEn: "Scheduled Tasks", path: "/scheduled-tasks", icon: Clock },
                  ],
                },
                {
                  titleAr: "تحكم",
                  titleEn: "Control",
                  icon: Settings2,
                  items: [
                    { labelAr: "إعدادات", labelEn: "Settings", path: "/settings", icon: Settings2 },
                    { labelAr: "سياسات", labelEn: "Policies", path: "/policies", icon: ShieldCheck },
                    { labelAr: "صلاحيات", labelEn: "Authority", path: "/authority", icon: Shield },
                    { labelAr: "تكاملات", labelEn: "Integrations", path: "/integrations", icon: Puzzle },
                    { labelAr: "إدارة", labelEn: "Admin", path: "/admin", icon: UserCog },
                    { labelAr: "استخدام", labelEn: "Usage", path: "/usage", icon: BarChart3 },
                  ],
                },
              ].map((section) => (
                <div key={section.titleEn} data-testid={`features-section-${section.titleEn.toLowerCase()}`}>
                  <div className="flex items-center gap-2 px-2 py-1.5 mb-1">
                    <section.icon className="w-3.5 h-3.5 text-primary" />
                    <span className="text-[11px] font-bold uppercase tracking-wider text-primary">
                      {t(`nav.${section.titleEn.toLowerCase()}`, i18n.language === "ar-SA" ? section.titleAr : section.titleEn)}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-1">
                    {section.items.map((item) => (
                      <button
                        key={item.path}
                        onClick={() => {
                          setFeaturesDrawerOpen(false);
                          navigate(item.path);
                        }}
                        className="flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm transition-all hover:bg-primary/10 group text-start"
                        data-testid={`feature-item-${item.path.slice(1)}`}
                      >
                        <item.icon className="w-4 h-4 text-muted-foreground group-hover:text-primary transition-colors shrink-0" />
                        <span className="text-xs text-muted-foreground group-hover:text-foreground transition-colors truncate">
                          {i18n.language === "ar-SA" ? item.labelAr : item.labelEn}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              ))}

              <div data-testid="features-section-models">
                <div className="flex items-center gap-2 px-2 py-1.5 mb-1">
                  <Cpu className="w-3.5 h-3.5 text-primary" />
                  <span className="text-[11px] font-bold uppercase tracking-wider text-primary">
                    {t("agent.availableModels", "Available Models")}
                  </span>
                </div>
                <div className="space-y-1 px-1">
                  {models?.map((m) => (
                    <button
                      key={m.id}
                      onClick={() => {
                        setSelectedModel(m.id);
                        setFeaturesDrawerOpen(false);
                      }}
                      className={`flex items-center gap-2 w-full rounded-lg px-3 py-2 text-xs transition-all hover:bg-primary/10 ${
                        selectedModel === m.id ? "bg-primary/15 border border-primary/20" : ""
                      }`}
                      data-testid={`feature-model-${m.id}`}
                    >
                      <Cpu className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                      <span className="truncate flex-1 text-start">{m.name}</span>
                      {m.vision && <Eye className="w-3 h-3 text-blue-400 shrink-0" />}
                      <Badge variant="outline" className="text-[9px] px-1 py-0 shrink-0 no-default-hover-elevate no-default-active-elevate">
                        {m.provider}
                      </Badge>
                    </button>
                  ))}
                </div>
              </div>

              <div data-testid="features-section-voice">
                <div className="flex items-center gap-2 px-2 py-1.5 mb-1">
                  <Volume2 className="w-3.5 h-3.5 text-primary" />
                  <span className="text-[11px] font-bold uppercase tracking-wider text-primary">
                    {t("agent.voiceControl", "Voice Control")}
                  </span>
                </div>
                <div className="space-y-1 px-1">
                  <button
                    onClick={() => entity.toggleTts()}
                    className={`flex items-center gap-2 w-full rounded-lg px-3 py-2.5 text-xs transition-all ${
                      entity.isTtsEnabled ? "bg-primary/15 border border-primary/20" : "hover:bg-muted"
                    }`}
                    data-testid="feature-toggle-tts"
                  >
                    {entity.isTtsEnabled ? <Volume2 className="w-4 h-4 text-primary" /> : <VolumeX className="w-4 h-4 text-muted-foreground" />}
                    <span>{t("agent.ttsVoice", "Voice Output")}</span>
                    <Badge variant={entity.isTtsEnabled ? "default" : "outline"} className="text-[9px] px-1.5 py-0 ms-auto no-default-hover-elevate no-default-active-elevate">
                      {entity.isTtsEnabled ? t("common.on", "ON") : t("common.off", "OFF")}
                    </Badge>
                  </button>

                  {entity.isTtsEnabled && entity.availableVoices.length > 0 && (
                    <div className="px-2 py-1">
                      <Select value={entity.selectedVoiceId || "lulwa"} onValueChange={(v) => entity.setSelectedVoiceId(v)}>
                        <SelectTrigger className="w-full text-[11px] h-8 border-primary/20" data-testid="select-tts-voice">
                          <Volume2 className="w-3 h-3 shrink-0 text-primary" />
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {entity.availableVoices.map((v) => (
                            <SelectItem key={v.id} value={v.id}>
                              <span className="text-xs">{v.name} ({v.lang})</span>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  )}

                  <button
                    onClick={() => entity.toggleMic()}
                    className={`flex items-center gap-2 w-full rounded-lg px-3 py-2.5 text-xs transition-all ${
                      entity.isMicOn ? "bg-primary/15 border border-primary/20" : "hover:bg-muted"
                    }`}
                    data-testid="feature-toggle-mic"
                  >
                    {entity.isMicOn ? <Mic className="w-4 h-4 text-primary" /> : <MicOff className="w-4 h-4 text-muted-foreground" />}
                    <span>{t("agent.voiceInput", "Voice Input")}</span>
                    <Badge variant={entity.isMicOn ? "default" : "outline"} className="text-[9px] px-1.5 py-0 ms-auto no-default-hover-elevate no-default-active-elevate">
                      {entity.isMicOn ? t("common.on", "ON") : t("common.off", "OFF")}
                    </Badge>
                  </button>
                </div>
              </div>

              <div data-testid="features-section-themes">
                <div className="flex items-center gap-2 px-2 py-1.5 mb-1">
                  <Palette className="w-3.5 h-3.5 text-primary" />
                  <span className="text-[11px] font-bold uppercase tracking-wider text-primary">
                    {t("agent.themes", "Themes")}
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-1.5 px-2">
                  {COLOR_THEMES.map((ct) => (
                    <button
                      key={ct.id}
                      onClick={() => colorThemeActions.setColorTheme(ct.id)}
                      className={`flex flex-col items-center gap-1 rounded-lg p-2 transition-all ${
                        colorThemeActions.colorTheme === ct.id
                          ? "bg-primary/15 border border-primary/30 ring-1 ring-primary/20"
                          : "hover:bg-muted border border-transparent"
                      }`}
                      data-testid={`theme-select-${ct.id}`}
                    >
                      <div
                        className="w-6 h-6 rounded-full border-2"
                        style={{
                          background: ct.preview,
                          borderColor: colorThemeActions.colorTheme === ct.id ? ct.preview : "transparent",
                          boxShadow: colorThemeActions.colorTheme === ct.id ? `0 0 8px ${ct.preview}40` : "none",
                        }}
                      />
                      <span className="text-[9px] text-muted-foreground">{ct.nameAr}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </ScrollArea>
        </SheetContent>
      </Sheet>

      {workflowBarOpen && (
        <div
          className="fixed bottom-0 left-0 right-0 z-50 border-t border-primary/20 transition-all duration-300 animate-in slide-in-from-bottom-4"
          style={{
            background: "linear-gradient(180deg, hsla(0,0%,5%,0.95) 0%, hsla(0,0%,3%,0.98) 100%)",
            backdropFilter: "blur(20px)",
          }}
          data-testid="workflow-bar"
        >
          <div className="max-w-4xl mx-auto px-4 py-2.5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <div className="w-6 h-6 rounded-full flex items-center justify-center" style={{ background: "hsla(43,76%,50%,0.15)", border: "1px solid hsla(43,76%,50%,0.3)" }}>
                    <Cpu className="w-3 h-3 text-primary" />
                  </div>
                  <Select value={selectedModel} onValueChange={setSelectedModel}>
                    <SelectTrigger className="w-[140px] text-[11px] h-7 border-primary/20" data-testid="workflow-select-model">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="auto">
                        <div className="flex items-center gap-1.5">
                          <Sparkles className="w-3 h-3 text-primary" />
                          <span>{t("agent.autoSelect", "Auto Select")}</span>
                        </div>
                      </SelectItem>
                      {models?.map((m) => (
                        <SelectItem key={m.id} value={m.id}>
                          <span className="text-xs">{m.name}</span>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="h-4 w-px bg-border" />

                {currentModel && selectedModel !== "auto" && (
                  <div className="flex items-center gap-1.5">
                    <Badge variant="outline" className={`text-[9px] font-mono ${currentModel.provider === "NVIDIA" ? "border-green-500/30 text-green-500" : currentModel.provider === "Google" ? "border-blue-400/30 text-blue-400" : "border-indigo-400/30 text-indigo-400"} no-default-hover-elevate no-default-active-elevate`}>
                      {currentModel.provider}
                    </Badge>
                    {currentModel.vision && <Badge variant="secondary" className="text-[9px] no-default-hover-elevate no-default-active-elevate">Vision</Badge>}
                    {currentModel.tools && <Badge variant="secondary" className="text-[9px] no-default-hover-elevate no-default-active-elevate">Tools</Badge>}
                  </div>
                )}

                {isStreaming && currentRound > 0 && (
                  <>
                    <div className="h-4 w-px bg-border" />
                    <div className="flex items-center gap-2">
                      <div className="w-16 h-1.5 bg-muted rounded-full overflow-hidden">
                        <div className="h-full bg-primary rounded-full transition-all duration-500" style={{ width: `${Math.min(100, (currentRound / Math.max(1, maxRounds)) * 100)}%` }} />
                      </div>
                      <Badge variant="outline" className="text-[9px] font-mono no-default-hover-elevate no-default-active-elevate">{currentRound}/{maxRounds}</Badge>
                    </div>
                  </>
                )}

                {isStreaming && agentStatus && (
                  <>
                    <div className="h-4 w-px bg-border" />
                    <div className="flex items-center gap-1.5 min-w-0">
                      <Loader2 className="w-3 h-3 animate-spin text-primary shrink-0" />
                      <span className="text-[10px] text-muted-foreground truncate">{agentStatus}</span>
                    </div>
                  </>
                )}

                <div className="flex items-center gap-1.5 ms-auto">
                  <button
                    onClick={() => entity.toggleTts()}
                    className={`p-1.5 rounded-md transition-colors ${entity.isTtsEnabled ? "text-primary bg-primary/10" : "text-muted-foreground hover:text-foreground"}`}
                    title={entity.isTtsEnabled ? "Lulwa ON" : "Lulwa OFF"}
                    data-testid="workflow-toggle-tts"
                  >
                    {entity.isTtsEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                  </button>
                  <button
                    onClick={() => entity.toggleMic()}
                    className={`p-1.5 rounded-md transition-colors ${entity.isMicOn ? "text-primary bg-primary/10" : "text-muted-foreground hover:text-foreground"}`}
                    data-testid="workflow-toggle-mic"
                  >
                    {entity.isMicOn ? <Mic className="w-3.5 h-3.5" /> : <MicOff className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>

              <button
                onClick={() => setWorkflowBarOpen(false)}
                className="p-1 rounded text-muted-foreground hover:text-foreground"
                data-testid="button-close-workflow-bar"
              >
                <ChevronDown className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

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

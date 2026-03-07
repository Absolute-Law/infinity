import { useState, useRef, useEffect, useCallback, lazy, Suspense } from "react";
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
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
  Volume2,
  VolumeX,
  Settings2,
  Crown,
  Brain,
  Activity,
  Server,
  Layers,
  Shield,
  BookOpen,
} from "lucide-react";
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

function MarkdownContent({ content }: { content: string }) {
  const htmlContent = content
    .replace(/```(\w+)?\n([\s\S]*?)```/g, (_: string, lang: string, code: string) => {
      const safeLang = lang || "text";
      return `<pre class="bg-muted/50 rounded-md p-3 my-2 overflow-x-auto border border-border"><code class="text-[12px] font-mono language-${safeLang}">${code.replace(/</g, "&lt;").replace(/>/g, "&gt;")}</code></pre>`;
    })
    .replace(/`([^`]+)`/g, '<code class="bg-muted/50 px-1.5 py-0.5 rounded text-[12px] font-mono">$1</code>')
    .replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>")
    .replace(/\*(.*?)\*/g, "<em>$1</em>")
    .replace(/^### (.*$)/gm, '<h3 class="text-sm font-bold mt-3 mb-1">$1</h3>')
    .replace(/^## (.*$)/gm, '<h2 class="text-base font-bold mt-3 mb-1">$1</h2>')
    .replace(/^# (.*$)/gm, '<h1 class="text-lg font-bold mt-3 mb-1">$1</h1>')
    .replace(/^- (.*$)/gm, '<li class="text-sm ml-4 list-disc">$1</li>')
    .replace(/^(\d+)\. (.*$)/gm, '<li class="text-sm ml-4 list-decimal">$2</li>')
    .replace(/\n\n/g, '<br/><br/>')
    .replace(/\n/g, '<br/>');

  return (
    <div
      className="text-sm leading-relaxed prose-sm max-w-none"
      dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(htmlContent) }}
    />
  );
}

function SavedToolBlocks({ toolCalls, toolResults }: {
  toolCalls: ToolCallEvent[];
  toolResults: ToolResultEvent[];
}) {
  if (!toolCalls || toolCalls.length === 0) return null;
  return (
    <div>
      {toolCalls.map((tc) => (
        <ToolCallBlock
          key={tc.id}
          toolCall={tc}
          toolResult={toolResults.find((tr) => tr.id === tc.id)}
        />
      ))}
    </div>
  );
}

type PanelType = "engine" | "projects" | "terminal" | "settings" | null;

export default function DesktopPage() {
  const { t, i18n } = useTranslation();
  const { toast } = useToast();
  const isRTL = i18n.language === "ar-SA" || document.documentElement.dir === "rtl";
  const { isSupported, isGranted, requestPermission } = useNotifications();

  const [selectedConversation, setSelectedConversation] = useState<string | null>(null);
  const [input, setInput] = useState("");
  const [selectedModel, setSelectedModel] = useState("auto");
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamingContent, setStreamingContent] = useState("");
  const [liveToolCalls, setLiveToolCalls] = useState<ToolCallEvent[]>([]);
  const [liveToolResults, setLiveToolResults] = useState<ToolResultEvent[]>([]);
  const [orchestration, setOrchestration] = useState<OrchestrationInfo | null>(null);
  const [agentStatus, setAgentStatus] = useState("");
  const [currentRound, setCurrentRound] = useState(0);
  const [maxRounds, setMaxRounds] = useState(0);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [entityStarted, setEntityStarted] = useState(false);
  const [activePanel, setActivePanel] = useState<PanelType>(null);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  const entity = useInfinityEntity({
    onVoiceInput: (transcript: string) => {
      setInput(prev => prev + " " + transcript);
    },
    language: i18n.language,
  });

  const entityVideoCallback = useCallback((node: HTMLVideoElement | null) => {
    if (node && entity.cameraStream) {
      node.srcObject = entity.cameraStream;
    }
  }, [entity.cameraStream]);

  const { data: models } = useQuery<AgentModel[]>({
    queryKey: ["/api/agent/models"],
  });

  const { data: conversations, isLoading: convsLoading } = useQuery<Conversation[]>({
    queryKey: ["/api/conversations"],
  });

  const { data: conversationData } = useQuery<ConversationWithMessages>({
    queryKey: ["/api/conversations", selectedConversation],
    enabled: !!selectedConversation,
  });

  const allMessages = conversationData?.messages || [];
  const currentModel = models?.find(m => m.id === selectedModel);

  const startEntitySystems = useCallback(async () => {
    if (entityStarted) return;
    setEntityStarted(true);
    try {
      await entity.requestPermissions();
    } catch {}
  }, [entityStarted, entity]);

  const createConversation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/conversations", {
        title: input.trim().slice(0, 60) || "محادثة جديدة",
      });
      return res.json();
    },
    onSuccess: (data: any) => {
      queryClient.invalidateQueries({ queryKey: ["/api/conversations"] });
      setSelectedConversation(data.id);
      if (input.trim()) {
        setTimeout(() => sendMessageToConversation(data.id, input.trim()), 200);
        setInput("");
      }
    },
  });

  const sendMessageToConversation = async (convId: string, message: string) => {
    if (isStreaming) return;
    setIsStreaming(true);
    setStreamingContent("");
    setLiveToolCalls([]);
    setLiveToolResults([]);
    setOrchestration(null);
    setAgentStatus("");
    setCurrentRound(0);
    setMaxRounds(0);

    let fullResponse = "";

    try {
      abortControllerRef.current = new AbortController();
      const body: any = { message, model: selectedModel };
      if (imagePreview) body.image = imagePreview;

      const response = await fetch(`/api/conversations/${convId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: abortControllerRef.current.signal,
      });

      setImagePreview(null);
      if (!response.ok || !response.body) throw new Error("Stream failed");

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";

        for (const line of lines) {
          if (!line.startsWith("data: ")) continue;
          const jsonStr = line.slice(6).trim();
          if (!jsonStr || jsonStr === "[DONE]") continue;

          try {
            const event: StreamEvent = JSON.parse(jsonStr);
            switch (event.type) {
              case "token":
                fullResponse += event.content || "";
                setStreamingContent(prev => prev + (event.content || ""));
                break;
              case "tool_call":
                setLiveToolCalls(prev => [...prev, { type: "tool_call", tool: event.tool!, args: event.args || {}, id: event.id! }]);
                setAgentStatus(t("agent.usingTool", { tool: event.tool }));
                break;
              case "tool_result":
                setLiveToolResults(prev => [...prev, { type: "tool_result", tool: event.tool!, result: event.result, id: event.id! }]);
                break;
              case "orchestration":
                if (event.orchestration) setOrchestration(event.orchestration);
                break;
              case "done":
                break;
              case "error":
                toast({ title: "Error", description: event.error, variant: "destructive" });
                break;
            }

            if ((event as any).status) setAgentStatus((event as any).status);
            if ((event as any).round) setCurrentRound((event as any).round);
            if ((event as any).maxRounds) setMaxRounds((event as any).maxRounds);
          } catch {}
        }
      }
    } catch (err: any) {
      if (err.name !== "AbortError") {
        toast({ title: "Error", description: err.message, variant: "destructive" });
      }
    } finally {
      setIsStreaming(false);
      setAgentStatus("");
      queryClient.invalidateQueries({ queryKey: ["/api/conversations", convId] });
      queryClient.invalidateQueries({ queryKey: ["/api/conversations"] });
      if (fullResponse && entity.isTtsEnabled) {
        entity.speak(fullResponse, i18n.language);
      }
    }
  };

  const sendMessage = () => {
    if (!input.trim() && !imagePreview) return;
    if (!selectedConversation) {
      startEntitySystems();
      createConversation.mutate();
      return;
    }
    const msg = input.trim();
    setInput("");
    sendMessageToConversation(selectedConversation, msg);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => setImagePreview(ev.target?.result as string);
    reader.readAsDataURL(file);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const captureFromCamera = async () => {
    if (!entity.cameraStream) {
      await entity.startCamera();
      return;
    }
    const video = document.querySelector("[data-testid='video-entity-camera']") as HTMLVideoElement;
    if (!video || !canvasRef.current) return;
    canvasRef.current.width = video.videoWidth;
    canvasRef.current.height = video.videoHeight;
    canvasRef.current.getContext("2d")?.drawImage(video, 0, 0);
    setImagePreview(canvasRef.current.toDataURL("image/jpeg", 0.8));
  };

  const deleteConversation = useMutation({
    mutationFn: async (id: string) => apiRequest("DELETE", `/api/conversations/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/conversations"] });
      if (selectedConversation) setSelectedConversation(null);
    },
  });

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [allMessages, streamingContent, liveToolCalls]);

  const dockItems = [
    { id: "engine" as PanelType, icon: Brain, label: t("nav.infinityEngine", "Engine"), color: "text-purple-400" },
    { id: "projects" as PanelType, icon: FolderOpen, label: t("nav.projects", "Projects"), color: "text-blue-400" },
    { id: "terminal" as PanelType, icon: Terminal, label: t("nav.terminal", "Terminal"), color: "text-emerald-400" },
    { id: "settings" as PanelType, icon: Settings2, label: t("nav.settings", "Settings"), color: "text-gray-400" },
  ];

  return (
    <div className="flex flex-col h-full relative" dir={isRTL ? "rtl" : "ltr"} data-testid="desktop-view">
      <div className="flex items-center gap-2 px-3 py-1.5 border-b border-border bg-background/80 backdrop-blur-sm shrink-0" data-testid="desktop-status-bar">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-7 h-7 rounded-lg bg-primary/10 flex items-center justify-center border border-primary/20">
            <Bot className="w-4 h-4 text-primary" />
          </div>
          <span className="text-sm font-bold text-primary" data-testid="text-ice-header">{t("agent.title", "ICE")}</span>
          <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
        </div>

        <div className="flex items-center gap-1 mx-auto">
          {models && (
            <Badge variant="outline" className="text-[9px] font-mono gap-1 border-primary/20">
              <Cpu className="w-2.5 h-2.5" />
              {models.length} {t("home.totalModels", "Models")}
            </Badge>
          )}
          <Badge variant="outline" className="text-[9px] font-mono gap-1 border-emerald-500/20 text-emerald-500">
            <Activity className="w-2.5 h-2.5" />
            28 {t("agent.tools", "Tools")}
          </Badge>
          <Badge variant="outline" className="text-[9px] font-mono gap-1 border-purple-400/20 text-purple-400">
            <Server className="w-2.5 h-2.5" />
            5 Providers
          </Badge>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <Select value={selectedModel} onValueChange={setSelectedModel}>
            <SelectTrigger className="w-[130px] text-[10px] h-7" data-testid="select-model">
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
              {models?.map((m) => (
                <SelectItem key={m.id} value={m.id}>
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-xs">{m.name}</span>
                    {m.vision && <Eye className="w-3 h-3 text-blue-400" />}
                  </div>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            size="icon"
            variant={entity.isTtsEnabled ? "default" : "ghost"}
            className="w-7 h-7"
            onClick={() => entity.toggleTts()}
            title={entity.isTtsEnabled ? "صوت لايا: مفعّل" : "صوت لايا: متوقف"}
            data-testid="button-tts-toggle"
          >
            {entity.isTtsEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
          </Button>
        </div>
      </div>

      {isStreaming && orchestration && (
        <div className="px-3 py-2 border-b border-primary/20 bg-primary/5 shrink-0" data-testid="container-orchestration">
          <div className="flex items-center gap-2 text-[11px] flex-wrap">
            <Crown className="w-3.5 h-3.5 text-primary" />
            <span className="font-semibold text-primary">{orchestration.chief?.nameAr || t("agent.chiefEngineer", "Chief Engineer")}</span>
            <span className="text-muted-foreground">|</span>
            <span className="text-[10px] text-muted-foreground">{orchestration.strategy || ""}</span>
            <div className="flex items-center gap-1 ms-auto">
              {(orchestration.subtasks || []).map((st, idx) => {
                const isDone = idx < orchestration.completedSubtasks;
                const isCurrent = idx === orchestration.completedSubtasks && isStreaming;
                return (
                  <Badge
                    key={st.id}
                    variant={isDone ? "default" : isCurrent ? "secondary" : "outline"}
                    className={`text-[8px] gap-0.5 px-1.5 py-0 ${isCurrent ? "animate-pulse" : ""}`}
                  >
                    {isDone ? <CheckCircle2 className="w-2 h-2" /> : isCurrent ? <Loader2 className="w-2 h-2 animate-spin" /> : null}
                    {st.agentNameAr || st.agentName}
                  </Badge>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {isStreaming && agentStatus && (
        <div className="flex items-center gap-1.5 px-3 py-1 border-b border-border bg-muted/30 shrink-0">
          <Loader2 className="w-3 h-3 animate-spin text-primary" />
          <span className="text-[11px] text-muted-foreground">{agentStatus}</span>
          {currentRound > 0 && (
            <Badge variant="outline" className="text-[8px] font-mono ms-1">{currentRound}/{maxRounds}</Badge>
          )}
        </div>
      )}

      <div className="flex-1 overflow-y-auto" data-testid="desktop-chat-area">
        <div className="max-w-3xl mx-auto p-4 space-y-4">
          <div className="flex gap-3 mb-4" data-testid="entity-greeting">
            <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center shrink-0 mt-0.5 border border-primary/20">
              <Sparkles className="w-4.5 h-4.5 text-primary" />
            </div>
            <div className="max-w-[85%] rounded-xl px-4 py-3 bg-card border border-border">
              <p className="text-xs font-bold text-primary mb-1" data-testid="text-ice-greeting-name">{t("agent.title", "ICE")}</p>
              <p className="text-sm text-foreground leading-relaxed" data-testid="text-ice-greeting">
                {t("agent.entityGreeting", "مرحباً! أنا آيس — مهندس البرمجيات الخاص بك. اكتب فكرتك وسأناقشك فيها وأحسّنها، ثم أبني لك التطبيق كاملاً. لديّ ٢٨ أداة ووكلاء متخصصون لتنفيذ أي شيء.")}
              </p>
            </div>
          </div>

          {!selectedConversation && conversations && conversations.length > 0 && (
            <div className="space-y-2" data-testid="recent-conversations">
              <p className="text-xs text-muted-foreground font-medium">{t("agent.recentConversations", "Recent")}</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {conversations.slice(0, 4).map((conv) => (
                  <button
                    key={conv.id}
                    className="flex items-center gap-2 p-2.5 rounded-lg border border-border hover-elevate cursor-pointer text-start"
                    onClick={() => setSelectedConversation(conv.id)}
                    data-testid={`card-conv-${conv.id}`}
                  >
                    <MessageSquare className="w-4 h-4 text-primary shrink-0" />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-medium truncate">{conv.title}</p>
                      <p className="text-[10px] text-muted-foreground">{new Date(conv.createdAt).toLocaleDateString()}</p>
                    </div>
                  </button>
                ))}
              </div>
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
                <div className="w-8 h-8 rounded-lg bg-muted flex items-center justify-center shrink-0 mt-1">
                  <User className="w-4 h-4" />
                </div>
              )}
            </div>
          ))}

          {isStreaming && (
            <div className="flex gap-3 justify-start" data-testid="message-streaming">
              <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0 mt-1 border border-primary/20">
                <Bot className="w-4 h-4 text-primary" />
              </div>
              <div className="max-w-[80%] rounded-xl px-4 py-3 bg-card border border-border">
                {liveToolCalls.map((tc) => (
                  <ToolCallBlock
                    key={tc.id}
                    toolCall={tc}
                    toolResult={liveToolResults.find((tr) => tr.id === tc.id)}
                    isLive
                  />
                ))}
                {streamingContent && <MarkdownContent content={streamingContent} />}
                {!streamingContent && liveToolCalls.length === 0 && (
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Loader2 className="w-4 h-4 animate-spin text-primary" />
                    {t("agent.thinking", "Thinking...")}
                  </div>
                )}
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>
      </div>

      <div className="border-t border-border bg-background shrink-0" data-testid="desktop-input-area">
        {imagePreview && (
          <div className="px-4 pt-2 flex items-center gap-2">
            <img src={imagePreview} alt="preview" className="h-16 rounded-lg border border-border" />
            <Button size="icon" variant="ghost" onClick={() => setImagePreview(null)} className="w-6 h-6">
              <X className="w-3 h-3" />
            </Button>
          </div>
        )}
        <div className="flex items-end gap-2 p-3">
          <div className="flex gap-0.5">
            <input ref={fileInputRef} type="file" accept="image/*,.pdf,.txt,.csv,.json,.md" className="hidden" onChange={handleImageUpload} />
            <Button size="icon" variant="ghost" onClick={() => fileInputRef.current?.click()} disabled={isStreaming} className="w-8 h-8" data-testid="button-upload">
              <ImagePlus className="w-4 h-4" />
            </Button>
            <Button
              size="icon"
              variant={entity.isMicOn ? "default" : "ghost"}
              onClick={() => { if (!entityStarted) startEntitySystems(); else entity.toggleMic(); }}
              disabled={isStreaming}
              className="w-8 h-8"
              data-testid="button-mic"
            >
              {entity.isMicOn ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </Button>
            <Button size="icon" variant="ghost" onClick={captureFromCamera} disabled={isStreaming} className="w-8 h-8" data-testid="button-camera">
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
            className="resize-none min-h-[44px] max-h-[150px] text-sm rounded-xl flex-1"
            rows={1}
            disabled={isStreaming}
            data-testid="input-message"
          />
          <Button size="icon" onClick={sendMessage} disabled={isStreaming || (!input.trim() && !imagePreview)} className="w-9 h-9" data-testid="button-send">
            {isStreaming ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
          </Button>
        </div>
      </div>

      <div className="flex items-center justify-around border-t border-border bg-background/95 backdrop-blur-sm py-1.5 shrink-0" data-testid="desktop-dock">
        <button
          className={`flex flex-col items-center gap-0.5 p-1.5 rounded-lg transition-colors ${!activePanel ? "text-primary" : "text-muted-foreground hover:text-foreground"}`}
          onClick={() => { setActivePanel(null); }}
          data-testid="dock-ice"
        >
          <Bot className="w-5 h-5" />
          <span className="text-[9px] font-medium">{t("agent.title", "ICE")}</span>
        </button>
        {dockItems.map((item) => (
          <button
            key={item.id}
            className={`flex flex-col items-center gap-0.5 p-1.5 rounded-lg transition-colors ${activePanel === item.id ? "text-primary" : "text-muted-foreground hover:text-foreground"}`}
            onClick={() => setActivePanel(activePanel === item.id ? null : item.id)}
            data-testid={`dock-${item.id}`}
          >
            <item.icon className="w-5 h-5" />
            <span className="text-[9px] font-medium">{item.label}</span>
          </button>
        ))}
        <button
          className="flex flex-col items-center gap-0.5 p-1.5 rounded-lg text-muted-foreground hover:text-foreground"
          onClick={() => {
            setSelectedConversation(null);
            setInput("");
            setStreamingContent("");
            setLiveToolCalls([]);
            setLiveToolResults([]);
          }}
          data-testid="dock-new-chat"
        >
          <Plus className="w-5 h-5" />
          <span className="text-[9px] font-medium">{t("agent.newChat", "New")}</span>
        </button>
      </div>

      {activePanel && (
        <div className="absolute inset-0 top-[40px] bottom-[56px] z-40 bg-background/98 backdrop-blur-md overflow-y-auto" data-testid={`panel-${activePanel}`}>
          <div className="flex items-center justify-between px-4 py-3 border-b border-border sticky top-0 bg-background z-10">
            <h2 className="text-sm font-bold flex items-center gap-2">
              {activePanel === "engine" && <><Brain className="w-4 h-4 text-purple-400" />{t("nav.infinityEngine", "Infinity Engine")}</>}
              {activePanel === "projects" && <><FolderOpen className="w-4 h-4 text-blue-400" />{t("nav.projects", "Projects")}</>}
              {activePanel === "terminal" && <><Terminal className="w-4 h-4 text-emerald-400" />{t("nav.terminal", "Terminal")}</>}
              {activePanel === "settings" && <><Settings2 className="w-4 h-4 text-gray-400" />{t("nav.settings", "Settings")}</>}
            </h2>
            <Button size="icon" variant="ghost" onClick={() => setActivePanel(null)} className="w-7 h-7" data-testid="button-close-panel">
              <X className="w-4 h-4" />
            </Button>
          </div>
          <div className="p-4">
            {activePanel === "engine" && <EnginePanel />}
            {activePanel === "projects" && <ProjectsPanel />}
            {activePanel === "terminal" && <TerminalPanel />}
            {activePanel === "settings" && <SettingsPanel />}
          </div>
        </div>
      )}

      {entity.isCameraOn && (
        <div className="absolute top-[50px] end-3 w-32 h-24 rounded-lg overflow-hidden border border-border bg-black shadow-lg z-30" data-testid="camera-pip">
          <video ref={entityVideoCallback} autoPlay playsInline muted className="w-full h-full object-cover" data-testid="video-entity-camera" />
        </div>
      )}
    </div>
  );
}

function EnginePanel() {
  const { t } = useTranslation();
  const engines = [
    { name: "REASONING", nameAr: "التفكير", icon: Brain, color: "text-purple-400", desc: "تحليل سببي ومنطقي متعدد الخطوات" },
    { name: "PLANNING", nameAr: "التخطيط", icon: Layers, color: "text-blue-400", desc: "بناء المهام وترتيب التبعيات" },
    { name: "CODING", nameAr: "البرمجة", icon: FileCode, color: "text-emerald-400", desc: "توليد وتصحيح وإعادة هيكلة الأكواد" },
    { name: "VERIFICATION", nameAr: "التحقق", icon: Shield, color: "text-amber-400", desc: "تحقق مدفوع بالبراهين مع SHA-256" },
    { name: "KNOWLEDGE", nameAr: "المعرفة", icon: BookOpen, color: "text-cyan-400", desc: "استدعاء الذاكرة والبحث بالكلمات" },
    { name: "SIMULATION", nameAr: "المحاكاة", icon: Activity, color: "text-pink-400", desc: "تحليل تنبؤي للفشل وتقييم المخاطر" },
    { name: "SUPERVISOR", nameAr: "المشرف", icon: Shield, color: "text-red-400", desc: "بوابات الأمان وإنفاذ السياسات" },
    { name: "AUDIT", nameAr: "التدقيق", icon: BarChart3, color: "text-orange-400", desc: "سلسلة SHA-256 للسجلات" },
  ];

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 mb-2">
        <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
        <span className="text-xs text-emerald-500 font-mono">{t("home.modelActive", "Active")}</span>
        <Badge variant="outline" className="text-[9px] font-mono ms-auto">Infinity Model v3.0</Badge>
      </div>
      <div className="grid grid-cols-2 gap-2">
        {engines.map((eng) => (
          <div key={eng.name} className="p-3 rounded-lg border border-border bg-card/50 space-y-1" data-testid={`engine-${eng.name}`}>
            <div className="flex items-center gap-2">
              <eng.icon className={`w-4 h-4 ${eng.color}`} />
              <span className="text-xs font-bold">{eng.nameAr}</span>
              <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 ms-auto" />
            </div>
            <p className="text-[10px] text-muted-foreground">{eng.desc}</p>
          </div>
        ))}
      </div>
      <div className="p-3 rounded-lg border border-primary/20 bg-primary/5 mt-3">
        <div className="flex items-center justify-between text-xs">
          <span className="text-muted-foreground">{t("home.totalModels", "Models")}</span>
          <span className="text-primary font-bold">32</span>
        </div>
        <div className="flex items-center justify-between text-xs mt-1">
          <span className="text-muted-foreground">{t("home.dailyTokens", "Daily Tokens")}</span>
          <span className="text-primary font-bold">1.7M+</span>
        </div>
        <div className="flex items-center justify-between text-xs mt-1">
          <span className="text-muted-foreground">{t("home.apiCost", "API Cost")}</span>
          <span className="text-emerald-500 font-bold">$0</span>
        </div>
      </div>
    </div>
  );
}

function ProjectsPanel() {
  const { t } = useTranslation();
  const { data: projects, isLoading } = useQuery<{ name: string; template: string; fileCount: number; dirCount: number }[]>({
    queryKey: ["/api/projects"],
  });

  return (
    <div className="space-y-2">
      {isLoading ? (
        <div className="space-y-2">{[1,2,3].map(i => <Skeleton key={i} className="h-14 rounded-lg" />)}</div>
      ) : projects && projects.length > 0 ? (
        projects.map((p) => (
          <div key={p.name} className="flex items-center gap-3 p-3 rounded-lg border border-border" data-testid={`project-${p.name}`}>
            <FolderOpen className="w-5 h-5 text-primary shrink-0" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium truncate">{p.name}</p>
              <p className="text-[10px] text-muted-foreground">{p.template || "empty"} · {p.fileCount} {t("home.files", "files")}</p>
            </div>
          </div>
        ))
      ) : (
        <div className="text-center py-8">
          <FolderOpen className="w-8 h-8 text-muted-foreground/30 mx-auto mb-2" />
          <p className="text-sm text-muted-foreground">{t("projects.empty", "No projects yet")}</p>
        </div>
      )}
    </div>
  );
}

function TerminalPanel() {
  const { t } = useTranslation();
  return (
    <div className="space-y-2">
      <div className="rounded-lg border border-border bg-black p-4 font-mono text-sm min-h-[200px]" data-testid="panel-terminal-output">
        <div className="text-[hsl(43,76%,50%)]">$ infinity --version</div>
        <div className="text-[hsl(0,0%,50%)]">Infinity Platform v3.0</div>
        <div className="text-[hsl(0,0%,50%)]">ICE Engine: Active</div>
        <div className="text-[hsl(0,0%,50%)]">Providers: 5 | Models: 32 | Tools: 28</div>
        <div className="text-emerald-500 mt-2">Ready.</div>
        <div className="flex items-center gap-1 mt-1">
          <span className="text-[hsl(43,76%,50%)]">$</span>
          <span className="terminal-cursor text-[hsl(43,76%,50%)]">_</span>
        </div>
      </div>
      <p className="text-[10px] text-center text-muted-foreground">{t("terminal.subtitle", "Terminal with full ICE capabilities")}</p>
    </div>
  );
}

function SettingsPanel() {
  const { t } = useTranslation();
  return (
    <div className="space-y-4">
      <div className="p-3 rounded-lg border border-border space-y-2">
        <h3 className="text-xs font-bold">{t("settings.voiceSettings", "Voice")}</h3>
        <div className="flex items-center justify-between">
          <span className="text-xs text-muted-foreground">{t("settings.ttsVoice", "Voice Model")}</span>
          <Badge variant="outline" className="text-[10px]">لايا (Laya-PlayAI)</Badge>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-xs text-muted-foreground">{t("settings.ttsProvider", "Provider")}</span>
          <Badge variant="outline" className="text-[10px]">Groq</Badge>
        </div>
      </div>
      <div className="p-3 rounded-lg border border-border space-y-2">
        <h3 className="text-xs font-bold">{t("settings.system", "System")}</h3>
        <div className="flex items-center justify-between">
          <span className="text-xs text-muted-foreground">Platform</span>
          <span className="text-xs font-mono">Infinity v3.0</span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-xs text-muted-foreground">AI Engine</span>
          <span className="text-xs font-mono text-primary">ICE</span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-xs text-muted-foreground">Cost</span>
          <span className="text-xs font-mono text-emerald-500">$0</span>
        </div>
      </div>
    </div>
  );
}

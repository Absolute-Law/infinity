import { useState, useRef, useEffect, useCallback } from "react";
import { useTranslation } from "react-i18next";
import { useLocation } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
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
  Send,
  User,
  ImagePlus,
  Camera,
  CameraOff,
  Loader2,
  X,
  Sparkles,
  Mic,
  MicOff,
  Share2,
  Volume2,
  VolumeX,
  Terminal,
  FileCode,
  FolderOpen,
  Search,
  BarChart3,
  Monitor,
  Info,
  FileSearch,
  Play,
  PackagePlus,
  Globe,
  Database,
  Scissors,
  Move,
  Copy,
  Download,
  PenLine,
  Package,
  Trash2,
} from "lucide-react";
import { useTheme, COLOR_THEMES } from "@/components/theme-provider";
import { Input } from "@/components/ui/input";
import type { Conversation, Message } from "@shared/schema";
import { useNotifications } from "@/hooks/use-notifications";
import { useInfinityEntity } from "@/hooks/use-infinity-entity";
import { useICEBridgeListener } from "@/hooks/use-ice-bridge";
import { MarkdownContent, SavedToolBlocks, getToolLabel } from "@/components/agent/shared-components";
import type { ToolCallEvent, ToolResultEvent } from "@/components/agent/shared-components";
import type { AgentModel, WorkflowStep, TokenUsage, OrchestrationInfo } from "@/components/agent/AgentToolbar";
import { FeaturesDrawer } from "@/components/agent/FeaturesDrawer";
import { PanelToolbar, PanelContainer } from "@/components/agent/PlatformPanels";
import type { PanelType } from "@/components/agent/PlatformPanels";
import { TokenCounter } from "@/components/agent/TokenCounter";
import { ModelSelector } from "@/components/agent/ModelSelector";

interface ConversationWithMessages extends Conversation {
  messages: Message[];
}

type MessageWithTools = Omit<Message, "toolCalls" | "toolResults"> & {
  toolCalls?: ToolCallEvent[] | unknown;
  toolResults?: ToolResultEvent[] | unknown;
};

interface StreamEvent {
  type: "token" | "tool_call" | "tool_result" | "done" | "error" | "orchestration" | "workflow_step" | "status" | "token_usage";
  content?: string;
  tool?: string;
  args?: Record<string, string>;
  result?: { success: boolean; output?: string; error?: string };
  id?: string;
  error?: string;
  toolCalls?: number;
  event?: string;
  orchestration?: OrchestrationEventPayload;
  tokenUsage?: TokenUsage;
  workflowSteps?: WorkflowStep[];
  promptTokens?: number;
  completionTokens?: number;
  totalTokens?: number;
}

interface OrchestrationEventPayload {
  orchestrated?: boolean;
  strategy?: string;
  totalSubtasks?: number;
  subtasksCompleted?: number;
  agentsUsed?: Array<string | { id: string; name?: string; nameAr?: string }>;
  subtasks?: Array<{ agentName?: string; agentNameAr?: string; model?: string; desc?: string }>;
  agents?: string[];
  chief?: { name: string; nameAr: string; icon: string; toolCount: number } | null;
  agentName?: string;
  agentNameAr?: string;
  model?: string;
  subtaskDesc?: string;
  totalAgents?: number;
  modelsUsed?: string[];
}

const TOOL_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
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
  const [cameraLoading, setCameraLoading] = useState(false);
  const [shareDialogOpen, setShareDialogOpen] = useState(false);
  const [shareUserId, setShareUserId] = useState("");
  const [convDrawerOpen, setConvDrawerOpen] = useState(false);
  const [featuresDrawerOpen, setFeaturesDrawerOpen] = useState(false);
  const [activePanel, setActivePanel] = useState<PanelType | null>(() => {
    try { return localStorage.getItem("infinity_active_panel") as PanelType | null; } catch { return null; }
  });
  const [modelSelectorOpen, setModelSelectorOpen] = useState(false);
  const [sessionTotalTokens, setSessionTotalTokens] = useState(0);
  const [dailyTokenTotal, setDailyTokenTotal] = useState(0);
  const [dailyCost, setDailyCost] = useState(0);
  const [browserUrl, setBrowserUrl] = useState<string | undefined>();
  const colorThemeActions = useTheme();
  const [, navigate] = useLocation();
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pendingVoiceRef = useRef<string | null>(null);

  const sendMessageRef = useRef<((convId?: string) => void) | null>(null);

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

  const handleSetActivePanel = useCallback((panel: PanelType | null) => {
    setActivePanel(panel);
    try {
      if (panel) localStorage.setItem("infinity_active_panel", panel);
      else localStorage.removeItem("infinity_active_panel");
    } catch {}
  }, []);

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
    if (!entityStarted) {
      setEntityStarted(true);
    }
  }, [entityStarted]);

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

  const pendingInputRef = useRef<string>("");

  const createConversation = useMutation({
    mutationFn: async () => {
      pendingInputRef.current = input;
      const res = await apiRequest("POST", "/api/conversations", { 
        title: input.trim().slice(0, 40) || t("agent.newChat", "New Conversation")
      });
      return res.json();
    },
    onSuccess: (data: Conversation) => {
      queryClient.invalidateQueries({ queryKey: ["/api/conversations"] });
      setSelectedConversation(data.id);
      setConvDrawerOpen(false);
      const capturedText = pendingInputRef.current;
      setTimeout(() => sendMessage(data.id, capturedText), 150);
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

  const sendMessage = async (overrideConvId?: number | string, explicitText?: string) => {
    const convId = overrideConvId || selectedConversation;
    const messageText = explicitText?.trim() || input.trim() || pendingInputRef.current.trim();
    if (!messageText && !imagePreview) return;
    if (!convId) return;
    if (isStreaming) return;

    entity.stopSpeaking();
    pendingInputRef.current = "";
    const activeConvId = convId;

    const content = messageText || (imagePreview ? "[image]" : "");
    setInput("");
    setIsStreaming(true);
    setStreamingContent("");
    setLiveToolCalls([]);
    setLiveToolResults([]);
    setCurrentRound(0);
    setMaxRounds(15);
    setCompletedSteps(0);
    setOrchestration(null);
    setWorkflowSteps([]);
    setTokenUsage(null);
    setAgentStatus(t("agent.thinking", "Thinking..."));

    try {
      const body: Record<string, string> = { content, model: selectedModel };
      if (imagePreview) {
        body.imageData = imagePreview;
        setImagePreview(null);
      }

      const response = await fetch(`/api/conversations/${convId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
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
                  const orchEvent = event as StreamEvent & OrchestrationEventPayload;
                  if (orchEvent.event === "plan") {
                    setOrchestration({
                      strategy: orchEvent.strategy || "",
                      totalSubtasks: orchEvent.totalSubtasks || 0,
                      completedSubtasks: 0,
                      currentAgent: orchEvent.subtasks?.[0]?.agentName || "",
                      currentAgentAr: orchEvent.subtasks?.[0]?.agentNameAr || "",
                      currentModel: orchEvent.subtasks?.[0]?.model || "",
                      chief: orchEvent.chief || undefined,
                      subtasks: (orchEvent.subtasks || []).map((s, i) => ({
                        id: i,
                        description: s.desc || "",
                        agent: s.agentName || "",
                        agentName: s.agentName || "",
                        agentNameAr: s.agentNameAr || "",
                        model: s.model || "",
                      })),
                      agentsUsed: (orchEvent.agents || []).map(a => typeof a === "string" ? { id: a } : a),
                    });
                    setAgentStatus(t("agent.orchestrating", "آيس يخطط..."));
                  }
                  if (orchEvent.event === "subtask_start") {
                    setOrchestration(prev => prev ? {
                      ...prev,
                      currentAgent: orchEvent.agentName || "",
                      currentAgentAr: orchEvent.agentNameAr || "",
                      currentModel: orchEvent.model || "",
                    } : null);
                    setAgentStatus(`${orchEvent.agentNameAr || orchEvent.agentName} → ${orchEvent.subtaskDesc || ""}`);
                  }
                  if (orchEvent.event === "subtask_done") {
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
                  const toolEvent = event as StreamEvent & { round?: number; maxRounds?: number };
                  if (toolEvent.round) setCurrentRound(toolEvent.round);
                  if (toolEvent.maxRounds) setMaxRounds(toolEvent.maxRounds);

                  if (event.tool === "web_fetch" || event.tool === "http_request") {
                    const url = event.args?.url;
                    if (url && /^https?:\/\//i.test(url)) {
                      setBrowserUrl(url);
                      handleSetActivePanel("browser");
                    }
                  }
                }

                if (event.type === "tool_result") {
                  setAgentStatus(t("agent.processing", "Processing results..."));
                  setLiveToolResults(prev => [...prev, event as ToolResultEvent]);
                  setCompletedSteps(prev => prev + 1);

                  const output = event.result?.output || "";
                  const urlMatch = output.match(/https?:\/\/[^\s<>"']+/);
                  if (urlMatch && (event.tool === "web_fetch" || event.tool === "http_request")) {
                    setBrowserUrl(urlMatch[0]);
                  }
                }

                if (event.type === "token_usage") {
                  const tu = {
                    promptTokens: event.promptTokens || 0,
                    completionTokens: event.completionTokens || 0,
                    totalTokens: event.totalTokens || 0,
                  };
                  setTokenUsage(tu);
                  setSessionTotalTokens(prev => prev + tu.totalTokens);
                  if (event.dailyTotal) setDailyTokenTotal(event.dailyTotal);
                  if (event.dailyCost !== undefined) setDailyCost(event.dailyCost);
                }

                if (event.type === "workflow_step") {
                  const ws = event as StreamEvent & { step: string; stepAr: string; status: string; detail?: string; timestamp: number };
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
                  const orch = event.orchestration;
                  if (orch?.orchestrated) {
                    setOrchestration(prev => prev ? {
                      ...prev,
                      completedSubtasks: orch.subtasksCompleted ?? prev.completedSubtasks,
                      agentsUsed: (orch.agentsUsed || []).map(a => typeof a === "string" ? { id: a } : a as { id: string; name?: string; nameAr?: string; icon?: string }),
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
    } catch (err: unknown) {
      toast({ title: err instanceof Error ? err.message : t("common.error"), variant: "destructive" });
    } finally {
      setIsStreaming(false);
      setStreamingContent("");
      setLiveToolCalls([]);
      setLiveToolResults([]);
      setAgentStatus("");
      queryClient.invalidateQueries({ queryKey: ["/api/conversations", activeConvId] });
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
    <div className="relative flex h-full overflow-hidden" data-testid="agent-page-wrapper">
      <aside className={`w-64 border-e border-border bg-card/50 flex flex-col shrink-0 ${convDrawerOpen ? "flex absolute inset-y-0 start-0 z-30 lg:relative" : "hidden lg:flex"}`} data-testid="agent-conversations-panel">
        <div className="h-11 flex items-center justify-between px-3 border-b border-border shrink-0">
          <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">{t("agent.conversations", "Conversations")}</span>
          <Button size="icon" variant="ghost" className="w-7 h-7" onClick={() => createConversation.mutate()} disabled={createConversation.isPending} data-testid="button-new-conversation">
            {createConversation.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <span className="text-lg leading-none">+</span>}
          </Button>
        </div>
        <ScrollArea className="flex-1">
          <div className="p-2 space-y-0.5">
            {convLoading ? (
              <div className="p-4 text-center text-xs text-muted-foreground"><Loader2 className="w-4 h-4 animate-spin mx-auto" /></div>
            ) : conversations && conversations.length > 0 ? (
              conversations.map((conv) => (
                <div
                  key={conv.id}
                  className={`group flex items-center gap-2 px-3 py-2 rounded-md cursor-pointer transition-colors text-sm ${
                    selectedConversation === conv.id ? "bg-primary/10 text-primary" : "text-foreground/70 hover:bg-muted"
                  }`}
                  onClick={() => { setSelectedConversation(conv.id); setConvDrawerOpen(false); }}
                  data-testid={`conv-item-${conv.id}`}
                >
                  <span className="flex-1 truncate text-[13px]">{conv.title || t("agent.newChat", "New Conversation")}</span>
                  <button
                    className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-destructive/10 hover:text-destructive transition-all"
                    onClick={(e) => { e.stopPropagation(); deleteConversation.mutate(conv.id); }}
                    data-testid={`button-delete-conv-${conv.id}`}
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ))
            ) : (
              <div className="p-4 text-center text-xs text-muted-foreground">{t("agent.noConversations", "No conversations yet")}</div>
            )}
          </div>
        </ScrollArea>
      </aside>

      <div className="flex-1 flex flex-col min-w-0" data-testid="agent-chat-panel">
        <div className="h-11 flex items-center gap-2 px-4 border-b border-border shrink-0">
          <Button size="sm" variant="ghost" className="lg:hidden" onClick={() => setConvDrawerOpen(!convDrawerOpen)} data-testid="button-toggle-conv-drawer">
            <FolderOpen className="w-4 h-4" />
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="h-8 text-xs gap-1.5 px-2.5"
            onClick={() => setModelSelectorOpen(true)}
            data-testid="button-open-model-selector"
          >
            <Sparkles className="w-3 h-3" />
            <span className="max-w-[100px] truncate">{currentModel?.name || t("agent.autoModel", "Auto")}</span>
          </Button>
          {isStreaming && agentStatus && (
            <span className="text-xs text-muted-foreground truncate flex-1">{agentStatus}</span>
          )}
          <div className="ms-auto flex items-center gap-1">
            <div className="hidden lg:flex">
              <TokenCounter sessionTokens={sessionTotalTokens} currentModel={selectedModel || "auto"} dailyTotal={dailyTokenTotal} dailyCost={dailyCost} />
            </div>
            <PanelToolbar activePanel={activePanel} onSetActivePanel={handleSetActivePanel} />
            <Button size="icon" variant="ghost" className="w-7 h-7" onClick={() => setFeaturesDrawerOpen(true)} data-testid="button-features">
              <Sparkles className="w-3.5 h-3.5" />
            </Button>
            {selectedConversation && (
              <Button size="icon" variant="ghost" className="w-7 h-7 hidden sm:flex" onClick={() => setShareDialogOpen(true)} data-testid="button-share">
                <Share2 className="w-3.5 h-3.5" />
              </Button>
            )}
          </div>
        </div>

        {entity.isCameraOn && (
          <div className="flex justify-center py-2 bg-card/30 border-b border-border">
            <div className="w-40 h-28 rounded-lg overflow-hidden border border-border bg-black">
              <video ref={entityVideoCallback} autoPlay playsInline muted className="w-full h-full object-cover" data-testid="video-entity-camera" />
            </div>
          </div>
        )}

        <ScrollArea className="flex-1">
          <div className="max-w-3xl mx-auto p-4 space-y-4">
            {!selectedConversation && !allMessages.length && (
              <div className="flex gap-3 mb-4" data-testid="entity-greeting-unified">
                <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center shrink-0 border border-primary/20">
                  <Sparkles className="w-4 h-4 text-primary" />
                </div>
                <div className="flex-1 rounded-lg bg-card border border-border px-4 py-3">
                  <p className="text-sm font-semibold text-primary mb-1">{t("agent.title", "ICE")}</p>
                  <p className="text-sm text-foreground leading-relaxed">
                    {t("agent.entityGreeting", "مرحباً! أنا آيس — مهندسة البرمجيات المتقدمة. اكتب فكرتك وسأناقشكَ فيها وأحسّنها، ثم أبني لك التطبيق كاملاً.")}
                  </p>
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
                  <div className="w-7 h-7 rounded-md bg-primary/10 flex items-center justify-center shrink-0 mt-1 border border-primary/20">
                    <Sparkles className="w-3.5 h-3.5 text-primary" />
                  </div>
                )}
                <div className={`max-w-[80%] rounded-lg px-4 py-3 ${msg.role === "user" ? "bg-primary text-primary-foreground" : "bg-card border border-border"}`}>
                  {msg.role === "assistant" && (
                    <>
                      <SavedToolBlocks toolCalls={Array.isArray((msg as MessageWithTools).toolCalls) ? (msg as MessageWithTools).toolCalls as ToolCallEvent[] : []} toolResults={Array.isArray((msg as MessageWithTools).toolResults) ? (msg as MessageWithTools).toolResults as ToolResultEvent[] : []} />
                      <MarkdownContent content={msg.content} />
                    </>
                  )}
                  {msg.role === "user" && <p className="text-sm whitespace-pre-wrap">{msg.content}</p>}
                </div>
                {msg.role === "user" && (
                  <div className="w-7 h-7 rounded-md bg-secondary flex items-center justify-center shrink-0 mt-1 border border-border">
                    <User className="w-3.5 h-3.5 text-secondary-foreground" />
                  </div>
                )}
              </div>
            ))}

            {isStreaming && (
              <div className="flex gap-3 justify-start" data-testid="message-streaming">
                <div className="w-7 h-7 rounded-md bg-primary/10 flex items-center justify-center shrink-0 mt-1 border border-primary/20">
                  <Sparkles className="w-3.5 h-3.5 text-primary animate-pulse" />
                </div>
                <div className="max-w-[80%] rounded-lg px-4 py-3 bg-card border border-border space-y-2">
                  {currentRound > 0 && (
                    <div className="h-1 bg-muted rounded-full overflow-hidden">
                      <div className="h-full bg-primary rounded-full transition-all duration-500" style={{ width: `${Math.min(100, (currentRound / Math.max(1, maxRounds)) * 100)}%` }} />
                    </div>
                  )}
                  {streamingContent ? (
                    <MarkdownContent content={streamingContent} />
                  ) : (
                    <div className="flex items-center gap-2 text-sm text-muted-foreground py-1">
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

        <div className="border-t border-border p-3 bg-background">
          <div className="max-w-3xl mx-auto space-y-2">
            {imagePreview && (
              <div className="relative inline-block">
                <img src={imagePreview} alt="Upload preview" className="h-16 rounded-md border border-border" />
                <Button size="icon" variant="destructive" className="absolute -top-2 -right-2 h-5 w-5 rounded-full" onClick={() => setImagePreview(null)}>
                  <X className="w-3 h-3" />
                </Button>
              </div>
            )}
            <div className="flex items-end gap-2">
              <input ref={fileInputRef} type="file" accept="image/*,.pdf,.txt,.csv,.json,.md" className="hidden" onChange={handleImageUpload} />
              <Button size="icon" variant="ghost" className="shrink-0" onClick={() => fileInputRef.current?.click()} disabled={isStreaming} data-testid="button-upload-file">
                <ImagePlus className="w-4 h-4" />
              </Button>
              <Textarea
                ref={textareaRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    if (!selectedConversation) createConversation.mutate();
                    else sendMessage();
                  }
                }}
                placeholder={t("agent.placeholder", "Message ICE...")}
                className="resize-none min-h-[44px] text-sm rounded-lg"
                rows={1}
                disabled={isStreaming}
                data-testid="input-message"
              />
              <Button
                size="icon"
                className="h-9 w-9 rounded-lg shrink-0"
                onClick={() => { if (!selectedConversation) createConversation.mutate(); else sendMessage(); }}
                disabled={isStreaming || (!input.trim() && !imagePreview)}
                data-testid="button-send"
              >
                {isStreaming ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              </Button>
            </div>
            <div className="flex items-center gap-1">
              <button onClick={() => { if (!entityStarted) startEntitySystems(); entity.toggleTts(); }} className={`p-1.5 rounded-md transition-all ${entity.isTtsEnabled ? "text-primary bg-primary/10" : "text-muted-foreground hover:text-foreground"}`} data-testid="input-toggle-tts">
                {entity.isTtsEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
              </button>
              <button onClick={async () => { if (!entityStarted) await startEntitySystems(); entity.toggleMic(); }} className={`p-1.5 rounded-md transition-all ${entity.isMicOn ? "text-primary bg-primary/10" : "text-muted-foreground hover:text-foreground"}`} data-testid="input-toggle-mic">
                {entity.isMicOn ? <Mic className="w-3.5 h-3.5" /> : <MicOff className="w-3.5 h-3.5" />}
              </button>
              <button disabled={cameraLoading} onClick={async () => { if (entity.isCameraOn) { await captureFromCamera(); } else { if (!entityStarted) await startEntitySystems(); setCameraLoading(true); try { await entity.startCamera(); } finally { setCameraLoading(false); } } }} className={`p-1.5 rounded-md transition-all ${cameraLoading ? "text-muted-foreground opacity-50" : entity.isCameraOn ? "text-primary bg-primary/10" : "text-muted-foreground hover:text-foreground"}`} data-testid="input-toggle-camera">
                {cameraLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Camera className="w-3.5 h-3.5" />}
              </button>
              {entity.isCameraOn && (
                <button onClick={() => entity.stopCamera()} className="p-1.5 rounded-md transition-all text-destructive hover:bg-destructive/10" data-testid="input-stop-camera">
                  <CameraOff className="w-3.5 h-3.5" />
                </button>
              )}
              {entity.isTtsEnabled && (
                <Select value={entity.selectedVoiceId || "noura"} onValueChange={(v) => entity.setSelectedVoiceId(v)}>
                  <SelectTrigger className="w-[90px] text-[10px] h-6 ms-1" data-testid="input-select-voice"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {entity.availableVoices.map((v) => (<SelectItem key={v.id} value={v.id}><span className="text-[10px]">{v.name}</span></SelectItem>))}
                  </SelectContent>
                </Select>
              )}
            </div>
          </div>
        </div>

      </div>

      {activePanel && (
        <div className="absolute inset-0 z-20 flex flex-col bg-background lg:static lg:inset-auto lg:z-auto lg:w-[480px] lg:border-s lg:border-border lg:bg-card/30 lg:shrink-0" data-testid="agent-tool-panel">
          <PanelContainer
            activePanel={activePanel}
            onSetActivePanel={handleSetActivePanel}
            workflowSteps={workflowSteps}
            browserUrl={browserUrl}
          />
        </div>
      )}

      <aside className={`w-72 border-s border-border bg-card/30 flex flex-col shrink-0 ${activePanel ? "hidden" : "hidden xl:flex"}`} data-testid="agent-details-panel">
        <div className="h-11 flex items-center px-3 border-b border-border shrink-0">
          <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">{t("agent.details", "Details")}</span>
        </div>
        <ScrollArea className="flex-1">
          <div className="p-3 space-y-4">
            {currentModel && (
              <div className="rounded-md border border-border p-3 bg-background" data-testid="detail-model">
                <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider block mb-2">{t("agent.currentModel", "Model")}</span>
                <p className="text-sm font-medium text-foreground">{currentModel.name}</p>
                <p className="text-[11px] text-muted-foreground">{currentModel.provider}</p>
              </div>
            )}

            {tokenUsage && (
              <div className="rounded-md border border-border p-3 bg-background" data-testid="detail-tokens">
                <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider block mb-2">{t("agent.tokenUsage", "Tokens")}</span>
                <div className="space-y-1 text-xs">
                  <div className="flex justify-between"><span className="text-muted-foreground">Prompt</span><span>{tokenUsage.promptTokens}</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">Completion</span><span>{tokenUsage.completionTokens}</span></div>
                  <div className="flex justify-between font-medium"><span className="text-muted-foreground">Total</span><span>{tokenUsage.totalTokens}</span></div>
                </div>
              </div>
            )}

            {orchestration && (
              <div className="rounded-md border border-border p-3 bg-background" data-testid="detail-orchestration">
                <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider block mb-2">{t("agent.orchestration", "Orchestration")}</span>
                <p className="text-xs text-foreground">{orchestration.strategy}</p>
                <p className="text-[11px] text-muted-foreground mt-1">{orchestration.completedSubtasks}/{orchestration.totalSubtasks} {t("agent.subtasks", "subtasks")}</p>
                {orchestration.currentAgentAr && <p className="text-[11px] text-primary mt-1">{orchestration.currentAgentAr}</p>}
              </div>
            )}

            {workflowSteps.length > 0 && (
              <div className="rounded-md border border-border p-3 bg-background" data-testid="detail-workflow">
                <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider block mb-2">{t("agent.workflowSteps", "Steps")}</span>
                <div className="space-y-1.5">
                  {workflowSteps.map((ws, i) => (
                    <div key={i} className="flex items-center gap-2 text-xs">
                      <div className={`w-1.5 h-1.5 rounded-full shrink-0 ${ws.status === "done" ? "bg-emerald-500" : ws.status === "running" ? "bg-primary animate-pulse" : "bg-muted"}`} />
                      <span className="text-foreground/80 truncate">{ws.stepAr || ws.step}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {liveToolCalls.length > 0 && (
              <div className="rounded-md border border-border p-3 bg-background" data-testid="detail-tools">
                <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider block mb-2">{t("agent.toolCalls", "Tool Calls")}</span>
                <div className="space-y-1.5">
                  {liveToolCalls.map((tc, i) => {
                    const ToolIcon = TOOL_ICONS[tc.tool || ""] || Terminal;
                    const result = liveToolResults.find(tr => tr.id === tc.id);
                    return (
                      <div key={i} className="flex items-center gap-2 text-xs">
                        <ToolIcon className="w-3.5 h-3.5 shrink-0 text-muted-foreground" />
                        <span className="truncate">{getToolLabel(tc.tool || "", t)}</span>
                        {result && <div className={`w-1.5 h-1.5 rounded-full shrink-0 ms-auto ${result.result?.success ? "bg-emerald-500" : "bg-destructive"}`} />}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </ScrollArea>
      </aside>

      <ModelSelector
        open={modelSelectorOpen}
        onOpenChange={setModelSelectorOpen}
        models={models || []}
        selectedModel={selectedModel}
        onSelectModel={setSelectedModel}
      />

      <FeaturesDrawer open={featuresDrawerOpen} onOpenChange={setFeaturesDrawerOpen} navigate={navigate} models={models} selectedModel={selectedModel} setSelectedModel={setSelectedModel} entity={entity} />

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
              <Input value={shareUserId} onChange={(e) => setShareUserId(e.target.value)} placeholder={t("agent.enterUserId", "Enter user ID or email...")} data-testid="input-share-user-id" />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setShareDialogOpen(false)}>{t("common.cancel", "Cancel")}</Button>
              <Button
                onClick={() => { if (selectedConversation && shareUserId.trim()) shareConversation.mutate({ conversationId: selectedConversation, sharedWithId: shareUserId.trim() }); }}
                disabled={!shareUserId.trim() || shareConversation.isPending}
                data-testid="button-confirm-share"
              >
                {shareConversation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Share2 className="w-4 h-4 mr-1" />}
                {t("agent.share", "Share")}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <canvas ref={canvasRef} className="hidden" />
    </div>
  );
}

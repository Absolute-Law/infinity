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
  DialogTrigger,
} from "@/components/ui/dialog";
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
  Video,
  VideoOff,
  Volume2,
  VolumeX,
  AudioLines,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import type { Conversation, Message } from "@shared/schema";
import { useNotifications } from "@/hooks/use-notifications";
import { useIceEntity } from "@/hooks/use-ice-entity";
import { MiniAnimatedLogo } from "@/components/ice-entity-overlay";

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
  type: "token" | "tool_call" | "tool_result" | "done" | "error";
  content?: string;
  tool?: string;
  args?: Record<string, any>;
  result?: any;
  id?: string;
  error?: string;
  toolCalls?: number;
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
                      {("Preview")}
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

function EntityControlBar({
  isCameraOn,
  isMicOn,
  isSpeaking,
  isListening,
  isTtsEnabled,
  currentTranscript,
  onToggleCamera,
  onToggleMic,
  onStopSpeaking,
  onToggleTts,
  videoRef,
  cameraStream,
  availableVoices,
  selectedVoiceId,
  onSelectVoice,
  isStreaming,
  agentStatus,
  currentRound,
  maxRounds,
}: {
  isCameraOn: boolean;
  isMicOn: boolean;
  isSpeaking: boolean;
  isListening: boolean;
  isTtsEnabled: boolean;
  currentTranscript: string;
  onToggleCamera: () => void;
  onToggleMic: () => void;
  onStopSpeaking: () => void;
  onToggleTts: () => void;
  videoRef: React.RefObject<HTMLVideoElement>;
  cameraStream: MediaStream | null;
  availableVoices: { name: string; lang: string; id: string }[];
  selectedVoiceId: string;
  onSelectVoice?: (id: string) => void;
  isStreaming: boolean;
  agentStatus: string;
  currentRound: number;
  maxRounds: number;
}) {
  const { t } = useTranslation();
  const [showCamera, setShowCamera] = useState(false);

  const entityVideoCallback = useCallback((node: HTMLVideoElement | null) => {
    if (videoRef && 'current' in videoRef) {
      (videoRef as React.MutableRefObject<HTMLVideoElement | null>).current = node;
    }
    if (node && cameraStream) {
      node.srcObject = cameraStream;
    }
  }, [cameraStream, videoRef]);

  return (
    <div className="border-b border-border bg-card/30 px-4 py-2" data-testid="entity-control-bar">
      <div className="flex items-center gap-3 flex-wrap">
        <div className="flex items-center gap-1.5">
          <MiniAnimatedLogo size={24} />
          <span className="text-xs font-semibold text-foreground">ICE</span>
        </div>

        <div className="h-4 w-px bg-border" />

        <div className="flex items-center gap-1">
          <Button
            size="icon"
            variant={isCameraOn ? "default" : "ghost"}
            onClick={() => {
              onToggleCamera();
              if (!isCameraOn) setShowCamera(true);
              else setShowCamera(false);
            }}
            title={isCameraOn ? t("entity.cameraOff", "Turn off camera") : t("entity.cameraOn", "Turn on camera")}
            data-testid="button-entity-camera"
          >
            {isCameraOn ? <Video className="w-3.5 h-3.5" /> : <VideoOff className="w-3.5 h-3.5" />}
          </Button>

          <Button
            size="icon"
            variant={isMicOn ? "default" : "ghost"}
            onClick={onToggleMic}
            title={isMicOn ? t("entity.micOff", "Mute microphone") : t("entity.micOn", "Unmute microphone")}
            data-testid="button-entity-mic"
          >
            {isMicOn ? <Mic className="w-3.5 h-3.5" /> : <MicOff className="w-3.5 h-3.5" />}
          </Button>

          <Button
            size="icon"
            variant={isTtsEnabled ? "default" : "ghost"}
            onClick={onToggleTts}
            title={isTtsEnabled ? t("entity.ttsOff", "Disable voice") : t("entity.ttsOn", "Enable voice")}
            data-testid="button-entity-tts"
          >
            {isTtsEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
          </Button>

          {isSpeaking && (
            <Button
              size="icon"
              variant="destructive"
              onClick={onStopSpeaking}
              title={t("entity.stopSpeaking", "Stop speaking")}
              data-testid="button-entity-stop-speaking"
            >
              <X className="w-3.5 h-3.5" />
            </Button>
          )}
        </div>

        <div className="h-4 w-px bg-border" />

        <div className="flex items-center gap-2 text-[11px] text-muted-foreground flex-1 min-w-0">
          {isSpeaking && (
            <div className="flex items-center gap-1.5">
              <AudioLines className="w-3.5 h-3.5 text-primary animate-pulse" />
              <span className="text-primary text-[11px]">{t("entity.speaking", "Speaking...")}</span>
            </div>
          )}
          {isListening && !isSpeaking && (
            <div className="flex items-center gap-1.5">
              <Mic className="w-3.5 h-3.5 text-emerald-400 animate-pulse" />
              <span className="text-emerald-400 text-[11px]">{t("entity.listening", "Listening...")}</span>
            </div>
          )}
          {currentTranscript && (
            <span className="truncate text-[11px] italic text-muted-foreground/80 max-w-[200px]">
              "{currentTranscript}"
            </span>
          )}
          {isStreaming && agentStatus && (
            <div className="flex items-center gap-1.5 ml-auto">
              <Loader2 className="w-3 h-3 animate-spin text-primary" />
              <span className="text-[11px]">{agentStatus}</span>
              {currentRound > 0 && (
                <Badge variant="outline" className="text-[9px] font-mono">
                  {currentRound}/{maxRounds}
                </Badge>
              )}
            </div>
          )}
        </div>

        {availableVoices.length > 0 && (
          <Select value={selectedVoiceId} onValueChange={(v) => onSelectVoice?.(v)}>
            <SelectTrigger className="w-[130px] text-[10px] h-7" data-testid="select-entity-voice">
              <SelectValue placeholder={t("entity.selectVoice", "Voice")} />
            </SelectTrigger>
            <SelectContent>
              {availableVoices.map((v) => (
                <SelectItem key={v.id} value={v.id} className="text-[11px]">
                  {v.name} ({v.lang})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}

        {isCameraOn && (
          <Button
            size="sm"
            variant="outline"
            onClick={() => setShowCamera(!showCamera)}
            className="text-[10px] gap-1"
            data-testid="button-toggle-camera-preview"
          >
            <Eye className="w-3 h-3" />
            {showCamera ? t("entity.hideCamera", "Hide") : t("entity.showCamera", "Show")}
          </Button>
        )}
      </div>

      {isCameraOn && showCamera && (
        <div className="mt-2 flex justify-center">
          <div className="w-48 h-36 rounded-lg overflow-hidden border border-border bg-black">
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
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [showWebcam, setShowWebcam] = useState(false);
  const [entityStarted, setEntityStarted] = useState(false);
  const [shareDialogOpen, setShareDialogOpen] = useState(false);
  const [shareUserId, setShareUserId] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const webcamVideoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const webcamStreamRef = useRef<MediaStream | null>(null);
  const pendingVoiceRef = useRef<string | null>(null);
  const greetedRef = useRef(false);
  const startedRef = useRef(false);

  const sendMessageRef = useRef<(() => void) | null>(null);

  const handleVoiceInput = useCallback((transcript: string) => {
    if (isStreaming) return;
    setInput(transcript);
    setTimeout(() => {
      sendMessageRef.current?.();
    }, 100);
  }, [isStreaming]);

  const entity = useIceEntity({
    onVoiceInput: handleVoiceInput,
  });

  const ttsEnabled = entity.isTtsEnabled;
  const entityRef = useRef(entity);
  entityRef.current = entity;
  const ttsEnabledRef = useRef(ttsEnabled);
  ttsEnabledRef.current = ttsEnabled;

  const startEntitySystems = useCallback(async () => {
    if (startedRef.current) return;
    startedRef.current = true;
    setEntityStarted(true);
    await entityRef.current.startCamera();
    entityRef.current.startMic();

    if (!greetedRef.current && ttsEnabledRef.current) {
      greetedRef.current = true;
      setTimeout(() => {
        const lang = document.documentElement.dir === "rtl" ? "ar" : "en";
        if (lang === "ar") {
          entityRef.current.speak("أهلاً بك في لا نهاية، من هنا نبدأ كل شيء.", "ar-SA");
        } else {
          entityRef.current.speak("Welcome to Infinity. From here, we start everything.", "en-US");
        }
      }, 1000);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      startEntitySystems();
    }, 1500);
    return () => clearTimeout(timer);
  }, [startEntitySystems]);

  useEffect(() => {
    return () => {
      if (webcamStreamRef.current) {
        webcamStreamRef.current.getTracks().forEach(t => t.stop());
        webcamStreamRef.current = null;
      }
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

  const startWebcam = useCallback(async () => {
    try {
      if (entity.isCameraOn) {
        entity.stopCamera();
        await new Promise(r => setTimeout(r, 300));
      }
      const mediaStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
      webcamStreamRef.current = mediaStream;
      setShowWebcam(true);
    } catch {
      toast({ title: t("agent.webcamError", "Could not access camera"), variant: "destructive" });
    }
  }, [toast, t, entity.isCameraOn, entity.stopCamera]);

  const webcamVideoCallback = useCallback((node: HTMLVideoElement | null) => {
    (webcamVideoRef as React.MutableRefObject<HTMLVideoElement | null>).current = node;
    if (node && webcamStreamRef.current) {
      node.srcObject = webcamStreamRef.current;
    }
  }, [showWebcam]);

  const captureWebcam = useCallback(() => {
    if (webcamVideoRef.current && canvasRef.current) {
      const video = webcamVideoRef.current;
      if (video.videoWidth === 0 || video.videoHeight === 0) {
        toast({ title: t("agent.cameraNotReady", "Camera not ready yet, please wait a moment"), variant: "destructive" });
        return;
      }
      const ctx = canvasRef.current.getContext("2d");
      if (ctx) {
        canvasRef.current.width = video.videoWidth;
        canvasRef.current.height = video.videoHeight;
        ctx.drawImage(video, 0, 0);
        const dataUrl = canvasRef.current.toDataURL("image/jpeg", 0.8);
        setImagePreview(dataUrl);
        stopWebcam();
      }
    }
  }, [toast, t]);

  const stopWebcam = useCallback(() => {
    webcamStreamRef.current?.getTracks().forEach(t => t.stop());
    webcamStreamRef.current = null;
    setShowWebcam(false);
  }, []);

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

      if (reader) {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          const text = decoder.decode(value, { stream: true });
          const lines = text.split("\n");
          for (const line of lines) {
            if (line.startsWith("data: ")) {
              try {
                const event: StreamEvent = JSON.parse(line.slice(6));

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
                  notify(t("agent.taskComplete", "ICE completed your task"), {
                    body: accumulated.slice(0, 120) + (accumulated.length > 120 ? "..." : ""),
                    tag: "ice-done",
                  });
                  if (ttsEnabled && accumulated) {
                    entity.speak(accumulated);
                  }
                  break;
                }

                if (event.type === "error") {
                  toast({ title: event.error || "Error", variant: "destructive" });
                  setAgentStatus("");
                }
              } catch {}
            }
          }
        }
      }
    } catch (err: any) {
      toast({ title: err.message || "Error", variant: "destructive" });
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

  return (
    <div className="flex flex-col h-full" data-testid="agent-page-wrapper">
      <EntityControlBar
        isCameraOn={entity.isCameraOn}
        isMicOn={entity.isMicOn}
        isSpeaking={entity.isSpeaking}
        isListening={entity.isListening}
        isTtsEnabled={entity.isTtsEnabled}
        currentTranscript={entity.currentTranscript}
        onToggleCamera={entity.toggleCamera}
        onToggleMic={entity.toggleMic}
        onStopSpeaking={entity.stopSpeaking}
        onToggleTts={entity.toggleTts}
        videoRef={entity.videoRef as React.RefObject<HTMLVideoElement>}
        cameraStream={entity.cameraStream}
        availableVoices={entity.availableVoices}
        selectedVoiceId={entity.selectedVoiceId}
        onSelectVoice={entity.setSelectedVoiceId}
        isStreaming={isStreaming}
        agentStatus={agentStatus}
        currentRound={currentRound}
        maxRounds={maxRounds}
      />

      <div className="flex flex-1 min-h-0" data-testid="agent-page">
        <div className="w-72 border-r border-border flex flex-col bg-card/50">
          <div className="p-3 border-b border-border flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded bg-primary/10 flex items-center justify-center">
                <MessageSquare className="w-3.5 h-3.5 text-primary" />
              </div>
              <h3 className="text-sm font-semibold truncate" data-testid="text-conversations-title">
                {t("agent.conversations", "Conversations")}
              </h3>
            </div>
            <Button
              size="icon"
              variant="ghost"
              onClick={() => createConversation.mutate()}
              disabled={createConversation.isPending}
              data-testid="button-new-conversation"
            >
              <Plus className="w-4 h-4" />
            </Button>
          </div>
          <ScrollArea className="flex-1">
            <div className="p-2 space-y-0.5">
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
                    onClick={() => setSelectedConversation(conv.id)}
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
          <div className="p-3 border-t border-border space-y-3">
            <div className="flex items-center gap-2">
              <Cpu className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
              <Select value={selectedModel} onValueChange={setSelectedModel}>
                <SelectTrigger className="text-xs" data-testid="select-model">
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
                      { name: "NVIDIA", color: "text-green-500", borderColor: "border-green-500/30", dotColor: "bg-green-500", models: nvidiaModels },
                      { name: "Google", color: "text-blue-400", borderColor: "border-blue-400/30", dotColor: "bg-blue-400", models: googleModels },
                      { name: "Meta", color: "text-indigo-400", borderColor: "border-indigo-400/30", dotColor: "bg-indigo-400", models: metaModels },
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
            </div>
            <div className="flex items-center gap-1.5 flex-wrap">
              {selectedModel === "auto" ? (
                <Badge variant="outline" className="text-[10px] font-mono" data-testid="badge-model-provider">
                  <Zap className="w-2.5 h-2.5 text-primary mr-1" />
                  {t("agent.autoSelect", "Auto Select")}
                </Badge>
              ) : currentModel ? (
                <>
                  <Badge variant="outline" className={`text-[10px] font-mono ${currentModel.provider === "NVIDIA" ? "border-green-500/30 text-green-500" : currentModel.provider === "Google" ? "border-blue-400/30 text-blue-400" : currentModel.provider === "Meta" ? "border-indigo-400/30 text-indigo-400" : ""}`} data-testid="badge-model-provider">{currentModel.provider}</Badge>
                  {currentModel.vision && <Badge variant="secondary" className="text-[10px]" data-testid="badge-model-vision">{t("agent.vision", "Vision")}</Badge>}
                  {currentModel.tools && <Badge variant="secondary" className="text-[10px]" data-testid="badge-model-tools">{t("agent.tools", "Tools")}</Badge>}
                </>
              ) : null}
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
        </div>

        <div className="flex-1 flex flex-col min-w-0">
          {!selectedConversation ? (
            <div className="flex-1 flex items-center justify-center bg-background">
              <div className="text-center space-y-8 max-w-lg px-6">
                <div className="space-y-4">
                  <div className="flex items-center justify-center gap-3 text-lg font-semibold tracking-wide" data-testid="text-ice-acronym">
                    <span className="text-primary">{t("agent.iceI", "Infinite")}</span>
                    <span className="text-muted-foreground/40">·</span>
                    <span className="text-primary">{t("agent.iceC", "Control")}</span>
                    <span className="text-muted-foreground/40">·</span>
                    <span className="text-primary">{t("agent.iceE", "Everywhere")}</span>
                  </div>
                  <p className="text-muted-foreground text-xs leading-relaxed max-w-sm mx-auto">
                    {t("agent.iceTagline", "Does everything, anytime, anywhere — 28 tools, 20 AI models, zero limits")}
                  </p>
                </div>
                <div className="flex flex-wrap justify-center gap-2">
                  {[
                    { icon: Terminal, label: t("agent.capShell", "Shell"), color: "text-emerald-400" },
                    { icon: FileCode, label: t("agent.capCode", "Code"), color: "text-blue-400" },
                    { icon: FolderOpen, label: t("agent.capFiles", "Files"), color: "text-amber-400" },
                    { icon: Search, label: t("agent.capSearch", "Search"), color: "text-purple-400" },
                    { icon: BarChart3, label: t("agent.capAnalysis", "Analysis"), color: "text-pink-400" },
                    { icon: Eye, label: t("agent.capVision", "Vision"), color: "text-cyan-400" },
                  ].map(({ icon: I, label, color }) => (
                    <Badge key={label} variant="outline" className="text-xs gap-1.5 py-1.5 px-3" data-testid={`badge-cap-${label.toLowerCase()}`}>
                      <I className={`w-3.5 h-3.5 ${color}`} /> {label}
                    </Badge>
                  ))}
                </div>
                <div className="flex flex-col items-center gap-1.5" data-testid="text-partnerships">
                  <div className="flex items-center justify-center gap-2 text-[11px] text-muted-foreground" data-testid="text-nvidia-partnership">
                    <span className="inline-block w-1.5 h-1.5 rounded-full bg-green-500" />
                    {t("agent.nvidiaPartnership", "Powered by NVIDIA Nemotron — free AI models for reasoning, vision & agents")}
                  </div>
                  <div className="flex items-center justify-center gap-2 text-[11px] text-muted-foreground" data-testid="text-google-partnership">
                    <span className="inline-block w-1.5 h-1.5 rounded-full bg-blue-400" />
                    {t("agent.googlePartnership", "Powered by Google Gemma — multilingual AI, TTS & translation (140+ languages)")}
                  </div>
                  <div className="flex items-center justify-center gap-2 text-[11px] text-muted-foreground" data-testid="text-meta-partnership">
                    <span className="inline-block w-1.5 h-1.5 rounded-full bg-indigo-400" />
                    {t("agent.metaPartnership", "Powered by Meta Llama — open-source AI for coding, agents & multilingual tasks")}
                  </div>
                  <div className="flex items-center justify-center gap-2 text-[11px] text-muted-foreground/70" data-testid="text-services-partnership">
                    <span className="inline-block w-1.5 h-1.5 rounded-full bg-muted-foreground/50" />
                    {t("agent.servicesPartnership", "Wikipedia + DuckDuckGo + Open-Meteo — free knowledge, search & weather")}
                  </div>
                </div>
                <div className="flex flex-col items-center gap-3">
                  <Button
                    size="lg"
                    onClick={async () => {
                      await startEntitySystems();
                      createConversation.mutate();
                    }}
                    disabled={createConversation.isPending}
                    className="gap-2 px-8"
                    data-testid="button-start-conversation"
                  >
                    <Sparkles className="w-4 h-4" />
                    {t("agent.newChat", "New Conversation")}
                  </Button>
                  {!entityStarted && (
                    <p className="text-[11px] text-muted-foreground/60">
                      {t("entity.willActivate", "Camera, mic & voice will activate automatically")}
                    </p>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <>
              <ScrollArea className="flex-1">
                <div className="max-w-3xl mx-auto p-6 space-y-6">
                  {allMessages.length === 0 && !isStreaming && (
                    <div className="py-10 space-y-8">
                      <div className="text-center">
                        <div className="w-12 h-12 mx-auto rounded-xl bg-primary/10 flex items-center justify-center mb-4">
                          <Sparkles className="w-6 h-6 text-primary" />
                        </div>
                        <p className="text-muted-foreground text-sm mb-1">
                          {t("agent.startPrompt", "Send a message to start the conversation")}
                        </p>
                        <p className="text-muted-foreground/60 text-xs">
                          {t("agent.tryExamples", "Or try one of these examples")}
                        </p>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-2xl mx-auto">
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
                      <Dialog open={showWebcam} onOpenChange={(open) => { if (!open) stopWebcam(); }}>
                        <DialogTrigger asChild>
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={startWebcam}
                            disabled={isStreaming}
                            title={t("agent.camera", "Camera")}
                            data-testid="button-camera"
                          >
                            <Camera className="w-4 h-4" />
                          </Button>
                        </DialogTrigger>
                        <DialogContent>
                          <DialogHeader>
                            <DialogTitle>{t("agent.camera", "Camera")}</DialogTitle>
                          </DialogHeader>
                          <div className="space-y-3">
                            <video
                              ref={webcamVideoCallback}
                              autoPlay
                              playsInline
                              muted
                              className="w-full rounded-lg bg-black"
                            />
                            <canvas ref={canvasRef} className="hidden" />
                            <div className="flex justify-center gap-2">
                              <Button onClick={captureWebcam} data-testid="button-capture">
                                <Camera className="w-4 h-4 mr-2" />
                                {t("agent.capture", "Capture")}
                              </Button>
                              <Button variant="outline" onClick={stopWebcam}>
                                {t("agent.cancel", "Cancel")}
                              </Button>
                            </div>
                          </div>
                        </DialogContent>
                      </Dialog>
                    </div>
                    <Textarea
                      ref={textareaRef}
                      value={input}
                      onChange={(e) => setInput(e.target.value)}
                      onKeyDown={handleKeyDown}
                      placeholder={t("agent.placeholder", "Message ICE Agent...")}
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
                    {t("agent.toolsNote", "ICE — 24 tools: shell, files, web, SQL, code execution, projects, and more. All languages. Zero limits.")}
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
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

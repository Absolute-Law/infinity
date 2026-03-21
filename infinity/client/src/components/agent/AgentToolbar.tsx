import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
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
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import {
  Plus,
  Trash2,
  Loader2,
  MessageSquare,
  Cpu,
  Eye,
  CheckCircle2,
  Crown,
  Brain,
  Sparkles,
  Mic,
  MicOff,
  Bell,
  BellOff,
  Share2,
  PanelLeftOpen,
  PanelRightOpen,
  Activity,
  Volume2,
  VolumeX,
  ChevronDown,
  Code2,
  Layers,
  Palette,
  Smartphone,
  Database,
  Search,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { Conversation } from "@shared/schema";
import type { UseMutationResult } from "@tanstack/react-query";

interface AgentModel {
  id: string;
  name: string;
  provider: string;
  vision: boolean;
  tools: boolean;
  description?: string;
  available?: boolean;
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

const AGENT_ICON_MAP: Record<string, LucideIcon> = {
  crown: Crown,
  code: Code2,
  building: Layers,
  layers: Layers,
  palette: Palette,
  smartphone: Smartphone,
  brain: Brain,
  sparkles: Sparkles,
  database: Database,
  search: Search,
};

const PROVIDER_COLORS: Record<string, { color: string; borderColor: string; dotColor: string }> = {
  "Groq": { color: "text-orange-400", borderColor: "border-orange-400/30", dotColor: "bg-orange-400" },
  "Moonshot/Groq": { color: "text-orange-400", borderColor: "border-orange-400/30", dotColor: "bg-orange-400" },
  "Meta/Groq": { color: "text-orange-400", borderColor: "border-orange-400/30", dotColor: "bg-orange-400" },
  "OpenAI/Groq": { color: "text-orange-400", borderColor: "border-orange-400/30", dotColor: "bg-orange-400" },
  "Alibaba/Groq": { color: "text-orange-400", borderColor: "border-orange-400/30", dotColor: "bg-orange-400" },
  "Mistral/Groq": { color: "text-orange-400", borderColor: "border-orange-400/30", dotColor: "bg-orange-400" },
  "OpenRouter": { color: "text-purple-400", borderColor: "border-purple-400/30", dotColor: "bg-purple-400" },
  "HuggingFace": { color: "text-yellow-400", borderColor: "border-yellow-400/30", dotColor: "bg-yellow-400" },
  "Cerebras": { color: "text-cyan-400", borderColor: "border-cyan-400/30", dotColor: "bg-cyan-400" },
  "STC/SDAIA": { color: "text-emerald-400", borderColor: "border-emerald-400/30", dotColor: "bg-emerald-400" },
  "Local": { color: "text-gray-400", borderColor: "border-gray-400/30", dotColor: "bg-gray-400" },
};

function getProviderStyle(provider: string) {
  return PROVIDER_COLORS[provider] || { color: "text-muted-foreground", borderColor: "border-border", dotColor: "bg-muted-foreground" };
}

interface AgentToolbarProps {
  convDrawerOpen: boolean;
  setConvDrawerOpen: (open: boolean) => void;
  conversations: Conversation[] | undefined;
  selectedConversation: number | null;
  setSelectedConversation: (id: number | null) => void;
  convLoading: boolean;
  createConversation: UseMutationResult<any, any, void, any>;
  deleteConversation: UseMutationResult<any, any, number, any>;
  startEntitySystems: () => void;
  setShareDialogOpen: (open: boolean) => void;
  setFeaturesDrawerOpen: (open: boolean) => void;
  selectedModel: string;
  setSelectedModel: (model: string) => void;
  models: AgentModel[] | undefined;
  currentModel: AgentModel | undefined;
  isStreaming: boolean;
  orchestration: OrchestrationInfo | null;
  workflowSteps: WorkflowStep[];
  tokenUsage: TokenUsage | null;
  agentStatus: string;
  currentRound: number;
  maxRounds: number;
  isSupported: boolean;
  isGranted: boolean;
  requestPermission: () => void;
}

function groupModelsByProvider(models: AgentModel[]) {
  const providerOrder = ["Groq", "OpenRouter", "HuggingFace", "Cerebras", "Other"];
  const groups: Record<string, AgentModel[]> = {};

  for (const m of models) {
    let groupKey = "Other";
    if (m.provider.includes("Groq")) groupKey = "Groq";
    else if (m.provider === "OpenRouter") groupKey = "OpenRouter";
    else if (m.provider === "HuggingFace") groupKey = "HuggingFace";
    else if (m.provider === "Cerebras") groupKey = "Cerebras";
    else if (m.provider === "STC/SDAIA") groupKey = "Other";
    else if (m.provider === "Local") groupKey = "Other";

    if (!groups[groupKey]) groups[groupKey] = [];
    groups[groupKey].push(m);
  }

  return providerOrder
    .filter(k => groups[k] && groups[k].length > 0)
    .map(k => ({ key: k, models: groups[k] }));
}

const PROVIDER_LABELS: Record<string, { en: string; ar: string }> = {
  Groq: { en: "Groq", ar: "Groq" },
  OpenRouter: { en: "OpenRouter", ar: "OpenRouter" },
  HuggingFace: { en: "HuggingFace", ar: "HuggingFace" },
  Cerebras: { en: "Cerebras", ar: "Cerebras" },
  Other: { en: "Other", ar: "أخرى" },
};

export function AgentToolbar({
  convDrawerOpen,
  setConvDrawerOpen,
  conversations,
  selectedConversation,
  setSelectedConversation,
  convLoading,
  createConversation,
  deleteConversation,
  startEntitySystems,
  setShareDialogOpen,
  setFeaturesDrawerOpen,
  selectedModel,
  setSelectedModel,
  models,
  currentModel,
  isStreaming,
  orchestration,
  workflowSteps,
  tokenUsage,
  agentStatus,
  currentRound,
  maxRounds,
  isSupported,
  isGranted,
  requestPermission,
}: AgentToolbarProps) {
  const { t } = useTranslation();

  const stepIcons: Record<string, any> = {
    analyze: Brain,
    orchestrate: Crown,
    model_select: Cpu,
    generate: Sparkles,
    tool_exec: Activity,
    complete: CheckCircle2,
  };

  const totalModels = models?.filter(m => m.id !== "local").length || 0;
  const providerGroups = models ? groupModelsByProvider(models.filter(m => m.id !== "local")) : [];

  return (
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

        {totalModels > 0 && (
          <Badge variant="secondary" className="text-[9px] font-mono gap-1 px-1.5 py-0.5 no-default-hover-elevate no-default-active-elevate" data-testid="badge-total-models">
            <Cpu className="w-2.5 h-2.5 text-primary" />
            {totalModels}+ {t("agent.freeModels", "Free Models")}
          </Badge>
        )}

        <div className="flex items-center gap-2 ml-auto">
          <Select value={selectedModel} onValueChange={setSelectedModel}>
            <SelectTrigger className="w-[160px] text-[11px]" data-testid="select-model">
              <Cpu className="w-3 h-3 shrink-0" />
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="max-h-[400px]">
              <SelectItem value="auto" data-testid="select-model-auto">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-3 h-3 text-primary" />
                  <span>{t("agent.autoSelect", "Auto Select")}</span>
                </div>
              </SelectItem>
              <div className="mx-2 my-1 border-t border-border" />
              {providerGroups.map((group) => {
                const style = getProviderStyle(group.key === "Other" ? "Local" : group.key);
                const label = PROVIDER_LABELS[group.key] || { en: group.key, ar: group.key };
                return (
                  <div key={group.key}>
                    <div className={`px-2 py-1.5 text-[10px] font-semibold ${style.color} uppercase tracking-wider flex items-center gap-1.5`}>
                      <span className={`inline-block w-1.5 h-1.5 rounded-full ${style.dotColor}`} />
                      {label.en}
                      <Badge variant="outline" className={`text-[8px] px-1 py-0 ${style.borderColor} ${style.color} no-default-hover-elevate no-default-active-elevate ml-auto`}>
                        {group.models.length}
                      </Badge>
                    </div>
                    <ScrollArea className="max-h-[200px]">
                      {group.models.map((m) => (
                        <SelectItem key={m.id} value={m.id}>
                          <div className="flex flex-col gap-0.5">
                            <div className="flex items-center gap-2">
                              <span className="font-medium">{m.name}</span>
                              {m.vision && <Eye className="w-3 h-3 text-blue-400" />}
                              <Badge variant="outline" className={`text-[9px] px-1 py-0 ${style.borderColor} ${style.color} no-default-hover-elevate no-default-active-elevate`}>{m.provider}</Badge>
                            </div>
                            {m.description && <span className="text-[10px] text-muted-foreground">{m.description}</span>}
                          </div>
                        </SelectItem>
                      ))}
                    </ScrollArea>
                    <div className="mx-2 my-1 border-t border-border" />
                  </div>
                );
              })}
              {models?.filter(m => m.id === "local").map((m) => (
                <SelectItem key={m.id} value={m.id}>
                  <div className="flex flex-col gap-0.5">
                    <div className="flex items-center gap-2">
                      <span className="font-medium">{m.name}</span>
                      <Badge variant="outline" className="text-[9px] px-1 py-0 no-default-hover-elevate no-default-active-elevate">{m.provider}</Badge>
                    </div>
                    {m.description && <span className="text-[10px] text-muted-foreground">{m.description}</span>}
                  </div>
                </SelectItem>
              ))}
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
            <span className="font-semibold text-primary">{orchestration.chief?.nameAr || "آيس"}</span>
            {orchestration.chief?.toolCount && (
              <Badge variant="outline" className="text-[8px] font-mono">{orchestration.chief.toolCount} {t("agent.tools", "Tools")}</Badge>
            )}
          </div>
          <div className="text-[10px] text-muted-foreground">{orchestration.strategy}</div>
          <div className="flex items-center gap-1.5 flex-wrap">
            {orchestration.subtasks.map((st, idx) => {
              const isDone = idx < orchestration.completedSubtasks;
              const isCurrent = idx === orchestration.completedSubtasks && isStreaming;
              const AgentIcon = st.icon ? AGENT_ICON_MAP[st.icon] : null;
              return (
                <Badge
                  key={st.id}
                  variant={isDone ? "default" : isCurrent ? "secondary" : "outline"}
                  className={`text-[9px] gap-1 ${isCurrent ? "animate-pulse" : ""}`}
                >
                  {isDone ? <CheckCircle2 className="w-2.5 h-2.5" /> : isCurrent ? <Loader2 className="w-2.5 h-2.5 animate-spin" /> : AgentIcon ? <AgentIcon className="w-2.5 h-2.5" /> : null}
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
          <Badge variant="outline" className={`text-[10px] font-mono ${getProviderStyle(currentModel.provider).borderColor} ${getProviderStyle(currentModel.provider).color}`} data-testid="badge-model-provider">{currentModel.provider}</Badge>
          {currentModel.vision && <Badge variant="secondary" className="text-[10px]" data-testid="badge-model-vision">{t("agent.vision", "Vision")}</Badge>}
          {currentModel.tools && <Badge variant="secondary" className="text-[10px]" data-testid="badge-model-tools">{t("agent.tools", "Tools")}</Badge>}
        </div>
      )}
    </div>
  );
}

export type { AgentModel, WorkflowStep, TokenUsage, OrchestrationInfo, AgentToolbarProps };

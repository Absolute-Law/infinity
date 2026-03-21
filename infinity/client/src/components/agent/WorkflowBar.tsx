import { useTranslation } from "react-i18next";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Loader2,
  Cpu,
  Sparkles,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  ChevronDown,
} from "lucide-react";
import type { AgentModel } from "./AgentToolbar";

interface EntityControls {
  isTtsEnabled: boolean;
  toggleTts: () => void;
  isMicOn: boolean;
  toggleMic: () => void;
}

interface WorkflowBarProps {
  open: boolean;
  onClose: () => void;
  selectedModel: string;
  setSelectedModel: (model: string) => void;
  models: AgentModel[] | undefined;
  currentModel: AgentModel | undefined;
  isStreaming: boolean;
  agentStatus: string;
  currentRound: number;
  maxRounds: number;
  entity: EntityControls;
}

export function WorkflowBar({
  open,
  onClose,
  selectedModel,
  setSelectedModel,
  models,
  currentModel,
  isStreaming,
  agentStatus,
  currentRound,
  maxRounds,
  entity,
}: WorkflowBarProps) {
  const { t } = useTranslation();

  if (!open) return null;

  return (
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
            onClick={onClose}
            className="p-1 rounded text-muted-foreground hover:text-foreground"
            data-testid="button-close-workflow-bar"
          >
            <ChevronDown className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}

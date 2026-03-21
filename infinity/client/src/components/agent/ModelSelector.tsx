import { useState, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Search,
  Zap,
  Brain,
  Eye,
  Code2,
  Globe,
  Cpu,
  CheckCircle2,
  Sparkles,
} from "lucide-react";
import type { AgentModel } from "./AgentToolbar";

interface ModelSelectorProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  models: AgentModel[];
  selectedModel: string;
  onSelectModel: (id: string) => void;
}

const PROVIDER_COLORS: Record<string, string> = {
  "Groq": "bg-orange-500/10 text-orange-500 border-orange-500/20",
  "Moonshot/Groq": "bg-orange-500/10 text-orange-500 border-orange-500/20",
  "OpenRouter": "bg-blue-500/10 text-blue-500 border-blue-500/20",
  "HuggingFace": "bg-yellow-500/10 text-yellow-500 border-yellow-500/20",
  "Cerebras": "bg-purple-500/10 text-purple-500 border-purple-500/20",
  "Chutes": "bg-green-500/10 text-green-500 border-green-500/20",
  "SambaNova": "bg-red-500/10 text-red-500 border-red-500/20",
  "Local": "bg-zinc-500/10 text-zinc-500 border-zinc-500/20",
};

const MODEL_CONTEXT: Record<string, number> = {
  "google/gemini-2.0-flash-exp:free": 1048576,
  "google/gemini-2.5-pro-exp-03-25:free": 1048576,
  "qwen/qwen3-coder-480b:free": 262144,
  "moonshotai/kimi-k2-instruct-0905": 262144,
};

const MODEL_SPEED: Record<string, "fast" | "medium" | "slow"> = {
  "llama-3.1-8b-instant": "fast",
  "allam-2-7b": "fast",
  "mistralai/mistral-small-3.1-24b-instruct": "fast",
  "google/gemini-2.0-flash-exp:free": "fast",
  "stepfun/step-3.5-flash:free": "fast",
  "mistralai/codestral-mamba:free": "fast",
  "qwen/qwen3-coder-480b:free": "slow",
  "deepseek/deepseek-r1:free": "medium",
  "deepseek/deepseek-r1-zero:free": "medium",
  "qwen/qwen3-235b-a22b-thinking-2507:free": "slow",
};

function getRoleIcon(model: AgentModel) {
  if (model.vision) return Eye;
  if (model.id.includes("coder") || model.id.includes("code") || model.id.includes("starcoder")) return Code2;
  if (model.id.includes("r1") || model.id.includes("thinking") || model.id.includes("reasoning")) return Brain;
  if (model.id.includes("flash") || model.id.includes("instant") || model.id.includes("8b") || model.id.includes("7b")) return Zap;
  return Globe;
}

function getSpeed(model: AgentModel): "fast" | "medium" | "slow" {
  return MODEL_SPEED[model.id] || "medium";
}

function getContextWindow(model: AgentModel): string {
  const ctx = MODEL_CONTEXT[model.id] || 131072;
  if (ctx >= 1000000) return `${(ctx / 1000000).toFixed(0)}M`;
  return `${(ctx / 1000).toFixed(0)}K`;
}

export function ModelSelector({ open, onOpenChange, models, selectedModel, onSelectModel }: ModelSelectorProps) {
  const { t } = useTranslation();
  const [search, setSearch] = useState("");
  const [providerFilter, setProviderFilter] = useState<string | null>(null);

  const providers = useMemo(() => {
    const set = new Set(models.map((m) => m.provider));
    return Array.from(set);
  }, [models]);

  const filtered = useMemo(() => {
    let list = models;
    if (providerFilter) {
      list = list.filter((m) => m.provider === providerFilter);
    }
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter((m) => m.name.toLowerCase().includes(q) || m.id.toLowerCase().includes(q) || m.provider.toLowerCase().includes(q));
    }
    return list;
  }, [models, search, providerFilter]);

  const groupedByProvider = useMemo(() => {
    const groups: Record<string, AgentModel[]> = {};
    for (const m of filtered) {
      if (!groups[m.provider]) groups[m.provider] = [];
      groups[m.provider].push(m);
    }
    return groups;
  }, [filtered]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl max-h-[80vh] flex flex-col p-0">
        <DialogHeader className="px-4 pt-4 pb-2 shrink-0">
          <DialogTitle className="flex items-center gap-2 text-base">
            <Cpu className="w-4 h-4" />
            {t("models.title", "Available Models")}
            <Badge variant="secondary" className="text-[10px]">{models.length}</Badge>
          </DialogTitle>
        </DialogHeader>

        <div className="px-4 pb-2 space-y-2 shrink-0">
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t("models.search", "Search models...")}
              className="pl-8 h-8 text-xs"
              data-testid="input-model-search"
            />
          </div>
          <div className="flex gap-1 flex-wrap">
            <Button
              size="sm"
              variant={providerFilter === null ? "default" : "outline"}
              className="h-6 text-[10px] px-2"
              onClick={() => setProviderFilter(null)}
              data-testid="button-filter-all"
            >
              {t("models.all", "All")}
            </Button>
            {providers.map((p) => (
              <Button
                key={p}
                size="sm"
                variant={providerFilter === p ? "default" : "outline"}
                className="h-6 text-[10px] px-2"
                onClick={() => setProviderFilter(providerFilter === p ? null : p)}
                data-testid={`button-filter-${p}`}
              >
                {p}
              </Button>
            ))}
          </div>
        </div>

        <ScrollArea className="flex-1 min-h-0">
          <div className="px-4 pb-4 space-y-4">
            <button
              className={`w-full flex items-center gap-3 p-3 rounded-lg border transition-all ${
                selectedModel === "auto" ? "border-primary bg-primary/5" : "border-border hover:border-primary/50"
              }`}
              onClick={() => { onSelectModel("auto"); onOpenChange(false); }}
              data-testid="model-item-auto"
            >
              <div className="w-8 h-8 rounded-md bg-primary/10 flex items-center justify-center">
                <Sparkles className="w-4 h-4 text-primary" />
              </div>
              <div className="flex-1 text-start">
                <p className="text-sm font-medium">{t("agent.autoModel", "Auto Select")}</p>
                <p className="text-[11px] text-muted-foreground">{t("models.autoDesc", "ICE chooses the best model for your task")}</p>
              </div>
              {selectedModel === "auto" && <CheckCircle2 className="w-4 h-4 text-primary shrink-0" />}
            </button>

            {Object.entries(groupedByProvider).map(([provider, providerModels]) => (
              <div key={provider}>
                <div className="flex items-center gap-2 mb-2">
                  <Badge variant="outline" className={`text-[10px] ${PROVIDER_COLORS[provider] || ""}`}>
                    {provider}
                  </Badge>
                  <span className="text-[10px] text-muted-foreground">{providerModels.length} {t("models.models", "models")}</span>
                </div>
                <div className="space-y-1">
                  {providerModels.map((model) => {
                    const RoleIcon = getRoleIcon(model);
                    const speed = getSpeed(model);
                    const ctx = getContextWindow(model);
                    const isSelected = selectedModel === model.id;

                    return (
                      <button
                        key={model.id}
                        className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg border transition-all ${
                          model.available === false ? "opacity-50" : ""
                        } ${
                          isSelected ? "border-primary bg-primary/5" : "border-transparent hover:bg-muted/50"
                        }`}
                        onClick={() => { if (model.available !== false) { onSelectModel(model.id); onOpenChange(false); } }}
                        data-testid={`model-item-${model.id}`}
                      >
                        <RoleIcon className="w-4 h-4 text-muted-foreground shrink-0" />
                        <div className="flex-1 min-w-0 text-start">
                          <p className="text-xs font-medium truncate">{model.name}</p>
                          {model.description && (
                            <p className="text-[10px] text-muted-foreground truncate">{model.description}</p>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <Badge variant="outline" className="text-[9px] h-4 px-1">{ctx}</Badge>
                          <Badge
                            variant="outline"
                            className={`text-[9px] h-4 px-1 ${
                              speed === "fast" ? "text-emerald-500 border-emerald-500/30" :
                              speed === "slow" ? "text-amber-500 border-amber-500/30" :
                              "text-blue-500 border-blue-500/30"
                            }`}
                          >
                            {speed === "fast" ? "⚡" : speed === "slow" ? "🐢" : "⚙️"}
                          </Badge>
                          {model.vision && <Badge variant="outline" className="text-[9px] h-4 px-1 text-purple-500 border-purple-500/30">👁</Badge>}
                          {model.tools && <Badge variant="outline" className="text-[9px] h-4 px-1 text-cyan-500 border-cyan-500/30">🔧</Badge>}
                          <Badge variant="outline" className={`text-[9px] h-4 px-1 ${
                            model.available !== false
                              ? "text-emerald-500 border-emerald-500/30"
                              : "text-zinc-400 border-zinc-400/30"
                          }`}>
                            <span className={`w-1.5 h-1.5 rounded-full inline-block mr-0.5 ${
                              model.available !== false ? "bg-emerald-500" : "bg-zinc-400"
                            }`} />
                            {model.available !== false
                              ? t("models.available", "Available")
                              : t("models.unavailable", "Unavailable")}
                          </Badge>
                          {isSelected && <CheckCircle2 className="w-3.5 h-3.5 text-primary" />}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
}

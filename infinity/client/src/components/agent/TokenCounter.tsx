import { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { Coins, TrendingUp } from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

interface TokenCounterProps {
  sessionTokens: number;
  currentModel: string;
  dailyTotal?: number;
  dailyCost?: number;
}

const MODEL_COST_PER_1M: Record<string, { input: number; output: number }> = {
  "moonshotai/kimi-k2-instruct": { input: 0.0, output: 0.0 },
  "llama-3.1-8b-instant": { input: 0.05, output: 0.08 },
  "meta-llama/llama-4-scout-17b-16e-instruct": { input: 0.11, output: 0.34 },
  "meta-llama/llama-4-maverick-17b-128e-instruct": { input: 0.50, output: 0.77 },
  "qwen/qwen3-32b": { input: 0.12, output: 0.18 },
  "mistralai/mistral-small-3.1-24b-instruct": { input: 0.10, output: 0.30 },
  "openai/gpt-oss-120b": { input: 0.0, output: 0.0 },
  "openai/gpt-oss-20b": { input: 0.0, output: 0.0 },
  "allam-2-7b": { input: 0.0, output: 0.0 },
  "qwen/qwen3-coder-480b:free": { input: 0.0, output: 0.0 },
  "deepseek/deepseek-r1:free": { input: 0.0, output: 0.0 },
  "deepseek/deepseek-r1-zero:free": { input: 0.0, output: 0.0 },
  "deepseek/deepseek-r1-0528:free": { input: 0.0, output: 0.0 },
  "google/gemini-2.0-flash-exp:free": { input: 0.0, output: 0.0 },
  "google/gemini-2.5-pro-exp-03-25:free": { input: 0.0, output: 0.0 },
};

function getModelCostPer1M(modelId: string): { input: number; output: number } {
  if (MODEL_COST_PER_1M[modelId]) return MODEL_COST_PER_1M[modelId];
  if (modelId.includes(":free") || modelId === "auto") return { input: 0.0, output: 0.0 };
  return { input: 0.05, output: 0.10 };
}

export function TokenCounter({ sessionTokens, currentModel, dailyTotal, dailyCost }: TokenCounterProps) {
  const { t } = useTranslation();
  const [serverDailyTokens, setServerDailyTokens] = useState(0);
  const [serverDailyCost, setServerDailyCost] = useState(0);
  const [animatedTokens, setAnimatedTokens] = useState(0);

  useEffect(() => {
    fetch("/api/tokens/daily", { credentials: "include" })
      .then((r) => r.ok ? r.json() : null)
      .then((data) => {
        if (data?.dailyTotal) setServerDailyTokens(data.dailyTotal);
        if (data?.dailyCost !== undefined) setServerDailyCost(data.dailyCost);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (dailyTotal !== undefined && dailyTotal > 0) setServerDailyTokens(dailyTotal);
    if (dailyCost !== undefined) setServerDailyCost(dailyCost);
  }, [dailyTotal, dailyCost]);

  useEffect(() => {
    if (sessionTokens === animatedTokens) return;
    const diff = sessionTokens - animatedTokens;
    const step = Math.max(1, Math.floor(diff / 20));
    const timer = setInterval(() => {
      setAnimatedTokens((prev) => {
        if (prev + step >= sessionTokens) {
          clearInterval(timer);
          return sessionTokens;
        }
        return prev + step;
      });
    }, 30);
    return () => clearInterval(timer);
  }, [sessionTokens]);

  const formatNumber = (n: number) => {
    if (n >= 1000000) return `${(n / 1000000).toFixed(1)}M`;
    if (n >= 1000) return `${(n / 1000).toFixed(1)}K`;
    return String(n);
  };

  const modelCost = getModelCostPer1M(currentModel);
  const sessionEstCost = (sessionTokens / 1000000) * ((modelCost.input + modelCost.output) / 2);
  const displayCost = serverDailyCost > 0 ? serverDailyCost : sessionEstCost;
  const isFree = displayCost === 0;

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <div className="flex items-center gap-1.5 px-2 py-1 rounded-md bg-muted/50 border border-border cursor-default" data-testid="token-counter">
          <Coins className="w-3 h-3 text-amber-500" />
          <span className="text-[10px] font-mono font-medium tabular-nums" data-testid="token-counter-session">
            {formatNumber(animatedTokens)}
          </span>
          <span className="text-[10px] text-muted-foreground">/</span>
          <TrendingUp className="w-3 h-3 text-muted-foreground" />
          <span className="text-[10px] font-mono text-muted-foreground tabular-nums" data-testid="token-counter-daily">
            {formatNumber(serverDailyTokens)}
          </span>
        </div>
      </TooltipTrigger>
      <TooltipContent side="bottom" className="max-w-[220px]">
        <div className="space-y-1.5 text-xs">
          <div className="flex justify-between gap-4">
            <span>{t("tokens.session", "Session")}</span>
            <span className="font-mono font-medium">{sessionTokens.toLocaleString()}</span>
          </div>
          <div className="flex justify-between gap-4">
            <span>{t("tokens.daily", "Today")}</span>
            <span className="font-mono">{serverDailyTokens.toLocaleString()}</span>
          </div>
          <div className="flex justify-between gap-4">
            <span>{t("tokens.cost", "Est. Cost")}</span>
            <span className={`font-mono ${isFree ? "text-emerald-500" : "text-amber-500"}`}>
              ${displayCost.toFixed(4)}
            </span>
          </div>
          {currentModel && (
            <div className="flex justify-between gap-4 pt-1 border-t border-border">
              <span>{t("tokens.model", "Model")}</span>
              <span className="font-mono truncate max-w-[120px]">{currentModel}</span>
            </div>
          )}
          <div className="flex justify-between gap-4">
            <span>{t("tokens.rate", "Rate/1M")}</span>
            <span className="font-mono text-[10px]">
              ${modelCost.input.toFixed(2)} in / ${modelCost.output.toFixed(2)} out
            </span>
          </div>
          {isFree && (
            <p className="text-[10px] text-emerald-500 pt-1">{t("tokens.freeModel", "Free model — no cost")}</p>
          )}
        </div>
      </TooltipContent>
    </Tooltip>
  );
}

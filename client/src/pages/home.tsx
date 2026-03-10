import { useState, useRef, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useLocation } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";

import {
  Send,
  Terminal,
  ChevronRight,
  Cpu,
  MessageSquare,
  FolderOpen,
  Bot,
  Activity,
  Sparkles,
  Globe,
  Zap,
  Server,
  CheckCircle2,
  Code2,
  Database,
  Play,
  ArrowRight,
  Loader2,
} from "lucide-react";

interface Project {
  name: string;
  template: string;
  fileCount: number;
  dirCount: number;
}

interface TerminalLine {
  type: "system" | "info" | "success" | "dim" | "gold" | "accent" | "cmd";
  text: string;
  prefix?: string;
}

export default function HomePage() {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const [, navigate] = useLocation();
  const isRTL = i18n.language === "ar-SA" || document.documentElement.dir === "rtl";
  const [prompt, setPrompt] = useState("");
  const terminalRef = useRef<HTMLDivElement>(null);
  const [visibleLines, setVisibleLines] = useState(0);
  const [inputFocused, setInputFocused] = useState(false);

  const { data: projects, isLoading: projectsLoading } = useQuery<Project[]>({
    queryKey: ["/api/projects"],
  });

  const recentProjects = projects?.slice(0, 4) || [];
  const firstName = user?.firstName || user?.email?.split("@")[0] || "User";

  const terminalLines: TerminalLine[] = [
    { type: "cmd", text: "infinity --init", prefix: "$" },
    { type: "gold", text: "Infinity Platform v3.0" },
    { type: "info", text: t("home.terminalAgents", "Loading Infinity Model... OK") },
    { type: "info", text: "Pipeline: 7 stages | Modes: 4 | Domains: 6" },
    { type: "info", text: "Providers: Groq (7) + Cerebras (4) + Chutes (4) + SambaNova (3) + OpenRouter (14)" },
    { type: "info", text: "Total: 32 free models | 1.7M+ tokens/day | $0 cost" },
    { type: "info", text: "Self-critique engine: Active | Ensemble: Ready" },
    { type: "accent", text: "──────────────────────────────────────────" },
    { type: "success", text: t("home.terminalWelcome", { name: firstName }) },
    { type: "dim", text: t("home.terminalAwaiting", "Ready. Awaiting command...") },
  ];

  useEffect(() => {
    if (visibleLines < terminalLines.length) {
      const timer = setTimeout(() => setVisibleLines(prev => prev + 1), 100);
      return () => clearTimeout(timer);
    }
  }, [visibleLines, terminalLines.length]);

  useEffect(() => {
    if (terminalRef.current) {
      terminalRef.current.scrollTop = terminalRef.current.scrollHeight;
    }
  }, [visibleLines]);

  const createAndChat = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/conversations", {
        title: prompt.trim().slice(0, 40) || t("agent.newChat", "New Conversation"),
      });
      return res.json();
    },
    onSuccess: (data: any) => {
      queryClient.invalidateQueries({ queryKey: ["/api/conversations"] });
      const params = new URLSearchParams({ conv: data.id, prompt: prompt.trim() });
      navigate(`/agent?${params.toString()}`);
    },
  });

  const handleStart = () => {
    if (!prompt.trim() || createAndChat.isPending) return;
    createAndChat.mutate();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleStart();
    }
  };

  const getLineColor = (type: string) => {
    switch (type) {
      case "gold": return "hsl(43,76%,50%)";
      case "cmd": return "hsl(0,0%,65%)";
      case "system": return "hsl(43,76%,50%)";
      case "success": return "hsl(140,60%,50%)";
      case "accent": return "hsl(0,0%,15%)";
      case "info": return "hsl(0,0%,40%)";
      case "dim": return "hsl(0,0%,28%)";
      default: return "hsl(0,0%,40%)";
    }
  };

  return (
    <div className="h-full overflow-y-auto overflow-x-hidden relative" dir={isRTL ? "rtl" : "ltr"}>
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div
          className="absolute rounded-full blur-[120px] opacity-[0.04] animate-pulse"
          style={{
            width: "500px",
            height: "500px",
            top: "-100px",
            left: "-100px",
            background: "radial-gradient(circle, hsl(43,76%,50%) 0%, transparent 70%)",
            animationDuration: "8s",
          }}
        />
        <div
          className="absolute rounded-full blur-[120px] opacity-[0.03] animate-pulse"
          style={{
            width: "400px",
            height: "400px",
            bottom: "0",
            right: "-50px",
            background: "radial-gradient(circle, hsl(43,76%,50%) 0%, transparent 70%)",
            animationDuration: "12s",
            animationDelay: "2s",
          }}
        />
        <div
          className="absolute rounded-full blur-[100px] opacity-[0.025] animate-pulse"
          style={{
            width: "350px",
            height: "350px",
            top: "40%",
            left: "50%",
            transform: "translateX(-50%)",
            background: "radial-gradient(circle, hsl(140,60%,50%) 0%, transparent 70%)",
            animationDuration: "10s",
            animationDelay: "4s",
          }}
        />
      </div>

      <div className="max-w-6xl mx-auto px-3 sm:px-6 pt-4 sm:pt-8 pb-8 sm:pb-12 flex flex-col gap-4 sm:gap-6 relative z-10">

        <div className="flex items-center gap-4 pt-4 pb-2">
          <div>
            <h1
              className="text-lg sm:text-2xl font-bold text-foreground tracking-tight"
              data-testid="text-greeting"
            >
              {t("home.greeting", { name: firstName })}
            </h1>
            <div className="flex items-center gap-3 mt-1.5">
              <div className="flex items-center gap-1.5">
                <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                <span className="text-xs text-[hsl(0,0%,45%)]" data-testid="text-entity-status">
                  {t("home.entityReady")}
                </span>
              </div>
              <span className="text-[hsl(0,0%,18%)]">|</span>
              <div className="flex items-center gap-1.5">
                <Server className="w-3.5 h-3.5 text-[hsl(0,0%,35%)]" />
                <span className="text-xs text-[hsl(0,0%,40%)]">5 {t("home.providers", "providers")}</span>
              </div>
            </div>
          </div>
        </div>

        <button
          className="flex items-center gap-4 w-full p-5 rounded-md border border-[hsl(43,76%,50%,0.25)] text-start hover-elevate active-elevate-2 transition-all duration-200"
          style={{
            background: "linear-gradient(135deg, hsl(0,0%,5%) 0%, hsl(43,76%,50%,0.04) 100%)",
            boxShadow: "0 0 30px -5px hsla(43,76%,50%,0.1)",
          }}
          onClick={() => navigate("/agent")}
          data-testid="button-ice-main"
        >
          <div
            className="w-14 h-14 rounded-xl flex items-center justify-center shrink-0"
            style={{ background: "hsl(43,76%,50%,0.12)", border: "1px solid hsla(43,76%,50%,0.2)" }}
          >
            <Bot className="w-7 h-7 text-[hsl(43,76%,50%)]" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <span className="text-lg font-bold text-[hsl(43,76%,50%)]" data-testid="text-ice-name">
                {t("agent.title", "ICE")}
              </span>
              <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            </div>
            <span className="text-sm text-[hsl(0,0%,50%)] block" data-testid="text-ice-desc">
              {t("agent.entityGreeting", "مرحباً يا ملكي! أنا آيس — مهندسة البرمجيات الخاصة بك. اكتب فكرتك وسأناقشكَ فيها وأحسّنها، ثم أبني لك التطبيق كاملاً.")}
            </span>
          </div>
          <ArrowRight className="w-5 h-5 text-[hsl(43,76%,50%,0.5)] shrink-0" />
        </button>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 sm:gap-5">
          <div className="lg:col-span-2 flex flex-col gap-3 sm:gap-5">
            <div
              className="rounded-md overflow-hidden border border-[hsl(0,0%,12%)]"
              style={{ boxShadow: "0 0 30px -5px hsla(43,76%,50%,0.06)" }}
              data-testid="card-terminal"
            >
              <div className="flex items-center justify-between gap-3 px-4 py-2.5 border-b border-[hsl(0,0%,12%)]" style={{ background: "hsl(0,0%,6%)" }}>
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-2">
                    <div className="w-3 h-3 rounded-full" style={{ background: "hsl(0,65%,50%)" }} />
                    <div className="w-3 h-3 rounded-full" style={{ background: "hsl(45,90%,55%)" }} />
                    <div className="w-3 h-3 rounded-full" style={{ background: "hsl(140,60%,45%)" }} />
                  </div>
                  <Terminal className="w-4 h-4 text-[hsl(0,0%,35%)]" />
                  <span className="text-xs font-mono text-[hsl(0,0%,35%)]">infinity@system</span>
                </div>
                <div className="flex items-center gap-2">
                  <Activity className="w-3.5 h-3.5 text-emerald-500" />
                  <span className="text-[10px] text-emerald-500/70 font-mono">{t("home.online", "ONLINE")}</span>
                </div>
              </div>
              <div
                ref={terminalRef}
                className="p-4 font-mono text-sm leading-relaxed overflow-y-auto"
                style={{ background: "hsl(0,0%,2%)", minHeight: "220px", maxHeight: "320px" }}
                data-testid="terminal-output"
              >
                {terminalLines.slice(0, visibleLines).map((line, i) => (
                  <div
                    key={i}
                    style={{ color: getLineColor(line.type) }}
                    className="py-0.5"
                    data-testid={`terminal-line-${i}`}
                  >
                    {line.prefix && (
                      <span className="text-[hsl(43,76%,50%)] me-2 select-none">{line.prefix}</span>
                    )}
                    {line.text}
                  </div>
                ))}
                {visibleLines >= terminalLines.length && (
                  <div className="flex items-center gap-1.5 mt-1">
                    <span style={{ color: "hsl(43,76%,50%)" }}>$</span>
                    <span className="terminal-cursor" style={{ color: "hsl(43,76%,50%)" }}>_</span>
                  </div>
                )}
              </div>
            </div>

            <div
              className="rounded-md overflow-hidden border transition-shadow duration-300"
              style={{
                borderColor: inputFocused ? "hsla(43,76%,50%,0.3)" : "hsl(0,0%,12%)",
                boxShadow: inputFocused ? "0 0 25px -5px hsla(43,76%,50%,0.12)" : "none",
              }}
              data-testid="card-prompt"
            >
              <div className="flex items-center gap-2.5 px-4 py-2 border-b border-[hsl(0,0%,12%)]" style={{ background: "hsl(0,0%,6%)" }}>
                <Sparkles className="w-4 h-4 text-[hsl(43,76%,50%)]" />
                <span className="text-xs font-mono text-[hsl(0,0%,35%)]">
                  {t("home.commandLabel")}
                </span>
              </div>
              <div className="flex items-center gap-3 p-3" style={{ background: "hsl(0,0%,3%)" }}>
                <span className="text-[hsl(43,76%,50%)] font-mono text-base ps-2">$</span>
                <input
                  type="text"
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  onKeyDown={handleKeyDown}
                  onFocus={() => setInputFocused(true)}
                  onBlur={() => setInputFocused(false)}
                  placeholder={t("home.promptPlaceholder")}
                  className="flex-1 bg-transparent border-0 outline-none text-base text-foreground placeholder:text-[hsl(0,0%,22%)] px-1 py-2 font-mono"
                  data-testid="input-prompt"
                />
                <Button
                  size="icon"
                  onClick={handleStart}
                  disabled={!prompt.trim() || createAndChat.isPending}
                  data-testid="button-start"
                >
                  {createAndChat.isPending ? <Loader2 className="w-5 h-5 animate-spin" /> : <Send className="w-5 h-5" />}
                </Button>
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-3 sm:gap-5">
            <div
              className="rounded-md border border-[hsl(0,0%,12%)] p-5 space-y-4"
              style={{
                background: "hsl(0,0%,4%)",
                boxShadow: "0 0 30px -5px hsla(43,76%,50%,0.04)",
                backdropFilter: "blur(8px)",
              }}
            >
              <div className="flex items-center gap-2.5">
                <Cpu className="w-5 h-5 text-[hsl(43,76%,50%)]" />
                <span className="text-sm font-semibold text-[hsl(0,0%,65%)]">Infinity Model</span>
                <Badge variant="outline" className="text-[9px] px-2 py-0 h-5 border-[hsl(43,76%,50%,0.3)] text-[hsl(43,76%,50%)]">v3.0</Badge>
              </div>
              
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                    <span className="text-xs text-[hsl(0,0%,50%)] font-mono">{t("home.modelActive", "Active")}</span>
                  </div>
                  <span className="text-[10px] text-[hsl(43,76%,50%)] font-mono">7-stage pipeline</span>
                </div>
              </div>

              <div className="pt-3 border-t border-[hsl(0,0%,10%)] space-y-1.5">
                <span className="text-[10px] text-[hsl(0,0%,35%)] font-mono uppercase tracking-wider">{t("home.backends", "Backends")}</span>
                {[
                  { label: "Groq", models: "7", tokens: "500K/day" },
                  { label: "Cerebras", models: "4", tokens: "1M/day" },
                  { label: "Chutes", models: "4", tokens: "Unlimited" },
                  { label: "SambaNova", models: "3", tokens: "200K/day" },
                  { label: "OpenRouter", models: "14", tokens: "Free" },
                ].map((provider) => (
                  <div key={provider.label} className="flex items-center justify-between gap-1">
                    <div className="flex items-center gap-1.5">
                      <div className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                      <span className="text-[11px] text-[hsl(0,0%,50%)] font-mono">{provider.label}</span>
                    </div>
                    <span className="text-[10px] text-[hsl(0,0%,30%)] font-mono">{provider.models} · {provider.tokens}</span>
                  </div>
                ))}
              </div>

              <div className="pt-3 border-t border-[hsl(0,0%,10%)] space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-[hsl(0,0%,40%)]">{t("home.totalModels", "Total Models")}</span>
                  <span className="text-xs text-[hsl(43,76%,50%)] font-mono font-bold">32</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-xs text-[hsl(0,0%,40%)]">{t("home.dailyTokens", "Daily Tokens")}</span>
                  <span className="text-xs text-[hsl(43,76%,50%)] font-mono font-bold">1.7M+</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-xs text-[hsl(0,0%,40%)]">{t("home.agents", "Agents")}</span>
                  <span className="text-xs text-[hsl(43,76%,50%)] font-mono">8</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-xs text-[hsl(0,0%,40%)]">{t("home.apiCost", "API Cost")}</span>
                  <span className="text-xs text-emerald-500 font-mono font-bold">$0</span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3">
              {[
                { icon: Cpu, label: t("home.quickEngine"), path: "/infinity-engine", testId: "button-quick-action-1", desc: t("home.quickEngineDesc", "Engine") },
                { icon: FolderOpen, label: t("home.quickProjects"), path: "/projects", testId: "button-quick-action-2", desc: t("home.quickProjectsDesc", "Projects") },
              ].map((item) => (
                <button
                  key={item.path}
                  className="flex items-center gap-3.5 p-4 rounded-md border border-[hsl(0,0%,12%)] text-start hover-elevate active-elevate-2 transition-colors"
                  style={{ background: "hsl(0,0%,4%)" }}
                  onClick={() => navigate(item.path)}
                  data-testid={item.testId}
                >
                  <div
                    className="w-10 h-10 rounded-md flex items-center justify-center shrink-0"
                    style={{ background: "hsl(43,76%,50%,0.08)", border: "1px solid hsla(43,76%,50%,0.1)" }}
                  >
                    <item.icon className="w-5 h-5 text-[hsl(38,65%,42%)]" />
                  </div>
                  <div className="min-w-0">
                    <span className="text-sm font-medium text-foreground/85 block truncate">{item.label}</span>
                    <span className="text-[11px] text-[hsl(0,0%,35%)] block truncate">{item.desc}</span>
                  </div>
                  <ChevronRight className="w-4 h-4 text-[hsl(0,0%,25%)] ms-auto shrink-0" />
                </button>
              ))}
            </div>
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between gap-2 mb-3 flex-wrap">
            <h2 className="text-sm font-semibold text-foreground flex items-center gap-2" data-testid="text-recent-apps">
              <Zap className="w-4 h-4 text-[hsl(43,76%,50%)]" />
              {t("home.recentApps")}
            </h2>
            {recentProjects.length > 0 && (
              <Button
                variant="ghost"
                size="sm"
                className="gap-1.5 text-muted-foreground text-xs"
                onClick={() => navigate("/projects")}
                data-testid="button-view-all"
              >
                {t("home.viewAll")}
                <ChevronRight className="w-3.5 h-3.5" />
              </Button>
            )}
          </div>

          {projectsLoading ? (
            <div className="grid grid-cols-2 gap-3">
              {[1, 2].map((i) => (
                <Skeleton key={i} className="h-20 rounded-md" />
              ))}
            </div>
          ) : recentProjects.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
              {recentProjects.map((project) => (
                <button
                  key={project.name}
                  className="p-4 rounded-md border border-[hsl(0,0%,12%)] text-start hover-elevate group transition-all duration-200"
                  style={{ background: "hsl(0,0%,4%)" }}
                  onClick={() => navigate("/projects")}
                  data-testid={`card-project-${project.name}`}
                >
                  <div className="flex items-center gap-2 mb-2">
                    <FolderOpen className="w-4 h-4 text-[hsl(38,65%,42%)] shrink-0" />
                    <p className="text-sm font-medium text-foreground truncate" data-testid={`text-project-name-${project.name}`}>
                      {project.name}
                    </p>
                  </div>
                  <p className="text-[11px] text-[hsl(0,0%,35%)] ps-6">
                    {project.template || "empty"} · {project.fileCount} {t("home.files")}
                  </p>
                </button>
              ))}
            </div>
          ) : (
            <div className="rounded-md border border-[hsl(0,0%,12%)] p-6 text-center" style={{ background: "hsl(0,0%,3%)" }}>
              <Terminal className="w-6 h-6 text-[hsl(0,0%,18%)] mx-auto mb-2" />
              <p className="text-sm text-[hsl(0,0%,30%)]">
                {t("home.noApps")}
              </p>
            </div>
          )}
        </div>

      </div>
    </div>
  );
}

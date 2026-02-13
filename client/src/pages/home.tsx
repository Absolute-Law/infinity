import { useState, useRef, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { MiniLogo } from "@/components/mini-logo";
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
  Wrench,
  Globe,
  Zap,
  Server,
  CheckCircle2,
} from "lucide-react";

interface Project {
  name: string;
  template: string;
  fileCount: number;
  dirCount: number;
}

interface TerminalLine {
  type: "system" | "info" | "success" | "dim" | "gold" | "accent";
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

  const { data: projects, isLoading: projectsLoading } = useQuery<Project[]>({
    queryKey: ["/api/projects"],
  });

  const recentProjects = projects?.slice(0, 4) || [];
  const firstName = user?.firstName || user?.email?.split("@")[0] || "User";

  const terminalLines: TerminalLine[] = [
    { type: "gold", text: "Infinity System v2.0", prefix: ">" },
    { type: "info", text: t("home.terminalAgents", "8 agents online | 32 tools loaded") },
    { type: "info", text: t("home.terminalModels", "3 providers: OpenRouter + Groq + Google AI") },
    { type: "accent", text: "───────────────────────────────────" },
    { type: "success", text: t("home.terminalWelcome", { name: firstName }) },
    { type: "dim", text: t("home.terminalAwaiting", "Awaiting command...") },
  ];

  useEffect(() => {
    if (visibleLines < terminalLines.length) {
      const timer = setTimeout(() => setVisibleLines(prev => prev + 1), 120);
      return () => clearTimeout(timer);
    }
  }, [visibleLines, terminalLines.length]);

  useEffect(() => {
    if (terminalRef.current) {
      terminalRef.current.scrollTop = terminalRef.current.scrollHeight;
    }
  }, [visibleLines]);

  const handleStart = () => {
    if (!prompt.trim()) return;
    const params = new URLSearchParams({ prompt: prompt.trim() });
    navigate(`/builder?${params.toString()}`);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleStart();
    }
  };

  const getLineColor = (type: string) => {
    switch (type) {
      case "gold": return "hsl(43,80%,55%)";
      case "system": return "hsl(43,80%,55%)";
      case "success": return "hsl(43,70%,60%)";
      case "accent": return "hsl(0,0%,18%)";
      case "info": return "hsl(0,0%,45%)";
      case "dim": return "hsl(0,0%,28%)";
      default: return "hsl(0,0%,45%)";
    }
  };

  return (
    <div className="flex-1 overflow-y-auto" dir={isRTL ? "rtl" : "ltr"}>
      <div className="max-w-3xl mx-auto px-4 pt-6 pb-8 flex flex-col gap-5">

        <div className="flex flex-col items-center gap-2 pt-4 pb-1">
          <MiniLogo size={64} data-testid="entity-avatar-home" />
          <h1
            className="text-base font-semibold text-foreground tracking-wide"
            data-testid="text-greeting"
          >
            {t("home.greeting", { name: firstName })}
          </h1>
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1.5">
              <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              <span className="text-[10px] text-[hsl(0,0%,40%)]" data-testid="text-entity-status">
                {t("home.entityReady")}
              </span>
            </div>
            <span className="text-[hsl(0,0%,18%)]">|</span>
            <div className="flex items-center gap-1">
              <Server className="w-2.5 h-2.5 text-[hsl(0,0%,30%)]" />
              <span className="text-[10px] text-[hsl(0,0%,35%)]">3 {t("home.providers", "providers")}</span>
            </div>
          </div>
        </div>

        <div className="rounded-md overflow-hidden border border-[hsl(0,0%,12%)]" data-testid="card-terminal">
          <div className="flex items-center justify-between gap-2 px-3 py-1.5 border-b border-[hsl(0,0%,12%)]" style={{ background: "hsl(0,0%,6%)" }}>
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1">
                <div className="w-2 h-2 rounded-full bg-red-500/60" />
                <div className="w-2 h-2 rounded-full bg-yellow-500/60" />
                <div className="w-2 h-2 rounded-full bg-green-500/60" />
              </div>
              <span className="text-[10px] font-mono text-[hsl(0,0%,35%)]">infinity@system</span>
            </div>
            <div className="flex items-center gap-1">
              <Activity className="w-2.5 h-2.5 text-emerald-500" />
              <span className="text-[9px] text-[hsl(0,0%,35%)]">{t("home.online", "online")}</span>
            </div>
          </div>
          <div
            ref={terminalRef}
            className="p-3 font-mono text-[11px] leading-relaxed overflow-y-auto"
            style={{ background: "hsl(0,0%,2%)", height: "150px" }}
            data-testid="terminal-output"
          >
            {terminalLines.slice(0, visibleLines).map((line, i) => (
              <div
                key={i}
                style={{ color: getLineColor(line.type) }}
                data-testid={`terminal-line-${i}`}
              >
                {line.prefix && <span className="text-[hsl(43,80%,55%)] me-1">{line.prefix}</span>}
                {line.text}
              </div>
            ))}
            {visibleLines >= terminalLines.length && (
              <div className="flex items-center gap-1 mt-1">
                <span style={{ color: "hsl(43,80%,55%)" }}>&gt;</span>
                <span className="terminal-cursor" style={{ color: "hsl(43,80%,55%)" }}>_</span>
              </div>
            )}
          </div>
        </div>

        <div className="rounded-md overflow-hidden border border-[hsl(0,0%,12%)]" data-testid="card-prompt">
          <div className="flex items-center gap-2 px-3 py-1.5 border-b border-[hsl(0,0%,12%)]" style={{ background: "hsl(0,0%,6%)" }}>
            <Sparkles className="w-3 h-3 text-[hsl(43,80%,55%)]" />
            <span className="text-[10px] font-mono text-[hsl(0,0%,35%)]">
              {t("home.commandLabel")}
            </span>
          </div>
          <div className="flex items-center gap-2 p-2" style={{ background: "hsl(0,0%,3%)" }}>
            <span className="text-[hsl(43,80%,55%)] font-mono text-sm ps-1">&gt;</span>
            <input
              type="text"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={t("home.promptPlaceholder")}
              className="flex-1 bg-transparent border-0 outline-none text-sm text-foreground placeholder:text-[hsl(0,0%,22%)] px-1 py-1.5 font-mono"
              data-testid="input-prompt"
            />
            <Button
              size="icon"
              onClick={handleStart}
              disabled={!prompt.trim()}
              data-testid="button-start"
            >
              <Send className="w-4 h-4" />
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2">
          {[
            { icon: MessageSquare, label: t("home.quickChat"), path: "/agent", testId: "button-quick-action-0", desc: t("home.quickChatDesc", "Talk to AI") },
            { icon: Cpu, label: t("home.quickEngine"), path: "/infinity-engine", testId: "button-quick-action-1", desc: t("home.quickEngineDesc", "Engine") },
            { icon: FolderOpen, label: t("home.quickProjects"), path: "/projects", testId: "button-quick-action-2", desc: t("home.quickProjectsDesc", "Browse") },
          ].map((item) => (
            <Card
              key={item.path}
              className="p-3 cursor-pointer hover-elevate active-elevate-2 group"
              onClick={() => navigate(item.path)}
              data-testid={item.testId}
            >
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-md flex items-center justify-center" style={{ background: "hsl(43,80%,55%,0.08)" }}>
                  <item.icon className="w-3.5 h-3.5 text-[hsl(43,60%,50%)]" />
                </div>
                <div className="min-w-0">
                  <span className="text-[11px] font-medium text-foreground/80 block truncate">{item.label}</span>
                  <span className="text-[9px] text-[hsl(0,0%,35%)] block truncate">{item.desc}</span>
                </div>
              </div>
            </Card>
          ))}
        </div>

        <div>
          <div className="flex items-center justify-between gap-2 mb-3 flex-wrap">
            <h2 className="text-xs font-semibold text-foreground flex items-center gap-1.5" data-testid="text-recent-apps">
              <Zap className="w-3 h-3 text-[hsl(43,80%,55%)]" />
              {t("home.recentApps")}
            </h2>
            {recentProjects.length > 0 && (
              <Button
                variant="ghost"
                size="sm"
                className="gap-1 text-muted-foreground text-[11px]"
                onClick={() => navigate("/projects")}
                data-testid="button-view-all"
              >
                {t("home.viewAll")}
                <ChevronRight className="w-3 h-3" />
              </Button>
            )}
          </div>

          {projectsLoading ? (
            <div className="grid grid-cols-2 gap-2">
              {[1, 2].map((i) => (
                <Skeleton key={i} className="h-16 rounded-md" />
              ))}
            </div>
          ) : recentProjects.length > 0 ? (
            <div className="grid grid-cols-2 gap-2">
              {recentProjects.map((project) => (
                <Card
                  key={project.name}
                  className="p-3 cursor-pointer hover-elevate group"
                  onClick={() => navigate("/projects")}
                  data-testid={`card-project-${project.name}`}
                >
                  <div className="flex items-center gap-2 mb-1">
                    <FolderOpen className="w-3 h-3 text-[hsl(43,60%,50%)] shrink-0" />
                    <p className="text-[11px] font-medium text-foreground truncate" data-testid={`text-project-name-${project.name}`}>
                      {project.name}
                    </p>
                  </div>
                  <p className="text-[10px] text-[hsl(0,0%,35%)] ps-5">
                    {project.template || "empty"} · {project.fileCount} {t("home.files")}
                  </p>
                </Card>
              ))}
            </div>
          ) : (
            <div className="rounded-md border border-[hsl(0,0%,12%)] p-6 text-center" style={{ background: "hsl(0,0%,3%)" }}>
              <Bot className="w-5 h-5 text-[hsl(0,0%,20%)] mx-auto mb-2" />
              <p className="text-[11px] text-[hsl(0,0%,30%)]">
                {t("home.noApps")}
              </p>
            </div>
          )}
        </div>

      </div>
    </div>
  );
}

import { useState, useRef, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { WidgetAvatar } from "@/components/widget-avatar";
import {
  Send,
  Terminal,
  ChevronRight,
  Zap,
  Cpu,
  MessageSquare,
  FolderOpen,
} from "lucide-react";

interface Project {
  name: string;
  template: string;
  fileCount: number;
  dirCount: number;
}

interface TerminalLine {
  type: "system" | "info" | "success" | "dim";
  text: string;
}

export default function HomePage() {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const [, navigate] = useLocation();
  const isRTL = i18n.language === "ar-SA" || document.documentElement.dir === "rtl";
  const [prompt, setPrompt] = useState("");
  const terminalRef = useRef<HTMLDivElement>(null);

  const { data: projects, isLoading: projectsLoading } = useQuery<Project[]>({
    queryKey: ["/api/projects"],
  });

  const recentProjects = projects?.slice(0, 4) || [];
  const firstName = user?.firstName || user?.email?.split("@")[0] || "User";

  const terminalLines: TerminalLine[] = [
    { type: "system", text: `[Infinity] Engine initialized` },
    { type: "info", text: `[Infinity] 8 agents online — ready` },
    { type: "info", text: `[Infinity] 21 AI models loaded (zero-cost)` },
    { type: "success", text: `[Infinity] Welcome back, ${firstName}` },
    { type: "dim", text: `[Infinity] Awaiting your command...` },
  ];

  useEffect(() => {
    if (terminalRef.current) {
      terminalRef.current.scrollTop = terminalRef.current.scrollHeight;
    }
  }, []);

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

  return (
    <div className="flex-1 overflow-y-auto" dir={isRTL ? "rtl" : "ltr"}>
      <div className="max-w-3xl mx-auto px-4 pt-6 pb-8 flex flex-col gap-5">

        <div className="flex flex-col items-center gap-2 pt-4 pb-2">
          <WidgetAvatar state="idle" size={64} data-testid="entity-avatar-home" />
          <h1
            className="text-lg font-semibold text-foreground tracking-wide"
            data-testid="text-greeting"
          >
            {t("home.greeting", { name: firstName })}
          </h1>
          <p className="text-xs text-muted-foreground" data-testid="text-entity-status">
            {t("home.entityReady", "Infinity is ready to help you build anything")}
          </p>
        </div>

        <Card className="overflow-hidden" data-testid="card-terminal">
          <div className="flex items-center gap-2 px-3 py-1.5 border-b">
            <Terminal className="w-3.5 h-3.5 text-muted-foreground" />
            <span className="text-[11px] font-mono text-muted-foreground">terminal</span>
          </div>
          <div
            ref={terminalRef}
            className="p-3 font-mono text-xs leading-relaxed h-[140px] overflow-y-auto"
            style={{ background: "hsl(0 0% 2%)" }}
            data-testid="terminal-output"
          >
            {terminalLines.map((line, i) => (
              <div
                key={i}
                className={
                  line.type === "system" ? "text-[hsl(43,80%,55%)]" :
                  line.type === "success" ? "text-[hsl(43,75%,65%)]" :
                  line.type === "info" ? "text-[hsl(0,0%,55%)]" :
                  "text-[hsl(0,0%,30%)]"
                }
                data-testid={`terminal-line-${i}`}
              >
                {line.text}
              </div>
            ))}
            <div className="flex items-center gap-1 mt-1">
              <span className="text-[hsl(43,80%,55%)]">&gt;</span>
              <span className="terminal-cursor text-[hsl(43,80%,55%)]">_</span>
            </div>
          </div>
        </Card>

        <Card className="overflow-hidden" data-testid="card-prompt">
          <div className="flex items-center gap-2 px-3 py-1.5 border-b">
            <Zap className="w-3.5 h-3.5 text-primary" />
            <span className="text-[11px] font-medium text-muted-foreground">
              {t("home.commandLabel", "Command")}
            </span>
          </div>
          <div className="flex items-center gap-2 p-2">
            <input
              type="text"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={t("home.promptPlaceholder", "Describe what you want to build...")}
              className="flex-1 bg-transparent border-0 outline-none text-sm text-foreground placeholder:text-muted-foreground/50 px-2 py-1.5"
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
        </Card>

        <div className="grid grid-cols-3 gap-2">
          <Card
            className="flex items-center gap-2 p-3 cursor-pointer hover-elevate active-elevate-2"
            onClick={() => navigate("/agent")}
            data-testid="button-quick-action-0"
          >
            <MessageSquare className="w-4 h-4 text-muted-foreground" />
            <span className="text-xs font-medium text-foreground/80">{t("home.quickChat", "Agent")}</span>
          </Card>
          <Card
            className="flex items-center gap-2 p-3 cursor-pointer hover-elevate active-elevate-2"
            onClick={() => navigate("/infinity-engine")}
            data-testid="button-quick-action-1"
          >
            <Cpu className="w-4 h-4 text-muted-foreground" />
            <span className="text-xs font-medium text-foreground/80">{t("home.quickEngine", "Engine")}</span>
          </Card>
          <Card
            className="flex items-center gap-2 p-3 cursor-pointer hover-elevate active-elevate-2"
            onClick={() => navigate("/projects")}
            data-testid="button-quick-action-2"
          >
            <FolderOpen className="w-4 h-4 text-muted-foreground" />
            <span className="text-xs font-medium text-foreground/80">{t("home.quickProjects", "Projects")}</span>
          </Card>
        </div>

        <div>
          <div className="flex items-center justify-between gap-2 mb-3 flex-wrap">
            <h2 className="text-sm font-semibold text-foreground" data-testid="text-recent-apps">
              {t("home.recentApps", "Recent Projects")}
            </h2>
            {recentProjects.length > 0 && (
              <Button
                variant="ghost"
                size="sm"
                className="gap-1 text-muted-foreground text-xs"
                onClick={() => navigate("/projects")}
                data-testid="button-view-all"
              >
                {t("home.viewAll", "View All")}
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
                  className="p-3 cursor-pointer hover-elevate"
                  onClick={() => navigate("/projects")}
                  data-testid={`card-project-${project.name}`}
                >
                  <p className="text-xs font-medium text-foreground truncate" data-testid={`text-project-name-${project.name}`}>
                    {project.name}
                  </p>
                  <p className="text-[10px] text-muted-foreground mt-0.5">
                    {project.template || "empty"} · {project.fileCount} {t("home.files", "files")}
                  </p>
                </Card>
              ))}
            </div>
          ) : (
            <Card className="p-6 text-center">
              <p className="text-xs text-muted-foreground">
                {t("home.noApps", "No projects yet. Describe your idea above to get started.")}
              </p>
            </Card>
          )}
        </div>

      </div>
    </div>
  );
}

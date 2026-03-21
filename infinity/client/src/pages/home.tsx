import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useLocation } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Send,
  ChevronRight,
  Cpu,
  FolderOpen,
  Bot,
  Server,
  ArrowRight,
  Loader2,
  Sparkles,
} from "lucide-react";

interface Project {
  name: string;
  template: string;
  fileCount: number;
  dirCount: number;
}

export default function HomePage() {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const [, navigate] = useLocation();
  const isRTL = i18n.language === "ar-SA" || document.documentElement.dir === "rtl";
  const [prompt, setPrompt] = useState("");

  const { data: projects, isLoading: projectsLoading } = useQuery<Project[]>({
    queryKey: ["/api/projects"],
  });

  const recentProjects = projects?.slice(0, 4) || [];
  const firstName = user?.firstName || user?.email?.split("@")[0] || "User";

  const createAndChat = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/conversations", {
        title: prompt.trim().slice(0, 40) || t("agent.newChat", "New Conversation"),
      });
      return res.json();
    },
    onSuccess: (data: { id: number }) => {
      queryClient.invalidateQueries({ queryKey: ["/api/conversations"] });
      const params = new URLSearchParams({ conv: String(data.id), prompt: prompt.trim() });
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

  return (
    <div className="h-full overflow-y-auto" dir={isRTL ? "rtl" : "ltr"}>
      <div className="max-w-4xl mx-auto px-4 py-8 space-y-8">
        <div>
          <h1 className="text-xl font-bold text-foreground" data-testid="text-greeting">
            {t("home.greeting", { name: firstName })}
          </h1>
          <div className="flex items-center gap-3 mt-1">
            <div className="flex items-center gap-1.5">
              <div className="w-2 h-2 rounded-full bg-emerald-500" />
              <span className="text-xs text-muted-foreground" data-testid="text-entity-status">
                {t("home.entityReady")}
              </span>
            </div>
            <span className="text-border">|</span>
            <div className="flex items-center gap-1.5">
              <Server className="w-3.5 h-3.5 text-muted-foreground" />
              <span className="text-xs text-muted-foreground">5 {t("home.providers", "providers")}</span>
            </div>
          </div>
        </div>

        <button
          className="flex items-center gap-4 w-full p-4 rounded-lg border border-border bg-card text-start hover:bg-accent/50 transition-colors"
          onClick={() => navigate("/")}
          data-testid="button-ice-main"
        >
          <div className="w-12 h-12 rounded-lg flex items-center justify-center shrink-0 bg-primary/10 border border-primary/20">
            <Bot className="w-6 h-6 text-primary" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-0.5">
              <span className="text-base font-bold text-primary" data-testid="text-ice-name">{t("agent.title", "ICE")}</span>
              <div className="w-2 h-2 rounded-full bg-emerald-500" />
            </div>
            <span className="text-sm text-muted-foreground block truncate" data-testid="text-ice-desc">
              {t("agent.entityGreeting", "مرحباً! أنا آيس — مهندسة البرمجيات المتقدمة.")}
            </span>
          </div>
          <ArrowRight className="w-5 h-5 text-muted-foreground shrink-0" />
        </button>

        <div className="rounded-lg border border-border bg-card p-4" data-testid="card-prompt">
          <div className="flex items-center gap-2 mb-3">
            <Sparkles className="w-4 h-4 text-primary" />
            <span className="text-xs font-medium text-muted-foreground">{t("home.commandLabel")}</span>
          </div>
          <div className="flex items-center gap-3">
            <input
              type="text"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={t("home.promptPlaceholder")}
              className="flex-1 bg-transparent border-0 outline-none text-sm text-foreground placeholder:text-muted-foreground/40 px-1 py-2"
              data-testid="input-prompt"
            />
            <Button
              size="icon"
              onClick={handleStart}
              disabled={!prompt.trim() || createAndChat.isPending}
              data-testid="button-start"
            >
              {createAndChat.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          {[
            { icon: Cpu, label: t("home.quickEngine"), path: "/infinity-engine", testId: "button-quick-action-1", desc: t("home.quickEngineDesc", "Engine") },
            { icon: FolderOpen, label: t("home.quickProjects"), path: "/projects", testId: "button-quick-action-2", desc: t("home.quickProjectsDesc", "Projects") },
          ].map((item) => (
            <button
              key={item.path}
              className="flex items-center gap-3 p-4 rounded-lg border border-border bg-card text-start hover:bg-accent/50 transition-colors"
              onClick={() => navigate(item.path)}
              data-testid={item.testId}
            >
              <div className="w-9 h-9 rounded-md flex items-center justify-center shrink-0 bg-primary/10 border border-primary/20">
                <item.icon className="w-4 h-4 text-primary" />
              </div>
              <div className="min-w-0">
                <span className="text-sm font-medium text-foreground block truncate">{item.label}</span>
                <span className="text-[11px] text-muted-foreground block truncate">{item.desc}</span>
              </div>
              <ChevronRight className="w-4 h-4 text-muted-foreground ms-auto shrink-0" />
            </button>
          ))}
        </div>

        <div>
          <div className="flex items-center justify-between gap-2 mb-3">
            <h2 className="text-sm font-semibold text-foreground flex items-center gap-2" data-testid="text-recent-apps">
              <FolderOpen className="w-4 h-4 text-primary" />
              {t("home.recentApps")}
            </h2>
            {recentProjects.length > 0 && (
              <Button variant="ghost" size="sm" className="gap-1.5 text-muted-foreground text-xs" onClick={() => navigate("/projects")} data-testid="button-view-all">
                {t("home.viewAll")}
                <ChevronRight className="w-3.5 h-3.5" />
              </Button>
            )}
          </div>

          {projectsLoading ? (
            <div className="grid grid-cols-2 gap-3">
              {[1, 2].map((i) => (<Skeleton key={i} className="h-16 rounded-lg" />))}
            </div>
          ) : recentProjects.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
              {recentProjects.map((project) => (
                <button
                  key={project.name}
                  className="p-3 rounded-lg border border-border bg-card text-start hover:bg-accent/50 transition-colors"
                  onClick={() => navigate("/projects")}
                  data-testid={`card-project-${project.name}`}
                >
                  <div className="flex items-center gap-2 mb-1">
                    <FolderOpen className="w-3.5 h-3.5 text-primary shrink-0" />
                    <p className="text-sm font-medium text-foreground truncate" data-testid={`text-project-name-${project.name}`}>{project.name}</p>
                  </div>
                  <p className="text-[11px] text-muted-foreground ps-5">{project.template || "empty"} · {project.fileCount} {t("home.files")}</p>
                </button>
              ))}
            </div>
          ) : (
            <div className="rounded-lg border border-border p-6 text-center bg-card">
              <p className="text-sm text-muted-foreground">{t("home.noApps")}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

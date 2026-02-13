import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { WidgetAvatar } from "@/components/widget-avatar";
import {
  Sparkles,
  Paperclip,
  ArrowRight,
  Globe,
  FolderOpen,
  FileCode,
  MessageSquare,
  Bot,
  Terminal,
  Cpu,
  Send,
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

  const recentProjects = projects?.slice(0, 6) || [];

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

  const handleChat = () => {
    navigate("/agent");
  };

  const firstName = user?.firstName || user?.email?.split("@")[0] || "User";

  const quickActions = [
    { icon: MessageSquare, label: t("home.quickChat", "Chat with Agent"), onClick: handleChat, color: "rgba(140, 100, 255, 0.15)", border: "rgba(140, 100, 255, 0.2)" },
    { icon: Terminal, label: t("home.quickBuild", "Build Project"), onClick: () => navigate("/builder"), color: "rgba(200, 170, 100, 0.1)", border: "rgba(200, 170, 100, 0.15)" },
    { icon: Cpu, label: t("home.quickEngine", "Infinity Engine"), onClick: () => navigate("/infinity-engine"), color: "rgba(100, 200, 150, 0.1)", border: "rgba(100, 200, 150, 0.15)" },
    { icon: Globe, label: t("home.quickProjects", "All Projects"), onClick: () => navigate("/projects"), color: "rgba(100, 150, 255, 0.1)", border: "rgba(100, 150, 255, 0.15)" },
  ];

  return (
    <div className="flex-1 overflow-y-auto" dir={isRTL ? "rtl" : "ltr"}>
      <div className="max-w-4xl mx-auto px-4 pt-8 pb-8">

        <div className="flex flex-col items-center mb-10">
          <div className="relative mb-4" data-testid="entity-avatar-home">
            <WidgetAvatar state="idle" size={100} />
            <div className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full flex items-center justify-center" style={{
              background: "linear-gradient(135deg, rgba(200, 170, 100, 0.3), rgba(140, 100, 255, 0.2))",
              border: "2px solid var(--background)",
            }}>
              <Bot className="w-3 h-3" style={{ color: "rgba(220, 195, 110, 0.9)" }} />
            </div>
          </div>

          <h1
            className="text-xl md:text-2xl font-bold text-center mb-1 text-foreground"
            data-testid="text-greeting"
          >
            {t("home.greeting", { name: firstName })}
          </h1>
          <p className="text-sm text-muted-foreground text-center" data-testid="text-entity-status">
            {t("home.entityReady", "Infinity is ready to help you build anything")}
          </p>
        </div>

        <Card className="mb-6" data-testid="card-prompt">
          <div className="p-4">
            <Textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={t("home.promptPlaceholder", "Describe your idea, '/' for integrations...")}
              className="min-h-[80px] border-0 resize-none focus-visible:ring-0 text-base placeholder:text-muted-foreground/60"
              data-testid="input-prompt"
            />
          </div>
          <div className="flex items-center justify-between gap-2 px-4 pb-3 flex-wrap">
            <div className="flex items-center gap-1">
              <Button variant="ghost" size="icon" className="text-muted-foreground" data-testid="button-attach">
                <Paperclip className="w-4 h-4" />
              </Button>
              <Button variant="ghost" size="icon" className="text-muted-foreground" data-testid="button-sparkle">
                <Sparkles className="w-4 h-4" />
              </Button>
            </div>
            <Button
              onClick={handleStart}
              disabled={!prompt.trim()}
              className="gap-1.5"
              data-testid="button-start"
            >
              <Send className="w-4 h-4" />
              {t("home.start", "Start")}
            </Button>
          </div>
        </Card>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-8">
          {quickActions.map((action, i) => (
            <Card
              key={i}
              className="flex flex-col items-center gap-2 p-4 cursor-pointer hover-elevate active-elevate-2"
              onClick={action.onClick}
              data-testid={`button-quick-action-${i}`}
            >
              <action.icon className="w-5 h-5 text-muted-foreground" />
              <span className="text-xs font-medium text-foreground/80 text-center">{action.label}</span>
            </Card>
          ))}
        </div>

        <div>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-foreground flex items-center gap-2" data-testid="text-recent-apps">
              <FolderOpen className="w-5 h-5 text-muted-foreground" />
              {t("home.recentApps", "Your recent Apps")}
            </h2>
            {recentProjects.length > 0 && (
              <Button variant="ghost" size="sm" className="gap-1 text-muted-foreground text-xs" onClick={() => navigate("/projects")} data-testid="button-view-all">
                {t("home.viewAll", "View All")}
                <ArrowRight className="w-3 h-3" />
              </Button>
            )}
          </div>

          {projectsLoading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-24 rounded-lg" />
              ))}
            </div>
          ) : recentProjects.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {recentProjects.map((project) => (
                <Card
                  key={project.name}
                  className="p-4 cursor-pointer hover-elevate transition-all"
                  onClick={() => navigate("/projects")}
                  data-testid={`card-project-${project.name}`}
                >
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-md flex items-center justify-center flex-shrink-0" style={{
                      background: "linear-gradient(135deg, rgba(140, 100, 255, 0.12), rgba(200, 170, 100, 0.08))",
                    }}>
                      <FileCode className="w-5 h-5 text-primary" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-foreground truncate" data-testid={`text-project-name-${project.name}`}>
                        {project.name}
                      </p>
                      <div className="flex items-center gap-2 mt-1">
                        <Badge variant="secondary" className="text-[10px]">
                          {project.template || "empty"}
                        </Badge>
                        <span className="text-[10px] text-muted-foreground">
                          {project.fileCount} {t("home.files", "files")}
                        </span>
                      </div>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          ) : (
            <Card className="p-8 text-center">
              <FolderOpen className="w-10 h-10 mx-auto text-muted-foreground/40 mb-3" />
              <p className="text-sm text-muted-foreground">
                {t("home.noApps", "No apps yet. Describe your idea above to get started!")}
              </p>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}

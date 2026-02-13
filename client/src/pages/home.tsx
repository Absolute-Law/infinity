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
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Smartphone,
  Pencil,
  Settings2,
  Sparkles,
  Paperclip,
  ArrowRight,
  Globe,
  Zap,
  ChevronDown,
  FolderOpen,
  FileCode,
  Layers,
  X,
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

  const [activeTab, setActiveTab] = useState<"app" | "design">("app");
  const [prompt, setPrompt] = useState("");
  const [appType, setAppType] = useState("web-app");
  const [mode, setMode] = useState("auto");
  const [showBanner, setShowBanner] = useState(true);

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

  const firstName = user?.firstName || user?.email?.split("@")[0] || "User";

  return (
    <div className="flex-1 overflow-y-auto" dir={isRTL ? "rtl" : "ltr"}>
      <div className="max-w-3xl mx-auto px-4 pt-16 pb-8">
        <h1
          className="text-2xl md:text-3xl font-semibold text-center mb-8 text-foreground"
          data-testid="text-greeting"
        >
          {t("home.greeting", { name: firstName })}
        </h1>

        <div className="relative">
          <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as "app" | "design")} className="w-full">
            <TabsList className="w-full rounded-b-none bg-card border border-b-0 border-border">
              <TabsTrigger value="app" className="flex-1 gap-2" data-testid="tab-app">
                <Smartphone className="w-4 h-4" />
                {t("home.tabApp", "App")}
              </TabsTrigger>
              <TabsTrigger value="design" className="flex-1 gap-2" data-testid="tab-design">
                <Pencil className="w-4 h-4" />
                {t("home.tabDesign", "Design")}
              </TabsTrigger>
            </TabsList>
          </Tabs>

          <Card className="rounded-t-none border-t-0">
            <div className="p-4">
              <Textarea
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={t("home.promptPlaceholder", "Describe your idea, '/' for integrations...")}
                className="min-h-[100px] border-0 resize-none focus-visible:ring-0 text-base placeholder:text-muted-foreground/60"
                data-testid="input-prompt"
              />
            </div>

            <div className="flex items-center justify-between gap-2 px-4 pb-3 flex-wrap">
              <div className="flex items-center gap-1">
                <Button variant="ghost" size="sm" className="gap-1.5 text-muted-foreground" data-testid="button-build">
                  <Settings2 className="w-4 h-4" />
                  {t("home.build", "Build")}
                  <ChevronDown className="w-3 h-3" />
                </Button>
                <Button variant="ghost" size="icon" className="text-muted-foreground" data-testid="button-attach">
                  <Paperclip className="w-4 h-4" />
                </Button>
              </div>
              <div className="flex items-center gap-1">
                <Button variant="ghost" size="icon" className="text-muted-foreground" data-testid="button-sparkle">
                  <Sparkles className="w-4 h-4" />
                </Button>
                <Button variant="ghost" size="icon" className="text-muted-foreground" data-testid="button-settings">
                  <Settings2 className="w-4 h-4" />
                </Button>
                <Button
                  onClick={handleStart}
                  disabled={!prompt.trim()}
                  className="gap-1.5"
                  data-testid="button-start"
                >
                  {t("home.start", "Start")}
                  <ArrowRight className="w-4 h-4" />
                </Button>
              </div>
            </div>
          </Card>

          <div className="flex items-center gap-3 mt-3 flex-wrap">
            <Button variant="ghost" size="sm" className="gap-1.5 text-muted-foreground text-xs" data-testid="button-app-type">
              <Globe className="w-3.5 h-3.5" />
              {t(`home.appType.${appType}`, "Web app")}
              <ChevronDown className="w-3 h-3" />
            </Button>
            <Button variant="ghost" size="sm" className="gap-1.5 text-muted-foreground text-xs" data-testid="button-mode">
              <Zap className="w-3.5 h-3.5" />
              {t(`home.mode.${mode}`, "Auto")}
              <ChevronDown className="w-3 h-3" />
            </Button>
          </div>
        </div>

        {showBanner && (
          <Card className="mt-6 p-4">
            <div className="flex items-start gap-4">
              <div className="flex-shrink-0 w-12 h-12 rounded-lg flex items-center justify-center" style={{
                background: "linear-gradient(135deg, hsl(192 85% 55%), hsl(210 80% 50%))",
              }}>
                <Layers className="w-6 h-6 text-white" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <Badge variant="default" className="text-[10px] px-1.5 py-0">{t("home.new", "New")}</Badge>
                  <span className="text-sm font-semibold text-foreground">{t("home.bannerTitle", "Build full-stack apps with Infinity Builder")}</span>
                </div>
                <p className="text-xs text-muted-foreground">
                  {t("home.bannerDesc", "Describe your project, let Infinity Agent build it, and preview directly — all from Infinity.")}
                </p>
              </div>
              <Button variant="outline" size="sm" className="flex-shrink-0" onClick={() => navigate("/builder")} data-testid="button-try-builder">
                {t("home.tryNow", "Try it now")}
              </Button>
              <Button variant="ghost" size="icon" className="flex-shrink-0 text-muted-foreground" onClick={() => setShowBanner(false)} data-testid="button-close-banner">
                <X className="w-4 h-4" />
              </Button>
            </div>
          </Card>
        )}

        <div className="mt-10">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-foreground" data-testid="text-recent-apps">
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
                    <div className="w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0" style={{
                      background: "linear-gradient(135deg, hsl(192 85% 55% / 0.15), hsl(210 80% 50% / 0.15))",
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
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
  Activity,
  Sparkles,
  Globe,
  Puzzle,
  Server,
  CheckCircle2,
  Code2,
  Database,
  Play,
  ArrowRight,
  Loader2,
  Youtube,
  Image as ImageIcon,
  Monitor,
  ExternalLink,
  Layers,
  Palette,
  Rocket,
  Shield,
  Brain,
} from "lucide-react";

interface Project {
  name: string;
  template: string;
  fileCount: number;
  dirCount: number;
}

const YOUTUBE_VIDEOS = [
  {
    id: "dQw4w9WgXcQ",
    titleAr: "مقدمة عن الذكاء الاصطناعي",
    titleEn: "Introduction to AI",
    channel: "Infinity Platform",
  },
  {
    id: "jNQXAC9IVRw",
    titleAr: "بناء تطبيقات ذكية",
    titleEn: "Building Smart Apps",
    channel: "Infinity Dev",
  },
  {
    id: "9bZkp7q19f0",
    titleAr: "مستقبل البرمجة",
    titleEn: "Future of Programming",
    channel: "Tech Vision",
  },
  {
    id: "kJQP7kiw5Fk",
    titleAr: "تعلم الآلة للمبتدئين",
    titleEn: "ML for Beginners",
    channel: "AI Academy",
  },
];

const SHOWCASE_IMAGES = [
  {
    url: "https://images.unsplash.com/photo-1677442136019-21780ecad995?w=400&h=250&fit=crop",
    titleAr: "الذكاء الاصطناعي التوليدي",
    titleEn: "Generative AI",
    tag: "AI",
  },
  {
    url: "https://images.unsplash.com/photo-1555949963-aa79dcee981c?w=400&h=250&fit=crop",
    titleAr: "تطوير البرمجيات",
    titleEn: "Software Development",
    tag: "Code",
  },
  {
    url: "https://images.unsplash.com/photo-1518432031352-d6fc5c10da5a?w=400&h=250&fit=crop",
    titleAr: "الحوسبة السحابية",
    titleEn: "Cloud Computing",
    tag: "Cloud",
  },
  {
    url: "https://images.unsplash.com/photo-1550751827-4bd374c3f58b?w=400&h=250&fit=crop",
    titleAr: "أمن المعلومات",
    titleEn: "Cybersecurity",
    tag: "Security",
  },
  {
    url: "https://images.unsplash.com/photo-1620712943543-bcc4688e7485?w=400&h=250&fit=crop",
    titleAr: "شبكات عصبية",
    titleEn: "Neural Networks",
    tag: "ML",
  },
  {
    url: "https://images.unsplash.com/photo-1451187580459-43490279c0fa?w=400&h=250&fit=crop",
    titleAr: "تقنيات المستقبل",
    titleEn: "Future Tech",
    tag: "Innovation",
  },
];

const PLATFORM_FEATURES = [
  { icon: Brain, labelAr: "ICE Omega — المحرك المعرفي", labelEn: "ICE Omega — Cognitive Engine", color: "hsl(280,70%,55%)" },
  { icon: Rocket, labelAr: "Infinity Engine — محرك التنفيذ", labelEn: "Infinity Engine — Execution", color: "hsl(43,76%,50%)" },
  { icon: Sparkles, labelAr: "آيس — الواجهة الذكية", labelEn: "ICE — Smart Interface", color: "hsl(200,80%,50%)" },
  { icon: Shield, labelAr: "حوكمة وأمان متقدم", labelEn: "Advanced Governance & Security", color: "hsl(140,60%,45%)" },
  { icon: Layers, labelAr: "32 نموذج ذكاء مجاني", labelEn: "32 Free AI Models", color: "hsl(340,70%,55%)" },
  { icon: Palette, labelAr: "بناء تطبيقات بالذكاء", labelEn: "AI-Powered App Building", color: "hsl(25,85%,55%)" },
];

export default function HomePage() {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const [, navigate] = useLocation();
  const isRTL = i18n.language === "ar-SA" || document.documentElement.dir === "rtl";
  const isArabic = isRTL;
  const [prompt, setPrompt] = useState("");
  const [inputFocused, setInputFocused] = useState(false);
  const [activeVideo, setActiveVideo] = useState<string | null>(null);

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

  return (
    <div className="h-full overflow-y-auto overflow-x-hidden relative" dir={isRTL ? "rtl" : "ltr"}>
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div
          className="absolute rounded-full blur-[120px] opacity-[0.04] animate-pulse"
          style={{
            width: "500px", height: "500px", top: "-100px", left: "-100px",
            background: "radial-gradient(circle, hsl(43,76%,50%) 0%, transparent 70%)",
            animationDuration: "8s",
          }}
        />
        <div
          className="absolute rounded-full blur-[120px] opacity-[0.03] animate-pulse"
          style={{
            width: "400px", height: "400px", bottom: "0", right: "-50px",
            background: "radial-gradient(circle, hsl(200,80%,50%) 0%, transparent 70%)",
            animationDuration: "12s", animationDelay: "2s",
          }}
        />
      </div>

      <div className="max-w-7xl mx-auto px-3 sm:px-6 pt-4 sm:pt-6 pb-8 sm:pb-12 flex flex-col gap-5 sm:gap-7 relative z-10">

        <div className="flex items-center justify-between gap-4 pt-3 pb-1 flex-wrap">
          <div>
            <h1 className="text-lg sm:text-2xl font-bold text-foreground tracking-tight" data-testid="text-greeting">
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
                <Monitor className="w-3.5 h-3.5 text-[hsl(0,0%,35%)]" />
                <span className="text-xs text-[hsl(0,0%,40%)]">Universal Desktop View</span>
              </div>
            </div>
          </div>
          <Badge
            variant="outline"
            className="text-[10px] px-3 py-1 border-[hsl(43,76%,50%,0.3)] text-[hsl(43,76%,50%)] gap-1.5"
          >
            <Activity className="w-3 h-3" />
            Infinity Platform v3.0
          </Badge>
        </div>

        <button
          className="flex items-center gap-4 w-full p-4 sm:p-5 rounded-xl border border-[hsl(43,76%,50%,0.25)] text-start hover-elevate active-elevate-2 transition-all duration-200"
          style={{
            background: "linear-gradient(135deg, hsl(0,0%,5%) 0%, hsl(43,76%,50%,0.04) 100%)",
            boxShadow: "0 0 30px -5px hsla(43,76%,50%,0.1)",
          }}
          onClick={() => navigate("/agent")}
          data-testid="button-ice-main"
        >
          <div
            className="w-12 h-12 sm:w-14 sm:h-14 rounded-xl flex items-center justify-center shrink-0"
            style={{ background: "hsl(43,76%,50%,0.12)", border: "1px solid hsla(43,76%,50%,0.2)" }}
          >
            <Sparkles className="w-6 h-6 sm:w-7 sm:h-7 text-[hsl(43,76%,50%)]" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <span className="text-base sm:text-lg font-bold text-[hsl(43,76%,50%)]" data-testid="text-ice-name">
                {t("agent.title", "ICE")}
              </span>
              <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            </div>
            <span className="text-xs sm:text-sm text-[hsl(0,0%,50%)] block" data-testid="text-ice-desc">
              {isArabic
                ? "مرحباً يا ملكي! أنا آيس — مهندسة البرمجيات الخاصة بك."
                : "Hello my King! I am ICE — your personal software engineer."}
            </span>
          </div>
          <ArrowRight className="w-5 h-5 text-[hsl(43,76%,50%,0.5)] shrink-0" />
        </button>

        <div
          className="rounded-xl overflow-hidden border transition-shadow duration-300"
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

        <div>
          <div className="flex items-center gap-2.5 mb-3">
            <Cpu className="w-4.5 h-4.5 text-[hsl(43,76%,50%)]" />
            <h2 className="text-sm font-semibold text-foreground">
              {isArabic ? "قدرات المنصة" : "Platform Capabilities"}
            </h2>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
            {PLATFORM_FEATURES.map((feat, i) => (
              <div
                key={i}
                className="flex flex-col items-center gap-2 p-3 sm:p-4 rounded-xl border border-[hsl(0,0%,12%)] hover-elevate transition-all duration-200"
                style={{ background: "hsl(0,0%,4%)" }}
                data-testid={`feature-card-${i}`}
              >
                <div
                  className="w-10 h-10 rounded-lg flex items-center justify-center"
                  style={{ background: `${feat.color}15`, border: `1px solid ${feat.color}30` }}
                >
                  <feat.icon className="w-5 h-5" style={{ color: feat.color }} />
                </div>
                <span className="text-[10px] sm:text-[11px] text-center text-[hsl(0,0%,55%)] leading-tight">
                  {isArabic ? feat.labelAr : feat.labelEn}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between gap-2 mb-3 flex-wrap">
            <div className="flex items-center gap-2.5">
              <Youtube className="w-4.5 h-4.5 text-red-500" />
              <h2 className="text-sm font-semibold text-foreground">
                {isArabic ? "مقاطع فيديو" : "Video Content"}
              </h2>
            </div>
          </div>

          {activeVideo && (
            <div className="mb-4 rounded-xl overflow-hidden border border-[hsl(0,0%,15%)]" style={{ background: "hsl(0,0%,2%)" }}>
              <div className="relative w-full" style={{ paddingBottom: "56.25%" }}>
                <iframe
                  className="absolute inset-0 w-full h-full"
                  src={`https://www.youtube.com/embed/${activeVideo}?autoplay=1`}
                  title="YouTube video"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  data-testid="youtube-player"
                />
              </div>
              <div className="flex items-center justify-between px-4 py-2.5 border-t border-[hsl(0,0%,12%)]">
                <span className="text-xs text-[hsl(0,0%,50%)]">
                  {isArabic ? "جارٍ التشغيل..." : "Now playing..."}
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-xs text-[hsl(0,0%,40%)]"
                  onClick={() => setActiveVideo(null)}
                  data-testid="button-close-video"
                >
                  {isArabic ? "إغلاق" : "Close"}
                </Button>
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {YOUTUBE_VIDEOS.map((video) => (
              <button
                key={video.id}
                className="group rounded-xl overflow-hidden border border-[hsl(0,0%,12%)] hover-elevate transition-all duration-200 text-start"
                style={{ background: "hsl(0,0%,4%)" }}
                onClick={() => setActiveVideo(video.id)}
                data-testid={`video-card-${video.id}`}
              >
                <div className="relative">
                  <img
                    src={`https://img.youtube.com/vi/${video.id}/mqdefault.jpg`}
                    alt={isArabic ? video.titleAr : video.titleEn}
                    className="w-full aspect-video object-cover"
                    loading="lazy"
                  />
                  <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                    <div className="w-10 h-10 rounded-full bg-red-600 flex items-center justify-center">
                      <Play className="w-5 h-5 text-white fill-white" />
                    </div>
                  </div>
                </div>
                <div className="p-2.5">
                  <p className="text-[11px] font-medium text-foreground/80 truncate">
                    {isArabic ? video.titleAr : video.titleEn}
                  </p>
                  <p className="text-[10px] text-[hsl(0,0%,35%)] mt-0.5">{video.channel}</p>
                </div>
              </button>
            ))}
          </div>
        </div>

        <div>
          <div className="flex items-center gap-2.5 mb-3">
            <ImageIcon className="w-4.5 h-4.5 text-[hsl(200,80%,50%)]" />
            <h2 className="text-sm font-semibold text-foreground">
              {isArabic ? "معرض التقنية" : "Tech Gallery"}
            </h2>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
            {SHOWCASE_IMAGES.map((img, i) => (
              <div
                key={i}
                className="group relative rounded-xl overflow-hidden border border-[hsl(0,0%,12%)] hover-elevate transition-all duration-200"
                data-testid={`gallery-image-${i}`}
              >
                <img
                  src={img.url}
                  alt={isArabic ? img.titleAr : img.titleEn}
                  className="w-full aspect-[4/3] object-cover transition-transform duration-300 group-hover:scale-105"
                  loading="lazy"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex items-end p-2.5">
                  <div>
                    <Badge className="text-[9px] px-1.5 py-0 h-4 bg-[hsl(43,76%,50%)] text-black mb-1">
                      {img.tag}
                    </Badge>
                    <p className="text-[10px] text-white font-medium">
                      {isArabic ? img.titleAr : img.titleEn}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2">
            <div className="flex items-center justify-between gap-2 mb-3 flex-wrap">
              <div className="flex items-center gap-2.5">
                <FolderOpen className="w-4.5 h-4.5 text-[hsl(43,76%,50%)]" />
                <h2 className="text-sm font-semibold text-foreground" data-testid="text-recent-apps">
                  {t("home.recentApps")}
                </h2>
              </div>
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
                  <Skeleton key={i} className="h-20 rounded-xl" />
                ))}
              </div>
            ) : recentProjects.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {recentProjects.map((project) => (
                  <button
                    key={project.name}
                    className="p-4 rounded-xl border border-[hsl(0,0%,12%)] text-start hover-elevate group transition-all duration-200"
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
              <div className="rounded-xl border border-[hsl(0,0%,12%)] p-6 text-center" style={{ background: "hsl(0,0%,3%)" }}>
                <Terminal className="w-6 h-6 text-[hsl(0,0%,18%)] mx-auto mb-2" />
                <p className="text-sm text-[hsl(0,0%,30%)]">
                  {t("home.noApps")}
                </p>
              </div>
            )}
          </div>

          <div className="flex flex-col gap-3">
            <div
              className="rounded-xl border border-[hsl(0,0%,12%)] p-4 space-y-3"
              style={{
                background: "hsl(0,0%,4%)",
                boxShadow: "0 0 30px -5px hsla(43,76%,50%,0.04)",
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
                  <span className="text-xs text-[hsl(0,0%,40%)]">{t("home.apiCost", "API Cost")}</span>
                  <span className="text-xs text-emerald-500 font-mono font-bold">$0</span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2.5">
              {[
                { icon: Cpu, label: t("home.quickEngine"), path: "/infinity-engine", testId: "button-quick-action-1", desc: t("home.quickEngineDesc", "Engine") },
                { icon: FolderOpen, label: t("home.quickProjects"), path: "/projects", testId: "button-quick-action-2", desc: t("home.quickProjectsDesc", "Projects") },
                { icon: Globe, label: isArabic ? "المستعرض" : "Browser", path: "/integrations", testId: "button-quick-action-3", desc: isArabic ? "التكاملات والخدمات" : "Integrations & Services" },
              ].map((item) => (
                <button
                  key={item.path}
                  className="flex items-center gap-3.5 p-3.5 rounded-xl border border-[hsl(0,0%,12%)] text-start hover-elevate active-elevate-2 transition-colors"
                  style={{ background: "hsl(0,0%,4%)" }}
                  onClick={() => navigate(item.path)}
                  data-testid={item.testId}
                >
                  <div
                    className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0"
                    style={{ background: "hsl(43,76%,50%,0.08)", border: "1px solid hsla(43,76%,50%,0.1)" }}
                  >
                    <item.icon className="w-4.5 h-4.5 text-[hsl(38,65%,42%)]" />
                  </div>
                  <div className="min-w-0">
                    <span className="text-sm font-medium text-foreground/85 block truncate">{item.label}</span>
                    <span className="text-[10px] text-[hsl(0,0%,35%)] block truncate">{item.desc}</span>
                  </div>
                  <ChevronRight className="w-4 h-4 text-[hsl(0,0%,25%)] ms-auto shrink-0" />
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="text-center py-3">
          <p className="text-[10px] text-[hsl(0,0%,20%)] font-mono">
            Infinity Platform™ v3.0 · Absolute Compass™ · Groq Orpheus TTS
          </p>
        </div>
      </div>
    </div>
  );
}

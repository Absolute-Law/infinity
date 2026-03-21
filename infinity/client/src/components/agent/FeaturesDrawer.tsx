import { useTranslation } from "react-i18next";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  Mic,
  MicOff,
  Cpu,
  Eye,
  Sparkles,
  Terminal,
  Brain,
  BookOpen,
  Lightbulb,
  Code2,
  FolderOpen,
  Globe,
  Package,
  LayoutDashboard,
  BarChart3,
  ScrollText,
  AlertTriangle,
  Activity,
  Clock,
  Settings2,
  ShieldCheck,
  Shield,
  Puzzle,
  UserCog,
  Volume2,
  VolumeX,
  Palette,
} from "lucide-react";
import { useTheme, COLOR_THEMES } from "@/components/theme-provider";
import type { AgentModel } from "./AgentToolbar";

interface EntityControls {
  isTtsEnabled: boolean;
  toggleTts: () => void;
  isMicOn: boolean;
  toggleMic: () => void;
  selectedVoiceId: string | null;
  setSelectedVoiceId: (id: string) => void;
  availableVoices: { id: string; name: string; lang: string }[];
}

interface FeaturesDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  navigate: (path: string) => void;
  models: AgentModel[] | undefined;
  selectedModel: string;
  setSelectedModel: (model: string) => void;
  entity: EntityControls;
}

export function FeaturesDrawer({
  open,
  onOpenChange,
  navigate,
  models,
  selectedModel,
  setSelectedModel,
  entity,
}: FeaturesDrawerProps) {
  const { t, i18n } = useTranslation();
  const colorThemeActions = useTheme();

  const sections = [
    {
      titleAr: "إنشاء",
      titleEn: "Create",
      icon: Sparkles,
      items: [
        { labelAr: "بناء تطبيق", labelEn: "App Builder", path: "/builder", icon: Sparkles },
        { labelAr: "طرفية", labelEn: "Terminal", path: "/terminal", icon: Terminal },
        { labelAr: "محرك إنفينتي", labelEn: "Infinity Engine", path: "/infinity-engine", icon: Brain },
        { labelAr: "قاعدة المعرفة", labelEn: "Knowledge Base", path: "/knowledge-base", icon: BookOpen },
        { labelAr: "اختراعات", labelEn: "Inventions", path: "/inventions", icon: Lightbulb },
      ],
    },
    {
      titleAr: "بناء",
      titleEn: "Build",
      icon: Code2,
      items: [
        { labelAr: "مشاريع", labelEn: "Projects", path: "/projects", icon: FolderOpen },
        { labelAr: "منشورة", labelEn: "Published", path: "/published", icon: Globe },
        { labelAr: "أطر عمل", labelEn: "Frameworks", path: "/frameworks", icon: Code2 },
        { labelAr: "معرض", labelEn: "Showcase", path: "/showcase", icon: Lightbulb },
        { labelAr: "إضافات", labelEn: "Plugins", path: "/plugins", icon: Package },
      ],
    },
    {
      titleAr: "مراقبة",
      titleEn: "Monitor",
      icon: LayoutDashboard,
      items: [
        { labelAr: "مركز القيادة", labelEn: "Command Center", path: "/dashboard", icon: LayoutDashboard },
        { labelAr: "تحليلات", labelEn: "Analytics", path: "/analytics", icon: BarChart3 },
        { labelAr: "لوحة AI", labelEn: "AI Dashboard", path: "/ai-dashboard", icon: Cpu },
        { labelAr: "سجلات", labelEn: "Audit Logs", path: "/audit-logs", icon: ScrollText },
        { labelAr: "حوادث", labelEn: "Incidents", path: "/incidents", icon: AlertTriangle },
        { labelAr: "ذاكرة", labelEn: "Memory", path: "/memory", icon: Activity },
        { labelAr: "مهام مجدولة", labelEn: "Scheduled Tasks", path: "/scheduled-tasks", icon: Clock },
      ],
    },
    {
      titleAr: "تحكم",
      titleEn: "Control",
      icon: Settings2,
      items: [
        { labelAr: "إعدادات", labelEn: "Settings", path: "/settings", icon: Settings2 },
        { labelAr: "سياسات", labelEn: "Policies", path: "/policies", icon: ShieldCheck },
        { labelAr: "صلاحيات", labelEn: "Authority", path: "/authority", icon: Shield },
        { labelAr: "تكاملات", labelEn: "Integrations", path: "/integrations", icon: Puzzle },
        { labelAr: "إدارة", labelEn: "Admin", path: "/admin", icon: UserCog },
        { labelAr: "استخدام", labelEn: "Usage", path: "/usage", icon: BarChart3 },
      ],
    },
  ];

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-80 sm:w-96 p-0 overflow-hidden">
        <SheetHeader className="p-4 border-b border-border">
          <SheetTitle className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-primary" />
            {t("agent.allFeatures", "All Features")}
          </SheetTitle>
        </SheetHeader>
        <ScrollArea className="h-[calc(100%-65px)]">
          <div className="p-3 space-y-4">
            {sections.map((section) => (
              <div key={section.titleEn} data-testid={`features-section-${section.titleEn.toLowerCase()}`}>
                <div className="flex items-center gap-2 px-2 py-1.5 mb-1">
                  <section.icon className="w-3.5 h-3.5 text-primary" />
                  <span className="text-[11px] font-bold uppercase tracking-wider text-primary">
                    {t(`nav.${section.titleEn.toLowerCase()}`, i18n.language === "ar-SA" ? section.titleAr : section.titleEn)}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-1">
                  {section.items.map((item) => (
                    <button
                      key={item.path}
                      onClick={() => {
                        onOpenChange(false);
                        navigate(item.path);
                      }}
                      className="flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm transition-all hover:bg-primary/10 group text-start"
                      data-testid={`feature-item-${item.path.slice(1)}`}
                    >
                      <item.icon className="w-4 h-4 text-muted-foreground group-hover:text-primary transition-colors shrink-0" />
                      <span className="text-xs text-muted-foreground group-hover:text-foreground transition-colors truncate">
                        {i18n.language === "ar-SA" ? item.labelAr : item.labelEn}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            ))}

            <div data-testid="features-section-models">
              <div className="flex items-center gap-2 px-2 py-1.5 mb-1">
                <Cpu className="w-3.5 h-3.5 text-primary" />
                <span className="text-[11px] font-bold uppercase tracking-wider text-primary">
                  {t("agent.availableModels", "Available Models")}
                </span>
              </div>
              <div className="space-y-1 px-1">
                {models?.map((m) => (
                  <button
                    key={m.id}
                    onClick={() => {
                      setSelectedModel(m.id);
                      onOpenChange(false);
                    }}
                    className={`flex items-center gap-2 w-full rounded-lg px-3 py-2 text-xs transition-all hover:bg-primary/10 ${
                      selectedModel === m.id ? "bg-primary/15 border border-primary/20" : ""
                    }`}
                    data-testid={`feature-model-${m.id}`}
                  >
                    <Cpu className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                    <span className="truncate flex-1 text-start">{m.name}</span>
                    {m.vision && <Eye className="w-3 h-3 text-blue-400 shrink-0" />}
                    <Badge variant="outline" className="text-[9px] px-1 py-0 shrink-0 no-default-hover-elevate no-default-active-elevate">
                      {m.provider}
                    </Badge>
                  </button>
                ))}
              </div>
            </div>

            <div data-testid="features-section-voice">
              <div className="flex items-center gap-2 px-2 py-1.5 mb-1">
                <Volume2 className="w-3.5 h-3.5 text-primary" />
                <span className="text-[11px] font-bold uppercase tracking-wider text-primary">
                  {t("agent.voiceControl", "Voice Control")}
                </span>
              </div>
              <div className="space-y-1 px-1">
                <button
                  onClick={() => entity.toggleTts()}
                  className={`flex items-center gap-2 w-full rounded-lg px-3 py-2.5 text-xs transition-all ${
                    entity.isTtsEnabled ? "bg-primary/15 border border-primary/20" : "hover:bg-muted"
                  }`}
                  data-testid="feature-toggle-tts"
                >
                  {entity.isTtsEnabled ? <Volume2 className="w-4 h-4 text-primary" /> : <VolumeX className="w-4 h-4 text-muted-foreground" />}
                  <span>{t("agent.ttsVoice", "Voice Output")}</span>
                  <Badge variant={entity.isTtsEnabled ? "default" : "outline"} className="text-[9px] px-1.5 py-0 ms-auto no-default-hover-elevate no-default-active-elevate">
                    {entity.isTtsEnabled ? t("common.on", "ON") : t("common.off", "OFF")}
                  </Badge>
                </button>

                {entity.isTtsEnabled && entity.availableVoices.length > 0 && (
                  <div className="px-2 py-1">
                    <Select value={entity.selectedVoiceId || "noura"} onValueChange={(v) => entity.setSelectedVoiceId(v)}>
                      <SelectTrigger className="w-full text-[11px] h-8 border-primary/20" data-testid="select-tts-voice">
                        <Volume2 className="w-3 h-3 shrink-0 text-primary" />
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {entity.availableVoices.map((v) => (
                          <SelectItem key={v.id} value={v.id}>
                            <span className="text-xs">{v.name} ({v.lang})</span>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}

                <button
                  onClick={() => entity.toggleMic()}
                  className={`flex items-center gap-2 w-full rounded-lg px-3 py-2.5 text-xs transition-all ${
                    entity.isMicOn ? "bg-primary/15 border border-primary/20" : "hover:bg-muted"
                  }`}
                  data-testid="feature-toggle-mic"
                >
                  {entity.isMicOn ? <Mic className="w-4 h-4 text-primary" /> : <MicOff className="w-4 h-4 text-muted-foreground" />}
                  <span>{t("agent.voiceInput", "Voice Input")}</span>
                  <Badge variant={entity.isMicOn ? "default" : "outline"} className="text-[9px] px-1.5 py-0 ms-auto no-default-hover-elevate no-default-active-elevate">
                    {entity.isMicOn ? t("common.on", "ON") : t("common.off", "OFF")}
                  </Badge>
                </button>
              </div>
            </div>

            <div data-testid="features-section-themes">
              <div className="flex items-center gap-2 px-2 py-1.5 mb-1">
                <Palette className="w-3.5 h-3.5 text-primary" />
                <span className="text-[11px] font-bold uppercase tracking-wider text-primary">
                  {t("agent.themes", "Themes")}
                </span>
              </div>
              <div className="grid grid-cols-4 gap-1.5 px-2">
                {COLOR_THEMES.map((ct) => (
                  <button
                    key={ct.id}
                    onClick={() => colorThemeActions.setColorTheme(ct.id)}
                    className={`flex flex-col items-center gap-1 rounded-lg p-2 transition-all ${
                      colorThemeActions.colorTheme === ct.id
                        ? "bg-primary/15 border border-primary/30 ring-1 ring-primary/20"
                        : "hover:bg-muted border border-transparent"
                    }`}
                    data-testid={`theme-select-${ct.id}`}
                  >
                    <div
                      className="w-6 h-6 rounded-full border-2"
                      style={{
                        background: ct.preview,
                        borderColor: colorThemeActions.colorTheme === ct.id ? ct.preview : "transparent",
                        boxShadow: colorThemeActions.colorTheme === ct.id ? `0 0 8px ${ct.preview}40` : "none",
                      }}
                    />
                    <span className="text-[9px] text-muted-foreground">{ct.nameAr}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </ScrollArea>
      </SheetContent>
    </Sheet>
  );
}

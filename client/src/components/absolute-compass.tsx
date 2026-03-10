import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { useTranslation } from "react-i18next";
import {
  Compass,
  X,
  Sparkles,
  Terminal,
  Brain,
  BookOpen,
  Puzzle,
  FolderOpen,
  Globe,
  Code2,
  Lightbulb,
  Package,
  LayoutDashboard,
  BarChart3,
  Cpu,
  ScrollText,
  AlertTriangle,
  Settings,
  ShieldCheck,
  Shield,
  UserCog,
  Mic,
  Activity,
  Clock,
  RefreshCw,
  type LucideIcon,
} from "lucide-react";

interface CompassItem {
  id: string;
  labelAr: string;
  labelEn: string;
  path: string;
  icon: LucideIcon;
}

interface CompassDirection {
  labelAr: string;
  labelEn: string;
  items: CompassItem[];
}

const DIRECTIONS: Record<string, CompassDirection> = {
  north: {
    labelAr: "إنشاء",
    labelEn: "Create",
    items: [
      { id: "builder", labelAr: "بناء تطبيق", labelEn: "App Builder", path: "/builder", icon: Sparkles },
      { id: "terminal", labelAr: "طرفية", labelEn: "Terminal", path: "/terminal", icon: Terminal },
      { id: "infinity-engine", labelAr: "محرك إنفينتي", labelEn: "Infinity Engine", path: "/infinity-engine", icon: Brain },
      { id: "knowledge-base", labelAr: "قاعدة المعرفة", labelEn: "Knowledge Base", path: "/knowledge-base", icon: BookOpen },
      { id: "inventions", labelAr: "اختراعات", labelEn: "Inventions", path: "/inventions", icon: Lightbulb },
      { id: "voice", labelAr: "صوتي", labelEn: "Voice", path: "/voice", icon: Mic },
      { id: "app-converter", labelAr: "محوّل التطبيقات", labelEn: "App Converter", path: "/app-converter", icon: RefreshCw },
    ],
  },
  east: {
    labelAr: "بناء",
    labelEn: "Build",
    items: [
      { id: "projects", labelAr: "مشاريع", labelEn: "Projects", path: "/projects", icon: FolderOpen },
      { id: "published", labelAr: "منشورة", labelEn: "Published", path: "/published", icon: Globe },
      { id: "frameworks", labelAr: "أطر عمل", labelEn: "Frameworks", path: "/frameworks", icon: Code2 },
      { id: "showcase", labelAr: "معرض", labelEn: "Showcase", path: "/showcase", icon: Lightbulb },
      { id: "plugins", labelAr: "إضافات", labelEn: "Plugins", path: "/plugins", icon: Package },
    ],
  },
  south: {
    labelAr: "مراقبة",
    labelEn: "Monitor",
    items: [
      { id: "dashboard", labelAr: "مركز القيادة", labelEn: "Command Center", path: "/dashboard", icon: LayoutDashboard },
      { id: "analytics", labelAr: "تحليلات", labelEn: "Analytics", path: "/analytics", icon: BarChart3 },
      { id: "ai-dashboard", labelAr: "لوحة AI", labelEn: "AI Dashboard", path: "/ai-dashboard", icon: Cpu },
      { id: "audit", labelAr: "سجلات", labelEn: "Audit Logs", path: "/audit", icon: ScrollText },
      { id: "incidents", labelAr: "حوادث", labelEn: "Incidents", path: "/incidents", icon: AlertTriangle },
      { id: "memory", labelAr: "ذاكرة", labelEn: "Memory", path: "/memory", icon: Activity },
      { id: "scheduled-tasks", labelAr: "مهام مجدولة", labelEn: "Scheduled Tasks", path: "/scheduled-tasks", icon: Clock },
    ],
  },
  west: {
    labelAr: "تحكم",
    labelEn: "Control",
    items: [
      { id: "settings", labelAr: "إعدادات", labelEn: "Settings", path: "/settings", icon: Settings },
      { id: "policies", labelAr: "سياسات", labelEn: "Policies", path: "/policies", icon: ShieldCheck },
      { id: "authority", labelAr: "صلاحيات", labelEn: "Authority", path: "/authority", icon: Shield },
      { id: "integrations", labelAr: "تكاملات", labelEn: "Integrations", path: "/integrations", icon: Puzzle },
      { id: "admin", labelAr: "إدارة", labelEn: "Admin", path: "/admin", icon: UserCog },
      { id: "usage", labelAr: "استخدام", labelEn: "Usage", path: "/usage", icon: BarChart3 },
    ],
  },
};

const PANEL_TITLES: Record<string, { ar: string; en: string }> = {};
Object.values(DIRECTIONS).forEach((dir) => {
  dir.items.forEach((item) => {
    PANEL_TITLES[item.path] = { ar: item.labelAr, en: item.labelEn };
  });
});

const EXTRA_TITLES: Record<string, { ar: string; en: string }> = {
  "/upgrades": { ar: "التطور", en: "Upgrades" },
  "/task": { ar: "تفاصيل المهمة", en: "Task Details" },
};

export function getPanelTitle(path: string, lang: string): string {
  const entry = PANEL_TITLES[path];
  if (entry) return lang === "ar-SA" ? entry.ar : entry.en;
  for (const [prefix, titles] of Object.entries(EXTRA_TITLES)) {
    if (path.startsWith(prefix)) return lang === "ar-SA" ? titles.ar : titles.en;
  }
  return lang === "ar-SA" ? "نافذة" : "Window";
}

function DirectionSection({
  direction,
  data,
  onItemClick,
  isArabic,
}: {
  direction: string;
  data: CompassDirection;
  onItemClick: (path: string) => void;
  isArabic: boolean;
}) {
  const dirLabels: Record<string, string> = isArabic
    ? { north: "شمال ↑", east: "→ شرق", south: "↓ جنوب", west: "غرب ←" }
    : { north: "↑ North", east: "East →", south: "↓ South", west: "← West" };

  return (
    <div
      className="flex flex-col items-center justify-center gap-2 p-3 sm:p-4"
      data-testid={`compass-direction-${direction}`}
    >
      <span
        className="text-[11px] sm:text-xs font-bold uppercase tracking-wider mb-1"
        style={{ color: "hsl(43,76%,50%)" }}
      >
        {dirLabels[direction]} · {isArabic ? data.labelAr : data.labelEn}
      </span>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 sm:gap-2 w-full max-w-xs">
        {data.items.map((item) => (
          <button
            key={item.id}
            onClick={() => onItemClick(item.path)}
            className="flex flex-col items-center gap-1 p-2 sm:p-3 rounded-lg transition-all duration-200 hover:scale-105 active:scale-95 group"
            style={{
              background: "hsla(0,0%,100%,0.04)",
              border: "1px solid hsla(43,76%,50%,0.1)",
            }}
            data-testid={`compass-item-${item.id}`}
          >
            <item.icon className="w-4 h-4 sm:w-5 sm:h-5 text-[hsl(0,0%,50%)] group-hover:text-[hsl(43,76%,50%)] transition-colors" />
            <span className="text-[10px] sm:text-[11px] text-[hsl(0,0%,50%)] group-hover:text-[hsl(0,0%,80%)] transition-colors text-center leading-tight">
              {isArabic ? item.labelAr : item.labelEn}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

export function AbsoluteCompass() {
  const [isOpen, setIsOpen] = useState(false);
  const [, navigate] = useLocation();
  const { i18n } = useTranslation();
  const isArabic = i18n.language === "ar-SA";

  useEffect(() => {
    if (!isOpen) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsOpen(false);
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [isOpen]);

  const handleItemClick = (path: string) => {
    setIsOpen(false);
    navigate(path);
  };

  const handleCenter = () => {
    setIsOpen(false);
    navigate("/");
  };

  return (
    <>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="fixed bottom-4 end-4 z-[60] w-10 h-10 sm:w-11 sm:h-11 rounded-full flex items-center justify-center transition-all duration-300 hover:scale-110 active:scale-95"
        style={{
          background: isOpen
            ? "hsla(0,0%,12%,0.85)"
            : "hsla(43,76%,50%,0.2)",
          backdropFilter: "blur(12px)",
          boxShadow: isOpen
            ? "0 0 15px -5px hsla(0,0%,100%,0.1)"
            : "0 0 20px -5px hsla(43,76%,50%,0.25)",
          border: `1.5px solid ${isOpen ? "hsla(0,0%,30%,0.4)" : "hsla(43,76%,50%,0.35)"}`,
        }}
        data-testid="button-compass"
      >
        {isOpen ? (
          <X className="w-4 h-4 sm:w-5 sm:h-5 text-[hsl(0,0%,60%)]" />
        ) : (
          <Compass className="w-4 h-4 sm:w-5 sm:h-5 text-primary" />
        )}
      </button>

      {isOpen && (
        <div
          className="fixed inset-0 z-[55] flex items-center justify-center"
          style={{
            background: "rgba(0,0,0,0.92)",
            backdropFilter: "blur(20px)",
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsOpen(false);
          }}
          data-testid="compass-overlay"
        >
          <div className="w-full h-full max-w-4xl max-h-[85vh] flex flex-col items-center justify-center p-2 sm:p-4 overflow-y-auto">
            <div className="grid grid-cols-3 grid-rows-3 gap-1 sm:gap-2 w-full flex-1 min-h-0">
              <div />

              <div className="flex items-end justify-center">
                <DirectionSection
                  direction="north"
                  data={DIRECTIONS.north}
                  onItemClick={handleItemClick}
                  isArabic={isArabic}
                />
              </div>

              <div />

              <div className="flex items-center justify-end">
                <DirectionSection
                  direction="west"
                  data={DIRECTIONS.west}
                  onItemClick={handleItemClick}
                  isArabic={isArabic}
                />
              </div>

              <div className="flex items-center justify-center">
                <button
                  onClick={handleCenter}
                  className="w-20 h-20 sm:w-24 sm:h-24 rounded-full flex flex-col items-center justify-center gap-1.5 transition-all duration-300 hover:scale-110 active:scale-95"
                  style={{
                    background: "radial-gradient(circle, hsla(43,76%,50%,0.2) 0%, hsla(43,76%,50%,0.05) 70%)",
                    border: "2px solid hsla(43,76%,50%,0.4)",
                    boxShadow: "0 0 40px -5px hsla(43,76%,50%,0.3), inset 0 0 30px -10px hsla(43,76%,50%,0.15)",
                  }}
                  data-testid="compass-center-ice"
                >
                  <Sparkles className="w-7 h-7 sm:w-8 sm:h-8 text-[hsl(43,76%,50%)]" />
                  <span className="text-[11px] sm:text-xs font-bold text-[hsl(43,76%,50%)]">
                    {isArabic ? "آيس" : "ICE"}
                  </span>
                </button>
              </div>

              <div className="flex items-center justify-start">
                <DirectionSection
                  direction="east"
                  data={DIRECTIONS.east}
                  onItemClick={handleItemClick}
                  isArabic={isArabic}
                />
              </div>

              <div />

              <div className="flex items-start justify-center">
                <DirectionSection
                  direction="south"
                  data={DIRECTIONS.south}
                  onItemClick={handleItemClick}
                  isArabic={isArabic}
                />
              </div>

              <div />
            </div>

            <div className="mt-2 sm:mt-4 text-center">
              <p className="text-[10px] sm:text-[11px] text-[hsl(0,0%,30%)] font-mono">
                Absolute Compass™ · Infinity Platform v3.0
              </p>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

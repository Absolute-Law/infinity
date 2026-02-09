import { useTranslation } from "react-i18next";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Sparkles,
  Shield,
  Globe,
  Mic,
  Terminal,
  Brain,
  Cpu,
  FolderOpen,
  Users,
  Lock,
  FileCode,
  Zap,
} from "lucide-react";

interface ChangelogEntry {
  date: string;
  titleKey: string;
  titleFallback: string;
  descKey: string;
  descFallback: string;
  type: "feature" | "security" | "upgrade" | "fix";
  icon: React.ElementType;
}

const changelog: ChangelogEntry[] = [
  {
    date: "2026-02-09",
    titleKey: "changelog.landingRedesign",
    titleFallback: "Landing Page Redesign",
    descKey: "changelog.landingRedesignDesc",
    descFallback: "Star animation that morphs into ICE text, pastel gradient background, strengthened shell command safety with regex patterns, SQL safety improvements, voice/camera cleanup on unmount.",
    type: "feature",
    icon: Sparkles,
  },
  {
    date: "2026-02-09",
    titleKey: "changelog.omnipotentUpgrade",
    titleFallback: "Omnipotent AI Upgrade — 24 Tools",
    descKey: "changelog.omnipotentUpgradeDesc",
    descFallback: "Expanded from 10 to 24 tools: web_fetch, http_request, run_sql, edit_file, delete_path, move_rename, copy_path, download_file, install_packages, run_javascript, run_python, file_info, find_files. Voice input with speech recognition. Per-user project isolation. All-language code support.",
    type: "upgrade",
    icon: Zap,
  },
  {
    date: "2026-02-09",
    titleKey: "changelog.freeModels",
    titleFallback: "Free Models + Project Builder",
    descKey: "changelog.freeModelsDesc",
    descFallback: "Replaced all paid models with 15 free models (DeepSeek R1/V3, GPT-OSS, Qwen3 Coder, NVIDIA Nemotron, Llama, GLM, Gemma). Added project creation, packaging, and listing tools. Projects page with file browser and ZIP download.",
    type: "feature",
    icon: FolderOpen,
  },
  {
    date: "2026-02-09",
    titleKey: "changelog.analytics",
    titleFallback: "User Analytics System",
    descKey: "changelog.analyticsDesc",
    descFallback: "Tracks user count, locations (country/city), locale/timezone auto-detection, login count, and interests. Analytics dashboard with breakdown charts and user list.",
    type: "feature",
    icon: Users,
  },
  {
    date: "2026-02-09",
    titleKey: "changelog.auth",
    titleFallback: "Multi-User Authentication",
    descKey: "changelog.authDesc",
    descFallback: "Replit Auth (OIDC) with Google, GitHub, email/password support. Landing page for logged-out users. User profile display. Per-user data isolation for conversations. Ownership verification on all routes.",
    type: "security",
    icon: Lock,
  },
  {
    date: "2026-02-09",
    titleKey: "changelog.avatar",
    titleFallback: "Animated Widget Avatar + PWA",
    descKey: "changelog.avatarDesc",
    descFallback: "SVG-based animated mascot with state-based animations (idle, thinking, processing, success, error, listening). Time-of-day color themes. PWA support for app installation on devices.",
    type: "feature",
    icon: Cpu,
  },
  {
    date: "2026-02-09",
    titleKey: "changelog.agentTools",
    titleFallback: "Autonomous AI Entity",
    descKey: "changelog.agentToolsDesc",
    descFallback: "7-tool execution framework (shell, file ops, code analysis, search, system info). Multi-turn tool-calling loop via OpenRouter. SSE streaming with typed events. Safety constraints with blocked commands and path traversal protection.",
    type: "upgrade",
    icon: Terminal,
  },
  {
    date: "2026-02-09",
    titleKey: "changelog.bilingual",
    titleFallback: "Bilingual Arabic/English",
    descKey: "changelog.bilingualDesc",
    descFallback: "Full i18n with Arabic/English support and automatic RTL layout switching. Voice Console, Authority Console, Upgrade Console, Memory Console. Settings page. 4 new database tables.",
    type: "feature",
    icon: Globe,
  },
  {
    date: "2026-02-09",
    titleKey: "changelog.twoPhase",
    titleFallback: "Production-Grade Security",
    descKey: "changelog.twoPhaseDesc",
    descFallback: "Two-phase approval workflow (plan → approve → execute). HMAC-SHA256 signed execution tokens with nonce-based replay protection. Drift detection. Incident tracking. Evidence export. Risk scoring 0-100.",
    type: "security",
    icon: Shield,
  },
  {
    date: "2026-02-09",
    titleKey: "changelog.initial",
    titleFallback: "Initial MVP",
    descKey: "changelog.initialDesc",
    descFallback: "Full task lifecycle (pending → planning → planned → confirming → executing → completed/failed). Audit logging. Policy engine with allowlist/denylist/classifier rules.",
    type: "feature",
    icon: FileCode,
  },
];

const typeBadgeVariant: Record<string, string> = {
  feature: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
  security: "bg-red-500/10 text-red-700 dark:text-red-400",
  upgrade: "bg-blue-500/10 text-blue-700 dark:text-blue-400",
  fix: "bg-amber-500/10 text-amber-700 dark:text-amber-400",
};

const typeLabels: Record<string, { en: string; ar: string }> = {
  feature: { en: "Feature", ar: "ميزة" },
  security: { en: "Security", ar: "أمان" },
  upgrade: { en: "Upgrade", ar: "ترقية" },
  fix: { en: "Fix", ar: "إصلاح" },
};

export default function Changelog() {
  const { t, i18n } = useTranslation();
  const isAr = i18n.language === "ar-SA";

  return (
    <div className="h-full overflow-y-auto">
      <div className="max-w-3xl mx-auto p-6 space-y-6">
        <div>
          <h1 className="text-2xl font-bold" data-testid="text-changelog-title">
            {t("changelog.title", "Changelog")}
          </h1>
          <p className="text-sm text-muted-foreground mt-1" data-testid="text-changelog-subtitle">
            {t("changelog.subtitle", "History of updates and improvements")}
          </p>
        </div>

        <div className="relative">
          <div className="absolute top-0 bottom-0 start-[19px] w-px bg-border" />

          <div className="space-y-4">
            {changelog.map((entry, idx) => {
              const Icon = entry.icon;
              const typeLabel = isAr ? typeLabels[entry.type]?.ar : typeLabels[entry.type]?.en;

              return (
                <div key={idx} className="relative flex gap-4" data-testid={`changelog-entry-${idx}`}>
                  <div className="relative z-10 flex-shrink-0 w-10 h-10 rounded-full bg-muted flex items-center justify-center">
                    <Icon className="w-4 h-4 text-muted-foreground" />
                  </div>

                  <Card className="flex-1 p-4 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="font-semibold text-sm" data-testid={`text-changelog-title-${idx}`}>
                        {t(entry.titleKey, entry.titleFallback)}
                      </h3>
                      <div className="flex items-center gap-2">
                        <Badge variant="outline" className={typeBadgeVariant[entry.type]}>
                          {typeLabel}
                        </Badge>
                        <span className="text-[11px] text-muted-foreground tabular-nums">
                          {entry.date}
                        </span>
                      </div>
                    </div>
                    <p className="text-xs text-muted-foreground leading-relaxed" data-testid={`text-changelog-desc-${idx}`}>
                      {t(entry.descKey, entry.descFallback)}
                    </p>
                  </Card>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

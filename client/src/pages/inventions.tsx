import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Brain,
  Shield,
  Factory,
  Cpu,
  Lightbulb,
  Activity,
  CheckCircle2,
  Clock,
  Layers,
  BarChart3,
  Hash,
} from "lucide-react";

interface InventionStatus {
  id: string;
  name: string;
  nameAr: string;
  description: string;
  descriptionAr: string;
  category: "cognitive" | "defense" | "production" | "physical";
  status: "active" | "standby" | "disabled";
  version: string;
  lastActivated?: string;
  metrics: Record<string, number>;
}

interface HealthReport {
  timestamp: string;
  overallHealth: number;
  overallHealthAr: string;
  activeInventions: number;
  totalInventions: number;
  memoryUsage: number;
  swarmAgents: number;
  ethicsViolations: number;
  uptime: number;
  inventionHealth: { name: string; health: number; activations: number }[];
}

const CATEGORY_COLORS: Record<string, string> = {
  cognitive: "hsl(43, 85%, 52%)",
  defense: "hsl(38, 92%, 50%)",
  production: "hsl(142, 71%, 45%)",
  physical: "hsl(270, 70%, 55%)",
};

const CATEGORY_ICONS: Record<string, typeof Brain> = {
  cognitive: Brain,
  defense: Shield,
  production: Factory,
  physical: Cpu,
};

const CATEGORIES = [
  { id: "all", labelAr: "الكل", icon: Layers },
  { id: "cognitive", labelAr: "العقل المعرفي", icon: Brain },
  { id: "defense", labelAr: "الدفاع والتحسين", icon: Shield },
  { id: "production", labelAr: "المصانع الإنتاجية", icon: Factory },
  { id: "physical", labelAr: "الجسد المادي", icon: Cpu },
];

const STATUS_COLORS: Record<string, string> = {
  active: "hsl(142, 71%, 45%)",
  standby: "hsl(48, 96%, 53%)",
  disabled: "hsl(0, 72%, 51%)",
};

const STATUS_LABELS: Record<string, string> = {
  active: "نشط",
  standby: "استعداد",
  disabled: "معطل",
};

export default function InventionsPage() {
  const { t, i18n } = useTranslation();
  const isRTL = i18n.language === "ar-SA";
  const [selectedCategory, setSelectedCategory] = useState("all");

  const { data: inventions, isLoading } = useQuery<InventionStatus[]>({
    queryKey: ["/api/ice-omega/inventions"],
  });

  const { data: health } = useQuery<HealthReport>({
    queryKey: ["/api/ice-omega/health"],
  });

  const filtered = inventions?.filter(
    (inv) => selectedCategory === "all" || inv.category === selectedCategory
  ) || [];

  const activeCount = inventions?.filter((inv) => inv.status === "active").length || 0;
  const categoriesCount = new Set(inventions?.map((inv) => inv.category)).size || 4;

  return (
    <div className="h-full overflow-y-auto" dir={isRTL ? "rtl" : "ltr"}>
      <div className="max-w-6xl mx-auto p-4 sm:p-6 space-y-6">
        <div className="space-y-3">
          <div className="flex items-center gap-3 flex-wrap">
            <div
              className="w-10 h-10 rounded-md flex items-center justify-center"
              style={{ background: "hsl(43, 85%, 52%)", opacity: 0.9 }}
            >
              <Lightbulb className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-bold" data-testid="text-page-title">
                {t("inventions.title", "اختراعات ICE Omega")}
              </h1>
              <p className="text-sm text-muted-foreground" data-testid="text-page-subtitle">
                {t("inventions.subtitle", "27 اختراعاً ثورياً يجعلك آيس الأقوى")}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 flex-wrap">
            <Card className="flex-1 min-w-[120px]">
              <CardContent className="p-3 flex items-center gap-2.5">
                <Hash className="w-4 h-4" style={{ color: "hsl(43, 85%, 52%)" }} />
                <div>
                  <p className="text-lg font-bold" data-testid="text-total-inventions">
                    {inventions?.length || 27}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {t("inventions.totalInventions", "إجمالي الاختراعات")}
                  </p>
                </div>
              </CardContent>
            </Card>
            <Card className="flex-1 min-w-[120px]">
              <CardContent className="p-3 flex items-center gap-2.5">
                <Activity className="w-4 h-4" style={{ color: "hsl(142, 71%, 45%)" }} />
                <div>
                  <p className="text-lg font-bold" data-testid="text-active-count">
                    {activeCount}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {t("inventions.activeInventions", "نشطة")}
                  </p>
                </div>
              </CardContent>
            </Card>
            <Card className="flex-1 min-w-[120px]">
              <CardContent className="p-3 flex items-center gap-2.5">
                <Layers className="w-4 h-4" style={{ color: "hsl(270, 70%, 55%)" }} />
                <div>
                  <p className="text-lg font-bold" data-testid="text-categories-count">
                    {categoriesCount}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {t("inventions.categories", "فئات")}
                  </p>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap" data-testid="category-filter">
          {CATEGORIES.map((cat) => {
            const isActive = selectedCategory === cat.id;
            const CatIcon = cat.icon;
            const color = cat.id === "all" ? "hsl(43, 85%, 52%)" : CATEGORY_COLORS[cat.id];
            return (
              <Button
                key={cat.id}
                variant={isActive ? "default" : "outline"}
                size="sm"
                onClick={() => setSelectedCategory(cat.id)}
                className="gap-1.5 text-xs toggle-elevate"
                style={
                  isActive
                    ? { background: color, borderColor: color }
                    : undefined
                }
                data-testid={`button-category-${cat.id}`}
              >
                <CatIcon className="w-3.5 h-3.5" />
                {cat.labelAr}
              </Button>
            );
          })}
        </div>

        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {Array.from({ length: 9 }).map((_, i) => (
              <Card key={i}>
                <CardContent className="p-4 space-y-3">
                  <Skeleton className="h-4 w-1/3" />
                  <Skeleton className="h-3 w-2/3" />
                  <Skeleton className="h-3 w-full" />
                  <Skeleton className="h-3 w-1/2" />
                </CardContent>
              </Card>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filtered.map((inv, index) => {
              const catColor = CATEGORY_COLORS[inv.category] || "hsl(43, 85%, 52%)";
              const CatIcon = CATEGORY_ICONS[inv.category] || Brain;
              const statusColor = STATUS_COLORS[inv.status] || STATUS_COLORS.active;
              const statusLabel = STATUS_LABELS[inv.status] || inv.status;
              const globalIndex = inventions?.indexOf(inv) ?? index;
              const number = String(globalIndex + 1).padStart(2, "0");
              const activations = inv.metrics?.activations || inv.metrics?.activation_count || 0;
              const successRate = inv.metrics?.success_rate || inv.metrics?.successRate || 0;

              return (
                <Card
                  key={inv.id}
                  className="hover-elevate overflow-visible"
                  data-testid={`card-invention-${inv.id}`}
                >
                  <CardContent className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span
                          className="text-xs font-mono font-bold"
                          style={{ color: catColor }}
                          data-testid={`text-invention-number-${inv.id}`}
                        >
                          #{number}
                        </span>
                        <div
                          className="w-7 h-7 rounded-md flex items-center justify-center shrink-0"
                          style={{ background: catColor, opacity: 0.15 }}
                        >
                          <CatIcon className="w-3.5 h-3.5" style={{ color: catColor }} />
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ background: statusColor }}
                          data-testid={`status-indicator-${inv.id}`}
                        />
                        <span className="text-[10px] text-muted-foreground">
                          {statusLabel}
                        </span>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <h3
                        className="text-sm font-semibold leading-tight"
                        data-testid={`text-invention-name-ar-${inv.id}`}
                      >
                        {inv.nameAr}
                      </h3>
                      <p
                        className="text-xs text-muted-foreground"
                        data-testid={`text-invention-name-en-${inv.id}`}
                      >
                        {inv.name}
                      </p>
                    </div>

                    <p
                      className="text-xs text-muted-foreground leading-relaxed line-clamp-2"
                      data-testid={`text-invention-desc-${inv.id}`}
                    >
                      {inv.descriptionAr}
                    </p>

                    <div className="flex items-center gap-2 flex-wrap">
                      <Badge
                        variant="outline"
                        className="text-[10px]"
                        style={{ borderColor: catColor, color: catColor }}
                        data-testid={`badge-category-${inv.id}`}
                      >
                        <CatIcon className="w-2.5 h-2.5 me-1" />
                        {inv.category}
                      </Badge>
                      <Badge
                        variant="secondary"
                        className="text-[10px]"
                        data-testid={`badge-version-${inv.id}`}
                      >
                        v{inv.version}
                      </Badge>
                    </div>

                    <div className="flex items-center gap-3 text-[10px] text-muted-foreground pt-1 border-t">
                      <span className="flex items-center gap-1" data-testid={`text-activations-${inv.id}`}>
                        <BarChart3 className="w-3 h-3" />
                        {activations}
                      </span>
                      <span className="flex items-center gap-1" data-testid={`text-success-rate-${inv.id}`}>
                        <CheckCircle2 className="w-3 h-3" />
                        {typeof successRate === "number" && successRate <= 1
                          ? `${(successRate * 100).toFixed(0)}%`
                          : `${successRate}%`}
                      </span>
                      {inv.lastActivated && (
                        <span className="flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {new Date(inv.lastActivated).toLocaleDateString()}
                        </span>
                      )}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}

        {filtered.length === 0 && !isLoading && (
          <Card>
            <CardContent className="p-12 text-center">
              <Cpu className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
              <p className="text-sm text-muted-foreground" data-testid="text-no-inventions">
                {t("inventions.noInventions", "لا توجد اختراعات في هذه الفئة")}
              </p>
            </CardContent>
          </Card>
        )}

        <Card data-testid="card-entity-identity">
          <CardContent className="p-4 space-y-2">
            <div className="flex items-center gap-2 mb-2">
              <Lightbulb className="w-4 h-4" style={{ color: "hsl(43, 85%, 52%)" }} />
              <span className="text-sm font-semibold">
                {t("inventions.entityIdentity", "هوية آيس")}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs text-muted-foreground">
              <div>
                <span className="font-medium text-foreground" data-testid="text-entity-name">
                  ICE Omega
                </span>
                <span className="mx-1.5">·</span>
                <span data-testid="text-entity-version">v4.0</span>
              </div>
              <div data-testid="text-entity-creator">
                {t("inventions.creator", "المبتكر")}: Infinity Platform
              </div>
              <div data-testid="text-entity-org">
                {t("inventions.organization", "المنظمة")}: Absolute KSA
              </div>
            </div>
            {health && (
              <div className="flex items-center gap-4 text-[10px] text-muted-foreground pt-2 border-t flex-wrap">
                <span data-testid="text-health-score">
                  {t("inventions.healthScore", "صحة النظام")}: {health.overallHealth}%
                </span>
                <span data-testid="text-uptime">
                  {t("inventions.uptime", "وقت التشغيل")}: {Math.floor(health.uptime / 3600)}h
                </span>
                <span data-testid="text-memory">
                  {t("inventions.memory", "الذاكرة")}: {health.memoryUsage}%
                </span>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

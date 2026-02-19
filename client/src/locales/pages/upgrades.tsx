import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  ArrowUpCircle,
  Plus,
  FileSearch,
  CheckCircle2,
  Play,
  Undo2,
  Clock,
  AlertTriangle,
} from "lucide-react";

interface UpgradeRequest {
  id: string;
  requestedBy: string;
  title: string;
  spec: string;
  impact: string;
  riskLevel: string;
  status: string;
  plan: any;
  approvedBy: string | null;
  approvedAt: string | null;
  appliedAt: string | null;
  testResults: any;
  createdAt: string;
  updatedAt: string;
}

const statusConfig: Record<string, { labelKey: string; variant: "default" | "secondary" | "destructive" | "outline"; className?: string }> = {
  DRAFT: {
    labelKey: "upgrades.status.draft",
    variant: "secondary",
  },
  PLANNED: {
    labelKey: "upgrades.status.planned",
    variant: "outline",
    className: "border-blue-500 dark:border-blue-400 text-blue-600 dark:text-blue-400",
  },
  APPROVED: {
    labelKey: "upgrades.status.approved",
    variant: "outline",
    className: "border-emerald-500 dark:border-emerald-400 text-emerald-600 dark:text-emerald-400",
  },
  APPLIED: {
    labelKey: "upgrades.status.applied",
    variant: "outline",
    className: "bg-emerald-500/10 border-emerald-500 dark:border-emerald-400 text-emerald-600 dark:text-emerald-400",
  },
  REJECTED: {
    labelKey: "upgrades.status.rejected",
    variant: "destructive",
  },
  ROLLED_BACK: {
    labelKey: "upgrades.status.rolledBack",
    variant: "outline",
    className: "border-orange-500 dark:border-orange-400 text-orange-600 dark:text-orange-400",
  },
};

const riskColors: Record<string, string> = {
  LOW: "text-emerald-500 dark:text-emerald-400",
  MEDIUM: "text-yellow-500 dark:text-yellow-400",
  HIGH: "text-red-500 dark:text-red-400",
};

function UpgradeStatusBadge({ status }: { status: string }) {
  const { t } = useTranslation();
  const config = statusConfig[status] || statusConfig.DRAFT;
  return (
    <Badge
      variant={config.variant}
      className={config.className || ""}
      data-testid={`badge-upgrade-status-${status}`}
    >
      {t(config.labelKey)}
    </Badge>
  );
}

function UpgradeCard({ upgrade }: { upgrade: UpgradeRequest }) {
  const { t } = useTranslation();
  const { toast } = useToast();

  const actionMutation = useMutation({
    mutationFn: async ({ id, action }: { id: string; action: string }) => {
      const res = await apiRequest("POST", `/api/upgrades/${id}/${action}`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/upgrades"] });
      toast({ title: t("common.success"), description: "Action completed successfully." });
    },
    onError: (err: Error) => {
      toast({ title: t("common.error"), description: err.message, variant: "destructive" });
    },
  });

  const renderAction = () => {
    switch (upgrade.status) {
      case "DRAFT":
        return (
          <Button
            size="sm"
            variant="outline"
            className="gap-1.5"
            onClick={() => actionMutation.mutate({ id: upgrade.id, action: "plan" })}
            disabled={actionMutation.isPending}
            data-testid={`button-plan-${upgrade.id}`}
          >
            <FileSearch className="w-3.5 h-3.5" />
            {t("upgrades.actions.plan")}
          </Button>
        );
      case "PLANNED":
        return (
          <Button
            size="sm"
            variant="outline"
            className="gap-1.5"
            onClick={() => actionMutation.mutate({ id: upgrade.id, action: "approve" })}
            disabled={actionMutation.isPending}
            data-testid={`button-approve-${upgrade.id}`}
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            {t("upgrades.actions.approve")}
          </Button>
        );
      case "APPROVED":
        return (
          <Button
            size="sm"
            className="gap-1.5"
            onClick={() => actionMutation.mutate({ id: upgrade.id, action: "apply" })}
            disabled={actionMutation.isPending}
            data-testid={`button-apply-${upgrade.id}`}
          >
            <Play className="w-3.5 h-3.5" />
            {t("upgrades.actions.apply")}
          </Button>
        );
      case "APPLIED":
        return (
          <Button
            size="sm"
            variant="outline"
            className="gap-1.5 border-orange-500 dark:border-orange-400 text-orange-600 dark:text-orange-400"
            onClick={() => actionMutation.mutate({ id: upgrade.id, action: "rollback" })}
            disabled={actionMutation.isPending}
            data-testid={`button-rollback-${upgrade.id}`}
          >
            <Undo2 className="w-3.5 h-3.5" />
            {t("upgrades.actions.rollback")}
          </Button>
        );
      default:
        return null;
    }
  };

  return (
    <Card data-testid={`card-upgrade-${upgrade.id}`}>
      <CardContent className="p-4">
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap mb-1">
              <h3 className="font-medium text-sm">{upgrade.title}</h3>
              <UpgradeStatusBadge status={upgrade.status} />
            </div>
            {upgrade.spec && (
              <p className="text-xs text-muted-foreground line-clamp-2 mt-1">{upgrade.spec}</p>
            )}
            <div className="flex items-center gap-4 mt-2 flex-wrap">
              <span className={`font-mono text-xs font-semibold ${riskColors[upgrade.riskLevel] || ""}`} data-testid={`text-risk-${upgrade.id}`}>
                {upgrade.riskLevel}
              </span>
              <span className="text-[10px] text-muted-foreground font-mono flex items-center gap-1">
                <Clock className="w-3 h-3" />
                {new Date(upgrade.createdAt).toLocaleString()}
              </span>
              {upgrade.appliedAt && (
                <span className="text-[10px] text-muted-foreground font-mono">
                  Applied: {new Date(upgrade.appliedAt).toLocaleString()}
                </span>
              )}
            </div>
          </div>
          <div className="flex-shrink-0">
            {renderAction()}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function RequestForm({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  const { toast } = useToast();
  const [title, setTitle] = useState("");
  const [spec, setSpec] = useState("");
  const [impact, setImpact] = useState("");
  const [riskLevel, setRiskLevel] = useState("LOW");

  const createMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/upgrades/request", {
        title: title.trim(),
        spec,
        impact,
        riskLevel,
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/upgrades"] });
      toast({ title: t("common.success"), description: "Upgrade request submitted." });
      onClose();
    },
    onError: (err: Error) => {
      toast({ title: t("common.error"), description: err.message, variant: "destructive" });
    },
  });

  return (
    <Card data-testid="card-upgrade-form">
      <CardHeader className="pb-3">
        <CardTitle className="text-base">{t("upgrades.requestUpgrade")}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div>
          <label className="text-sm text-muted-foreground mb-1 block">{t("upgrades.form.title")}</label>
          <Input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={t("upgrades.form.titlePlaceholder", "أدخل عنوان الترقية...")}
            data-testid="input-upgrade-title"
          />
        </div>
        <div>
          <label className="text-sm text-muted-foreground mb-1 block">{t("upgrades.form.spec")}</label>
          <Textarea
            value={spec}
            onChange={(e) => setSpec(e.target.value)}
            placeholder={t("upgrades.form.specPlaceholder", "صف مواصفات الترقية...")}
            className="resize-none"
            rows={3}
            data-testid="input-upgrade-spec"
          />
        </div>
        <div>
          <label className="text-sm text-muted-foreground mb-1 block">{t("upgrades.form.impact")}</label>
          <Textarea
            value={impact}
            onChange={(e) => setImpact(e.target.value)}
            placeholder={t("upgrades.form.impactPlaceholder", "صف تقييم التأثير...")}
            className="resize-none"
            rows={3}
            data-testid="input-upgrade-impact"
          />
        </div>
        <div>
          <label className="text-sm text-muted-foreground mb-1 block">{t("task.riskLevel", "مستوى المخاطر")}</label>
          <Select value={riskLevel} onValueChange={setRiskLevel}>
            <SelectTrigger data-testid="select-risk-level">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="LOW">{t("risk.low", "منخفض")}</SelectItem>
              <SelectItem value="MEDIUM">{t("risk.medium", "متوسط")}</SelectItem>
              <SelectItem value="HIGH">{t("risk.high", "عالي")}</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Button
            onClick={() => createMutation.mutate()}
            disabled={!title.trim() || createMutation.isPending}
            className="gap-2"
            data-testid="button-submit-upgrade"
          >
            <ArrowUpCircle className="w-4 h-4" />
            {createMutation.isPending ? t("common.loading", "جارٍ التحميل...") : t("upgrades.form.submit")}
          </Button>
          <Button variant="outline" onClick={onClose} data-testid="button-cancel-upgrade">
            {t("upgrades.form.cancel")}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

export default function Upgrades() {
  const { t } = useTranslation();
  const [showForm, setShowForm] = useState(false);

  const { data: upgrades, isLoading } = useQuery<UpgradeRequest[]>({
    queryKey: ["/api/upgrades"],
  });

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-6">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-xl font-bold flex items-center gap-2" data-testid="text-upgrades-title">
            <ArrowUpCircle className="w-5 h-5 text-primary" />
            {t("upgrades.title")}
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5" data-testid="text-upgrades-subtitle">
            {t("upgrades.subtitle")}
          </p>
        </div>
        {!showForm && (
          <Button className="gap-2" onClick={() => setShowForm(true)} data-testid="button-request-upgrade">
            <Plus className="w-4 h-4" />
            {t("upgrades.requestUpgrade")}
          </Button>
        )}
      </div>

      {showForm && <RequestForm onClose={() => setShowForm(false)} />}

      {isLoading ? (
        <div className="space-y-3">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      ) : upgrades && upgrades.length > 0 ? (
        <div className="space-y-3">
          {upgrades.map((upgrade) => (
            <UpgradeCard key={upgrade.id} upgrade={upgrade} />
          ))}
        </div>
      ) : (
        <Card>
          <CardContent className="p-6 text-center">
            <AlertTriangle className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
            <p className="text-sm text-muted-foreground" data-testid="text-no-upgrades">
              {t("common.noData")}
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

import { useTranslation } from "react-i18next";
import { Badge } from "@/components/ui/badge";
import type { TaskStatus } from "@shared/schema";
import {
  Clock,
  FileSearch,
  FileCheck,
  ShieldQuestion,
  Play,
  CheckCircle2,
  XCircle,
  OctagonX,
  Ban,
} from "lucide-react";

const statusConfig: Record<
  TaskStatus,
  { key: string; variant: "default" | "secondary" | "destructive" | "outline"; icon: React.ReactNode; className?: string }
> = {
  pending: {
    key: "pending",
    variant: "secondary",
    icon: <Clock className="w-3 h-3" />,
  },
  planning: {
    key: "planning",
    variant: "outline",
    icon: <FileSearch className="w-3 h-3" />,
    className: "border-chart-2 text-chart-2",
  },
  planned: {
    key: "planned",
    variant: "outline",
    icon: <FileCheck className="w-3 h-3" />,
    className: "border-chart-4 text-chart-4",
  },
  confirming: {
    key: "confirming",
    variant: "outline",
    icon: <ShieldQuestion className="w-3 h-3" />,
    className: "border-yellow-500 dark:border-yellow-400 text-yellow-600 dark:text-yellow-400",
  },
  executing: {
    key: "executing",
    variant: "outline",
    icon: <Play className="w-3 h-3" />,
    className: "border-primary text-primary",
  },
  completed: {
    key: "completed",
    variant: "outline",
    icon: <CheckCircle2 className="w-3 h-3" />,
    className: "border-emerald-500 dark:border-emerald-400 text-emerald-600 dark:text-emerald-400",
  },
  failed: {
    key: "failed",
    variant: "destructive",
    icon: <XCircle className="w-3 h-3" />,
  },
  stopped: {
    key: "stopped",
    variant: "outline",
    icon: <OctagonX className="w-3 h-3" />,
    className: "border-orange-500 dark:border-orange-400 text-orange-600 dark:text-orange-400",
  },
  rejected: {
    key: "rejected",
    variant: "outline",
    icon: <Ban className="w-3 h-3" />,
    className: "border-muted-foreground text-muted-foreground",
  },
  halted: {
    key: "halted",
    variant: "destructive",
    icon: <OctagonX className="w-3 h-3" />,
  },
};

export function StatusBadge({ status }: { status: TaskStatus }) {
  const { t } = useTranslation();
  const config = statusConfig[status] || statusConfig.pending;
  return (
    <Badge
      variant={config.variant}
      className={`gap-1 ${config.className || ""}`}
      data-testid={`badge-status-${status}`}
    >
      {config.icon}
      {t(`status.${config.key}`, config.key)}
    </Badge>
  );
}

export function SeverityBadge({ severity }: { severity: string }) {
  const { t } = useTranslation();
  const variants: Record<string, { variant: "default" | "secondary" | "destructive" | "outline"; className?: string }> = {
    info: { variant: "secondary" },
    warning: { variant: "outline", className: "border-yellow-500 dark:border-yellow-400 text-yellow-600 dark:text-yellow-400" },
    error: { variant: "destructive" },
    critical: { variant: "destructive" },
  };
  const v = variants[severity] || variants.info;
  return (
    <Badge variant={v.variant} className={`text-xs ${v.className || ""}`} data-testid={`badge-severity-${severity}`}>
      {t(`audit.severity.${severity}`, severity)}
    </Badge>
  );
}

export function RiskBadge({ score }: { score: number }) {
  const { t } = useTranslation();
  let color = "text-emerald-500 dark:text-emerald-400";
  let key = "low";
  if (score >= 70) {
    color = "text-red-500 dark:text-red-400";
    key = "high";
  } else if (score >= 40) {
    color = "text-yellow-500 dark:text-yellow-400";
    key = "medium";
  }
  return (
    <span className={`font-mono text-sm font-semibold ${color}`} data-testid={`text-risk-${score}`}>
      {score}/100 {t(`risk.${key}`, key.toUpperCase())}
    </span>
  );
}

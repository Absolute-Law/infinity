import { useQuery } from "@tanstack/react-query";
import type { Incident } from "@shared/schema";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "wouter";
import {
  AlertTriangle,
  ShieldAlert,
  Fingerprint,
  Lock,
  Terminal as TerminalIcon,
  ArrowRight,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { AskICEButton } from "@/components/ask-ice-button";


const typeConfig: Record<string, { labelKey: string; icon: React.ReactNode; variant: "destructive" | "outline" | "secondary"; className?: string }> = {
  DRIFT: {
    labelKey: "incidents.types.drift",
    icon: <AlertTriangle className="w-3.5 h-3.5" />,
    variant: "outline",
    className: "border-yellow-500 text-yellow-600 dark:text-yellow-400",
  },
  POLICY_BLOCK: {
    labelKey: "incidents.types.policy",
    icon: <ShieldAlert className="w-3.5 h-3.5" />,
    variant: "outline",
    className: "border-orange-500 text-orange-600 dark:text-orange-400",
  },
  TAMPER: {
    labelKey: "incidents.types.tamper",
    icon: <Fingerprint className="w-3.5 h-3.5" />,
    variant: "destructive",
  },
  PERMISSION: {
    labelKey: "incidents.permission",
    icon: <Lock className="w-3.5 h-3.5" />,
    variant: "outline",
    className: "border-red-500 text-red-600 dark:text-red-400",
  },
  RUNTIME: {
    labelKey: "incidents.types.runtime",
    icon: <TerminalIcon className="w-3.5 h-3.5" />,
    variant: "secondary",
  },
};

function IncidentRow({ incident }: { incident: Incident }) {
  const config = typeConfig[incident.type] || typeConfig.RUNTIME;
  const details = incident.details as Record<string, any> || {};
  const { t } = useTranslation();

  return (
    <div
      className="px-4 py-3 border-t border-border hover-elevate"
      data-testid={`row-incident-${incident.id}`}
    >
      <div className="flex items-center gap-3 flex-wrap">
        <Badge variant={config.variant} className={`gap-1 text-[10px] ${config.className || ""}`} data-testid={`badge-type-${incident.id}`}>
          {config.icon}
          {t(config.labelKey)}
        </Badge>
        <span className="text-sm font-medium flex-1 min-w-0 truncate" data-testid={`text-summary-${incident.id}`}>
          {incident.summary}
        </span>
        <span className="text-[10px] text-muted-foreground font-mono" data-testid={`text-date-${incident.id}`}>
          {new Date(incident.createdAt).toLocaleString()}
        </span>
        {incident.taskId && (
          <Link href={`/task/${incident.taskId}`}>
            <span
              className="text-[10px] text-primary font-mono inline-flex items-center gap-1 cursor-pointer"
              data-testid={`link-task-${incident.id}`}
            >
              Task: {incident.taskId.slice(0, 8)}...
              <ArrowRight className="w-3 h-3" />
            </span>
          </Link>
        )}
      </div>
      {Object.keys(details).length > 0 && (
        <div className="mt-2 ml-0 space-y-1">
          {details.recommendation && (
            <div className="text-xs bg-muted/50 rounded-md p-2" data-testid={`text-recommendation-${incident.id}`}>
              <span className="text-muted-foreground font-medium">{t("incidents.recovery", "Recovery:")} </span>
              <span className="text-foreground">{details.recommendation}</span>
            </div>
          )}
          {details.resolution && (
            <div className="text-xs bg-muted/50 rounded-md p-2" data-testid={`text-resolution-${incident.id}`}>
              <span className="text-muted-foreground font-medium">{t("incidents.resolution", "Resolution:")} </span>
              <span className="text-foreground">{details.resolution}</span>
            </div>
          )}
          {details.error && (
            <pre className="text-xs text-destructive bg-destructive/10 rounded-md p-2 font-mono" data-testid={`text-error-${incident.id}`}>
              {details.error}
            </pre>
          )}
          {details.deviation && (
            <div className="text-xs bg-muted/50 rounded-md p-2" data-testid={`text-deviation-${incident.id}`}>
              <span className="text-muted-foreground font-medium">{t("incidents.deviation", "Deviation:")} </span>
              <span className="text-foreground">{details.deviation}</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function Incidents() {
  const { data: allIncidents, isLoading } = useQuery<Incident[]>({
    queryKey: ["/api/incidents"],
  });
  const { t } = useTranslation();

  const stats = {
    total: allIncidents?.length || 0,
    drift: allIncidents?.filter((i) => i.type === "DRIFT").length || 0,
    tamper: allIncidents?.filter((i) => i.type === "TAMPER").length || 0,
    policy: allIncidents?.filter((i) => i.type === "POLICY_BLOCK").length || 0,
    runtime: allIncidents?.filter((i) => i.type === "RUNTIME").length || 0,
  };

  return (
    <div className="h-full overflow-y-auto p-8">
      <div className="max-w-5xl mx-auto">
        <h1 className="text-3xl font-bold text-foreground mb-8 flex items-center gap-3" data-testid="text-incidents-title">
          <AlertTriangle className="w-7 h-7" />
          {t("incidents.title", "Incident Dashboard")}
        </h1>

        <div className="space-y-8">
          <div>
            <h2 className="text-xl font-bold mb-2" data-testid="text-stats-title">
              {t("incidents.subtitle", "Drift detection, tamper alerts, and policy violations")}
            </h2>
            <div className="border border-border rounded-lg overflow-hidden" data-testid="container-stats">
              <div className="grid grid-cols-5 gap-4 px-4 py-2.5 bg-muted/50 text-xs font-medium text-muted-foreground uppercase tracking-wider">
                <span>{t("incidents.types.total", "Total")}</span>
                <span>{t("incidents.types.drift", "Drift")}</span>
                <span>{t("incidents.types.tamper", "Tamper")}</span>
                <span>{t("incidents.types.policy", "Policy")}</span>
                <span>{t("incidents.types.runtime", "Runtime")}</span>
              </div>
              <div className="grid grid-cols-5 gap-4 px-4 py-3 border-t border-border">
                <span className="text-xl font-bold font-mono" data-testid="stat-total">{stats.total}</span>
                <span className="text-xl font-bold font-mono text-yellow-500 dark:text-yellow-400" data-testid="stat-drift">{stats.drift}</span>
                <span className="text-xl font-bold font-mono text-destructive" data-testid="stat-tamper">{stats.tamper}</span>
                <span className="text-xl font-bold font-mono text-orange-500 dark:text-orange-400" data-testid="stat-policy">{stats.policy}</span>
                <span className="text-xl font-bold font-mono" data-testid="stat-runtime">{stats.runtime}</span>
              </div>
            </div>
          </div>

          <div>
            <h2 className="text-xl font-bold mb-2" data-testid="text-incidents-list-title">
              {t("incidents.listTitle", "All Incidents")}
            </h2>
            <p className="text-sm text-muted-foreground mb-4">
              {t("incidents.listDesc", "Complete log of drift, tamper, and policy violation events.")}
            </p>

            {isLoading ? (
              <div className="border border-border rounded-lg overflow-hidden">
                <div className="grid grid-cols-4 gap-4 px-4 py-2.5 bg-muted/50 text-xs font-medium text-muted-foreground uppercase tracking-wider">
                  <span>{t("incidents.type", "Type")}</span>
                  <span className="col-span-2">{t("incidents.summary", "Summary")}</span>
                  <span className="text-right">{t("incidents.time", "Time")}</span>
                </div>
                {[1, 2, 3].map((i) => (
                  <div key={i} className="px-4 py-3 border-t border-border space-y-2">
                    <Skeleton className="h-4 w-1/3" />
                    <Skeleton className="h-3 w-2/3" />
                  </div>
                ))}
              </div>
            ) : !allIncidents || allIncidents.length === 0 ? (
              <div className="border border-border rounded-lg p-12 text-center" data-testid="container-empty">
                <ShieldAlert className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
                <h3 className="text-sm font-medium mb-1">{t("incidents.noIncidents", "No incidents found")}</h3>
                <p className="text-xs text-muted-foreground">
                  {t("incidents.noIncidentsHint", "Drift, tamper, and policy violations will appear here.")}
                </p>
              </div>
            ) : (
              <div className="border border-border rounded-lg overflow-hidden" data-testid="container-incidents">
                <div className="grid grid-cols-4 gap-4 px-4 py-2.5 bg-muted/50 text-xs font-medium text-muted-foreground uppercase tracking-wider">
                  <span>{t("incidents.type", "Type")}</span>
                  <span className="col-span-2">{t("incidents.summary", "Summary")}</span>
                  <span className="text-right">{t("incidents.time", "Time")}</span>
                </div>
                {allIncidents.map((incident) => (
                  <IncidentRow key={incident.id} incident={incident} />
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
      <AskICEButton promptAr="راجع الحوادث واقترح حلولاً" promptEn="Review incidents and suggest solutions" />
    </div>
  );
}

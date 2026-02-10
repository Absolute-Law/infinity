import { useQuery } from "@tanstack/react-query";
import type { Incident } from "@shared/schema";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Link } from "wouter";
import {
  AlertTriangle,
  ShieldAlert,
  Fingerprint,
  Lock,
  Zap,
  ArrowRight,
} from "lucide-react";
import { useTranslation } from "react-i18next";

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
    icon: <Zap className="w-3.5 h-3.5" />,
    variant: "secondary",
  },
};

function IncidentCard({ incident }: { incident: Incident }) {
  const config = typeConfig[incident.type] || typeConfig.RUNTIME;
  const details = incident.details as Record<string, any> || {};
  const { t } = useTranslation();

  return (
    <Card data-testid={`card-incident-${incident.id}`}>
      <CardContent className="p-4">
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div className="flex items-start gap-3 flex-1 min-w-0">
            <div className="mt-0.5 flex-shrink-0">
              {config.icon}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 flex-wrap mb-1">
                <Badge variant={config.variant} className={`gap-1 text-[10px] ${config.className || ""}`}>
                  {config.icon}
                  {t(config.labelKey)}
                </Badge>
                <span className="text-[10px] text-muted-foreground font-mono">
                  {new Date(incident.createdAt).toLocaleString()}
                </span>
              </div>
              <p className="text-sm font-medium">{incident.summary}</p>
              {Object.keys(details).length > 0 && (
                <div className="mt-2 space-y-1">
                  {details.recommendation && (
                    <div className="text-xs bg-muted/50 rounded-md p-2">
                      <span className="text-muted-foreground font-medium">{t("incidents.recovery", "Recovery:")} </span>
                      <span className="text-foreground">{details.recommendation}</span>
                    </div>
                  )}
                  {details.resolution && (
                    <div className="text-xs bg-muted/50 rounded-md p-2">
                      <span className="text-muted-foreground font-medium">{t("incidents.resolution", "Resolution:")} </span>
                      <span className="text-foreground">{details.resolution}</span>
                    </div>
                  )}
                  {details.error && (
                    <pre className="text-xs text-destructive bg-destructive/10 rounded-md p-2 font-mono">
                      {details.error}
                    </pre>
                  )}
                  {details.deviation && (
                    <div className="text-xs bg-muted/50 rounded-md p-2">
                      <span className="text-muted-foreground font-medium">{t("incidents.deviation", "Deviation:")} </span>
                      <span className="text-foreground">{details.deviation}</span>
                    </div>
                  )}
                </div>
              )}
              {incident.taskId && (
                <Link href={`/task/${incident.taskId}`}>
                  <span className="text-[10px] text-primary font-mono mt-2 inline-flex items-center gap-1 cursor-pointer">
                    Task: {incident.taskId.slice(0, 8)}...
                    <ArrowRight className="w-3 h-3" />
                  </span>
                </Link>
              )}
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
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
    <div className="p-6 max-w-5xl mx-auto space-y-6">
      <div>
        <h1 className="text-xl font-bold flex items-center gap-2">
          <AlertTriangle className="w-5 h-5 text-primary" />
          {t("incidents.title", "Incident Dashboard")}
        </h1>
        <p className="text-sm text-muted-foreground mt-0.5">
          {t("incidents.subtitle", "Drift detection, tamper alerts, and policy violations")}
        </p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <Card>
          <CardContent className="p-3 text-center">
            <p className="text-xs text-muted-foreground">{t("incidents.types.total", "Total")}</p>
            <p className="text-xl font-bold font-mono">{stats.total}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-3 text-center">
            <p className="text-xs text-yellow-500 dark:text-yellow-400">{t("incidents.types.drift", "Drift")}</p>
            <p className="text-xl font-bold font-mono text-yellow-500 dark:text-yellow-400">{stats.drift}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-3 text-center">
            <p className="text-xs text-destructive">{t("incidents.types.tamper", "Tamper")}</p>
            <p className="text-xl font-bold font-mono text-destructive">{stats.tamper}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-3 text-center">
            <p className="text-xs text-orange-500 dark:text-orange-400">{t("incidents.types.policy", "Policy")}</p>
            <p className="text-xl font-bold font-mono text-orange-500 dark:text-orange-400">{stats.policy}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-3 text-center">
            <p className="text-xs text-muted-foreground">{t("incidents.types.runtime", "Runtime")}</p>
            <p className="text-xl font-bold font-mono">{stats.runtime}</p>
          </CardContent>
        </Card>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <Card key={i}>
              <CardContent className="p-4 space-y-2">
                <Skeleton className="h-4 w-1/3" />
                <Skeleton className="h-3 w-2/3" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : !allIncidents || allIncidents.length === 0 ? (
        <Card>
          <CardContent className="p-12 text-center">
            <ShieldAlert className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
            <h3 className="text-sm font-medium mb-1">{t("incidents.noIncidents", "No incidents found")}</h3>
            <p className="text-xs text-muted-foreground">
              {t("incidents.noIncidentsHint", "Drift, tamper, and policy violations will appear here.")}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          {allIncidents.map((incident) => (
            <IncidentCard key={incident.id} incident={incident} />
          ))}
        </div>
      )}
    </div>
  );
}

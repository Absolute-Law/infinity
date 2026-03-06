import { useTranslation } from "react-i18next";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Loader2, Cpu, Wrench, MessageSquare, FolderOpen } from "lucide-react";

interface UsageStats {
  totalConversations: number;
  totalMessages: number;
  totalToolCalls: number;
  totalProjects: number;
  totalTasks: number;
  totalAuditLogs: number;
}

export default function UsagePage() {
  const { t } = useTranslation();

  const { data: conversations } = useQuery<any[]>({ queryKey: ["/api/conversations"] });
  const { data: projects } = useQuery<any[]>({ queryKey: ["/api/projects"] });
  const { data: tasks } = useQuery<any[]>({ queryKey: ["/api/tasks"] });
  const { data: auditLogs } = useQuery<any[]>({ queryKey: ["/api/audit-logs"] });
  const { data: models } = useQuery<any[]>({ queryKey: ["/api/agent/models"] });

  const totalConversations = conversations?.length || 0;
  const totalProjects = projects?.length || 0;
  const totalTasks = tasks?.length || 0;
  const totalAuditLogs = auditLogs?.length || 0;
  const totalModels = models?.length || 0;

  return (
    <div className="h-full overflow-y-auto p-8">
      <div className="max-w-4xl mx-auto">
        <h1 className="text-3xl font-bold text-foreground mb-8" data-testid="text-usage-title">
          {t("usage.title", "Usage")}
        </h1>

        <div className="space-y-8">
          <div>
            <h2 className="text-xl font-bold mb-2" data-testid="text-overview-title">
              {t("usage.overviewTitle", "Overview")}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 p-4 border border-border rounded-lg">
              <div>
                <p className="text-xs text-muted-foreground mb-1">{t("usage.plan", "Your plan")}</p>
                <p className="text-sm font-bold">{t("usage.planName", "Infinity Free")}</p>
                <p className="text-xs text-muted-foreground">{t("usage.freeForever", "Free forever")}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground mb-1">{t("usage.aiModels", "AI Models")}</p>
                <p className="text-sm font-bold">{totalModels} {t("usage.modelsActive", "active")}</p>
                <p className="text-xs text-muted-foreground">{t("usage.freeModels", "All free models")}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground mb-1">{t("usage.conversations", "Conversations")}</p>
                <p className="text-sm font-bold">{totalConversations}</p>
                <p className="text-xs text-muted-foreground">{t("usage.unlimited", "Unlimited")}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground mb-1">{t("usage.tools", "Tools")}</p>
                <p className="text-sm font-bold">28 {t("usage.available", "available")}</p>
                <p className="text-xs text-muted-foreground">{t("usage.allEnabled", "All enabled")}</p>
              </div>
            </div>
          </div>

          <div>
            <h2 className="text-xl font-bold mb-2" data-testid="text-resources-title">
              {t("usage.resourcesTitle", "Resource usage")}
            </h2>
            <p className="text-sm text-muted-foreground mb-4">
              {t("usage.resourcesDesc", "Track your Infinity system resource consumption.")}
            </p>
            <div className="border border-border rounded-lg overflow-hidden">
              <div className="grid grid-cols-4 gap-4 px-4 py-2.5 bg-muted/50 text-xs font-medium text-muted-foreground uppercase tracking-wider">
                <span>{t("usage.resource", "Resource")}</span>
                <span>{t("usage.usageTotal", "Usage Total")}</span>
                <span>{t("usage.limit", "Limit")}</span>
                <span className="text-right">{t("usage.status", "Status")}</span>
              </div>

              <div className="grid grid-cols-4 gap-4 px-4 py-3 border-t border-border items-center">
                <div className="flex items-center gap-2">
                  <Cpu className="w-4 h-4 text-muted-foreground" />
                  <span className="text-sm">{t("usage.aiUsage", "AI")}</span>
                </div>
                <span className="text-sm font-mono">{totalConversations} {t("usage.sessions", "sessions")}</span>
                <span className="text-sm text-muted-foreground">{t("usage.unlimited", "Unlimited")}</span>
                <span className="text-right text-xs text-emerald-500">{t("usage.healthy", "Healthy")}</span>
              </div>

              <div className="grid grid-cols-4 gap-4 px-4 py-3 border-t border-border items-center">
                <div className="flex items-center gap-2">
                  <Wrench className="w-4 h-4 text-muted-foreground" />
                  <span className="text-sm">{t("usage.toolCalls", "Tool Calls")}</span>
                </div>
                <span className="text-sm font-mono">{totalAuditLogs}</span>
                <span className="text-sm text-muted-foreground">{t("usage.unlimited", "Unlimited")}</span>
                <span className="text-right text-xs text-emerald-500">{t("usage.healthy", "Healthy")}</span>
              </div>

              <div className="grid grid-cols-4 gap-4 px-4 py-3 border-t border-border items-center">
                <div className="flex items-center gap-2">
                  <FolderOpen className="w-4 h-4 text-muted-foreground" />
                  <span className="text-sm">{t("usage.projects", "Projects")}</span>
                </div>
                <span className="text-sm font-mono">{totalProjects}</span>
                <span className="text-sm text-muted-foreground">{t("usage.unlimited", "Unlimited")}</span>
                <span className="text-right text-xs text-emerald-500">{t("usage.healthy", "Healthy")}</span>
              </div>

              <div className="grid grid-cols-4 gap-4 px-4 py-3 border-t border-border items-center">
                <div className="flex items-center gap-2">
                  <MessageSquare className="w-4 h-4 text-muted-foreground" />
                  <span className="text-sm">{t("usage.tasks", "Tasks")}</span>
                </div>
                <span className="text-sm font-mono">{totalTasks}</span>
                <span className="text-sm text-muted-foreground">{t("usage.unlimited", "Unlimited")}</span>
                <span className="text-right text-xs text-emerald-500">{t("usage.healthy", "Healthy")}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

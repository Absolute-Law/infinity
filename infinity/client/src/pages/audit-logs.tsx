import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import type { AuditLog } from "@shared/schema";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { SeverityBadge } from "@/components/status-badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  ScrollText,
  Download,
  Search,
  ShieldCheck,
  Link2,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useTranslation } from "react-i18next";
import { AskICEButton } from "@/components/ask-ice-button";


export default function AuditLogs() {
  const [severityFilter, setSeverityFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const { toast } = useToast();
  const { t } = useTranslation();

  const { data: logs, isLoading } = useQuery<AuditLog[]>({
    queryKey: ["/api/audit-logs"],
  });

  const filtered = logs?.filter((log) => {
    if (severityFilter !== "all" && log.severity !== severityFilter) return false;
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      return (
        log.action.toLowerCase().includes(q) ||
        log.details.toLowerCase().includes(q) ||
        (log.taskId || "").toLowerCase().includes(q)
      );
    }
    return true;
  }) || [];

  const handleExport = async () => {
    try {
      const res = await apiRequest("GET", "/api/audit-logs/export");
      const data = await res.json();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `infinity-audit-log-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      toast({ title: t("audit.exported", "Exported"), description: t("audit.exportedDesc", "Audit log exported as JSON.") });
    } catch (err: any) {
      toast({ title: t("audit.exportFailed", "Export Failed"), description: err.message, variant: "destructive" });
    }
  };

  return (
    <div className="h-full overflow-y-auto p-8">
      <div className="max-w-5xl mx-auto">
        <div className="flex items-center justify-between gap-4 mb-8 flex-wrap">
          <h1 className="text-3xl font-bold text-foreground flex items-center gap-3" data-testid="text-audit-title">
            <ScrollText className="w-7 h-7" />
            {t("audit.title", "Audit Trail")}
          </h1>
          <Button variant="outline" className="gap-2 text-sm" onClick={handleExport} data-testid="button-export-logs">
            <Download className="w-4 h-4" />
            {t("audit.export", "Export JSON")}
          </Button>
        </div>

        <div className="flex items-center gap-3 mb-6 flex-wrap">
          <Select value={severityFilter} onValueChange={setSeverityFilter}>
            <SelectTrigger className="w-[150px]" data-testid="select-severity-filter">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t("audit.filters.all", "All Severities")}</SelectItem>
              <SelectItem value="info">{t("audit.filters.info", "Info")}</SelectItem>
              <SelectItem value="warning">{t("audit.filters.warn", "Warning")}</SelectItem>
              <SelectItem value="error">{t("audit.filters.error", "Error")}</SelectItem>
              <SelectItem value="critical">{t("audit.filters.critical", "Critical")}</SelectItem>
            </SelectContent>
          </Select>
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t("audit.searchPlaceholder", "Search actions, details, task IDs...")}
              className="pl-9"
              data-testid="input-search-logs"
            />
          </div>
        </div>

        {isLoading ? (
          <div className="border border-border rounded-lg overflow-hidden">
            <div className="px-4 py-2.5 bg-muted/50">
              <Skeleton className="h-4 w-[200px]" />
            </div>
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="flex items-center gap-3 px-4 py-3 border-t border-border">
                <Skeleton className="h-3 w-[140px]" />
                <Skeleton className="h-5 w-12" />
                <Skeleton className="h-3 w-1/3" />
              </div>
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="border border-border rounded-lg p-12 text-center">
            <ShieldCheck className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
            <h3 className="text-sm font-medium mb-1" data-testid="text-no-logs">{t("audit.noLogs", "No audit logs found")}</h3>
            <p className="text-xs text-muted-foreground">
              {searchQuery || severityFilter !== "all"
                ? t("audit.noMatch", "No entries match your current filters.")
                : t("audit.allRecorded", "All system actions will be recorded here.")}
            </p>
          </div>
        ) : (
          <div className="border border-border rounded-lg overflow-hidden">
            <div className="grid grid-cols-[140px_80px_1fr_70px] gap-4 px-4 py-2.5 bg-muted/50 text-xs font-medium text-muted-foreground uppercase tracking-wider items-center">
              <span>{t("audit.columnTime", "Timestamp")}</span>
              <span>{t("audit.columnSeverity", "Severity")}</span>
              <div className="flex items-center justify-between gap-2">
                <span>{t("audit.columnAction", "Action")}</span>
                <div className="flex items-center gap-1 normal-case tracking-normal">
                  <Link2 className="w-3 h-3" />
                  <span>{t("audit.hashChained", "Hash-chained")}</span>
                  <Badge variant="secondary" className="text-[10px] ml-1">{filtered.length}</Badge>
                </div>
              </div>
              <span className="text-right">{t("audit.columnHash", "Hash")}</span>
            </div>
            {filtered.map((log) => (
              <div
                key={log.id}
                className="grid grid-cols-[140px_80px_1fr_70px] gap-4 px-4 py-3 border-t border-border items-center hover-elevate"
                data-testid={`audit-row-${log.id}`}
              >
                <span className="text-[11px] text-muted-foreground font-mono whitespace-nowrap" data-testid={`audit-time-${log.id}`}>
                  {new Date(log.createdAt).toLocaleString()}
                </span>
                <div>
                  <SeverityBadge severity={log.severity} />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="text-sm font-medium" data-testid={`audit-action-${log.id}`}>{log.action}</p>
                    {log.actor && (
                      <span className="text-[10px] text-muted-foreground font-mono bg-muted/50 rounded px-1">
                        {log.actor}
                      </span>
                    )}
                  </div>
                  {log.details && (
                    <p className="text-xs text-muted-foreground mt-0.5 truncate">{log.details}</p>
                  )}
                  {log.taskId && (
                    <p className="text-[10px] text-muted-foreground font-mono mt-1">
                      Task: {log.taskId.slice(0, 8)}...
                    </p>
                  )}
                </div>
                {log.checksum ? (
                  <span className="text-[9px] text-muted-foreground font-mono text-right" data-testid={`audit-hash-${log.id}`}>
                    {log.checksum.slice(0, 8)}
                  </span>
                ) : (
                  <span />
                )}
              </div>
            ))}
          </div>
        )}
      </div>
      <AskICEButton promptAr="حلل سجلات التدقيق وأظهر الأنماط المهمة" promptEn="Analyze audit logs and show important patterns" />
    </div>
  );
}

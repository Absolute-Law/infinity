import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import type { AuditLog } from "@shared/schema";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { SeverityBadge } from "@/components/status-badge";
import { ScrollArea } from "@/components/ui/scroll-area";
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
      a.download = `ice-audit-log-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      toast({ title: t("audit.exported", "Exported"), description: t("audit.exportedDesc", "Audit log exported as JSON.") });
    } catch (err: any) {
      toast({ title: t("audit.exportFailed", "Export Failed"), description: err.message, variant: "destructive" });
    }
  };

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-xl font-bold flex items-center gap-2">
            <ScrollText className="w-5 h-5 text-primary" />
            {t("audit.title", "Audit Trail")}
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {t("audit.subtitle", "Immutable, hash-chained event log with cryptographic integrity verification")}
          </p>
        </div>
        <Button variant="outline" className="gap-2" onClick={handleExport} data-testid="button-export-logs">
          <Download className="w-4 h-4" />
          {t("audit.export", "Export JSON")}
        </Button>
      </div>

      <div className="flex items-center gap-3 flex-wrap">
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
        <Select value={severityFilter} onValueChange={setSeverityFilter}>
          <SelectTrigger className="w-[130px]" data-testid="select-severity-filter">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t("audit.filters.all", "All")}</SelectItem>
            <SelectItem value="info">{t("audit.filters.info", "Info")}</SelectItem>
            <SelectItem value="warning">{t("audit.filters.warn", "Warning")}</SelectItem>
            <SelectItem value="error">{t("audit.filters.error", "Error")}</SelectItem>
            <SelectItem value="critical">{t("audit.filters.critical", "Critical")}</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {isLoading ? (
        <Card>
          <CardContent className="p-4 space-y-3">
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="flex items-center gap-3">
                <Skeleton className="h-3 w-[140px]" />
                <Skeleton className="h-5 w-12" />
                <Skeleton className="h-3 w-1/3" />
              </div>
            ))}
          </CardContent>
        </Card>
      ) : filtered.length === 0 ? (
        <Card>
          <CardContent className="p-12 text-center">
            <ShieldCheck className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
            <h3 className="text-sm font-medium mb-1">{t("audit.noLogs", "No audit logs found")}</h3>
            <p className="text-xs text-muted-foreground">
              {searchQuery || severityFilter !== "all"
                ? t("audit.noMatch", "No entries match your current filters.")
                : t("audit.allRecorded", "All system actions will be recorded here.")}
            </p>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2 p-4 pb-2">
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-medium">{t("audit.logEntries", "Log Entries")}</h3>
              <Badge variant="secondary" className="text-xs">{filtered.length}</Badge>
            </div>
            <div className="flex items-center gap-1 text-[10px] text-muted-foreground">
              <Link2 className="w-3 h-3" />
              {t("audit.hashChained", "Hash-chained")}
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <ScrollArea className="max-h-[600px]">
              <div className="divide-y divide-border">
                {filtered.map((log) => (
                  <div key={log.id} className="flex items-start gap-3 px-4 py-3 hover-elevate" data-testid={`audit-row-${log.id}`}>
                    <span className="text-[11px] text-muted-foreground font-mono whitespace-nowrap mt-0.5 w-[140px] flex-shrink-0">
                      {new Date(log.createdAt).toLocaleString()}
                    </span>
                    <div className="flex-shrink-0 mt-0.5">
                      <SeverityBadge severity={log.severity} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="text-sm font-medium">{log.action}</p>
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
                    {log.checksum && (
                      <span className="text-[9px] text-muted-foreground font-mono mt-0.5 flex-shrink-0">
                        {log.checksum.slice(0, 8)}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </ScrollArea>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import {
  Users,
  ShieldCheck,
  XCircle,
  Clock,
  KeyRound,
  Loader2,
  MapPin,
  Globe,
  Copy,
  Check,
  UserCheck,
  UserX,
  Activity,
  CheckCircle2,
  AlertTriangle,
  Lightbulb,
  FolderOpen,
  CalendarClock,
  Puzzle,
  Brain,
  FileText,
  BarChart3,
  Wifi,
  TrendingUp,
  Target,
  Shield,
  Sparkles,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import AdminSuperpowers from "@/components/admin-superpowers";

interface IceInvention {
  id: string;
  name: string;
  nameAr: string;
  category: string;
  status: string;
  version: string;
  metrics: {
    activationCount: number;
    successRate: number;
    lastUsed: number;
    totalProcessingMs: number;
  };
}

interface IceHealth {
  status: string;
  uptime: number;
  inventions: { total: number; active: number; standby: number; disabled: number };
  memory: { entries: number; maxSize: number };
  swarm: { activeAgents: number };
}

function IceOmegaDashboard() {
  const { t } = useTranslation();

  const { data: inventions, isLoading: invLoading } = useQuery<IceInvention[]>({
    queryKey: ["/api/ice-omega/inventions"],
    refetchInterval: 10000,
  });

  const { data: health, isLoading: healthLoading } = useQuery<IceHealth>({
    queryKey: ["/api/ice-omega/health"],
    refetchInterval: 5000,
  });

  if (invLoading || healthLoading) {
    return (
      <div className="flex items-center justify-center py-12" data-testid="loading-ice-omega">
        <Loader2 className="w-6 h-6 animate-spin text-primary" />
      </div>
    );
  }

  const h = health;
  const categoryColors: Record<string, string> = {
    cognitive: "text-cyan-500",
    defense: "text-amber-500",
    production: "text-emerald-500",
    physical: "text-purple-500",
  };

  const categoryLabels: Record<string, string> = {
    cognitive: "العقل المعرفي",
    defense: "الدفاع والتحسين",
    production: "المصانع الإنتاجية",
    physical: "الجسد المادي",
  };

  const healthStats = [
    { icon: Activity, label: t("admin.iceStatus", "حالة النظام"), value: h?.status === "operational" ? "تشغيلي" : h?.status || "-", color: "text-green-500", testId: "stat-ice-status" },
    { icon: Lightbulb, label: t("admin.iceInventions", "الاختراعات"), value: h?.inventions.total || 0, sub: `${h?.inventions.active || 0} نشط`, color: "text-cyan-500", testId: "stat-ice-inventions" },
    { icon: Brain, label: t("admin.iceMemory", "الذاكرة"), value: h?.memory.entries || 0, sub: `من ${h?.memory.maxSize || 0}`, color: "text-indigo-500", testId: "stat-ice-memory" },
    { icon: Users, label: t("admin.iceSwarm", "عملاء السرب"), value: h?.swarm.activeAgents || 0, color: "text-yellow-500", testId: "stat-ice-swarm" },
  ];

  const totalActivations = inventions?.reduce((s, i) => s + (i.metrics.activationCount || 0), 0) || 0;
  const avgSuccess = inventions?.length ? Math.round(inventions.reduce((s, i) => s + (i.metrics.successRate || 0), 0) / inventions.length) : 0;

  return (
    <div className="space-y-6" data-testid="section-ice-omega">
      <div className="border border-border rounded-lg" data-testid="stat-grid-ice">
        <div className="grid grid-cols-2 sm:grid-cols-4">
          {healthStats.map((item, idx) => {
            const Icon = item.icon;
            return (
              <div
                key={item.testId}
                className={`px-4 py-3 ${idx > 0 ? "border-l border-border" : ""}`}
                data-testid={item.testId}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-1">
                    <p className="text-xs text-muted-foreground">{item.label}</p>
                    <p className="text-2xl font-bold tabular-nums">{item.value}</p>
                    {"sub" in item && item.sub && <p className="text-[10px] text-muted-foreground">{item.sub}</p>}
                  </div>
                  <div className={`p-2 rounded-md bg-muted ${item.color}`}>
                    <Icon className="w-4 h-4" />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        <Card className="px-4 py-3" data-testid="stat-ice-total-activations">
          <p className="text-xs text-muted-foreground">إجمالي التنشيطات</p>
          <p className="text-xl font-bold tabular-nums">{totalActivations}</p>
        </Card>
        <Card className="px-4 py-3" data-testid="stat-ice-avg-success">
          <p className="text-xs text-muted-foreground">متوسط النجاح</p>
          <p className="text-xl font-bold tabular-nums">{avgSuccess}%</p>
        </Card>
        <Card className="px-4 py-3" data-testid="stat-ice-uptime">
          <p className="text-xs text-muted-foreground">وقت التشغيل</p>
          <p className="text-xl font-bold tabular-nums">{h ? Math.round(h.uptime / 60) : 0} د</p>
        </Card>
      </div>

      <div className="space-y-3">
        <h3 className="text-base font-semibold flex items-center gap-2">
          <Lightbulb className="w-4 h-4 text-primary" />
          الاختراعات الـ 27
        </h3>
        <div className="border border-border rounded-lg divide-y divide-border">
          {inventions?.map((inv, idx) => (
            <div
              key={inv.id}
              className="flex items-center justify-between gap-3 px-4 py-2.5 hover-elevate"
              data-testid={`row-invention-${inv.id}`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="text-xs text-muted-foreground font-mono w-6 shrink-0">#{String(idx + 1).padStart(2, "0")}</span>
                <div className="min-w-0">
                  <p className="text-sm font-medium truncate">{inv.nameAr || inv.name}</p>
                  <p className="text-[10px] text-muted-foreground truncate">{inv.name}</p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <Badge variant="outline" className={`text-[10px] ${categoryColors[inv.category] || ""}`}>
                  {categoryLabels[inv.category] || inv.category}
                </Badge>
                <span className="flex items-center gap-1">
                  <span className={`w-1.5 h-1.5 rounded-full ${inv.status === "active" ? "bg-green-500" : inv.status === "standby" ? "bg-yellow-500" : "bg-red-500"}`} />
                  <span className="text-[10px] text-muted-foreground">{inv.metrics.activationCount || 0}x</span>
                </span>
                <span className="text-[10px] text-muted-foreground tabular-nums">{Math.round(inv.metrics.successRate || 0)}%</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

interface AdminUser {
  id: string;
  email: string | null;
  firstName: string | null;
  lastName: string | null;
  profileImageUrl: string | null;
  status: string | null;
  approvalCode: string | null;
  isAdmin: boolean | null;
  loginCount: number | null;
  lastLoginAt: string | null;
  country: string | null;
  city: string | null;
  locale: string | null;
  createdAt: string | null;
}

interface AdminStats {
  users: {
    total: number;
    online: number;
    approved: number;
    pending: number;
    rejected: number;
    totalLogins: number;
    countries: Record<string, number>;
  };
  tasks: {
    total: number;
    completed: number;
    failed: number;
    executing: number;
    pending: number;
    today: number;
    thisWeek: number;
  };
  incidents: { total: number };
  runs: { total: number; success: number; successRate: number };
  projects: { total: number; promising: number };
  scheduled: { total: number; enabled: number };
  plugins: { total: number; enabled: number };
  memory: { entries: number; summaries: number };
  audit: { total: number; today: number; actionLogs: number };
}

function formatDate(dateStr: string | null) {
  if (!dateStr) return "-";
  return new Date(dateStr).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function StatusBadge({ status }: { status: string | null }) {
  const { t } = useTranslation();
  switch (status) {
    case "approved":
      return <Badge variant="default" data-testid="badge-status-approved"><ShieldCheck className="w-3 h-3 mr-1" />{t("admin.approved", "Approved")}</Badge>;
    case "pending":
      return <Badge variant="secondary" data-testid="badge-status-pending"><Clock className="w-3 h-3 mr-1" />{t("admin.pending", "Pending")}</Badge>;
    case "approved_pending_code":
      return <Badge variant="outline" data-testid="badge-status-code"><KeyRound className="w-3 h-3 mr-1" />{t("admin.awaitingCode", "Code Sent")}</Badge>;
    case "rejected":
      return <Badge variant="destructive" data-testid="badge-status-rejected"><XCircle className="w-3 h-3 mr-1" />{t("admin.rejected", "Rejected")}</Badge>;
    default:
      return <Badge variant="secondary">{status || "unknown"}</Badge>;
  }
}

export default function AdminPage() {
  const { t } = useTranslation();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [approvedCode, setApprovedCode] = useState<Record<string, string>>({});
  const [activeTab, setActiveTab] = useState("overview");

  const { data: stats, isLoading: statsLoading } = useQuery<AdminStats>({
    queryKey: ["/api/admin/stats"],
    refetchInterval: 15000,
  });

  const { data: allUsers, isLoading: usersLoading } = useQuery<AdminUser[]>({
    queryKey: ["/api/admin/all-users"],
    refetchInterval: 10000,
  });

  const approveMutation = useMutation({
    mutationFn: async (userId: string) => {
      const res = await apiRequest("POST", `/api/admin/approve/${userId}`);
      return res.json();
    },
    onSuccess: (data, userId) => {
      if (data.code) {
        setApprovedCode(prev => ({ ...prev, [userId]: data.code }));
        toast({ title: t("admin.approvedSuccess", "User approved! Code: {{code}}", { code: data.code }) });
      }
      queryClient.invalidateQueries({ queryKey: ["/api/admin/all-users"] });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/stats"] });
    },
    onError: () => {
      toast({ title: t("admin.approveError", "Failed to approve user"), variant: "destructive" });
    },
  });

  const rejectMutation = useMutation({
    mutationFn: async (userId: string) => {
      await apiRequest("POST", `/api/admin/reject/${userId}`);
    },
    onSuccess: () => {
      toast({ title: t("admin.rejectedSuccess", "User rejected") });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/all-users"] });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/stats"] });
    },
    onError: () => {
      toast({ title: t("admin.rejectError", "Failed to reject user"), variant: "destructive" });
    },
  });

  const copyCode = (code: string, userId: string) => {
    navigator.clipboard.writeText(code);
    setCopiedCode(userId);
    setTimeout(() => setCopiedCode(null), 2000);
  };

  const pendingUsers = allUsers?.filter(u => u.status === "pending") || [];
  const approvedUsers = allUsers?.filter(u => u.status === "approved") || [];
  const codePendingUsers = allUsers?.filter(u => u.status === "approved_pending_code") || [];

  if (statsLoading || usersLoading) {
    return (
      <div className="flex items-center justify-center h-full" data-testid="loading-admin">
        <Loader2 className="w-6 h-6 animate-spin text-primary" />
      </div>
    );
  }

  const s = stats;

  const overviewStats = [
    { icon: Users, label: t("admin.totalUsers", "Total Users"), value: s?.users.total || 0, sub: `${s?.users.online || 0} ${t("admin.online", "online")}`, color: "text-blue-500", testId: "stat-total-users" },
    { icon: Wifi, label: t("admin.onlineNow", "Online Now"), value: s?.users.online || 0, color: "text-green-500", testId: "stat-online-users" },
    { icon: Activity, label: t("admin.activeTasks", "Active Tasks"), value: s?.tasks.executing || 0, sub: `${s?.tasks.pending || 0} ${t("admin.pendingCount", "pending")}`, color: "text-yellow-500", testId: "stat-active-tasks" },
    { icon: CheckCircle2, label: t("admin.completedTasks", "Completed"), value: s?.tasks.completed || 0, color: "text-green-500", testId: "stat-completed-tasks" },
    { icon: Target, label: t("admin.totalTasks", "Total Tasks"), value: s?.tasks.total || 0, sub: `${s?.tasks.today || 0} ${t("admin.today", "today")}`, color: "text-primary", testId: "stat-total-tasks" },
    { icon: AlertTriangle, label: t("admin.failedTasks", "Failed"), value: s?.tasks.failed || 0, color: "text-destructive", testId: "stat-failed-tasks" },
    { icon: FolderOpen, label: t("admin.totalProjects", "Projects"), value: s?.projects.total || 0, sub: `${s?.projects.promising || 0} ${t("admin.promising", "promising")}`, color: "text-purple-500", testId: "stat-projects" },
    { icon: Shield, label: t("admin.incidents", "Incidents"), value: s?.incidents.total || 0, color: "text-red-500", testId: "stat-incidents" },
  ];

  const userStats = [
    { icon: Users, label: t("admin.totalUsers", "Total Users"), value: s?.users.total || 0, color: "text-blue-500", testId: "stat-users-total" },
    { icon: ShieldCheck, label: t("admin.approvedCount", "Approved"), value: s?.users.approved || 0, color: "text-green-500", testId: "stat-users-approved" },
    { icon: Clock, label: t("admin.pendingCount", "Pending"), value: s?.users.pending || 0, color: "text-yellow-500", testId: "stat-users-pending" },
    { icon: XCircle, label: t("admin.rejectedCount", "Rejected"), value: s?.users.rejected || 0, color: "text-destructive", testId: "stat-users-rejected" },
  ];

  const systemStats = [
    { icon: CalendarClock, label: t("admin.scheduledTasks", "Scheduled Tasks"), value: s?.scheduled.total || 0, sub: `${s?.scheduled.enabled || 0} ${t("admin.enabled", "enabled")}`, color: "text-blue-500", testId: "stat-scheduled" },
    { icon: Puzzle, label: t("admin.plugins", "Plugins"), value: s?.plugins.total || 0, sub: `${s?.plugins.enabled || 0} ${t("admin.enabled", "enabled")}`, color: "text-purple-500", testId: "stat-plugins" },
    { icon: Brain, label: t("admin.memoryEntries", "Memory"), value: s?.memory.entries || 0, sub: `${s?.memory.summaries || 0} ${t("admin.summaries", "summaries")}`, color: "text-indigo-500", testId: "stat-memory" },
    { icon: FileText, label: t("admin.auditLogs", "Audit Logs"), value: s?.audit.total || 0, sub: `${s?.audit.today || 0} ${t("admin.today", "today")}`, color: "text-orange-500", testId: "stat-audit" },
    { icon: Activity, label: t("admin.actionLogs", "Action Logs"), value: s?.audit.actionLogs || 0, color: "text-cyan-500", testId: "stat-action-logs" },
    { icon: FolderOpen, label: t("admin.totalProjects", "Projects"), value: s?.projects.total || 0, sub: `${s?.projects.promising || 0} ${t("admin.promising", "promising")}`, color: "text-emerald-500", testId: "stat-sys-projects" },
    { icon: Shield, label: t("admin.incidents", "Incidents"), value: s?.incidents.total || 0, color: "text-red-500", testId: "stat-sys-incidents" },
    { icon: TrendingUp, label: t("admin.successRate", "Success Rate"), value: `${s?.runs.successRate || 0}%`, sub: `${s?.runs.total || 0} ${t("admin.totalRuns", "runs")}`, color: "text-green-500", testId: "stat-success-rate" },
  ];

  const taskProgressItems = [
    { label: t("admin.completedTasks", "Completed"), val: s?.tasks.completed || 0, total: s?.tasks.total || 1, color: "bg-green-500" },
    { label: t("admin.failedTasks", "Failed"), val: s?.tasks.failed || 0, total: s?.tasks.total || 1, color: "bg-destructive" },
    { label: t("admin.activeTasks", "Active"), val: s?.tasks.executing || 0, total: s?.tasks.total || 1, color: "bg-yellow-500" },
    { label: t("admin.pendingCount", "Pending"), val: s?.tasks.pending || 0, total: s?.tasks.total || 1, color: "bg-muted-foreground" },
  ];

  function renderStatGrid(items: typeof overviewStats) {
    return (
      <div className="border border-border rounded-lg" data-testid="stat-grid">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4">
          {items.map((item, idx) => {
            const Icon = item.icon;
            return (
              <div
                key={item.testId}
                className={`px-4 py-3 ${idx >= (items.length <= 4 ? 0 : 0) ? "" : ""} ${idx > 0 ? "border-t sm:border-t-0" : ""} ${idx % 4 !== 0 ? "sm:border-l" : ""} border-border`}
                data-testid={item.testId}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-1">
                    <p className="text-xs text-muted-foreground">{item.label}</p>
                    <p className="text-2xl font-bold tabular-nums" data-testid={`value-${item.testId}`}>{item.value}</p>
                    {item.sub && <p className="text-[10px] text-muted-foreground">{item.sub}</p>}
                  </div>
                  <div className={`p-2 rounded-md bg-muted ${item.color}`}>
                    <Icon className="w-4 h-4" />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  function renderUserRow(user: AdminUser, variant: "pending" | "code" | "all") {
    return (
      <div
        key={user.id}
        className="flex items-center justify-between gap-4 px-4 py-3 border-t border-border hover-elevate"
        data-testid={`row-user-${variant}-${user.id}`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <Avatar className="w-9 h-9 shrink-0">
            <AvatarImage src={user.profileImageUrl || undefined} />
            <AvatarFallback className="text-xs">{(user.firstName?.[0] || "U").toUpperCase()}</AvatarFallback>
          </Avatar>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <p className="text-sm font-medium truncate" data-testid={`text-username-${user.id}`}>{user.firstName} {user.lastName}</p>
              {variant === "all" && <StatusBadge status={user.status} />}
              {variant === "all" && user.isAdmin && <Badge variant="outline" className="text-[10px]">{t("admin.adminBadge", "Admin")}</Badge>}
            </div>
            <p className="text-xs text-muted-foreground truncate" data-testid={`text-email-${user.id}`}>{user.email || "-"}</p>
            <div className="flex items-center gap-3 mt-0.5 flex-wrap">
              {user.country && (
                <span className="text-[10px] text-muted-foreground flex items-center gap-0.5">
                  <MapPin className="w-2.5 h-2.5" />{user.country}{user.city ? `, ${user.city}` : ""}
                </span>
              )}
              {variant === "all" && user.locale && (
                <span className="text-[10px] text-muted-foreground flex items-center gap-0.5">
                  <Globe className="w-2.5 h-2.5" />{user.locale}
                </span>
              )}
              {variant === "all" && (
                <span className="text-[10px] text-muted-foreground">
                  {t("admin.logins", "Logins")}: {user.loginCount || 0}
                </span>
              )}
              <span className="text-[10px] text-muted-foreground">{formatDate(user.createdAt)}</span>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {(variant === "pending" || (variant === "all" && user.status === "pending")) && (
            <>
              <Button size="sm" onClick={() => approveMutation.mutate(user.id)} disabled={approveMutation.isPending} data-testid={`button-approve-${variant}-${user.id}`}>
                <UserCheck className="w-3.5 h-3.5 mr-1" />{t("admin.approve", "Approve")}
              </Button>
              <Button size="sm" variant="destructive" onClick={() => rejectMutation.mutate(user.id)} disabled={rejectMutation.isPending} data-testid={`button-reject-${variant}-${user.id}`}>
                <UserX className="w-3.5 h-3.5 mr-1" />{t("admin.reject", "Reject")}
              </Button>
            </>
          )}
          {(variant === "code" || (variant === "all" && user.status === "approved_pending_code")) && (user.approvalCode || approvedCode[user.id]) && (
            <div className="flex items-center gap-1">
              <code className="text-xs font-mono bg-muted px-2 py-0.5 rounded" data-testid={`text-code-${user.id}`}>
                {user.approvalCode || approvedCode[user.id]}
              </code>
              <Button size="icon" variant="ghost" onClick={() => copyCode(user.approvalCode || approvedCode[user.id], user.id)} data-testid={`button-copy-code-${user.id}`}>
                {copiedCode === user.id ? <Check className="w-3.5 h-3.5 text-green-500" /> : <Copy className="w-3.5 h-3.5" />}
              </Button>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="h-full overflow-y-auto p-8">
      <div className="max-w-5xl mx-auto">
        <div className="flex items-center justify-between gap-4 mb-8 flex-wrap">
          <h1 className="text-3xl font-bold text-foreground flex items-center gap-3" data-testid="text-admin-title">
            <Users className="w-7 h-7" />
            {t("admin.dashboardTitle", "Admin Dashboard")}
          </h1>
          <div className="flex items-center gap-2">
            <Badge variant="outline" className="gap-1.5" data-testid="badge-online-count">
              <Wifi className="w-3 h-3 text-green-500" />
              {s?.users.online || 0} {t("admin.online", "Online")}
            </Badge>
            <Badge variant="outline" className="gap-1.5" data-testid="badge-active-count">
              <Activity className="w-3 h-3 text-primary" />
              {s?.tasks.executing || 0} {t("admin.activeAgents", "Active")}
            </Badge>
          </div>
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList data-testid="tabs-admin">
            <TabsTrigger value="overview" data-testid="tab-overview">{t("admin.tabOverview", "Overview")}</TabsTrigger>
            <TabsTrigger value="users" data-testid="tab-users">{t("admin.tabUsers", "Users")}</TabsTrigger>
            <TabsTrigger value="system" data-testid="tab-system">{t("admin.tabSystem", "System")}</TabsTrigger>
            <TabsTrigger value="superpowers" data-testid="tab-superpowers" className="gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />{t("admin.tabSuperpowers", "Superpowers")}
            </TabsTrigger>
            <TabsTrigger value="ice-omega" data-testid="tab-ice-omega" className="gap-1.5">
              <Brain className="w-3.5 h-3.5" />{t("admin.tabIceOmega", "ICE Omega")}
            </TabsTrigger>
          </TabsList>

          <TabsContent value="overview" className="space-y-6 mt-4">
            {renderStatGrid(overviewStats)}

            {pendingUsers.length > 0 && (
              <div className="space-y-3">
                <h2 className="text-lg font-semibold flex items-center gap-2" data-testid="text-pending-title">
                  <Clock className="w-5 h-5 text-yellow-500" />
                  {t("admin.pendingApprovals", "Pending Approvals")}
                  <Badge variant="secondary">{pendingUsers.length}</Badge>
                </h2>
                <div className="border border-border rounded-lg">
                  {pendingUsers.map(user => renderUserRow(user, "pending"))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="border border-border rounded-lg" data-testid="card-task-summary">
                <div className="px-4 py-2.5 bg-muted/50 rounded-t-lg">
                  <h3 className="text-sm font-semibold flex items-center gap-2">
                    <BarChart3 className="w-4 h-4 text-primary" />
                    {t("admin.taskSummary", "Task Summary")}
                  </h3>
                </div>
                <div className="p-4 space-y-2">
                  {taskProgressItems.map(item => (
                    <div key={item.label} className="space-y-1">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="text-muted-foreground">{item.label}</span>
                        <span className="font-medium tabular-nums" data-testid={`value-task-${item.label}`}>{item.val}</span>
                      </div>
                      <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                        <div className={`h-full rounded-full ${item.color}`} style={{ width: `${Math.min(100, (item.val / Math.max(1, item.total)) * 100)}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="border border-border rounded-lg" data-testid="card-execution-summary">
                <div className="px-4 py-2.5 bg-muted/50 rounded-t-lg">
                  <h3 className="text-sm font-semibold flex items-center gap-2">
                    <TrendingUp className="w-4 h-4 text-primary" />
                    {t("admin.executionSummary", "Execution & Runs")}
                  </h3>
                </div>
                <div className="p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs text-muted-foreground">{t("admin.totalRuns", "Total Runs")}</span>
                    <span className="text-sm font-bold tabular-nums" data-testid="value-total-runs">{s?.runs.total || 0}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs text-muted-foreground">{t("admin.successfulRuns", "Successful")}</span>
                    <span className="text-sm font-bold tabular-nums text-green-500" data-testid="value-successful-runs">{s?.runs.success || 0}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs text-muted-foreground">{t("admin.successRate", "Success Rate")}</span>
                    <span className="text-sm font-bold tabular-nums" data-testid="value-success-rate">{s?.runs.successRate || 0}%</span>
                  </div>
                  <div className="h-2 bg-muted rounded-full overflow-hidden">
                    <div className="h-full rounded-full bg-green-500" style={{ width: `${s?.runs.successRate || 0}%` }} />
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-1 border-t border-border">
                    <span className="text-xs text-muted-foreground">{t("admin.tasksThisWeek", "This Week")}</span>
                    <span className="text-sm font-bold tabular-nums" data-testid="value-tasks-week">{s?.tasks.thisWeek || 0}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs text-muted-foreground">{t("admin.tasksToday", "Today")}</span>
                    <span className="text-sm font-bold tabular-nums" data-testid="value-tasks-today">{s?.tasks.today || 0}</span>
                  </div>
                </div>
              </div>
            </div>
          </TabsContent>

          <TabsContent value="users" className="space-y-6 mt-4">
            {renderStatGrid(userStats)}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="border border-border rounded-lg p-4 space-y-3" data-testid="card-login-stats">
                <h3 className="text-sm font-semibold" data-testid="text-login-stats-title">{t("admin.loginStats", "Login Statistics")}</h3>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-muted-foreground">{t("admin.totalLoginsLabel", "Total Logins")}</span>
                  <span className="text-lg font-bold tabular-nums" data-testid="value-total-logins">{s?.users.totalLogins || 0}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-muted-foreground">{t("admin.onlineNow", "Online Now")}</span>
                  <Badge variant="default" className="gap-1" data-testid="badge-online-now"><Wifi className="w-3 h-3" />{s?.users.online || 0}</Badge>
                </div>
              </div>

              {s?.users.countries && Object.keys(s.users.countries).length > 0 && (
                <div className="border border-border rounded-lg p-4 space-y-3" data-testid="card-countries">
                  <h3 className="text-sm font-semibold flex items-center gap-2" data-testid="text-countries-title">
                    <Globe className="w-4 h-4" />
                    {t("admin.userCountries", "User Countries")}
                  </h3>
                  <div className="space-y-1.5 max-h-32 overflow-y-auto">
                    {Object.entries(s.users.countries).sort(([, a], [, b]) => b - a).map(([country, cnt]) => (
                      <div key={country} className="flex items-center justify-between gap-2 text-xs" data-testid={`row-country-${country}`}>
                        <span className="text-muted-foreground">{country}</span>
                        <span className="font-medium tabular-nums">{cnt}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {codePendingUsers.length > 0 && (
              <div className="space-y-3">
                <h2 className="text-lg font-semibold flex items-center gap-2" data-testid="text-code-pending-title">
                  <KeyRound className="w-5 h-5 text-primary" />
                  {t("admin.awaitingCodeEntry", "Awaiting Code Entry")}
                  <Badge variant="secondary">{codePendingUsers.length}</Badge>
                </h2>
                <div className="border border-border rounded-lg">
                  {codePendingUsers.map(user => renderUserRow(user, "code"))}
                </div>
              </div>
            )}

            <div className="space-y-3">
              <h2 className="text-lg font-semibold flex items-center gap-2" data-testid="text-all-users-title">
                <Users className="w-5 h-5" />
                {t("admin.allUsers", "All Users")}
                <Badge variant="secondary" data-testid="badge-user-count">{allUsers?.length || 0}</Badge>
              </h2>
              <div className="border border-border rounded-lg">
                {allUsers?.map(user => renderUserRow(user, "all"))}
              </div>
            </div>
          </TabsContent>

          <TabsContent value="system" className="space-y-6 mt-4">
            {renderStatGrid(systemStats)}

            <div className="border border-border rounded-lg" data-testid="card-system-health">
              <div className="px-4 py-2.5 bg-muted/50 rounded-t-lg">
                <h3 className="text-sm font-semibold flex items-center gap-2">
                  <Activity className="w-4 h-4 text-primary" />
                  {t("admin.systemHealth", "System Health")}
                </h3>
              </div>
              <div className="p-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {[
                    { label: t("admin.database", "Database"), status: "operational" },
                    { label: t("admin.aiModels", "AI Models (20)"), status: "operational" },
                    { label: t("admin.tools", "Tools (28)"), status: "operational" },
                    { label: t("admin.authentication", "Authentication"), status: "operational" },
                  ].map(item => (
                    <div key={item.label} className="flex items-center justify-between gap-2 p-3 rounded-md bg-muted/50" data-testid={`health-${item.label}`}>
                      <span className="text-xs font-medium">{item.label}</span>
                      <Badge variant="default" className="text-[10px]">
                        <CheckCircle2 className="w-3 h-3 mr-1" />
                        {t("admin.operational", "Operational")}
                      </Badge>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </TabsContent>

          <TabsContent value="superpowers" className="mt-4">
            <AdminSuperpowers />
          </TabsContent>

          <TabsContent value="ice-omega" className="space-y-6 mt-4">
            <IceOmegaDashboard />
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}

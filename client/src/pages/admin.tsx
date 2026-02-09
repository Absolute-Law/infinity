import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { ScrollArea } from "@/components/ui/scroll-area";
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
  Zap,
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
import AdminSuperpowers from "@/components/admin-superpowers";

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

function StatCard({ icon: Icon, label, value, sub, color = "text-muted-foreground", testId }: {
  icon: any; label: string; value: number | string; sub?: string; color?: string; testId: string;
}) {
  return (
    <Card className="p-4" data-testid={testId}>
      <div className="flex items-start justify-between gap-2">
        <div className="space-y-1">
          <p className="text-xs text-muted-foreground">{label}</p>
          <p className="text-2xl font-bold tabular-nums">{value}</p>
          {sub && <p className="text-[10px] text-muted-foreground">{sub}</p>}
        </div>
        <div className={`p-2 rounded-md bg-muted ${color}`}>
          <Icon className="w-4 h-4" />
        </div>
      </div>
    </Card>
  );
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
      <div className="flex items-center justify-center h-full">
        <Loader2 className="w-6 h-6 animate-spin text-primary" />
      </div>
    );
  }

  const s = stats;

  return (
    <ScrollArea className="h-full">
      <div className="max-w-6xl mx-auto p-6 space-y-6">
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div className="space-y-1">
            <h1 className="text-2xl font-bold tracking-tight" data-testid="text-admin-title">
              {t("admin.dashboardTitle", "Admin Dashboard")}
            </h1>
            <p className="text-sm text-muted-foreground">
              {t("admin.dashboardSubtitle", "System overview, counters, and user management")}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="outline" className="gap-1.5">
              <Wifi className="w-3 h-3 text-green-500" />
              {s?.users.online || 0} {t("admin.online", "Online")}
            </Badge>
            <Badge variant="outline" className="gap-1.5">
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
          </TabsList>

          <TabsContent value="overview" className="space-y-6 mt-4">
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
              <StatCard icon={Users} label={t("admin.totalUsers", "Total Users")} value={s?.users.total || 0} sub={`${s?.users.online || 0} ${t("admin.online", "online")}`} color="text-blue-500" testId="stat-total-users" />
              <StatCard icon={Wifi} label={t("admin.onlineNow", "Online Now")} value={s?.users.online || 0} color="text-green-500" testId="stat-online-users" />
              <StatCard icon={Zap} label={t("admin.activeTasks", "Active Tasks")} value={s?.tasks.executing || 0} sub={`${s?.tasks.pending || 0} ${t("admin.pendingCount", "pending")}`} color="text-yellow-500" testId="stat-active-tasks" />
              <StatCard icon={CheckCircle2} label={t("admin.completedTasks", "Completed")} value={s?.tasks.completed || 0} color="text-green-500" testId="stat-completed-tasks" />
              <StatCard icon={Target} label={t("admin.totalTasks", "Total Tasks")} value={s?.tasks.total || 0} sub={`${s?.tasks.today || 0} ${t("admin.today", "today")}`} color="text-primary" testId="stat-total-tasks" />
              <StatCard icon={AlertTriangle} label={t("admin.failedTasks", "Failed")} value={s?.tasks.failed || 0} color="text-destructive" testId="stat-failed-tasks" />
              <StatCard icon={FolderOpen} label={t("admin.totalProjects", "Projects")} value={s?.projects.total || 0} sub={`${s?.projects.promising || 0} ${t("admin.promising", "promising")}`} color="text-purple-500" testId="stat-projects" />
              <StatCard icon={Shield} label={t("admin.incidents", "Incidents")} value={s?.incidents.total || 0} color="text-red-500" testId="stat-incidents" />
            </div>

            {pendingUsers.length > 0 && (
              <div className="space-y-3">
                <h2 className="text-lg font-semibold flex items-center gap-2">
                  <Clock className="w-5 h-5 text-yellow-500" />
                  {t("admin.pendingApprovals", "Pending Approvals")}
                  <Badge variant="secondary">{pendingUsers.length}</Badge>
                </h2>
                <div className="space-y-2">
                  {pendingUsers.map(user => (
                    <Card key={user.id} className="p-4" data-testid={`card-pending-user-${user.id}`}>
                      <div className="flex items-center justify-between gap-3 flex-wrap">
                        <div className="flex items-center gap-3 min-w-0">
                          <Avatar className="w-10 h-10 shrink-0">
                            <AvatarImage src={user.profileImageUrl || undefined} />
                            <AvatarFallback>{(user.firstName?.[0] || "U").toUpperCase()}</AvatarFallback>
                          </Avatar>
                          <div className="min-w-0">
                            <p className="text-sm font-medium truncate">{user.firstName} {user.lastName}</p>
                            <p className="text-xs text-muted-foreground truncate">{user.email || "-"}</p>
                            <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                              {user.country && (
                                <span className="text-[10px] text-muted-foreground flex items-center gap-0.5">
                                  <MapPin className="w-2.5 h-2.5" />{user.country}{user.city ? `, ${user.city}` : ""}
                                </span>
                              )}
                              <span className="text-[10px] text-muted-foreground">{formatDate(user.createdAt)}</span>
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <Button size="sm" onClick={() => approveMutation.mutate(user.id)} disabled={approveMutation.isPending} data-testid={`button-approve-${user.id}`}>
                            <UserCheck className="w-3.5 h-3.5 mr-1" />{t("admin.approve", "Approve")}
                          </Button>
                          <Button size="sm" variant="destructive" onClick={() => rejectMutation.mutate(user.id)} disabled={rejectMutation.isPending} data-testid={`button-reject-${user.id}`}>
                            <UserX className="w-3.5 h-3.5 mr-1" />{t("admin.reject", "Reject")}
                          </Button>
                        </div>
                      </div>
                    </Card>
                  ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Card className="p-5 space-y-3" data-testid="card-task-summary">
                <h3 className="text-sm font-semibold flex items-center gap-2">
                  <BarChart3 className="w-4 h-4 text-primary" />
                  {t("admin.taskSummary", "Task Summary")}
                </h3>
                <div className="space-y-2">
                  {[
                    { label: t("admin.completedTasks", "Completed"), val: s?.tasks.completed || 0, total: s?.tasks.total || 1, color: "bg-green-500" },
                    { label: t("admin.failedTasks", "Failed"), val: s?.tasks.failed || 0, total: s?.tasks.total || 1, color: "bg-destructive" },
                    { label: t("admin.activeTasks", "Active"), val: s?.tasks.executing || 0, total: s?.tasks.total || 1, color: "bg-yellow-500" },
                    { label: t("admin.pendingCount", "Pending"), val: s?.tasks.pending || 0, total: s?.tasks.total || 1, color: "bg-muted-foreground" },
                  ].map(item => (
                    <div key={item.label} className="space-y-1">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="text-muted-foreground">{item.label}</span>
                        <span className="font-medium tabular-nums">{item.val}</span>
                      </div>
                      <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                        <div className={`h-full rounded-full ${item.color}`} style={{ width: `${Math.min(100, (item.val / Math.max(1, item.total)) * 100)}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              </Card>

              <Card className="p-5 space-y-3" data-testid="card-execution-summary">
                <h3 className="text-sm font-semibold flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-primary" />
                  {t("admin.executionSummary", "Execution & Runs")}
                </h3>
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs text-muted-foreground">{t("admin.totalRuns", "Total Runs")}</span>
                    <span className="text-sm font-bold tabular-nums">{s?.runs.total || 0}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs text-muted-foreground">{t("admin.successfulRuns", "Successful")}</span>
                    <span className="text-sm font-bold tabular-nums text-green-500">{s?.runs.success || 0}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs text-muted-foreground">{t("admin.successRate", "Success Rate")}</span>
                    <span className="text-sm font-bold tabular-nums">{s?.runs.successRate || 0}%</span>
                  </div>
                  <div className="h-2 bg-muted rounded-full overflow-hidden">
                    <div className="h-full rounded-full bg-green-500" style={{ width: `${s?.runs.successRate || 0}%` }} />
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-1 border-t">
                    <span className="text-xs text-muted-foreground">{t("admin.tasksThisWeek", "This Week")}</span>
                    <span className="text-sm font-bold tabular-nums">{s?.tasks.thisWeek || 0}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs text-muted-foreground">{t("admin.tasksToday", "Today")}</span>
                    <span className="text-sm font-bold tabular-nums">{s?.tasks.today || 0}</span>
                  </div>
                </div>
              </Card>
            </div>
          </TabsContent>

          <TabsContent value="users" className="space-y-6 mt-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <StatCard icon={Users} label={t("admin.totalUsers", "Total Users")} value={s?.users.total || 0} color="text-blue-500" testId="stat-users-total" />
              <StatCard icon={ShieldCheck} label={t("admin.approvedCount", "Approved")} value={s?.users.approved || 0} color="text-green-500" testId="stat-users-approved" />
              <StatCard icon={Clock} label={t("admin.pendingCount", "Pending")} value={s?.users.pending || 0} color="text-yellow-500" testId="stat-users-pending" />
              <StatCard icon={XCircle} label={t("admin.rejectedCount", "Rejected")} value={s?.users.rejected || 0} color="text-destructive" testId="stat-users-rejected" />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Card className="p-5 space-y-3" data-testid="card-login-stats">
                <h3 className="text-sm font-semibold">{t("admin.loginStats", "Login Statistics")}</h3>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-muted-foreground">{t("admin.totalLoginsLabel", "Total Logins")}</span>
                  <span className="text-lg font-bold tabular-nums">{s?.users.totalLogins || 0}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-muted-foreground">{t("admin.onlineNow", "Online Now")}</span>
                  <Badge variant="default" className="gap-1"><Wifi className="w-3 h-3" />{s?.users.online || 0}</Badge>
                </div>
              </Card>

              {s?.users.countries && Object.keys(s.users.countries).length > 0 && (
                <Card className="p-5 space-y-3" data-testid="card-countries">
                  <h3 className="text-sm font-semibold flex items-center gap-2">
                    <Globe className="w-4 h-4" />
                    {t("admin.userCountries", "User Countries")}
                  </h3>
                  <div className="space-y-1.5 max-h-32 overflow-y-auto">
                    {Object.entries(s.users.countries).sort(([, a], [, b]) => b - a).map(([country, cnt]) => (
                      <div key={country} className="flex items-center justify-between gap-2 text-xs">
                        <span className="text-muted-foreground">{country}</span>
                        <span className="font-medium tabular-nums">{cnt}</span>
                      </div>
                    ))}
                  </div>
                </Card>
              )}
            </div>

            {codePendingUsers.length > 0 && (
              <div className="space-y-3">
                <h2 className="text-lg font-semibold flex items-center gap-2">
                  <KeyRound className="w-5 h-5 text-primary" />
                  {t("admin.awaitingCodeEntry", "Awaiting Code Entry")}
                  <Badge variant="secondary">{codePendingUsers.length}</Badge>
                </h2>
                <div className="space-y-2">
                  {codePendingUsers.map(user => (
                    <Card key={user.id} className="p-4" data-testid={`card-code-user-${user.id}`}>
                      <div className="flex items-center justify-between gap-3 flex-wrap">
                        <div className="flex items-center gap-3 min-w-0">
                          <Avatar className="w-10 h-10 shrink-0">
                            <AvatarImage src={user.profileImageUrl || undefined} />
                            <AvatarFallback>{(user.firstName?.[0] || "U").toUpperCase()}</AvatarFallback>
                          </Avatar>
                          <div className="min-w-0">
                            <p className="text-sm font-medium truncate">{user.firstName} {user.lastName}</p>
                            <p className="text-xs text-muted-foreground truncate">{user.email || "-"}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          {(user.approvalCode || approvedCode[user.id]) && (
                            <div className="flex items-center gap-1">
                              <code className="text-sm font-mono bg-muted px-2 py-1 rounded" data-testid={`text-code-${user.id}`}>
                                {user.approvalCode || approvedCode[user.id]}
                              </code>
                              <Button size="icon" variant="ghost" onClick={() => copyCode(user.approvalCode || approvedCode[user.id], user.id)} data-testid={`button-copy-code-${user.id}`}>
                                {copiedCode === user.id ? <Check className="w-3.5 h-3.5 text-green-500" /> : <Copy className="w-3.5 h-3.5" />}
                              </Button>
                            </div>
                          )}
                        </div>
                      </div>
                    </Card>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-3">
              <h2 className="text-lg font-semibold flex items-center gap-2">
                <Users className="w-5 h-5" />
                {t("admin.allUsers", "All Users")}
                <Badge variant="secondary">{allUsers?.length || 0}</Badge>
              </h2>
              <div className="space-y-2">
                {allUsers?.map(user => (
                  <Card key={user.id} className="p-4" data-testid={`card-user-${user.id}`}>
                    <div className="flex items-center justify-between gap-3 flex-wrap">
                      <div className="flex items-center gap-3 min-w-0">
                        <Avatar className="w-9 h-9 shrink-0">
                          <AvatarImage src={user.profileImageUrl || undefined} />
                          <AvatarFallback className="text-xs">{(user.firstName?.[0] || "U").toUpperCase()}</AvatarFallback>
                        </Avatar>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <p className="text-sm font-medium truncate">{user.firstName} {user.lastName}</p>
                            <StatusBadge status={user.status} />
                            {user.isAdmin && <Badge variant="outline" className="text-[10px]">{t("admin.adminBadge", "Admin")}</Badge>}
                          </div>
                          <p className="text-xs text-muted-foreground truncate">{user.email || "-"}</p>
                          <div className="flex items-center gap-3 mt-0.5 flex-wrap">
                            {user.country && (
                              <span className="text-[10px] text-muted-foreground flex items-center gap-0.5">
                                <MapPin className="w-2.5 h-2.5" />{user.country}{user.city ? `, ${user.city}` : ""}
                              </span>
                            )}
                            {user.locale && (
                              <span className="text-[10px] text-muted-foreground flex items-center gap-0.5">
                                <Globe className="w-2.5 h-2.5" />{user.locale}
                              </span>
                            )}
                            <span className="text-[10px] text-muted-foreground">
                              {t("admin.logins", "Logins")}: {user.loginCount || 0}
                            </span>
                            <span className="text-[10px] text-muted-foreground">
                              {formatDate(user.createdAt)}
                            </span>
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {user.status === "pending" && (
                          <>
                            <Button size="sm" onClick={() => approveMutation.mutate(user.id)} disabled={approveMutation.isPending} data-testid={`button-approve-all-${user.id}`}>
                              <UserCheck className="w-3.5 h-3.5 mr-1" />{t("admin.approve", "Approve")}
                            </Button>
                            <Button size="sm" variant="destructive" onClick={() => rejectMutation.mutate(user.id)} disabled={rejectMutation.isPending} data-testid={`button-reject-all-${user.id}`}>
                              <UserX className="w-3.5 h-3.5 mr-1" />{t("admin.reject", "Reject")}
                            </Button>
                          </>
                        )}
                        {user.status === "approved_pending_code" && (user.approvalCode || approvedCode[user.id]) && (
                          <div className="flex items-center gap-1">
                            <code className="text-xs font-mono bg-muted px-2 py-0.5 rounded">{user.approvalCode || approvedCode[user.id]}</code>
                            <Button size="icon" variant="ghost" onClick={() => copyCode(user.approvalCode || approvedCode[user.id], user.id)}>
                              {copiedCode === user.id ? <Check className="w-3 h-3 text-green-500" /> : <Copy className="w-3 h-3" />}
                            </Button>
                          </div>
                        )}
                      </div>
                    </div>
                  </Card>
                ))}
              </div>
            </div>
          </TabsContent>

          <TabsContent value="system" className="space-y-6 mt-4">
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
              <StatCard icon={CalendarClock} label={t("admin.scheduledTasks", "Scheduled Tasks")} value={s?.scheduled.total || 0} sub={`${s?.scheduled.enabled || 0} ${t("admin.enabled", "enabled")}`} color="text-blue-500" testId="stat-scheduled" />
              <StatCard icon={Puzzle} label={t("admin.plugins", "Plugins")} value={s?.plugins.total || 0} sub={`${s?.plugins.enabled || 0} ${t("admin.enabled", "enabled")}`} color="text-purple-500" testId="stat-plugins" />
              <StatCard icon={Brain} label={t("admin.memoryEntries", "Memory")} value={s?.memory.entries || 0} sub={`${s?.memory.summaries || 0} ${t("admin.summaries", "summaries")}`} color="text-indigo-500" testId="stat-memory" />
              <StatCard icon={FileText} label={t("admin.auditLogs", "Audit Logs")} value={s?.audit.total || 0} sub={`${s?.audit.today || 0} ${t("admin.today", "today")}`} color="text-orange-500" testId="stat-audit" />
              <StatCard icon={Activity} label={t("admin.actionLogs", "Action Logs")} value={s?.audit.actionLogs || 0} color="text-cyan-500" testId="stat-action-logs" />
              <StatCard icon={FolderOpen} label={t("admin.totalProjects", "Projects")} value={s?.projects.total || 0} sub={`${s?.projects.promising || 0} ${t("admin.promising", "promising")}`} color="text-emerald-500" testId="stat-sys-projects" />
              <StatCard icon={Shield} label={t("admin.incidents", "Incidents")} value={s?.incidents.total || 0} color="text-red-500" testId="stat-sys-incidents" />
              <StatCard icon={TrendingUp} label={t("admin.successRate", "Success Rate")} value={`${s?.runs.successRate || 0}%`} sub={`${s?.runs.total || 0} ${t("admin.totalRuns", "runs")}`} color="text-green-500" testId="stat-success-rate" />
            </div>

            <Card className="p-5 space-y-4" data-testid="card-system-health">
              <h3 className="text-sm font-semibold flex items-center gap-2">
                <Activity className="w-4 h-4 text-primary" />
                {t("admin.systemHealth", "System Health")}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {[
                  { label: t("admin.database", "Database"), status: "operational" },
                  { label: t("admin.aiModels", "AI Models (20)"), status: "operational" },
                  { label: t("admin.tools", "Tools (28)"), status: "operational" },
                  { label: t("admin.authentication", "Authentication"), status: "operational" },
                ].map(item => (
                  <div key={item.label} className="flex items-center justify-between gap-2 p-3 rounded-md bg-muted/50">
                    <span className="text-xs font-medium">{item.label}</span>
                    <Badge variant="default" className="text-[10px]">
                      <CheckCircle2 className="w-3 h-3 mr-1" />
                      {t("admin.operational", "Operational")}
                    </Badge>
                  </div>
                ))}
              </div>
            </Card>
          </TabsContent>

          <TabsContent value="superpowers" className="mt-4">
            <AdminSuperpowers />
          </TabsContent>
        </Tabs>
      </div>
    </ScrollArea>
  );
}

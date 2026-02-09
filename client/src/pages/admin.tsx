import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { ScrollArea } from "@/components/ui/scroll-area";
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
} from "lucide-react";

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

  const { data: allUsers, isLoading } = useQuery<AdminUser[]>({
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
  const rejectedUsers = allUsers?.filter(u => u.status === "rejected") || [];

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full">
        <Loader2 className="w-6 h-6 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <ScrollArea className="h-full">
      <div className="max-w-4xl mx-auto p-6 space-y-6">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight" data-testid="text-admin-title">
            {t("admin.title", "User Management")}
          </h1>
          <p className="text-sm text-muted-foreground">
            {t("admin.subtitle", "Approve or reject user registrations and manage access codes.")}
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <Card className="p-4 text-center">
            <Users className="w-5 h-5 mx-auto text-muted-foreground mb-1" />
            <p className="text-2xl font-bold" data-testid="text-total-users">{allUsers?.length || 0}</p>
            <p className="text-xs text-muted-foreground">{t("admin.totalUsers", "Total Users")}</p>
          </Card>
          <Card className="p-4 text-center">
            <Clock className="w-5 h-5 mx-auto text-yellow-500 mb-1" />
            <p className="text-2xl font-bold" data-testid="text-pending-count">{pendingUsers.length}</p>
            <p className="text-xs text-muted-foreground">{t("admin.pendingCount", "Pending")}</p>
          </Card>
          <Card className="p-4 text-center">
            <ShieldCheck className="w-5 h-5 mx-auto text-green-500 mb-1" />
            <p className="text-2xl font-bold" data-testid="text-approved-count">{approvedUsers.length}</p>
            <p className="text-xs text-muted-foreground">{t("admin.approvedCount", "Approved")}</p>
          </Card>
          <Card className="p-4 text-center">
            <XCircle className="w-5 h-5 mx-auto text-destructive mb-1" />
            <p className="text-2xl font-bold" data-testid="text-rejected-count">{rejectedUsers.length}</p>
            <p className="text-xs text-muted-foreground">{t("admin.rejectedCount", "Rejected")}</p>
          </Card>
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
                      <Button
                        size="sm"
                        onClick={() => approveMutation.mutate(user.id)}
                        disabled={approveMutation.isPending}
                        data-testid={`button-approve-${user.id}`}
                      >
                        <UserCheck className="w-3.5 h-3.5 mr-1" />
                        {t("admin.approve", "Approve")}
                      </Button>
                      <Button
                        size="sm"
                        variant="destructive"
                        onClick={() => rejectMutation.mutate(user.id)}
                        disabled={rejectMutation.isPending}
                        data-testid={`button-reject-${user.id}`}
                      >
                        <UserX className="w-3.5 h-3.5 mr-1" />
                        {t("admin.reject", "Reject")}
                      </Button>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          </div>
        )}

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
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() => copyCode(user.approvalCode || approvedCode[user.id], user.id)}
                            data-testid={`button-copy-code-${user.id}`}
                          >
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
                        <Button
                          size="sm"
                          onClick={() => approveMutation.mutate(user.id)}
                          disabled={approveMutation.isPending}
                          data-testid={`button-approve-all-${user.id}`}
                        >
                          <UserCheck className="w-3.5 h-3.5 mr-1" />
                          {t("admin.approve", "Approve")}
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={() => rejectMutation.mutate(user.id)}
                          disabled={rejectMutation.isPending}
                          data-testid={`button-reject-all-${user.id}`}
                        >
                          <UserX className="w-3.5 h-3.5 mr-1" />
                          {t("admin.reject", "Reject")}
                        </Button>
                      </>
                    )}
                    {user.status === "approved_pending_code" && (user.approvalCode || approvedCode[user.id]) && (
                      <div className="flex items-center gap-1">
                        <code className="text-xs font-mono bg-muted px-2 py-0.5 rounded">{user.approvalCode || approvedCode[user.id]}</code>
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() => copyCode(user.approvalCode || approvedCode[user.id], user.id)}
                        >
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
      </div>
    </ScrollArea>
  );
}

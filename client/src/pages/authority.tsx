import { useTranslation } from "react-i18next";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Shield, ShieldCheck, ShieldAlert, Lock, CheckCircle2, XCircle, RefreshCw } from "lucide-react";
import { AskICEButton } from "@/components/ask-ice-button";


interface AuthorityStatus {
  profile: {
    id: string;
    ownerId: string;
    role: string;
    status: string;
    immutable: boolean;
    createdAt: string;
  };
  integrityStatus: string;
  tamperAttempts: number;
  lastCheck: string;
}

interface VerifyResult {
  passed: boolean;
  checks: {
    authorityLocked: boolean;
    noTamperAttempts: boolean;
    auditChainIntact: boolean;
  };
  timestamp: string;
}

const policyIndicators = [
  { key: "manualOnly", labelKey: "authority.policies.manualOnly", status: "enforced" },
  { key: "immutableAuthority", labelKey: "authority.policies.immutableAuthority", status: "locked" },
  { key: "hashChain", labelKey: "authority.policies.hashChain", status: "verified" },
  { key: "twoPhase", labelKey: "authority.policies.twoPhase", status: "enforced" },
];

export default function Authority() {
  const { t } = useTranslation();

  const { data: authorityStatus, isLoading } = useQuery<AuthorityStatus>({
    queryKey: ["/api/authority/status"],
  });

  const verifyMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/authority/verify");
      return res.json() as Promise<VerifyResult>;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/authority/status"] });
    },
  });

  const isViolation = authorityStatus?.integrityStatus === "VIOLATION_DETECTED";

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-xl font-bold flex items-center gap-2" data-testid="text-authority-title">
          <Shield className="w-5 h-5 text-primary" />
          {t("authority.title")}
        </h1>
        <p className="text-sm text-muted-foreground mt-0.5" data-testid="text-authority-subtitle">
          {t("authority.subtitle")}
        </p>
      </div>

      <Card data-testid="card-authority-status">
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2 flex-wrap">
            {isViolation ? (
              <ShieldAlert className="w-5 h-5 text-destructive" />
            ) : (
              <ShieldCheck className="w-5 h-5 text-emerald-500 dark:text-emerald-400" />
            )}
            {t("authority.status")}
          </CardTitle>
          <CardDescription>{t("authority.supreme")}</CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-3">
              <Skeleton className="h-4 w-48" />
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-4 w-40" />
            </div>
          ) : authorityStatus ? (
            <div className="space-y-3">
              <div className="flex items-center gap-3 flex-wrap">
                <span className="text-sm text-muted-foreground">{t("authority.role", "Role:")}</span>
                <Badge variant="outline" className="font-mono text-xs" data-testid="badge-authority-role">
                  {authorityStatus.profile.role}
                </Badge>
              </div>
              <div className="flex items-center gap-3 flex-wrap">
                <span className="text-sm text-muted-foreground">{t("authority.statusLabel", "Status:")}</span>
                <Badge
                  variant={isViolation ? "destructive" : "outline"}
                  className={`gap-1 ${isViolation ? "" : "border-emerald-500 dark:border-emerald-400 text-emerald-600 dark:text-emerald-400"}`}
                  data-testid="badge-authority-status"
                >
                  {isViolation ? (
                    <ShieldAlert className="w-3 h-3" />
                  ) : (
                    <ShieldCheck className="w-3 h-3" />
                  )}
                  {isViolation ? "VIOLATION_DETECTED" : t("authority.active")}
                </Badge>
              </div>
              <div className="flex items-center gap-3 flex-wrap">
                <span className="text-sm text-muted-foreground">{t("authority.immutable")}:</span>
                <Badge
                  variant="outline"
                  className={`gap-1 ${authorityStatus.profile.immutable ? "border-emerald-500 dark:border-emerald-400 text-emerald-600 dark:text-emerald-400" : "border-orange-500 dark:border-orange-400 text-orange-600 dark:text-orange-400"}`}
                  data-testid="badge-authority-immutable"
                >
                  <Lock className="w-3 h-3" />
                  {authorityStatus.profile.immutable ? t("authority.locked") : "Unlocked"}
                </Badge>
              </div>
            </div>
          ) : null}
        </CardContent>
      </Card>

      <Card data-testid="card-tamper-alarms">
        <CardHeader className="pb-3">
          <CardTitle className="text-base">{t("authority.tamperAlarms")}</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <Skeleton className="h-4 w-56" />
          ) : (
            <div>
              {(authorityStatus?.tamperAttempts || 0) === 0 ? (
                <div className="flex items-center gap-2 text-sm text-muted-foreground" data-testid="text-no-tamper">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500 dark:text-emerald-400" />
                  {t("authority.noAlarms")}
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-sm" data-testid="text-tamper-count">
                    <ShieldAlert className="w-4 h-4 text-destructive" />
                    <span className="text-destructive font-medium">
                      {authorityStatus?.tamperAttempts} tamper attempt(s) detected
                    </span>
                  </div>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      <Card data-testid="card-policy-indicators">
        <CardHeader className="pb-3">
          <CardTitle className="text-base">{t("authority.policyIndicators")}</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            {policyIndicators.map((policy) => (
              <div
                key={policy.key}
                className="flex items-center justify-between gap-2 py-1.5 flex-wrap"
                data-testid={`row-policy-${policy.key}`}
              >
                <span className="text-sm">{t(policy.labelKey)}</span>
                <div className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500 dark:text-emerald-400" />
                  <span className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">
                    {policy.status}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card data-testid="card-integrity-check">
        <CardHeader className="pb-3">
          <CardTitle className="text-base">{t("authority.integrityCheck")}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <Button
            onClick={() => verifyMutation.mutate()}
            disabled={verifyMutation.isPending}
            className="gap-2"
            data-testid="button-run-integrity-check"
          >
            <RefreshCw className={`w-4 h-4 ${verifyMutation.isPending ? "animate-spin" : ""}`} />
            {verifyMutation.isPending ? "Checking..." : t("authority.runCheck")}
          </Button>

          {verifyMutation.data && (
            <div className="space-y-3" data-testid="section-integrity-result">
              <div className="flex items-center gap-2">
                {verifyMutation.data.passed ? (
                  <Badge
                    variant="outline"
                    className="gap-1 border-emerald-500 dark:border-emerald-400 text-emerald-600 dark:text-emerald-400"
                    data-testid="badge-integrity-passed"
                  >
                    <CheckCircle2 className="w-3 h-3" />
                    {t("authority.checkPassed")}
                  </Badge>
                ) : (
                  <Badge variant="destructive" className="gap-1" data-testid="badge-integrity-failed">
                    <XCircle className="w-3 h-3" />
                    {t("authority.checkFailed")}
                  </Badge>
                )}
              </div>

              <div className="bg-muted/50 rounded-md p-3 space-y-2">
                {Object.entries(verifyMutation.data.checks).map(([key, passed]) => (
                  <div key={key} className="flex items-center gap-2 text-sm" data-testid={`check-${key}`}>
                    {passed ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-500 dark:text-emerald-400 flex-shrink-0" />
                    ) : (
                      <XCircle className="w-4 h-4 text-destructive flex-shrink-0" />
                    )}
                    <span className={passed ? "text-foreground" : "text-destructive"}>
                      {key === "authorityLocked" && t("authority.checks.authorityLocked", "القفل الأمني")}
                      {key === "noTamperAttempts" && t("authority.checks.noTamperAttempts", "لا محاولات عبث")}
                      {key === "auditChainIntact" && t("authority.checks.auditChainIntact", "سلسلة التدقيق سليمة")}
                    </span>
                  </div>
                ))}
                <p className="text-[10px] text-muted-foreground font-mono mt-2">
                  {t("authority.lastCheck", { time: new Date(verifyMutation.data.timestamp).toLocaleString() })}
                </p>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
      <AskICEButton promptAr="ساعدني في إدارة الصلاحيات والأمان" promptEn="Help me manage permissions and security" />
    </div>
  );
}

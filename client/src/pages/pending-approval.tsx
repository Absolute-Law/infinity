import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useQueryClient } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { Clock, ShieldCheck, XCircle, LogOut, KeyRound, Loader2 } from "lucide-react";

interface PendingApprovalProps {
  status: string;
  needsCode: boolean;
  userName: string;
}

export default function PendingApproval({ status, needsCode, userName }: PendingApprovalProps) {
  const { t } = useTranslation();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [code, setCode] = useState("");
  const [verifying, setVerifying] = useState(false);

  const handleVerifyCode = async () => {
    if (!code.trim()) return;
    setVerifying(true);
    try {
      const res = await fetch("/api/auth/verify-code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ code: code.trim() }),
      });
      if (res.ok) {
        toast({ title: t("approval.codeAccepted", "Code accepted! Welcome to Infinity.") });
        queryClient.invalidateQueries({ queryKey: ["/api/auth/user"] });
      } else {
        toast({ title: t("approval.invalidCode", "Invalid code. Please try again."), variant: "destructive" });
      }
    } catch {
      toast({ title: t("approval.error", "Error verifying code"), variant: "destructive" });
    } finally {
      setVerifying(false);
    }
  };

  const isRejected = status === "rejected";

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-6">
      <Card className="max-w-md w-full p-8 text-center space-y-6">
        <div className="mx-auto w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center border border-primary/20">
          {isRejected ? (
            <XCircle className="w-8 h-8 text-destructive" />
          ) : needsCode ? (
            <KeyRound className="w-8 h-8 text-primary" />
          ) : (
            <Clock className="w-8 h-8 text-primary animate-pulse" />
          )}
        </div>

        <div className="space-y-2">
          <h1 className="text-2xl font-bold tracking-tight" data-testid="text-approval-title">
            {isRejected
              ? t("approval.rejectedTitle", "Access Denied")
              : needsCode
                ? t("approval.enterCodeTitle", "Enter Your Access Code")
                : t("approval.pendingTitle", "Awaiting Approval")}
          </h1>
          <p className="text-sm text-muted-foreground" data-testid="text-approval-message">
            {isRejected
              ? t("approval.rejectedMessage", "Your registration request has been declined by the administrator.")
              : needsCode
                ? t("approval.enterCodeMessage", "The administrator has approved your request. Enter the access code you received to activate your account.")
                : t("approval.pendingMessage", "Hello {{name}}, your registration is being reviewed by the administrator. You will receive an access code once approved.", { name: userName })}
          </p>
        </div>

        {needsCode && (
          <div className="space-y-3">
            <Input
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder={t("approval.codePlaceholder", "Enter 8-character code")}
              className="text-center text-lg font-mono tracking-widest"
              maxLength={8}
              data-testid="input-approval-code"
            />
            <Button
              onClick={handleVerifyCode}
              disabled={verifying || code.length < 8}
              className="w-full"
              data-testid="button-verify-code"
            >
              {verifying ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <ShieldCheck className="w-4 h-4 mr-2" />}
              {t("approval.verifyCode", "Verify Code")}
            </Button>
          </div>
        )}

        {!needsCode && !isRejected && (
          <div className="flex items-center justify-center gap-2 text-xs text-muted-foreground">
            <Loader2 className="w-3 h-3 animate-spin" />
            {t("approval.waitingNote", "This page will update automatically once you are approved")}
          </div>
        )}

        <Button
          variant="ghost"
          asChild
          className="gap-1.5"
          data-testid="button-logout-pending"
        >
          <a href="/api/logout">
            <LogOut className="w-3.5 h-3.5" />
            {t("approval.logout", "Sign Out")}
          </a>
        </Button>
      </Card>
    </div>
  );
}

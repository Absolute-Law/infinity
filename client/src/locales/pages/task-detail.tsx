import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useRoute, Link } from "wouter";
import type { Task, TaskStatus, TaskStep, AuditLog, Approval, CommandRun, Incident } from "@shared/schema";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { StatusBadge, RiskBadge, SeverityBadge } from "@/components/status-badge";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  ArrowLeft,
  FileSearch,
  CheckCircle2,
  XCircle,
  Play,
  OctagonX,
  Shield,
  Clock,
  RotateCcw,
  Terminal,
  CircleDot,
  Loader2,
  Download,
  Hash,
  Lock,
  AlertTriangle,
  ShieldCheck,
  ShieldAlert,
  Activity,
} from "lucide-react";

function StepItem({ step, index }: { step: TaskStep; index: number }) {
  const icons: Record<string, React.ReactNode> = {
    pending: <Clock className="w-3.5 h-3.5 text-muted-foreground" />,
    running: <Loader2 className="w-3.5 h-3.5 text-primary animate-spin" />,
    completed: <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 dark:text-emerald-400" />,
    failed: <XCircle className="w-3.5 h-3.5 text-destructive" />,
    skipped: <CircleDot className="w-3.5 h-3.5 text-muted-foreground" />,
  };

  return (
    <div className="flex items-start gap-3 px-4 py-2.5 border-t border-border" data-testid={`step-${step.id}`}>
      <div className="mt-0.5">{icons[step.status] || icons.pending}</div>
      <div className="flex-1 min-w-0">
        <p className={`text-sm ${step.status === "skipped" ? "text-muted-foreground line-through" : ""}`}>
          <span className="text-muted-foreground font-mono text-xs mr-2">#{index + 1}</span>
          {step.description}
        </p>
        {step.output && (
          <pre className="mt-1 text-xs text-muted-foreground bg-muted/50 rounded-md p-2 font-mono overflow-x-auto">
            {step.output}
          </pre>
        )}
      </div>
    </div>
  );
}

function ApprovalSection({ taskId, task, approvalsList }: { taskId: string; task: Task; approvalsList: Approval[] }) {
  const { toast } = useToast();
  const { t } = useTranslation();
  const [planReason, setPlanReason] = useState("");
  const [executeReason, setExecuteReason] = useState("");
  const [cooldownActive, setCooldownActive] = useState(false);
  const [cooldownSeconds, setCooldownSeconds] = useState(0);

  const riskLevel = task.riskLevel || "LOW";
  const isHighRisk = riskLevel === "HIGH";
  const status = task.status as TaskStatus;

  const planApproval = approvalsList.find((a) => a.phase === "PLAN");
  const executeApproval = approvalsList.find((a) => a.phase === "EXECUTE");

  const approvePlan = useMutation({
    mutationFn: async (decision: string) => {
      await apiRequest("POST", `/api/tasks/${taskId}/approve-plan`, { decision, reason: planReason });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/tasks", taskId] });
      queryClient.invalidateQueries({ queryKey: ["/api/tasks", taskId, "approvals"] });
      queryClient.invalidateQueries({ queryKey: ["/api/tasks"] });
      toast({ title: t("task.actions.approvePlan", "Plan Approval"), description: t("task.approval.reason", "Plan approval recorded.") });
    },
    onError: (err: Error) => {
      toast({ title: t("common.error", "Error"), description: err.message, variant: "destructive" });
    },
  });

  const approveExecute = useMutation({
    mutationFn: async (decision: string) => {
      await apiRequest("POST", `/api/tasks/${taskId}/approve-execute`, { decision, reason: executeReason });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/tasks", taskId] });
      queryClient.invalidateQueries({ queryKey: ["/api/tasks", taskId, "approvals"] });
      queryClient.invalidateQueries({ queryKey: ["/api/tasks"] });
      toast({ title: t("task.actions.approveExecution", "Execute Approval"), description: t("task.approval.reason", "Execution approval recorded.") });
    },
    onError: (err: Error) => {
      toast({ title: t("common.error", "Error"), description: err.message, variant: "destructive" });
    },
  });

  const executeTask = useMutation({
    mutationFn: async () => {
      await apiRequest("POST", `/api/tasks/${taskId}/execute`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/tasks", taskId] });
      queryClient.invalidateQueries({ queryKey: ["/api/tasks"] });
      queryClient.invalidateQueries({ queryKey: ["/api/audit-logs"] });
      queryClient.invalidateQueries({ queryKey: ["/api/tasks", taskId, "runs"] });
      toast({ title: t("task.actions.execute", "Execution"), description: t("status.completed", "Task execution completed.") });
    },
    onError: (err: Error) => {
      toast({ title: t("common.error", "Error"), description: err.message, variant: "destructive" });
    },
  });

  const startCooldown = () => {
    setCooldownActive(true);
    setCooldownSeconds(5);
    const interval = setInterval(() => {
      setCooldownSeconds((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          setCooldownActive(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  const needsPlanApproval = status === "planned" && !planApproval;
  const needsExecuteApproval = status === "confirming" && planApproval?.decision === "APPROVE" && !executeApproval;
  const readyToExecute = status === "confirming" && planApproval?.decision === "APPROVE" && executeApproval?.decision === "APPROVE";

  return (
    <div className="border border-border rounded-lg overflow-hidden">
      <div className="flex items-center gap-2 px-4 py-2.5 bg-muted/50">
        <Shield className="w-4 h-4 text-muted-foreground" />
        <h3 className="text-sm font-medium">{t("task.approvals", "Approvals")}</h3>
        {isHighRisk && (
          <Badge variant="destructive" className="text-[10px]">{t("risk.high", "HIGH")}</Badge>
        )}
      </div>
      <div className="p-4 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <div className="flex items-center gap-2 flex-wrap">
              <h4 className="text-xs font-medium text-muted-foreground">{t("task.approval.phaseA", "Phase A: Plan Approval")}</h4>
              {planApproval ? (
                <Badge
                  variant={planApproval.decision === "APPROVE" ? "outline" : "destructive"}
                  className={`text-[10px] ${planApproval.decision === "APPROVE" ? "border-emerald-500 text-emerald-600 dark:text-emerald-400" : ""}`}
                >
                  {planApproval.decision === "APPROVE" ? t("status.completed", "Approved") : t("status.rejected", "Rejected")}
                </Badge>
              ) : (
                <Badge variant="secondary" className="text-[10px]">{t("status.pending", "Pending")}</Badge>
              )}
            </div>
            {planApproval && planApproval.reason && (
              <p className="text-xs text-muted-foreground">{planApproval.reason}</p>
            )}
            {needsPlanApproval && (
              <div className="space-y-2">
                {(isHighRisk || riskLevel === "MEDIUM") && (
                  <div>
                    <label className="text-xs text-muted-foreground block mb-1">
                      {isHighRisk ? t("task.approval.highRiskWarning", "HIGH RISK: Requires detailed justification") : t("task.approval.reason", "Approval Reason")}
                    </label>
                    <Input
                      value={planReason}
                      onChange={(e) => setPlanReason(e.target.value)}
                      placeholder={t("task.approval.reasonPlaceholder", "Enter reason for approval...")}
                      className="text-sm"
                      data-testid="input-plan-reason"
                    />
                  </div>
                )}
                <div className="flex items-center gap-2 flex-wrap">
                  <Button
                    size="sm"
                    onClick={() => approvePlan.mutate("APPROVE")}
                    disabled={approvePlan.isPending || (isHighRisk && planReason.trim().length < 5)}
                    data-testid="button-approve-plan"
                  >
                    <ShieldCheck className="w-3.5 h-3.5 mr-1" />
                    {t("task.actions.approvePlan", "Approve Plan")}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => approvePlan.mutate("REJECT")}
                    disabled={approvePlan.isPending}
                    data-testid="button-reject-plan"
                  >
                    <ShieldAlert className="w-3.5 h-3.5 mr-1" />
                    {t("task.actions.reject", "Reject")}
                  </Button>
                </div>
              </div>
            )}
          </div>

          <div className="space-y-2">
            <div className="flex items-center gap-2 flex-wrap">
              <h4 className="text-xs font-medium text-muted-foreground">{t("task.approval.phaseB", "Phase B: Execution Approval")}</h4>
              {executeApproval ? (
                <Badge
                  variant={executeApproval.decision === "APPROVE" ? "outline" : "destructive"}
                  className={`text-[10px] ${executeApproval.decision === "APPROVE" ? "border-emerald-500 text-emerald-600 dark:text-emerald-400" : ""}`}
                >
                  {executeApproval.decision === "APPROVE" ? t("status.completed", "Approved") : t("status.rejected", "Rejected")}
                </Badge>
              ) : (
                <Badge variant="secondary" className="text-[10px]">
                  {planApproval?.decision === "APPROVE" ? t("status.pending", "Pending") : t("common.loading", "Waiting")}
                </Badge>
              )}
            </div>
            {executeApproval && executeApproval.reason && (
              <p className="text-xs text-muted-foreground">{executeApproval.reason}</p>
            )}
            {needsExecuteApproval && (
              <div className="space-y-2">
                {(isHighRisk || riskLevel === "MEDIUM") && (
                  <div>
                    <label className="text-xs text-muted-foreground block mb-1">
                      {isHighRisk ? t("task.approval.highRiskWarning", "HIGH RISK: Requires detailed justification") : t("task.approval.reason", "Approval Reason")}
                    </label>
                    <Input
                      value={executeReason}
                      onChange={(e) => setExecuteReason(e.target.value)}
                      placeholder={t("task.approval.reasonPlaceholder", "Enter reason for approval...")}
                      className="text-sm"
                      data-testid="input-execute-reason"
                    />
                  </div>
                )}
                <div className="flex items-center gap-2 flex-wrap">
                  <Button
                    size="sm"
                    onClick={() => {
                      if (isHighRisk && !cooldownActive) {
                        startCooldown();
                        return;
                      }
                      approveExecute.mutate("APPROVE");
                    }}
                    disabled={approveExecute.isPending || (isHighRisk && (executeReason.trim().length < 5 || cooldownActive))}
                    data-testid="button-approve-execute"
                  >
                    <ShieldCheck className="w-3.5 h-3.5 mr-1" />
                    {cooldownActive ? t("task.approval.cooldown", "Cooldown: {{seconds}}s remaining", { seconds: cooldownSeconds }) : t("task.actions.approveExecution", "Approve Execution")}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => approveExecute.mutate("REJECT")}
                    disabled={approveExecute.isPending}
                    data-testid="button-reject-execute"
                  >
                    <ShieldAlert className="w-3.5 h-3.5 mr-1" />
                    {t("task.actions.reject", "Reject")}
                  </Button>
                </div>
                {isHighRisk && cooldownActive && (
                  <p className="text-xs text-yellow-500 dark:text-yellow-400">
                    {t("task.approval.cooldown", "Cooldown: {{seconds}}s remaining", { seconds: cooldownSeconds })}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>

        {readyToExecute && (
          <div className="pt-2 border-t border-border">
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button className="w-full gap-2" data-testid="button-execute-task">
                  <Play className="w-4 h-4" />
                  {t("task.actions.execute", "Execute")}
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>{t("common.confirm", "Confirm")}</AlertDialogTitle>
                  <AlertDialogDescription>
                    Both plan and execution have been approved. This will start the execution of "{task.title}".
                    {isHighRisk && " This is a HIGH RISK operation. Proceed with caution."}
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>{t("common.cancel", "Cancel")}</AlertDialogCancel>
                  <AlertDialogAction
                    onClick={() => executeTask.mutate()}
                    data-testid="button-confirm-execute"
                  >
                    {executeTask.isPending ? t("common.loading", "Loading...") : t("task.actions.execute", "Execute")}
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        )}
      </div>
    </div>
  );
}

export default function TaskDetail() {
  const [, params] = useRoute("/task/:id");
  const taskId = params?.id || "";
  const { toast } = useToast();
  const { t } = useTranslation();

  const { data: task, isLoading } = useQuery<Task>({
    queryKey: ["/api/tasks", taskId],
    enabled: !!taskId,
  });

  const { data: logs } = useQuery<AuditLog[]>({
    queryKey: ["/api/audit-logs", `?taskId=${taskId}`],
    enabled: !!taskId,
  });

  const { data: approvalsList } = useQuery<Approval[]>({
    queryKey: ["/api/tasks", taskId, "approvals"],
    enabled: !!taskId,
  });

  const { data: runs } = useQuery<CommandRun[]>({
    queryKey: ["/api/tasks", taskId, "runs"],
    enabled: !!taskId,
  });

  const [autoConfirmed, setAutoConfirmed] = useState(false);

  const planMutation = useMutation({
    mutationFn: async () => {
      await apiRequest("POST", `/api/tasks/${taskId}/plan`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/tasks", taskId] });
      queryClient.invalidateQueries({ queryKey: ["/api/tasks"] });
      queryClient.invalidateQueries({ queryKey: ["/api/audit-logs"] });
      toast({ title: t("task.planGenerated", "Plan Generated"), description: t("task.executionPlan", "Execution plan has been generated.") });
    },
    onError: (err: Error) => {
      toast({ title: t("common.error", "Error"), description: err.message, variant: "destructive" });
    },
  });

  useEffect(() => {
    if (task && task.status === "planned" && (task.riskLevel === "LOW" || !task.riskLevel) && task.policyChecksPassed && !autoConfirmed) {
      setAutoConfirmed(true);
      toast({ title: t("task.autoConfirm", "Auto-confirming"), description: t("task.autoConfirmDesc", "LOW risk task — auto-confirming and executing...") });
      setTimeout(() => {
        confirmMutation.mutate();
      }, 1500);
    }
  }, [task?.status, task?.riskLevel, task?.policyChecksPassed, autoConfirmed, taskId]);

  const stopMutation = useMutation({
    mutationFn: async () => {
      await apiRequest("POST", `/api/tasks/${taskId}/stop`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/tasks", taskId] });
      queryClient.invalidateQueries({ queryKey: ["/api/tasks"] });
      toast({ title: t("task.taskStopped", "Task Stopped"), description: t("task.actions.stop", "Task has been halted.") });
    },
    onError: (err: Error) => {
      toast({ title: t("common.error", "Error"), description: err.message, variant: "destructive" });
    },
  });

  const confirmMutation = useMutation({
    mutationFn: async () => {
      await apiRequest("POST", `/api/tasks/${taskId}/confirm`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/tasks", taskId] });
      queryClient.invalidateQueries({ queryKey: ["/api/tasks"] });
      queryClient.invalidateQueries({ queryKey: ["/api/audit-logs"] });
      toast({ title: t("task.taskConfirmed", "Task Confirmed"), description: t("task.actions.execute", "Task has been executed.") });
    },
    onError: (err: Error) => {
      toast({ title: t("common.error", "Error"), description: err.message, variant: "destructive" });
    },
  });

  const handleExportEvidence = async () => {
    try {
      const res = await apiRequest("GET", `/api/tasks/${taskId}/evidence`);
      const data = await res.json();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `infinity-evidence-${taskId.slice(0, 8)}-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      toast({ title: t("audit.exported", "Exported"), description: t("task.actions.exportEvidence", "Evidence pack exported.") });
    } catch (err: any) {
      toast({ title: t("audit.exportFailed", "Export Failed"), description: err.message, variant: "destructive" });
    }
  };

  if (isLoading) {
    return (
      <div className="h-full overflow-y-auto p-8">
        <div className="max-w-4xl mx-auto space-y-4">
          <Skeleton className="h-8 w-48" />
          <div className="border border-border rounded-lg p-6 space-y-3">
            <Skeleton className="h-6 w-1/2" />
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-4 w-1/3" />
          </div>
        </div>
      </div>
    );
  }

  if (!task) {
    return (
      <div className="h-full overflow-y-auto p-8">
        <div className="max-w-4xl mx-auto">
          <div className="border border-border rounded-lg p-12 text-center">
            <XCircle className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
            <h3 className="text-sm font-medium mb-1">{t("task.notFound", "Task not found")}</h3>
            <Link href="/">
              <Button variant="outline" className="mt-3 gap-2" data-testid="button-back-home">
                <ArrowLeft className="w-4 h-4" />
                {t("common.back", "Back")}
              </Button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const status = task.status as TaskStatus;
  const steps = (task.steps as TaskStep[]) || [];
  const permissions = task.permissions || [];
  const riskLevel = task.riskLevel || "LOW";

  const canPlan = status === "pending";
  const canStop = status === "executing" || status === "halted";
  const showApprovalFlow = ["planned", "confirming"].includes(status);
  const showQuickConfirm = status === "planned" && riskLevel === "LOW";

  return (
    <div className="h-full overflow-y-auto p-8">
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <Link href="/">
            <Button variant="ghost" size="sm" className="gap-1 -ml-2" data-testid="button-back">
              <ArrowLeft className="w-4 h-4" />
              {t("common.back", "Back")}
            </Button>
          </Link>
          <Button
            variant="outline"
            size="sm"
            className="gap-1"
            onClick={handleExportEvidence}
            data-testid="button-export-evidence"
          >
            <Download className="w-3.5 h-3.5" />
            {t("task.actions.exportEvidence", "Export Evidence")}
          </Button>
        </div>

        <div>
          <div className="flex items-center gap-3 flex-wrap mb-2">
            <h1 className="text-3xl font-bold text-foreground" data-testid="text-task-title">{task.title}</h1>
            <StatusBadge status={status} />
          </div>
          {task.description && (
            <p className="text-sm text-muted-foreground">{task.description}</p>
          )}
        </div>

        <div className="border border-border rounded-lg overflow-hidden">
          <div className="grid grid-cols-2 md:grid-cols-4">
            <div className="px-4 py-3" data-testid="stat-risk-score">
              <p className="text-xs text-muted-foreground mb-1">{t("task.riskScore", "Risk Score")}</p>
              <RiskBadge score={task.riskScore} />
            </div>
            <div className="px-4 py-3 border-l border-border" data-testid="stat-risk-level">
              <p className="text-xs text-muted-foreground mb-1">{t("task.riskLevel", "Risk Level")}</p>
              <Badge
                variant={riskLevel === "HIGH" ? "destructive" : riskLevel === "MEDIUM" ? "outline" : "secondary"}
                className={riskLevel === "MEDIUM" ? "border-yellow-500 text-yellow-600 dark:text-yellow-400" : ""}
              >
                {riskLevel}
              </Badge>
            </div>
            <div className="px-4 py-3 border-l border-border" data-testid="stat-policy-checks">
              <p className="text-xs text-muted-foreground mb-1">{t("task.policyChecks", "Policy Checks")}</p>
              <div className="flex items-center gap-1.5">
                <Shield className="w-4 h-4" />
                <span className={`text-sm font-medium ${task.policyChecksPassed ? "text-emerald-500 dark:text-emerald-400" : "text-muted-foreground"}`}>
                  {task.policyChecksPassed ? t("task.passed", "Passed") : t("status.pending", "Pending")}
                </span>
              </div>
            </div>
            <div className="px-4 py-3 border-l border-border" data-testid="stat-created">
              <p className="text-xs text-muted-foreground mb-1">{t("task.createdAt", "Created")}</p>
              <span className="text-sm font-mono">{new Date(task.createdAt).toLocaleString()}</span>
            </div>
          </div>
        </div>

        {task.checksum && (
          <div className="flex items-center gap-2 text-[10px] text-muted-foreground font-mono">
            <Hash className="w-3 h-3" />
            {t("task.checksum", "Task Checksum:")} {task.checksum.slice(0, 16)}...
          </div>
        )}

        {permissions.length > 0 && (
          <div className="border border-border rounded-lg overflow-hidden">
            <div className="flex items-center justify-between gap-2 px-4 py-2.5 bg-muted/50">
              <h3 className="text-sm font-medium">{t("task.permissions", "Required Permissions")}</h3>
            </div>
            <div className="p-4">
              <div className="flex flex-wrap gap-1.5">
                {permissions.map((perm, i) => (
                  <Badge key={i} variant="outline" className="text-xs font-mono">
                    <Lock className="w-3 h-3 mr-1" />
                    {perm}
                  </Badge>
                ))}
              </div>
            </div>
          </div>
        )}

        {(status === "planned" || status === "confirming") && task.riskScore >= 70 && (
          <div className="rounded-md border border-destructive bg-destructive/10 p-4 flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-destructive flex-shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-medium text-destructive">{t("task.highRiskAction", "High Risk Action")}</p>
              <p className="text-xs text-muted-foreground mt-0.5">
                {t("task.highRiskDescription", "This task has a risk score of {{score}}/100 ({{level}}). Dual confirmation with reason text is required. A 5-second cooldown applies before execution approval.", { score: task.riskScore, level: riskLevel })}
              </p>
            </div>
          </div>
        )}

        <div className="flex items-center gap-2 flex-wrap">
          {canPlan && (
            <Button
              className="gap-2"
              onClick={() => planMutation.mutate()}
              disabled={planMutation.isPending}
              data-testid="button-plan"
            >
              <FileSearch className="w-4 h-4" />
              {planMutation.isPending ? t("task.generatingPlan", "Generating Plan...") : t("task.actions.generatePlan", "Generate Plan")}
            </Button>
          )}
          {showQuickConfirm && (
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="secondary" className="gap-2" data-testid="button-quick-confirm">
                  <Play className="w-4 h-4" />
                  {t("task.quickConfirm", "Quick Confirm & Execute")}
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>{t("task.quickConfirm", "Quick Confirm & Execute")}</AlertDialogTitle>
                  <AlertDialogDescription>
                    This will auto-approve plan and execution, then execute immediately. Only for LOW risk tasks.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>{t("common.cancel", "Cancel")}</AlertDialogCancel>
                  <AlertDialogAction
                    onClick={() => confirmMutation.mutate()}
                    data-testid="button-confirm-quick"
                  >
                    {confirmMutation.isPending ? t("common.loading", "Loading...") : t("common.confirm", "Confirm")}
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          )}
          {canStop && (
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="destructive" className="gap-2" data-testid="button-stop">
                  <OctagonX className="w-4 h-4" />
                  {t("task.actions.stop", "Stop")}
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>{t("task.actions.stop", "Stop")}</AlertDialogTitle>
                  <AlertDialogDescription>{t("task.stopConfirm", "This will immediately halt the task and mark in-progress steps as failed.")}</AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>{t("common.cancel", "Cancel")}</AlertDialogCancel>
                  <AlertDialogAction onClick={() => stopMutation.mutate()} data-testid="button-confirm-stop">
                    {t("task.actions.stop", "Stop")}
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          )}
        </div>

        {showApprovalFlow && approvalsList && (
          <ApprovalSection taskId={taskId} task={task} approvalsList={approvalsList} />
        )}

        {steps.length > 0 && (
          <div className="border border-border rounded-lg overflow-hidden">
            <div className="flex items-center justify-between gap-2 px-4 py-2.5 bg-muted/50">
              <h3 className="text-sm font-medium">{t("task.executionPlan", "Execution Plan")}</h3>
              <Badge variant="secondary" className="text-xs">
                {steps.filter((s) => s.status === "completed").length}/{steps.length} {t("task.steps", "Steps")}
              </Badge>
            </div>
            <div>
              {steps.map((step, i) => (
                <StepItem key={step.id} step={step} index={i} />
              ))}
            </div>
          </div>
        )}

        {runs && runs.length > 0 && (
          <div className="border border-border rounded-lg overflow-hidden">
            <div className="flex items-center justify-between gap-2 px-4 py-2.5 bg-muted/50">
              <h3 className="text-sm font-medium flex items-center gap-2">
                <Activity className="w-4 h-4 text-muted-foreground" />
                {t("task.commandRuns", "Command Runs")}
              </h3>
              <Badge variant="secondary" className="text-xs">{runs.length}</Badge>
            </div>
            <div>
              {runs.map((run) => (
                <div key={run.id} className="flex items-center justify-between gap-3 px-4 py-2.5 border-t border-border text-xs flex-wrap" data-testid={`run-${run.id}`}>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-muted-foreground">{run.id.slice(0, 8)}</span>
                    <Badge
                      variant={run.status === "SUCCESS" ? "outline" : run.status === "RUNNING" ? "default" : "destructive"}
                      className={`text-[10px] ${run.status === "SUCCESS" ? "border-emerald-500 text-emerald-600 dark:text-emerald-400" : ""}`}
                    >
                      {run.status}
                    </Badge>
                  </div>
                  {run.errorMessage && (
                    <span className="text-destructive text-xs">{run.errorMessage}</span>
                  )}
                  {run.startedAt && (
                    <span className="text-muted-foreground font-mono">
                      {new Date(run.startedAt).toLocaleTimeString()}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {task.rollbackPlan && (
          <div className="border border-border rounded-lg overflow-hidden">
            <div className="flex items-center gap-2 px-4 py-2.5 bg-muted/50">
              <RotateCcw className="w-4 h-4 text-muted-foreground" />
              <h3 className="text-sm font-medium">{t("task.rollbackPlan", "Rollback Plan")}</h3>
            </div>
            <div className="p-4">
              <p className="text-sm text-muted-foreground">{task.rollbackPlan}</p>
            </div>
          </div>
        )}

        {task.result && (
          <div className="border border-border rounded-lg overflow-hidden">
            <div className="flex items-center gap-2 px-4 py-2.5 bg-muted/50">
              <Terminal className="w-4 h-4 text-muted-foreground" />
              <h3 className="text-sm font-medium">{t("task.result", "Result")}</h3>
            </div>
            <div className="p-4">
              <pre className="text-sm text-muted-foreground font-mono whitespace-pre-wrap bg-muted/50 rounded-md p-3">
                {task.result}
              </pre>
            </div>
          </div>
        )}

        {logs && logs.length > 0 && (
          <div className="border border-border rounded-lg overflow-hidden">
            <div className="flex items-center justify-between gap-2 px-4 py-2.5 bg-muted/50">
              <h3 className="text-sm font-medium">{t("audit.title", "Audit Trail")}</h3>
              <Badge variant="secondary" className="text-xs">{logs.length} {t("audit.entries", "entries")}</Badge>
            </div>
            <div>
              {logs.map((log) => (
                <div key={log.id} className="flex items-start gap-3 px-4 py-2.5 border-t border-border text-xs" data-testid={`audit-entry-${log.id}`}>
                  <span className="text-muted-foreground font-mono whitespace-nowrap w-[140px] flex-shrink-0">
                    {new Date(log.createdAt).toLocaleString()}
                  </span>
                  <SeverityBadge severity={log.severity} />
                  <span className="text-foreground">{log.action}</span>
                  {log.details && <span className="text-muted-foreground truncate">{log.details}</span>}
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="text-[10px] text-muted-foreground font-mono" data-testid="text-task-id">
          ID: {task.id}
        </div>
      </div>
    </div>
  );
}

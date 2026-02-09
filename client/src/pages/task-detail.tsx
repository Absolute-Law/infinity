import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useRoute, Link } from "wouter";
import type { Task, TaskStatus, TaskStep, AuditLog } from "@shared/schema";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { StatusBadge, RiskBadge, SeverityBadge } from "@/components/status-badge";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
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
    <div className="flex items-start gap-3 py-2" data-testid={`step-${step.id}`}>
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

function ActionButton({
  action,
  taskId,
  label,
  icon,
  variant = "default",
  confirmTitle,
  confirmDescription,
}: {
  action: string;
  taskId: string;
  label: string;
  icon: React.ReactNode;
  variant?: "default" | "destructive" | "outline" | "secondary" | "ghost";
  confirmTitle?: string;
  confirmDescription?: string;
}) {
  const { toast } = useToast();
  const mutation = useMutation({
    mutationFn: async () => {
      await apiRequest("POST", `/api/tasks/${taskId}/${action}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/tasks", taskId] });
      queryClient.invalidateQueries({ queryKey: ["/api/tasks"] });
      queryClient.invalidateQueries({ queryKey: ["/api/audit-logs"] });
      toast({ title: "Success", description: `Task ${action} completed.` });
    },
    onError: (err: Error) => {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    },
  });

  if (confirmTitle) {
    return (
      <AlertDialog>
        <AlertDialogTrigger asChild>
          <Button variant={variant} className="gap-2" disabled={mutation.isPending} data-testid={`button-${action}`}>
            {icon}
            {mutation.isPending ? "Processing..." : label}
          </Button>
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{confirmTitle}</AlertDialogTitle>
            <AlertDialogDescription>{confirmDescription}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => mutation.mutate()} data-testid={`button-confirm-${action}`}>
              Confirm
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    );
  }

  return (
    <Button variant={variant} className="gap-2" onClick={() => mutation.mutate()} disabled={mutation.isPending} data-testid={`button-${action}`}>
      {icon}
      {mutation.isPending ? "Processing..." : label}
    </Button>
  );
}

export default function TaskDetail() {
  const [, params] = useRoute("/task/:id");
  const taskId = params?.id || "";

  const { data: task, isLoading } = useQuery<Task>({
    queryKey: ["/api/tasks", taskId],
    enabled: !!taskId,
  });

  const { data: logs } = useQuery<AuditLog[]>({
    queryKey: ["/api/audit-logs", `?taskId=${taskId}`],
    enabled: !!taskId,
  });

  if (isLoading) {
    return (
      <div className="p-6 max-w-4xl mx-auto space-y-4">
        <Skeleton className="h-6 w-32" />
        <Card><CardContent className="p-6 space-y-3"><Skeleton className="h-6 w-1/2" /><Skeleton className="h-4 w-3/4" /><Skeleton className="h-4 w-1/3" /></CardContent></Card>
      </div>
    );
  }

  if (!task) {
    return (
      <div className="p-6 max-w-4xl mx-auto">
        <Card>
          <CardContent className="p-12 text-center">
            <XCircle className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
            <h3 className="text-sm font-medium mb-1">Task not found</h3>
            <Link href="/">
              <Button variant="outline" className="mt-3 gap-2" data-testid="button-back-home">
                <ArrowLeft className="w-4 h-4" />
                Back to Dashboard
              </Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  const status = task.status as TaskStatus;
  const steps = (task.steps as TaskStep[]) || [];
  const permissions = task.permissions || [];

  const canPlan = status === "pending";
  const canConfirm = status === "planned" || status === "confirming";
  const canReject = status === "planned" || status === "confirming";
  const canExecute = false;
  const canStop = status === "executing";

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-4">
      <Link href="/">
        <Button variant="ghost" size="sm" className="gap-1 -ml-2" data-testid="button-back">
          <ArrowLeft className="w-4 h-4" />
          Back
        </Button>
      </Link>

      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <div className="flex items-center gap-2 flex-wrap mb-1">
            <h1 className="text-lg font-bold">{task.title}</h1>
            <StatusBadge status={status} />
          </div>
          {task.description && (
            <p className="text-sm text-muted-foreground mt-1">{task.description}</p>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground mb-1">Risk Score</p>
            <RiskBadge score={task.riskScore} />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground mb-1">Policy Checks</p>
            <div className="flex items-center gap-1.5">
              <Shield className="w-4 h-4" />
              <span className={`text-sm font-medium ${task.policyChecksPassed ? "text-emerald-500 dark:text-emerald-400" : "text-muted-foreground"}`}>
                {task.policyChecksPassed ? "Passed" : "Pending"}
              </span>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground mb-1">Created</p>
            <span className="text-sm font-mono">{new Date(task.createdAt).toLocaleString()}</span>
          </CardContent>
        </Card>
      </div>

      {permissions.length > 0 && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2 p-4 pb-2">
            <h3 className="text-sm font-medium">Required Permissions</h3>
          </CardHeader>
          <CardContent className="p-4 pt-0">
            <div className="flex flex-wrap gap-1.5">
              {permissions.map((perm, i) => (
                <Badge key={i} variant="outline" className="text-xs font-mono">
                  {perm}
                </Badge>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {(status === "planned" || status === "confirming") && task.riskScore >= 7 && (
        <div className="rounded-md border border-destructive bg-destructive/10 p-4 flex items-start gap-3">
          <Shield className="w-5 h-5 text-destructive flex-shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-medium text-destructive">High Risk Action</p>
            <p className="text-xs text-muted-foreground mt-0.5">
              This task has a risk score of {task.riskScore}/10. Review all steps carefully before confirming execution.
            </p>
          </div>
        </div>
      )}

      <div className="flex items-center gap-2 flex-wrap">
        {canPlan && (
          <ActionButton
            action="plan"
            taskId={task.id}
            label="Generate Plan"
            icon={<FileSearch className="w-4 h-4" />}
          />
        )}
        {canConfirm && (
          <ActionButton
            action="confirm"
            taskId={task.id}
            label="Confirm & Execute"
            icon={<Play className="w-4 h-4" />}
            confirmTitle="Confirm Task Execution"
            confirmDescription={`You are about to execute "${task.title}". This action will proceed with all planned steps. Do you want to continue?`}
          />
        )}
        {canReject && (
          <ActionButton
            action="reject"
            taskId={task.id}
            label="Reject"
            icon={<XCircle className="w-4 h-4" />}
            variant="outline"
          />
        )}
        {canStop && (
          <ActionButton
            action="stop"
            taskId={task.id}
            label="Stop"
            icon={<OctagonX className="w-4 h-4" />}
            variant="destructive"
            confirmTitle="Stop Task Execution"
            confirmDescription="This will immediately halt the task. Any in-progress steps will be marked as failed."
          />
        )}
      </div>

      {steps.length > 0 && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2 p-4 pb-2">
            <h3 className="text-sm font-medium">Execution Plan</h3>
            <Badge variant="secondary" className="text-xs">
              {steps.filter((s) => s.status === "completed").length}/{steps.length} steps
            </Badge>
          </CardHeader>
          <CardContent className="p-4 pt-0">
            <div className="divide-y divide-border">
              {steps.map((step, i) => (
                <StepItem key={step.id} step={step} index={i} />
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {task.rollbackPlan && (
        <Card>
          <CardHeader className="flex flex-row items-center gap-2 p-4 pb-2">
            <RotateCcw className="w-4 h-4 text-muted-foreground" />
            <h3 className="text-sm font-medium">Rollback Plan</h3>
          </CardHeader>
          <CardContent className="p-4 pt-0">
            <p className="text-sm text-muted-foreground">{task.rollbackPlan}</p>
          </CardContent>
        </Card>
      )}

      {task.result && (
        <Card>
          <CardHeader className="flex flex-row items-center gap-2 p-4 pb-2">
            <Terminal className="w-4 h-4 text-muted-foreground" />
            <h3 className="text-sm font-medium">Result</h3>
          </CardHeader>
          <CardContent className="p-4 pt-0">
            <pre className="text-sm text-muted-foreground font-mono whitespace-pre-wrap bg-muted/50 rounded-md p-3">
              {task.result}
            </pre>
          </CardContent>
        </Card>
      )}

      {logs && logs.length > 0 && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2 p-4 pb-2">
            <h3 className="text-sm font-medium">Task Audit Trail</h3>
            <Badge variant="secondary" className="text-xs">{logs.length} entries</Badge>
          </CardHeader>
          <CardContent className="p-4 pt-0">
            <ScrollArea className="max-h-64">
              <div className="space-y-2">
                {logs.map((log) => (
                  <div key={log.id} className="flex items-start gap-3 py-1.5 text-xs" data-testid={`audit-entry-${log.id}`}>
                    <span className="text-muted-foreground font-mono whitespace-nowrap w-[140px] flex-shrink-0">
                      {new Date(log.createdAt).toLocaleString()}
                    </span>
                    <SeverityBadge severity={log.severity} />
                    <span className="text-foreground">{log.action}</span>
                    {log.details && <span className="text-muted-foreground truncate">{log.details}</span>}
                  </div>
                ))}
              </div>
            </ScrollArea>
          </CardContent>
        </Card>
      )}

      <div className="text-[10px] text-muted-foreground font-mono">
        ID: {task.id}
      </div>
    </div>
  );
}

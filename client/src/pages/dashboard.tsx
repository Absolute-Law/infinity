import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Link } from "wouter";
import type { Task, TaskStatus } from "@shared/schema";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusBadge, RiskBadge } from "@/components/status-badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Plus,
  Terminal,
  Activity,
  CheckCircle2,
  Clock,
  AlertTriangle,
  ArrowRight,
  Zap,
  ListChecks,
  OctagonX,
} from "lucide-react";
import { useTranslation } from "react-i18next";

function StatCard({ label, value, icon, className }: { label: string; value: number; icon: React.ReactNode; className?: string }) {
  return (
    <Card>
      <CardContent className="p-4">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div>
            <p className="text-xs text-muted-foreground mb-1">{label}</p>
            <p className={`text-2xl font-bold font-mono ${className || ""}`}>{value}</p>
          </div>
          <div className="text-muted-foreground">{icon}</div>
        </div>
      </CardContent>
    </Card>
  );
}

function TaskRow({ task }: { task: Task }) {
  return (
    <Link href={`/task/${task.id}`}>
      <Card className="hover-elevate cursor-pointer" data-testid={`card-task-${task.id}`}>
        <CardContent className="p-4">
          <div className="flex items-start justify-between gap-3 flex-wrap">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap mb-1">
                <h3 className="font-medium text-sm truncate">{task.title}</h3>
                <StatusBadge status={task.status as TaskStatus} />
              </div>
              {task.description && (
                <p className="text-xs text-muted-foreground line-clamp-1">{task.description}</p>
              )}
              <div className="flex items-center gap-4 mt-2 flex-wrap">
                <RiskBadge score={task.riskScore} />
                <span className="text-[10px] text-muted-foreground font-mono">
                  {new Date(task.createdAt).toLocaleString()}
                </span>
              </div>
            </div>
            <ArrowRight className="w-4 h-4 text-muted-foreground flex-shrink-0 mt-1" />
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}

function CreateTaskDialog() {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const { toast } = useToast();
  const { t } = useTranslation();

  const createTask = useMutation({
    mutationFn: async () => {
      await apiRequest("POST", "/api/tasks", { title, description });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/tasks"] });
      setOpen(false);
      setTitle("");
      setDescription("");
      toast({ title: t("dashboard.newTask", "New Task"), description: t("common.success", "Success") });
    },
    onError: (err: Error) => {
      toast({ title: t("common.error", "Error"), description: err.message, variant: "destructive" });
    },
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="gap-2" data-testid="button-new-task">
          <Plus className="w-4 h-4" />
          {t("dashboard.newTask", "New Task")}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("dashboard.newTask", "New Task")}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 mt-2">
          <div>
            <label className="text-sm text-muted-foreground mb-1 block">{t("task.form.title", "Task Title")}</label>
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={t("task.form.titlePlaceholder", 'e.g. "Build REST API for user service"')}
              data-testid="input-task-title"
            />
          </div>
          <div>
            <label className="text-sm text-muted-foreground mb-1 block">{t("task.form.description", "Description")}</label>
            <Textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={t("task.form.descriptionPlaceholder", "Describe what this task should accomplish...")}
              className="resize-none"
              rows={4}
              data-testid="input-task-description"
            />
          </div>
          <Button
            className="w-full gap-2"
            onClick={() => createTask.mutate()}
            disabled={!title.trim() || createTask.isPending}
            data-testid="button-submit-task"
          >
            <Terminal className="w-4 h-4" />
            {createTask.isPending ? t("common.loading", "Loading...") : t("task.form.create", "Create Task")}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default function Dashboard() {
  const [filter, setFilter] = useState<string>("all");
  const { t } = useTranslation();

  const { data: tasks, isLoading } = useQuery<Task[]>({
    queryKey: ["/api/tasks"],
  });

  const filtered = tasks?.filter((t) => {
    if (filter === "all") return true;
    if (filter === "active") return ["pending", "planning", "planned", "confirming", "executing"].includes(t.status);
    if (filter === "completed") return t.status === "completed";
    if (filter === "failed") return ["failed", "stopped", "rejected", "halted"].includes(t.status);
    return true;
  }) || [];

  const stats = {
    total: tasks?.length || 0,
    active: tasks?.filter((t) => ["pending", "planning", "planned", "confirming", "executing"].includes(t.status)).length || 0,
    completed: tasks?.filter((t) => t.status === "completed").length || 0,
    needsAttention: tasks?.filter((t) => ["confirming", "failed", "stopped", "halted"].includes(t.status)).length || 0,
  };

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-xl font-bold flex items-center gap-2">
            <Zap className="w-5 h-5 text-primary" />
            {t("dashboard.title", "Command Center")}
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {t("dashboard.subtitle", "Monitor, plan, and execute tasks with full governance controls")}
          </p>
        </div>
        <CreateTaskDialog />
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <StatCard label={t("dashboard.stats.total", "Total Tasks")} value={stats.total} icon={<ListChecks className="w-5 h-5" />} />
        <StatCard label={t("dashboard.stats.active", "Active")} value={stats.active} icon={<Activity className="w-5 h-5" />} className="text-primary" />
        <StatCard label={t("dashboard.stats.completed", "Completed")} value={stats.completed} icon={<CheckCircle2 className="w-5 h-5" />} className="text-emerald-500 dark:text-emerald-400" />
        <StatCard label={t("dashboard.stats.attention", "Needs Attention")} value={stats.needsAttention} icon={<AlertTriangle className="w-5 h-5" />} className="text-yellow-500 dark:text-yellow-400" />
      </div>

      <div className="flex items-center justify-between gap-3 flex-wrap">
        <h2 className="text-sm font-medium text-muted-foreground">{t("dashboard.stats.total", "Total Tasks")}</h2>
        <Select value={filter} onValueChange={setFilter}>
          <SelectTrigger className="w-[140px]" data-testid="select-filter">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t("dashboard.filters.all", "All")}</SelectItem>
            <SelectItem value="active">{t("dashboard.filters.active", "Active")}</SelectItem>
            <SelectItem value="completed">{t("dashboard.filters.completed", "Completed")}</SelectItem>
            <SelectItem value="failed">{t("dashboard.filters.failed", "Failed")}</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <Card key={i}>
              <CardContent className="p-4 space-y-2">
                <Skeleton className="h-4 w-1/3" />
                <Skeleton className="h-3 w-2/3" />
                <Skeleton className="h-3 w-1/4" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <Card>
          <CardContent className="p-12 text-center">
            <Terminal className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
            <h3 className="text-sm font-medium mb-1">{t("dashboard.noTasks", "No tasks found")}</h3>
            <p className="text-xs text-muted-foreground">
              {t("dashboard.createFirst", "Create your first task to get started")}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          {filtered.map((task) => (
            <TaskRow key={task.id} task={task} />
          ))}
        </div>
      )}
    </div>
  );
}

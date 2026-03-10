import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Link } from "wouter";
import type { Task, TaskStatus } from "@shared/schema";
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
  AlertTriangle,
  ArrowRight,
  LayoutDashboard,
  ListChecks,
  Search,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { AskICEButton } from "@/components/ask-ice-button";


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

function TaskRow({ task }: { task: Task }) {
  return (
    <Link href={`/task/${task.id}`}>
      <div
        className="flex items-center justify-between gap-4 p-4 hover-elevate cursor-pointer"
        data-testid={`row-task-${task.id}`}
      >
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap mb-1">
            <span className="text-sm font-medium truncate" data-testid={`text-task-title-${task.id}`}>
              {task.title}
            </span>
            <StatusBadge status={task.status as TaskStatus} />
          </div>
          {task.description && (
            <p className="text-xs text-muted-foreground line-clamp-1" data-testid={`text-task-desc-${task.id}`}>
              {task.description}
            </p>
          )}
        </div>
        <div className="flex items-center gap-3 flex-shrink-0 flex-wrap">
          <RiskBadge score={task.riskScore} />
          <span className="text-[10px] text-muted-foreground font-mono" data-testid={`text-task-date-${task.id}`}>
            {new Date(task.createdAt).toLocaleString()}
          </span>
          <ArrowRight className="w-4 h-4 text-muted-foreground" />
        </div>
      </div>
    </Link>
  );
}

export default function Dashboard() {
  const [filter, setFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const { t } = useTranslation();

  const { data: tasks, isLoading } = useQuery<Task[]>({
    queryKey: ["/api/tasks"],
  });

  const filtered = tasks?.filter((task) => {
    if (filter === "active" && !["pending", "planning", "planned", "confirming", "executing"].includes(task.status)) return false;
    if (filter === "completed" && task.status !== "completed") return false;
    if (filter === "failed" && !["failed", "stopped", "rejected", "halted"].includes(task.status)) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      if (!task.title.toLowerCase().includes(q) && !(task.description || "").toLowerCase().includes(q)) return false;
    }
    return true;
  }) || [];

  const stats = {
    total: tasks?.length || 0,
    active: tasks?.filter((t) => ["pending", "planning", "planned", "confirming", "executing"].includes(t.status)).length || 0,
    completed: tasks?.filter((t) => t.status === "completed").length || 0,
    needsAttention: tasks?.filter((t) => ["confirming", "failed", "stopped", "halted"].includes(t.status)).length || 0,
  };

  return (
    <div className="h-full overflow-y-auto p-8">
      <div className="max-w-5xl mx-auto">
        <div className="flex items-center justify-between gap-4 mb-8 flex-wrap">
          <h1 className="text-3xl font-bold text-foreground flex items-center gap-3" data-testid="text-dashboard-title">
            <LayoutDashboard className="w-7 h-7" />
            {t("dashboard.title", "Command Center")}
          </h1>
          <CreateTaskDialog />
        </div>

        <div className="space-y-8">
          <div>
            <h2 className="text-sm font-medium text-muted-foreground mb-3" data-testid="text-stats-heading">
              {t("dashboard.subtitle", "Monitor, plan, and execute tasks with full governance controls")}
            </h2>
            <div className="border border-border rounded-lg overflow-hidden">
              <div className="grid grid-cols-4 gap-4 px-4 py-2.5 bg-muted/50 text-xs font-medium text-muted-foreground uppercase tracking-wider">
                <span>{t("dashboard.stats.total", "Total Tasks")}</span>
                <span>{t("dashboard.stats.active", "Active")}</span>
                <span>{t("dashboard.stats.completed", "Completed")}</span>
                <span>{t("dashboard.stats.attention", "Needs Attention")}</span>
              </div>
              <div className="grid grid-cols-4 gap-4 px-4 py-4 border-t border-border">
                <div className="flex items-center gap-2" data-testid="stat-total">
                  <ListChecks className="w-4 h-4 text-muted-foreground" />
                  <span className="text-2xl font-bold font-mono">{stats.total}</span>
                </div>
                <div className="flex items-center gap-2" data-testid="stat-active">
                  <Activity className="w-4 h-4 text-muted-foreground" />
                  <span className="text-2xl font-bold font-mono text-primary">{stats.active}</span>
                </div>
                <div className="flex items-center gap-2" data-testid="stat-completed">
                  <CheckCircle2 className="w-4 h-4 text-muted-foreground" />
                  <span className="text-2xl font-bold font-mono text-emerald-500 dark:text-emerald-400">{stats.completed}</span>
                </div>
                <div className="flex items-center gap-2" data-testid="stat-attention">
                  <AlertTriangle className="w-4 h-4 text-muted-foreground" />
                  <span className="text-2xl font-bold font-mono text-yellow-500 dark:text-yellow-400">{stats.needsAttention}</span>
                </div>
              </div>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between gap-3 mb-3 flex-wrap">
              <h2 className="text-xl font-bold" data-testid="text-tasks-heading">
                {t("dashboard.stats.total", "Total Tasks")}
              </h2>
              <div className="flex items-center gap-2">
                <div className="relative">
                  <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    placeholder={t("dashboard.searchPlaceholder", "Search tasks...")}
                    className="pl-9 w-[200px] text-sm"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    data-testid="input-search-tasks"
                  />
                </div>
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
            </div>

            {isLoading ? (
              <div className="border border-border rounded-lg overflow-hidden">
                {[1, 2, 3].map((i) => (
                  <div key={i} className={`p-4 space-y-2 ${i > 1 ? "border-t border-border" : ""}`}>
                    <Skeleton className="h-4 w-1/3" />
                    <Skeleton className="h-3 w-2/3" />
                    <Skeleton className="h-3 w-1/4" />
                  </div>
                ))}
              </div>
            ) : filtered.length === 0 ? (
              <div className="border border-border rounded-lg p-12 text-center">
                <Terminal className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
                <h3 className="text-sm font-medium mb-1" data-testid="text-no-tasks">{t("dashboard.noTasks", "No tasks found")}</h3>
                <p className="text-xs text-muted-foreground">
                  {t("dashboard.createFirst", "Create your first task to get started")}
                </p>
              </div>
            ) : (
              <div className="border border-border rounded-lg overflow-hidden">
                {filtered.map((task, index) => (
                  <div key={task.id} className={index > 0 ? "border-t border-border" : ""}>
                    <TaskRow task={task} />
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
      <AskICEButton promptAr="ساعدني في إدارة المهام وتحليل الأداء" promptEn="Help me manage tasks and analyze performance" />
    </div>
  );
}

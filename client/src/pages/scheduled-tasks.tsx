import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type { ScheduledTask } from "@shared/schema";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Clock,
  Plus,
  Trash2,
  Calendar,
  Loader2,
  Play,
  Clock as ClockIcon,
} from "lucide-react";

interface CreateTaskForm {
  title: string;
  description: string;
  prompt: string;
  cronExpression: string;
  model: string;
}

function CreateTaskDialog() {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<CreateTaskForm>({
    title: "",
    description: "",
    prompt: "",
    cronExpression: "0 0 * * *",
    model: "auto",
  });
  const { toast } = useToast();
  const { t } = useTranslation();

  const createTask = useMutation({
    mutationFn: async () => {
      await apiRequest("POST", "/api/scheduled-tasks", {
        title: form.title,
        description: form.description,
        prompt: form.prompt,
        cronExpression: form.cronExpression,
        model: form.model,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/scheduled-tasks"] });
      setOpen(false);
      setForm({
        title: "",
        description: "",
        prompt: "",
        cronExpression: "0 0 * * *",
        model: "auto",
      });
      toast({ title: t("scheduledTasks.created", "Task created") });
    },
    onError: (err: Error) => {
      toast({ title: t("common.error", "Error"), description: err.message, variant: "destructive" });
    },
  });

  const isValid = form.title.trim() && form.prompt.trim() && form.cronExpression.trim();

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="gap-2" data-testid="button-new-scheduled-task">
          <Plus className="w-4 h-4" />
          {t("scheduledTasks.newTask", "New Task")}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{t("scheduledTasks.createTask", "Create Scheduled Task")}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 mt-4">
          <div>
            <label className="text-sm text-muted-foreground mb-1 block">
              {t("scheduledTasks.taskTitle", "Task Title")}
            </label>
            <Input
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder={t("scheduledTasks.taskTitlePlaceholder", "e.g., Daily Weather Report")}
              data-testid="input-scheduled-task-title"
            />
          </div>

          <div>
            <label className="text-sm text-muted-foreground mb-1 block">
              {t("scheduledTasks.description", "Description")}
            </label>
            <Input
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder={t("scheduledTasks.descriptionPlaceholder", "What should this task do?")}
              data-testid="input-scheduled-task-description"
            />
          </div>

          <div>
            <label className="text-sm text-muted-foreground mb-1 block">
              {t("scheduledTasks.prompt", "AI Prompt")}
            </label>
            <Textarea
              value={form.prompt}
              onChange={(e) => setForm({ ...form, prompt: e.target.value })}
              placeholder={t("scheduledTasks.promptPlaceholder", "The message to send to Infinity...")}
              className="resize-none"
              rows={4}
              data-testid="textarea-scheduled-task-prompt"
            />
          </div>

          <div>
            <label className="text-sm text-muted-foreground mb-1 block">
              {t("scheduledTasks.cronExpression", "Schedule")}
            </label>
            <Select value={form.cronExpression} onValueChange={(value) => setForm({ ...form, cronExpression: value })}>
              <SelectTrigger data-testid="select-cron-expression">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="0 * * * *">{t("scheduledTasks.everyHour", "Every Hour")}</SelectItem>
                <SelectItem value="0 0 * * *">{t("scheduledTasks.everyDay", "Every Day (midnight)")}</SelectItem>
                <SelectItem value="0 0 * * 0">{t("scheduledTasks.everyWeek", "Every Week (Sunday)")}</SelectItem>
                <SelectItem value="0 0 1 * *">{t("scheduledTasks.everyMonth", "Every Month (1st)")}</SelectItem>
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground mt-2">
              Cron: {form.cronExpression}
            </p>
          </div>

          <div>
            <label className="text-sm text-muted-foreground mb-1 block">
              {t("scheduledTasks.model", "AI Model")}
            </label>
            <Input
              value={form.model}
              onChange={(e) => setForm({ ...form, model: e.target.value })}
              placeholder="auto"
              data-testid="input-scheduled-task-model"
            />
          </div>

          <Button
            className="w-full gap-2"
            onClick={() => createTask.mutate()}
            disabled={!isValid || createTask.isPending}
            data-testid="button-submit-scheduled-task"
          >
            <Play className="w-4 h-4" />
            {createTask.isPending ? t("common.loading", "Loading...") : t("scheduledTasks.createTask", "Create Task")}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function ScheduledTaskCard({ task }: { task: ScheduledTask }) {
  const [isUpdating, setIsUpdating] = useState(false);
  const { toast } = useToast();
  const { t } = useTranslation();

  const toggleTask = useMutation({
    mutationFn: async (enabled: boolean) => {
      setIsUpdating(true);
      await apiRequest("PATCH", `/api/scheduled-tasks/${task.id}`, {
        enabled,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/scheduled-tasks"] });
      toast({ title: t("scheduledTasks.updated", "Task updated") });
      setIsUpdating(false);
    },
    onError: (err: Error) => {
      toast({ title: t("common.error", "Error"), description: err.message, variant: "destructive" });
      setIsUpdating(false);
    },
  });

  const deleteTask = useMutation({
    mutationFn: async () => {
      await apiRequest("DELETE", `/api/scheduled-tasks/${task.id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/scheduled-tasks"] });
      toast({ title: t("scheduledTasks.deleted", "Task deleted") });
    },
    onError: (err: Error) => {
      toast({ title: t("common.error", "Error"), description: err.message, variant: "destructive" });
    },
  });

  const formatDate = (date: string | Date | null) => {
    if (!date) return t("scheduledTasks.never", "Never");
    const d = typeof date === "string" ? new Date(date) : date;
    return d.toLocaleDateString(undefined, {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  return (
    <Card data-testid={`card-scheduled-task-${task.id}`}>
      <CardHeader>
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap mb-1">
              <h3 className="font-medium text-sm truncate">{task.title}</h3>
              <Badge variant={task.enabled ? "default" : "secondary"}>
                {task.enabled ? t("scheduledTasks.enabled", "Enabled") : t("scheduledTasks.disabled", "Disabled")}
              </Badge>
            </div>
            {task.description && (
              <p className="text-xs text-muted-foreground line-clamp-1">
                {task.description}
              </p>
            )}
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          <div className="text-xs space-y-1">
            <div className="flex items-center gap-2 text-muted-foreground">
              <Clock className="w-3.5 h-3.5" />
              <span>Cron: {task.cronExpression}</span>
            </div>
            <div className="flex items-center gap-2 text-muted-foreground">
              <Calendar className="w-3.5 h-3.5" />
              <span>{t("scheduledTasks.lastRun", "Last Run")}: {formatDate(task.lastRunAt)}</span>
            </div>
            {task.nextRunAt && (
              <div className="flex items-center gap-2 text-muted-foreground">
                <ClockIcon className="w-3.5 h-3.5" />
                <span>{t("scheduledTasks.nextRun", "Next Run")}: {formatDate(task.nextRunAt)}</span>
              </div>
            )}
          </div>

          <div className="flex items-center flex-wrap gap-2 pt-2">
            <Badge variant="outline" className="text-xs" data-testid={`badge-run-count-${task.id}`}>
              {task.runCount} {t("scheduledTasks.runs", "Runs")}
            </Badge>
            <div className="flex-1" />
            <div className="flex items-center gap-1.5">
              <span className="text-xs text-muted-foreground">
                {task.enabled ? t("scheduledTasks.enabled", "Enabled") : t("scheduledTasks.disabled", "Disabled")}
              </span>
              <Switch
                checked={task.enabled}
                onCheckedChange={(checked) => toggleTask.mutate(checked)}
                disabled={isUpdating || toggleTask.isPending}
                data-testid={`switch-toggle-task-${task.id}`}
              />
            </div>
            <Button
              size="icon"
              variant="ghost"
              className="text-destructive"
              onClick={() => deleteTask.mutate()}
              disabled={deleteTask.isPending}
              data-testid={`button-delete-task-${task.id}`}
            >
              <Trash2 className="w-4 h-4" />
            </Button>
          </div>

          {task.lastResult && (
            <div className="pt-2 border-t">
              <p className="text-xs text-muted-foreground font-medium mb-1">
                {t("scheduledTasks.lastRun", "Last Result")}:
              </p>
              <p className="text-xs text-muted-foreground line-clamp-2">
                {task.lastResult}
              </p>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

export default function ScheduledTasksPage() {
  const { t } = useTranslation();

  const { data: tasks, isLoading } = useQuery<ScheduledTask[]>({
    queryKey: ["/api/scheduled-tasks"],
  });

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-xl font-bold flex items-center gap-2">
            <Clock className="w-5 h-5 text-primary" />
            {t("scheduledTasks.title", "Scheduled Tasks")}
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {t("scheduledTasks.subtitle", "Automate recurring tasks with cron scheduling")}
          </p>
        </div>
        <CreateTaskDialog />
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-12">
          <div className="flex flex-col items-center gap-3">
            <Loader2 className="w-6 h-6 animate-spin text-primary" />
            <span className="text-sm text-muted-foreground">
              {t("common.loading", "Loading...")}
            </span>
          </div>
        </div>
      ) : !tasks || tasks.length === 0 ? (
        <Card>
          <CardContent className="p-12 text-center">
            <Clock className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
            <h3 className="text-sm font-medium mb-1">{t("scheduledTasks.noTasks", "No scheduled tasks")}</h3>
            <p className="text-xs text-muted-foreground">
              {t("scheduledTasks.noTasksHint", "Create a task to automate recurring operations")}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {tasks.map((task) => (
            <ScheduledTaskCard key={task.id} task={task} />
          ))}
        </div>
      )}
    </div>
  );
}

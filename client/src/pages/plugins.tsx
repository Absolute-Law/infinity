import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type { CustomTool } from "@shared/schema";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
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
  Puzzle,
  Plus,
  Trash2,
  Loader2,
  Globe,
  Database,
  Terminal,
  Wrench,
} from "lucide-react";

function getHandlerIcon(type: string) {
  if (type === "http") return <Globe className="w-4 h-4" />;
  if (type === "script") return <Terminal className="w-4 h-4" />;
  if (type === "sql") return <Database className="w-4 h-4" />;
  return <Wrench className="w-4 h-4" />;
}

function CreatePluginDialog() {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("custom");
  const [handlerType, setHandlerType] = useState("http");
  const [handlerConfig, setHandlerConfig] = useState("{}");
  const { toast } = useToast();
  const { t } = useTranslation();

  const createPlugin = useMutation({
    mutationFn: async () => {
      let parsedConfig = {};
      try {
        parsedConfig = JSON.parse(handlerConfig);
      } catch {
        throw new Error("Invalid JSON in handler config");
      }

      await apiRequest("POST", "/api/custom-tools", {
        name,
        description,
        category,
        handlerType,
        handlerConfig: parsedConfig,
        inputSchema: {},
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/custom-tools"] });
      setOpen(false);
      setName("");
      setDescription("");
      setCategory("custom");
      setHandlerType("http");
      setHandlerConfig("{}");
      toast({ title: t("plugins.created", "Plugin created") });
    },
    onError: (err: Error) => {
      toast({ title: t("common.error", "Error"), description: err.message, variant: "destructive" });
    },
  });

  function handleCreate() {
    if (!name.trim() || !description.trim()) {
      toast({ title: t("common.error", "Error"), variant: "destructive" });
      return;
    }
    createPlugin.mutate();
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="gap-2" data-testid="button-new-plugin">
          <Plus className="w-4 h-4" />
          {t("plugins.newPlugin", "New Plugin")}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto" data-testid="dialog-create-plugin">
        <DialogHeader>
          <DialogTitle>{t("plugins.createPlugin", "Create Plugin")}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 mt-2">
          <div>
            <label className="text-sm text-muted-foreground mb-1 block">{t("plugins.pluginName", "Plugin Name")}</label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t("plugins.pluginNamePlaceholder", "e.g., My API Connector")}
              data-testid="input-plugin-name"
            />
          </div>

          <div>
            <label className="text-sm text-muted-foreground mb-1 block">{t("plugins.description", "Description")}</label>
            <Textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={t("plugins.descriptionPlaceholder", "What does this plugin do?")}
              className="resize-none"
              rows={3}
              data-testid="input-plugin-description"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-sm text-muted-foreground mb-1 block">{t("plugins.category", "Category")}</label>
              <Select value={category} onValueChange={setCategory}>
                <SelectTrigger data-testid="select-category">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="web">{t("plugins.categories.web", "Web & API")}</SelectItem>
                  <SelectItem value="data">{t("plugins.categories.data", "Data Processing")}</SelectItem>
                  <SelectItem value="utility">{t("plugins.categories.utility", "Utility")}</SelectItem>
                  <SelectItem value="custom">{t("plugins.categories.custom", "Custom")}</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <label className="text-sm text-muted-foreground mb-1 block">{t("plugins.handlerType", "Handler Type")}</label>
              <Select value={handlerType} onValueChange={setHandlerType}>
                <SelectTrigger data-testid="select-handler-type">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="http">{t("plugins.handlers.http", "HTTP Request")}</SelectItem>
                  <SelectItem value="script">{t("plugins.handlers.script", "Script")}</SelectItem>
                  <SelectItem value="sql">{t("plugins.handlers.sql", "SQL Query")}</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div>
            <label className="text-sm text-muted-foreground mb-1 block">{t("plugins.handlerConfig", "Handler Configuration (JSON)")}</label>
            <Textarea
              value={handlerConfig}
              onChange={(e) => setHandlerConfig(e.target.value)}
              placeholder={t("plugins.configPlaceholder", '{"url": "https://api.example.com", "method": "GET"}')}
              className="resize-none font-mono text-xs"
              rows={5}
              data-testid="input-handler-config"
            />
          </div>

          <Button
            className="w-full gap-2"
            onClick={handleCreate}
            disabled={!name.trim() || !description.trim() || createPlugin.isPending}
            data-testid="button-create-plugin"
          >
            {createPlugin.isPending ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                {t("common.loading", "Loading...")}
              </>
            ) : (
              <>
                <Plus className="w-4 h-4" />
                {t("plugins.createPlugin", "Create Plugin")}
              </>
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function PluginCard({ plugin }: { plugin: CustomTool }) {
  const { toast } = useToast();
  const { t } = useTranslation();
  const [enabled, setEnabled] = useState(plugin.enabled);

  const updatePlugin = useMutation({
    mutationFn: async (newEnabled: boolean) => {
      await apiRequest("PATCH", `/api/custom-tools/${plugin.id}`, { enabled: newEnabled });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/custom-tools"] });
      toast({ title: t("plugins.updated", "Plugin updated") });
    },
    onError: (err: Error) => {
      setEnabled(!enabled);
      toast({ title: t("common.error", "Error"), description: err.message, variant: "destructive" });
    },
  });

  const deletePlugin = useMutation({
    mutationFn: async () => {
      await apiRequest("DELETE", `/api/custom-tools/${plugin.id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/custom-tools"] });
      toast({ title: t("plugins.deleted", "Plugin deleted") });
    },
    onError: (err: Error) => {
      toast({ title: t("common.error", "Error"), description: err.message, variant: "destructive" });
    },
  });

  function handleToggle(newValue: boolean) {
    setEnabled(newValue);
    updatePlugin.mutate(newValue);
  }

  return (
    <Card data-testid={`card-plugin-${plugin.id}`}>
      <CardHeader className="flex flex-row items-start justify-between gap-3 pb-3">
        <div className="flex-1 min-w-0">
          <h3 className="font-medium text-sm truncate" data-testid={`text-plugin-name-${plugin.id}`}>
            {plugin.name}
          </h3>
          {plugin.description && (
            <p className="text-xs text-muted-foreground line-clamp-2 mt-0.5" data-testid={`text-plugin-description-${plugin.id}`}>
              {plugin.description}
            </p>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex flex-wrap gap-2">
          <Badge variant="outline" data-testid={`badge-category-${plugin.id}`}>
            {t(`plugins.categories.${plugin.category}`, plugin.category)}
          </Badge>
          <Badge variant="secondary" className="flex items-center gap-1" data-testid={`badge-handler-${plugin.id}`}>
            {getHandlerIcon(plugin.handlerType)}
            {t(`plugins.handlers.${plugin.handlerType}`, plugin.handlerType)}
          </Badge>
        </div>

        <div className="flex items-center justify-between gap-3 flex-wrap pt-2 border-t">
          <div className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground">
              {enabled ? t("plugins.enabled", "Enabled") : t("plugins.disabled", "Disabled")}
            </span>
            <Switch
              checked={enabled}
              onCheckedChange={handleToggle}
              disabled={updatePlugin.isPending}
              data-testid={`switch-enabled-${plugin.id}`}
            />
          </div>
          <Button
            size="icon"
            variant="ghost"
            onClick={() => deletePlugin.mutate()}
            disabled={deletePlugin.isPending}
            data-testid={`button-delete-plugin-${plugin.id}`}
          >
            <Trash2 className="w-4 h-4" />
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

export default function PluginsPage() {
  const { t } = useTranslation();

  const { data: plugins, isLoading } = useQuery<CustomTool[]>({
    queryKey: ["/api/custom-tools"],
  });

  return (
    <div className="h-full overflow-y-auto">
      <div className="max-w-5xl mx-auto p-6 space-y-6">
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div>
            <h1 className="text-xl font-bold flex items-center gap-2" data-testid="text-plugin-title">
              <Puzzle className="w-5 h-5 text-primary" />
              {t("plugins.title", "Plugin System")}
            </h1>
            <p className="text-sm text-muted-foreground mt-0.5">
              {t("plugins.subtitle", "Extend Infinity with custom tools and integrations")}
            </p>
          </div>
          <CreatePluginDialog />
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="w-6 h-6 animate-spin text-primary" />
          </div>
        ) : !plugins || plugins.length === 0 ? (
          <Card>
            <CardContent className="p-12 text-center">
              <Puzzle className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
              <h3 className="text-sm font-medium mb-1" data-testid="text-empty-title">
                {t("plugins.noPlugins", "No plugins installed")}
              </h3>
              <p className="text-xs text-muted-foreground" data-testid="text-empty-message">
                {t("plugins.noPluginsHint", "Create a plugin to extend Infinity's capabilities")}
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4" data-testid="grid-plugins">
            {plugins.map((plugin) => (
              <PluginCard key={plugin.id} plugin={plugin} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

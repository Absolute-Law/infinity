import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type { Policy } from "@shared/schema";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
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
  ShieldCheck,
  Plus,
  ShieldAlert,
  ShieldOff,
  ListFilter,
} from "lucide-react";

function PolicyRow({ policy }: { policy: Policy }) {
  const { toast } = useToast();
  const { t } = useTranslation();

  const togglePolicy = useMutation({
    mutationFn: async () => {
      await apiRequest("PATCH", `/api/policies/${policy.id}`, { enabled: !policy.enabled });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/policies"] });
    },
    onError: (err: Error) => {
      toast({ title: t("common.error", "Error"), description: err.message, variant: "destructive" });
    },
  });

  const typeIcons: Record<string, React.ReactNode> = {
    allowlist: <ShieldCheck className="w-4 h-4 text-emerald-500 dark:text-emerald-400" />,
    denylist: <ShieldOff className="w-4 h-4 text-destructive" />,
    classifier: <ListFilter className="w-4 h-4 text-primary" />,
  };

  const rules = (policy.rules as string[]) || [];

  return (
    <div
      className={`grid grid-cols-5 gap-4 px-4 py-3 border-t border-border items-center hover-elevate ${!policy.enabled ? "opacity-60" : ""}`}
      data-testid={`row-policy-${policy.id}`}
    >
      <div className="flex items-center gap-2 min-w-0">
        {typeIcons[policy.type] || typeIcons.classifier}
        <div className="min-w-0">
          <span className="text-sm font-medium truncate block">{policy.name}</span>
          {policy.description && (
            <span className="text-xs text-muted-foreground truncate block">{policy.description}</span>
          )}
        </div>
      </div>

      <div>
        <Badge variant="outline" className="text-[10px] font-mono" data-testid={`badge-type-${policy.id}`}>
          {policy.type}
        </Badge>
      </div>

      <div>
        <Badge
          variant="secondary"
          className={`text-[10px] ${policy.enabled ? "text-emerald-500" : "text-muted-foreground"}`}
          data-testid={`badge-status-${policy.id}`}
        >
          {policy.enabled ? t("policies.enabled", "Enabled") : t("policies.disabled", "Disabled")}
        </Badge>
      </div>

      <div className="flex flex-wrap gap-1">
        {rules.length > 0 ? (
          rules.slice(0, 3).map((rule, i) => (
            <Badge key={i} variant="secondary" className="text-[10px] font-mono">
              {String(rule)}
            </Badge>
          ))
        ) : (
          <span className="text-xs text-muted-foreground">—</span>
        )}
        {rules.length > 3 && (
          <Badge variant="secondary" className="text-[10px]">
            +{rules.length - 3}
          </Badge>
        )}
      </div>

      <div className="flex justify-end">
        <Switch
          checked={policy.enabled}
          onCheckedChange={() => togglePolicy.mutate()}
          data-testid={`switch-policy-${policy.id}`}
        />
      </div>
    </div>
  );
}

function CreatePolicyDialog() {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [type, setType] = useState("allowlist");
  const [description, setDescription] = useState("");
  const [rulesText, setRulesText] = useState("");
  const { toast } = useToast();
  const { t } = useTranslation();

  const createPolicy = useMutation({
    mutationFn: async () => {
      const rules = rulesText.split("\n").map((r) => r.trim()).filter(Boolean);
      await apiRequest("POST", "/api/policies", { name, type, description, rules, enabled: true });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/policies"] });
      setOpen(false);
      setName("");
      setType("allowlist");
      setDescription("");
      setRulesText("");
      toast({ title: t("policies.form.create", "Create Policy"), description: t("policies.noPoliciesHint", "New policy has been added.") });
    },
    onError: (err: Error) => {
      toast({ title: t("common.error", "Error"), description: err.message, variant: "destructive" });
    },
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="gap-2 text-sm" data-testid="button-new-policy">
          <Plus className="w-4 h-4" />
          {t("policies.addPolicy", "Add Policy")}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("policies.form.create", "Create Policy")}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 mt-2">
          <div>
            <label className="text-sm text-muted-foreground mb-1 block">{t("policies.form.name", "Policy Name")}</label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t("policies.form.namePlaceholder", 'مثال: "قائمة الملفات المسموحة"')}
              data-testid="input-policy-name"
            />
          </div>
          <div>
            <label className="text-sm text-muted-foreground mb-1 block">{t("policies.form.type", "Policy Type")}</label>
            <Select value={type} onValueChange={setType}>
              <SelectTrigger data-testid="select-policy-type">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="allowlist">{t("policies.types.allowlist", "Allowlist")}</SelectItem>
                <SelectItem value="denylist">{t("policies.types.denylist", "Denylist")}</SelectItem>
                <SelectItem value="classifier">{t("policies.types.classifier", "Classifier")}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <label className="text-sm text-muted-foreground mb-1 block">{t("policies.form.description", "Description")}</label>
            <Input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={t("policies.form.descriptionPlaceholder", "ماذا تتحكم هذه السياسة؟")}
              data-testid="input-policy-description"
            />
          </div>
          <div>
            <label className="text-sm text-muted-foreground mb-1 block">{t("policies.form.rules", "Rules (JSON array)")}</label>
            <Textarea
              value={rulesText}
              onChange={(e) => setRulesText(e.target.value)}
              placeholder={"read:files\nwrite:files\nexecute:scripts"}
              className="resize-none font-mono text-sm"
              rows={4}
              data-testid="input-policy-rules"
            />
          </div>
          <Button
            className="w-full gap-2"
            onClick={() => createPolicy.mutate()}
            disabled={!name.trim() || createPolicy.isPending}
            data-testid="button-submit-policy"
          >
            <ShieldCheck className="w-4 h-4" />
            {createPolicy.isPending ? t("common.loading", "Loading...") : t("policies.form.create", "Create Policy")}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default function Policies() {
  const { t } = useTranslation();
  const { data: policies, isLoading } = useQuery<Policy[]>({
    queryKey: ["/api/policies"],
  });

  return (
    <div className="h-full overflow-y-auto p-8">
      <div className="max-w-5xl mx-auto">
        <div className="flex items-center justify-between gap-4 mb-8 flex-wrap">
          <h1 className="text-3xl font-bold text-foreground flex items-center gap-3" data-testid="text-policies-title">
            <ShieldCheck className="w-7 h-7" />
            {t("policies.title", "Policy Engine")}
          </h1>
          <CreatePolicyDialog />
        </div>

        <p className="text-sm text-muted-foreground mb-4" data-testid="text-policies-subtitle">
          {t("policies.subtitle", "Define rules and classifiers for command approval and risk management")}
        </p>

        {isLoading ? (
          <div className="border border-border rounded-lg overflow-hidden">
            <div className="grid grid-cols-5 gap-4 px-4 py-2.5 bg-muted/50 text-xs font-medium text-muted-foreground uppercase tracking-wider">
              <span>{t("policies.columns.name", "Name")}</span>
              <span>{t("policies.columns.type", "Type")}</span>
              <span>{t("policies.columns.status", "Status")}</span>
              <span>{t("policies.columns.rules", "Rules")}</span>
              <span className="text-right">{t("policies.columns.actions", "Actions")}</span>
            </div>
            {[1, 2, 3].map((i) => (
              <div key={i} className="grid grid-cols-5 gap-4 px-4 py-3 border-t border-border items-center">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-4 w-16" />
                <Skeleton className="h-4 w-14" />
                <Skeleton className="h-4 w-20" />
                <div className="flex justify-end"><Skeleton className="h-5 w-9" /></div>
              </div>
            ))}
          </div>
        ) : !policies || policies.length === 0 ? (
          <div className="border border-border rounded-lg p-12 text-center" data-testid="text-no-policies">
            <ShieldAlert className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
            <h3 className="text-sm font-medium mb-1">{t("policies.noPolicies", "No policies configured")}</h3>
            <p className="text-xs text-muted-foreground">
              {t("policies.noPoliciesHint", "Create policies to control what actions Infinity is allowed to perform.")}
            </p>
          </div>
        ) : (
          <div className="border border-border rounded-lg overflow-hidden">
            <div className="grid grid-cols-5 gap-4 px-4 py-2.5 bg-muted/50 text-xs font-medium text-muted-foreground uppercase tracking-wider">
              <span>{t("policies.columns.name", "Name")}</span>
              <span>{t("policies.columns.type", "Type")}</span>
              <span>{t("policies.columns.status", "Status")}</span>
              <span>{t("policies.columns.rules", "Rules")}</span>
              <span className="text-right">{t("policies.columns.actions", "Actions")}</span>
            </div>
            {policies.map((policy) => (
              <PolicyRow key={policy.id} policy={policy} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

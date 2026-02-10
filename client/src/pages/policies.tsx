import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type { Policy } from "@shared/schema";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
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
  Pencil,
} from "lucide-react";

function PolicyCard({ policy }: { policy: Policy }) {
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
    <Card className={!policy.enabled ? "opacity-60" : ""} data-testid={`card-policy-${policy.id}`}>
      <CardContent className="p-4">
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div className="flex items-start gap-3 flex-1 min-w-0">
            <div className="mt-0.5 flex-shrink-0">{typeIcons[policy.type] || typeIcons.classifier}</div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap mb-1">
                <h3 className="text-sm font-medium">{policy.name}</h3>
                <Badge variant="outline" className="text-[10px] font-mono">{policy.type}</Badge>
              </div>
              {policy.description && (
                <p className="text-xs text-muted-foreground mb-2">{policy.description}</p>
              )}
              {rules.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {rules.map((rule, i) => (
                    <Badge key={i} variant="secondary" className="text-[10px] font-mono">
                      {String(rule)}
                    </Badge>
                  ))}
                </div>
              )}
            </div>
          </div>
          <Switch
            checked={policy.enabled}
            onCheckedChange={() => togglePolicy.mutate()}
            data-testid={`switch-policy-${policy.id}`}
          />
        </div>
      </CardContent>
    </Card>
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
        <Button className="gap-2" data-testid="button-new-policy">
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
              placeholder='e.g. "File System Allowlist"'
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
              placeholder="What does this policy control?"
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
    <div className="p-6 max-w-5xl mx-auto space-y-6">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-xl font-bold flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-primary" />
            {t("policies.title", "Policy Engine")}
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {t("policies.subtitle", "Define rules and classifiers for command approval and risk management")}
          </p>
        </div>
        <CreatePolicyDialog />
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <Card key={i}>
              <CardContent className="p-4 space-y-2">
                <Skeleton className="h-4 w-1/3" />
                <Skeleton className="h-3 w-2/3" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : !policies || policies.length === 0 ? (
        <Card>
          <CardContent className="p-12 text-center">
            <ShieldAlert className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
            <h3 className="text-sm font-medium mb-1">{t("policies.noPolicies", "No policies configured")}</h3>
            <p className="text-xs text-muted-foreground">
              {t("policies.noPoliciesHint", "Create policies to control what actions ICE is allowed to perform.")}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          {policies.map((policy) => (
            <PolicyCard key={policy.id} policy={policy} />
          ))}
        </div>
      )}
    </div>
  );
}

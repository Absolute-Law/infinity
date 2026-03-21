import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import {
  Brain, Shield, Network, Database, Activity,
  Lock, Unlock, AlertTriangle, CheckCircle, XCircle,
  Cpu, BarChart3, Search, Play, Eye, FileText,
  Timer, GitBranch, Loader2,
} from "lucide-react";

interface EngineStats {
  REASONING: number;
  PLANNING: number;
  CODING: number;
  VERIFICATION: number;
  KNOWLEDGE: number;
  SIMULATION: number;
  SUPERVISOR: number;
  AUDIT: number;
}

interface AuditEntry {
  id: string;
  timestamp: string;
  action: string;
  engine: string;
  input: string;
  output: string;
  checksum: string;
  prevChecksum: string;
  verified: boolean;
}

interface InfinityStatus {
  initialized: boolean;
  workerRunning: boolean;
  engineStats: EngineStats;
  auditChain: {
    valid: boolean;
    totalEntries: number;
    brokenAt?: number;
    lastEntry: AuditEntry | null;
  };
  memory: {
    total: number;
    pinned: number;
    byType: Record<string, number>;
  };
  models: number;
}

const ENGINE_ICONS: Record<string, typeof Brain> = {
  REASONING: Brain,
  PLANNING: GitBranch,
  CODING: Cpu,
  VERIFICATION: CheckCircle,
  KNOWLEDGE: Database,
  SIMULATION: Activity,
  SUPERVISOR: Shield,
  AUDIT: Eye,
};

const ENGINE_COLORS: Record<string, string> = {
  REASONING: "text-blue-400",
  PLANNING: "text-violet-400",
  CODING: "text-emerald-400",
  VERIFICATION: "text-cyan-400",
  KNOWLEDGE: "text-amber-400",
  SIMULATION: "text-rose-400",
  SUPERVISOR: "text-red-400",
  AUDIT: "text-slate-400",
};

const ENGINE_NAMES_AR: Record<string, string> = {
  REASONING: "الاستدلال",
  PLANNING: "التخطيط",
  CODING: "البرمجة",
  VERIFICATION: "التحقق",
  KNOWLEDGE: "المعرفة",
  SIMULATION: "المحاكاة",
  SUPERVISOR: "المشرف",
  AUDIT: "التدقيق",
};

const ENGINE_DESCRIPTIONS: Record<string, { en: string; ar: string }> = {
  REASONING: { en: "Causal analysis, root-cause identification, multi-step logical reasoning", ar: "تحليل سببي، تحديد السبب الجذري، استدلال منطقي متعدد الخطوات" },
  PLANNING: { en: "DAG construction, critical path analysis, dependency ordering", ar: "بناء مخطط المهام، تحليل المسار الحرج، ترتيب التبعيات" },
  CODING: { en: "Code generation, debugging, refactoring, architecture design", ar: "توليد الكود، تصحيح الأخطاء، إعادة الهيكلة، التصميم المعماري" },
  VERIFICATION: { en: "Proof-driven validation, SHA-256 integrity, criteria matching", ar: "التحقق المبني على البراهين، سلامة التشفير، مطابقة المعايير" },
  KNOWLEDGE: { en: "Memory recall, keyword search, importance-weighted ranking", ar: "استرجاع الذاكرة، بحث بالكلمات المفتاحية، ترتيب حسب الأهمية" },
  SIMULATION: { en: "Predictive failure analysis, risk assessment, mitigation planning", ar: "تحليل تنبؤي للفشل، تقييم المخاطر، تخطيط التخفيف" },
  SUPERVISOR: { en: "Safety gates, deny/allow policies, ethical boundary enforcement", ar: "بوابات الأمان، سياسات الحظر والسماح، إنفاذ الحدود الأخلاقية" },
  AUDIT: { en: "SHA-256 hash-chain, tamper-evident logging, integrity verification", ar: "سلسلة تجزئة مشفرة، تسجيل مقاوم للتلاعب، التحقق من السلامة" },
};

const RISK_AR: Record<string, string> = {
  HIGH: "عالي",
  MEDIUM: "متوسط",
  LOW: "منخفض",
  CRITICAL: "حرج",
};

const IMPORTANCE_AR: Record<string, string> = {
  CRITICAL: "حرج",
  HIGH: "عالي",
  MEDIUM: "متوسط",
  LOW: "منخفض",
};

const MEMORY_TYPE_AR: Record<string, string> = {
  PINNED: "مثبت",
  CONVERSATION_SUMMARY: "ملخص محادثة",
  LESSON_LEARNED: "درس مستفاد",
  SOLUTION_REUSE: "حل قابل لإعادة الاستخدام",
};

const JOB_STATUS_AR: Record<string, string> = {
  QUEUED: "في الانتظار",
  RUNNING: "قيد التنفيذ",
  COMPLETED: "مكتمل",
  FAILED: "فشل",
  CANCELLED: "ملغى",
};

function T({ ar, en, isArabic }: { ar: string; en: string; isArabic: boolean }) {
  return <>{isArabic ? ar : en}</>;
}

export default function InfinityEnginePage() {
  const { t, i18n } = useTranslation();
  const isArabic = i18n.language === "ar-SA";
  const { toast } = useToast();
  const [testInput, setTestInput] = useState("");
  const [activeTab, setActiveTab] = useState("overview");

  const L = (ar: string, en: string) => isArabic ? ar : en;

  const { data: status, isLoading } = useQuery<InfinityStatus>({
    queryKey: ["/api/infinity/status"],
    refetchInterval: 5000,
  });

  const { data: auditData } = useQuery<{ entries: AuditEntry[]; integrity: { valid: boolean; totalEntries: number } }>({
    queryKey: ["/api/infinity/audit"],
  });

  const { data: memoryData } = useQuery<{ entries: any[]; total: number }>({
    queryKey: ["/api/infinity/memory"],
  });

  const { data: jobsData } = useQuery<any[]>({
    queryKey: ["/api/infinity/jobs"],
  });

  const routeMutation = useMutation({
    mutationFn: async (input: string) => {
      const res = await apiRequest("POST", "/api/infinity/route", { input });
      return res.json();
    },
  });

  const safetyMutation = useMutation({
    mutationFn: async (input: string) => {
      const res = await apiRequest("POST", "/api/infinity/safety-check", { input });
      return res.json();
    },
  });

  const reasonMutation = useMutation({
    mutationFn: async (input: string) => {
      const res = await apiRequest("POST", "/api/infinity/reason", { input });
      return res.json();
    },
  });

  const planMutation = useMutation({
    mutationFn: async (goal: string) => {
      const res = await apiRequest("POST", "/api/infinity/plan", { goal });
      return res.json();
    },
  });

  const verifyMutation = useMutation({
    mutationFn: async (output: string) => {
      const res = await apiRequest("POST", "/api/infinity/verify", { output });
      return res.json();
    },
  });

  const simulateMutation = useMutation({
    mutationFn: async (goal: string) => {
      const res = await apiRequest("POST", "/api/infinity/simulate", { goal });
      return res.json();
    },
  });

  const submitJobMutation = useMutation({
    mutationFn: async (instruction: string) => {
      const res = await apiRequest("POST", "/api/infinity/jobs", { instruction });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/infinity/jobs"] });
      toast({ title: L("تم إرسال المهمة", "Job submitted"), description: L("المهمة في قائمة الانتظار", "Job is queued for execution") });
    },
  });

  const handleTest = (type: string) => {
    if (!testInput.trim()) return;
    switch (type) {
      case "route": routeMutation.mutate(testInput); break;
      case "safety": safetyMutation.mutate(testInput); break;
      case "reason": reasonMutation.mutate(testInput); break;
      case "plan": planMutation.mutate(testInput); break;
      case "verify": verifyMutation.mutate(testInput); break;
      case "simulate": simulateMutation.mutate(testInput); break;
      case "job": submitJobMutation.mutate(testInput); break;
    }
  };

  const engineName = (key: string) => isArabic ? (ENGINE_NAMES_AR[key] || key) : key;
  const riskLabel = (r: string) => isArabic ? (RISK_AR[r] || r) : r;
  const importanceLabel = (i: string) => isArabic ? (IMPORTANCE_AR[i] || i) : i;
  const memTypeLabel = (t: string) => isArabic ? (MEMORY_TYPE_AR[t] || t) : t;
  const jobStatusLabel = (s: string) => isArabic ? (JOB_STATUS_AR[s] || s) : s;

  if (isLoading) {
    return <div className="flex items-center justify-center h-full"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>;
  }

  return (
    <div className="p-4 space-y-4 overflow-y-auto h-full" dir={isArabic ? "rtl" : "ltr"}>
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <Brain className="w-6 h-6 text-primary" />
          <h1 className="text-xl font-bold" data-testid="text-infinity-engine-title">
            {L("محرك إنفينيتي الأعلى", "Infinity Supreme Engine")}
          </h1>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Badge variant={status?.initialized ? "default" : "destructive"} data-testid="badge-engine-status">
            {status?.initialized ? L("مُهيأ", "Initialized") : L("غير مُهيأ", "Not Initialized")}
          </Badge>
          <Badge variant={status?.workerRunning ? "default" : "outline"} data-testid="badge-worker-status">
            <Activity className="w-3 h-3" />
            {status?.workerRunning ? L("العامل يعمل", "Worker ON") : L("العامل متوقف", "Worker OFF")}
          </Badge>
          <Badge variant={status?.auditChain.valid ? "default" : "destructive"} data-testid="badge-audit-status">
            {status?.auditChain.valid ? (
              <><CheckCircle className="w-3 h-3" /> {L("السلسلة سليمة", "Chain Valid")}</>
            ) : (
              <><XCircle className="w-3 h-3" /> {L("السلسلة مكسورة", "Chain Broken")}</>
            )}
          </Badge>
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="flex-wrap" data-testid="tabs-infinity-engine">
          <TabsTrigger value="overview" data-testid="tab-overview">{L("نظرة عامة", "Overview")}</TabsTrigger>
          <TabsTrigger value="engines" data-testid="tab-engines">{L("المحركات", "Engines")}</TabsTrigger>
          <TabsTrigger value="test" data-testid="tab-test">{L("وحدة الاختبار", "Test Console")}</TabsTrigger>
          <TabsTrigger value="audit" data-testid="tab-audit">{L("سلسلة التدقيق", "Audit Chain")}</TabsTrigger>
          <TabsTrigger value="memory" data-testid="tab-memory">{L("مخزن الذاكرة", "Memory Store")}</TabsTrigger>
          <TabsTrigger value="jobs" data-testid="tab-jobs">{L("المهام", "Jobs")}</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {status && Object.entries(status.engineStats).map(([engine, count]) => {
              const Icon = ENGINE_ICONS[engine] || Cpu;
              const color = ENGINE_COLORS[engine] || "text-muted-foreground";
              return (
                <Card key={engine}>
                  <CardContent className="p-3">
                    <div className="flex items-center gap-2 mb-1">
                      <Icon className={`w-4 h-4 ${color}`} />
                      <span className="text-xs font-medium">{engineName(engine)}</span>
                    </div>
                    <div className="text-2xl font-bold" data-testid={`stat-engine-${engine.toLowerCase()}`}>{count}</div>
                    <div className="text-xs text-muted-foreground">{L("استدعاء", "calls")}</div>
                  </CardContent>
                </Card>
              );
            })}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <Card>
              <CardContent className="p-3">
                <div className="flex items-center gap-2 mb-2">
                  <Eye className="w-4 h-4 text-slate-400" />
                  <span className="font-medium text-sm">{L("سلسلة التدقيق", "Audit Chain")}</span>
                </div>
                <div className="text-2xl font-bold" data-testid="stat-audit-entries">{status?.auditChain.totalEntries || 0}</div>
                <div className="text-xs text-muted-foreground">
                  {status?.auditChain.valid
                    ? L("تشفير SHA-256 سليم", "SHA-256 Verified")
                    : L("مكسورة عند الرقم", "Broken at") + ` #${status?.auditChain.brokenAt}`}
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-3">
                <div className="flex items-center gap-2 mb-2">
                  <Database className="w-4 h-4 text-amber-400" />
                  <span className="font-medium text-sm">{L("مخزن الذاكرة", "Memory Store")}</span>
                </div>
                <div className="text-2xl font-bold" data-testid="stat-memory-count">{status?.memory.total || 0}</div>
                <div className="text-xs text-muted-foreground">
                  {status?.memory.pinned || 0} {L("ذاكرة مثبتة", "pinned")}
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-3">
                <div className="flex items-center gap-2 mb-2">
                  <BarChart3 className="w-4 h-4 text-primary" />
                  <span className="font-medium text-sm">{L("نماذج الذكاء الاصطناعي", "AI Models")}</span>
                </div>
                <div className="text-2xl font-bold" data-testid="stat-models-count">{status?.models || 0}</div>
                <div className="text-xs text-muted-foreground">{L("٤ طبقات توجيه", "4 routing layers")}</div>
              </CardContent>
            </Card>
          </div>

          {status?.auditChain.lastEntry && (
            <Card>
              <CardHeader className="p-3 pb-1">
                <CardTitle className="text-sm">{L("آخر سجل تدقيق", "Last Audit Entry")}</CardTitle>
              </CardHeader>
              <CardContent className="p-3 pt-1">
                <div className="text-xs font-mono space-y-1 break-all">
                  <div><span className="text-muted-foreground">{L("الإجراء:", "Action:")}</span> {status.auditChain.lastEntry.action}</div>
                  <div><span className="text-muted-foreground">{L("المحرك:", "Engine:")}</span> {engineName(status.auditChain.lastEntry.engine)}</div>
                  <div><span className="text-muted-foreground">{L("بصمة التشفير:", "Checksum:")}</span> {status.auditChain.lastEntry.checksum.substring(0, 32)}...</div>
                  <div><span className="text-muted-foreground">{L("الوقت:", "Time:")}</span> {new Date(status.auditChain.lastEntry.timestamp).toLocaleString(isArabic ? "ar-SA" : "en-US")}</div>
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="engines" className="space-y-3">
          {Object.entries(ENGINE_ICONS).map(([engine, Icon]) => {
            const color = ENGINE_COLORS[engine];
            return (
              <Card key={engine}>
                <CardContent className="p-3">
                  <div className="flex items-center gap-2 mb-1">
                    <Icon className={`w-5 h-5 ${color}`} />
                    <span className="font-bold text-sm">{engineName(engine)}</span>
                    <Badge variant="outline" className="text-xs">
                      {status?.engineStats[engine as keyof EngineStats] || 0} {L("استدعاء", "calls")}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground">{isArabic ? ENGINE_DESCRIPTIONS[engine]?.ar : ENGINE_DESCRIPTIONS[engine]?.en}</p>
                </CardContent>
              </Card>
            );
          })}
        </TabsContent>

        <TabsContent value="test" className="space-y-3">
          <Card>
            <CardHeader className="p-3 pb-1">
              <CardTitle className="text-sm">{L("وحدة اختبار المحركات", "Engine Test Console")}</CardTitle>
            </CardHeader>
            <CardContent className="p-3 pt-2 space-y-3">
              <Textarea
                value={testInput}
                onChange={(e) => setTestInput(e.target.value)}
                placeholder={L("أدخل أمراً أو نصاً للاختبار...", "Enter a command or text to test...")}
                className="text-sm"
                data-testid="input-test-command"
              />
              <div className="flex flex-wrap gap-2">
                <Button size="sm" onClick={() => handleTest("route")} disabled={routeMutation.isPending} data-testid="button-test-route">
                  <Network className="w-3 h-3" /> {L("توجيه", "Route")}
                </Button>
                <Button size="sm" onClick={() => handleTest("safety")} disabled={safetyMutation.isPending} data-testid="button-test-safety">
                  <Shield className="w-3 h-3" /> {L("فحص الأمان", "Safety")}
                </Button>
                <Button size="sm" onClick={() => handleTest("reason")} disabled={reasonMutation.isPending} data-testid="button-test-reason">
                  <Brain className="w-3 h-3" /> {L("استدلال", "Reason")}
                </Button>
                <Button size="sm" onClick={() => handleTest("plan")} disabled={planMutation.isPending} data-testid="button-test-plan">
                  <GitBranch className="w-3 h-3" /> {L("تخطيط", "Plan")}
                </Button>
                <Button size="sm" onClick={() => handleTest("verify")} disabled={verifyMutation.isPending} data-testid="button-test-verify">
                  <CheckCircle className="w-3 h-3" /> {L("تحقق", "Verify")}
                </Button>
                <Button size="sm" onClick={() => handleTest("simulate")} disabled={simulateMutation.isPending} data-testid="button-test-simulate">
                  <Activity className="w-3 h-3" /> {L("محاكاة", "Simulate")}
                </Button>
                <Button size="sm" variant="default" onClick={() => handleTest("job")} disabled={submitJobMutation.isPending} data-testid="button-submit-job">
                  <Play className="w-3 h-3" /> {L("إرسال مهمة", "Submit Job")}
                </Button>
              </div>

              {routeMutation.data && (
                <Card><CardContent className="p-3 text-xs font-mono">
                  <div className="font-bold mb-1 text-primary">{L("نتيجة التوجيه", "Routing Result")}</div>
                  <div>{L("المحرك:", "Engine:")} <span className="text-emerald-400">{engineName(routeMutation.data.engine)}</span></div>
                  <div>{L("نسبة الثقة:", "Confidence:")} {routeMutation.data.confidence}%</div>
                  <div>{L("النموذج:", "Model:")} {routeMutation.data.model}</div>
                  <div>{L("الطبقة:", "Layer:")} {routeMutation.data.layer}</div>
                </CardContent></Card>
              )}

              {safetyMutation.data && (
                <Card><CardContent className="p-3 text-xs font-mono">
                  <div className="font-bold mb-1 text-primary">{L("نتيجة فحص الأمان", "Safety Check Result")}</div>
                  <div className="flex items-center gap-1">
                    {safetyMutation.data.safe ? <CheckCircle className="w-4 h-4 text-emerald-400" /> : <AlertTriangle className="w-4 h-4 text-red-400" />}
                    <span className={safetyMutation.data.safe ? "text-emerald-400" : "text-red-400"}>
                      {safetyMutation.data.safe ? L("آمن", "SAFE") : L("محظور", "BLOCKED")}
                    </span>
                  </div>
                  {safetyMutation.data.violations?.length > 0 && (
                    <div className="mt-1">{safetyMutation.data.violations.map((v: any, i: number) => (
                      <div key={i} className="text-red-400">- {v.name} ({L(RISK_AR[v.severity] || v.severity, v.severity)})</div>
                    ))}</div>
                  )}
                </CardContent></Card>
              )}

              {reasonMutation.data && (
                <Card><CardContent className="p-3 text-xs font-mono">
                  <div className="font-bold mb-1 text-primary">{L("نتيجة الاستدلال", "Reasoning Result")}</div>
                  <div>{L("نسبة الثقة:", "Confidence:")} {reasonMutation.data.confidence}%</div>
                  <div className="mt-1">{reasonMutation.data.analysis}</div>
                  {reasonMutation.data.reasoning?.map((r: string, i: number) => (
                    <div key={i} className="text-muted-foreground">{r}</div>
                  ))}
                </CardContent></Card>
              )}

              {planMutation.data && (
                <Card><CardContent className="p-3 text-xs font-mono">
                  <div className="font-bold mb-1 text-primary">{L("مخطط المهام", "DAG Plan")}</div>
                  <div>{L("عدد الخطوات:", "Steps:")} {planMutation.data.steps?.length}</div>
                  <div>{L("المسار الحرج:", "Critical Path:")} {planMutation.data.criticalPathMinutes} {L("دقيقة", "min")}</div>
                  <div>{L("الوقت الإجمالي:", "Total Time:")} {planMutation.data.totalMinutes} {L("دقيقة", "min")}</div>
                  <div className="mt-2 space-y-1">
                    {planMutation.data.steps?.map((step: any) => (
                      <div key={step.id} className="flex items-center gap-2 flex-wrap">
                        <Badge variant="outline" className="text-[10px]">{engineName(step.engine)}</Badge>
                        <span>{step.name}</span>
                        <span className="text-muted-foreground">({step.estimatedMinutes} {L("د", "m")})</span>
                        <Badge variant={step.risk === "HIGH" ? "destructive" : step.risk === "MEDIUM" ? "default" : "outline"} className="text-[10px]">{riskLabel(step.risk)}</Badge>
                      </div>
                    ))}
                  </div>
                </CardContent></Card>
              )}

              {verifyMutation.data && (
                <Card><CardContent className="p-3 text-xs font-mono">
                  <div className="font-bold mb-1 text-primary">{L("نتيجة التحقق", "Verification Result")}</div>
                  <div className={verifyMutation.data.result === "PASS" ? "text-emerald-400" : verifyMutation.data.result === "FAIL" ? "text-red-400" : "text-amber-400"}>
                    {verifyMutation.data.result === "PASS" ? L("ناجح", "PASS") : verifyMutation.data.result === "FAIL" ? L("فاشل", "FAIL") : L("تحذير", "WARNING")}
                  </div>
                  {verifyMutation.data.proof?.map((p: string, i: number) => (
                    <div key={i} className="text-muted-foreground">{p}</div>
                  ))}
                  <div className="mt-1">{L("بصمة التشفير:", "Checksum:")} {verifyMutation.data.integrity?.checksum?.substring(0, 32)}...</div>
                </CardContent></Card>
              )}

              {simulateMutation.data && (
                <Card><CardContent className="p-3 text-xs font-mono">
                  <div className="font-bold mb-1 text-primary">{L("نتيجة المحاكاة", "Simulation Result")}</div>
                  <div>{L("المخاطر الإجمالية:", "Overall Risk:")} <Badge variant={simulateMutation.data.simulation?.overallRisk === "HIGH" ? "destructive" : "default"}>{riskLabel(simulateMutation.data.simulation?.overallRisk)}</Badge></div>
                  {simulateMutation.data.simulation?.predictions?.map((p: any, i: number) => (
                    <div key={i} className="flex items-center gap-2 mt-1 flex-wrap">
                      <span>{p.stepId}</span>
                      <span className={p.failureProbability > 50 ? "text-red-400" : "text-emerald-400"}>{p.failureProbability}%</span>
                      <span className="text-muted-foreground text-[10px]">{p.mitigation}</span>
                    </div>
                  ))}
                </CardContent></Card>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="audit" className="space-y-3">
          <Card>
            <CardHeader className="p-3 pb-1 flex flex-row items-center justify-between gap-2">
              <CardTitle className="text-sm">{L("سلسلة التدقيق المشفرة", "SHA-256 Audit Chain")}</CardTitle>
              <Badge variant={auditData?.integrity?.valid ? "default" : "destructive"}>
                {auditData?.integrity?.valid ? L("سليمة", "VALID") : L("مكسورة", "BROKEN")}
              </Badge>
            </CardHeader>
            <CardContent className="p-3 pt-1">
              <div className="text-xs text-muted-foreground mb-2">
                {auditData?.integrity?.totalEntries || 0} {L("مدخل في السلسلة", "entries in chain")}
              </div>
              <div className="space-y-2 max-h-[400px] overflow-y-auto">
                {auditData?.entries?.slice().reverse().map((entry: AuditEntry) => (
                  <div key={entry.id} className="border rounded-md p-2 text-xs font-mono">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <Badge variant="outline" className="text-[10px]">{engineName(entry.engine)}</Badge>
                      <span className="text-muted-foreground">{new Date(entry.timestamp).toLocaleString(isArabic ? "ar-SA" : "en-US")}</span>
                    </div>
                    <div className="font-bold mt-1">{entry.action}</div>
                    {entry.output && <div className="text-muted-foreground mt-1 truncate">{entry.output.substring(0, 200)}</div>}
                    <div className="text-[10px] mt-1 text-muted-foreground break-all">
                      {L("بصمة التشفير:", "Hash:")} {entry.checksum.substring(0, 24)}...
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="memory" className="space-y-3">
          <Card>
            <CardHeader className="p-3 pb-1 flex flex-row items-center justify-between gap-2">
              <CardTitle className="text-sm">{L("مخزن الذاكرة", "Memory Store")}</CardTitle>
              <Badge variant="outline">{memoryData?.total || 0} {L("مدخل", "entries")}</Badge>
            </CardHeader>
            <CardContent className="p-3 pt-1">
              <div className="space-y-2 max-h-[400px] overflow-y-auto">
                {memoryData?.entries?.map((entry: any) => (
                  <div key={entry.id} className="border rounded-md p-2 text-xs">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Badge variant="outline" className="text-[10px]">{memTypeLabel(entry.type)}</Badge>
                      <Badge variant={entry.importance === "CRITICAL" ? "destructive" : entry.importance === "HIGH" ? "default" : "outline"} className="text-[10px]">
                        {importanceLabel(entry.importance)}
                      </Badge>
                      {entry.pinned && <Badge variant="default" className="text-[10px]">{L("مثبت", "PINNED")}</Badge>}
                    </div>
                    <div className="mt-1">{entry.content?.substring(0, 200)}</div>
                    {entry.tags?.length > 0 && (
                      <div className="flex flex-wrap gap-1 mt-1">
                        {entry.tags.map((tag: string, i: number) => (
                          <span key={i} className="text-[10px] text-muted-foreground">#{tag}</span>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="jobs" className="space-y-3">
          <Card>
            <CardHeader className="p-3 pb-1 flex flex-row items-center justify-between gap-2">
              <CardTitle className="text-sm">{L("مهام المحرك", "Engine Jobs")}</CardTitle>
              <Badge variant="outline">{jobsData?.length || 0} {L("مهمة", "jobs")}</Badge>
            </CardHeader>
            <CardContent className="p-3 pt-1">
              {!jobsData || jobsData.length === 0 ? (
                <div className="text-xs text-muted-foreground text-center py-4">
                  {L("لا توجد مهام بعد. استخدم تبويب الاختبار لإرسال مهمة.", "No jobs yet. Use the Test tab to submit a job.")}
                </div>
              ) : (
                <div className="space-y-2 max-h-[400px] overflow-y-auto">
                  {jobsData?.map((job: any) => (
                    <div key={job.id} className="border rounded-md p-2 text-xs font-mono">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <Badge variant={job.status === "COMPLETED" ? "default" : job.status === "FAILED" ? "destructive" : "outline"}>
                          {jobStatusLabel(job.status)}
                        </Badge>
                        <span className="text-muted-foreground">{new Date(job.createdAt).toLocaleString(isArabic ? "ar-SA" : "en-US")}</span>
                      </div>
                      <div className="mt-1 font-bold">{job.instruction?.substring(0, 100)}</div>
                      <div className="text-muted-foreground mt-1">
                        {L("المحاولات:", "Attempts:")} {job.attempts}/{job.maxAttempts}
                        {job.duration && ` | ${(job.duration / 1000).toFixed(1)} ${L("ثانية", "s")}`}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

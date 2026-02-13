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
  Zap, Timer, GitBranch,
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

interface IceStatus {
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

export default function IceEnginePage() {
  const { t, i18n } = useTranslation();
  const isArabic = i18n.language === "ar-SA";
  const { toast } = useToast();
  const [testInput, setTestInput] = useState("");
  const [activeTab, setActiveTab] = useState("overview");

  const { data: status, isLoading } = useQuery<IceStatus>({
    queryKey: ["/api/ice/status"],
    refetchInterval: 5000,
  });

  const { data: auditData } = useQuery<{ entries: AuditEntry[]; integrity: { valid: boolean; totalEntries: number } }>({
    queryKey: ["/api/ice/audit"],
  });

  const { data: memoryData } = useQuery<{ entries: any[]; total: number }>({
    queryKey: ["/api/ice/memory"],
  });

  const { data: jobsData } = useQuery<any[]>({
    queryKey: ["/api/ice/jobs"],
  });

  const routeMutation = useMutation({
    mutationFn: async (input: string) => {
      const res = await apiRequest("POST", "/api/ice/route", { input });
      return res.json();
    },
  });

  const safetyMutation = useMutation({
    mutationFn: async (input: string) => {
      const res = await apiRequest("POST", "/api/ice/safety-check", { input });
      return res.json();
    },
  });

  const reasonMutation = useMutation({
    mutationFn: async (input: string) => {
      const res = await apiRequest("POST", "/api/ice/reason", { input });
      return res.json();
    },
  });

  const planMutation = useMutation({
    mutationFn: async (goal: string) => {
      const res = await apiRequest("POST", "/api/ice/plan", { goal });
      return res.json();
    },
  });

  const verifyMutation = useMutation({
    mutationFn: async (output: string) => {
      const res = await apiRequest("POST", "/api/ice/verify", { output });
      return res.json();
    },
  });

  const simulateMutation = useMutation({
    mutationFn: async (goal: string) => {
      const res = await apiRequest("POST", "/api/ice/simulate", { goal });
      return res.json();
    },
  });

  const submitJobMutation = useMutation({
    mutationFn: async (instruction: string) => {
      const res = await apiRequest("POST", "/api/ice/jobs", { instruction });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/ice/jobs"] });
      toast({ title: isArabic ? "تم إرسال المهمة" : "Job submitted", description: isArabic ? "المهمة في قائمة الانتظار" : "Job is queued for execution" });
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

  if (isLoading) {
    return <div className="flex items-center justify-center h-full"><Zap className="w-8 h-8 animate-pulse text-primary" /></div>;
  }

  return (
    <div className="p-4 space-y-4 overflow-y-auto h-full" dir={isArabic ? "rtl" : "ltr"}>
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <Brain className="w-6 h-6 text-primary" />
          <h1 className="text-xl font-bold" data-testid="text-ice-engine-title">
            {isArabic ? "محرك ICE الأعلى" : "ICE Supreme Engine"}
          </h1>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Badge variant={status?.initialized ? "default" : "destructive"} data-testid="badge-engine-status">
            {status?.initialized ? (isArabic ? "مُهيأ" : "Initialized") : (isArabic ? "غير مُهيأ" : "Not Init")}
          </Badge>
          <Badge variant={status?.workerRunning ? "default" : "outline"} data-testid="badge-worker-status">
            <Activity className="w-3 h-3 mr-1" />
            {status?.workerRunning ? "Worker ON" : "Worker OFF"}
          </Badge>
          <Badge variant={status?.auditChain.valid ? "default" : "destructive"} data-testid="badge-audit-status">
            {status?.auditChain.valid ? (
              <><CheckCircle className="w-3 h-3 mr-1" /> {isArabic ? "سلسلة سليمة" : "Chain Valid"}</>
            ) : (
              <><XCircle className="w-3 h-3 mr-1" /> {isArabic ? "سلسلة مكسورة" : "Chain Broken"}</>
            )}
          </Badge>
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="flex-wrap" data-testid="tabs-ice-engine">
          <TabsTrigger value="overview" data-testid="tab-overview">{isArabic ? "نظرة عامة" : "Overview"}</TabsTrigger>
          <TabsTrigger value="engines" data-testid="tab-engines">{isArabic ? "المحركات" : "Engines"}</TabsTrigger>
          <TabsTrigger value="test" data-testid="tab-test">{isArabic ? "اختبار" : "Test"}</TabsTrigger>
          <TabsTrigger value="audit" data-testid="tab-audit">{isArabic ? "سلسلة التدقيق" : "Audit Chain"}</TabsTrigger>
          <TabsTrigger value="memory" data-testid="tab-memory">{isArabic ? "الذاكرة" : "Memory"}</TabsTrigger>
          <TabsTrigger value="jobs" data-testid="tab-jobs">{isArabic ? "المهام" : "Jobs"}</TabsTrigger>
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
                      <span className="text-xs font-medium">{engine}</span>
                    </div>
                    <div className="text-2xl font-bold" data-testid={`stat-engine-${engine.toLowerCase()}`}>{count}</div>
                    <div className="text-xs text-muted-foreground">{isArabic ? "استدعاء" : "calls"}</div>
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
                  <span className="font-medium text-sm">{isArabic ? "سلسلة التدقيق" : "Audit Chain"}</span>
                </div>
                <div className="text-2xl font-bold" data-testid="stat-audit-entries">{status?.auditChain.totalEntries || 0}</div>
                <div className="text-xs text-muted-foreground">
                  {status?.auditChain.valid ? (isArabic ? "SHA-256 سليمة" : "SHA-256 Verified") : (isArabic ? "مكسورة عند" : "Broken at") + ` #${status?.auditChain.brokenAt}`}
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-3">
                <div className="flex items-center gap-2 mb-2">
                  <Database className="w-4 h-4 text-amber-400" />
                  <span className="font-medium text-sm">{isArabic ? "الذاكرة" : "Memory Store"}</span>
                </div>
                <div className="text-2xl font-bold" data-testid="stat-memory-count">{status?.memory.total || 0}</div>
                <div className="text-xs text-muted-foreground">
                  {status?.memory.pinned || 0} {isArabic ? "مثبتة" : "pinned"}
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-3">
                <div className="flex items-center gap-2 mb-2">
                  <BarChart3 className="w-4 h-4 text-primary" />
                  <span className="font-medium text-sm">{isArabic ? "النماذج" : "Models"}</span>
                </div>
                <div className="text-2xl font-bold" data-testid="stat-models-count">{status?.models || 0}</div>
                <div className="text-xs text-muted-foreground">{isArabic ? "4 طبقات توجيه" : "4 routing layers"}</div>
              </CardContent>
            </Card>
          </div>

          {status?.auditChain.lastEntry && (
            <Card>
              <CardHeader className="p-3 pb-1">
                <CardTitle className="text-sm">{isArabic ? "آخر سجل تدقيق" : "Last Audit Entry"}</CardTitle>
              </CardHeader>
              <CardContent className="p-3 pt-1">
                <div className="text-xs font-mono space-y-1 break-all">
                  <div><span className="text-muted-foreground">{isArabic ? "الإجراء:" : "Action:"}</span> {status.auditChain.lastEntry.action}</div>
                  <div><span className="text-muted-foreground">{isArabic ? "المحرك:" : "Engine:"}</span> {status.auditChain.lastEntry.engine}</div>
                  <div><span className="text-muted-foreground">{isArabic ? "التوقيع:" : "Checksum:"}</span> {status.auditChain.lastEntry.checksum.substring(0, 32)}...</div>
                  <div><span className="text-muted-foreground">{isArabic ? "الوقت:" : "Time:"}</span> {new Date(status.auditChain.lastEntry.timestamp).toLocaleString()}</div>
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="engines" className="space-y-3">
          {Object.entries(ENGINE_ICONS).map(([engine, Icon]) => {
            const color = ENGINE_COLORS[engine];
            const descriptions: Record<string, { en: string; ar: string }> = {
              REASONING: { en: "Causal analysis, root-cause identification, multi-step logical reasoning", ar: "تحليل سببي، تحديد السبب الجذري، استدلال منطقي متعدد الخطوات" },
              PLANNING: { en: "DAG construction, critical path analysis, dependency ordering", ar: "بناء DAG، تحليل المسار الحرج، ترتيب التبعيات" },
              CODING: { en: "Code generation, debugging, refactoring, architecture design", ar: "توليد الكود، تصحيح الأخطاء، إعادة الهيكلة، التصميم المعماري" },
              VERIFICATION: { en: "Proof-driven validation, SHA-256 integrity, criteria matching", ar: "التحقق المبني على البراهين، سلامة SHA-256، مطابقة المعايير" },
              KNOWLEDGE: { en: "Memory recall, keyword search, importance-weighted ranking", ar: "استرجاع الذاكرة، بحث بالكلمات المفتاحية، ترتيب بالأهمية" },
              SIMULATION: { en: "Predictive failure analysis, risk assessment, mitigation planning", ar: "تحليل تنبؤي للفشل، تقييم المخاطر، تخطيط التخفيف" },
              SUPERVISOR: { en: "Safety gates, deny/allow policies, ethical boundary enforcement", ar: "بوابات الأمان، سياسات الحظر/السماح، إنفاذ الحدود الأخلاقية" },
              AUDIT: { en: "SHA-256 hash-chain, tamper-evident logging, integrity verification", ar: "سلسلة تجزئة SHA-256، تسجيل مقاوم للتلاعب، التحقق من السلامة" },
            };
            return (
              <Card key={engine}>
                <CardContent className="p-3">
                  <div className="flex items-center gap-2 mb-1">
                    <Icon className={`w-5 h-5 ${color}`} />
                    <span className="font-bold text-sm">{engine}</span>
                    <Badge variant="outline" className="text-xs">
                      {status?.engineStats[engine as keyof EngineStats] || 0} {isArabic ? "استدعاء" : "calls"}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground">{isArabic ? descriptions[engine]?.ar : descriptions[engine]?.en}</p>
                </CardContent>
              </Card>
            );
          })}
        </TabsContent>

        <TabsContent value="test" className="space-y-3">
          <Card>
            <CardHeader className="p-3 pb-1">
              <CardTitle className="text-sm">{isArabic ? "اختبار المحركات" : "Engine Test Console"}</CardTitle>
            </CardHeader>
            <CardContent className="p-3 pt-2 space-y-3">
              <Textarea
                value={testInput}
                onChange={(e) => setTestInput(e.target.value)}
                placeholder={isArabic ? "أدخل أمراً أو نصاً للاختبار..." : "Enter a command or text to test..."}
                className="text-sm"
                data-testid="input-test-command"
              />
              <div className="flex flex-wrap gap-2">
                <Button size="sm" onClick={() => handleTest("route")} disabled={routeMutation.isPending} data-testid="button-test-route">
                  <Network className="w-3 h-3 mr-1" /> {isArabic ? "توجيه" : "Route"}
                </Button>
                <Button size="sm" onClick={() => handleTest("safety")} disabled={safetyMutation.isPending} data-testid="button-test-safety">
                  <Shield className="w-3 h-3 mr-1" /> {isArabic ? "أمان" : "Safety"}
                </Button>
                <Button size="sm" onClick={() => handleTest("reason")} disabled={reasonMutation.isPending} data-testid="button-test-reason">
                  <Brain className="w-3 h-3 mr-1" /> {isArabic ? "استدلال" : "Reason"}
                </Button>
                <Button size="sm" onClick={() => handleTest("plan")} disabled={planMutation.isPending} data-testid="button-test-plan">
                  <GitBranch className="w-3 h-3 mr-1" /> {isArabic ? "تخطيط" : "Plan"}
                </Button>
                <Button size="sm" onClick={() => handleTest("verify")} disabled={verifyMutation.isPending} data-testid="button-test-verify">
                  <CheckCircle className="w-3 h-3 mr-1" /> {isArabic ? "تحقق" : "Verify"}
                </Button>
                <Button size="sm" onClick={() => handleTest("simulate")} disabled={simulateMutation.isPending} data-testid="button-test-simulate">
                  <Activity className="w-3 h-3 mr-1" /> {isArabic ? "محاكاة" : "Simulate"}
                </Button>
                <Button size="sm" variant="default" onClick={() => handleTest("job")} disabled={submitJobMutation.isPending} data-testid="button-submit-job">
                  <Play className="w-3 h-3 mr-1" /> {isArabic ? "تنفيذ مهمة" : "Submit Job"}
                </Button>
              </div>

              {routeMutation.data && (
                <Card><CardContent className="p-3 text-xs font-mono">
                  <div className="font-bold mb-1 text-primary">{isArabic ? "نتيجة التوجيه" : "Routing Result"}</div>
                  <div>{isArabic ? "المحرك:" : "Engine:"} <span className="text-emerald-400">{routeMutation.data.engine}</span></div>
                  <div>{isArabic ? "الثقة:" : "Confidence:"} {routeMutation.data.confidence}%</div>
                  <div>{isArabic ? "النموذج:" : "Model:"} {routeMutation.data.model}</div>
                  <div>{isArabic ? "الطبقة:" : "Layer:"} {routeMutation.data.layer}</div>
                </CardContent></Card>
              )}

              {safetyMutation.data && (
                <Card><CardContent className="p-3 text-xs font-mono">
                  <div className="font-bold mb-1 text-primary">{isArabic ? "نتيجة فحص الأمان" : "Safety Check Result"}</div>
                  <div className="flex items-center gap-1">
                    {safetyMutation.data.safe ? <CheckCircle className="w-4 h-4 text-emerald-400" /> : <AlertTriangle className="w-4 h-4 text-red-400" />}
                    <span className={safetyMutation.data.safe ? "text-emerald-400" : "text-red-400"}>
                      {safetyMutation.data.safe ? (isArabic ? "آمن" : "SAFE") : (isArabic ? "محظور" : "BLOCKED")}
                    </span>
                  </div>
                  {safetyMutation.data.violations?.length > 0 && (
                    <div className="mt-1">{safetyMutation.data.violations.map((v: any, i: number) => (
                      <div key={i} className="text-red-400">- {v.name} ({v.severity})</div>
                    ))}</div>
                  )}
                </CardContent></Card>
              )}

              {reasonMutation.data && (
                <Card><CardContent className="p-3 text-xs font-mono">
                  <div className="font-bold mb-1 text-primary">{isArabic ? "نتيجة الاستدلال" : "Reasoning Result"}</div>
                  <div>{isArabic ? "الثقة:" : "Confidence:"} {reasonMutation.data.confidence}%</div>
                  <div className="mt-1">{reasonMutation.data.analysis}</div>
                  {reasonMutation.data.reasoning?.map((r: string, i: number) => (
                    <div key={i} className="text-muted-foreground">• {r}</div>
                  ))}
                </CardContent></Card>
              )}

              {planMutation.data && (
                <Card><CardContent className="p-3 text-xs font-mono">
                  <div className="font-bold mb-1 text-primary">{isArabic ? "مخطط DAG" : "DAG Plan"}</div>
                  <div>{isArabic ? "الخطوات:" : "Steps:"} {planMutation.data.steps?.length}</div>
                  <div>{isArabic ? "المسار الحرج:" : "Critical Path:"} {planMutation.data.criticalPathMinutes} min</div>
                  <div>{isArabic ? "الوقت الإجمالي:" : "Total Time:"} {planMutation.data.totalMinutes} min</div>
                  <div className="mt-2 space-y-1">
                    {planMutation.data.steps?.map((step: any) => (
                      <div key={step.id} className="flex items-center gap-2">
                        <Badge variant="outline" className="text-[10px]">{step.engine}</Badge>
                        <span>{step.name}</span>
                        <span className="text-muted-foreground">({step.estimatedMinutes}m)</span>
                        <Badge variant={step.risk === "HIGH" ? "destructive" : step.risk === "MEDIUM" ? "default" : "outline"} className="text-[10px]">{step.risk}</Badge>
                      </div>
                    ))}
                  </div>
                </CardContent></Card>
              )}

              {verifyMutation.data && (
                <Card><CardContent className="p-3 text-xs font-mono">
                  <div className="font-bold mb-1 text-primary">{isArabic ? "نتيجة التحقق" : "Verification Result"}</div>
                  <div className={verifyMutation.data.result === "PASS" ? "text-emerald-400" : verifyMutation.data.result === "FAIL" ? "text-red-400" : "text-amber-400"}>
                    {verifyMutation.data.result}
                  </div>
                  {verifyMutation.data.proof?.map((p: string, i: number) => (
                    <div key={i} className="text-muted-foreground">• {p}</div>
                  ))}
                  <div className="mt-1">Checksum: {verifyMutation.data.integrity?.checksum?.substring(0, 32)}...</div>
                </CardContent></Card>
              )}

              {simulateMutation.data && (
                <Card><CardContent className="p-3 text-xs font-mono">
                  <div className="font-bold mb-1 text-primary">{isArabic ? "نتيجة المحاكاة" : "Simulation Result"}</div>
                  <div>{isArabic ? "المخاطر العامة:" : "Overall Risk:"} <Badge variant={simulateMutation.data.simulation?.overallRisk === "HIGH" ? "destructive" : "default"}>{simulateMutation.data.simulation?.overallRisk}</Badge></div>
                  {simulateMutation.data.simulation?.predictions?.map((p: any, i: number) => (
                    <div key={i} className="flex items-center gap-2 mt-1">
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
              <CardTitle className="text-sm">{isArabic ? "سلسلة التدقيق SHA-256" : "SHA-256 Audit Chain"}</CardTitle>
              <Badge variant={auditData?.integrity?.valid ? "default" : "destructive"}>
                {auditData?.integrity?.valid ? (isArabic ? "سليمة" : "VALID") : (isArabic ? "مكسورة" : "BROKEN")}
              </Badge>
            </CardHeader>
            <CardContent className="p-3 pt-1">
              <div className="text-xs text-muted-foreground mb-2">
                {auditData?.integrity?.totalEntries || 0} {isArabic ? "مدخل في السلسلة" : "entries in chain"}
              </div>
              <div className="space-y-2 max-h-[400px] overflow-y-auto">
                {auditData?.entries?.slice().reverse().map((entry: AuditEntry) => (
                  <div key={entry.id} className="border rounded-md p-2 text-xs font-mono">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <Badge variant="outline" className="text-[10px]">{entry.engine}</Badge>
                      <span className="text-muted-foreground">{new Date(entry.timestamp).toLocaleString()}</span>
                    </div>
                    <div className="font-bold mt-1">{entry.action}</div>
                    {entry.output && <div className="text-muted-foreground mt-1 truncate">{entry.output.substring(0, 200)}</div>}
                    <div className="text-[10px] mt-1 text-muted-foreground break-all">
                      {isArabic ? "التوقيع:" : "Hash:"} {entry.checksum.substring(0, 24)}...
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
              <CardTitle className="text-sm">{isArabic ? "مخزن الذاكرة" : "Memory Store"}</CardTitle>
              <Badge variant="outline">{memoryData?.total || 0} {isArabic ? "مدخل" : "entries"}</Badge>
            </CardHeader>
            <CardContent className="p-3 pt-1">
              <div className="space-y-2 max-h-[400px] overflow-y-auto">
                {memoryData?.entries?.map((entry: any) => (
                  <div key={entry.id} className="border rounded-md p-2 text-xs">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Badge variant="outline" className="text-[10px]">{entry.type}</Badge>
                      <Badge variant={entry.importance === "CRITICAL" ? "destructive" : entry.importance === "HIGH" ? "default" : "outline"} className="text-[10px]">
                        {entry.importance}
                      </Badge>
                      {entry.pinned && <Badge variant="default" className="text-[10px]">{isArabic ? "مثبت" : "PINNED"}</Badge>}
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
              <CardTitle className="text-sm">{isArabic ? "مهام المحرك" : "Engine Jobs"}</CardTitle>
              <Badge variant="outline">{jobsData?.length || 0} {isArabic ? "مهمة" : "jobs"}</Badge>
            </CardHeader>
            <CardContent className="p-3 pt-1">
              {!jobsData || jobsData.length === 0 ? (
                <div className="text-xs text-muted-foreground text-center py-4">
                  {isArabic ? "لا توجد مهام بعد. استخدم تبويب الاختبار لإرسال مهمة." : "No jobs yet. Use the Test tab to submit a job."}
                </div>
              ) : (
                <div className="space-y-2 max-h-[400px] overflow-y-auto">
                  {jobsData?.map((job: any) => (
                    <div key={job.id} className="border rounded-md p-2 text-xs font-mono">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <Badge variant={job.status === "COMPLETED" ? "default" : job.status === "FAILED" ? "destructive" : "outline"}>
                          {job.status}
                        </Badge>
                        <span className="text-muted-foreground">{new Date(job.createdAt).toLocaleString()}</span>
                      </div>
                      <div className="mt-1 font-bold">{job.instruction?.substring(0, 100)}</div>
                      <div className="text-muted-foreground mt-1">
                        {isArabic ? "المحاولات:" : "Attempts:"} {job.attempts}/{job.maxAttempts}
                        {job.duration && ` | ${(job.duration / 1000).toFixed(1)}s`}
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

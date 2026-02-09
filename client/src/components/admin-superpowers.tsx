import { useTranslation } from "react-i18next";
import { useQuery } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dna,
  BrainCircuit,
  ShieldAlert,
  Activity,
  Timer,
  ArrowUp,
  ArrowDown,
  Minus,
  Loader2,
  Wrench,
  TrendingUp,
  AlertTriangle,
  Sparkles,
  Eye,
  Fingerprint,
  Radar,
  Waves,
  Clock,
} from "lucide-react";
import { useState } from "react";

interface DnaProfile {
  userId: string;
  dnaHash: string;
  dnaColors: string[];
  vector: number[];
  totalActions: number;
  topTools: { name: string; count: number }[];
  avgRisk: number;
  peakHour: number;
  actionDiversity: number;
  anomalyScore: number;
  anomalyLevel: string;
}

interface PciPrediction {
  action: string;
  confidence: number;
  reason: string;
  source: string;
}

interface ThreatSignal {
  name: string;
  value: number;
  zScore: number;
  level: string;
}

interface PulsePoint {
  hour: string;
  actions: number;
  tasks: number;
  runs: number;
  errors: number;
  total: number;
}

interface DriftMetric {
  name: string;
  baseline: number;
  current: number;
  unit: string;
  delta: number;
  driftSeverity: string;
}

function SectionLoader() {
  return (
    <div className="flex items-center justify-center py-12">
      <Loader2 className="w-5 h-5 animate-spin text-primary" />
    </div>
  );
}

function DnaStrand({ colors, size = "md" }: { colors: string[]; size?: "sm" | "md" }) {
  const h = size === "sm" ? "h-3" : "h-5";
  return (
    <div className="flex gap-0.5 rounded-md overflow-hidden" data-testid="dna-strand">
      {colors.map((color, i) => (
        <div key={i} className={`${h} flex-1 min-w-4`} style={{ backgroundColor: color }} />
      ))}
    </div>
  );
}

function ThreatRing({ value, level }: { value: number; level: string }) {
  const radius = 40;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (value / 100) * circumference;
  const color = level === "CRITICAL" ? "#ef4444" : level === "HIGH" ? "#f97316" : level === "MEDIUM" ? "#eab308" : "#22c55e";

  return (
    <div className="relative w-24 h-24 flex items-center justify-center" data-testid="threat-ring">
      <svg className="w-24 h-24 -rotate-90" viewBox="0 0 100 100">
        <circle cx="50" cy="50" r={radius} fill="none" stroke="currentColor" className="text-muted" strokeWidth="6" />
        <circle cx="50" cy="50" r={radius} fill="none" stroke={color} strokeWidth="6"
          strokeDasharray={circumference} strokeDashoffset={offset} strokeLinecap="round"
          className="transition-all duration-1000" />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-lg font-bold tabular-nums">{value}</span>
        <span className="text-[9px] text-muted-foreground uppercase tracking-wider">{level}</span>
      </div>
    </div>
  );
}

function PulseWaveform({ data }: { data: PulsePoint[] }) {
  if (data.length === 0) return null;
  const maxTotal = Math.max(...data.map(p => p.total), 1);

  return (
    <div className="flex items-end gap-px h-28 w-full" data-testid="pulse-waveform">
      {data.map((point, i) => {
        const height = (point.total / maxTotal) * 100;
        const hasError = point.errors > 0;
        const time = new Date(point.hour);
        const label = `${time.getHours().toString().padStart(2, "0")}:00`;
        return (
          <div key={i} className="flex-1 flex flex-col items-center gap-0.5 group relative min-w-0">
            <div className="w-full flex flex-col items-stretch gap-px" style={{ height: `${Math.max(height, 2)}%` }}>
              {point.errors > 0 && (
                <div className="bg-destructive rounded-t-sm" style={{ height: `${(point.errors / point.total) * 100}%`, minHeight: "2px" }} />
              )}
              <div className={`flex-1 rounded-t-sm ${hasError ? "bg-yellow-500/70" : "bg-primary/60"}`} />
            </div>
            {i % Math.max(1, Math.floor(data.length / 8)) === 0 && (
              <span className="text-[8px] text-muted-foreground mt-0.5 tabular-nums">{label}</span>
            )}
            <div className="absolute bottom-full mb-1 px-2 py-1 rounded-md bg-popover border text-[10px] invisible group-hover:visible whitespace-nowrap z-10">
              {label} - {point.total} events{point.errors > 0 ? ` (${point.errors} err)` : ""}
            </div>
          </div>
        );
      })}
    </div>
  );
}

export default function AdminSuperpowers() {
  const { t } = useTranslation();
  const [activeFeature, setActiveFeature] = useState("dna");

  const { data: dnaData, isLoading: dnaLoading } = useQuery<{
    profiles: DnaProfile[];
    totalUsersAnalyzed: number;
    generatedAt: string;
  }>({ queryKey: ["/api/admin/superpowers/behavioral-dna"], refetchInterval: 30000 });

  const { data: pciData, isLoading: pciLoading } = useQuery<{
    predictions: PciPrediction[];
    topTools: { name: string; weight: number }[];
    trendingKeywords: { word: string; count: number }[];
    lastAction: string | null;
    currentHour: number;
    totalActionsAnalyzed: number;
  }>({ queryKey: ["/api/admin/superpowers/pci"], refetchInterval: 30000 });

  const { data: threatData, isLoading: threatLoading } = useQuery<{
    overallThreat: number;
    threatLevel: string;
    signals: ThreatSignal[];
    activeThreats: { signal: string; severity: string; value: number; description: string }[];
    stats: { totalActions: number; highRiskTasks: number; totalIncidents: number; failedRuns: number; dailyMean: number; todayActivity: number };
  }>({ queryKey: ["/api/admin/superpowers/threat-matrix"], refetchInterval: 15000 });

  const { data: pulseData, isLoading: pulseLoading } = useQuery<{
    pulse: PulsePoint[];
    anomalies: { hour: string; total: number; zScore: number; type: string }[];
    stats: { mean: number; std: number; peak: { hour: string; total: number }; totalEvents: number };
  }>({ queryKey: ["/api/admin/superpowers/system-pulse"], refetchInterval: 15000 });

  const { data: driftData, isLoading: driftLoading } = useQuery<{
    overallDrift: number;
    driftLevel: string;
    metrics: DriftMetric[];
    driftingMetrics: { name: string; delta: number; direction: string; severity: string }[];
  }>({ queryKey: ["/api/admin/superpowers/temporal-drift"], refetchInterval: 30000 });

  const signalNames: Record<string, string> = {
    activity_spike: t("sp.signalActivity", "Activity Spike"),
    risk_escalation: t("sp.signalRisk", "Risk Escalation"),
    error_frequency: t("sp.signalErrors", "Error Frequency"),
    failure_rate: t("sp.signalFailures", "Failure Rate"),
    rare_tool_usage: t("sp.signalRareTools", "Rare Tool Usage"),
    incident_density: t("sp.signalIncidents", "Incident Density"),
  };

  const metricNames: Record<string, string> = {
    action_rate: t("sp.metricActionRate", "Action Rate"),
    task_rate: t("sp.metricTaskRate", "Task Rate"),
    avg_risk: t("sp.metricAvgRisk", "Average Risk"),
    error_rate: t("sp.metricErrorRate", "Error Rate"),
    run_success: t("sp.metricRunSuccess", "Run Success"),
    tool_diversity: t("sp.metricToolDiv", "Tool Diversity"),
  };

  const vectorLabels = [
    t("sp.vecActivity", "Activity"),
    t("sp.vecToolRange", "Tool Range"),
    t("sp.vecRiskAffinity", "Risk Affinity"),
    t("sp.vecTimePattern", "Time Pattern"),
    t("sp.vecDiversity", "Diversity"),
    t("sp.vecErrorTrend", "Error Trend"),
  ];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-primary" />
          <h2 className="text-lg font-semibold" data-testid="text-superpowers-title">
            {t("sp.title", "Admin Superpowers")}
          </h2>
        </div>
        <Badge variant="outline" className="gap-1.5">
          <Eye className="w-3 h-3 text-primary" />
          {t("sp.realtime", "Real-time Analysis")}
        </Badge>
      </div>

      <Tabs value={activeFeature} onValueChange={setActiveFeature}>
        <TabsList className="flex flex-wrap h-auto gap-1" data-testid="tabs-superpowers">
          <TabsTrigger value="dna" className="gap-1.5" data-testid="tab-dna">
            <Fingerprint className="w-3.5 h-3.5" />{t("sp.tabDna", "DNA")}
          </TabsTrigger>
          <TabsTrigger value="pci" className="gap-1.5" data-testid="tab-pci">
            <BrainCircuit className="w-3.5 h-3.5" />{t("sp.tabPci", "Predict")}
          </TabsTrigger>
          <TabsTrigger value="threat" className="gap-1.5" data-testid="tab-threat">
            <Radar className="w-3.5 h-3.5" />{t("sp.tabThreat", "Threats")}
          </TabsTrigger>
          <TabsTrigger value="pulse" className="gap-1.5" data-testid="tab-pulse">
            <Waves className="w-3.5 h-3.5" />{t("sp.tabPulse", "Pulse")}
          </TabsTrigger>
          <TabsTrigger value="drift" className="gap-1.5" data-testid="tab-drift">
            <Timer className="w-3.5 h-3.5" />{t("sp.tabDrift", "Drift")}
          </TabsTrigger>
        </TabsList>

        {/* === BEHAVIORAL DNA === */}
        <TabsContent value="dna" className="space-y-4 mt-4">
          <Card className="p-5 space-y-2">
            <div className="flex items-center gap-2">
              <Dna className="w-4 h-4 text-primary" />
              <h3 className="text-sm font-semibold">{t("sp.dnaTitle", "Behavioral DNA Fingerprinting")}</h3>
            </div>
            <p className="text-xs text-muted-foreground">
              {t("sp.dnaDesc", "Each user generates a unique behavioral fingerprint based on their command patterns, tool usage, risk preferences, timing habits, and action diversity. Changes in DNA indicate behavioral shifts.")}
            </p>
          </Card>

          {dnaLoading ? <SectionLoader /> : dnaData?.profiles.length === 0 ? (
            <Card className="p-8 text-center text-sm text-muted-foreground" data-testid="dna-empty">
              {t("sp.dnaEmpty", "No behavioral data collected yet. DNA profiles will appear after users interact with the system.")}
            </Card>
          ) : (
            <div className="space-y-3">
              {dnaData?.profiles.map((profile) => (
                <Card key={profile.userId} className="p-4 space-y-3" data-testid={`card-dna-${profile.userId}`}>
                  <div className="flex items-start justify-between gap-3 flex-wrap">
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-medium truncate">{profile.userId}</span>
                        <code className="text-[10px] text-muted-foreground font-mono bg-muted px-1.5 py-0.5 rounded">
                          {profile.dnaHash}
                        </code>
                      </div>
                      <DnaStrand colors={profile.dnaColors} />
                    </div>
                    <Badge
                      variant={profile.anomalyLevel === "HIGH" ? "destructive" : profile.anomalyLevel === "MEDIUM" ? "secondary" : "outline"}
                      data-testid={`badge-anomaly-${profile.userId}`}
                    >
                      {profile.anomalyLevel === "HIGH" && <AlertTriangle className="w-3 h-3 mr-1" />}
                      {t("sp.anomaly", "Anomaly")}: {profile.anomalyScore}%
                    </Badge>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
                    {profile.vector.map((v, i) => (
                      <div key={i} className="flex items-center justify-between gap-1 p-1.5 rounded bg-muted/50">
                        <span className="text-muted-foreground truncate">{vectorLabels[i]}</span>
                        <span className="font-medium tabular-nums">{v}%</span>
                      </div>
                    ))}
                  </div>

                  <div className="flex items-center gap-4 text-xs text-muted-foreground flex-wrap">
                    <span>{t("sp.actions", "Actions")}: <strong className="text-foreground">{profile.totalActions}</strong></span>
                    <span>{t("sp.avgRisk", "Avg Risk")}: <strong className="text-foreground">{profile.avgRisk}</strong></span>
                    <span>{t("sp.peakHour", "Peak")}: <strong className="text-foreground">{profile.peakHour}:00</strong></span>
                    <span>{t("sp.tools", "Tools")}: <strong className="text-foreground">{profile.actionDiversity}</strong></span>
                  </div>

                  {profile.topTools.length > 0 && (
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {profile.topTools.map((tool) => (
                        <Badge key={tool.name} variant="outline" className="text-[10px] gap-1">
                          <Wrench className="w-2.5 h-2.5" />{tool.name} ({tool.count})
                        </Badge>
                      ))}
                    </div>
                  )}
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        {/* === PREDICTIVE COMMAND INTELLIGENCE === */}
        <TabsContent value="pci" className="space-y-4 mt-4">
          <Card className="p-5 space-y-2">
            <div className="flex items-center gap-2">
              <BrainCircuit className="w-4 h-4 text-primary" />
              <h3 className="text-sm font-semibold">{t("sp.pciTitle", "Predictive Command Intelligence")}</h3>
            </div>
            <p className="text-xs text-muted-foreground">
              {t("sp.pciDesc", "Analyzes command history using n-gram sequence modeling, temporal patterns, and frequency analysis to predict what actions are most likely to happen next.")}
            </p>
          </Card>

          {pciLoading ? <SectionLoader /> : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Card className="p-5 space-y-4" data-testid="card-predictions">
                <h4 className="text-sm font-semibold flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-primary" />
                  {t("sp.nextActions", "Predicted Next Actions")}
                </h4>
                {(pciData?.predictions.length || 0) === 0 ? (
                  <p className="text-xs text-muted-foreground py-4 text-center">
                    {t("sp.pciEmpty", "Not enough data for predictions yet.")}
                  </p>
                ) : (
                  <div className="space-y-3">
                    {pciData?.predictions.map((pred, i) => (
                      <div key={i} className="space-y-1.5" data-testid={`prediction-${i}`}>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-medium truncate">{pred.action}</span>
                          <span className="text-xs tabular-nums font-bold">{pred.confidence}%</span>
                        </div>
                        <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                          <div className="h-full rounded-full bg-primary transition-all duration-500" style={{ width: `${pred.confidence}%` }} />
                        </div>
                        <div className="flex items-center gap-2 text-[10px] text-muted-foreground">
                          <Badge variant="outline" className="text-[9px] py-0 px-1">{pred.source}</Badge>
                          <span>{pred.reason}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </Card>

              <div className="space-y-4">
                <Card className="p-5 space-y-3" data-testid="card-top-tools">
                  <h4 className="text-sm font-semibold flex items-center gap-2">
                    <Wrench className="w-4 h-4 text-primary" />
                    {t("sp.topTools", "Most Used Tools")}
                  </h4>
                  <div className="space-y-2">
                    {pciData?.topTools.map((tool, i) => (
                      <div key={i} className="flex items-center justify-between gap-2 text-xs">
                        <span className="truncate">{tool.name}</span>
                        <span className="text-muted-foreground tabular-nums">{tool.weight}</span>
                      </div>
                    ))}
                    {(pciData?.topTools.length || 0) === 0 && (
                      <p className="text-xs text-muted-foreground text-center py-2">{t("sp.noData", "No data yet")}</p>
                    )}
                  </div>
                </Card>

                <Card className="p-5 space-y-3" data-testid="card-trending">
                  <h4 className="text-sm font-semibold">{t("sp.trending", "Trending Keywords")}</h4>
                  <div className="flex flex-wrap gap-1.5">
                    {pciData?.trendingKeywords.map((kw, i) => (
                      <Badge key={i} variant="secondary" className="text-[10px]">{kw.word} ({kw.count})</Badge>
                    ))}
                    {(pciData?.trendingKeywords.length || 0) === 0 && (
                      <p className="text-xs text-muted-foreground">{t("sp.noData", "No data yet")}</p>
                    )}
                  </div>
                </Card>
              </div>
            </div>
          )}
        </TabsContent>

        {/* === NEURAL THREAT MATRIX === */}
        <TabsContent value="threat" className="space-y-4 mt-4">
          <Card className="p-5 space-y-2">
            <div className="flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-primary" />
              <h3 className="text-sm font-semibold">{t("sp.threatTitle", "Neural Threat Matrix")}</h3>
            </div>
            <p className="text-xs text-muted-foreground">
              {t("sp.threatDesc", "Autonomous threat detection using z-score statistical analysis across 6 behavioral signals. Monitors activity spikes, risk escalation, error patterns, execution failures, unusual tool usage, and incident density.")}
            </p>
          </Card>

          {threatLoading ? <SectionLoader /> : (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <Card className="p-5 flex flex-col items-center gap-3" data-testid="card-threat-overall">
                  <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                    {t("sp.overallThreat", "Overall Threat Level")}
                  </h4>
                  <ThreatRing value={threatData?.overallThreat || 0} level={threatData?.threatLevel || "LOW"} />
                </Card>

                <Card className="p-5 space-y-3 sm:col-span-2" data-testid="card-threat-signals">
                  <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                    {t("sp.signalAnalysis", "Signal Analysis")}
                  </h4>
                  <div className="space-y-2.5">
                    {threatData?.signals.map((signal) => (
                      <div key={signal.name} className="space-y-1">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="text-muted-foreground">{signalNames[signal.name] || signal.name}</span>
                          <div className="flex items-center gap-2">
                            <span className="tabular-nums font-medium">{signal.value}%</span>
                            <Badge
                              variant={signal.level === "HIGH" ? "destructive" : signal.level === "MEDIUM" ? "secondary" : "outline"}
                              className="text-[9px] py-0 px-1"
                            >
                              {signal.level}
                            </Badge>
                          </div>
                        </div>
                        <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-500 ${
                              signal.level === "HIGH" ? "bg-destructive" : signal.level === "MEDIUM" ? "bg-yellow-500" : "bg-green-500"
                            }`}
                            style={{ width: `${signal.value}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </Card>
              </div>

              {(threatData?.activeThreats.length || 0) > 0 && (
                <Card className="p-5 space-y-3" data-testid="card-active-threats">
                  <h4 className="text-sm font-semibold flex items-center gap-2 text-destructive">
                    <AlertTriangle className="w-4 h-4" />
                    {t("sp.activeThreats", "Active Threats")}
                  </h4>
                  <div className="space-y-2">
                    {threatData?.activeThreats.map((threat, i) => (
                      <div key={i} className="flex items-start gap-3 p-3 rounded-md bg-muted/50">
                        <Badge variant={threat.severity === "HIGH" ? "destructive" : "secondary"} className="text-[10px] shrink-0">
                          {threat.severity}
                        </Badge>
                        <div className="min-w-0">
                          <p className="text-xs font-medium">{signalNames[threat.signal] || threat.signal}</p>
                          <p className="text-[10px] text-muted-foreground mt-0.5">{threat.description}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </Card>
              )}
            </div>
          )}
        </TabsContent>

        {/* === SYSTEM PULSE === */}
        <TabsContent value="pulse" className="space-y-4 mt-4">
          <Card className="p-5 space-y-2">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-primary" />
              <h3 className="text-sm font-semibold">{t("sp.pulseTitle", "System Pulse Waveform")}</h3>
            </div>
            <p className="text-xs text-muted-foreground">
              {t("sp.pulseDesc", "A living heartbeat visualization of system activity over the last 24 hours. Each bar represents hourly events including actions, tasks, and command runs. Red segments indicate errors. Anomalous spikes and silences are detected using standard deviation analysis.")}
            </p>
          </Card>

          {pulseLoading ? <SectionLoader /> : (
            <div className="space-y-4">
              <Card className="p-5 space-y-4" data-testid="card-pulse-waveform">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                    {t("sp.activityWaveform", "24h Activity Waveform")}
                  </h4>
                  <div className="flex items-center gap-3 text-[10px] text-muted-foreground">
                    <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-sm bg-primary/60" />{t("sp.normal", "Normal")}</span>
                    <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-sm bg-destructive" />{t("sp.errors", "Errors")}</span>
                  </div>
                </div>
                <PulseWaveform data={pulseData?.pulse || []} />
              </Card>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <Card className="p-4 text-center" data-testid="stat-total-events">
                  <p className="text-[10px] text-muted-foreground uppercase">{t("sp.totalEvents", "Total Events")}</p>
                  <p className="text-xl font-bold tabular-nums mt-1">{pulseData?.stats.totalEvents || 0}</p>
                </Card>
                <Card className="p-4 text-center" data-testid="stat-avg-per-hour">
                  <p className="text-[10px] text-muted-foreground uppercase">{t("sp.avgPerHour", "Avg/Hour")}</p>
                  <p className="text-xl font-bold tabular-nums mt-1">{pulseData?.stats.mean || 0}</p>
                </Card>
                <Card className="p-4 text-center" data-testid="stat-peak-activity">
                  <p className="text-[10px] text-muted-foreground uppercase">{t("sp.peakActivity", "Peak")}</p>
                  <p className="text-xl font-bold tabular-nums mt-1">{pulseData?.stats.peak?.total || 0}</p>
                </Card>
                <Card className="p-4 text-center" data-testid="stat-anomalies-count">
                  <p className="text-[10px] text-muted-foreground uppercase">{t("sp.anomaliesDetected", "Anomalies")}</p>
                  <p className="text-xl font-bold tabular-nums mt-1">{pulseData?.anomalies.length || 0}</p>
                </Card>
              </div>

              {(pulseData?.anomalies.length || 0) > 0 && (
                <Card className="p-5 space-y-3" data-testid="card-pulse-anomalies">
                  <h4 className="text-sm font-semibold flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-yellow-500" />
                    {t("sp.detectedAnomalies", "Detected Anomalies")}
                  </h4>
                  <div className="space-y-2">
                    {pulseData?.anomalies.map((a, i) => (
                      <div key={i} className="flex items-center justify-between gap-2 p-2 rounded-md bg-muted/50 text-xs">
                        <div className="flex items-center gap-2">
                          <Badge variant={a.type === "spike" ? "destructive" : "secondary"} className="text-[10px]">
                            {a.type === "spike" ? t("sp.spike", "Spike") : t("sp.silence", "Silence")}
                          </Badge>
                          <span className="text-muted-foreground">
                            <Clock className="w-3 h-3 inline mr-1" />
                            {new Date(a.hour).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                          </span>
                        </div>
                        <span className="tabular-nums">{a.total} events (z={a.zScore})</span>
                      </div>
                    ))}
                  </div>
                </Card>
              )}
            </div>
          )}
        </TabsContent>

        {/* === TEMPORAL DRIFT === */}
        <TabsContent value="drift" className="space-y-4 mt-4">
          <Card className="p-5 space-y-2">
            <div className="flex items-center gap-2">
              <Timer className="w-4 h-4 text-primary" />
              <h3 className="text-sm font-semibold">{t("sp.driftTitle", "Temporal Drift Analyzer")}</h3>
            </div>
            <p className="text-xs text-muted-foreground">
              {t("sp.driftDesc", "Compares the system's current behavioral patterns (last 7 days) against a 30-day baseline to detect temporal drift - unexpected deviations that indicate evolving usage patterns, emerging risks, or system degradation.")}
            </p>
          </Card>

          {driftLoading ? <SectionLoader /> : (
            <div className="space-y-4">
              <Card className="p-5 flex items-center justify-between gap-4 flex-wrap" data-testid="card-drift-overall">
                <div className="space-y-1">
                  <h4 className="text-xs text-muted-foreground uppercase tracking-wider">{t("sp.overallDrift", "Overall Drift Score")}</h4>
                  <div className="flex items-center gap-3">
                    <span className="text-3xl font-bold tabular-nums">{driftData?.overallDrift || 0}%</span>
                    <Badge
                      variant={driftData?.driftLevel === "HIGH" ? "destructive" : driftData?.driftLevel === "MEDIUM" ? "secondary" : "outline"}
                    >
                      {driftData?.driftLevel || "LOW"}
                    </Badge>
                  </div>
                </div>
                <div className="text-xs text-muted-foreground space-y-0.5 text-right">
                  <p>{t("sp.baseline", "Baseline")}: 30 {t("sp.days", "days")}</p>
                  <p>{t("sp.current", "Current")}: 7 {t("sp.days", "days")}</p>
                </div>
              </Card>

              <div className="space-y-2">
                {driftData?.metrics.map((metric) => (
                  <Card key={metric.name} className="p-4" data-testid={`card-metric-${metric.name}`}>
                    <div className="flex items-center justify-between gap-3 flex-wrap">
                      <div className="space-y-0.5 min-w-0">
                        <p className="text-xs font-medium">{metricNames[metric.name] || metric.name}</p>
                        <div className="flex items-center gap-3 text-xs text-muted-foreground">
                          <span>{t("sp.baseline", "Baseline")}: <strong className="text-foreground tabular-nums">{metric.baseline}{metric.unit}</strong></span>
                          <span>{t("sp.current", "Current")}: <strong className="text-foreground tabular-nums">{metric.current}{metric.unit}</strong></span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className={`flex items-center gap-1 text-xs font-bold tabular-nums ${
                          metric.delta > 0 ? "text-red-500" : metric.delta < 0 ? "text-green-500" : "text-muted-foreground"
                        }`}>
                          {metric.delta > 0 ? <ArrowUp className="w-3 h-3" /> : metric.delta < 0 ? <ArrowDown className="w-3 h-3" /> : <Minus className="w-3 h-3" />}
                          {Math.abs(metric.delta)}%
                        </div>
                        <Badge
                          variant={metric.driftSeverity === "HIGH" ? "destructive" : metric.driftSeverity === "MEDIUM" ? "secondary" : "outline"}
                          className="text-[10px]"
                        >
                          {metric.driftSeverity}
                        </Badge>
                      </div>
                    </div>
                  </Card>
                ))}
              </div>

              {(driftData?.driftingMetrics.length || 0) > 0 && (
                <Card className="p-5 space-y-3" data-testid="card-significant-drifts">
                  <h4 className="text-sm font-semibold flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-yellow-500" />
                    {t("sp.significantDrifts", "Significant Drifts")}
                  </h4>
                  <div className="space-y-2 text-xs">
                    {driftData?.driftingMetrics.map((d, i) => (
                      <div key={i} className="flex items-center gap-2 p-2 rounded-md bg-muted/50">
                        <Badge variant={d.severity === "HIGH" ? "destructive" : "secondary"} className="text-[10px]">{d.severity}</Badge>
                        <span className="font-medium">{metricNames[d.name] || d.name}</span>
                        <span className="text-muted-foreground">
                          {d.direction === "increasing" ? t("sp.increasing", "increasing") : t("sp.decreasing", "decreasing")} {Math.abs(d.delta)}%
                        </span>
                      </div>
                    ))}
                  </div>
                </Card>
              )}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
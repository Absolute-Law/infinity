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
  Network,
  Flame,
  Search,
  Bug,
  Users,
  Orbit,
  BarChart3,
  Rocket,
  Globe2,
  HeartPulse,
  Shield,
  BookOpen,
  GitBranch,
  CheckCircle2,
  XCircle,
  Target,
} from "lucide-react";
import { useState, useMemo } from "react";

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

interface TopoNode {
  id: string;
  type: string;
  label: string;
  size: number;
  connections: number;
}

interface TopoEdge {
  source: string;
  target: string;
  weight: number;
  label: string;
}

interface HeatmapCell {
  day: string;
  hour: number;
  load: number;
  actions: number;
  tasks: number;
  errors: number;
}

interface ForensicEvent {
  timestamp: string;
  type: string;
  category: string;
  summary: string;
  userId: string;
  severity: string;
  isAnomaly: boolean;
}

interface SwarmMetrics {
  cohesion: number;
  synchrony: number;
  diversity: number;
  momentum: number;
  entropy: number;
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

function TopologyGraph({ nodes, edges }: { nodes: TopoNode[]; edges: TopoEdge[] }) {
  const svgSize = 300;
  const center = svgSize / 2;
  const positions = useMemo(() => {
    const pos: Record<string, { x: number; y: number }> = {};
    const userNodes = nodes.filter(n => n.type === "user");
    const toolNodes = nodes.filter(n => n.type === "tool");
    const outcomeNodes = nodes.filter(n => n.type === "outcome");

    userNodes.forEach((n, i) => {
      const angle = (i / Math.max(userNodes.length, 1)) * Math.PI * 2 - Math.PI / 2;
      pos[n.id] = { x: center + Math.cos(angle) * 50, y: center + Math.sin(angle) * 50 };
    });
    toolNodes.forEach((n, i) => {
      const angle = (i / Math.max(toolNodes.length, 1)) * Math.PI * 2 - Math.PI / 2;
      pos[n.id] = { x: center + Math.cos(angle) * 120, y: center + Math.sin(angle) * 120 };
    });
    outcomeNodes.forEach((n, i) => {
      const angle = (i / Math.max(outcomeNodes.length, 1)) * Math.PI * 2;
      pos[n.id] = { x: center + Math.cos(angle) * 90, y: center + Math.sin(angle) * 90 };
    });
    return pos;
  }, [nodes, edges]);

  const typeColors: Record<string, string> = { user: "#3b82f6", tool: "#22c55e", outcome: "#f97316" };
  const maxWeight = Math.max(...edges.map(e => e.weight), 1);

  return (
    <svg viewBox={`0 0 ${svgSize} ${svgSize}`} className="w-full h-full" data-testid="topology-graph">
      {edges.map((edge, i) => {
        const s = positions[edge.source];
        const t = positions[edge.target];
        if (!s || !t) return null;
        const opacity = 0.15 + (edge.weight / maxWeight) * 0.6;
        return <line key={i} x1={s.x} y1={s.y} x2={t.x} y2={t.y} stroke="currentColor" className="text-muted-foreground" strokeWidth={Math.max(0.5, (edge.weight / maxWeight) * 2.5)} strokeOpacity={opacity} />;
      })}
      {nodes.map((node) => {
        const p = positions[node.id];
        if (!p) return null;
        const r = Math.max(4, Math.min(14, node.size / 8));
        return (
          <g key={node.id}>
            <circle cx={p.x} cy={p.y} r={r} fill={typeColors[node.type] || "#888"} fillOpacity={0.8} />
            <text x={p.x} y={p.y + r + 8} textAnchor="middle" className="fill-current text-muted-foreground" fontSize="6" fontWeight="500">
              {node.label.length > 10 ? node.label.slice(0, 10) + "…" : node.label}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

function HeatmapGrid({ matrix, t }: { matrix: HeatmapCell[]; t: (key: string, fallback: string) => string }) {
  const days = useMemo(() => {
    const unique: string[] = [];
    for (const cell of matrix) {
      if (!unique.includes(cell.day)) unique.push(cell.day);
    }
    return unique;
  }, [matrix]);

  const getColor = (load: number) => {
    if (load === 0) return "bg-muted/30";
    if (load < 20) return "bg-emerald-500/20 dark:bg-emerald-500/15";
    if (load < 40) return "bg-emerald-500/50 dark:bg-emerald-500/40";
    if (load < 60) return "bg-yellow-500/50 dark:bg-yellow-500/40";
    if (load < 80) return "bg-orange-500/60 dark:bg-orange-500/50";
    return "bg-red-500/70 dark:bg-red-500/60";
  };

  return (
    <div className="space-y-1" data-testid="heatmap-grid">
      <div className="flex gap-px">
        <div className="w-12 shrink-0" />
        {Array.from({ length: 24 }, (_, h) => (
          <div key={h} className="flex-1 text-center text-[7px] text-muted-foreground tabular-nums min-w-0">
            {h % 3 === 0 ? `${h}` : ""}
          </div>
        ))}
      </div>
      {days.map((day) => (
        <div key={day} className="flex gap-px items-center">
          <div className="w-12 shrink-0 text-[9px] text-muted-foreground truncate">{day.slice(0, 3)}</div>
          {Array.from({ length: 24 }, (_, h) => {
            const cell = matrix.find(c => c.day === day && c.hour === h);
            const load = cell?.load || 0;
            return (
              <div key={h} className={`flex-1 h-4 rounded-sm ${getColor(load)} group relative min-w-0`}>
                <div className="absolute bottom-full mb-1 left-1/2 -translate-x-1/2 px-1.5 py-1 rounded bg-popover border text-[9px] invisible group-hover:visible whitespace-nowrap z-20">
                  {day} {h}:00 — {t("sp2.load", "Load")}: {load}%
                </div>
              </div>
            );
          })}
        </div>
      ))}
      <div className="flex items-center gap-2 justify-end mt-2">
        <span className="text-[8px] text-muted-foreground">{t("sp2.low", "Low")}</span>
        <div className="flex gap-px">
          {["bg-muted/30", "bg-emerald-500/20", "bg-emerald-500/50", "bg-yellow-500/50", "bg-orange-500/60", "bg-red-500/70"].map((c, i) => (
            <div key={i} className={`w-4 h-2.5 rounded-sm ${c}`} />
          ))}
        </div>
        <span className="text-[8px] text-muted-foreground">{t("sp2.high", "High")}</span>
      </div>
    </div>
  );
}

function SwarmHealthRing({ health, level }: { health: number; level: string }) {
  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (health / 100) * circumference;
  const color = level === "OPTIMAL" ? "#22c55e" : level === "GOOD" ? "#3b82f6" : level === "FAIR" ? "#eab308" : "#ef4444";

  return (
    <div className="relative w-28 h-28 flex items-center justify-center" data-testid="swarm-health-ring">
      <svg className="w-28 h-28 -rotate-90" viewBox="0 0 100 100">
        <circle cx="50" cy="50" r={radius} fill="none" stroke="currentColor" className="text-muted" strokeWidth="5" />
        <circle cx="50" cy="50" r={radius} fill="none" stroke={color} strokeWidth="5"
          strokeDasharray={circumference} strokeDashoffset={offset} strokeLinecap="round"
          className="transition-all duration-1000" />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-xl font-bold tabular-nums">{health}</span>
        <span className="text-[8px] text-muted-foreground uppercase tracking-wider">{level}</span>
      </div>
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

  const { data: topoData, isLoading: topoLoading } = useQuery<{
    nodes: TopoNode[];
    edges: TopoEdge[];
    stats: { totalNodes: number; totalEdges: number; mostConnectedUser: string | null; mostUsedTool: string | null };
  }>({ queryKey: ["/api/admin/superpowers/topology"], refetchInterval: 30000 });

  const { data: heatmapData, isLoading: heatmapLoading } = useQuery<{
    matrix: HeatmapCell[];
    peakCell: HeatmapCell;
    quietCell: HeatmapCell;
    dailyAverages: { day: string; avg: number }[];
    hourlyAverages: { hour: number; avg: number }[];
    overallLoad: number;
  }>({ queryKey: ["/api/admin/superpowers/heatmap"], refetchInterval: 30000 });

  const { data: forensicsData, isLoading: forensicsLoading } = useQuery<{
    timeline: ForensicEvent[];
    totalEvents: number;
    anomalyCount: number;
    timeRange: { start: string; end: string };
    eventBreakdown: { actions: number; tasks: number; audits: number; incidents: number };
  }>({ queryKey: ["/api/admin/superpowers/forensics"], refetchInterval: 15000 });

  const { data: swarmData, isLoading: swarmLoading } = useQuery<{
    health: number;
    healthLevel: string;
    metrics: SwarmMetrics;
    patterns: string[];
    memberCount: number;
    totalActions: number;
    topSwarmTools: { name: string; users: number; count: number }[];
  }>({ queryKey: ["/api/admin/superpowers/swarm"], refetchInterval: 30000 });

  const { data: evoData, isLoading: evoLoading } = useQuery<{
    currentGeneration: number;
    totalEvolutions: number;
    currentSuccessRate: number;
    failCount: number;
    topDomain: string;
    typeBreakdown: Record<string, number>;
    timeline: {
      id: string; generation: number; type: string; domain: string; trigger: string;
      analysis: string; improvement: string; capabilityGain: string | null;
      status: string; beforeMetrics: any; afterMetrics: any; createdAt: string;
    }[];
    genHistory: { gen: number; successRate: number; improvements: number; domain: string }[];
  }>({ queryKey: ["/api/admin/superpowers/evolution"], refetchInterval: 30000 });

  const { data: galaxyData, isLoading: galaxyLoading } = useQuery<{
    totalNodes: number;
    totalConnections: number;
    avgConfidence: number;
    totalAccesses: number;
    topCategories: { name: string; count: number }[];
    topSources: { name: string; count: number }[];
    topTags: { name: string; count: number }[];
    mostAccessed: { id: string; topic: string; accessCount: number; confidence: number }[];
    mostConnected: { id: string; topic: string; connections: number; confidence: number }[];
    starMap: {
      id: string; topic: string; category: string; confidence: number;
      accessCount: number; connections: string[]; tags: string[]; createdAt: string;
    }[];
  }>({ queryKey: ["/api/admin/superpowers/knowledge-galaxy"], refetchInterval: 30000 });

  const { data: healData, isLoading: healLoading } = useQuery<{
    totalHealings: number;
    healedCount: number;
    partialCount: number;
    failedCount: number;
    healRate: number;
    avgHealingTime: number;
    errorBreakdown: { type: string; total: number; healed: number; healRate: number }[];
    strategyBreakdown: { strategy: string; total: number; healed: number; successRate: number }[];
    preventionRules: { rule: string; errorType: string; strategy: string }[];
    timeline: {
      id: string; errorType: string; errorMessage: string; diagnosis: string;
      strategy: string; outcome: string; healingTimeMs: number;
      preventionRule: string | null; createdAt: string;
    }[];
  }>({ queryKey: ["/api/admin/superpowers/healing-matrix"], refetchInterval: 30000 });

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
          <TabsTrigger value="topology" className="gap-1.5" data-testid="tab-topology">
            <Network className="w-3.5 h-3.5" />{t("sp2.tabTopology", "Topology")}
          </TabsTrigger>
          <TabsTrigger value="heatmap" className="gap-1.5" data-testid="tab-heatmap">
            <Flame className="w-3.5 h-3.5" />{t("sp2.tabHeatmap", "Heatmap")}
          </TabsTrigger>
          <TabsTrigger value="forensics" className="gap-1.5" data-testid="tab-forensics">
            <Search className="w-3.5 h-3.5" />{t("sp2.tabForensics", "Forensics")}
          </TabsTrigger>
          <TabsTrigger value="swarm" className="gap-1.5" data-testid="tab-swarm">
            <Orbit className="w-3.5 h-3.5" />{t("sp2.tabSwarm", "Swarm")}
          </TabsTrigger>
          <TabsTrigger value="evolution" className="gap-1.5" data-testid="tab-evolution">
            <Rocket className="w-3.5 h-3.5" />{t("sp3.tabEvolution", "Evolution")}
          </TabsTrigger>
          <TabsTrigger value="knowledge" className="gap-1.5" data-testid="tab-knowledge">
            <Globe2 className="w-3.5 h-3.5" />{t("sp3.tabKnowledge", "Knowledge")}
          </TabsTrigger>
          <TabsTrigger value="healing" className="gap-1.5" data-testid="tab-healing">
            <HeartPulse className="w-3.5 h-3.5" />{t("sp3.tabHealing", "Healing")}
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

        {/* === COMMAND TOPOLOGY MAP === */}
        <TabsContent value="topology" className="space-y-4 mt-4">
          <Card className="p-5 space-y-2">
            <div className="flex items-center gap-2">
              <Network className="w-4 h-4 text-primary" />
              <h3 className="text-sm font-semibold">{t("sp2.topoTitle", "Command Topology Map")}</h3>
            </div>
            <p className="text-xs text-muted-foreground">
              {t("sp2.topoDesc", "Interactive network graph revealing hidden relationships between users, tools, and command outcomes. Node size reflects connection strength, edge thickness shows usage frequency.")}
            </p>
          </Card>

          {topoLoading ? <SectionLoader /> : (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <Card className="p-4 text-center" data-testid="stat-topo-nodes">
                  <p className="text-[10px] text-muted-foreground uppercase">{t("sp2.totalNodes", "Nodes")}</p>
                  <p className="text-xl font-bold tabular-nums mt-1">{topoData?.stats.totalNodes || 0}</p>
                </Card>
                <Card className="p-4 text-center" data-testid="stat-topo-edges">
                  <p className="text-[10px] text-muted-foreground uppercase">{t("sp2.totalEdges", "Edges")}</p>
                  <p className="text-xl font-bold tabular-nums mt-1">{topoData?.stats.totalEdges || 0}</p>
                </Card>
                <Card className="p-4 text-center" data-testid="stat-topo-user">
                  <p className="text-[10px] text-muted-foreground uppercase">{t("sp2.topUser", "Top User")}</p>
                  <p className="text-sm font-bold mt-1 truncate">{topoData?.stats.mostConnectedUser || "—"}</p>
                </Card>
                <Card className="p-4 text-center" data-testid="stat-topo-tool">
                  <p className="text-[10px] text-muted-foreground uppercase">{t("sp2.topTool", "Top Tool")}</p>
                  <p className="text-sm font-bold mt-1 truncate">{topoData?.stats.mostUsedTool || "—"}</p>
                </Card>
              </div>

              <Card className="p-5" data-testid="card-topology-graph">
                <div className="flex items-center justify-between gap-2 mb-3 flex-wrap">
                  <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                    {t("sp2.networkGraph", "Network Graph")}
                  </h4>
                  <div className="flex items-center gap-3 text-[10px] text-muted-foreground">
                    <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full" style={{ backgroundColor: "#3b82f6" }} />{t("sp2.users", "Users")}</span>
                    <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full" style={{ backgroundColor: "#22c55e" }} />{t("sp2.tools", "Tools")}</span>
                    <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full" style={{ backgroundColor: "#f97316" }} />{t("sp2.outcomes", "Outcomes")}</span>
                  </div>
                </div>
                {(topoData?.nodes.length || 0) === 0 ? (
                  <p className="text-xs text-muted-foreground text-center py-8">{t("sp2.topoEmpty", "No topology data yet. Graph will appear after user interactions.")}</p>
                ) : (
                  <div className="aspect-square max-h-80 mx-auto">
                    <TopologyGraph nodes={topoData?.nodes || []} edges={topoData?.edges || []} />
                  </div>
                )}
              </Card>
            </div>
          )}
        </TabsContent>

        {/* === COGNITIVE LOAD HEATMAP === */}
        <TabsContent value="heatmap" className="space-y-4 mt-4">
          <Card className="p-5 space-y-2">
            <div className="flex items-center gap-2">
              <Flame className="w-4 h-4 text-primary" />
              <h3 className="text-sm font-semibold">{t("sp2.heatmapTitle", "Cognitive Load Heatmap")}</h3>
            </div>
            <p className="text-xs text-muted-foreground">
              {t("sp2.heatmapDesc", "7-day by 24-hour thermal grid showing system cognitive complexity. Darker cells indicate higher workload intensity — weighted by action count, task complexity, risk scores, and error frequency.")}
            </p>
          </Card>

          {heatmapLoading ? <SectionLoader /> : (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <Card className="p-4 text-center" data-testid="stat-overall-load">
                  <p className="text-[10px] text-muted-foreground uppercase">{t("sp2.overallLoad", "Overall Load")}</p>
                  <p className="text-xl font-bold tabular-nums mt-1">{heatmapData?.overallLoad || 0}%</p>
                </Card>
                <Card className="p-4 text-center" data-testid="stat-peak-load">
                  <p className="text-[10px] text-muted-foreground uppercase">{t("sp2.peakLoad", "Peak Load")}</p>
                  <p className="text-xl font-bold tabular-nums mt-1">{heatmapData?.peakCell?.load || 0}%</p>
                  <p className="text-[9px] text-muted-foreground">{heatmapData?.peakCell?.day} {heatmapData?.peakCell?.hour}:00</p>
                </Card>
                <Card className="p-4 text-center" data-testid="stat-quiet-load">
                  <p className="text-[10px] text-muted-foreground uppercase">{t("sp2.quietest", "Quietest")}</p>
                  <p className="text-xl font-bold tabular-nums mt-1">{heatmapData?.quietCell?.load || 0}%</p>
                  <p className="text-[9px] text-muted-foreground">{heatmapData?.quietCell?.day} {heatmapData?.quietCell?.hour}:00</p>
                </Card>
                <Card className="p-4 text-center" data-testid="stat-daily-range">
                  <p className="text-[10px] text-muted-foreground uppercase">{t("sp2.days", "Days Analyzed")}</p>
                  <p className="text-xl font-bold tabular-nums mt-1">{heatmapData?.dailyAverages?.length || 0}</p>
                </Card>
              </div>

              <Card className="p-5" data-testid="card-heatmap">
                <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">
                  {t("sp2.weeklyHeatmap", "7-Day Activity Heatmap")}
                </h4>
                <HeatmapGrid matrix={heatmapData?.matrix || []} t={t} />
              </Card>

              {(heatmapData?.hourlyAverages?.length || 0) > 0 && (
                <Card className="p-5" data-testid="card-hourly-pattern">
                  <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">
                    {t("sp2.hourlyPattern", "Hourly Load Pattern")}
                  </h4>
                  <div className="flex items-end gap-px h-20 w-full">
                    {heatmapData?.hourlyAverages.map((h) => {
                      const maxAvg = Math.max(...(heatmapData?.hourlyAverages?.map(x => x.avg) || [1]), 1);
                      const height = (h.avg / maxAvg) * 100;
                      return (
                        <div key={h.hour} className="flex-1 flex flex-col items-center group relative min-w-0">
                          <div className="w-full bg-primary/50 rounded-t-sm" style={{ height: `${Math.max(height, 2)}%` }} />
                          {h.hour % 4 === 0 && <span className="text-[7px] text-muted-foreground mt-0.5 tabular-nums">{h.hour}</span>}
                          <div className="absolute bottom-full mb-1 px-1.5 py-0.5 rounded bg-popover border text-[9px] invisible group-hover:visible whitespace-nowrap z-10">
                            {h.hour}:00 — {h.avg}%
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </Card>
              )}
            </div>
          )}
        </TabsContent>

        {/* === AI FORENSICS TIMELINE === */}
        <TabsContent value="forensics" className="space-y-4 mt-4">
          <Card className="p-5 space-y-2">
            <div className="flex items-center gap-2">
              <Search className="w-4 h-4 text-primary" />
              <h3 className="text-sm font-semibold">{t("sp2.forensicsTitle", "AI Forensics Timeline")}</h3>
            </div>
            <p className="text-xs text-muted-foreground">
              {t("sp2.forensicsDesc", "Chronological replay of all system events from the last 48 hours with anomaly detection. Burst activity from a single user is flagged. Events are color-coded by severity for rapid investigation.")}
            </p>
          </Card>

          {forensicsLoading ? <SectionLoader /> : (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                <Card className="p-4 text-center" data-testid="stat-forensics-total">
                  <p className="text-[10px] text-muted-foreground uppercase">{t("sp2.totalEvents", "Total")}</p>
                  <p className="text-xl font-bold tabular-nums mt-1">{forensicsData?.totalEvents || 0}</p>
                </Card>
                <Card className="p-4 text-center" data-testid="stat-forensics-anomalies">
                  <p className="text-[10px] text-muted-foreground uppercase">{t("sp2.anomalies", "Anomalies")}</p>
                  <p className="text-xl font-bold tabular-nums mt-1 text-yellow-500">{forensicsData?.anomalyCount || 0}</p>
                </Card>
                <Card className="p-4 text-center" data-testid="stat-forensics-actions">
                  <p className="text-[10px] text-muted-foreground uppercase">{t("sp.actions", "Actions")}</p>
                  <p className="text-xl font-bold tabular-nums mt-1">{forensicsData?.eventBreakdown?.actions || 0}</p>
                </Card>
                <Card className="p-4 text-center" data-testid="stat-forensics-tasks">
                  <p className="text-[10px] text-muted-foreground uppercase">{t("sp2.taskEvents", "Tasks")}</p>
                  <p className="text-xl font-bold tabular-nums mt-1">{forensicsData?.eventBreakdown?.tasks || 0}</p>
                </Card>
                <Card className="p-4 text-center" data-testid="stat-forensics-incidents">
                  <p className="text-[10px] text-muted-foreground uppercase">{t("sp2.incidentEvents", "Incidents")}</p>
                  <p className="text-xl font-bold tabular-nums mt-1 text-destructive">{forensicsData?.eventBreakdown?.incidents || 0}</p>
                </Card>
              </div>

              <Card className="p-5" data-testid="card-forensics-timeline">
                <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">
                  {t("sp2.eventTimeline", "48h Event Timeline")}
                </h4>
                {(forensicsData?.timeline.length || 0) === 0 ? (
                  <p className="text-xs text-muted-foreground text-center py-8">{t("sp2.forensicsEmpty", "No events recorded in the last 48 hours.")}</p>
                ) : (
                  <ScrollArea className="h-80">
                    <div className="space-y-1.5">
                      {forensicsData?.timeline.map((event, i) => {
                        const severityColors: Record<string, string> = {
                          critical: "border-l-red-500 bg-red-500/5",
                          error: "border-l-orange-500 bg-orange-500/5",
                          warning: "border-l-yellow-500 bg-yellow-500/5",
                          info: "border-l-blue-500/30 bg-transparent",
                        };
                        const typeIcons: Record<string, typeof Activity> = {
                          action: Activity, task: BarChart3, audit: Eye, incident: Bug,
                        };
                        const TypeIcon = typeIcons[event.type] || Activity;
                        return (
                          <div key={i} className={`flex items-start gap-2 p-2 rounded-md border-l-2 ${severityColors[event.severity] || severityColors.info} ${event.isAnomaly ? "ring-1 ring-yellow-500/50" : ""}`} data-testid={`forensic-event-${i}`}>
                            <TypeIcon className="w-3.5 h-3.5 mt-0.5 shrink-0 text-muted-foreground" />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="text-[10px] text-muted-foreground tabular-nums">
                                  {new Date(event.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
                                </span>
                                <Badge variant="outline" className="text-[8px] py-0 px-1">{event.type}</Badge>
                                {event.isAnomaly && <Badge variant="destructive" className="text-[8px] py-0 px-1">{t("sp2.burst", "BURST")}</Badge>}
                              </div>
                              <p className="text-xs mt-0.5 truncate">{event.summary}</p>
                              <span className="text-[9px] text-muted-foreground">{event.userId}</span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </ScrollArea>
                )}
              </Card>
            </div>
          )}
        </TabsContent>

        {/* === SWARM INTELLIGENCE MONITOR === */}
        <TabsContent value="swarm" className="space-y-4 mt-4">
          <Card className="p-5 space-y-2">
            <div className="flex items-center gap-2">
              <Orbit className="w-4 h-4 text-primary" />
              <h3 className="text-sm font-semibold">{t("sp2.swarmTitle", "Swarm Intelligence Monitor")}</h3>
            </div>
            <p className="text-xs text-muted-foreground">
              {t("sp2.swarmDesc", "Treats all system users as a collective organism and analyzes emergent behavior patterns. Measures cohesion, synchrony, diversity, momentum, and entropy to assess swarm health and detect collective shifts.")}
            </p>
          </Card>

          {swarmLoading ? <SectionLoader /> : (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <Card className="p-5 flex flex-col items-center gap-3" data-testid="card-swarm-health">
                  <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                    {t("sp2.swarmHealth", "Swarm Health")}
                  </h4>
                  <SwarmHealthRing health={swarmData?.health || 0} level={swarmData?.healthLevel || "FAIR"} />
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Users className="w-3.5 h-3.5" />
                    <span>{swarmData?.memberCount || 0} {t("sp2.members", "members")}</span>
                    <span className="text-muted">|</span>
                    <span>{swarmData?.totalActions || 0} {t("sp.actions", "actions")}</span>
                  </div>
                </Card>

                <Card className="p-5 space-y-3 sm:col-span-2" data-testid="card-swarm-metrics">
                  <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                    {t("sp2.swarmMetrics", "Swarm Metrics")}
                  </h4>
                  <div className="space-y-2.5">
                    {swarmData?.metrics && Object.entries(swarmData.metrics).map(([key, value]) => {
                      const metricLabels: Record<string, string> = {
                        cohesion: t("sp2.cohesion", "Cohesion"),
                        synchrony: t("sp2.synchrony", "Synchrony"),
                        diversity: t("sp2.diversity", "Diversity"),
                        momentum: t("sp2.momentum", "Momentum"),
                        entropy: t("sp2.entropy", "Entropy"),
                      };
                      const metricDesc: Record<string, string> = {
                        cohesion: t("sp2.cohesionDesc", "Tool preference similarity"),
                        synchrony: t("sp2.synchronyDesc", "Active hour alignment"),
                        diversity: t("sp2.diversityDesc", "Unique tools used"),
                        momentum: t("sp2.momentumDesc", "Activity acceleration"),
                        entropy: t("sp2.entropyDesc", "Action randomness"),
                      };
                      const displayVal = key === "diversity" ? value : `${value}%`;
                      const barVal = key === "diversity" ? Math.min(100, value * 5) : Math.min(100, Math.abs(value as number));
                      const barColor = key === "momentum" ? ((value as number) >= 0 ? "bg-green-500" : "bg-red-500") : "bg-primary/60";
                      return (
                        <div key={key} className="space-y-1">
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <div className="flex items-center gap-1.5">
                              <span className="font-medium">{metricLabels[key] || key}</span>
                              <span className="text-[9px] text-muted-foreground">({metricDesc[key]})</span>
                            </div>
                            <span className="tabular-nums font-bold">{displayVal}</span>
                          </div>
                          <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                            <div className={`h-full rounded-full transition-all duration-500 ${barColor}`} style={{ width: `${barVal}%` }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </Card>
              </div>

              {(swarmData?.patterns.length || 0) > 0 && (
                <Card className="p-5 space-y-3" data-testid="card-swarm-patterns">
                  <h4 className="text-sm font-semibold flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-primary" />
                    {t("sp2.detectedPatterns", "Detected Swarm Patterns")}
                  </h4>
                  <div className="flex flex-wrap gap-2">
                    {swarmData?.patterns.map((pattern, i) => (
                      <Badge key={i} variant="secondary" className="gap-1" data-testid={`swarm-pattern-${i}`}>
                        {pattern}
                      </Badge>
                    ))}
                  </div>
                </Card>
              )}

              {(swarmData?.topSwarmTools.length || 0) > 0 && (
                <Card className="p-5 space-y-3" data-testid="card-swarm-tools">
                  <h4 className="text-sm font-semibold flex items-center gap-2">
                    <Wrench className="w-4 h-4 text-primary" />
                    {t("sp2.swarmTools", "Top Swarm Tools")}
                  </h4>
                  <div className="space-y-2">
                    {swarmData?.topSwarmTools.map((tool, i) => (
                      <div key={i} className="flex items-center justify-between gap-2 text-xs p-2 rounded-md bg-muted/50">
                        <span className="font-medium truncate">{tool.name}</span>
                        <div className="flex items-center gap-2 text-muted-foreground shrink-0">
                          <span>{tool.users} {t("sp2.users", "users")}</span>
                          <span className="text-muted">|</span>
                          <span>{tool.count}x</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </Card>
              )}
            </div>
          )}
        </TabsContent>

        {/* === SELF-EVOLUTION ENGINE === */}
        <TabsContent value="evolution" className="space-y-4 mt-4">
          <Card className="p-5 space-y-2">
            <div className="flex items-center gap-2">
              <Rocket className="w-4 h-4 text-primary" />
              <h3 className="text-sm font-semibold">{t("sp3.evoTitle", "Self-Evolution Engine")}</h3>
            </div>
            <p className="text-xs text-muted-foreground">
              {t("sp3.evoDesc", "Infinity continuously analyzes its own performance, identifies weaknesses, generates improvement strategies, and tracks its evolution across generations. Each generation represents a measurable capability gain.")}
            </p>
          </Card>

          {evoLoading ? <SectionLoader /> : (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                <Card className="p-4 text-center" data-testid="stat-evo-gen">
                  <p className="text-[10px] text-muted-foreground uppercase">{t("sp3.generation", "Generation")}</p>
                  <p className="text-2xl font-bold tabular-nums mt-1 text-primary">{evoData?.currentGeneration || 0}</p>
                </Card>
                <Card className="p-4 text-center" data-testid="stat-evo-total">
                  <p className="text-[10px] text-muted-foreground uppercase">{t("sp3.evolutions", "Evolutions")}</p>
                  <p className="text-xl font-bold tabular-nums mt-1">{evoData?.totalEvolutions || 0}</p>
                </Card>
                <Card className="p-4 text-center" data-testid="stat-evo-success">
                  <p className="text-[10px] text-muted-foreground uppercase">{t("sp3.successRate", "Success Rate")}</p>
                  <p className="text-xl font-bold tabular-nums mt-1">{evoData?.currentSuccessRate || 100}%</p>
                </Card>
                <Card className="p-4 text-center" data-testid="stat-evo-fails">
                  <p className="text-[10px] text-muted-foreground uppercase">{t("sp3.failures", "Failures")}</p>
                  <p className="text-xl font-bold tabular-nums mt-1 text-destructive">{evoData?.failCount || 0}</p>
                </Card>
                <Card className="p-4 text-center" data-testid="stat-evo-domain">
                  <p className="text-[10px] text-muted-foreground uppercase">{t("sp3.topDomain", "Top Domain")}</p>
                  <p className="text-sm font-bold mt-1 truncate">{evoData?.topDomain || "—"}</p>
                </Card>
              </div>

              {(evoData?.genHistory?.length || 0) > 0 && (
                <Card className="p-5" data-testid="card-evo-chart">
                  <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">
                    {t("sp3.evolutionChart", "Generation Progress")}
                  </h4>
                  <div className="flex items-end gap-1.5 h-24 w-full">
                    {evoData?.genHistory.map((g) => {
                      const height = Math.max(g.successRate, 5);
                      return (
                        <div key={g.gen} className="flex-1 flex flex-col items-center group relative min-w-0">
                          <div className="w-full rounded-t-sm bg-primary/60 transition-all" style={{ height: `${height}%` }} />
                          <span className="text-[7px] text-muted-foreground mt-0.5 tabular-nums">G{g.gen}</span>
                          <div className="absolute bottom-full mb-1 px-1.5 py-0.5 rounded bg-popover border text-[9px] invisible group-hover:visible whitespace-nowrap z-10">
                            Gen {g.gen} — {g.successRate}% | {g.domain} | {g.improvements} improvements
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </Card>
              )}

              <Card className="p-5" data-testid="card-evo-timeline">
                <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">
                  {t("sp3.evolutionTimeline", "Evolution Timeline")}
                </h4>
                {(evoData?.timeline.length || 0) === 0 ? (
                  <p className="text-xs text-muted-foreground text-center py-8">
                    {t("sp3.evoEmpty", "No evolutions yet. The entity will begin self-evolving as it processes tasks.")}
                  </p>
                ) : (
                  <ScrollArea className="h-64">
                    <div className="space-y-2">
                      {evoData?.timeline.map((evo, i) => (
                        <div key={i} className="flex items-start gap-2 p-2 rounded-md bg-muted/30 border-l-2 border-l-primary/40" data-testid={`evo-entry-${i}`}>
                          <GitBranch className="w-3.5 h-3.5 mt-0.5 shrink-0 text-primary" />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <Badge variant="outline" className="text-[8px] py-0 px-1">Gen {evo.generation}</Badge>
                              <Badge variant="secondary" className="text-[8px] py-0 px-1">{evo.domain}</Badge>
                              <span className="text-[10px] text-muted-foreground tabular-nums">
                                {new Date(evo.createdAt).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
                              </span>
                            </div>
                            <p className="text-xs mt-0.5">{evo.capabilityGain || evo.improvement.slice(0, 120)}</p>
                            <p className="text-[9px] text-muted-foreground mt-0.5">{evo.type} via {evo.trigger}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </ScrollArea>
                )}
              </Card>
            </div>
          )}
        </TabsContent>

        {/* === KNOWLEDGE GALAXY === */}
        <TabsContent value="knowledge" className="space-y-4 mt-4">
          <Card className="p-5 space-y-2">
            <div className="flex items-center gap-2">
              <Globe2 className="w-4 h-4 text-primary" />
              <h3 className="text-sm font-semibold">{t("sp3.knowledgeTitle", "Knowledge Galaxy")}</h3>
            </div>
            <p className="text-xs text-muted-foreground">
              {t("sp3.knowledgeDesc", "Infinity builds a persistent, ever-growing knowledge graph. Every fact learned, pattern discovered, and insight gained is stored as an interconnected node. The galaxy grows with each interaction, creating an infinite knowledge frontier.")}
            </p>
          </Card>

          {galaxyLoading ? <SectionLoader /> : (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <Card className="p-4 text-center" data-testid="stat-galaxy-nodes">
                  <p className="text-[10px] text-muted-foreground uppercase">{t("sp3.knowledgeNodes", "Knowledge Nodes")}</p>
                  <p className="text-xl font-bold tabular-nums mt-1">{galaxyData?.totalNodes || 0}</p>
                </Card>
                <Card className="p-4 text-center" data-testid="stat-galaxy-connections">
                  <p className="text-[10px] text-muted-foreground uppercase">{t("sp3.connections", "Connections")}</p>
                  <p className="text-xl font-bold tabular-nums mt-1">{galaxyData?.totalConnections || 0}</p>
                </Card>
                <Card className="p-4 text-center" data-testid="stat-galaxy-confidence">
                  <p className="text-[10px] text-muted-foreground uppercase">{t("sp3.avgConfidence", "Avg Confidence")}</p>
                  <p className="text-xl font-bold tabular-nums mt-1">{galaxyData?.avgConfidence || 0}%</p>
                </Card>
                <Card className="p-4 text-center" data-testid="stat-galaxy-accesses">
                  <p className="text-[10px] text-muted-foreground uppercase">{t("sp3.totalRecalls", "Total Recalls")}</p>
                  <p className="text-xl font-bold tabular-nums mt-1">{galaxyData?.totalAccesses || 0}</p>
                </Card>
              </div>

              {(galaxyData?.starMap?.length || 0) > 0 && (
                <Card className="p-5" data-testid="card-star-map">
                  <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">
                    {t("sp3.starMap", "Knowledge Star Map")}
                  </h4>
                  <div className="aspect-square max-h-72 mx-auto">
                    <svg viewBox="0 0 300 300" className="w-full h-full" data-testid="knowledge-star-map">
                      {(() => {
                        const catColors: Record<string, string> = {
                          programming: "#3b82f6", science: "#8b5cf6", language: "#ec4899",
                          math: "#f59e0b", history: "#10b981", user_preference: "#06b6d4",
                          project_pattern: "#22c55e", debugging: "#ef4444", architecture: "#f97316", general: "#6b7280",
                        };
                        const nodes = galaxyData!.starMap;
                        const positions = nodes.map((n, i) => {
                          const angle = (i / nodes.length) * Math.PI * 2;
                          const radius = 40 + (n.confidence / 100) * 90;
                          return {
                            ...n,
                            x: 150 + Math.cos(angle) * radius + (Math.sin(i * 7) * 15),
                            y: 150 + Math.sin(angle) * radius + (Math.cos(i * 5) * 15),
                          };
                        });
                        const posMap: Record<string, { x: number; y: number }> = {};
                        for (const p of positions) posMap[p.id] = { x: p.x, y: p.y };

                        return (
                          <>
                            {positions.map((p) =>
                              (p.connections || []).map((connId, ci) => {
                                const target = posMap[connId];
                                if (!target) return null;
                                return <line key={`${p.id}-${ci}`} x1={p.x} y1={p.y} x2={target.x} y2={target.y}
                                  stroke="currentColor" className="text-muted-foreground" strokeOpacity={0.12} strokeWidth={0.5} />;
                              })
                            )}
                            {positions.map((p) => {
                              const r = Math.max(3, Math.min(10, p.accessCount * 2 + 3));
                              return (
                                <g key={p.id} className="group">
                                  <circle cx={p.x} cy={p.y} r={r + 2} fill={catColors[p.category] || "#6b7280"} fillOpacity={0.15} />
                                  <circle cx={p.x} cy={p.y} r={r} fill={catColors[p.category] || "#6b7280"} fillOpacity={0.7} />
                                  <text x={p.x} y={p.y + r + 8} textAnchor="middle" className="fill-current text-muted-foreground" fontSize="5" fontWeight="500">
                                    {p.topic.length > 12 ? p.topic.slice(0, 12) + "…" : p.topic}
                                  </text>
                                </g>
                              );
                            })}
                          </>
                        );
                      })()}
                    </svg>
                  </div>
                  <div className="flex items-center justify-center gap-3 mt-2 flex-wrap">
                    {["programming", "science", "language", "debugging", "general"].map(cat => (
                      <span key={cat} className="flex items-center gap-1 text-[9px] text-muted-foreground">
                        <span className="w-2 h-2 rounded-full" style={{ backgroundColor: { programming: "#3b82f6", science: "#8b5cf6", language: "#ec4899", debugging: "#ef4444", general: "#6b7280" }[cat] }} />
                        {cat}
                      </span>
                    ))}
                  </div>
                </Card>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {(galaxyData?.topCategories?.length || 0) > 0 && (
                  <Card className="p-5 space-y-3" data-testid="card-galaxy-categories">
                    <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
                      <BookOpen className="w-3.5 h-3.5" />
                      {t("sp3.topCategories", "Top Categories")}
                    </h4>
                    <div className="space-y-2">
                      {galaxyData?.topCategories.map((cat, i) => (
                        <div key={i} className="flex items-center justify-between gap-2 text-xs">
                          <span className="truncate">{cat.name}</span>
                          <Badge variant="secondary" className="text-[9px] py-0 shrink-0">{cat.count}</Badge>
                        </div>
                      ))}
                    </div>
                  </Card>
                )}

                {(galaxyData?.topTags?.length || 0) > 0 && (
                  <Card className="p-5 space-y-3" data-testid="card-galaxy-tags">
                    <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
                      <Target className="w-3.5 h-3.5" />
                      {t("sp3.topTags", "Top Tags")}
                    </h4>
                    <div className="flex flex-wrap gap-1.5">
                      {galaxyData?.topTags.slice(0, 15).map((tag, i) => (
                        <Badge key={i} variant="outline" className="text-[9px] gap-1" data-testid={`galaxy-tag-${i}`}>
                          {tag.name}
                          <span className="text-muted-foreground">{tag.count}</span>
                        </Badge>
                      ))}
                    </div>
                  </Card>
                )}
              </div>

              {(galaxyData?.mostAccessed?.length || 0) > 0 && (
                <Card className="p-5 space-y-3" data-testid="card-galaxy-hottest">
                  <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
                    <Activity className="w-3.5 h-3.5" />
                    {t("sp3.mostAccessed", "Most Accessed Knowledge")}
                  </h4>
                  <div className="space-y-1.5">
                    {galaxyData?.mostAccessed.map((node, i) => (
                      <div key={i} className="flex items-center justify-between gap-2 text-xs p-2 rounded-md bg-muted/50">
                        <span className="font-medium truncate">{node.topic}</span>
                        <div className="flex items-center gap-2 text-muted-foreground shrink-0">
                          <span>{node.accessCount}x</span>
                          <Badge variant="outline" className="text-[8px] py-0 px-1">{node.confidence}%</Badge>
                        </div>
                      </div>
                    ))}
                  </div>
                </Card>
              )}

              {(galaxyData?.totalNodes || 0) === 0 && (
                <Card className="p-8 text-center">
                  <Globe2 className="w-8 h-8 mx-auto text-muted-foreground/30 mb-2" />
                  <p className="text-xs text-muted-foreground">
                    {t("sp3.galaxyEmpty", "The Knowledge Galaxy is empty. As Infinity learns from conversations and discoveries, nodes will appear here forming an interconnected web of knowledge.")}
                  </p>
                </Card>
              )}
            </div>
          )}
        </TabsContent>

        {/* === HEALING MATRIX === */}
        <TabsContent value="healing" className="space-y-4 mt-4">
          <Card className="p-5 space-y-2">
            <div className="flex items-center gap-2">
              <HeartPulse className="w-4 h-4 text-primary" />
              <h3 className="text-sm font-semibold">{t("sp3.healingTitle", "Autonomous Healing Matrix")}</h3>
            </div>
            <p className="text-xs text-muted-foreground">
              {t("sp3.healingDesc", "Infinity autonomously diagnoses errors, applies recovery strategies, and learns prevention rules. The system becomes more resilient with each healing cycle — errors that were difficult the first time are resolved instantly on recurrence.")}
            </p>
          </Card>

          {healLoading ? <SectionLoader /> : (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <Card className="p-4 flex flex-col items-center gap-2" data-testid="stat-heal-ring">
                  <p className="text-[10px] text-muted-foreground uppercase">{t("sp3.healRate", "Heal Rate")}</p>
                  <div className="relative w-20 h-20 flex items-center justify-center" data-testid="heal-rate-ring">
                    <svg className="w-20 h-20 -rotate-90" viewBox="0 0 100 100">
                      <circle cx="50" cy="50" r="38" fill="none" stroke="currentColor" className="text-muted" strokeWidth="6" />
                      <circle cx="50" cy="50" r="38" fill="none"
                        stroke={(healData?.healRate || 100) >= 80 ? "#22c55e" : (healData?.healRate || 100) >= 50 ? "#eab308" : "#ef4444"}
                        strokeWidth="6" strokeLinecap="round"
                        strokeDasharray={`${2 * Math.PI * 38}`}
                        strokeDashoffset={`${2 * Math.PI * 38 * (1 - (healData?.healRate || 100) / 100)}`}
                        className="transition-all duration-1000" />
                    </svg>
                    <div className="absolute inset-0 flex flex-col items-center justify-center">
                      <span className="text-lg font-bold tabular-nums">{healData?.healRate || 100}%</span>
                    </div>
                  </div>
                </Card>
                <Card className="p-4 space-y-2" data-testid="stat-heal-outcomes">
                  <p className="text-[10px] text-muted-foreground uppercase text-center">{t("sp3.outcomes", "Outcomes")}</p>
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="flex items-center gap-1"><CheckCircle2 className="w-3 h-3 text-green-500" />{t("sp3.healed", "Healed")}</span>
                      <span className="font-bold tabular-nums">{healData?.healedCount || 0}</span>
                    </div>
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="flex items-center gap-1"><AlertTriangle className="w-3 h-3 text-yellow-500" />{t("sp3.partial", "Partial")}</span>
                      <span className="font-bold tabular-nums">{healData?.partialCount || 0}</span>
                    </div>
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="flex items-center gap-1"><XCircle className="w-3 h-3 text-red-500" />{t("sp3.failed", "Failed")}</span>
                      <span className="font-bold tabular-nums">{healData?.failedCount || 0}</span>
                    </div>
                  </div>
                </Card>
                <Card className="p-4 text-center" data-testid="stat-heal-time">
                  <p className="text-[10px] text-muted-foreground uppercase">{t("sp3.avgHealTime", "Avg Heal Time")}</p>
                  <p className="text-xl font-bold tabular-nums mt-1">{healData?.avgHealingTime || 0}ms</p>
                  <p className="text-[9px] text-muted-foreground mt-1">{healData?.totalHealings || 0} {t("sp3.totalHealings", "total healings")}</p>
                </Card>
              </div>

              {(healData?.errorBreakdown?.length || 0) > 0 && (
                <Card className="p-5 space-y-3" data-testid="card-heal-errors">
                  <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
                    <Bug className="w-3.5 h-3.5" />
                    {t("sp3.errorTypes", "Error Type Analysis")}
                  </h4>
                  <div className="space-y-2">
                    {healData?.errorBreakdown.map((err, i) => (
                      <div key={i} className="space-y-1">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-medium">{err.type}</span>
                          <span className="text-muted-foreground">{err.healed}/{err.total} ({err.healRate}%)</span>
                        </div>
                        <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                          <div className={`h-full rounded-full transition-all duration-500 ${err.healRate >= 80 ? "bg-green-500" : err.healRate >= 50 ? "bg-yellow-500" : "bg-red-500"}`}
                            style={{ width: `${err.healRate}%` }} />
                        </div>
                      </div>
                    ))}
                  </div>
                </Card>
              )}

              {(healData?.strategyBreakdown?.length || 0) > 0 && (
                <Card className="p-5 space-y-3" data-testid="card-heal-strategies">
                  <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
                    <Shield className="w-3.5 h-3.5" />
                    {t("sp3.strategies", "Healing Strategies")}
                  </h4>
                  <div className="space-y-1.5">
                    {healData?.strategyBreakdown.map((strat, i) => (
                      <div key={i} className="flex items-center justify-between gap-2 text-xs p-2 rounded-md bg-muted/50">
                        <span className="font-medium uppercase">{strat.strategy}</span>
                        <div className="flex items-center gap-2 text-muted-foreground">
                          <span>{strat.total}x used</span>
                          <Badge variant={strat.successRate >= 80 ? "default" : "secondary"} className="text-[8px] py-0 px-1">
                            {strat.successRate}%
                          </Badge>
                        </div>
                      </div>
                    ))}
                  </div>
                </Card>
              )}

              {(healData?.preventionRules?.length || 0) > 0 && (
                <Card className="p-5 space-y-3" data-testid="card-heal-prevention">
                  <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
                    <ShieldAlert className="w-3.5 h-3.5" />
                    {t("sp3.preventionRules", "Learned Prevention Rules")}
                  </h4>
                  <div className="space-y-1.5">
                    {healData?.preventionRules.map((rule, i) => (
                      <div key={i} className="p-2 rounded-md bg-muted/30 border-l-2 border-l-green-500/50" data-testid={`prevention-rule-${i}`}>
                        <p className="text-xs">{rule.rule}</p>
                        <div className="flex items-center gap-1.5 mt-0.5">
                          <Badge variant="outline" className="text-[8px] py-0 px-1">{rule.errorType}</Badge>
                          <Badge variant="secondary" className="text-[8px] py-0 px-1">{rule.strategy}</Badge>
                        </div>
                      </div>
                    ))}
                  </div>
                </Card>
              )}

              {(healData?.timeline?.length || 0) > 0 && (
                <Card className="p-5" data-testid="card-heal-timeline">
                  <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">
                    {t("sp3.healingTimeline", "Healing Timeline")}
                  </h4>
                  <ScrollArea className="h-64">
                    <div className="space-y-1.5">
                      {healData?.timeline.map((h, i) => {
                        const outcomeColor = h.outcome === "healed" ? "border-l-green-500" : h.outcome === "partial" ? "border-l-yellow-500" : "border-l-red-500";
                        return (
                          <div key={i} className={`flex items-start gap-2 p-2 rounded-md bg-muted/30 border-l-2 ${outcomeColor}`} data-testid={`heal-entry-${i}`}>
                            <HeartPulse className="w-3.5 h-3.5 mt-0.5 shrink-0 text-muted-foreground" />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="text-[10px] text-muted-foreground tabular-nums">
                                  {new Date(h.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                                </span>
                                <Badge variant="outline" className="text-[8px] py-0 px-1">{h.errorType}</Badge>
                                <Badge variant={h.outcome === "healed" ? "default" : "destructive"} className="text-[8px] py-0 px-1">
                                  {h.outcome.toUpperCase()}
                                </Badge>
                                <span className="text-[9px] text-muted-foreground">{h.healingTimeMs}ms</span>
                              </div>
                              <p className="text-xs mt-0.5 truncate">{h.diagnosis}</p>
                              <p className="text-[9px] text-muted-foreground mt-0.5">{t("sp3.strategy", "Strategy")}: {h.strategy}</p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </ScrollArea>
                </Card>
              )}

              {(healData?.totalHealings || 0) === 0 && (
                <Card className="p-8 text-center">
                  <HeartPulse className="w-8 h-8 mx-auto text-muted-foreground/30 mb-2" />
                  <p className="text-xs text-muted-foreground">
                    {t("sp3.healEmpty", "No healing records yet. When Infinity encounters and autonomously recovers from errors, healing data will appear here.")}
                  </p>
                </Card>
              )}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
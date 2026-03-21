import { useTranslation } from "react-i18next";
import { useQuery } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { BarChart3, Activity, Cpu, MessageSquare, Wrench, TrendingUp, Loader2 } from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  AreaChart,
  Area,
  PieChart,
  Pie,
  Cell,
} from "recharts";

interface DashboardData {
  totalConversations: number;
  totalToolCalls: number;
  totalMessages: number;
  modelUsage: { model: string; count: number }[];
  toolUsage: { tool: string; count: number }[];
  dailyActivity: { date: string; count: number }[];
}

const PIE_COLORS = [
  "hsl(var(--primary))",
  "#22c55e",
  "#3b82f6",
  "#f59e0b",
  "#ec4899",
  "#8b5cf6",
  "#06b6d4",
  "#f97316",
];

function StatCard({
  icon: Icon,
  label,
  value,
  testId,
}: {
  icon: any;
  label: string;
  value: number;
  testId: string;
}) {
  return (
    <Card className="p-6 space-y-3" data-testid={testId}>
      <div className="flex items-center justify-between">
        <div className="text-xs text-muted-foreground font-medium">{label}</div>
        <div className="w-8 h-8 rounded-md bg-primary/10 flex items-center justify-center">
          <Icon className="w-4 h-4 text-primary" />
        </div>
      </div>
      <div className="text-3xl font-bold" data-testid={`${testId}-value`}>
        {value.toLocaleString()}
      </div>
    </Card>
  );
}

function LoadingChart() {
  return (
    <div className="w-full h-64 flex items-center justify-center">
      <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
    </div>
  );
}

function EmptyState({ message }: { message: string }) {
  return (
    <div className="w-full h-64 flex items-center justify-center bg-muted/20 rounded-lg">
      <p className="text-sm text-muted-foreground">{message}</p>
    </div>
  );
}

function ToolUsageChart({ data }: { data: { tool: string; count: number }[] }) {
  const { t } = useTranslation();
  if (!data || data.length === 0) {
    return <EmptyState message={t("aiDashboard.noToolData", "لا توجد بيانات استخدام الأدوات")} />;
  }

  const chartData = data.map((item) => ({
    name: item.tool,
    value: item.count,
  }));

  return (
    <div className="w-full h-80" data-testid="chart-tool-usage">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={chartData} margin={{ top: 20, right: 30, left: 0, bottom: 60 }}>
          <XAxis
            dataKey="name"
            tick={{ fontSize: 12 }}
            angle={-45}
            textAnchor="end"
            height={100}
          />
          <YAxis tick={{ fontSize: 12 }} />
          <Tooltip
            contentStyle={{
              backgroundColor: "var(--background)",
              border: "1px solid var(--border)",
            }}
            data-testid="tooltip-tool-usage"
          />
          <Bar dataKey="value" fill="hsl(var(--primary))" radius={[8, 8, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

function DailyActivityChart({ data }: { data: { date: string; count: number }[] }) {
  const { t } = useTranslation();
  if (!data || data.length === 0) {
    return <EmptyState message={t("aiDashboard.noActivityData", "لا توجد بيانات نشاط")} />;
  }

  const chartData = data.map((item) => ({
    date: item.date,
    activity: item.count,
  }));

  return (
    <div className="w-full h-80" data-testid="chart-daily-activity">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={chartData} margin={{ top: 20, right: 30, left: 0, bottom: 20 }}>
          <XAxis
            dataKey="date"
            tick={{ fontSize: 12 }}
            stroke="var(--muted-foreground)"
          />
          <YAxis tick={{ fontSize: 12 }} stroke="var(--muted-foreground)" />
          <Tooltip
            contentStyle={{
              backgroundColor: "var(--background)",
              border: "1px solid var(--border)",
            }}
            data-testid="tooltip-daily-activity"
          />
          <Area
            type="monotone"
            dataKey="activity"
            fill="hsl(var(--primary))"
            stroke="hsl(var(--primary))"
            fillOpacity={0.2}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

function ModelUsageChart({ data }: { data: { model: string; count: number }[] }) {
  const { t } = useTranslation();
  if (!data || data.length === 0) {
    return <EmptyState message={t("aiDashboard.noModelData", "لا توجد بيانات استخدام النماذج")} />;
  }

  const chartData = data.map((item) => ({
    name: item.model,
    value: item.count,
  }));

  return (
    <div className="w-full h-80 flex items-center justify-center" data-testid="chart-model-usage">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={chartData}
            cx="50%"
            cy="50%"
            labelLine={false}
            label={({ name, value }) => `${name}: ${value}`}
            outerRadius={100}
            fill="#8884d8"
            dataKey="value"
          >
            {chartData.map((entry, index) => (
              <Cell key={`cell-${index}`} fill={PIE_COLORS[index % PIE_COLORS.length]} />
            ))}
          </Pie>
          <Tooltip
            contentStyle={{
              backgroundColor: "var(--background)",
              border: "1px solid var(--border)",
            }}
            data-testid="tooltip-model-usage"
          />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}

export default function AIDashboard() {
  const { t } = useTranslation();

  const { data, isLoading } = useQuery<DashboardData>({
    queryKey: ["/api/analytics/dashboard"],
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full">
        <Loader2 className="w-8 h-8 animate-spin text-primary" data-testid="loader-dashboard" />
      </div>
    );
  }

  return (
    <div className="h-full overflow-y-auto">
      <div className="max-w-7xl mx-auto p-6 space-y-6">
        {/* Header */}
        <div data-testid="section-header">
          <h1 className="text-3xl font-bold" data-testid="text-dashboard-title">
            {t("aiDashboard.title", "AI Analytics Dashboard")}
          </h1>
          <p className="text-sm text-muted-foreground mt-2" data-testid="text-dashboard-subtitle">
            {t("aiDashboard.subtitle", "Monitor AI agent performance and usage patterns")}
          </p>
        </div>

        {/* Stats Cards */}
        <div
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
          data-testid="section-stats"
        >
          <StatCard
            icon={MessageSquare}
            label={t("aiDashboard.totalConversations", "Total Conversations")}
            value={data?.totalConversations ?? 0}
            testId="card-total-conversations"
          />
          <StatCard
            icon={Wrench}
            label={t("aiDashboard.totalToolCalls", "Total Tool Calls")}
            value={data?.totalToolCalls ?? 0}
            testId="card-total-tool-calls"
          />
          <StatCard
            icon={TrendingUp}
            label={t("aiDashboard.totalMessages", "Total Messages")}
            value={data?.totalMessages ?? 0}
            testId="card-total-messages"
          />
          <StatCard
            icon={Cpu}
            label={t("aiDashboard.activeModels", "Active Models")}
            value={data?.modelUsage?.length ?? 0}
            testId="card-active-models"
          />
        </div>

        {/* Charts Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Tool Usage Chart */}
          <Card className="p-6" data-testid="card-tool-usage">
            <div className="flex items-center gap-2 mb-6">
              <Wrench className="w-5 h-5 text-primary" />
              <h2 className="text-lg font-semibold" data-testid="text-tool-usage-title">
                {t("aiDashboard.toolUsage", "Tool Usage")}
              </h2>
            </div>
            {isLoading ? (
              <LoadingChart />
            ) : (
              <ToolUsageChart data={data?.toolUsage ?? []} />
            )}
          </Card>

          {/* Daily Activity Chart */}
          <Card className="p-6" data-testid="card-daily-activity">
            <div className="flex items-center gap-2 mb-6">
              <Activity className="w-5 h-5 text-primary" />
              <h2 className="text-lg font-semibold" data-testid="text-daily-activity-title">
                {t("aiDashboard.dailyActivity", "Daily Activity (Last 30 Days)")}
              </h2>
            </div>
            {isLoading ? (
              <LoadingChart />
            ) : (
              <DailyActivityChart data={data?.dailyActivity ?? []} />
            )}
          </Card>
        </div>

        {/* Model Usage Chart */}
        <Card className="p-6" data-testid="card-model-usage">
          <div className="flex items-center gap-2 mb-6">
            <Cpu className="w-5 h-5 text-primary" />
            <h2 className="text-lg font-semibold" data-testid="text-model-usage-title">
              {t("aiDashboard.modelUsage", "Model Usage Distribution")}
            </h2>
          </div>
          {isLoading ? (
            <LoadingChart />
          ) : (
            <ModelUsageChart data={data?.modelUsage ?? []} />
          )}
        </Card>

        {/* Legend for Pie Chart */}
        {data?.modelUsage && data.modelUsage.length > 0 && (
          <Card className="p-6" data-testid="card-model-legend">
            <h3 className="text-sm font-semibold mb-4">{t("aiDashboard.models", "Models")}</h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
              {data.modelUsage.map((item, index) => (
                <div key={item.model} className="flex items-center gap-2" data-testid={`model-badge-${item.model}`}>
                  <div
                    className="w-3 h-3 rounded-full"
                    style={{
                      backgroundColor: PIE_COLORS[index % PIE_COLORS.length],
                    }}
                  />
                  <span className="text-xs text-muted-foreground truncate">{item.model}</span>
                </div>
              ))}
            </div>
          </Card>
        )}
      </div>
    </div>
  );
}

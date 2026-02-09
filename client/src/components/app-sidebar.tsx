import { useLocation, Link } from "wouter";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/hooks/use-auth";
import {
  LayoutDashboard,
  ScrollText,
  ShieldCheck,
  Zap,
  OctagonX,
  AlertTriangle,
  Mic,
  Settings,
  Shield,
  ArrowUpCircle,
  Brain,
  Sparkles,
  Users,
  FolderOpen,
  Trophy,
  UserCog,
  BarChart3,
  Clock,
  Puzzle,
  Share2,
} from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarHeader,
  SidebarFooter,
} from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";
import { useMutation, useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Badge } from "@/components/ui/badge";
import type { Incident } from "@shared/schema";

const navItems = [
  { titleKey: "nav.agent", url: "/", icon: Sparkles },
  { titleKey: "nav.projects", url: "/projects", icon: FolderOpen },
  { titleKey: "nav.showcase", url: "/showcase", icon: Trophy },
  { titleKey: "nav.commandCenter", url: "/dashboard", icon: LayoutDashboard },
  { titleKey: "nav.auditLogs", url: "/audit", icon: ScrollText },
  { titleKey: "nav.policies", url: "/policies", icon: ShieldCheck },
  { titleKey: "nav.incidents", url: "/incidents", icon: AlertTriangle },
  { titleKey: "nav.voiceConsole", url: "/voice", icon: Mic },
  { titleKey: "nav.authority", url: "/authority", icon: Shield },
  { titleKey: "nav.upgrades", url: "/upgrades", icon: ArrowUpCircle },
  { titleKey: "nav.memory", url: "/memory", icon: Brain },
  { titleKey: "nav.analytics", url: "/analytics", icon: Users },
  { titleKey: "nav.aiDashboard", url: "/ai-dashboard", icon: BarChart3 },
  { titleKey: "nav.scheduledTasks", url: "/scheduled-tasks", icon: Clock },
  { titleKey: "nav.plugins", url: "/plugins", icon: Puzzle },
  { titleKey: "nav.settings", url: "/settings", icon: Settings },
];

export function AppSidebar() {
  const [location] = useLocation();
  const { toast } = useToast();
  const { t, i18n } = useTranslation();
  const { isAdmin } = useAuth();
  const isRTL = i18n.language === "ar-SA" || document.documentElement.dir === "rtl";

  const { data: allIncidents } = useQuery<Incident[]>({
    queryKey: ["/api/incidents"],
  });
  const incidentCount = allIncidents?.length || 0;

  const emergencyStop = useMutation({
    mutationFn: async () => {
      await apiRequest("POST", "/api/emergency-stop");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/tasks"] });
      queryClient.invalidateQueries({ queryKey: ["/api/incidents"] });
      queryClient.invalidateQueries({ queryKey: ["/api/audit-logs"] });
      toast({ title: t("dashboard.emergencyStop"), description: t("dashboard.emergencyStopConfirm") });
    },
    onError: (err: Error) => {
      toast({ title: t("common.error"), description: err.message, variant: "destructive" });
    },
  });

  return (
    <Sidebar side={isRTL ? "right" : "left"}>
      <SidebarHeader className="p-4 pb-6">
        <Link href="/">
          <div className="flex items-center gap-3 cursor-pointer" data-testid="link-home">
            <div className="relative">
              <div className="flex items-center justify-center w-9 h-9 rounded-md bg-primary">
                <Zap className="w-5 h-5 text-primary-foreground" />
              </div>
              <div className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-400 border-2 border-sidebar" />
            </div>
            <div>
              <h1 className="text-sm font-bold tracking-wider font-mono text-sidebar-foreground">{t("app.title")}</h1>
              <p className="text-[10px] text-sidebar-foreground/50 leading-none">{t("app.subtitle")}</p>
            </div>
          </div>
        </Link>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel className="text-[10px] uppercase tracking-widest text-sidebar-foreground/40 font-semibold">
            {t("nav.navigation")}
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {navItems.map((item) => {
                const isActive = location === item.url || (item.url !== "/" && location.startsWith(item.url));
                const title = t(item.titleKey);
                return (
                  <SidebarMenuItem key={item.titleKey}>
                    <SidebarMenuButton
                      asChild
                      isActive={isActive}
                    >
                      <Link href={item.url} data-testid={`link-nav-${item.url.replace("/", "") || "agent"}`}>
                        <item.icon className="w-4 h-4" />
                        <span>{title}</span>
                        {item.titleKey === "nav.incidents" && incidentCount > 0 && (
                          <Badge variant="destructive" className="ml-auto text-[10px]">
                            {incidentCount}
                          </Badge>
                        )}
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
              {isAdmin && (
                <SidebarMenuItem>
                  <SidebarMenuButton asChild isActive={location === "/admin"}>
                    <Link href="/admin" data-testid="link-nav-admin">
                      <UserCog className="w-4 h-4" />
                      <span>{t("nav.admin", "User Management")}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              )}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarGroup>
          <SidebarGroupLabel className="text-[10px] uppercase tracking-widest text-sidebar-foreground/40 font-semibold">
            {t("nav.system")}
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarMenuItem>
                <div className="px-2 py-2">
                  <div className="flex items-center gap-2 text-xs text-sidebar-foreground/70 mb-1">
                    <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse-glow" />
                    {t("app.mode")}
                  </div>
                  <p className="text-[10px] text-sidebar-foreground/40">
                    {t("app.modeDesc")}
                  </p>
                </div>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="p-3">
        <Button
          variant="destructive"
          className="w-full gap-2"
          onClick={() => emergencyStop.mutate()}
          disabled={emergencyStop.isPending}
          data-testid="button-emergency-stop"
        >
          <OctagonX className="w-4 h-4" />
          {emergencyStop.isPending ? t("common.loading") : t("dashboard.emergencyStop")}
        </Button>
      </SidebarFooter>
    </Sidebar>
  );
}

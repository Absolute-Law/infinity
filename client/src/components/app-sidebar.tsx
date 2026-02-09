import { useLocation, Link } from "wouter";
import { useTranslation } from "react-i18next";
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
  { titleKey: "nav.commandCenter", url: "/dashboard", icon: LayoutDashboard },
  { titleKey: "nav.auditLogs", url: "/audit", icon: ScrollText },
  { titleKey: "nav.policies", url: "/policies", icon: ShieldCheck },
  { titleKey: "nav.incidents", url: "/incidents", icon: AlertTriangle },
  { titleKey: "nav.voiceConsole", url: "/voice", icon: Mic },
  { titleKey: "nav.authority", url: "/authority", icon: Shield },
  { titleKey: "nav.upgrades", url: "/upgrades", icon: ArrowUpCircle },
  { titleKey: "nav.memory", url: "/memory", icon: Brain },
  { titleKey: "nav.settings", url: "/settings", icon: Settings },
];

export function AppSidebar() {
  const [location] = useLocation();
  const { toast } = useToast();
  const { t } = useTranslation();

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
    <Sidebar>
      <SidebarHeader className="p-4">
        <Link href="/">
          <div className="flex items-center gap-2 cursor-pointer" data-testid="link-home">
            <div className="flex items-center justify-center w-8 h-8 rounded-md bg-primary">
              <Zap className="w-4 h-4 text-primary-foreground" />
            </div>
            <div>
              <h1 className="text-sm font-bold tracking-wider font-mono">{t("app.title")}</h1>
              <p className="text-[10px] text-muted-foreground leading-none">{t("app.subtitle")}</p>
            </div>
          </div>
        </Link>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>{t("nav.navigation")}</SidebarGroupLabel>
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
                      <Link href={item.url} data-testid={`link-nav-${item.url.replace("/", "") || "dashboard"}`}>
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
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarGroup>
          <SidebarGroupLabel>{t("nav.system")}</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarMenuItem>
                <div className="px-2 py-1">
                  <div className="flex items-center gap-2 text-xs text-muted-foreground mb-1">
                    <div className="w-2 h-2 rounded-full bg-emerald-500" />
                    {t("app.mode")}
                  </div>
                  <p className="text-[10px] text-muted-foreground">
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

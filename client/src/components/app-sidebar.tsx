import { useLocation, Link } from "wouter";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/hooks/use-auth";
import {
  Sparkles,
  FolderOpen,
  LayoutDashboard,
  ScrollText,
  ShieldCheck,
  AlertTriangle,
  Settings,
  UserCog,
  Zap,
  OctagonX,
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

const mainNavItems = [
  { titleKey: "nav.agent", url: "/", icon: Sparkles },
  { titleKey: "nav.projects", url: "/projects", icon: FolderOpen },
];

const opsNavItems = [
  { titleKey: "nav.commandCenter", url: "/dashboard", icon: LayoutDashboard },
  { titleKey: "nav.auditLogs", url: "/audit", icon: ScrollText },
  { titleKey: "nav.policies", url: "/policies", icon: ShieldCheck },
  { titleKey: "nav.incidents", url: "/incidents", icon: AlertTriangle },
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

  const renderNavItem = (item: { titleKey: string; url: string; icon: any }) => {
    const isActive = location === item.url || (item.url !== "/" && location.startsWith(item.url));
    const title = t(item.titleKey);
    return (
      <SidebarMenuItem key={item.titleKey}>
        <SidebarMenuButton asChild isActive={isActive}>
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
  };

  return (
    <Sidebar side={isRTL ? "right" : "left"}>
      <SidebarHeader className="p-4 pb-4">
        <Link href="/">
          <div className="flex items-center gap-3 cursor-pointer" data-testid="link-home">
            <div className="flex items-center justify-center w-8 h-8 rounded-md bg-primary">
              <Zap className="w-4 h-4 text-primary-foreground" />
            </div>
            <div>
              <h1 className="text-sm font-semibold text-sidebar-foreground">{t("app.title")}</h1>
              <p className="text-[10px] text-sidebar-foreground/50 leading-none">{t("app.subtitle")}</p>
            </div>
          </div>
        </Link>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              {mainNavItems.map(renderNavItem)}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarGroup>
          <SidebarGroupLabel className="text-[10px] uppercase tracking-widest text-sidebar-foreground/40 font-medium">
            {t("nav.operations", "Operations")}
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {opsNavItems.map(renderNavItem)}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarGroup>
          <SidebarGroupLabel className="text-[10px] uppercase tracking-widest text-sidebar-foreground/40 font-medium">
            {t("nav.system")}
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {renderNavItem({ titleKey: "nav.settings", url: "/settings", icon: Settings })}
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

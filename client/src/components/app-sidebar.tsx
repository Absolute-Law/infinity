import { useLocation, Link } from "wouter";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/hooks/use-auth";
import {
  Home,
  FolderOpen,
  Globe,
  BarChart3,
  Code2,
  Lightbulb,
  BookOpen,
  Gift,
  Search,
  Plus,
  Import,
  Zap,
  Hammer,
  OctagonX,
  LayoutDashboard,
  ScrollText,
  ShieldCheck,
  AlertTriangle,
  Settings,
  UserCog,
  ChevronDown,
  ChevronRight,
  Bot,
  Brain,
} from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarHeader,
  SidebarFooter,
} from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useMutation, useQuery } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type { Incident } from "@shared/schema";
import { useState } from "react";

const primaryNavItems = [
  { titleKey: "nav.home", url: "/", icon: Home },
  { titleKey: "nav.apps", url: "/projects", icon: FolderOpen },
  { titleKey: "nav.published", url: "/published", icon: Globe },
  { titleKey: "nav.integrations", url: "/integrations", icon: Zap },
  { titleKey: "nav.usage", url: "/usage", icon: BarChart3 },
  { titleKey: "nav.frameworks", url: "/frameworks", icon: Code2 },
];

const opsNavItems = [
  { titleKey: "nav.agent", url: "/agent", icon: Bot },
  { titleKey: "nav.infinityEngine", url: "/infinity-engine", icon: Brain },
  { titleKey: "nav.commandCenter", url: "/dashboard", icon: LayoutDashboard },
  { titleKey: "nav.auditLogs", url: "/audit", icon: ScrollText },
  { titleKey: "nav.policies", url: "/policies", icon: ShieldCheck },
  { titleKey: "nav.incidents", url: "/incidents", icon: AlertTriangle },
  { titleKey: "nav.settings", url: "/settings", icon: Settings },
];

export function AppSidebar() {
  const [location] = useLocation();
  const { toast } = useToast();
  const { t, i18n } = useTranslation();
  const { isAdmin } = useAuth();
  const isRTL = i18n.language === "ar-SA" || document.documentElement.dir === "rtl";
  const isOpsRoute = ["/agent", "/infinity-engine", "/dashboard", "/audit", "/policies", "/incidents", "/settings", "/admin"].some(
    path => location === path || (path !== "/" && location.startsWith(path))
  );
  const [opsExpanded, setOpsExpanded] = useState(isOpsRoute);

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
    const urlSlug = item.url.replace("/", "") || "home";
    return (
      <SidebarMenuItem key={item.titleKey}>
        <SidebarMenuButton asChild isActive={isActive}>
          <Link href={item.url} data-testid={`link-nav-${urlSlug}`}>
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
      <SidebarHeader className="p-3 space-y-2">
        <div className="flex items-center justify-between">
          <Link href="/">
            <div className="flex items-center gap-2 cursor-pointer" data-testid="link-home">
              <div className="relative flex items-center justify-center w-7 h-7 rounded-md" style={{
                background: "linear-gradient(135deg, hsl(192 85% 55%), hsl(200 80% 45%), hsl(195 75% 40%))",
                boxShadow: "0 3px 8px rgba(0, 20, 40, 0.4), 0 0 12px rgba(80, 216, 240, 0.25), inset 0 1px 0 rgba(255,255,255,0.25), inset 0 -1px 2px rgba(0, 40, 80, 0.3)",
              }}>
                <div className="absolute inset-0 rounded-md" style={{
                  background: "linear-gradient(180deg, rgba(255,255,255,0.2) 0%, rgba(255,255,255,0.05) 40%, rgba(0,0,0,0) 50%, rgba(0,20,40,0.15) 100%)",
                }} />
                <Zap className="w-3.5 h-3.5 text-white relative z-10 drop-shadow-sm" />
              </div>
              <span className="text-sm font-semibold text-sidebar-foreground">{t("app.title")}</span>
            </div>
          </Link>
          <Button size="icon" variant="ghost" className="w-7 h-7 text-sidebar-foreground/60" data-testid="button-sidebar-search">
            <Search className="w-4 h-4" />
          </Button>
        </div>

        <Button
          className="w-full gap-2 justify-center"
          asChild
          data-testid="button-create-app"
        >
          <Link href="/builder">
            <Plus className="w-4 h-4" />
            {t("nav.createApp", "+ Create App")}
          </Link>
        </Button>

        <Button
          variant="ghost"
          className="w-full gap-2 justify-start text-sidebar-foreground/70 text-xs"
          data-testid="button-import"
        >
          <Import className="w-3.5 h-3.5" />
          {t("nav.importCode", "Import code or design")}
        </Button>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              {primaryNavItems.map(renderNavItem)}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton
                  onClick={() => setOpsExpanded(!opsExpanded)}
                  isActive={isOpsRoute && !opsExpanded}
                  data-testid="button-ops-toggle"
                >
                  <LayoutDashboard className="w-4 h-4" />
                  <span>{t("nav.operations", "Operations")}</span>
                  {incidentCount > 0 && (
                    <Badge variant="destructive" className="ml-auto text-[10px]">
                      {incidentCount}
                    </Badge>
                  )}
                  {opsExpanded ? <ChevronDown className="w-3.5 h-3.5 ml-auto" /> : <ChevronRight className="w-3.5 h-3.5 ml-auto" />}
                </SidebarMenuButton>
              </SidebarMenuItem>
              {opsExpanded && (
                <>
                  {opsNavItems.map(renderNavItem)}
                  {isAdmin && renderNavItem({ titleKey: "nav.admin", url: "/admin", icon: UserCog })}
                </>
              )}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="p-3 space-y-1">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton asChild>
              <a href="#" className="text-sidebar-foreground/70" data-testid="link-learn">
                <Lightbulb className="w-4 h-4" />
                <span>{t("nav.learn", "Learn")}</span>
              </a>
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton asChild>
              <a href="#" className="text-sidebar-foreground/70" data-testid="link-docs">
                <BookOpen className="w-4 h-4" />
                <span>{t("nav.documentation", "Documentation")}</span>
              </a>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>

        <Button
          variant="ghost"
          className="w-full gap-2 justify-start text-sidebar-foreground/60 text-xs"
          onClick={() => emergencyStop.mutate()}
          disabled={emergencyStop.isPending}
          data-testid="button-emergency-stop"
        >
          <OctagonX className="w-3.5 h-3.5 text-destructive" />
          {emergencyStop.isPending ? t("common.loading") : t("dashboard.emergencyStop")}
        </Button>

        <div className="pt-1 border-t border-sidebar-border">
          <p className="text-[10px] text-sidebar-foreground/30 text-center py-1">
            Infinity v2.0 · {t("app.subtitle")}
          </p>
        </div>
      </SidebarFooter>
    </Sidebar>
  );
}

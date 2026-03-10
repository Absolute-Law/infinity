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
  Search,
  Plus,
  Import,
  Puzzle,
  OctagonX,
  LayoutDashboard,
  ScrollText,
  ShieldCheck,
  AlertTriangle,
  Settings,
  UserCog,
  ChevronDown,
  Sparkles,
  Brain,
  Wrench,
  GraduationCap,
  Terminal,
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


interface NavGroup {
  id: string;
  labelKey: string;
  icon: typeof Home;
  items: { titleKey: string; url: string; icon: typeof Home }[];
}

const navGroups: NavGroup[] = [
  {
    id: "main",
    labelKey: "nav.mainGroup",
    icon: Home,
    items: [
      { titleKey: "nav.home", url: "/", icon: Home },
      { titleKey: "nav.apps", url: "/projects", icon: FolderOpen },
      { titleKey: "nav.published", url: "/published", icon: Globe },
    ],
  },
  {
    id: "tools",
    labelKey: "nav.toolsGroup",
    icon: Wrench,
    items: [
      { titleKey: "nav.integrations", url: "/integrations", icon: Puzzle },
      { titleKey: "nav.usage", url: "/usage", icon: BarChart3 },
      { titleKey: "nav.frameworks", url: "/frameworks", icon: Code2 },
      { titleKey: "nav.terminal", url: "/terminal", icon: Terminal },
    ],
  },
  {
    id: "ai",
    labelKey: "nav.aiGroup",
    icon: Brain,
    items: [
      { titleKey: "nav.agent", url: "/agent", icon: Sparkles },
      { titleKey: "nav.infinityEngine", url: "/infinity-engine", icon: Brain },
      { titleKey: "rag.title", url: "/knowledge-base", icon: BookOpen },
      { titleKey: "nav.inventions", url: "/inventions", icon: Lightbulb },
    ],
  },
  {
    id: "ops",
    labelKey: "nav.operations",
    icon: LayoutDashboard,
    items: [
      { titleKey: "nav.commandCenter", url: "/dashboard", icon: LayoutDashboard },
      { titleKey: "nav.auditLogs", url: "/audit", icon: ScrollText },
      { titleKey: "nav.policies", url: "/policies", icon: ShieldCheck },
      { titleKey: "nav.incidents", url: "/incidents", icon: AlertTriangle },
      { titleKey: "nav.settings", url: "/settings", icon: Settings },
    ],
  },
  {
    id: "learn",
    labelKey: "nav.learnGroup",
    icon: GraduationCap,
    items: [
      { titleKey: "nav.learn", url: "/showcase", icon: Lightbulb },
      { titleKey: "nav.documentation", url: "/usage", icon: BookOpen },
    ],
  },
];

function CollapsibleGroup({
  group,
  expanded,
  onToggle,
  location,
  t,
  incidentCount,
  isAdmin,
}: {
  group: NavGroup;
  expanded: boolean;
  onToggle: () => void;
  location: string;
  t: any;
  incidentCount: number;
  isAdmin: boolean;
}) {
  const GroupIcon = group.icon;
  const hasActiveChild = group.items.some(
    (item) => location === item.url || (item.url !== "/" && item.url !== "#" && location.startsWith(item.url))
  );
  const showAdminItem = group.id === "ops" && isAdmin;

  return (
    <div data-testid={`nav-group-${group.id}`}>
      <SidebarMenuItem>
        <SidebarMenuButton
          onClick={onToggle}
          isActive={hasActiveChild && !expanded}
          data-testid={`button-toggle-${group.id}`}
        >
          <GroupIcon className="w-4 h-4" />
          <span className="font-medium">{t(group.labelKey, group.id)}</span>
          {group.id === "ops" && incidentCount > 0 && (
            <Badge variant="destructive" className="ms-auto text-[10px]">
              {incidentCount}
            </Badge>
          )}
          <ChevronDown
            className={`w-3.5 h-3.5 ms-auto transition-transform duration-200 ${expanded ? "" : "-rotate-90"}`}
          />
        </SidebarMenuButton>
      </SidebarMenuItem>
      <div
        className="grid transition-all duration-200"
        style={{
          gridTemplateRows: expanded ? "1fr" : "0fr",
          opacity: expanded ? 1 : 0,
        }}
      >
      <div className="overflow-hidden">
        <div className="ps-3">
          {group.items.map((item) => {
            const isActive = location === item.url || (item.url !== "/" && item.url !== "#" && location.startsWith(item.url));
            const urlSlug = item.url.replace("/", "") || "home";
            return (
              <SidebarMenuItem key={item.titleKey}>
                <SidebarMenuButton asChild isActive={isActive}>
                  <Link href={item.url} data-testid={`link-nav-${urlSlug}`}>
                    <item.icon className="w-3.5 h-3.5" />
                    <span className="text-[13px]">{t(item.titleKey)}</span>
                    {item.titleKey === "nav.incidents" && incidentCount > 0 && (
                      <Badge variant="destructive" className="ms-auto text-[10px]">
                        {incidentCount}
                      </Badge>
                    )}
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            );
          })}
          {showAdminItem && (
            <SidebarMenuItem>
              <SidebarMenuButton asChild isActive={location === "/admin" || location.startsWith("/admin")}>
                <Link href="/admin" data-testid="link-nav-admin">
                  <UserCog className="w-3.5 h-3.5" />
                  <span className="text-[13px]">{t("nav.admin")}</span>
                </Link>
              </SidebarMenuButton>
            </SidebarMenuItem>
          )}
        </div>
      </div>
      </div>
    </div>
  );
}

export function AppSidebar() {
  const [location] = useLocation();
  const { toast } = useToast();
  const { t, i18n } = useTranslation();
  const { isAdmin } = useAuth();
  const isRTL = i18n.language === "ar-SA" || document.documentElement.dir === "rtl";

  const getInitialExpanded = () => {
    const map: Record<string, boolean> = {};
    navGroups.forEach((g) => {
      const hasActive = g.items.some(
        (item) => location === item.url || (item.url !== "/" && item.url !== "#" && location.startsWith(item.url))
      );
      if (g.id === "main") {
        map[g.id] = true;
      } else {
        map[g.id] = hasActive;
      }
    });
    return map;
  };

  const [expanded, setExpanded] = useState<Record<string, boolean>>(getInitialExpanded);

  const toggleGroup = (id: string) => {
    setExpanded((prev) => ({ ...prev, [id]: !prev[id] }));
  };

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
      <SidebarHeader className="p-3 space-y-2">
        <div className="flex items-center justify-between">
          <Link href="/">
            <div className="flex items-center cursor-pointer" data-testid="link-home">
              <span className="text-sm font-bold tracking-[0.2em] cyber-shimmer-text" style={{ fontFamily: "'Oxanium', 'Orbitron', sans-serif" }}>{t("app.title")}</span>
            </div>
          </Link>
          <Button size="icon" variant="ghost" className="text-sidebar-foreground/60" data-testid="button-sidebar-search">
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
              {navGroups.map((group) => (
                <CollapsibleGroup
                  key={group.id}
                  group={group}
                  expanded={!!expanded[group.id]}
                  onToggle={() => toggleGroup(group.id)}
                  location={location}
                  t={t}
                  incidentCount={incidentCount}
                  isAdmin={isAdmin}
                />
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="p-3 space-y-1">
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
          <p className="text-[10px] text-sidebar-foreground/30 text-center py-1 font-serif tracking-wider">
            Infinity Platform v3.0 · {t("app.subtitle")}
          </p>
        </div>
      </SidebarFooter>
    </Sidebar>
  );
}

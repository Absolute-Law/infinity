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
  Puzzle,
  OctagonX,
  LayoutDashboard,
  ScrollText,
  ShieldCheck,
  AlertTriangle,
  Settings,
  UserCog,
  Sparkles,
  Brain,
  Terminal,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { useMutation, useQuery } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type { Incident } from "@shared/schema";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

interface NavItem {
  titleKey: string;
  url: string;
  icon: typeof Home;
}

const navItems: NavItem[] = [
  { titleKey: "nav.agent", url: "/", icon: Sparkles },
  { titleKey: "nav.home", url: "/home", icon: Home },
  { titleKey: "nav.apps", url: "/projects", icon: FolderOpen },
  { titleKey: "nav.published", url: "/published", icon: Globe },
  { titleKey: "nav.infinityEngine", url: "/infinity-engine", icon: Brain },
  { titleKey: "rag.title", url: "/knowledge-base", icon: BookOpen },
  { titleKey: "nav.inventions", url: "/inventions", icon: Lightbulb },
  { titleKey: "nav.integrations", url: "/integrations", icon: Puzzle },
  { titleKey: "nav.usage", url: "/usage", icon: BarChart3 },
  { titleKey: "nav.frameworks", url: "/frameworks", icon: Code2 },
  { titleKey: "nav.terminal", url: "/terminal", icon: Terminal },
  { titleKey: "nav.commandCenter", url: "/dashboard", icon: LayoutDashboard },
  { titleKey: "nav.auditLogs", url: "/audit-logs", icon: ScrollText },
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

  const isActive = (url: string) => {
    if (url === "/") return location === "/";
    return location === url || location.startsWith(url + "/");
  };

  return (
    <nav
      className="group/sidebar flex flex-col shrink-0 h-full border-e border-sidebar-border bg-sidebar transition-all duration-200 overflow-hidden"
      style={{ width: "60px" }}
      onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.width = "220px"; }}
      onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.width = "60px"; }}
      dir={isRTL ? "rtl" : "ltr"}
      data-testid="app-sidebar"
    >
      <div className="flex items-center h-12 px-4 border-b border-sidebar-border shrink-0">
        <Link href="/">
          <span
            className="text-xs font-bold tracking-[0.15em] cyber-shimmer-text whitespace-nowrap opacity-0 group-hover/sidebar:opacity-100 transition-opacity duration-200"
            style={{ fontFamily: "'Oxanium', 'Orbitron', sans-serif" }}
            data-testid="link-home"
          >
            INFINITY
          </span>
        </Link>
      </div>

      <div className="flex-1 overflow-y-auto overflow-x-hidden py-2 space-y-0.5 px-2">
        {navItems.map((item) => {
          const active = isActive(item.url);
          const urlSlug = item.url === "/" ? "agent" : item.url.replace("/", "");
          return (
            <Tooltip key={item.url} delayDuration={0}>
              <TooltipTrigger asChild>
                <Link href={item.url}>
                  <div
                    className={`flex items-center gap-3 px-3 py-2 rounded-md cursor-pointer transition-colors whitespace-nowrap ${
                      active
                        ? "bg-sidebar-accent text-sidebar-accent-foreground"
                        : "text-sidebar-foreground/60 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground"
                    }`}
                    data-testid={`link-nav-${urlSlug}`}
                  >
                    <item.icon className={`w-4 h-4 shrink-0 ${active ? "text-primary" : ""}`} />
                    <span className="text-[13px] font-medium opacity-0 group-hover/sidebar:opacity-100 transition-opacity duration-200 truncate">
                      {t(item.titleKey)}
                    </span>
                    {item.titleKey === "nav.incidents" && incidentCount > 0 && (
                      <Badge variant="destructive" className="ms-auto text-[10px] shrink-0">
                        {incidentCount}
                      </Badge>
                    )}
                  </div>
                </Link>
              </TooltipTrigger>
              <TooltipContent side={isRTL ? "left" : "right"} className="group-hover/sidebar:hidden">
                {t(item.titleKey)}
              </TooltipContent>
            </Tooltip>
          );
        })}

        {isAdmin && (
          <Tooltip delayDuration={0}>
            <TooltipTrigger asChild>
              <Link href="/admin">
                <div
                  className={`flex items-center gap-3 px-3 py-2 rounded-md cursor-pointer transition-colors whitespace-nowrap ${
                    isActive("/admin")
                      ? "bg-sidebar-accent text-sidebar-accent-foreground"
                      : "text-sidebar-foreground/60 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground"
                  }`}
                  data-testid="link-nav-admin"
                >
                  <UserCog className={`w-4 h-4 shrink-0 ${isActive("/admin") ? "text-primary" : ""}`} />
                  <span className="text-[13px] font-medium opacity-0 group-hover/sidebar:opacity-100 transition-opacity duration-200 truncate">
                    {t("nav.admin")}
                  </span>
                </div>
              </Link>
            </TooltipTrigger>
            <TooltipContent side={isRTL ? "left" : "right"} className="group-hover/sidebar:hidden">
              {t("nav.admin")}
            </TooltipContent>
          </Tooltip>
        )}
      </div>

      <div className="px-2 py-2 border-t border-sidebar-border shrink-0">
        <Tooltip delayDuration={0}>
          <TooltipTrigger asChild>
            <button
              className="flex items-center gap-3 px-3 py-2 rounded-md w-full text-sidebar-foreground/50 hover:bg-destructive/10 hover:text-destructive transition-colors whitespace-nowrap"
              onClick={() => emergencyStop.mutate()}
              disabled={emergencyStop.isPending}
              data-testid="button-emergency-stop"
            >
              <OctagonX className="w-4 h-4 shrink-0" />
              <span className="text-[13px] font-medium opacity-0 group-hover/sidebar:opacity-100 transition-opacity duration-200 truncate">
                {emergencyStop.isPending ? t("common.loading") : t("dashboard.emergencyStop")}
              </span>
            </button>
          </TooltipTrigger>
          <TooltipContent side={isRTL ? "left" : "right"} className="group-hover/sidebar:hidden">
            {t("dashboard.emergencyStop")}
          </TooltipContent>
        </Tooltip>
      </div>
    </nav>
  );
}

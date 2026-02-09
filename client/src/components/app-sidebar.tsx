import { useLocation, Link } from "wouter";
import {
  LayoutDashboard,
  ScrollText,
  ShieldCheck,
  Zap,
  OctagonX,
  AlertTriangle,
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
  { title: "Command Center", url: "/", icon: LayoutDashboard },
  { title: "Audit Logs", url: "/audit", icon: ScrollText },
  { title: "Policies", url: "/policies", icon: ShieldCheck },
  { title: "Incidents", url: "/incidents", icon: AlertTriangle },
];

export function AppSidebar() {
  const [location] = useLocation();
  const { toast } = useToast();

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
      toast({ title: "Emergency Stop", description: "All active tasks have been halted." });
    },
    onError: (err: Error) => {
      toast({ title: "Error", description: err.message, variant: "destructive" });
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
              <h1 className="text-sm font-bold tracking-wider font-mono">ICE</h1>
              <p className="text-[10px] text-muted-foreground leading-none">Intelligent Command Executor</p>
            </div>
          </div>
        </Link>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Navigation</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {navItems.map((item) => {
                const isActive = location === item.url || (item.url !== "/" && location.startsWith(item.url));
                return (
                  <SidebarMenuItem key={item.title}>
                    <SidebarMenuButton
                      asChild
                      isActive={isActive}
                    >
                      <Link href={item.url} data-testid={`link-nav-${item.title.toLowerCase().replace(/\s/g, "-")}`}>
                        <item.icon className="w-4 h-4" />
                        <span>{item.title}</span>
                        {item.title === "Incidents" && incidentCount > 0 && (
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
          <SidebarGroupLabel>System</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarMenuItem>
                <div className="px-2 py-1">
                  <div className="flex items-center gap-2 text-xs text-muted-foreground mb-1">
                    <div className="w-2 h-2 rounded-full bg-emerald-500" />
                    MANUAL_ONLY mode
                  </div>
                  <p className="text-[10px] text-muted-foreground">
                    All actions require explicit two-phase approval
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
          {emergencyStop.isPending ? "Stopping..." : "Emergency STOP"}
        </Button>
      </SidebarFooter>
    </Sidebar>
  );
}

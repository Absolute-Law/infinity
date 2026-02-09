import { useState } from "react";
import { Switch, Route } from "wouter";
import { useTranslation } from "react-i18next";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/app-sidebar";
import { ThemeProvider } from "@/components/theme-provider";
import { ThemeToggle } from "@/components/theme-toggle";
import { FloatingWidget } from "@/components/floating-widget";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Languages, Download } from "lucide-react";
import { setLocale } from "@/lib/i18n";
import { usePWA } from "@/hooks/use-pwa";
import NotFound from "@/pages/not-found";
import Dashboard from "@/pages/dashboard";
import TaskDetail from "@/pages/task-detail";
import AuditLogs from "@/pages/audit-logs";
import Policies from "@/pages/policies";
import Incidents from "@/pages/incidents";
import Settings from "@/pages/settings";
import VoiceConsole from "@/pages/voice-console";
import Authority from "@/pages/authority";
import Upgrades from "@/pages/upgrades";
import Memory from "@/pages/memory";
import AgentPage from "@/pages/agent";

function Router() {
  return (
    <Switch>
      <Route path="/" component={AgentPage} />
      <Route path="/dashboard" component={Dashboard} />
      <Route path="/task/:id" component={TaskDetail} />
      <Route path="/audit" component={AuditLogs} />
      <Route path="/policies" component={Policies} />
      <Route path="/incidents" component={Incidents} />
      <Route path="/settings" component={Settings} />
      <Route path="/voice" component={VoiceConsole} />
      <Route path="/authority" component={Authority} />
      <Route path="/upgrades" component={Upgrades} />
      <Route path="/memory" component={Memory} />
      <Route component={NotFound} />
    </Switch>
  );
}

function LanguageToggle() {
  const { i18n } = useTranslation();
  const isArabic = i18n.language === "ar-SA";

  const toggleLanguage = () => {
    const newLocale = isArabic ? "en-US" : "ar-SA";
    setLocale(newLocale);
  };

  return (
    <Button
      size="icon"
      variant="ghost"
      onClick={toggleLanguage}
      title={isArabic ? "English" : "العربية"}
      data-testid="button-language-toggle"
    >
      <Languages className="w-4 h-4" />
    </Button>
  );
}

function InstallButton() {
  const { t } = useTranslation();
  const { canInstall, isStandalone, install } = usePWA();

  if (isStandalone || !canInstall) return null;

  return (
    <Button
      size="sm"
      variant="outline"
      onClick={install}
      className="gap-1.5 text-xs"
      data-testid="button-install-pwa"
    >
      <Download className="w-3.5 h-3.5" />
      {t("pwa.install", "Install App")}
    </Button>
  );
}

function App() {
  const [showFloatingWidget, setShowFloatingWidget] = useState(true);
  const style = {
    "--sidebar-width": "16rem",
    "--sidebar-width-icon": "3rem",
  };

  return (
    <ThemeProvider>
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <SidebarProvider style={style as React.CSSProperties}>
            <div className="flex h-screen w-full">
              <AppSidebar />
              <div className="flex flex-col flex-1 min-w-0">
                <header className="flex items-center justify-between gap-2 px-3 py-2 border-b sticky top-0 z-50 bg-background/80 glass-effect">
                  <SidebarTrigger data-testid="button-sidebar-toggle" />
                  <div className="flex items-center gap-1">
                    <InstallButton />
                    <LanguageToggle />
                    <ThemeToggle />
                  </div>
                </header>
                <main className="flex-1 overflow-hidden">
                  <Router />
                </main>
              </div>
            </div>
          </SidebarProvider>
          <FloatingWidget
            visible={showFloatingWidget}
            onClose={() => setShowFloatingWidget(false)}
            onOpen={() => setShowFloatingWidget(true)}
          />
          <Toaster />
        </TooltipProvider>
      </QueryClientProvider>
    </ThemeProvider>
  );
}

export default App;

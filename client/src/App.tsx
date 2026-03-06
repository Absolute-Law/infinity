import { Switch, Route, useLocation, Link } from "wouter";
import { useTranslation } from "react-i18next";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/app-sidebar";
import { ThemeProvider } from "@/components/theme-provider";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Languages, Download, LogOut, Loader2, ArrowLeft, ArrowRight } from "lucide-react";
import { setLocale } from "@/lib/i18n";
import { usePWA } from "@/hooks/use-pwa";
import { useAuth } from "@/hooks/use-auth";
import { MiniLogo } from "@/components/mini-logo";
import LandingPage from "@/pages/landing";
import PendingApproval from "@/pages/pending-approval";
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
import Analytics from "@/pages/analytics";
import AIDashboard from "@/pages/ai-dashboard";
import ProjectsPage from "@/pages/projects";
import AgentPage from "@/pages/agent";
import ShowcasePage from "@/pages/showcase";
import AdminPage from "@/pages/admin";
import ScheduledTasksPage from "@/pages/scheduled-tasks";
import PluginsPage from "@/pages/plugins";
import PublishedPage from "@/pages/published";
import IntegrationsPage from "@/pages/integrations";
import UsagePage from "@/pages/usage";
import FrameworksPage from "@/pages/frameworks";
import BuilderPage from "@/pages/builder";
import HomePage from "@/pages/home";
import InfinityEnginePage from "@/pages/infinity-engine";
import TerminalPage from "@/pages/terminal";
import KnowledgeBasePage from "@/pages/knowledge-base";
import InventionsPage from "@/pages/inventions";

function Router() {
  return (
    <Switch>
      <Route path="/" component={HomePage} />
      <Route path="/agent" component={AgentPage} />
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
      <Route path="/analytics" component={Analytics} />
      <Route path="/ai-dashboard" component={AIDashboard} />
      <Route path="/projects" component={ProjectsPage} />
      <Route path="/showcase" component={ShowcasePage} />
      <Route path="/admin" component={AdminPage} />
      <Route path="/scheduled-tasks" component={ScheduledTasksPage} />
      <Route path="/plugins" component={PluginsPage} />
      <Route path="/published" component={PublishedPage} />
      <Route path="/integrations" component={IntegrationsPage} />
      <Route path="/usage" component={UsagePage} />
      <Route path="/frameworks" component={FrameworksPage} />
      <Route path="/builder" component={BuilderPage} />
      <Route path="/landing" component={LandingPage} />
      <Route path="/infinity-engine" component={InfinityEnginePage} />
      <Route path="/terminal" component={TerminalPage} />
      <Route path="/knowledge-base" component={KnowledgeBasePage} />
      <Route path="/inventions" component={InventionsPage} />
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
      variant="outline"
      size="sm"
      onClick={toggleLanguage}
      className="gap-1.5 text-xs font-semibold min-w-[70px]"
      data-testid="button-language-toggle"
    >
      <Languages className="w-3.5 h-3.5" />
      {isArabic ? "EN" : "عربي"}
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

function UserMenu() {
  const { user } = useAuth();
  if (!user) return null;

  const initials = [user.firstName?.[0], user.lastName?.[0]].filter(Boolean).join("").toUpperCase() || "U";

  return (
    <div className="flex items-center gap-2">
      <Avatar className="w-7 h-7">
        <AvatarImage src={user.profileImageUrl || undefined} alt={user.firstName || "User"} />
        <AvatarFallback className="text-[10px]">{initials}</AvatarFallback>
      </Avatar>
      <span className="text-xs font-medium hidden sm:inline max-w-[100px] truncate" data-testid="text-user-name">
        {user.firstName || user.email || "User"}
      </span>
      <Button
        size="icon"
        variant="ghost"
        asChild
        data-testid="button-logout"
      >
        <a href="/api/logout" title="Logout">
          <LogOut className="w-3.5 h-3.5" />
        </a>
      </Button>
    </div>
  );
}

function BackButton() {
  const [location, navigate] = useLocation();
  const { i18n } = useTranslation();
  const isRTL = i18n.language === "ar-SA";

  if (location === "/") return null;

  return (
    <Button
      size="icon"
      variant="ghost"
      onClick={() => navigate("/")}
      data-testid="button-back"
    >
      {isRTL ? <ArrowRight className="w-4 h-4" /> : <ArrowLeft className="w-4 h-4" />}
    </Button>
  );
}

function AuthenticatedApp() {
  const style = {
    "--sidebar-width": "16rem",
    "--sidebar-width-icon": "3rem",
  };

  return (
    <SidebarProvider defaultOpen={false} style={style as React.CSSProperties}>
      <div className="flex w-full" style={{ height: "100dvh" }}>
        <AppSidebar />
        <div className="flex flex-col flex-1 min-w-0">
          <header className="flex items-center justify-between gap-2 px-2 sm:px-3 py-1.5 border-b sticky top-0 z-50 bg-background" style={{ paddingTop: "max(0.375rem, env(safe-area-inset-top))" }}>
            <div className="flex items-center gap-1 sm:gap-1.5 min-w-0">
              <SidebarTrigger data-testid="button-sidebar-toggle" />
              <BackButton />
              <Link href="/" className="flex items-center gap-1.5 cursor-pointer min-w-0" data-testid="link-header-home">
                <MiniLogo size={24} />
                <span className="text-xs sm:text-sm font-bold tracking-[0.1em] sm:tracking-[0.15em] font-serif cyber-shimmer-text truncate" data-testid="text-header-logo">INFINITY</span>
              </Link>
            </div>
            <div className="flex items-center gap-0.5 sm:gap-1 shrink-0">
              <InstallButton />
              <LanguageToggle />
              <ThemeToggle />
              <UserMenu />
            </div>
          </header>
          <main className="flex-1 overflow-y-auto overflow-x-hidden">
            <Router />
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
}

function AppContent() {
  const { user, isLoading, isApproved, isPending, isRejected, needsCode } = useAuth();

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-background" style={{ minHeight: "100dvh" }}>
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
          <span className="text-sm text-muted-foreground">جارٍ التحميل...</span>
        </div>
      </div>
    );
  }

  if (!user) {
    return <LandingPage />;
  }

  if (!isApproved) {
    return (
      <PendingApproval
        status={user.status || "pending"}
        needsCode={needsCode}
        userName={user.firstName || user.email || "User"}
      />
    );
  }

  return <AuthenticatedApp />;
}

function App() {
  return (
    <ThemeProvider>
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <AppContent />
          <Toaster />
        </TooltipProvider>
      </QueryClientProvider>
    </ThemeProvider>
  );
}

export default App;

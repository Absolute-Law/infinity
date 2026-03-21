import { useTranslation } from "react-i18next";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider } from "@/components/theme-provider";
import { ThemeToggle } from "@/components/theme-toggle";
import { UICustomizationPanel } from "@/components/ui-customization-panel";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { AppSidebar } from "@/components/app-sidebar";
import {
  Languages,
  Download,
  LogOut,
  Loader2,
  Paintbrush,
} from "lucide-react";
import { lazy, Suspense, useState } from "react";
import { Route, Switch } from "wouter";
import { setLocale } from "@/lib/i18n";
import { useAuth } from "@/hooks/use-auth";
import { usePWA } from "@/hooks/use-pwa";

import LandingPage from "@/pages/landing";
import PendingApproval from "@/pages/pending-approval";
import AgentPage from "@/pages/agent";
import NotFound from "@/pages/not-found";

const HomePage = lazy(() => import("@/pages/home"));
const ProjectsPage = lazy(() => import("@/pages/projects"));
const BuilderPage = lazy(() => import("@/pages/builder"));
const InfinityEnginePage = lazy(() => import("@/pages/infinity-engine"));
const DashboardPage = lazy(() => import("@/pages/dashboard"));
const AnalyticsPage = lazy(() => import("@/pages/analytics"));
const TerminalPage = lazy(() => import("@/pages/terminal"));
const KnowledgeBasePage = lazy(() => import("@/pages/knowledge-base"));
const AIDashboardPage = lazy(() => import("@/pages/ai-dashboard"));
const MemoryPage = lazy(() => import("@/pages/memory"));
const InventionsPage = lazy(() => import("@/pages/inventions"));
const PluginsPage = lazy(() => import("@/pages/plugins"));
const IntegrationsPage = lazy(() => import("@/pages/integrations"));
const FrameworksPage = lazy(() => import("@/pages/frameworks"));
const PublishedPage = lazy(() => import("@/pages/published"));
const IncidentsPage = lazy(() => import("@/pages/incidents"));
const AuditLogsPage = lazy(() => import("@/pages/audit-logs"));
const UsagePage = lazy(() => import("@/pages/usage"));
const ScheduledTasksPage = lazy(() => import("@/pages/scheduled-tasks"));
const PoliciesPage = lazy(() => import("@/pages/policies"));
const SettingsPage = lazy(() => import("@/pages/settings"));
const AdminPage = lazy(() => import("@/pages/admin"));
const UpgradesPage = lazy(() => import("@/pages/upgrades"));
const AuthorityPage = lazy(() => import("@/pages/authority"));
const ShowcasePage = lazy(() => import("@/pages/showcase"));
const AppConverterPage = lazy(() => import("@/pages/app-converter"));

function LanguageToggle() {
  const { i18n } = useTranslation();
  const isArabic = i18n.language === "ar-SA";

  return (
    <Button
      variant="ghost"
      size="sm"
      onClick={() => setLocale(isArabic ? "en-US" : "ar-SA")}
      className="gap-1 text-[10px] font-semibold h-8 px-2"
      data-testid="button-language-toggle"
    >
      <Languages className="w-3 h-3" />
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
      variant="ghost"
      onClick={install}
      className="gap-1.5 text-xs h-8"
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

  const initials =
    [user.firstName?.[0], user.lastName?.[0]]
      .filter(Boolean)
      .join("")
      .toUpperCase() || "U";

  return (
    <div className="flex items-center gap-1.5">
      <Avatar className="w-6 h-6">
        <AvatarImage
          src={user.profileImageUrl || undefined}
          alt={user.firstName || "User"}
        />
        <AvatarFallback className="text-[9px]">{initials}</AvatarFallback>
      </Avatar>
      <Button
        size="icon"
        variant="ghost"
        asChild
        className="w-7 h-7"
        data-testid="button-logout"
      >
        <a href="/api/logout" title="Logout">
          <LogOut className="w-3 h-3" />
        </a>
      </Button>
    </div>
  );
}

function PageFallback() {
  return (
    <div className="flex items-center justify-center h-full">
      <Loader2 className="w-6 h-6 animate-spin text-primary" />
    </div>
  );
}

function AuthenticatedApp() {
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const { i18n } = useTranslation();
  const isRTL = i18n.language === "ar-SA" || document.documentElement.dir === "rtl";

  return (
    <div className="flex w-full" style={{ height: "100dvh" }} dir={isRTL ? "rtl" : "ltr"}>
      <AppSidebar />
      <main className="flex-1 flex flex-col min-w-0 bg-background overflow-hidden">
        <header className="h-11 flex items-center justify-end gap-1 px-3 border-b border-border shrink-0">
          <InstallButton />
          <LanguageToggle />
          <Button
            size="icon"
            variant="ghost"
            onClick={() => setCustomizeOpen(true)}
            className="w-8 h-8"
            data-testid="button-open-customization"
          >
            <Paintbrush className="w-3.5 h-3.5" />
          </Button>
          <ThemeToggle />
          <UserMenu />
        </header>
        <div className="flex-1 min-h-0 overflow-hidden">
          <Suspense fallback={<PageFallback />}>
            <Switch>
              <Route path="/" component={AgentPage} />
              <Route path="/home" component={HomePage} />
              <Route path="/agent" component={AgentPage} />
              <Route path="/projects" component={ProjectsPage} />
              <Route path="/builder" component={BuilderPage} />
              <Route path="/infinity-engine" component={InfinityEnginePage} />
              <Route path="/dashboard" component={DashboardPage} />
              <Route path="/analytics" component={AnalyticsPage} />
              <Route path="/terminal" component={TerminalPage} />
              <Route path="/knowledge-base" component={KnowledgeBasePage} />
              <Route path="/ai-dashboard" component={AIDashboardPage} />
              <Route path="/memory" component={MemoryPage} />
              <Route path="/inventions" component={InventionsPage} />
              <Route path="/plugins" component={PluginsPage} />
              <Route path="/integrations" component={IntegrationsPage} />
              <Route path="/frameworks" component={FrameworksPage} />
              <Route path="/published" component={PublishedPage} />
              <Route path="/incidents" component={IncidentsPage} />
              <Route path="/audit-logs" component={AuditLogsPage} />
              <Route path="/usage" component={UsagePage} />
              <Route path="/scheduled-tasks" component={ScheduledTasksPage} />
              <Route path="/policies" component={PoliciesPage} />
              <Route path="/settings" component={SettingsPage} />
              <Route path="/admin" component={AdminPage} />
              <Route path="/upgrades" component={UpgradesPage} />
              <Route path="/authority" component={AuthorityPage} />
              <Route path="/showcase" component={ShowcasePage} />
              <Route path="/app-converter" component={AppConverterPage} />
              <Route component={NotFound} />
            </Switch>
          </Suspense>
        </div>
      </main>
      <UICustomizationPanel
        open={customizeOpen}
        onClose={() => setCustomizeOpen(false)}
      />
    </div>
  );
}

function AppContent() {
  const { user, isLoading, isApproved, needsCode } = useAuth();

  if (isLoading) {
    return (
      <div className="flex items-center justify-center bg-background" style={{ minHeight: "100dvh" }}>
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
          <span className="text-sm text-muted-foreground">
            {"\u062C\u0627\u0631\u064D \u0627\u0644\u062A\u062D\u0645\u064A\u0644..."}
          </span>
        </div>
      </div>
    );
  }

  if (!user) return <LandingPage />;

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

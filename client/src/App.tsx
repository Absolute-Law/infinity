import { Switch, Route, Link } from "wouter";
import { useTranslation } from "react-i18next";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider } from "@/components/theme-provider";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Languages, Download, LogOut, Loader2 } from "lucide-react";
import { setLocale } from "@/lib/i18n";
import { usePWA } from "@/hooks/use-pwa";
import { useAuth } from "@/hooks/use-auth";

import LandingPage from "@/pages/landing";
import PendingApproval from "@/pages/pending-approval";
import DesktopPage from "@/pages/desktop";
import AdminPage from "@/pages/admin";

function Router() {
  return (
    <Switch>
      <Route path="/" component={DesktopPage} />
      <Route path="/admin" component={AdminPage} />
      <Route path="/landing" component={LandingPage} />
      <Route component={DesktopPage} />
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


function AuthenticatedApp() {
  return (
    <div className="flex flex-col w-full" style={{ height: "100dvh" }}>
      <header className="flex items-center justify-between gap-2 px-2 sm:px-3 py-1.5 border-b sticky top-0 z-50 bg-background" style={{ paddingTop: "max(0.375rem, env(safe-area-inset-top))" }}>
        <div className="flex items-center gap-1 sm:gap-1.5 min-w-0">
          <Link href="/" className="flex items-center cursor-pointer min-w-0" data-testid="link-header-home">
            <span className="text-sm sm:text-base font-bold tracking-[0.2em] sm:tracking-[0.25em] cyber-shimmer-text truncate" style={{ fontFamily: "'Oxanium', 'Orbitron', sans-serif", letterSpacing: "0.2em" }} data-testid="text-header-logo">INFINITY</span>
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

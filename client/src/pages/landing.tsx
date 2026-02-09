import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { WidgetAvatar } from "@/components/widget-avatar";
import {
  Terminal,
  Shield,
  Sparkles,
  Globe,
  Lock,
  ArrowRight,
  Cpu,
  Eye,
  FileCode,
  Search,
  Activity,
  Database,
  Code,
} from "lucide-react";

export default function LandingPage() {
  const { t } = useTranslation();

  return (
    <div className="min-h-screen bg-background">
      <nav className="fixed top-0 w-full z-50 border-b bg-background/80 glass-effect" data-testid="landing-nav">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-4 px-6 py-3">
          <div className="flex items-center gap-3">
            <div>
              <span className="text-lg font-bold tracking-tight">ICE</span>
              <span className="text-xs text-muted-foreground block leading-none">
                {t("app.subtitle", "Intelligent Command Executor")}
              </span>
            </div>
          </div>
          <Button asChild data-testid="button-login">
            <a href="/api/login">
              {t("auth.login", "Sign In")}
              <ArrowRight className="w-4 h-4" />
            </a>
          </Button>
        </div>
      </nav>

      <section className="pt-28 pb-20 px-6" data-testid="landing-hero">
        <div className="max-w-4xl mx-auto text-center space-y-8">
          <div className="flex justify-center">
            <WidgetAvatar state="processing" size={80} />
          </div>

          <div className="space-y-4">
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-serif font-bold leading-tight tracking-tight" data-testid="text-hero-title">
              {t("landing.heroTitle", "ICE Does Everything. Anything. Anytime. Anywhere.")}
            </h1>
            <p className="text-lg sm:text-xl text-muted-foreground leading-relaxed max-w-2xl mx-auto">
              {t("landing.heroDesc", "ICE is an omnipotent AI entity with 24 tools, all programming languages, web access, database control, and code execution — it builds, creates, and delivers anything you imagine. Zero limits. Zero cost.")}
            </p>
          </div>

          <div className="flex flex-wrap justify-center gap-3">
            <Button size="lg" asChild data-testid="button-get-started">
              <a href="/api/login">
                {t("landing.getStarted", "Get Started")}
                <ArrowRight className="w-4 h-4" />
              </a>
            </Button>
          </div>

          <div className="flex flex-wrap justify-center gap-6 pt-2 text-sm text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-primary" />
              {t("landing.secure", "Secure & Private")}
            </span>
            <span className="flex items-center gap-1.5">
              <Globe className="w-3.5 h-3.5 text-primary" />
              {t("landing.bilingual", "Arabic & English")}
            </span>
            <span className="flex items-center gap-1.5">
              <Activity className="w-3.5 h-3.5 text-primary" />
              {t("landing.realtime", "Real-time Execution")}
            </span>
          </div>

          <div className="pt-8 grid grid-cols-5 gap-3 max-w-md mx-auto">
            {[
              { icon: Terminal, label: "Shell" },
              { icon: Code, label: "Code" },
              { icon: Globe, label: "Web" },
              { icon: Database, label: "Database" },
              { icon: Cpu, label: "System" },
            ].map((tool) => (
              <div key={tool.label} className="flex flex-col items-center gap-1.5 group" data-testid={`tool-badge-${tool.label.toLowerCase()}`}>
                <div className="w-11 h-11 rounded-md bg-muted flex items-center justify-center transition-colors group-hover:bg-primary/10">
                  <tool.icon className="w-5 h-5 text-muted-foreground group-hover:text-primary transition-colors" />
                </div>
                <span className="text-[10px] text-muted-foreground font-medium">{tool.label}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="py-16 px-6 border-t" data-testid="landing-features">
        <div className="max-w-5xl mx-auto">
          <h2 className="text-2xl font-serif font-bold text-center mb-10">
            {t("landing.featuresTitle", "Unlimited Power. Zero Cost.")}
          </h2>
          <div className="grid md:grid-cols-3 gap-6">
            <Card className="p-6 space-y-3">
              <div className="w-10 h-10 rounded-md bg-primary/10 flex items-center justify-center">
                <Terminal className="w-5 h-5 text-primary" />
              </div>
              <h3 className="font-semibold">
                {t("landing.feature1Title", "24 Omnipotent Tools")}
              </h3>
              <p className="text-sm text-muted-foreground">
                {t("landing.feature1Desc", "Shell, files, code execution, web access, database, project building — ICE has total system control across all languages.")}
              </p>
            </Card>
            <Card className="p-6 space-y-3">
              <div className="w-10 h-10 rounded-md bg-primary/10 flex items-center justify-center">
                <Shield className="w-5 h-5 text-primary" />
              </div>
              <h3 className="font-semibold">
                {t("landing.feature2Title", "Two-Phase Approval")}
              </h3>
              <p className="text-sm text-muted-foreground">
                {t("landing.feature2Desc", "Every action goes through plan review and execution approval with cryptographic signing and audit trails.")}
              </p>
            </Card>
            <Card className="p-6 space-y-3">
              <div className="w-10 h-10 rounded-md bg-primary/10 flex items-center justify-center">
                <Sparkles className="w-5 h-5 text-primary" />
              </div>
              <h3 className="font-semibold">
                {t("landing.feature3Title", "Auto Model Selection")}
              </h3>
              <p className="text-sm text-muted-foreground">
                {t("landing.feature3Desc", "ICE automatically picks the best AI model for each task — coding, vision, or general intelligence.")}
              </p>
            </Card>
          </div>
        </div>
      </section>

      <footer className="border-t py-8 px-6">
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-4 text-sm text-muted-foreground">
          <div className="flex flex-col gap-1">
            <span>ICE - Does Everything. Anything. Anytime. Anywhere.</span>
            <span className="text-xs text-muted-foreground/60">Owned by Absolute</span>
            <span className="text-xs text-muted-foreground/60">
              <a href="https://absoluteksa.com" target="_blank" rel="noopener noreferrer" className="hover:text-muted-foreground transition-colors" data-testid="link-website">absoluteksa.com</a>
              {" | "}
              <a href="mailto:office@absoluteksa.com" className="hover:text-muted-foreground transition-colors" data-testid="link-email">office@absoluteksa.com</a>
            </span>
          </div>
          <span>{t("landing.allRights", "All rights reserved")} {new Date().getFullYear()}</span>
        </div>
      </footer>
    </div>
  );
}

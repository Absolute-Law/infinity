import { useTranslation } from "react-i18next";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  ArrowRight,
  Languages,
  Terminal,
  Shield,
  Cpu,
  Code2,
  Database,
  Bot,
} from "lucide-react";

const FEATURES = [
  { icon: Terminal, key: "feature1" },
  { icon: Shield, key: "feature2" },
  { icon: Cpu, key: "feature3" },
  { icon: Code2, key: "feature4" },
  { icon: Database, key: "feature5" },
  { icon: Bot, key: "feature6" },
];

function FeatureCard({ icon: Icon, title, desc }: { icon: typeof Terminal; title: string; desc: string }) {
  return (
    <div
      className="p-5 rounded-md transition-all"
      style={{
        background: "rgba(255, 255, 255, 0.02)",
        border: "1px solid rgba(255, 255, 255, 0.06)",
      }}
      data-testid="card-feature"
    >
      <div className="flex items-start gap-3">
        <div
          className="shrink-0 w-9 h-9 rounded-md flex items-center justify-center"
          style={{
            background: "rgba(210, 185, 110, 0.08)",
            border: "1px solid rgba(210, 185, 110, 0.12)",
          }}
        >
          <Icon className="w-4 h-4" style={{ color: "rgba(210, 185, 110, 0.8)" }} />
        </div>
        <div className="min-w-0">
          <h3 className="text-sm font-semibold mb-1 text-white/90">{title}</h3>
          <p className="text-xs leading-relaxed text-white/40">{desc}</p>
        </div>
      </div>
    </div>
  );
}

export default function LandingPage() {
  const { t, i18n } = useTranslation();
  const [scrolled, setScrolled] = useState(false);

  const toggleLang = () => {
    const next = i18n.language === "ar-SA" ? "en-US" : "ar-SA";
    i18n.changeLanguage(next);
    document.documentElement.dir = next === "ar-SA" ? "rtl" : "ltr";
    document.documentElement.lang = next;
  };

  useEffect(() => {
    const el = document.getElementById("landing-scroll");
    if (!el) return;
    const handler = () => setScrolled(el.scrollTop > 40);
    el.addEventListener("scroll", handler, { passive: true });
    return () => el.removeEventListener("scroll", handler);
  }, []);

  const stats = [
    { value: "28+", label: t("landing.statTools", "AI Tools") },
    { value: "21", label: t("landing.statModels", "Free Models") },
    { value: "14", label: t("landing.statTemplates", "Templates") },
    { value: "$0", label: t("landing.statCost", "API Cost") },
  ];

  return (
    <div
      id="landing-scroll"
      className="relative overflow-y-auto overflow-x-hidden"
      style={{
        height: "100dvh",
        background: "#050505",
      }}
    >

      <nav
        className="fixed top-0 w-full z-50 transition-all duration-300"
        style={{
          background: scrolled ? "rgba(5, 5, 5, 0.95)" : "transparent",
          backdropFilter: scrolled ? "blur(16px)" : "none",
          borderBottom: scrolled ? "1px solid rgba(210, 185, 110, 0.06)" : "1px solid transparent",
        }}
        data-testid="landing-nav"
      >
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-4 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <span className="text-xl font-bold" style={{ color: "rgba(210, 185, 110, 0.9)" }}>&#8734;</span>
            <span className="text-sm font-bold tracking-[0.15em] uppercase gold-shimmer-text">Infinity</span>
          </div>
          <div className="flex items-center flex-wrap gap-2">
            <Button
              variant="ghost"
              size="icon"
              onClick={toggleLang}
              className="text-white/40"
              data-testid="button-lang-toggle"
            >
              <Languages className="w-4 h-4" />
            </Button>
            <Button
              variant="outline"
              className="rounded-full text-white/80"
              style={{
                borderColor: "rgba(210, 185, 110, 0.2)",
                background: "rgba(210, 185, 110, 0.05)",
              }}
              asChild
              data-testid="button-login"
            >
              <a href="/api/login">
                {t("auth.login", "Sign In")}
                <ArrowRight className="w-4 h-4" />
              </a>
            </Button>
          </div>
        </div>
      </nav>

      <section className="relative z-10 flex flex-col items-center justify-center px-6" style={{ minHeight: "100dvh" }} data-testid="landing-hero">
        <div className="text-center space-y-6 max-w-xl">
          <h1
            className="text-4xl sm:text-6xl font-black tracking-tight gold-shimmer-text"
            data-testid="text-hero-title"
            style={{ lineHeight: "1.1" }}
          >
            INFINITY
          </h1>

          <p
            className="text-xs sm:text-sm font-medium tracking-[0.25em] uppercase text-white/35"
            data-testid="text-hero-subtitle"
          >
            {t("app.subtitle", "Infinite . Control . Everywhere")}
          </p>

          <p className="text-sm text-white/30 max-w-sm mx-auto leading-relaxed">
            {t("landing.tagline", "Does Everything. Anything. Anytime. Anywhere.")}
          </p>

          <div className="pt-4" data-testid="hero-actions">
            <Button
              size="lg"
              className="rounded-full px-10 font-semibold"
              style={{
                background: "linear-gradient(135deg, hsl(43 80% 45%), hsl(38 70% 38%))",
                color: "#fff",
                boxShadow: "0 0 25px rgba(210, 185, 110, 0.15)",
              }}
              asChild
              data-testid="button-get-started"
            >
              <a href="/api/login">
                {t("landing.getStarted", "Get Started")}
                <ArrowRight className="w-4 h-4" />
              </a>
            </Button>
          </div>
        </div>
      </section>

      <section className="relative z-10 py-16 px-6" data-testid="landing-stats">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 max-w-2xl mx-auto">
          {stats.map((s, i) => (
            <div key={i} className="text-center p-4" data-testid={`stat-${i}`}>
              <div className="text-2xl sm:text-3xl font-black gold-shimmer-text">{s.value}</div>
              <div className="text-[10px] text-white/30 mt-1 uppercase tracking-[0.2em]">{s.label}</div>
            </div>
          ))}
        </div>
      </section>

      <section className="relative z-10 py-16 px-6" data-testid="landing-features">
        <div className="max-w-4xl mx-auto">
          <div className="text-center mb-10">
            <h2 className="text-xl sm:text-2xl font-bold text-white/85 mb-2">
              {t("landing.featuresTitle", "Unlimited Power. Zero Cost.")}
            </h2>
            <p className="text-xs text-white/30 max-w-md mx-auto">
              {t("landing.featuresSubtitle", "Everything you need to build, execute, and manage complex projects.")}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {FEATURES.map((f) => (
              <FeatureCard
                key={f.key}
                icon={f.icon}
                title={t(`landing.${f.key}Title`)}
                desc={t(`landing.${f.key}Desc`)}
              />
            ))}
          </div>
        </div>
      </section>

      <section className="relative z-10 py-20 px-6" data-testid="landing-cta">
        <div className="max-w-md mx-auto text-center">
          <h2 className="text-xl sm:text-2xl font-bold text-white/85 mb-3">
            {t("landing.ctaTitle", "Start Building Now")}
          </h2>
          <p className="text-xs text-white/30 mb-6 leading-relaxed">
            {t("landing.ctaDesc", "Sign in to access the full power of Infinity — real AI, real tools, real results.")}
          </p>
          <Button
            size="lg"
            className="rounded-full px-10 font-semibold"
            style={{
              background: "linear-gradient(135deg, hsl(43 80% 45%), hsl(38 70% 38%))",
              color: "#fff",
              boxShadow: "0 0 25px rgba(210, 185, 110, 0.15)",
            }}
            asChild
            data-testid="button-cta-start"
          >
            <a href="/api/login">
              {t("landing.getStarted", "Get Started")}
              <ArrowRight className="w-4 h-4" />
            </a>
          </Button>
        </div>
      </section>

      <footer className="relative z-10 py-6 px-6" style={{ borderTop: "1px solid rgba(255, 255, 255, 0.04)" }} data-testid="landing-footer">
        <div className="max-w-5xl mx-auto flex flex-wrap items-end justify-between gap-4 text-[10px] text-white/20">
          <div className="flex flex-col gap-0.5">
            <span style={{ color: "rgba(210, 185, 110, 0.45)" }} className="font-medium">Owned by Absolute</span>
            <span>
              <a href="https://absoluteksa.com" target="_blank" rel="noopener noreferrer" className="hover:text-white/30 transition-colors" data-testid="link-website">absoluteksa.com</a>
              {" | "}
              <a href="mailto:office@absoluteksa.com" className="hover:text-white/30 transition-colors" data-testid="link-email">office@absoluteksa.com</a>
            </span>
          </div>
          <span>{t("landing.allRights", "All rights reserved")} {new Date().getFullYear()}</span>
        </div>
      </footer>
    </div>
  );
}

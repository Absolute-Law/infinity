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
  Sparkles,
} from "lucide-react";

const FEATURES = [
  { icon: Terminal, key: "feature1" },
  { icon: Shield, key: "feature2" },
  { icon: Cpu, key: "feature3" },
  { icon: Code2, key: "feature4" },
  { icon: Database, key: "feature5" },
  { icon: Sparkles, key: "feature6" },
];

function computeProviderStats(models: Array<{ provider: string }>): Array<{ name: string; count: number }> {
  const counts: Record<string, number> = {};
  for (const m of models) {
    if (m.provider === "Local") continue;
    counts[m.provider] = (counts[m.provider] || 0) + 1;
  }
  return Object.entries(counts)
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count);
}

export default function LandingPage() {
  const { t, i18n } = useTranslation();
  const [providerStats, setProviderStats] = useState<Array<{ name: string; count: number }>>([]);
  const [totalModels, setTotalModels] = useState(0);
  const [totalProviders, setTotalProviders] = useState(0);

  useEffect(() => {
    fetch("/api/agent/models")
      .then(r => { if (!r.ok) throw new Error(); return r.json(); })
      .then((models: Array<{ provider: string }>) => {
        const nonLocal = models.filter(m => m.provider !== "Local");
        setTotalModels(nonLocal.length);
        const stats = computeProviderStats(models);
        setProviderStats(stats);
        setTotalProviders(stats.length);
      })
      .catch(() => {});
  }, []);

  const toggleLang = () => {
    const next = i18n.language === "ar-SA" ? "en-US" : "ar-SA";
    i18n.changeLanguage(next);
    document.documentElement.dir = next === "ar-SA" ? "rtl" : "ltr";
    document.documentElement.lang = next;
  };

  const stats = [
    { value: "32+", label: t("landing.statTools", "AI Tools") },
    { value: `${totalModels}+`, label: t("landing.statModels", "Free Models") },
    { value: `${totalProviders}+`, label: t("landing.statProviders", "AI Providers") },
    { value: "$0", label: t("landing.statCost", "API Cost") },
  ];

  return (
    <div className="min-h-screen bg-background text-foreground overflow-x-hidden" style={{ scrollBehavior: "smooth" }}>
      <nav className="sticky top-0 z-50 border-b border-border bg-background/80 backdrop-blur-sm" data-testid="landing-nav">
        <div className="max-w-6xl mx-auto flex items-center justify-between px-4 sm:px-8 py-3">
          <span className="text-sm font-bold tracking-[0.2em] uppercase text-primary" style={{ fontFamily: "'Oxanium', 'Orbitron', sans-serif" }}>INFINITY</span>
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="icon" onClick={toggleLang} data-testid="button-lang-toggle">
              <Languages className="w-4 h-4" />
            </Button>
            <Button className="rounded-full" asChild data-testid="button-login">
              <a href="/api/login">
                {t("auth.login", "Sign In")}
                <ArrowRight className="w-4 h-4 ms-1" />
              </a>
            </Button>
          </div>
        </div>
      </nav>

      <section className="flex flex-col items-center justify-center px-4 sm:px-8 py-24 sm:py-32" data-testid="landing-hero">
        <div className="text-center space-y-6 max-w-3xl">
          <h1 className="text-4xl sm:text-5xl md:text-6xl font-black tracking-tight text-foreground" data-testid="text-hero-title">
            INFINITY PLATFORM
          </h1>
          <p className="text-xs sm:text-sm tracking-[0.2em] uppercase text-muted-foreground" data-testid="text-hero-subtitle">
            {t("app.subtitle", "Infinite . Control . Everywhere")}
          </p>
          <p className="text-sm sm:text-base text-muted-foreground max-w-xl mx-auto">
            {t("landing.tagline", "Does Everything. Anything. Anytime. Anywhere.")}
          </p>
          <div className="flex items-center justify-center gap-3 flex-wrap" data-testid="hero-model-badges">
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full text-sm font-semibold bg-primary/10 border border-primary/20 text-primary">
              <Cpu className="w-4 h-4" />
              {totalModels}+ {t("landing.freeModels", "Free AI Models")}
            </div>
          </div>
          <div className="pt-4" data-testid="hero-actions">
            <Button size="lg" className="rounded-full" asChild data-testid="button-get-started">
              <a href="/api/login">
                {t("landing.getStarted", "Get Started")}
                <ArrowRight className="w-5 h-5 ms-1" />
              </a>
            </Button>
          </div>
        </div>
      </section>

      <section className="py-12 sm:py-20 px-4 sm:px-8" data-testid="landing-stats">
        <div className="max-w-4xl mx-auto grid grid-cols-2 sm:grid-cols-4 gap-4">
          {stats.map((s, i) => (
            <div key={i} className="text-center p-6 rounded-lg border border-border bg-card" data-testid={`stat-${i}`}>
              <div className="text-2xl sm:text-3xl font-black text-foreground mb-1">{s.value}</div>
              <div className="text-[10px] text-muted-foreground uppercase tracking-[0.15em]">{s.label}</div>
            </div>
          ))}
        </div>
      </section>

      <section className="py-12 sm:py-20 px-4 sm:px-8" data-testid="landing-providers">
        <div className="max-w-4xl mx-auto">
          <h3 className="text-center text-xs font-medium text-muted-foreground uppercase tracking-[0.2em] mb-8">
            {t("landing.poweredBy", "Powered by Leading AI Providers")}
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {providerStats.map((p) => (
              <div key={p.name} className="text-center p-4 rounded-lg border border-border bg-card" data-testid={`provider-card-${p.name}`}>
                <div className="text-xl font-black text-primary mb-1">{p.count}</div>
                <div className="text-xs text-muted-foreground">{p.name}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="py-16 sm:py-24 px-4 sm:px-8" data-testid="landing-features">
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-2xl sm:text-3xl font-black text-foreground mb-3">
              {t("landing.featuresTitle", "Unlimited Power. Zero Cost.")}
            </h2>
            <p className="text-sm text-muted-foreground max-w-xl mx-auto">
              {t("landing.featuresSubtitle", "Everything you need to build, execute, and manage complex projects.")}
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {FEATURES.map((f) => (
              <div key={f.key} className="p-6 rounded-lg border border-border bg-card" data-testid={`card-feature-${f.key}`}>
                <div className="w-10 h-10 rounded-lg flex items-center justify-center mb-4 bg-primary/10 border border-primary/20">
                  <f.icon className="w-5 h-5 text-primary" />
                </div>
                <h3 className="text-base font-bold mb-2 text-foreground">{t(`landing.${f.key}Title`)}</h3>
                <p className="text-sm text-muted-foreground">{t(`landing.${f.key}Desc`)}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="py-16 sm:py-24 px-4 sm:px-8 text-center" data-testid="landing-cta">
        <div className="max-w-2xl mx-auto">
          <h2 className="text-2xl sm:text-3xl font-black text-foreground mb-4">
            {t("landing.allInOneTitle", "All-in-One Platform")}
          </h2>
          <p className="text-sm text-muted-foreground mb-8">
            {t("landing.allInOneDesc", "One engine to handle everything your project needs.")}
          </p>
          <Button size="lg" className="rounded-full" asChild>
            <a href="/api/login">
              {t("landing.getStarted", "Get Started")}
              <ArrowRight className="w-5 h-5 ms-1" />
            </a>
          </Button>
        </div>
      </section>

      <footer className="border-t border-border py-6 px-4 text-center">
        <p className="text-xs text-muted-foreground">Infinity Platform v3.0</p>
      </footer>
    </div>
  );
}

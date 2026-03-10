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

const CAPABILITY_KEYS = [
  "landing.capCode", "landing.capAutomation", "landing.capUI", "landing.capBackend",
  "landing.capDatabase", "landing.capDeploy", "landing.capAI", "landing.capMore",
];

const TEMPLATE_CATEGORIES = [
  { id: "all", labelKey: "landing.catAll" },
  { id: "ai-apps", labelKey: "landing.catAIApps" },
  { id: "web-apps", labelKey: "landing.catWebApps" },
  { id: "apis", labelKey: "landing.catAPIs" },
  { id: "bots", labelKey: "landing.catBots" },
  { id: "tools", labelKey: "landing.catTools" },
];

const TEMPLATES = [
  { nameKey: "landing.tplVibeOps", categoryId: "tools", categoryKey: "landing.catTools", gradient: "linear-gradient(135deg, hsl(43 85% 52%), hsl(30 80% 40%))" },
  { nameKey: "landing.tplAIResearch", categoryId: "ai-apps", categoryKey: "landing.catAIApps", gradient: "linear-gradient(135deg, hsl(43 75% 30%), hsl(28 60% 25%))" },
  { nameKey: "landing.tplSaaSDashboard", categoryId: "web-apps", categoryKey: "landing.catWebApps", gradient: "linear-gradient(135deg, hsl(38 65% 30%), hsl(43 75% 25%))" },
  { nameKey: "landing.tplRESTAPI", categoryId: "apis", categoryKey: "landing.catAPIs", gradient: "linear-gradient(135deg, hsl(33 70% 25%), hsl(38 65% 30%))" },
  { nameKey: "landing.tplDiscordBot", categoryId: "bots", categoryKey: "landing.catBots", gradient: "linear-gradient(135deg, hsl(28 60% 30%), hsl(20 55% 25%))" },
  { nameKey: "landing.tplCodeGenerator", categoryId: "tools", categoryKey: "landing.catTools", gradient: "linear-gradient(135deg, hsl(43 75% 25%), hsl(38 65% 35%))" },
  { nameKey: "landing.tplChatApp", categoryId: "ai-apps", categoryKey: "landing.catAIApps", gradient: "linear-gradient(135deg, hsl(45 80% 30%), hsl(43 75% 25%))" },
];

const CODE_FLOATS = [
  { textKey: "landing.codeFloat1", top: "18%", left: "8%", delay: "0s", testId: "code-float-1" },
  { textKey: "landing.codeFloat2", top: "72%", right: "6%", delay: "2s", testId: "code-float-2" },
  { textKey: "landing.codeFloat3", top: "35%", right: "12%", delay: "4s", testId: "code-float-3" },
];

export default function LandingPage() {
  const { t, i18n } = useTranslation();
  const [scrolled, setScrolled] = useState(false);
  const [activeCategory, setActiveCategory] = useState("all");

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
    { value: "32+", label: t("landing.statTools", "AI Tools") },
    { value: "32", label: t("landing.statModels", "Free Models") },
    { value: "5", label: t("landing.statProviders", "AI Providers") },
    { value: "$0", label: t("landing.statCost", "API Cost") },
  ];

  const filteredTemplates = activeCategory === "all"
    ? TEMPLATES
    : TEMPLATES.filter((tmpl) => tmpl.categoryId === activeCategory);

  return (
    <div
      id="landing-scroll"
      className="relative min-h-full overflow-x-hidden"
      style={{
        background: "#030303",
        scrollBehavior: "smooth",
      }}
    >
      <style>{`
        @keyframes orb-float-1 {
          0%, 100% { transform: translate(0, 0) scale(1); }
          25% { transform: translate(80px, -120px) scale(1.1); }
          50% { transform: translate(-60px, -200px) scale(0.95); }
          75% { transform: translate(100px, -80px) scale(1.05); }
        }
        @keyframes orb-float-2 {
          0%, 100% { transform: translate(0, 0) scale(1); }
          25% { transform: translate(-100px, 80px) scale(1.15); }
          50% { transform: translate(120px, 150px) scale(0.9); }
          75% { transform: translate(-80px, -60px) scale(1.08); }
        }
        @keyframes orb-float-3 {
          0%, 100% { transform: translate(0, 0) scale(1); }
          33% { transform: translate(150px, -100px) scale(1.1); }
          66% { transform: translate(-100px, 80px) scale(0.95); }
        }
        @keyframes hero-pulse {
          0%, 100% { opacity: 0.4; }
          50% { opacity: 0.7; }
        }
        @keyframes title-glow {
          0%, 100% { text-shadow: 0 0 40px rgba(212, 175, 55, 0.15); }
          50% { text-shadow: 0 0 80px rgba(212, 175, 55, 0.3), 0 0 120px rgba(212, 175, 55, 0.1); }
        }
        @keyframes subtitle-fade-in {
          0% { opacity: 0; transform: translateY(12px); }
          100% { opacity: 1; transform: translateY(0); }
        }
        @keyframes code-float-anim {
          0%, 100% { transform: translateY(0px) translateX(0px); }
          33% { transform: translateY(-8px) translateX(4px); }
          66% { transform: translateY(4px) translateX(-6px); }
        }
      `}</style>

      <div
        className="fixed inset-0 pointer-events-none"
        style={{ zIndex: 0 }}
      >
        <div
          style={{
            position: "absolute",
            top: "-20%",
            left: "-10%",
            width: "600px",
            height: "600px",
            borderRadius: "50%",
            background: "radial-gradient(circle, rgba(212, 175, 55, 0.12) 0%, transparent 70%)",
            animation: "orb-float-1 25s ease-in-out infinite",
            filter: "blur(80px)",
          }}
        />
        <div
          style={{
            position: "absolute",
            top: "30%",
            right: "-15%",
            width: "500px",
            height: "500px",
            borderRadius: "50%",
            background: "radial-gradient(circle, rgba(180, 130, 40, 0.1) 0%, transparent 70%)",
            animation: "orb-float-2 30s ease-in-out infinite",
            filter: "blur(80px)",
          }}
        />
        <div
          style={{
            position: "absolute",
            bottom: "10%",
            left: "20%",
            width: "450px",
            height: "450px",
            borderRadius: "50%",
            background: "radial-gradient(circle, rgba(212, 175, 55, 0.08) 0%, transparent 70%)",
            animation: "orb-float-3 22s ease-in-out infinite",
            filter: "blur(80px)",
          }}
        />
      </div>

      <nav
        className="fixed top-0 w-full z-50 transition-all duration-300"
        style={{
          background: scrolled ? "rgba(3, 3, 3, 0.92)" : "transparent",
          backdropFilter: scrolled ? "blur(20px)" : "none",
          WebkitBackdropFilter: scrolled ? "blur(20px)" : "none",
          borderBottom: scrolled ? "1px solid rgba(212, 175, 55, 0.06)" : "1px solid transparent",
        }}
        data-testid="landing-nav"
      >
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-3 px-4 sm:px-8 py-3 sm:py-5">
          <div className="flex items-center min-w-0">
            <span className="text-sm sm:text-base font-bold tracking-[0.2em] sm:tracking-[0.25em] uppercase cyber-shimmer-text truncate" style={{ fontFamily: "'Oxanium', 'Orbitron', sans-serif" }}>INFINITY</span>
          </div>
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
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
              className="rounded-full text-white font-semibold"
              style={{
                background: "linear-gradient(135deg, rgba(212, 175, 55, 0.9), rgba(180, 130, 40, 0.8))",
                border: "1px solid rgba(212, 175, 55, 0.3)",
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

      <section
        className="relative z-10 flex flex-col items-center justify-center px-4 sm:px-8"
        style={{ minHeight: "100dvh" }}
        data-testid="landing-hero"
      >
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            backgroundImage: "radial-gradient(circle, rgba(212, 175, 55, 0.08) 1px, transparent 1px)",
            backgroundSize: "40px 40px",
            zIndex: 1,
          }}
        />

        <div
          className="absolute inset-0 flex items-center justify-center pointer-events-none"
          style={{ zIndex: 0 }}
        >
          <div
            style={{
              width: "900px",
              height: "900px",
              borderRadius: "50%",
              background: "radial-gradient(circle, rgba(212, 175, 55, 0.08) 0%, rgba(212, 175, 55, 0.02) 40%, transparent 70%)",
              animation: "hero-pulse 6s ease-in-out infinite",
            }}
          />
        </div>

        {CODE_FLOATS.map((cf) => (
          <div
            key={cf.testId}
            data-testid={cf.testId}
            className="absolute pointer-events-none select-none"
            style={{
              fontFamily: "var(--font-mono)",
              fontSize: "13px",
              color: "rgba(212, 175, 55, 0.1)",
              top: cf.top,
              left: cf.left,
              right: cf.right,
              animation: `code-float-anim 8s ease-in-out infinite`,
              animationDelay: cf.delay,
              zIndex: 2,
            }}
          >
            {t(cf.textKey)}
          </div>
        ))}

        <div className="relative z-10 text-center space-y-6 sm:space-y-10 max-w-5xl w-full">
          <h1
            className="text-4xl sm:text-6xl md:text-7xl lg:text-8xl font-black tracking-tight cyber-shimmer-text"
            data-testid="text-hero-title"
            style={{
              lineHeight: "1.05",
              animation: "title-glow 4s ease-in-out infinite",
            }}
          >
            INFINITY PLATFORM
          </h1>

          <p
            className="text-xs sm:text-sm md:text-base font-medium tracking-[0.15em] sm:tracking-[0.3em] uppercase text-white/35"
            data-testid="text-hero-subtitle"
            style={{
              animation: "subtitle-fade-in 1.2s ease-out both",
              animationDelay: "0.3s",
            }}
          >
            {t("app.subtitle", "Infinite . Control . Everywhere")}
          </p>

          <p className="text-sm sm:text-base md:text-lg text-white/30 max-w-2xl mx-auto leading-relaxed px-2">
            {t("landing.tagline", "Does Everything. Anything. Anytime. Anywhere.")}
          </p>

          <div className="pt-4 sm:pt-8 flex flex-col sm:flex-row items-center justify-center gap-4" data-testid="hero-actions">
            <Button
              size="lg"
              className="rounded-full font-semibold text-base"
              style={{
                background: "linear-gradient(135deg, rgba(212, 175, 55, 0.95), rgba(180, 130, 40, 0.85))",
                color: "#fff",
                boxShadow: "0 0 50px rgba(212, 175, 55, 0.25), 0 0 100px rgba(212, 175, 55, 0.1)",
                paddingLeft: "3.5rem",
                paddingRight: "3.5rem",
              }}
              asChild
              data-testid="button-get-started"
            >
              <a href="/api/login">
                {t("landing.getStarted", "Get Started")}
                <ArrowRight className="w-5 h-5" />
              </a>
            </Button>
          </div>
        </div>
      </section>

      <section className="relative z-10 py-16 sm:py-28 px-4 sm:px-8" data-testid="landing-stats">
        <div
          className="max-w-6xl mx-auto grid grid-cols-2 sm:flex sm:flex-wrap items-center justify-center"
          style={{
            background: "rgba(255, 255, 255, 0.02)",
            border: "1px solid rgba(255, 255, 255, 0.05)",
            borderRadius: "0.375rem",
            backdropFilter: "blur(16px)",
            WebkitBackdropFilter: "blur(16px)",
          }}
        >
          {stats.map((s, i) => (
            <div
              key={i}
              className="flex-1 min-w-0 text-center py-6 sm:py-12 px-3 sm:px-6"
              style={{
                borderRight: i % 2 === 0 ? "1px solid rgba(255, 255, 255, 0.06)" : "none",
              }}
              data-testid={`stat-${i}`}
            >
              <div className="text-2xl sm:text-4xl md:text-5xl font-black cyber-shimmer-text mb-1 sm:mb-3">{s.value}</div>
              <div className="text-[10px] sm:text-xs text-white/35 uppercase tracking-[0.15em] sm:tracking-[0.25em]">{s.label}</div>
            </div>
          ))}
        </div>
      </section>

      <section className="relative z-10 py-16 sm:py-32 px-4 sm:px-8" data-testid="landing-features">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-10 sm:mb-20">
            <h2 className="text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-black text-white/90 mb-3 sm:mb-5">
              {t("landing.featuresTitle", "Unlimited Power. Zero Cost.")}
            </h2>
            <p className="text-sm sm:text-base md:text-lg text-white/35 max-w-2xl mx-auto leading-relaxed px-2">
              {t("landing.featuresSubtitle", "Everything you need to build, execute, and manage complex projects.")}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
            {FEATURES.map((f) => (
              <div
                key={f.key}
                className="group p-5 sm:p-8 rounded-md transition-all duration-300 cursor-default hover-elevate"
                style={{
                  background: "rgba(255, 255, 255, 0.03)",
                  border: "1px solid rgba(255, 255, 255, 0.06)",
                  backdropFilter: "blur(12px)",
                  WebkitBackdropFilter: "blur(12px)",
                }}
                data-testid={`card-feature-${f.key}`}
              >
                <div
                  className="w-14 h-14 rounded-md flex items-center justify-center mb-6"
                  style={{
                    background: "rgba(212, 175, 55, 0.08)",
                    border: "1px solid rgba(212, 175, 55, 0.15)",
                    boxShadow: "0 0 30px rgba(212, 175, 55, 0.08)",
                  }}
                >
                  <f.icon className="w-6 h-6" style={{ color: "rgba(212, 175, 55, 0.85)" }} />
                </div>
                <h3 className="text-lg font-bold mb-3 text-white/90">{t(`landing.${f.key}Title`)}</h3>
                <p className="text-sm leading-relaxed text-white/40">{t(`landing.${f.key}Desc`)}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="relative z-10 py-16 sm:py-36 px-4 sm:px-8" data-testid="landing-allinone">
        <div className="max-w-6xl mx-auto text-center">
          <h2 className="text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-black text-white/90 mb-4 sm:mb-6">
            {t("landing.allInOneTitle", "All-in-One Platform")}
          </h2>
          <p className="text-sm sm:text-base text-white/35 max-w-xl mx-auto mb-10 sm:mb-20 leading-relaxed px-2">
            {t("landing.allInOneDesc", "One engine to handle everything your project needs.")}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-6 md:gap-8">
            {CAPABILITY_KEYS.map((key, i) => (
              <span
                key={i}
                className="text-xl sm:text-3xl md:text-4xl lg:text-5xl font-black cursor-default"
                style={{
                  color: i % 2 === 0 ? "rgba(212, 175, 55, 0.7)" : "rgba(255, 255, 255, 0.15)",
                }}
                data-testid={`capability-${i}`}
              >
                {t(key)}
              </span>
            ))}
          </div>
        </div>
      </section>

      <section className="relative z-10 py-16 sm:py-32 px-4 sm:px-8" data-testid="landing-templates">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-8 sm:mb-14">
            <h2 className="text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-black text-white/90 mb-3 sm:mb-5">
              {t("landing.templatesTitle", "Start From Templates")}
            </h2>
            <p className="text-sm sm:text-base text-white/35 max-w-xl mx-auto leading-relaxed px-2">
              {t("landing.templatesDesc", "Pre-built templates to accelerate your next project.")}
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3 mb-8 sm:mb-14">
            {TEMPLATE_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                onClick={() => setActiveCategory(cat.id)}
                className="px-5 py-2 rounded-full text-sm font-medium transition-all duration-200 cursor-pointer"
                style={{
                  background: activeCategory === cat.id
                    ? "linear-gradient(135deg, rgba(212, 175, 55, 0.9), rgba(180, 130, 40, 0.8))"
                    : "rgba(255, 255, 255, 0.04)",
                  color: activeCategory === cat.id ? "#fff" : "rgba(255, 255, 255, 0.5)",
                  border: activeCategory === cat.id
                    ? "1px solid rgba(212, 175, 55, 0.3)"
                    : "1px solid rgba(255, 255, 255, 0.08)",
                }}
                data-testid={`filter-${cat.id}`}
              >
                {t(cat.labelKey)}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
            {filteredTemplates.map((tmpl, i) => (
              <div
                key={i}
                className="group rounded-md transition-all duration-300 cursor-pointer hover-elevate"
                style={{
                  border: "1px solid rgba(255, 255, 255, 0.06)",
                  background: "rgba(255, 255, 255, 0.02)",
                }}
                data-testid={`template-card-${i}`}
              >
                <div
                  className="h-44 rounded-t-md flex items-end p-6"
                  style={{ background: tmpl.gradient }}
                >
                  <span
                    className="text-xs font-medium text-white/60 uppercase tracking-[0.2em] px-3 py-1 rounded-full"
                    style={{ background: "rgba(0,0,0,0.3)", backdropFilter: "blur(8px)" }}
                  >
                    {t(tmpl.categoryKey)}
                  </span>
                </div>
                <div className="p-6">
                  <h3 className="text-base font-bold text-white/90 mb-1">{t(tmpl.nameKey)}</h3>
                  <p className="text-sm text-white/35">{t("landing.readyToDeploy", "Ready to deploy")}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="relative z-10 py-16 sm:py-36 px-4 sm:px-8" data-testid="landing-cta">
        <div className="max-w-3xl mx-auto text-center relative">
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              background: "radial-gradient(ellipse at center, rgba(212, 175, 55, 0.08) 0%, transparent 70%)",
              filter: "blur(40px)",
            }}
          />
          <div className="relative z-10">
            <h2 className="text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-black text-white/90 mb-4 sm:mb-6">
              {t("landing.ctaTitle", "Start Building Now")}
            </h2>
            <p className="text-sm sm:text-base md:text-lg text-white/35 mb-8 sm:mb-12 leading-relaxed max-w-xl mx-auto px-2">
              {t("landing.ctaDesc", "Sign in to access the full power of Infinity — real AI, real tools, real results.")}
            </p>
            <Button
              size="lg"
              className="rounded-full font-semibold text-base"
              style={{
                background: "linear-gradient(135deg, rgba(212, 175, 55, 0.95), rgba(180, 130, 40, 0.85))",
                color: "#fff",
                boxShadow: "0 0 60px rgba(212, 175, 55, 0.3), 0 0 120px rgba(212, 175, 55, 0.1)",
                paddingLeft: "3.5rem",
                paddingRight: "3.5rem",
              }}
              asChild
              data-testid="button-cta-start"
            >
              <a href="/api/login">
                {t("landing.getStarted", "Get Started")}
                <ArrowRight className="w-5 h-5" />
              </a>
            </Button>
          </div>
        </div>
      </section>

      <footer
        className="relative z-10 py-8 sm:py-12 px-4 sm:px-8"
        style={{ borderTop: "1px solid rgba(255, 255, 255, 0.04)" }}
        data-testid="landing-footer"
      >
        <div className="max-w-7xl mx-auto flex flex-wrap items-end justify-between gap-4 text-xs text-white/25">
          <div className="flex flex-col gap-1">
            <span style={{ color: "rgba(212, 175, 55, 0.5)" }} className="font-semibold text-sm">{t("landing.ownedBy", "Owned by Absolute")}</span>
            <span>
              <a href="https://absoluteksa.com" target="_blank" rel="noopener noreferrer" className="hover:text-white/40 transition-colors" data-testid="link-website">absoluteksa.com</a>
              {" | "}
              <a href="mailto:office@absoluteksa.com" className="hover:text-white/40 transition-colors" data-testid="link-email">office@absoluteksa.com</a>
            </span>
          </div>
          <span>{t("landing.allRights", "All rights reserved")} {new Date().getFullYear()}</span>
        </div>
      </footer>
    </div>
  );
}

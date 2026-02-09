import { useTranslation } from "react-i18next";
import { useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { ArrowRight } from "lucide-react";

interface FloatingLine {
  startX: number;
  startY: number;
  cp1X: number;
  cp1Y: number;
  cp2X: number;
  cp2Y: number;
  endX: number;
  endY: number;
  dotRadius: number;
  dotEndRadius: number;
  phase: number;
  speed: number;
  dotColor: string;
}

function AnimatedLines() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const linesRef = useRef<FloatingLine[]>([]);
  const animRef = useRef<number>(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener("resize", resize);

    const lines: FloatingLine[] = [
      {
        startX: 0.12, startY: 0.3,
        cp1X: 0.2, cp1Y: 0.15,
        cp2X: 0.3, cp2Y: 0.55,
        endX: 0.38, endY: 0.25,
        dotRadius: 6, dotEndRadius: 4,
        phase: 0, speed: 0.3,
        dotColor: "#1a1a2e",
      },
      {
        startX: 0.55, startY: 0.2,
        cp1X: 0.6, cp1Y: 0.5,
        cp2X: 0.75, cp2Y: 0.1,
        endX: 0.85, endY: 0.3,
        dotRadius: 7, dotEndRadius: 5,
        phase: 1.2, speed: 0.25,
        dotColor: "#1a1a2e",
      },
      {
        startX: 0.08, startY: 0.55,
        cp1X: 0.15, cp1Y: 0.35,
        cp2X: 0.25, cp2Y: 0.7,
        endX: 0.3, endY: 0.45,
        dotRadius: 5, dotEndRadius: 7,
        phase: 2.5, speed: 0.35,
        dotColor: "#1a1a2e",
      },
      {
        startX: 0.6, startY: 0.45,
        cp1X: 0.65, cp1Y: 0.7,
        cp2X: 0.8, cp2Y: 0.35,
        endX: 0.92, endY: 0.5,
        dotRadius: 4, dotEndRadius: 6,
        phase: 3.8, speed: 0.28,
        dotColor: "#1a1a2e",
      },
      {
        startX: 0.35, startY: 0.65,
        cp1X: 0.45, cp1Y: 0.45,
        cp2X: 0.55, cp2Y: 0.8,
        endX: 0.65, endY: 0.6,
        dotRadius: 5, dotEndRadius: 4,
        phase: 5.0, speed: 0.32,
        dotColor: "#888",
      },
      {
        startX: 0.7, startY: 0.15,
        cp1X: 0.75, cp1Y: 0.35,
        cp2X: 0.85, cp2Y: 0.05,
        endX: 0.95, endY: 0.22,
        dotRadius: 3, dotEndRadius: 5,
        phase: 0.8, speed: 0.22,
        dotColor: "#888",
      },
    ];
    linesRef.current = lines;

    let time = 0;
    const draw = () => {
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      time += 0.008;

      lines.forEach((line) => {
        const drift = Math.sin(time * line.speed + line.phase) * 20;
        const driftY = Math.cos(time * line.speed * 0.7 + line.phase) * 15;

        const sx = line.startX * w + drift;
        const sy = line.startY * h + driftY;
        const c1x = line.cp1X * w - drift * 0.5;
        const c1y = line.cp1Y * h + driftY * 0.8;
        const c2x = line.cp2X * w + drift * 0.3;
        const c2y = line.cp2Y * h - driftY * 0.6;
        const ex = line.endX * w - drift * 0.4;
        const ey = line.endY * h + driftY * 0.5;

        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.bezierCurveTo(c1x, c1y, c2x, c2y, ex, ey);
        ctx.strokeStyle = "rgba(30, 30, 50, 0.35)";
        ctx.lineWidth = 1.5;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(sx, sy, line.dotRadius, 0, Math.PI * 2);
        ctx.fillStyle = line.dotColor;
        ctx.fill();

        ctx.beginPath();
        ctx.arc(ex, ey, line.dotEndRadius, 0, Math.PI * 2);
        ctx.fillStyle = line.dotColor;
        ctx.fill();
      });

      animRef.current = requestAnimationFrame(draw);
    };
    draw();

    return () => {
      window.removeEventListener("resize", resize);
      cancelAnimationFrame(animRef.current);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 w-full h-full pointer-events-none"
      aria-hidden="true"
      data-testid="canvas-animated-lines"
    />
  );
}

export default function LandingPage() {
  const { t } = useTranslation();

  return (
    <div className="relative min-h-screen overflow-hidden" style={{
      background: "linear-gradient(135deg, #f8d4e0 0%, #e8c8e8 25%, #d4b8e8 45%, #c8d8f0 65%, #b8e8e8 85%, #c8f0f0 100%)",
    }}>
      <AnimatedLines />

      <nav className="fixed top-0 w-full z-50" data-testid="landing-nav">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-4 px-8 py-5">
          <span className="text-sm font-medium tracking-wide text-[#1a1a2e]/70">
            {t("app.subtitle", "Intelligent Command Executor")}
          </span>
          <Button variant="outline" className="border-[#1a1a2e]/20 text-[#1a1a2e] bg-white/30 hover:bg-white/50" asChild data-testid="button-login">
            <a href="/api/login">
              {t("auth.login", "Sign In")}
              <ArrowRight className="w-4 h-4" />
            </a>
          </Button>
        </div>
      </nav>

      <section className="relative z-10 flex flex-col items-center justify-center min-h-screen px-6" data-testid="landing-hero">
        <div className="text-center space-y-6">
          <h1
            className="font-serif italic font-normal tracking-tight text-[#1a1a2e]"
            style={{ fontSize: "clamp(5rem, 15vw, 14rem)", lineHeight: 0.9 }}
            data-testid="text-hero-title"
          >
            ICE
          </h1>
          <p className="text-base sm:text-lg tracking-wide text-[#1a1a2e]/60 max-w-lg mx-auto" data-testid="text-hero-tagline">
            {t("landing.tagline", "Does Everything. Anything. Anytime. Anywhere.")}
          </p>
          <div className="pt-4">
            <Button
              size="lg"
              className="bg-[#1a1a2e] text-white hover:bg-[#2a2a3e] rounded-full px-8"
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

      <footer className="absolute bottom-0 w-full z-10 py-6 px-8">
        <div className="max-w-6xl mx-auto flex flex-wrap items-end justify-between gap-4 text-xs text-[#1a1a2e]/40">
          <div className="flex flex-col gap-0.5">
            <span className="text-[#1a1a2e]/50 text-sm">Owned by Absolute</span>
            <span>
              <a href="https://absoluteksa.com" target="_blank" rel="noopener noreferrer" className="hover:text-[#1a1a2e]/70 transition-colors" data-testid="link-website">absoluteksa.com</a>
              {" | "}
              <a href="mailto:office@absoluteksa.com" className="hover:text-[#1a1a2e]/70 transition-colors" data-testid="link-email">office@absoluteksa.com</a>
            </span>
          </div>
          <span>{t("landing.allRights", "All rights reserved")} {new Date().getFullYear()}</span>
        </div>
      </footer>
    </div>
  );
}

import { useTranslation } from "react-i18next";
import { useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { ArrowRight } from "lucide-react";

interface Point {
  x: number;
  y: number;
}

interface LineState {
  start: Point;
  cp1: Point;
  cp2: Point;
  end: Point;
}

interface AnimLine {
  scattered: LineState;
  formed: LineState;
  dotRadius: number;
  dotEndRadius: number;
  phase: number;
  dotColor: string;
}

function getICEPaths(cx: number, cy: number, scale: number): LineState[] {
  const s = scale;
  const oX = cx - s * 1.6;
  const oY = cy;

  return [
    // I - vertical stroke
    {
      start: { x: oX + s * 0.0, y: oY - s * 0.8 },
      cp1:   { x: oX + s * 0.0, y: oY - s * 0.3 },
      cp2:   { x: oX + s * 0.0, y: oY + s * 0.3 },
      end:   { x: oX + s * 0.0, y: oY + s * 0.8 },
    },
    // I - top serif
    {
      start: { x: oX - s * 0.2, y: oY - s * 0.8 },
      cp1:   { x: oX - s * 0.05, y: oY - s * 0.82 },
      cp2:   { x: oX + s * 0.05, y: oY - s * 0.82 },
      end:   { x: oX + s * 0.2, y: oY - s * 0.8 },
    },
    // I - bottom serif
    {
      start: { x: oX - s * 0.2, y: oY + s * 0.8 },
      cp1:   { x: oX - s * 0.05, y: oY + s * 0.82 },
      cp2:   { x: oX + s * 0.05, y: oY + s * 0.82 },
      end:   { x: oX + s * 0.2, y: oY + s * 0.8 },
    },
    // C - main curve
    {
      start: { x: oX + s * 1.15, y: oY - s * 0.75 },
      cp1:   { x: oX + s * 0.45, y: oY - s * 0.95 },
      cp2:   { x: oX + s * 0.45, y: oY + s * 0.95 },
      end:   { x: oX + s * 1.15, y: oY + s * 0.75 },
    },
    // C - top accent curve
    {
      start: { x: oX + s * 1.2, y: oY - s * 0.78 },
      cp1:   { x: oX + s * 1.0, y: oY - s * 0.85 },
      cp2:   { x: oX + s * 0.8, y: oY - s * 0.82 },
      end:   { x: oX + s * 0.65, y: oY - s * 0.7 },
    },
    // C - bottom accent curve
    {
      start: { x: oX + s * 1.2, y: oY + s * 0.78 },
      cp1:   { x: oX + s * 1.0, y: oY + s * 0.85 },
      cp2:   { x: oX + s * 0.8, y: oY + s * 0.82 },
      end:   { x: oX + s * 0.65, y: oY + s * 0.7 },
    },
    // E - vertical stroke
    {
      start: { x: oX + s * 1.8, y: oY - s * 0.8 },
      cp1:   { x: oX + s * 1.8, y: oY - s * 0.3 },
      cp2:   { x: oX + s * 1.8, y: oY + s * 0.3 },
      end:   { x: oX + s * 1.8, y: oY + s * 0.8 },
    },
    // E - top horizontal
    {
      start: { x: oX + s * 1.8, y: oY - s * 0.8 },
      cp1:   { x: oX + s * 2.05, y: oY - s * 0.82 },
      cp2:   { x: oX + s * 2.25, y: oY - s * 0.82 },
      end:   { x: oX + s * 2.5, y: oY - s * 0.8 },
    },
    // E - middle horizontal
    {
      start: { x: oX + s * 1.8, y: oY },
      cp1:   { x: oX + s * 2.0, y: oY - s * 0.02 },
      cp2:   { x: oX + s * 2.15, y: oY + s * 0.02 },
      end:   { x: oX + s * 2.35, y: oY },
    },
    // E - bottom horizontal
    {
      start: { x: oX + s * 1.8, y: oY + s * 0.8 },
      cp1:   { x: oX + s * 2.05, y: oY + s * 0.82 },
      cp2:   { x: oX + s * 2.25, y: oY + s * 0.82 },
      end:   { x: oX + s * 2.5, y: oY + s * 0.8 },
    },
    // extra decorative curve 1
    {
      start: { x: oX - s * 0.5, y: oY - s * 0.3 },
      cp1:   { x: oX - s * 0.3, y: oY - s * 0.6 },
      cp2:   { x: oX + s * 0.3, y: oY - s * 1.0 },
      end:   { x: oX + s * 0.7, y: oY - s * 1.1 },
    },
    // extra decorative curve 2
    {
      start: { x: oX + s * 2.6, y: oY + s * 0.3 },
      cp1:   { x: oX + s * 2.8, y: oY + s * 0.6 },
      cp2:   { x: oX + s * 3.0, y: oY + s * 0.8 },
      end:   { x: oX + s * 3.2, y: oY + s * 1.0 },
    },
  ];
}

function getScatteredLines(w: number, h: number): LineState[] {
  const rand = (min: number, max: number) => min + Math.random() * (max - min);
  const result: LineState[] = [];
  for (let i = 0; i < 12; i++) {
    result.push({
      start: { x: rand(w * 0.05, w * 0.95), y: rand(h * 0.05, h * 0.95) },
      cp1:   { x: rand(w * 0.05, w * 0.95), y: rand(h * 0.05, h * 0.95) },
      cp2:   { x: rand(w * 0.05, w * 0.95), y: rand(h * 0.05, h * 0.95) },
      end:   { x: rand(w * 0.05, w * 0.95), y: rand(h * 0.05, h * 0.95) },
    });
  }
  return result;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpPoint(a: Point, b: Point, t: number): Point {
  return { x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) };
}

function lerpLine(a: LineState, b: LineState, t: number): LineState {
  return {
    start: lerpPoint(a.start, b.start, t),
    cp1: lerpPoint(a.cp1, b.cp1, t),
    cp2: lerpPoint(a.cp2, b.cp2, t),
    end: lerpPoint(a.end, b.end, t),
  };
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function AnimatedLines() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animRef = useRef<number>(0);
  const scatteredRef = useRef<LineState[]>([]);
  const formedRef = useRef<LineState[]>([]);
  const initializedRef = useRef(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const resize = () => {
      const dpr = window.devicePixelRatio || 1;
      canvas.width = window.innerWidth * dpr;
      canvas.height = window.innerHeight * dpr;
      canvas.style.width = window.innerWidth + "px";
      canvas.style.height = window.innerHeight + "px";
      const ctx = canvas.getContext("2d");
      if (ctx) ctx.scale(dpr, dpr);

      const w = window.innerWidth;
      const h = window.innerHeight;
      const sc = Math.min(w, h) * 0.22;
      formedRef.current = getICEPaths(w / 2, h / 2 - 20, sc);
      if (!initializedRef.current) {
        scatteredRef.current = getScatteredLines(w, h);
        initializedRef.current = true;
      }
    };
    resize();
    window.addEventListener("resize", resize);

    const dotColors = [
      "#1a1a2e", "#1a1a2e", "#1a1a2e",
      "#1a1a2e", "#1a1a2e", "#888",
      "#1a1a2e", "#1a1a2e", "#1a1a2e",
      "#1a1a2e", "#888", "#888",
    ];
    const dotRadii = [6, 4, 4, 7, 3, 5, 5, 4, 3, 4, 5, 4];
    const dotEndRadii = [4, 5, 5, 5, 6, 3, 7, 5, 4, 5, 3, 6];

    let time = 0;
    const CYCLE = 10;

    const draw = () => {
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      const w = window.innerWidth;
      const h = window.innerHeight;
      ctx.clearRect(0, 0, w, h);

      time += 0.008;
      const cyclePos = (time % CYCLE) / CYCLE;

      let morphT: number;
      if (cyclePos < 0.15) {
        morphT = easeInOutCubic(cyclePos / 0.15);
      } else if (cyclePos < 0.65) {
        morphT = 1;
      } else if (cyclePos < 0.8) {
        morphT = 1 - easeInOutCubic((cyclePos - 0.65) / 0.15);
      } else {
        morphT = 0;
      }

      const scattered = scatteredRef.current;
      const formed = formedRef.current;
      if (scattered.length === 0 || formed.length === 0) {
        animRef.current = requestAnimationFrame(draw);
        return;
      }

      const count = Math.min(scattered.length, formed.length);
      for (let i = 0; i < count; i++) {
        const drift = Math.sin(time * 0.5 + i * 1.3) * (1 - morphT) * 25;
        const driftY = Math.cos(time * 0.4 + i * 0.9) * (1 - morphT) * 18;

        const sLine = {
          start: { x: scattered[i].start.x + drift, y: scattered[i].start.y + driftY },
          cp1: { x: scattered[i].cp1.x - drift * 0.5, y: scattered[i].cp1.y + driftY * 0.7 },
          cp2: { x: scattered[i].cp2.x + drift * 0.3, y: scattered[i].cp2.y - driftY * 0.4 },
          end: { x: scattered[i].end.x - drift * 0.6, y: scattered[i].end.y + driftY * 0.5 },
        };

        const fLine = formed[i];
        const current = lerpLine(sLine, fLine, morphT);

        ctx.beginPath();
        ctx.moveTo(current.start.x, current.start.y);
        ctx.bezierCurveTo(current.cp1.x, current.cp1.y, current.cp2.x, current.cp2.y, current.end.x, current.end.y);
        ctx.strokeStyle = `rgba(30, 30, 50, ${lerp(0.25, 0.5, morphT)})`;
        ctx.lineWidth = lerp(1.2, 1.8, morphT);
        ctx.stroke();

        const color = dotColors[i] || "#1a1a2e";
        const r1 = dotRadii[i] || 5;
        const r2 = dotEndRadii[i] || 4;

        ctx.beginPath();
        ctx.arc(current.start.x, current.start.y, r1, 0, Math.PI * 2);
        ctx.fillStyle = color;
        ctx.fill();

        ctx.beginPath();
        ctx.arc(current.end.x, current.end.y, r2, 0, Math.PI * 2);
        ctx.fillStyle = color;
        ctx.fill();
      }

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
      className="absolute inset-0 pointer-events-none"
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
            className="font-serif italic font-normal tracking-tight text-[#1a1a2e] select-none"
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

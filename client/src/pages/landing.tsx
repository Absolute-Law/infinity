import { useTranslation } from "react-i18next";
import { useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { ArrowRight } from "lucide-react";

interface Point { x: number; y: number; }
interface LineState { start: Point; cp1: Point; cp2: Point; end: Point; }

const LINE_COUNT = 14;

function getStarPaths(cx: number, cy: number, scale: number): LineState[] {
  const s = scale;
  const lines: LineState[] = [];
  const spokes = 6;

  for (let i = 0; i < spokes; i++) {
    const angle = (Math.PI * 2 * i) / spokes - Math.PI / 2;
    const nextAngle = (Math.PI * 2 * ((i + 2) % spokes)) / spokes - Math.PI / 2;
    const outerR = s * 1.0;
    const innerR = s * 0.35;
    const midR = s * 0.7;

    const ox = cx + Math.cos(angle) * outerR;
    const oy = cy + Math.sin(angle) * outerR;
    const ix = cx + Math.cos(angle) * innerR;
    const iy = cy + Math.sin(angle) * innerR;
    const midAngle = (angle + nextAngle) / 2;
    const mx = cx + Math.cos(midAngle) * midR;
    const my = cy + Math.sin(midAngle) * midR;
    const nx = cx + Math.cos(nextAngle) * outerR;
    const ny = cy + Math.sin(nextAngle) * outerR;

    lines.push({
      start: { x: cx, y: cy },
      cp1: { x: ix, y: iy },
      cp2: { x: (ix + ox) / 2, y: (iy + oy) / 2 },
      end: { x: ox, y: oy },
    });

    lines.push({
      start: { x: ox, y: oy },
      cp1: { x: mx, y: my },
      cp2: { x: (mx + nx) / 2, y: (my + ny) / 2 },
      end: { x: nx, y: ny },
    });
  }

  while (lines.length > LINE_COUNT) lines.pop();
  while (lines.length < LINE_COUNT) {
    const a = Math.random() * Math.PI * 2;
    const r1 = s * (0.3 + Math.random() * 0.5);
    const r2 = s * (0.3 + Math.random() * 0.5);
    lines.push({
      start: { x: cx + Math.cos(a) * r1, y: cy + Math.sin(a) * r1 },
      cp1: { x: cx, y: cy },
      cp2: { x: cx, y: cy },
      end: { x: cx + Math.cos(a + 1) * r2, y: cy + Math.sin(a + 1) * r2 },
    });
  }
  return lines;
}

function getICEPaths(cx: number, cy: number, scale: number): LineState[] {
  const s = scale;
  const oX = cx - s * 1.25;
  const oY = cy;

  return [
    { start: { x: oX, y: oY - s * 0.7 }, cp1: { x: oX, y: oY - s * 0.25 }, cp2: { x: oX, y: oY + s * 0.25 }, end: { x: oX, y: oY + s * 0.7 } },
    { start: { x: oX - s * 0.18, y: oY - s * 0.7 }, cp1: { x: oX, y: oY - s * 0.72 }, cp2: { x: oX, y: oY - s * 0.72 }, end: { x: oX + s * 0.18, y: oY - s * 0.7 } },
    { start: { x: oX - s * 0.18, y: oY + s * 0.7 }, cp1: { x: oX, y: oY + s * 0.72 }, cp2: { x: oX, y: oY + s * 0.72 }, end: { x: oX + s * 0.18, y: oY + s * 0.7 } },
    { start: { x: oX + s * 0.95, y: oY - s * 0.65 }, cp1: { x: oX + s * 0.4, y: oY - s * 0.85 }, cp2: { x: oX + s * 0.4, y: oY + s * 0.85 }, end: { x: oX + s * 0.95, y: oY + s * 0.65 } },
    { start: { x: oX + s * 1.0, y: oY - s * 0.68 }, cp1: { x: oX + s * 0.85, y: oY - s * 0.75 }, cp2: { x: oX + s * 0.7, y: oY - s * 0.72 }, end: { x: oX + s * 0.55, y: oY - s * 0.6 } },
    { start: { x: oX + s * 1.0, y: oY + s * 0.68 }, cp1: { x: oX + s * 0.85, y: oY + s * 0.75 }, cp2: { x: oX + s * 0.7, y: oY + s * 0.72 }, end: { x: oX + s * 0.55, y: oY + s * 0.6 } },
    { start: { x: oX + s * 1.5, y: oY - s * 0.7 }, cp1: { x: oX + s * 1.5, y: oY - s * 0.25 }, cp2: { x: oX + s * 1.5, y: oY + s * 0.25 }, end: { x: oX + s * 1.5, y: oY + s * 0.7 } },
    { start: { x: oX + s * 1.5, y: oY - s * 0.7 }, cp1: { x: oX + s * 1.7, y: oY - s * 0.72 }, cp2: { x: oX + s * 1.9, y: oY - s * 0.72 }, end: { x: oX + s * 2.1, y: oY - s * 0.7 } },
    { start: { x: oX + s * 1.5, y: oY }, cp1: { x: oX + s * 1.65, y: oY - s * 0.01 }, cp2: { x: oX + s * 1.8, y: oY + s * 0.01 }, end: { x: oX + s * 1.95, y: oY } },
    { start: { x: oX + s * 1.5, y: oY + s * 0.7 }, cp1: { x: oX + s * 1.7, y: oY + s * 0.72 }, cp2: { x: oX + s * 1.9, y: oY + s * 0.72 }, end: { x: oX + s * 2.1, y: oY + s * 0.7 } },
    { start: { x: oX - s * 0.35, y: oY - s * 0.2 }, cp1: { x: oX - s * 0.25, y: oY - s * 0.5 }, cp2: { x: oX + s * 0.1, y: oY - s * 0.85 }, end: { x: oX + s * 0.35, y: oY - s * 0.95 } },
    { start: { x: oX + s * 2.2, y: oY + s * 0.2 }, cp1: { x: oX + s * 2.35, y: oY + s * 0.5 }, cp2: { x: oX + s * 2.5, y: oY + s * 0.7 }, end: { x: oX + s * 2.65, y: oY + s * 0.85 } },
    { start: { x: oX + s * 0.2, y: oY + s * 0.9 }, cp1: { x: oX + s * 0.5, y: oY + s * 1.0 }, cp2: { x: oX + s * 1.0, y: oY + s * 1.0 }, end: { x: oX + s * 1.3, y: oY + s * 0.9 } },
    { start: { x: oX + s * 1.7, y: oY - s * 0.9 }, cp1: { x: oX + s * 1.4, y: oY - s * 1.0 }, cp2: { x: oX + s * 1.1, y: oY - s * 1.0 }, end: { x: oX + s * 0.8, y: oY - s * 0.9 } },
  ];
}

function lerp(a: number, b: number, t: number): number { return a + (b - a) * t; }
function lerpPt(a: Point, b: Point, t: number): Point { return { x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) }; }
function lerpLn(a: LineState, b: LineState, t: number): LineState {
  return { start: lerpPt(a.start, b.start, t), cp1: lerpPt(a.cp1, b.cp1, t), cp2: lerpPt(a.cp2, b.cp2, t), end: lerpPt(a.end, b.end, t) };
}
function ease(t: number): number { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }

function AnimatedLines() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animRef = useRef<number>(0);
  const starRef = useRef<LineState[]>([]);
  const iceRef = useRef<LineState[]>([]);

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
      const centerY = h * 0.42;
      const sc = Math.min(w, h) * 0.2;
      starRef.current = getStarPaths(w / 2, centerY, sc);
      iceRef.current = getICEPaths(w / 2, centerY, sc);
    };
    resize();
    window.addEventListener("resize", resize);

    const dotR1 = [6,4,5,7,3,4,5,4,3,4,5,4,3,5];
    const dotR2 = [4,5,4,5,6,5,7,5,4,5,3,6,5,3];
    const colors = ["#1a1a2e","#1a1a2e","#1a1a2e","#1a1a2e","#1a1a2e","#999","#1a1a2e","#1a1a2e","#1a1a2e","#1a1a2e","#999","#999","#1a1a2e","#1a1a2e"];

    let time = 0;
    const CYCLE = 14;

    const draw = () => {
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      const w = window.innerWidth;
      const h = window.innerHeight;
      ctx.clearRect(0, 0, w, h);
      time += 0.006;

      const star = starRef.current;
      const ice = iceRef.current;
      if (!star.length || !ice.length) { animRef.current = requestAnimationFrame(draw); return; }

      const pos = (time % CYCLE) / CYCLE;

      let morphT: number;
      if (pos < 0.08) {
        morphT = 0;
      } else if (pos < 0.22) {
        morphT = ease((pos - 0.08) / 0.14);
      } else if (pos < 0.48) {
        morphT = 1;
      } else if (pos < 0.62) {
        morphT = 1 - ease((pos - 0.48) / 0.14);
      } else {
        morphT = 0;
      }

      const breathe = Math.sin(time * 0.8) * 0.015;

      for (let i = 0; i < LINE_COUNT; i++) {
        const sway = (1 - Math.abs(morphT * 2 - 1)) * 0.3;
        const gentleDrift = {
          x: Math.sin(time * 0.3 + i * 2.1) * 8 * (1 - morphT * 0.7) + Math.sin(time * 0.15 + i) * sway * 15,
          y: Math.cos(time * 0.25 + i * 1.7) * 6 * (1 - morphT * 0.7) + Math.cos(time * 0.12 + i) * sway * 12,
        };

        const starLine = star[i];
        const iceLine = ice[i];
        const base = lerpLn(starLine, iceLine, morphT);

        const current: LineState = {
          start: { x: base.start.x + gentleDrift.x, y: base.start.y + gentleDrift.y + base.start.y * breathe },
          cp1: { x: base.cp1.x - gentleDrift.x * 0.5, y: base.cp1.y + gentleDrift.y * 0.6 + base.cp1.y * breathe },
          cp2: { x: base.cp2.x + gentleDrift.x * 0.3, y: base.cp2.y - gentleDrift.y * 0.4 + base.cp2.y * breathe },
          end: { x: base.end.x - gentleDrift.x * 0.7, y: base.end.y + gentleDrift.y * 0.5 + base.end.y * breathe },
        };

        const alpha = lerp(0.3, 0.55, Math.abs(morphT * 2 - 1) * 0.5 + 0.5);
        ctx.beginPath();
        ctx.moveTo(current.start.x, current.start.y);
        ctx.bezierCurveTo(current.cp1.x, current.cp1.y, current.cp2.x, current.cp2.y, current.end.x, current.end.y);
        ctx.strokeStyle = `rgba(30, 30, 50, ${alpha})`;
        ctx.lineWidth = 1.5;
        ctx.stroke();

        const c = colors[i] || "#1a1a2e";
        ctx.beginPath();
        ctx.arc(current.start.x, current.start.y, dotR1[i] || 5, 0, Math.PI * 2);
        ctx.fillStyle = c;
        ctx.fill();
        ctx.beginPath();
        ctx.arc(current.end.x, current.end.y, dotR2[i] || 4, 0, Math.PI * 2);
        ctx.fillStyle = c;
        ctx.fill();
      }

      animRef.current = requestAnimationFrame(draw);
    };
    draw();

    return () => { window.removeEventListener("resize", resize); cancelAnimationFrame(animRef.current); };
  }, []);

  return (
    <canvas ref={canvasRef} className="absolute inset-0 pointer-events-none" aria-hidden="true" data-testid="canvas-animated-lines" />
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

      <section className="relative z-10 flex flex-col min-h-screen px-6" data-testid="landing-hero">
        <div className="flex-1" />

        <div className="text-center pb-16 sm:pb-24 space-y-5">
          <p className="text-base sm:text-lg tracking-wide text-[#1a1a2e]/55 max-w-lg mx-auto font-light" data-testid="text-hero-tagline">
            {t("landing.tagline", "Does Everything. Anything. Anytime. Anywhere.")}
          </p>
          <div>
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

      <footer className="absolute bottom-0 w-full z-10 py-4 px-8">
        <div className="max-w-6xl mx-auto flex flex-wrap items-end justify-between gap-4 text-xs text-[#1a1a2e]/35">
          <div className="flex flex-col gap-0.5">
            <span className="text-[#1a1a2e]/45 text-xs">Owned by Absolute</span>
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

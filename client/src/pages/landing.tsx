import { useTranslation } from "react-i18next";
import { useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { ArrowRight } from "lucide-react";

interface Pt { x: number; y: number; }
interface Curve { s: Pt; c1: Pt; c2: Pt; e: Pt; }

const N = 18;

function p(x: number, y: number): Pt { return { x, y }; }

function getICE(cx: number, cy: number, sc: number): Curve[] {
  const s = sc;
  const ox = cx - s * 1.35;
  const oy = cy;

  return [
    // === I ===
    // main vertical
    { s: p(ox, oy - s*0.75), c1: p(ox, oy - s*0.35), c2: p(ox, oy + s*0.35), e: p(ox, oy + s*0.75) },
    // top serif
    { s: p(ox - s*0.2, oy - s*0.75), c1: p(ox - s*0.08, oy - s*0.78), c2: p(ox + s*0.08, oy - s*0.78), e: p(ox + s*0.2, oy - s*0.75) },
    // bottom serif
    { s: p(ox - s*0.2, oy + s*0.75), c1: p(ox - s*0.08, oy + s*0.78), c2: p(ox + s*0.08, oy + s*0.78), e: p(ox + s*0.2, oy + s*0.75) },

    // === C ===
    // main curve upper half
    { s: p(ox + s*1.05, oy - s*0.7), c1: p(ox + s*0.55, oy - s*0.9), c2: p(ox + s*0.35, oy - s*0.45), e: p(ox + s*0.38, oy) },
    // main curve lower half
    { s: p(ox + s*0.38, oy), c1: p(ox + s*0.35, oy + s*0.45), c2: p(ox + s*0.55, oy + s*0.9), e: p(ox + s*1.05, oy + s*0.7) },
    // C top tip accent
    { s: p(ox + s*1.05, oy - s*0.7), c1: p(ox + s*1.1, oy - s*0.72), c2: p(ox + s*1.12, oy - s*0.68), e: p(ox + s*1.08, oy - s*0.62) },
    // C bottom tip accent
    { s: p(ox + s*1.05, oy + s*0.7), c1: p(ox + s*1.1, oy + s*0.72), c2: p(ox + s*1.12, oy + s*0.68), e: p(ox + s*1.08, oy + s*0.62) },

    // === E ===
    // main vertical
    { s: p(ox + s*1.6, oy - s*0.75), c1: p(ox + s*1.6, oy - s*0.35), c2: p(ox + s*1.6, oy + s*0.35), e: p(ox + s*1.6, oy + s*0.75) },
    // top bar
    { s: p(ox + s*1.6, oy - s*0.75), c1: p(ox + s*1.78, oy - s*0.76), c2: p(ox + s*1.95, oy - s*0.76), e: p(ox + s*2.15, oy - s*0.75) },
    // middle bar
    { s: p(ox + s*1.6, oy), c1: p(ox + s*1.73, oy - s*0.01), c2: p(ox + s*1.87, oy + s*0.01), e: p(ox + s*2.0, oy) },
    // bottom bar
    { s: p(ox + s*1.6, oy + s*0.75), c1: p(ox + s*1.78, oy + s*0.76), c2: p(ox + s*1.95, oy + s*0.76), e: p(ox + s*2.15, oy + s*0.75) },

    // === Decorative curves (flowing accents around letters) ===
    // sweep above I to C
    { s: p(ox - s*0.3, oy - s*0.9), c1: p(ox + s*0.1, oy - s*1.1), c2: p(ox + s*0.5, oy - s*1.05), e: p(ox + s*0.8, oy - s*0.85) },
    // sweep below C to E
    { s: p(ox + s*0.8, oy + s*0.85), c1: p(ox + s*1.1, oy + s*1.0), c2: p(ox + s*1.35, oy + s*0.95), e: p(ox + s*1.6, oy + s*0.85) },
    // underline flow
    { s: p(ox - s*0.15, oy + s*0.95), c1: p(ox + s*0.5, oy + s*1.05), c2: p(ox + s*1.2, oy + s*1.05), e: p(ox + s*1.8, oy + s*0.95) },
    // top connector E
    { s: p(ox + s*1.55, oy - s*0.9), c1: p(ox + s*1.7, oy - s*1.0), c2: p(ox + s*1.95, oy - s*0.95), e: p(ox + s*2.2, oy - s*0.85) },
    // left accent
    { s: p(ox - s*0.35, oy - s*0.4), c1: p(ox - s*0.45, oy - s*0.1), c2: p(ox - s*0.45, oy + s*0.1), e: p(ox - s*0.35, oy + s*0.4) },
    // right accent
    { s: p(ox + s*2.25, oy - s*0.4), c1: p(ox + s*2.35, oy - s*0.1), c2: p(ox + s*2.35, oy + s*0.1), e: p(ox + s*2.25, oy + s*0.4) },
    // center dot connector
    { s: p(ox + s*0.2, oy), c1: p(ox + s*0.5, oy - s*0.08), c2: p(ox + s*1.1, oy + s*0.08), e: p(ox + s*1.4, oy) },
  ];
}

function getLogo(cx: number, cy: number, sc: number): Curve[] {
  const s = sc;
  const r1 = s * 0.95;
  const r2 = s * 0.55;
  const r3 = s * 0.25;
  const pts: Pt[] = [];

  for (let i = 0; i < 6; i++) {
    const a = (Math.PI * 2 * i) / 6 - Math.PI / 2;
    pts.push(p(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1));
  }
  const mid: Pt[] = [];
  for (let i = 0; i < 6; i++) {
    const a = (Math.PI * 2 * i) / 6 - Math.PI / 2 + Math.PI / 6;
    mid.push(p(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2));
  }
  const inner: Pt[] = [];
  for (let i = 0; i < 6; i++) {
    const a = (Math.PI * 2 * i) / 6 - Math.PI / 2;
    inner.push(p(cx + Math.cos(a) * r3, cy + Math.sin(a) * r3));
  }

  const c = p(cx, cy);
  const curves: Curve[] = [];

  // 6 spokes from center to outer vertices (elegant curves)
  for (let i = 0; i < 6; i++) {
    const outer = pts[i];
    const ctrl = mid[i];
    curves.push({
      s: c,
      c1: p(c.x + (ctrl.x - c.x) * 0.5, c.y + (ctrl.y - c.y) * 0.5),
      c2: p(ctrl.x + (outer.x - ctrl.x) * 0.4, ctrl.y + (outer.y - ctrl.y) * 0.4),
      e: outer,
    });
  }

  // 6 outer arcs connecting adjacent vertices
  for (let i = 0; i < 6; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % 6];
    const m = mid[i];
    curves.push({
      s: a,
      c1: p(a.x + (m.x - a.x) * 0.6, a.y + (m.y - a.y) * 0.6),
      c2: p(b.x + (m.x - b.x) * 0.6, b.y + (m.y - b.y) * 0.6),
      e: b,
    });
  }

  // 6 inner connections (star pattern)
  for (let i = 0; i < 6; i++) {
    const a = inner[i];
    const b = inner[(i + 2) % 6];
    curves.push({
      s: a,
      c1: p(cx + (a.x - cx) * 0.3 + (b.x - cx) * 0.15, cy + (a.y - cy) * 0.3 + (b.y - cy) * 0.15),
      c2: p(cx + (b.x - cx) * 0.3 + (a.x - cx) * 0.15, cy + (b.y - cy) * 0.3 + (a.y - cy) * 0.15),
      e: b,
    });
  }

  while (curves.length > N) curves.pop();
  return curves;
}

function lerp(a: number, b: number, t: number) { return a + (b - a) * t; }
function lPt(a: Pt, b: Pt, t: number): Pt { return { x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) }; }
function lCv(a: Curve, b: Curve, t: number): Curve {
  return { s: lPt(a.s, b.s, t), c1: lPt(a.c1, b.c1, t), c2: lPt(a.c2, b.c2, t), e: lPt(a.e, b.e, t) };
}
function ease(t: number) {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function AnimatedLogo() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const frameRef = useRef(0);
  const logoRef = useRef<Curve[]>([]);
  const iceRef = useRef<Curve[]>([]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const rebuild = () => {
      const dpr = window.devicePixelRatio || 1;
      const w = window.innerWidth;
      const h = window.innerHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      canvas.style.width = w + "px";
      canvas.style.height = h + "px";
      const ctx = canvas.getContext("2d");
      if (ctx) ctx.scale(dpr, dpr);
      const cy = h * 0.4;
      const sc = Math.min(w * 0.28, h * 0.22, 180);
      logoRef.current = getLogo(w / 2, cy, sc);
      iceRef.current = getICE(w / 2, cy, sc);
    };
    rebuild();
    window.addEventListener("resize", rebuild);

    let t = 0;
    const PHASE = 16;

    const render = () => {
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      const w = window.innerWidth;
      const h = window.innerHeight;
      ctx.clearRect(0, 0, w, h);
      t += 0.005;

      const logo = logoRef.current;
      const ice = iceRef.current;
      if (!logo.length || !ice.length) { frameRef.current = requestAnimationFrame(render); return; }

      const pos = (t % PHASE) / PHASE;

      // Timeline: logo(idle) -> morph to ICE -> ICE(hold) -> morph to logo -> logo(idle)
      // 0.00-0.20: logo idle with breathing
      // 0.20-0.38: morph to ICE
      // 0.38-0.62: ICE hold with subtle drift
      // 0.62-0.80: morph back to logo
      // 0.80-1.00: logo idle with breathing
      let morphT: number;
      if (pos < 0.20) {
        morphT = 0;
      } else if (pos < 0.38) {
        morphT = ease((pos - 0.20) / 0.18);
      } else if (pos < 0.62) {
        morphT = 1;
      } else if (pos < 0.80) {
        morphT = 1 - ease((pos - 0.62) / 0.18);
      } else {
        morphT = 0;
      }

      // breathing / rotation for logo state
      const logoBreath = Math.sin(t * 0.6) * 0.012 * (1 - morphT);
      // subtle rotation for logo
      const logoRot = Math.sin(t * 0.15) * 0.04 * (1 - morphT);
      const cosR = Math.cos(logoRot);
      const sinR = Math.sin(logoRot);
      const pivotX = w / 2;
      const pivotY = h * 0.4;

      function rotatePoint(pt: Pt): Pt {
        const dx = pt.x - pivotX;
        const dy = pt.y - pivotY;
        return {
          x: pivotX + dx * cosR - dy * sinR + dx * logoBreath,
          y: pivotY + dx * sinR + dy * cosR + dy * logoBreath,
        };
      }

      for (let i = 0; i < N; i++) {
        // micro drift for liveliness
        const driftAmt = 1 - morphT * 0.8;
        const dx = Math.sin(t * 0.35 + i * 2.3) * 4 * driftAmt;
        const dy = Math.cos(t * 0.28 + i * 1.9) * 3 * driftAmt;

        const base = lCv(logo[i], ice[i], morphT);

        const cur: Curve = {
          s: rotatePoint({ x: base.s.x + dx, y: base.s.y + dy }),
          c1: rotatePoint({ x: base.c1.x - dx * 0.4, y: base.c1.y + dy * 0.5 }),
          c2: rotatePoint({ x: base.c2.x + dx * 0.3, y: base.c2.y - dy * 0.3 }),
          e: rotatePoint({ x: base.e.x - dx * 0.5, y: base.e.y + dy * 0.4 }),
        };

        // line style
        const alpha = lerp(0.28, 0.52, morphT * 0.5 + 0.5 * Math.abs(Math.sin(t * 0.3 + i)));
        ctx.beginPath();
        ctx.moveTo(cur.s.x, cur.s.y);
        ctx.bezierCurveTo(cur.c1.x, cur.c1.y, cur.c2.x, cur.c2.y, cur.e.x, cur.e.y);
        ctx.strokeStyle = `rgba(26, 26, 46, ${alpha})`;
        ctx.lineWidth = lerp(1.2, 1.6, morphT);
        ctx.stroke();

        // dots at endpoints
        const isMain = i < 11;
        const r1 = isMain ? lerp(4.5, 3.5, morphT) : lerp(3, 2.5, morphT);
        const r2 = isMain ? lerp(4, 3, morphT) : lerp(2.5, 2, morphT);
        const dotAlpha = lerp(0.6, 0.85, morphT);
        const dotCol = isMain ? `rgba(26, 26, 46, ${dotAlpha})` : `rgba(120, 120, 140, ${dotAlpha})`;

        ctx.beginPath();
        ctx.arc(cur.s.x, cur.s.y, r1, 0, Math.PI * 2);
        ctx.fillStyle = dotCol;
        ctx.fill();

        ctx.beginPath();
        ctx.arc(cur.e.x, cur.e.y, r2, 0, Math.PI * 2);
        ctx.fillStyle = dotCol;
        ctx.fill();
      }

      frameRef.current = requestAnimationFrame(render);
    };
    render();

    return () => { window.removeEventListener("resize", rebuild); cancelAnimationFrame(frameRef.current); };
  }, []);

  return <canvas ref={canvasRef} className="absolute inset-0 pointer-events-none" aria-hidden="true" data-testid="canvas-animated-lines" />;
}

export default function LandingPage() {
  const { t } = useTranslation();

  return (
    <div className="relative min-h-screen overflow-hidden" style={{
      background: "linear-gradient(135deg, #f5cdd8 0%, #e4c0e4 20%, #d0b4e4 40%, #c0d0f0 60%, #b0e4e4 80%, #c0ece8 100%)",
    }}>
      <AnimatedLogo />

      <nav className="fixed top-0 w-full z-50" data-testid="landing-nav">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-4 px-8 py-5">
          <span className="text-sm font-medium tracking-wide text-[#1a1a2e]/60">
            {t("app.subtitle", "Intelligent Command Executor")}
          </span>
          <Button variant="outline" className="border-[#1a1a2e]/15 text-[#1a1a2e] bg-white/25 hover:bg-white/40 rounded-full" asChild data-testid="button-login">
            <a href="/api/login">
              {t("auth.login", "Sign In")}
              <ArrowRight className="w-4 h-4" />
            </a>
          </Button>
        </div>
      </nav>

      <section className="relative z-10 flex flex-col min-h-screen px-6" data-testid="landing-hero">
        <div className="flex-1" />
        <div className="text-center pb-20 sm:pb-28 space-y-5">
          <p className="text-sm sm:text-base tracking-[0.15em] uppercase text-[#1a1a2e]/45 max-w-md mx-auto font-light" data-testid="text-hero-tagline">
            {t("landing.tagline", "Does Everything. Anything. Anytime. Anywhere.")}
          </p>
          <div>
            <Button
              size="lg"
              className="bg-[#1a1a2e] text-white hover:bg-[#2a2a3e] rounded-full px-10"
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
        <div className="max-w-6xl mx-auto flex flex-wrap items-end justify-between gap-4 text-[10px] text-[#1a1a2e]/30">
          <div className="flex flex-col gap-0.5">
            <span className="text-[#1a1a2e]/40">Owned by Absolute</span>
            <span>
              <a href="https://absoluteksa.com" target="_blank" rel="noopener noreferrer" className="hover:text-[#1a1a2e]/60 transition-colors" data-testid="link-website">absoluteksa.com</a>
              {" | "}
              <a href="mailto:office@absoluteksa.com" className="hover:text-[#1a1a2e]/60 transition-colors" data-testid="link-email">office@absoluteksa.com</a>
            </span>
          </div>
          <span>{t("landing.allRights", "All rights reserved")} {new Date().getFullYear()}</span>
        </div>
      </footer>
    </div>
  );
}

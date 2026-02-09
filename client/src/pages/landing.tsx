import { useTranslation } from "react-i18next";
import { useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { ArrowRight } from "lucide-react";

interface Pt { x: number; y: number; }
interface Curve { s: Pt; c1: Pt; c2: Pt; e: Pt; }

const N = 20;

function p(x: number, y: number): Pt { return { x, y }; }

function getICE(cx: number, cy: number, sc: number): Curve[] {
  const u = sc * 0.5;
  const h = u * 1.4;
  const y = cy;
  const ix = cx - u * 1.8;
  const ccx = cx;
  const ex = cx + u * 1.8;

  return [
    // I letter (3 curves: vertical stroke + top/bottom serifs)
    { s: p(ix, y - h*0.7), c1: p(ix, y - h*0.23), c2: p(ix, y + h*0.23), e: p(ix, y + h*0.7) },
    { s: p(ix - u*0.35, y - h*0.7), c1: p(ix, y - h*0.73), c2: p(ix, y - h*0.73), e: p(ix + u*0.35, y - h*0.7) },
    { s: p(ix - u*0.35, y + h*0.7), c1: p(ix, y + h*0.73), c2: p(ix, y + h*0.73), e: p(ix + u*0.35, y + h*0.7) },

    // C letter (2 curves: outer arc + inner accent)
    { s: p(ccx + u*0.55, y - h*0.65), c1: p(ccx - u*0.45, y - h*0.85), c2: p(ccx - u*0.45, y + h*0.85), e: p(ccx + u*0.55, y + h*0.65) },
    { s: p(ccx + u*0.5, y - h*0.55), c1: p(ccx - u*0.15, y - h*0.7), c2: p(ccx - u*0.15, y + h*0.7), e: p(ccx + u*0.5, y + h*0.55) },

    // E letter (4 curves: vertical + 3 horizontal bars)
    { s: p(ex - u*0.3, y - h*0.7), c1: p(ex - u*0.3, y - h*0.23), c2: p(ex - u*0.3, y + h*0.23), e: p(ex - u*0.3, y + h*0.7) },
    { s: p(ex - u*0.3, y - h*0.7), c1: p(ex + u*0.05, y - h*0.71), c2: p(ex + u*0.35, y - h*0.71), e: p(ex + u*0.6, y - h*0.7) },
    { s: p(ex - u*0.3, y), c1: p(ex, y - h*0.01), c2: p(ex + u*0.2, y + h*0.01), e: p(ex + u*0.45, y) },
    { s: p(ex - u*0.3, y + h*0.7), c1: p(ex + u*0.05, y + h*0.71), c2: p(ex + u*0.35, y + h*0.71), e: p(ex + u*0.6, y + h*0.7) },

    // decorative accents (11 curves to reach N=20)
    { s: p(ix - u*0.8, y - h*0.9), c1: p(ccx - u*0.3, y - h*1.1), c2: p(ccx + u*0.3, y - h*1.1), e: p(ex + u*0.8, y - h*0.9) },
    { s: p(ix - u*0.8, y + h*0.9), c1: p(ccx - u*0.3, y + h*1.1), c2: p(ccx + u*0.3, y + h*1.1), e: p(ex + u*0.8, y + h*0.9) },
    { s: p(ix - u*0.7, y - h*0.5), c1: p(ix - u*0.85, y - h*0.15), c2: p(ix - u*0.85, y + h*0.15), e: p(ix - u*0.7, y + h*0.5) },
    { s: p(ex + u*0.75, y - h*0.5), c1: p(ex + u*0.9, y - h*0.15), c2: p(ex + u*0.9, y + h*0.15), e: p(ex + u*0.75, y + h*0.5) },
    { s: p(ix + u*0.4, y - h*0.1), c1: p(ix + u*0.7, y - h*0.15), c2: p(ccx - u*0.5, y + h*0.05), e: p(ccx - u*0.35, y) },
    { s: p(ccx + u*0.6, y), c1: p(ccx + u*0.85, y + h*0.05), c2: p(ex - u*0.65, y - h*0.05), e: p(ex - u*0.4, y) },
    { s: p(ix - u*0.6, y - h*1.0), c1: p(ix - u*0.3, y - h*1.15), c2: p(ix + u*0.1, y - h*1.1), e: p(ix + u*0.4, y - h*0.95) },
    { s: p(ex - u*0.3, y + h*0.95), c1: p(ex + u*0.1, y + h*1.1), c2: p(ex + u*0.5, y + h*1.15), e: p(ex + u*0.8, y + h*1.0) },
    { s: p(ix, y - h*1.05), c1: p(ccx - u*0.5, y - h*1.2), c2: p(ccx + u*0.5, y - h*1.2), e: p(ex, y - h*1.05) },
    { s: p(ix, y + h*1.05), c1: p(ccx - u*0.5, y + h*1.2), c2: p(ccx + u*0.5, y + h*1.2), e: p(ex, y + h*1.05) },
    { s: p(ex + u*0.7, y - h*0.85), c1: p(ex + u*0.95, y - h*0.45), c2: p(ex + u*0.95, y + h*0.45), e: p(ex + u*0.7, y + h*0.85) },
  ];
}

function getStar(cx: number, cy: number, sc: number): Curve[] {
  const r = sc * 0.95;
  const ri = r * 0.38;
  const pts: Pt[] = [];

  for (let i = 0; i < 10; i++) {
    const angle = (Math.PI / 2) * -1 + (Math.PI / 5) * i;
    const radius = i % 2 === 0 ? r : ri;
    pts.push(p(cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius));
  }

  const curves: Curve[] = [];

  for (let i = 0; i < 10; i++) {
    const s = pts[i];
    const e = pts[(i + 1) % 10];
    const mx = (s.x + e.x) / 2;
    const my = (s.y + e.y) / 2;
    const dx = (e.x - s.x) * 0.15;
    const dy = (e.y - s.y) * 0.15;
    curves.push({
      s,
      c1: p(mx - dy, my + dx),
      c2: p(mx + dy, my - dx),
      e,
    });
  }

  for (let i = 0; i < 5; i++) {
    const tip = pts[i * 2];
    const opp = pts[((i * 2) + 5) % 10];
    const mx = cx;
    const my = cy;
    curves.push({
      s: tip,
      c1: p(mx + (tip.x - mx) * 0.3, my + (tip.y - my) * 0.3),
      c2: p(mx + (opp.x - mx) * 0.3, my + (opp.y - my) * 0.3),
      e: opp,
    });
  }

  const orbitR = r * 1.15;
  for (let i = 0; i < 3; i++) {
    const a1 = (Math.PI * 2 / 3) * i;
    const a2 = a1 + Math.PI * 2 / 3;
    const cpR = orbitR * 0.55;
    curves.push({
      s: p(cx + Math.cos(a1) * orbitR, cy + Math.sin(a1) * orbitR),
      c1: p(cx + Math.cos(a1 + 0.5) * cpR * 1.8, cy + Math.sin(a1 + 0.5) * cpR * 1.8),
      c2: p(cx + Math.cos(a2 - 0.5) * cpR * 1.8, cy + Math.sin(a2 - 0.5) * cpR * 1.8),
      e: p(cx + Math.cos(a2) * orbitR, cy + Math.sin(a2) * orbitR),
    });
  }

  curves.push({
    s: p(cx - r * 0.15, cy - r * 0.15),
    c1: p(cx + r * 0.15, cy - r * 0.15),
    c2: p(cx + r * 0.15, cy + r * 0.15),
    e: p(cx - r * 0.15, cy + r * 0.15),
  });
  curves.push({
    s: p(cx + r * 0.15, cy - r * 0.15),
    c1: p(cx - r * 0.15, cy - r * 0.15),
    c2: p(cx - r * 0.15, cy + r * 0.15),
    e: p(cx + r * 0.15, cy + r * 0.15),
  });

  while (curves.length > N) curves.pop();
  while (curves.length < N) {
    curves.push({
      s: p(cx, cy),
      c1: p(cx + r * 0.05, cy + r * 0.05),
      c2: p(cx - r * 0.05, cy - r * 0.05),
      e: p(cx, cy),
    });
  }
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
  const netRef = useRef<Curve[]>([]);
  const codeRef = useRef<Curve[]>([]);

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
      const sc = Math.min(w * 0.3, h * 0.25, 200);
      netRef.current = getStar(w / 2, cy, sc);
      codeRef.current = getICE(w / 2, cy, sc);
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

      const net = netRef.current;
      const code = codeRef.current;
      if (!net.length || !code.length) { frameRef.current = requestAnimationFrame(render); return; }

      const pos = (t % PHASE) / PHASE;

      let morphT: number;
      if (pos < 0.18) morphT = 0;
      else if (pos < 0.35) morphT = ease((pos - 0.18) / 0.17);
      else if (pos < 0.60) morphT = 1;
      else if (pos < 0.77) morphT = 1 - ease((pos - 0.60) / 0.17);
      else morphT = 0;

      const breath = Math.sin(t * 0.6) * 0.01 * (1 - morphT);
      const rot = Math.sin(t * 0.12) * 0.03 * (1 - morphT);
      const cosR = Math.cos(rot);
      const sinR = Math.sin(rot);
      const pvX = w / 2;
      const pvY = h * 0.4;

      function rPt(pt: Pt): Pt {
        const dx = pt.x - pvX;
        const dy = pt.y - pvY;
        return { x: pvX + dx * cosR - dy * sinR + dx * breath, y: pvY + dx * sinR + dy * cosR + dy * breath };
      }

      for (let i = 0; i < N; i++) {
        const drift = 1 - morphT * 0.97;
        const dx = Math.sin(t * 0.3 + i * 2.1) * 4 * drift;
        const dy = Math.cos(t * 0.25 + i * 1.7) * 3 * drift;

        const base = lCv(net[i], code[i], morphT);
        const cur: Curve = {
          s: rPt({ x: base.s.x + dx, y: base.s.y + dy }),
          c1: rPt({ x: base.c1.x - dx * 0.3, y: base.c1.y + dy * 0.4 }),
          c2: rPt({ x: base.c2.x + dx * 0.2, y: base.c2.y - dy * 0.25 }),
          e: rPt({ x: base.e.x - dx * 0.4, y: base.e.y + dy * 0.3 }),
        };

        const isStructure = i < 13;
        const a = isStructure ? lerp(0.3, 0.65, morphT) : lerp(0.18, 0.35, morphT);
        const alpha = a + 0.04 * Math.sin(t * 0.25 + i);

        ctx.beginPath();
        ctx.moveTo(cur.s.x, cur.s.y);
        ctx.bezierCurveTo(cur.c1.x, cur.c1.y, cur.c2.x, cur.c2.y, cur.e.x, cur.e.y);
        ctx.strokeStyle = `rgba(26, 26, 46, ${alpha})`;
        ctx.lineWidth = isStructure ? lerp(1.3, 2.0, morphT) : lerp(0.9, 1.2, morphT);
        ctx.stroke();

        const r1 = isStructure ? lerp(5, 3.5, morphT) : lerp(3, 2, morphT);
        const r2 = isStructure ? lerp(4.5, 3, morphT) : lerp(2.5, 1.8, morphT);
        const dAlpha = isStructure ? lerp(0.55, 0.85, morphT) : lerp(0.35, 0.5, morphT);
        const dCol = isStructure ? `rgba(26, 26, 46, ${dAlpha})` : `rgba(100, 100, 120, ${dAlpha})`;

        ctx.beginPath();
        ctx.arc(cur.s.x, cur.s.y, r1, 0, Math.PI * 2);
        ctx.fillStyle = dCol;
        ctx.fill();
        ctx.beginPath();
        ctx.arc(cur.e.x, cur.e.y, r2, 0, Math.PI * 2);
        ctx.fillStyle = dCol;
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

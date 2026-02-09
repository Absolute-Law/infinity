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
  const sp = s * 0.45;
  const h = s * 0.8;
  const oy = cy;

  const lx = cx - sp * 3.8;
  const ix = cx - sp * 1.8;
  const cxL = cx;
  const ex = cx + sp * 1.8;
  const slx = cx + sp * 3.1;
  const rx = cx + sp * 4.0;

  return [
    // < bracket (2 curves)
    { s: p(lx + sp*0.7, oy - h*0.75), c1: p(lx + sp*0.35, oy - h*0.38), c2: p(lx + sp*0.05, oy - h*0.05), e: p(lx, oy) },
    { s: p(lx, oy), c1: p(lx + sp*0.05, oy + h*0.05), c2: p(lx + sp*0.35, oy + h*0.38), e: p(lx + sp*0.7, oy + h*0.75) },

    // I letter (2 curves)
    { s: p(ix, oy - h*0.7), c1: p(ix, oy - h*0.23), c2: p(ix, oy + h*0.23), e: p(ix, oy + h*0.7) },
    { s: p(ix - sp*0.3, oy - h*0.7), c1: p(ix, oy - h*0.73), c2: p(ix, oy + h*0.73), e: p(ix + sp*0.3, oy + h*0.7) },

    // C letter (2 curves)
    { s: p(cxL + sp*0.6, oy - h*0.65), c1: p(cxL - sp*0.4, oy - h*0.85), c2: p(cxL - sp*0.4, oy + h*0.85), e: p(cxL + sp*0.6, oy + h*0.65) },
    { s: p(cxL + sp*0.65, oy - h*0.6), c1: p(cxL - sp*0.1, oy - h*0.75), c2: p(cxL - sp*0.1, oy + h*0.75), e: p(cxL + sp*0.65, oy + h*0.6) },

    // E letter (4 curves)
    { s: p(ex - sp*0.3, oy - h*0.7), c1: p(ex - sp*0.3, oy - h*0.23), c2: p(ex - sp*0.3, oy + h*0.23), e: p(ex - sp*0.3, oy + h*0.7) },
    { s: p(ex - sp*0.3, oy - h*0.7), c1: p(ex + sp*0.05, oy - h*0.71), c2: p(ex + sp*0.35, oy - h*0.71), e: p(ex + sp*0.6, oy - h*0.7) },
    { s: p(ex - sp*0.3, oy), c1: p(ex, oy - h*0.01), c2: p(ex + sp*0.2, oy + h*0.01), e: p(ex + sp*0.45, oy) },
    { s: p(ex - sp*0.3, oy + h*0.7), c1: p(ex + sp*0.05, oy + h*0.71), c2: p(ex + sp*0.35, oy + h*0.71), e: p(ex + sp*0.6, oy + h*0.7) },

    // / slash (1 curve)
    { s: p(slx + sp*0.25, oy - h*0.75), c1: p(slx + sp*0.1, oy - h*0.25), c2: p(slx - sp*0.1, oy + h*0.25), e: p(slx - sp*0.25, oy + h*0.75) },

    // > bracket (2 curves)
    { s: p(rx - sp*0.7, oy - h*0.75), c1: p(rx - sp*0.35, oy - h*0.38), c2: p(rx - sp*0.05, oy - h*0.05), e: p(rx, oy) },
    { s: p(rx, oy), c1: p(rx - sp*0.05, oy + h*0.05), c2: p(rx - sp*0.35, oy + h*0.38), e: p(rx - sp*0.7, oy + h*0.75) },

    // decorative accents (5 curves)
    { s: p(lx - sp*0.2, oy - h*1.0), c1: p(ix, oy - h*1.15), c2: p(ex, oy - h*1.15), e: p(rx + sp*0.2, oy - h*1.0) },
    { s: p(lx - sp*0.2, oy + h*1.0), c1: p(ix, oy + h*1.15), c2: p(ex, oy + h*1.15), e: p(rx + sp*0.2, oy + h*1.0) },
    { s: p(lx - sp*0.35, oy - h*0.5), c1: p(lx - sp*0.45, oy - h*0.15), c2: p(lx - sp*0.45, oy + h*0.15), e: p(lx - sp*0.35, oy + h*0.5) },
    { s: p(rx + sp*0.35, oy - h*0.5), c1: p(rx + sp*0.45, oy - h*0.15), c2: p(rx + sp*0.45, oy + h*0.15), e: p(rx + sp*0.35, oy + h*0.5) },
    { s: p(rx + sp*0.5, oy - h*0.55), c1: p(rx + sp*0.5, oy - h*0.18), c2: p(rx + sp*0.5, oy + h*0.18), e: p(rx + sp*0.5, oy + h*0.55) },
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
      const sc = Math.min(w * 0.32, h * 0.26, 220);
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

      const logoBreath = Math.sin(t * 0.6) * 0.012 * (1 - morphT);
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
        const driftAmt = 1 - morphT * 0.95;
        const dx = Math.sin(t * 0.35 + i * 2.3) * 5 * driftAmt;
        const dy = Math.cos(t * 0.28 + i * 1.9) * 4 * driftAmt;

        const base = lCv(logo[i], ice[i], morphT);

        const cur: Curve = {
          s: rotatePoint({ x: base.s.x + dx, y: base.s.y + dy }),
          c1: rotatePoint({ x: base.c1.x - dx * 0.4, y: base.c1.y + dy * 0.5 }),
          c2: rotatePoint({ x: base.c2.x + dx * 0.3, y: base.c2.y - dy * 0.3 }),
          e: rotatePoint({ x: base.e.x - dx * 0.5, y: base.e.y + dy * 0.4 }),
        };

        const isICELetter = i >= 2 && i < 10;
        const isBracket = i < 2 || i === 10 || i >= 11 && i < 13;
        const isAccent = i >= 13;

        let alpha: number, lw: number;
        if (isICELetter) {
          alpha = lerp(0.5, 0.95, morphT) + 0.03 * Math.sin(t * 0.3 + i);
          lw = lerp(2.2, 3.5, morphT);
        } else if (isBracket) {
          alpha = lerp(0.3, 0.5, morphT) + 0.03 * Math.sin(t * 0.3 + i);
          lw = lerp(1.8, 2.2, morphT);
        } else {
          alpha = lerp(0.2, 0.35, morphT) + 0.03 * Math.sin(t * 0.3 + i);
          lw = lerp(1.4, 1.6, morphT);
        }

        ctx.beginPath();
        ctx.moveTo(cur.s.x, cur.s.y);
        ctx.bezierCurveTo(cur.c1.x, cur.c1.y, cur.c2.x, cur.c2.y, cur.e.x, cur.e.y);
        ctx.strokeStyle = isICELetter ? `rgba(10, 10, 30, ${alpha})` : `rgba(80, 80, 110, ${alpha})`;
        ctx.lineWidth = lw;
        ctx.lineCap = "round";
        ctx.stroke();

        const r1 = isICELetter ? lerp(5.5, 5, morphT) : isAccent ? lerp(3, 2, morphT) : lerp(4.5, 3.5, morphT);
        const r2 = isICELetter ? lerp(5, 4.5, morphT) : isAccent ? lerp(2.5, 1.8, morphT) : lerp(4, 3, morphT);
        const dotAlpha = isICELetter ? lerp(0.7, 0.95, morphT) : isBracket ? lerp(0.4, 0.55, morphT) : lerp(0.3, 0.45, morphT);
        const dotCol = isICELetter ? `rgba(10, 10, 30, ${dotAlpha})` : `rgba(120, 120, 140, ${dotAlpha})`;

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
          <p className="text-sm sm:text-base tracking-[0.15em] uppercase text-[#1a1a2e] max-w-md mx-auto font-medium" data-testid="text-hero-tagline">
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

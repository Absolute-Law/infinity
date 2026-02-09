import { useTranslation } from "react-i18next";
import { useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { ArrowRight, Languages } from "lucide-react";

interface Pt { x: number; y: number; }
interface Curve { s: Pt; c1: Pt; c2: Pt; e: Pt; }

const N = 18;

function p(x: number, y: number): Pt { return { x, y }; }

function getICE(cx: number, cy: number, sc: number): Curve[] {
  const u = sc * 0.42;
  const H = sc * 0.65;
  const y = cy;

  const straight = (a: Pt, b: Pt): Curve => ({
    s: a, e: b,
    c1: p(a.x + (b.x - a.x) * 0.333, a.y + (b.y - a.y) * 0.333),
    c2: p(a.x + (b.x - a.x) * 0.667, a.y + (b.y - a.y) * 0.667),
  });

  const bx = cx - u * 3.6;
  const iX = cx - u * 1.7;
  const cX = cx + u * 0.1;
  const eX = cx + u * 2.0;
  const sX = cx + u * 3.3;
  const gx = cx + u * 4.1;

  return [
    // < bracket (2 straight lines)
    straight(p(bx + u * 0.65, y - H), p(bx, y)),
    straight(p(bx, y), p(bx + u * 0.65, y + H)),

    // I letter (2 straight lines: vertical stem + top serif)
    straight(p(iX, y - H), p(iX, y + H)),
    straight(p(iX - u * 0.25, y - H), p(iX + u * 0.25, y - H)),

    // C letter (2 curves forming one continuous open arc)
    { s: p(cX + u * 0.55, y - H), c1: p(cX - u * 0.15, y - H * 1.05), c2: p(cX - u * 0.55, y - H * 0.45), e: p(cX - u * 0.55, y) },
    { s: p(cX - u * 0.55, y), c1: p(cX - u * 0.55, y + H * 0.45), c2: p(cX - u * 0.15, y + H * 1.05), e: p(cX + u * 0.55, y + H) },

    // E letter (4 straight lines: stem + 3 horizontals)
    straight(p(eX - u * 0.25, y - H), p(eX - u * 0.25, y + H)),
    straight(p(eX - u * 0.25, y - H), p(eX + u * 0.5, y - H)),
    straight(p(eX - u * 0.25, y), p(eX + u * 0.35, y)),
    straight(p(eX - u * 0.25, y + H), p(eX + u * 0.5, y + H)),

    // / slash (1 straight line)
    straight(p(sX + u * 0.2, y - H), p(sX - u * 0.2, y + H)),

    // > bracket (2 straight lines)
    straight(p(gx - u * 0.65, y - H), p(gx, y)),
    straight(p(gx, y), p(gx - u * 0.65, y + H)),

    // decorative accents (5 curves - subtle framing)
    { s: p(bx - u * 0.15, y - H * 1.2), c1: p(cx - u, y - H * 1.35), c2: p(cx + u, y - H * 1.35), e: p(gx + u * 0.15, y - H * 1.2) },
    { s: p(bx - u * 0.15, y + H * 1.2), c1: p(cx - u, y + H * 1.35), c2: p(cx + u, y + H * 1.35), e: p(gx + u * 0.15, y + H * 1.2) },
    straight(p(bx - u * 0.3, y - H * 0.6), p(bx - u * 0.3, y + H * 0.6)),
    straight(p(gx + u * 0.3, y - H * 0.6), p(gx + u * 0.3, y + H * 0.6)),
    straight(p(gx + u * 0.45, y - H * 0.5), p(gx + u * 0.45, y + H * 0.5)),
  ];
}

function getLogo(cx: number, cy: number, sc: number): Curve[] {
  const r1 = sc * 0.95;
  const r2 = r1 * 0.55;

  const ring = (r: number, n: number, offset: number = 0): Pt[] => {
    const pts: Pt[] = [];
    for (let i = 0; i < n; i++) {
      const a = (Math.PI * 2 * i) / n - Math.PI / 2 + offset;
      pts.push(p(cx + Math.cos(a) * r, cy + Math.sin(a) * r));
    }
    return pts;
  };

  const outer = ring(r1, 6);
  const mid = ring(r2, 6, Math.PI / 6);
  const c = p(cx, cy);

  const straight = (a: Pt, b: Pt): Curve => ({
    s: a, e: b,
    c1: p(a.x + (b.x - a.x) * 0.333, a.y + (b.y - a.y) * 0.333),
    c2: p(a.x + (b.x - a.x) * 0.667, a.y + (b.y - a.y) * 0.667),
  });

  const curves: Curve[] = [];

  // outer hexagon edges (6)
  for (let i = 0; i < 6; i++) {
    curves.push(straight(outer[i], outer[(i + 1) % 6]));
  }

  // neural spokes: center to each mid-ring node (6)
  for (let i = 0; i < 6; i++) {
    curves.push(straight(c, mid[i]));
  }

  // cross connections: each mid node to its two neighboring outer vertices (6)
  for (let i = 0; i < 6; i++) {
    curves.push(straight(mid[i], outer[(i + 1) % 6]));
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
          c1: rotatePoint({ x: base.c1.x + dx, y: base.c1.y + dy }),
          c2: rotatePoint({ x: base.c2.x + dx, y: base.c2.y + dy }),
          e: rotatePoint({ x: base.e.x + dx, y: base.e.y + dy }),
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
  const { t, i18n } = useTranslation();

  const toggleLang = () => {
    const next = i18n.language === "ar-SA" ? "en-US" : "ar-SA";
    i18n.changeLanguage(next);
    document.documentElement.dir = next === "ar-SA" ? "rtl" : "ltr";
    document.documentElement.lang = next;
  };

  return (
    <div className="relative min-h-screen overflow-hidden" style={{
      background: "linear-gradient(135deg, #f5cdd8 0%, #e4c0e4 20%, #d0b4e4 40%, #c0d0f0 60%, #b0e4e4 80%, #c0ece8 100%)",
    }}>
      <AnimatedLogo />

      <nav className="fixed top-0 w-full z-50" data-testid="landing-nav">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-4 px-8 py-5">
          <span className="text-sm font-medium tracking-wide text-[#1a1a2e]/60">
            {t("app.subtitle", "Infinite · Control · Everywhere")}
          </span>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="icon"
              className="border-[#1a1a2e]/15 text-[#1a1a2e] bg-white/25 hover:bg-white/40 rounded-full"
              onClick={toggleLang}
              data-testid="button-lang-toggle"
            >
              <Languages className="w-4 h-4" />
            </Button>
            <Button variant="outline" className="border-[#1a1a2e]/15 text-[#1a1a2e] bg-white/25 hover:bg-white/40 rounded-full" asChild data-testid="button-login">
              <a href="/api/login">
                {t("auth.login", "Sign In")}
                <ArrowRight className="w-4 h-4" />
              </a>
            </Button>
          </div>
        </div>
      </nav>

      <section className="relative z-10 flex flex-col min-h-screen px-6" data-testid="landing-hero">
        <div className="flex-1" />
        <div className="text-center pb-20 sm:pb-28 space-y-4">
          <p className="text-lg sm:text-xl font-semibold tracking-[0.08em] text-[#1a1a2e]/80" data-testid="text-hero-subtitle">
            {t("app.subtitle", "Infinite · Control · Everywhere")}
          </p>
          <p className="text-sm sm:text-base tracking-[0.15em] uppercase text-[#1a1a2e] max-w-md mx-auto font-medium" data-testid="text-hero-tagline">
            {t("landing.tagline", "Does Everything. Anything. Anytime. Anywhere.")}
          </p>
          <div className="pt-1">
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

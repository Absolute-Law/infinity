import { useTranslation } from "react-i18next";
import { useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { ArrowRight } from "lucide-react";

interface Pt { x: number; y: number; }
interface Curve { s: Pt; c1: Pt; c2: Pt; e: Pt; }

const N = 20;

function p(x: number, y: number): Pt { return { x, y }; }

function getCodeTag(cx: number, cy: number, sc: number): Curve[] {
  const u = sc * 0.45;
  const h = u * 1.6;
  const y = cy;

  const lx = cx - u * 3.6;  // < bracket
  const ix = cx - u * 1.7;  // I
  const ccx = cx;            // C
  const ex = cx + u * 1.7;  // E
  const slx = cx + u * 3.0; // /
  const rx = cx + u * 3.9;  // > bracket

  return [
    // < bracket (2 curves)
    { s: p(lx + u*0.7, y - h*0.7), c1: p(lx + u*0.35, y - h*0.35), c2: p(lx + u*0.05, y - h*0.05), e: p(lx, y) },
    { s: p(lx, y), c1: p(lx + u*0.05, y + h*0.05), c2: p(lx + u*0.35, y + h*0.35), e: p(lx + u*0.7, y + h*0.7) },

    // I letter (2 curves: vertical + top serif)
    { s: p(ix, y - h*0.65), c1: p(ix, y - h*0.22), c2: p(ix, y + h*0.22), e: p(ix, y + h*0.65) },
    { s: p(ix - u*0.25, y - h*0.65), c1: p(ix, y - h*0.68), c2: p(ix, y + h*0.68), e: p(ix + u*0.25, y + h*0.65) },

    // C letter (2 curves: outer arc + inner arc)
    { s: p(ccx + u*0.55, y - h*0.6), c1: p(ccx - u*0.35, y - h*0.8), c2: p(ccx - u*0.35, y + h*0.8), e: p(ccx + u*0.55, y + h*0.6) },
    { s: p(ccx + u*0.6, y - h*0.55), c1: p(ccx - u*0.1, y - h*0.7), c2: p(ccx - u*0.1, y + h*0.7), e: p(ccx + u*0.6, y + h*0.55) },

    // E letter (4 curves: vertical + 3 bars)
    { s: p(ex - u*0.25, y - h*0.65), c1: p(ex - u*0.25, y - h*0.22), c2: p(ex - u*0.25, y + h*0.22), e: p(ex - u*0.25, y + h*0.65) },
    { s: p(ex - u*0.25, y - h*0.65), c1: p(ex + u*0.05, y - h*0.66), c2: p(ex + u*0.3, y - h*0.66), e: p(ex + u*0.55, y - h*0.65) },
    { s: p(ex - u*0.25, y), c1: p(ex, y - h*0.01), c2: p(ex + u*0.2, y + h*0.01), e: p(ex + u*0.4, y) },
    { s: p(ex - u*0.25, y + h*0.65), c1: p(ex + u*0.05, y + h*0.66), c2: p(ex + u*0.3, y + h*0.66), e: p(ex + u*0.55, y + h*0.65) },

    // / slash (1 curve)
    { s: p(slx + u*0.25, y - h*0.7), c1: p(slx + u*0.1, y - h*0.23), c2: p(slx - u*0.1, y + h*0.23), e: p(slx - u*0.25, y + h*0.7) },

    // > bracket (2 curves)
    { s: p(rx - u*0.7, y - h*0.7), c1: p(rx - u*0.35, y - h*0.35), c2: p(rx - u*0.05, y - h*0.05), e: p(rx, y) },
    { s: p(rx, y), c1: p(rx - u*0.05, y + h*0.05), c2: p(rx - u*0.35, y + h*0.35), e: p(rx - u*0.7, y + h*0.7) },

    // decorative code accents (7 curves)
    // top flow above letters
    { s: p(lx - u*0.3, y - h*0.95), c1: p(ix, y - h*1.1), c2: p(ex, y - h*1.1), e: p(rx + u*0.3, y - h*0.95) },
    // bottom flow below letters
    { s: p(lx - u*0.3, y + h*0.95), c1: p(ix, y + h*1.1), c2: p(ex, y + h*1.1), e: p(rx + u*0.3, y + h*0.95) },
    // left vertical accent
    { s: p(lx - u*0.4, y - h*0.5), c1: p(lx - u*0.5, y - h*0.15), c2: p(lx - u*0.5, y + h*0.15), e: p(lx - u*0.4, y + h*0.5) },
    // right vertical accent
    { s: p(rx + u*0.4, y - h*0.5), c1: p(rx + u*0.5, y - h*0.15), c2: p(rx + u*0.5, y + h*0.15), e: p(rx + u*0.4, y + h*0.5) },
    // center connector I-C
    { s: p(ix + u*0.3, y), c1: p(ix + u*0.6, y - h*0.04), c2: p(ccx - u*0.4, y + h*0.04), e: p(ccx - u*0.2, y) },
    // center connector C-E
    { s: p(ccx + u*0.65, y), c1: p(ccx + u*0.9, y + h*0.04), c2: p(ex - u*0.6, y - h*0.04), e: p(ex - u*0.3, y) },
    // cursor blink line after >
    { s: p(rx + u*0.6, y - h*0.5), c1: p(rx + u*0.6, y - h*0.17), c2: p(rx + u*0.6, y + h*0.17), e: p(rx + u*0.6, y + h*0.5) },
  ];
}

function getNeuralNet(cx: number, cy: number, sc: number): Curve[] {
  const s = sc;

  // 3-layer neural network: 3 input nodes -> 4 hidden nodes -> 3 output nodes
  const layerGap = s * 0.9;
  const inputY = [-s*0.6, 0, s*0.6];
  const hiddenY = [-s*0.75, -s*0.25, s*0.25, s*0.75];
  const outputY = [-s*0.6, 0, s*0.6];

  const inX = cx - layerGap;
  const hidX = cx;
  const outX = cx + layerGap;

  const curves: Curve[] = [];

  // input -> hidden connections (3 * 4 = 12, but we need to pick best ones)
  // We'll use 8 main connections
  const connections: [number, number, number, number][] = [
    [inX, inputY[0], hidX, hiddenY[0]],
    [inX, inputY[0], hidX, hiddenY[1]],
    [inX, inputY[1], hidX, hiddenY[1]],
    [inX, inputY[1], hidX, hiddenY[2]],
    [inX, inputY[2], hidX, hiddenY[2]],
    [inX, inputY[2], hidX, hiddenY[3]],
    [hidX, hiddenY[0], outX, outputY[0]],
    [hidX, hiddenY[1], outX, outputY[0]],
    [hidX, hiddenY[1], outX, outputY[1]],
    [hidX, hiddenY[2], outX, outputY[1]],
    [hidX, hiddenY[2], outX, outputY[2]],
    [hidX, hiddenY[3], outX, outputY[2]],
  ];

  for (const [x1, y1, x2, y2] of connections) {
    const mx = (x1 + x2) / 2;
    curves.push({
      s: p(x1, cy + y1),
      c1: p(mx, cy + y1),
      c2: p(mx, cy + y2),
      e: p(x2, cy + y2),
    });
  }

  // skip connections (input to output, through center - 2 curves)
  curves.push({
    s: p(inX, cy + inputY[0]),
    c1: p(cx, cy + inputY[0] - s*0.3),
    c2: p(cx, cy + outputY[0] - s*0.3),
    e: p(outX, cy + outputY[0]),
  });
  curves.push({
    s: p(inX, cy + inputY[2]),
    c1: p(cx, cy + inputY[2] + s*0.3),
    c2: p(cx, cy + outputY[2] + s*0.3),
    e: p(outX, cy + outputY[2]),
  });

  // outer frame arcs (4 curves)
  curves.push({
    s: p(inX - s*0.4, cy - s*0.9),
    c1: p(cx - s*0.2, cy - s*1.15),
    c2: p(cx + s*0.2, cy - s*1.15),
    e: p(outX + s*0.4, cy - s*0.9),
  });
  curves.push({
    s: p(inX - s*0.4, cy + s*0.9),
    c1: p(cx - s*0.2, cy + s*1.15),
    c2: p(cx + s*0.2, cy + s*1.15),
    e: p(outX + s*0.4, cy + s*0.9),
  });

  // 2 extra vertical accent curves on sides
  curves.push({
    s: p(inX - s*0.45, cy - s*0.85),
    c1: p(inX - s*0.55, cy - s*0.3),
    c2: p(inX - s*0.55, cy + s*0.3),
    e: p(inX - s*0.45, cy + s*0.85),
  });
  curves.push({
    s: p(outX + s*0.45, cy - s*0.85),
    c1: p(outX + s*0.55, cy - s*0.3),
    c2: p(outX + s*0.55, cy + s*0.3),
    e: p(outX + s*0.45, cy + s*0.85),
  });

  while (curves.length > N) curves.pop();
  while (curves.length < N) {
    curves.push({
      s: p(cx, cy),
      c1: p(cx + s*0.1, cy + s*0.1),
      c2: p(cx - s*0.1, cy - s*0.1),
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
      netRef.current = getNeuralNet(w / 2, cy, sc);
      codeRef.current = getCodeTag(w / 2, cy, sc);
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

        const netR = 10, netG = 10, netB = 10;
        const codeR = 0, codeG = 200, codeB = 100;

        const r = Math.round(lerp(netR, codeR, morphT));
        const g = Math.round(lerp(netG, codeG, morphT));
        const b = Math.round(lerp(netB, codeB, morphT));

        const alphaMain = isStructure ? lerp(0.85, 1.0, morphT) : lerp(0.5, 0.7, morphT);
        const alpha = alphaMain + 0.03 * Math.sin(t * 0.25 + i);

        ctx.beginPath();
        ctx.moveTo(cur.s.x, cur.s.y);
        ctx.bezierCurveTo(cur.c1.x, cur.c1.y, cur.c2.x, cur.c2.y, cur.e.x, cur.e.y);
        ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${alpha})`;
        ctx.lineWidth = isStructure ? lerp(2.0, 2.8, morphT) : lerp(1.2, 1.6, morphT);
        ctx.stroke();

        if (morphT > 0.3 && isStructure) {
          ctx.shadowColor = `rgba(0, 220, 120, ${morphT * 0.4})`;
          ctx.shadowBlur = morphT * 8;
          ctx.stroke();
          ctx.shadowColor = "transparent";
          ctx.shadowBlur = 0;
        }

        const r1 = isStructure ? lerp(5.5, 4, morphT) : lerp(3.5, 2.5, morphT);
        const r2 = isStructure ? lerp(5, 3.5, morphT) : lerp(3, 2, morphT);
        const dAlpha = isStructure ? lerp(0.8, 1.0, morphT) : lerp(0.5, 0.65, morphT);
        const dCol = `rgba(${r}, ${g}, ${b}, ${dAlpha})`;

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

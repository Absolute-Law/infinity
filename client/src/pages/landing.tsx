import { useTranslation } from "react-i18next";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  ArrowRight,
  Languages,
  Terminal,
  Shield,
  Cpu,
  Globe,
  Layers,
  Zap,
  Code2,
  Database,
  Bot,
  FolderKanban,
  ChevronDown,
} from "lucide-react";

interface Pt { x: number; y: number; }
interface Curve { s: Pt; c1: Pt; c2: Pt; e: Pt; }

const N = 18;

function p(x: number, y: number): Pt { return { x, y }; }

function getInfinity(cx: number, cy: number, sc: number): Curve[] {
  const r = sc * 1.8;
  const h = r * 0.55;
  const w = r * 1.1;
  const straight = (a: Pt, b: Pt): Curve => ({
    s: a, e: b,
    c1: p(a.x + (b.x - a.x) * 0.333, a.y + (b.y - a.y) * 0.333),
    c2: p(a.x + (b.x - a.x) * 0.667, a.y + (b.y - a.y) * 0.667),
  });

  const curves: Curve[] = [];
  const segs = 8;
  for (let i = 0; i < segs; i++) {
    const t0 = (i / segs) * Math.PI * 2;
    const t1 = ((i + 1) / segs) * Math.PI * 2;
    const infX = (t: number) => cx + w * Math.cos(t) / (1 + Math.sin(t) * Math.sin(t));
    const infY = (t: number) => cy + h * Math.sin(t) * Math.cos(t) / (1 + Math.sin(t) * Math.sin(t));
    const tA = t0, tB = t0 + (t1 - t0) / 3, tC = t0 + 2 * (t1 - t0) / 3, tD = t1;
    curves.push({
      s: p(infX(tA), infY(tA)),
      c1: p(infX(tB), infY(tB)),
      c2: p(infX(tC), infY(tC)),
      e: p(infX(tD), infY(tD)),
    });
  }

  const innerR = r * 0.35;
  const innerSegs = 4;
  for (let i = 0; i < innerSegs; i++) {
    const t0 = (i / innerSegs) * Math.PI * 2;
    const t1 = ((i + 1) / innerSegs) * Math.PI * 2;
    const infX = (t: number) => cx + innerR * Math.cos(t) / (1 + Math.sin(t) * Math.sin(t)) * 1.8;
    const infY = (t: number) => cy + innerR * Math.sin(t) * Math.cos(t) / (1 + Math.sin(t) * Math.sin(t)) * 1.8;
    curves.push({
      s: p(infX(t0), infY(t0)),
      c1: p(infX(t0 + (t1 - t0) / 3), infY(t0 + (t1 - t0) / 3)),
      c2: p(infX(t0 + 2 * (t1 - t0) / 3), infY(t0 + 2 * (t1 - t0) / 3)),
      e: p(infX(t1), infY(t1)),
    });
  }

  curves.push(straight(p(cx - w * 0.15, cy - h * 0.8), p(cx + w * 0.15, cy + h * 0.8)));
  curves.push(straight(p(cx - w * 0.1, cy - h * 0.5), p(cx + w * 0.1, cy + h * 0.5)));
  curves.push(straight(p(cx + w * 0.85, cy - h * 0.4), p(cx + w * 1.1, cy - h * 0.7)));
  curves.push(straight(p(cx - w * 1.1, cy + h * 0.7), p(cx - w * 0.85, cy + h * 0.4)));
  curves.push(straight(p(cx + w * 0.85, cy + h * 0.4), p(cx + w * 1.1, cy + h * 0.7)));
  curves.push(straight(p(cx - w * 1.1, cy - h * 0.7), p(cx - w * 0.85, cy - h * 0.4)));

  while (curves.length > N) curves.pop();
  while (curves.length < N) {
    curves.push(straight(p(cx, cy), p(cx + 0.01, cy + 0.01)));
  }
  return curves;
}

function getLogo(cx: number, cy: number, sc: number): Curve[] {
  const r1 = sc * 0.95;
  const r2 = r1 * 0.5;

  const hexPt = (r: number, i: number, n: number, offset: number = 0): Pt => {
    const a = (Math.PI * 2 * i) / n - Math.PI / 2 + offset;
    return p(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
  };

  const c = p(cx, cy);
  const outer: Pt[] = [];
  for (let i = 0; i < 6; i++) outer.push(hexPt(r1, i, 6));

  const mid: Pt[] = [];
  for (let i = 0; i < 6; i++) mid.push(hexPt(r2, i, 6, Math.PI / 6));

  const straight = (a: Pt, b: Pt): Curve => ({
    s: a, e: b,
    c1: p(a.x + (b.x - a.x) * 0.333, a.y + (b.y - a.y) * 0.333),
    c2: p(a.x + (b.x - a.x) * 0.667, a.y + (b.y - a.y) * 0.667),
  });

  const curves: Curve[] = [];

  for (let i = 0; i < 6; i++) {
    curves.push(straight(outer[i], outer[(i + 1) % 6]));
  }
  for (let i = 0; i < 6; i++) {
    curves.push(straight(c, mid[i]));
  }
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

function AnimatedLogo({ height }: { height: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const frameRef = useRef(0);
  const logoRef = useRef<Curve[]>([]);
  const infinityRef = useRef<Curve[]>([]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const rebuild = () => {
      const dpr = window.devicePixelRatio || 1;
      const parent = canvas.parentElement;
      const w = parent?.clientWidth || window.innerWidth;
      const h = parent?.clientHeight || window.innerHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      canvas.style.width = w + "px";
      canvas.style.height = h + "px";
      const ctx = canvas.getContext("2d");
      if (ctx) ctx.scale(dpr, dpr);
      const cy = h * 0.45;
      const sc = Math.min(w * 0.35, h * 0.28, 240);
      logoRef.current = getLogo(w / 2, cy, sc);
      infinityRef.current = getInfinity(w / 2, cy, sc);
    };
    rebuild();
    window.addEventListener("resize", rebuild);

    let t = 0;
    const PHASE = 14;
    const lightAngle = { x: -0.4, y: -0.6 };

    function drawBezier(ctx: CanvasRenderingContext2D, c: Curve) {
      ctx.beginPath();
      ctx.moveTo(c.s.x, c.s.y);
      ctx.bezierCurveTo(c.c1.x, c.c1.y, c.c2.x, c.c2.y, c.e.x, c.e.y);
    }

    function offsetCurve(c: Curve, dx: number, dy: number): Curve {
      return {
        s: { x: c.s.x + dx, y: c.s.y + dy },
        c1: { x: c.c1.x + dx, y: c.c1.y + dy },
        c2: { x: c.c2.x + dx, y: c.c2.y + dy },
        e: { x: c.e.x + dx, y: c.e.y + dy },
      };
    }

    const render = () => {
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      const parent = canvas.parentElement;
      const w = parent?.clientWidth || window.innerWidth;
      const h = parent?.clientHeight || window.innerHeight;
      ctx.clearRect(0, 0, w, h);
      t += 0.016;

      const logo = logoRef.current;
      const ice = infinityRef.current;
      if (!logo.length || !ice.length) { frameRef.current = requestAnimationFrame(render); return; }

      const pos = (t % PHASE) / PHASE;
      let morphT: number;
      let isStill: boolean;
      if (pos < 4/14) { morphT = 0; isStill = true; }
      else if (pos < 7/14) { morphT = ease((pos - 4/14) / (3/14)); isStill = false; }
      else if (pos < 11/14) { morphT = 1; isStill = true; }
      else { morphT = 1 - ease((pos - 11/14) / (3/14)); isStill = false; }

      const pivotX = w / 2;
      const pivotY = h * 0.45;

      const moveFactor = isStill ? 0 : 1;
      const logoBreath = Math.sin(t * 1.4) * 0.028 * moveFactor;
      const logoRot = Math.sin(t * 0.45) * 0.09 * moveFactor;
      const cosR = Math.cos(logoRot);
      const sinR = Math.sin(logoRot);
      const tiltX = Math.sin(t * 0.3) * 0.08 * moveFactor;
      const tiltY = Math.cos(t * 0.25) * 0.06 * moveFactor;

      function rotatePoint(pt: Pt): Pt {
        const dx = pt.x - pivotX;
        const dy = pt.y - pivotY;
        const perspX = dx * (1 + tiltY * 0.15);
        const perspY = dy * (1 + tiltX * 0.15);
        return {
          x: pivotX + perspX * cosR - perspY * sinR + perspX * logoBreath,
          y: pivotY + perspX * sinR + perspY * cosR + perspY * logoBreath,
        };
      }

      const pointDrifts: { dx: number; dy: number }[] = [];
      const driftAmt = isStill ? 0 : 1;
      for (let pi = 0; pi < 13; pi++) {
        pointDrifts.push({
          dx: Math.sin(t * 0.9 + pi * 1.7) * 4.0 * driftAmt,
          dy: Math.cos(t * 0.7 + pi * 1.3) * 3.2 * driftAmt,
        });
      }

      function ptIdx(curveIdx: number, isEnd: boolean): number {
        if (curveIdx < 6) return isEnd ? (curveIdx + 1) % 6 : curveIdx;
        else if (curveIdx < 12) { const mi = curveIdx - 6; return isEnd ? 7 + mi : 12; }
        else { const mi = curveIdx - 12; return isEnd ? (mi + 1) % 6 : 7 + mi; }
      }

      const curves: Curve[] = [];
      const types: number[] = [];

      for (let i = 0; i < N; i++) {
        const base = lCv(logo[i], ice[i], morphT);
        const sD = pointDrifts[ptIdx(i, false)];
        const eD = pointDrifts[ptIdx(i, true)];
        const c1D = { dx: lerp(sD.dx, eD.dx, 0.333), dy: lerp(sD.dy, eD.dy, 0.333) };
        const c2D = { dx: lerp(sD.dx, eD.dx, 0.667), dy: lerp(sD.dy, eD.dy, 0.667) };
        curves.push({
          s: rotatePoint({ x: base.s.x + sD.dx, y: base.s.y + sD.dy }),
          c1: rotatePoint({ x: base.c1.x + c1D.dx, y: base.c1.y + c1D.dy }),
          c2: rotatePoint({ x: base.c2.x + c2D.dx, y: base.c2.y + c2D.dy }),
          e: rotatePoint({ x: base.e.x + eD.dx, y: base.e.y + eD.dy }),
        });
        const isMainLetter = i >= 2 && i < 10;
        const isBracket = i < 2 || i === 10 || (i >= 11 && i < 13);
        types.push(isMainLetter ? 2 : isBracket ? 1 : 0);
      }

      ctx.lineCap = "round";

      const depthLayers = 3;
      const depthSpacing = lerp(3.0, 4.5, morphT);

      for (let layer = depthLayers; layer >= 1; layer--) {
        const layerRatio = layer / depthLayers;
        const dxOff = lightAngle.x * layer * depthSpacing;
        const dyOff = lightAngle.y * layer * depthSpacing;
        for (let i = 0; i < N; i++) {
          const cur = curves[i];
          const typ = types[i];
          const isMain = typ === 2;
          const isBrk = typ === 1;
          const bA = isMain ? lerp(0.7, 1.0, morphT) : isBrk ? lerp(0.4, 0.65, morphT) : lerp(0.25, 0.45, morphT);
          const bLw = isMain ? lerp(3.5, 6.5, morphT) : isBrk ? lerp(2.8, 4.5, morphT) : lerp(1.8, 3.0, morphT);
          const dA = bA * (0.05 + layerRatio * 0.15);
          const dLw = bLw * (0.45 + layerRatio * 0.45);
          drawBezier(ctx, offsetCurve(cur, dxOff, dyOff));
          ctx.strokeStyle = isMain ? `rgba(60, 30, 120, ${dA})` : isBrk ? `rgba(45, 20, 100, ${dA * 0.7})` : `rgba(30, 15, 80, ${dA * 0.5})`;
          ctx.lineWidth = dLw;
          ctx.stroke();
        }
      }

      for (let i = 0; i < N; i++) {
        const cur = curves[i];
        const typ = types[i];
        const isMain = typ === 2;
        const isBrk = typ === 1;

        const bA = (isMain ? lerp(0.7, 1.0, morphT) : isBrk ? lerp(0.4, 0.65, morphT) : lerp(0.25, 0.45, morphT)) + 0.04 * Math.sin(t * 0.5 + i);
        const bLw = isMain ? lerp(3.5, 6.5, morphT) : isBrk ? lerp(2.8, 4.5, morphT) : lerp(1.8, 3.0, morphT);
        const shim = 0.14 * Math.sin(t * 2.5 + i * 0.8) * morphT;

        drawBezier(ctx, cur);
        if (isMain) {
          const grad = ctx.createLinearGradient(cur.s.x, cur.s.y, cur.e.x, cur.e.y);
          const tL = 0.12 * Math.sin(t * 0.8 + i * 0.5);
          grad.addColorStop(0, `rgba(200, 170, 100, ${bA * 0.85 + shim})`);
          grad.addColorStop(0.25, `rgba(160, 120, 255, ${Math.min(1, bA + shim + tL)})`);
          grad.addColorStop(0.5, `rgba(220, 195, 130, ${Math.min(1, bA + shim + 0.15)})`);
          grad.addColorStop(0.75, `rgba(160, 120, 255, ${Math.min(1, bA + shim + tL * 0.5)})`);
          grad.addColorStop(1, `rgba(200, 170, 100, ${bA * 0.8 + shim})`);
          ctx.strokeStyle = grad;
        } else if (isBrk) {
          const grad = ctx.createLinearGradient(cur.s.x, cur.s.y, cur.e.x, cur.e.y);
          grad.addColorStop(0, `rgba(180, 150, 90, ${bA + shim * 0.4})`);
          grad.addColorStop(0.5, `rgba(160, 130, 245, ${bA + shim * 0.3})`);
          grad.addColorStop(1, `rgba(180, 150, 90, ${bA + shim * 0.4})`);
          ctx.strokeStyle = grad;
        } else {
          ctx.strokeStyle = `rgba(140, 110, 200, ${bA})`;
        }
        ctx.lineWidth = bLw;
        ctx.stroke();

        if (isMain) {
          drawBezier(ctx, offsetCurve(cur, -0.7, -1.1));
          const hlG = ctx.createLinearGradient(cur.s.x, cur.s.y - 4, cur.e.x, cur.e.y - 4);
          hlG.addColorStop(0, `rgba(240, 220, 160, ${(bA * 0.45 + shim * 0.6) * morphT})`);
          hlG.addColorStop(0.5, `rgba(255, 250, 220, ${(bA * 0.55 + shim) * morphT})`);
          hlG.addColorStop(1, `rgba(200, 170, 100, ${(bA * 0.3) * morphT})`);
          ctx.strokeStyle = hlG;
          ctx.lineWidth = bLw * 0.28;
          ctx.stroke();
        }

        if (isBrk && morphT > 0.2) {
          drawBezier(ctx, offsetCurve(cur, -0.4, -0.7));
          ctx.strokeStyle = `rgba(220, 200, 140, ${bA * 0.28 * morphT})`;
          ctx.lineWidth = bLw * 0.2;
          ctx.stroke();
        }

        if (isMain && morphT > 0.35) {
          const spT = Math.sin(t * 1.5 + i * 1.2) * 0.5 + 0.5;
          const spX = lerp(cur.s.x, cur.e.x, spT);
          const spY = lerp(cur.s.y, cur.e.y, spT) - 1.5;
          const spR = bLw * 1.1;
          const sp = ctx.createRadialGradient(spX, spY, 0, spX, spY, spR);
          sp.addColorStop(0, `rgba(255, 250, 200, ${0.65 * morphT * (0.5 + shim)})`);
          sp.addColorStop(0.4, `rgba(220, 195, 130, ${0.25 * morphT})`);
          sp.addColorStop(1, `rgba(200, 170, 100, 0)`);
          ctx.beginPath();
          ctx.arc(spX, spY, spR, 0, Math.PI * 2);
          ctx.fillStyle = sp;
          ctx.fill();
        }

        const r1 = isMain ? lerp(5.5, 7.5, morphT) : isBrk ? lerp(4, 5.5, morphT) : lerp(2.5, 2, morphT);
        const r2 = r1 * 0.82;
        const dA = isMain ? lerp(0.78, 1, morphT) : isBrk ? lerp(0.45, 0.68, morphT) : lerp(0.3, 0.42, morphT);

        if (isMain) {
          ctx.beginPath();
          ctx.arc(cur.s.x, cur.s.y, r1 * 3, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(140, 100, 255, ${dA * 0.22})`;
          ctx.fill();
        }

        ctx.beginPath();
        ctx.arc(cur.s.x, cur.s.y, r1, 0, Math.PI * 2);
        const dg = ctx.createRadialGradient(cur.s.x - r1 * 0.3, cur.s.y - r1 * 0.3, 0, cur.s.x, cur.s.y, r1);
        dg.addColorStop(0, `rgba(255, 250, 220, ${dA})`);
        dg.addColorStop(0.5, isMain ? `rgba(220, 195, 130, ${dA * 0.9})` : `rgba(180, 150, 255, ${dA * 0.8})`);
        dg.addColorStop(1, isMain ? `rgba(200, 170, 100, ${dA * 0.75})` : isBrk ? `rgba(140, 100, 255, ${dA * 0.65})` : `rgba(100, 70, 200, ${dA * 0.55})`);
        ctx.fillStyle = dg;
        ctx.fill();

        if (isMain) {
          ctx.beginPath();
          ctx.arc(cur.s.x - r1 * 0.22, cur.s.y - r1 * 0.22, r1 * 0.35, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(255, 250, 220, ${dA * 0.5 * morphT})`;
          ctx.fill();
        }

        ctx.beginPath();
        ctx.arc(cur.e.x, cur.e.y, r2, 0, Math.PI * 2);
        const dg2 = ctx.createRadialGradient(cur.e.x - r2 * 0.3, cur.e.y - r2 * 0.3, 0, cur.e.x, cur.e.y, r2);
        dg2.addColorStop(0, `rgba(255, 245, 210, ${dA * 0.92})`);
        dg2.addColorStop(1, isMain ? `rgba(200, 170, 100, ${dA * 0.7})` : isBrk ? `rgba(140, 100, 255, ${dA * 0.6})` : `rgba(100, 70, 200, ${dA * 0.5})`);
        ctx.fillStyle = dg2;
        ctx.fill();
      }

      if (morphT > 0.15) {
        const blA = 0.12 * morphT * (0.8 + 0.2 * Math.sin(t * 0.8));
        const bg = ctx.createRadialGradient(pivotX, pivotY, 0, pivotX, pivotY, 280);
        bg.addColorStop(0, `rgba(200, 170, 100, ${blA * 0.7})`);
        bg.addColorStop(0.3, `rgba(160, 120, 255, ${blA * 0.5})`);
        bg.addColorStop(0.6, `rgba(140, 100, 255, ${blA * 0.2})`);
        bg.addColorStop(1, `rgba(100, 60, 200, 0)`);
        ctx.beginPath();
        ctx.arc(pivotX, pivotY, 280, 0, Math.PI * 2);
        ctx.fillStyle = bg;
        ctx.fill();
      }

      frameRef.current = requestAnimationFrame(render);
    };
    render();

    return () => { window.removeEventListener("resize", rebuild); cancelAnimationFrame(frameRef.current); };
  }, []);

  return (
    <div className="relative w-full" style={{ height }}>
      <canvas ref={canvasRef} className="absolute inset-0 pointer-events-none" aria-hidden="true" data-testid="canvas-animated-lines" />
    </div>
  );
}

const FEATURES = [
  { icon: Terminal, key: "feature1" },
  { icon: Shield, key: "feature2" },
  { icon: Cpu, key: "feature3" },
  { icon: Code2, key: "feature4" },
  { icon: Database, key: "feature5" },
  { icon: Bot, key: "feature6" },
];

const CAPABILITIES = [
  { icon: Layers, key: "cap1" },
  { icon: Globe, key: "cap2" },
  { icon: FolderKanban, key: "cap3" },
  { icon: Zap, key: "cap4" },
];

function FeatureCard({ icon: Icon, title, desc }: { icon: typeof Terminal; title: string; desc: string }) {
  return (
    <div
      className="group relative p-6 rounded-md transition-all duration-500 overflow-visible"
      style={{
        background: "linear-gradient(135deg, rgba(140, 100, 255, 0.06) 0%, rgba(80, 50, 200, 0.03) 50%, rgba(200, 170, 80, 0.02) 100%)",
        border: "1px solid rgba(160, 140, 255, 0.1)",
        backdropFilter: "blur(12px)",
        boxShadow: "0 4px 30px rgba(0,0,0,0.15), inset 0 1px 0 rgba(255,255,255,0.04)",
      }}
      data-testid="card-feature"
    >
      <div className="absolute top-0 left-0 right-0 h-[1px]" style={{
        background: "linear-gradient(90deg, transparent, rgba(200, 170, 100, 0.3), rgba(160, 130, 255, 0.2), transparent)",
      }} />
      <div className="flex items-start gap-4">
        <div
          className="shrink-0 w-11 h-11 rounded-md flex items-center justify-center"
          style={{
            background: "linear-gradient(135deg, rgba(140, 100, 255, 0.15), rgba(200, 170, 100, 0.08))",
            border: "1px solid rgba(200, 170, 100, 0.15)",
            boxShadow: "0 0 15px rgba(140, 100, 255, 0.1)",
          }}
        >
          <Icon className="w-5 h-5" style={{ color: "rgba(220, 200, 130, 0.9)" }} />
        </div>
        <div className="min-w-0">
          <h3 className="text-sm font-semibold mb-1.5" style={{ color: "rgba(240, 235, 255, 0.95)" }}>{title}</h3>
          <p className="text-xs leading-relaxed text-white/50">{desc}</p>
        </div>
      </div>
    </div>
  );
}

function CapabilityPill({ icon: Icon, label }: { icon: typeof Terminal; label: string }) {
  return (
    <div
      className="flex items-center gap-3 px-5 py-3 rounded-md"
      style={{
        background: "linear-gradient(135deg, rgba(200, 170, 100, 0.04), rgba(140, 100, 255, 0.04))",
        border: "1px solid rgba(200, 170, 100, 0.1)",
        boxShadow: "0 2px 15px rgba(0,0,0,0.1)",
      }}
      data-testid="pill-capability"
    >
      <Icon className="w-4 h-4" style={{ color: "rgba(200, 170, 100, 0.8)" }} />
      <span className="text-xs font-medium text-white/65">{label}</span>
    </div>
  );
}

function StatsRow({ t }: { t: any }) {
  const stats = [
    { value: "28+", label: t("landing.statTools", "AI Tools") },
    { value: "21", label: t("landing.statModels", "Free Models") },
    { value: "14", label: t("landing.statTemplates", "Templates") },
    { value: "$0", label: t("landing.statCost", "API Cost") },
  ];

  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-6 max-w-3xl mx-auto">
      {stats.map((s, i) => (
        <div key={i} className="text-center relative p-4 rounded-md" style={{
          background: "rgba(140, 100, 255, 0.03)",
          border: "1px solid rgba(200, 170, 100, 0.08)",
        }} data-testid={`stat-${i}`}>
          <div className="text-3xl sm:text-4xl font-black tracking-tight" style={{
            background: "linear-gradient(135deg, rgba(220, 195, 110, 1) 0%, rgba(240, 220, 160, 1) 40%, rgba(200, 170, 100, 0.9) 100%)",
            WebkitBackgroundClip: "text",
            WebkitTextFillColor: "transparent",
            backgroundClip: "text",
            filter: "drop-shadow(0 0 12px rgba(200, 170, 100, 0.3))",
          }}>
            {s.value}
          </div>
          <div className="text-[10px] text-white/40 mt-1.5 uppercase tracking-[0.2em] font-medium">{s.label}</div>
        </div>
      ))}
    </div>
  );
}

export default function LandingPage() {
  const { t, i18n } = useTranslation();
  const [scrolled, setScrolled] = useState(false);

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

  return (
    <div
      id="landing-scroll"
      className="relative overflow-y-auto overflow-x-hidden"
      style={{
        height: "100dvh",
        background: "radial-gradient(ellipse 120% 80% at 50% 20%, #0c0a1a 0%, #100e28 25%, #0a0818 50%, #060510 75%, #03020a 100%)",
      }}
    >
      <div className="absolute inset-0 pointer-events-none" style={{
        background: "radial-gradient(circle at 30% 20%, rgba(120, 80, 255, 0.06) 0%, transparent 50%), radial-gradient(circle at 70% 60%, rgba(180, 140, 255, 0.04) 0%, transparent 40%), radial-gradient(circle at 50% 80%, rgba(100, 60, 220, 0.03) 0%, transparent 50%)",
      }} />

      <nav
        className="fixed top-0 w-full z-50 transition-all duration-500"
        style={{
          background: scrolled ? "rgba(8, 6, 18, 0.92)" : "transparent",
          backdropFilter: scrolled ? "blur(20px) saturate(1.4)" : "none",
          borderBottom: scrolled ? "1px solid rgba(200, 170, 100, 0.08)" : "1px solid transparent",
        }}
        data-testid="landing-nav"
      >
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-4 px-6 sm:px-8 py-4">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-md flex items-center justify-center" style={{
              background: "linear-gradient(135deg, rgba(200, 170, 100, 0.2), rgba(140, 100, 255, 0.15))",
              border: "1px solid rgba(200, 170, 100, 0.25)",
              boxShadow: "0 0 15px rgba(200, 170, 100, 0.1)",
            }}>
              <span className="text-lg font-bold" style={{ color: "rgba(220, 195, 110, 0.95)" }}>&#8734;</span>
            </div>
            <span className="text-sm font-bold tracking-[0.15em] uppercase" style={{
              background: "linear-gradient(135deg, rgba(220, 195, 110, 0.95), rgba(200, 180, 255, 0.8))",
              WebkitBackgroundClip: "text",
              WebkitTextFillColor: "transparent",
              backgroundClip: "text",
            }}>Infinity</span>
          </div>
          <div className="flex items-center flex-wrap gap-2">
            <Button
              variant="outline"
              size="icon"
              className="rounded-full"
              style={{
                borderColor: "rgba(200, 170, 100, 0.15)",
                color: "rgba(220, 200, 130, 0.8)",
                background: "rgba(200, 170, 100, 0.05)",
              }}
              onClick={toggleLang}
              data-testid="button-lang-toggle"
            >
              <Languages className="w-4 h-4" />
            </Button>
            <Button
              className="rounded-full text-white"
              style={{
                background: "linear-gradient(135deg, rgba(200, 170, 100, 0.2), rgba(140, 100, 255, 0.15))",
                borderColor: "rgba(200, 170, 100, 0.25)",
                border: "1px solid rgba(200, 170, 100, 0.25)",
                boxShadow: "0 0 20px rgba(200, 170, 100, 0.08)",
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

      <section className="relative z-10 flex flex-col" style={{ minHeight: "100dvh" }} data-testid="landing-hero">
        <AnimatedLogo height="50dvh" />

        <div className="flex-1 flex flex-col items-center justify-start px-6 pb-8">
          <div className="text-center space-y-5 max-w-2xl">
            <h1
              className="text-3xl sm:text-5xl font-black tracking-tight"
              data-testid="text-hero-title"
              style={{
                background: "linear-gradient(135deg, rgba(220, 195, 110, 1) 0%, rgba(255, 240, 180, 1) 30%, rgba(200, 170, 100, 0.9) 60%, rgba(180, 150, 255, 0.8) 100%)",
                WebkitBackgroundClip: "text",
                WebkitTextFillColor: "transparent",
                backgroundClip: "text",
                filter: "drop-shadow(0 0 30px rgba(200, 170, 100, 0.25))",
                lineHeight: "1.1",
              }}
            >
              INFINITY
            </h1>

            <p
              className="text-sm sm:text-lg font-semibold tracking-[0.2em] uppercase"
              data-testid="text-hero-subtitle"
              style={{
                background: "linear-gradient(135deg, rgba(180, 160, 255, 0.9), rgba(220, 200, 255, 0.7), rgba(200, 170, 100, 0.6))",
                WebkitBackgroundClip: "text",
                WebkitTextFillColor: "transparent",
                backgroundClip: "text",
              }}
            >
              {t("app.subtitle", "Infinite . Control . Everywhere")}
            </p>

            <p className="text-sm sm:text-base text-white/45 max-w-md mx-auto leading-relaxed font-light">
              {t("landing.tagline", "Does Everything. Anything. Anytime. Anywhere.")}
            </p>

            <div className="flex flex-wrap items-center justify-center gap-4 pt-4" data-testid="hero-actions">
              <Button
                size="lg"
                className="text-white rounded-full px-10 font-semibold"
                style={{
                  background: "linear-gradient(135deg, rgba(200, 170, 100, 0.3), rgba(140, 100, 255, 0.2))",
                  border: "1px solid rgba(200, 170, 100, 0.35)",
                  boxShadow: "0 0 30px rgba(200, 170, 100, 0.15), 0 0 60px rgba(140, 100, 255, 0.08), inset 0 1px 0 rgba(255,255,255,0.1)",
                }}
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
        </div>

        <div className="flex justify-center pb-6">
          <ChevronDown className="w-5 h-5 animate-bounce" style={{ color: "rgba(200, 170, 100, 0.3)" }} />
        </div>
      </section>

      <section className="relative z-10 py-16 px-6" data-testid="landing-stats">
        <StatsRow t={t} />
      </section>

      <section className="relative z-10 py-20 px-6" data-testid="landing-features">
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-14">
            <div className="inline-block mb-4 px-4 py-1.5 rounded-full text-[10px] uppercase tracking-[0.25em] font-semibold" style={{
              background: "rgba(200, 170, 100, 0.06)",
              border: "1px solid rgba(200, 170, 100, 0.12)",
              color: "rgba(220, 195, 110, 0.8)",
            }}>Features</div>
            <h2 className="text-2xl sm:text-3xl font-black mb-3" style={{
              background: "linear-gradient(135deg, rgba(240, 235, 255, 0.95), rgba(200, 180, 255, 0.8), rgba(200, 170, 100, 0.7))",
              WebkitBackgroundClip: "text",
              WebkitTextFillColor: "transparent",
              backgroundClip: "text",
            }}>
              {t("landing.featuresTitle", "Unlimited Power. Zero Cost.")}
            </h2>
            <p className="text-sm text-white/40 max-w-md mx-auto">
              {t("landing.featuresSubtitle", "Everything you need to build, execute, and manage complex projects.")}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {FEATURES.map((f) => (
              <FeatureCard
                key={f.key}
                icon={f.icon}
                title={t(`landing.${f.key}Title`)}
                desc={t(`landing.${f.key}Desc`)}
              />
            ))}
          </div>
        </div>
      </section>

      <section className="relative z-10 py-20 px-6" data-testid="landing-capabilities">
        <div className="max-w-3xl mx-auto">
          <div className="text-center mb-12">
            <div className="inline-block mb-4 px-4 py-1.5 rounded-full text-[10px] uppercase tracking-[0.25em] font-semibold" style={{
              background: "rgba(140, 100, 255, 0.06)",
              border: "1px solid rgba(140, 100, 255, 0.12)",
              color: "rgba(180, 160, 255, 0.8)",
            }}>Capabilities</div>
            <h2 className="text-xl sm:text-2xl font-bold text-white/85 mb-2">
              {t("landing.capTitle", "Built for Real Work")}
            </h2>
            <p className="text-xs text-white/35">
              {t("landing.capSubtitle", "From a single command to full project orchestration.")}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {CAPABILITIES.map((c) => (
              <CapabilityPill
                key={c.key}
                icon={c.icon}
                label={t(`landing.${c.key}Label`)}
              />
            ))}
          </div>
        </div>
      </section>

      <section className="relative z-10 py-24 px-6" data-testid="landing-cta">
        <div className="max-w-lg mx-auto text-center relative">
          <div className="absolute inset-0 -m-12 rounded-md pointer-events-none" style={{
            background: "radial-gradient(ellipse at center, rgba(200, 170, 100, 0.04) 0%, transparent 70%)",
          }} />
          <div className="relative">
            <h2 className="text-2xl sm:text-3xl font-black mb-4" style={{
              background: "linear-gradient(135deg, rgba(240, 235, 255, 0.95), rgba(220, 195, 110, 0.85))",
              WebkitBackgroundClip: "text",
              WebkitTextFillColor: "transparent",
              backgroundClip: "text",
            }}>
              {t("landing.ctaTitle", "Start Building Now")}
            </h2>
            <p className="text-sm text-white/40 mb-8 leading-relaxed">
              {t("landing.ctaDesc", "Sign in to access the full power of Infinity — real AI, real tools, real results.")}
            </p>
            <Button
              size="lg"
              className="text-white rounded-full px-12 font-semibold"
              style={{
                background: "linear-gradient(135deg, rgba(200, 170, 100, 0.35), rgba(140, 100, 255, 0.25))",
                border: "1px solid rgba(200, 170, 100, 0.4)",
                boxShadow: "0 0 35px rgba(200, 170, 100, 0.2), 0 0 70px rgba(140, 100, 255, 0.1), inset 0 1px 0 rgba(255,255,255,0.12)",
              }}
              asChild
              data-testid="button-cta-start"
            >
              <a href="/api/login">
                {t("landing.getStarted", "Get Started")}
                <ArrowRight className="w-4 h-4" />
              </a>
            </Button>
          </div>
        </div>
      </section>

      <footer className="relative z-10 py-8 px-6" style={{ borderTop: "1px solid rgba(200, 170, 100, 0.06)" }} data-testid="landing-footer">
        <div className="max-w-6xl mx-auto flex flex-wrap items-end justify-between gap-4 text-[10px] text-white/25">
          <div className="flex flex-col gap-1">
            <span style={{ color: "rgba(200, 170, 100, 0.5)" }} className="font-medium">Owned by Absolute</span>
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

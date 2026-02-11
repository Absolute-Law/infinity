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
    straight(p(bx + u * 0.65, y - H), p(bx, y)),
    straight(p(bx, y), p(bx + u * 0.65, y + H)),
    straight(p(iX, y - H), p(iX, y + H)),
    straight(p(iX - u * 0.25, y - H), p(iX + u * 0.25, y - H)),
    { s: p(cX + u * 0.55, y - H), c1: p(cX - u * 0.15, y - H * 1.05), c2: p(cX - u * 0.55, y - H * 0.45), e: p(cX - u * 0.55, y) },
    { s: p(cX - u * 0.55, y), c1: p(cX - u * 0.55, y + H * 0.45), c2: p(cX - u * 0.15, y + H * 1.05), e: p(cX + u * 0.55, y + H) },
    straight(p(eX - u * 0.25, y - H), p(eX - u * 0.25, y + H)),
    straight(p(eX - u * 0.25, y - H), p(eX + u * 0.5, y - H)),
    straight(p(eX - u * 0.25, y), p(eX + u * 0.35, y)),
    straight(p(eX - u * 0.25, y + H), p(eX + u * 0.5, y + H)),
    straight(p(sX + u * 0.2, y - H), p(sX - u * 0.2, y + H)),
    straight(p(gx - u * 0.65, y - H), p(gx, y)),
    straight(p(gx, y), p(gx - u * 0.65, y + H)),
    { s: p(bx - u * 0.15, y - H * 1.2), c1: p(cx - u, y - H * 1.35), c2: p(cx + u, y - H * 1.35), e: p(gx + u * 0.15, y - H * 1.2) },
    { s: p(bx - u * 0.15, y + H * 1.2), c1: p(cx - u, y + H * 1.35), c2: p(cx + u, y + H * 1.35), e: p(gx + u * 0.15, y + H * 1.2) },
    straight(p(bx - u * 0.3, y - H * 0.6), p(bx - u * 0.3, y + H * 0.6)),
    straight(p(gx + u * 0.3, y - H * 0.6), p(gx + u * 0.3, y + H * 0.6)),
    straight(p(gx + u * 0.45, y - H * 0.5), p(gx + u * 0.45, y + H * 0.5)),
  ];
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
  const iceRef = useRef<Curve[]>([]);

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
      const sc = Math.min(w * 0.28, h * 0.22, 180);
      logoRef.current = getLogo(w / 2, cy, sc);
      iceRef.current = getICE(w / 2, cy, sc);
    };
    rebuild();
    window.addEventListener("resize", rebuild);

    let t = 0;
    const PHASE = 16;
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
      t += 0.005;

      const logo = logoRef.current;
      const ice = iceRef.current;
      if (!logo.length || !ice.length) { frameRef.current = requestAnimationFrame(render); return; }

      const pos = (t % PHASE) / PHASE;
      let morphT: number;
      if (pos < 0.20) morphT = 0;
      else if (pos < 0.38) morphT = ease((pos - 0.20) / 0.18);
      else if (pos < 0.62) morphT = 1;
      else if (pos < 0.80) morphT = 1 - ease((pos - 0.62) / 0.18);
      else morphT = 0;

      const pivotX = w / 2;
      const pivotY = h * 0.45;
      const logoBreath = Math.sin(t * 0.6) * 0.012 * (1 - morphT);
      const logoRot = Math.sin(t * 0.15) * 0.04 * (1 - morphT);
      const cosR = Math.cos(logoRot);
      const sinR = Math.sin(logoRot);
      const tiltX = Math.sin(t * 0.2) * 0.06;
      const tiltY = Math.cos(t * 0.15) * 0.04;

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
      const driftAmt = 1 - morphT * 0.95;
      for (let pi = 0; pi < 13; pi++) {
        pointDrifts.push({
          dx: Math.sin(t * 0.35 + pi * 1.7) * 1.5 * driftAmt,
          dy: Math.cos(t * 0.28 + pi * 1.3) * 1.2 * driftAmt,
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
        const isICELetter = i >= 2 && i < 10;
        const isBracket = i < 2 || i === 10 || (i >= 11 && i < 13);
        types.push(isICELetter ? 2 : isBracket ? 1 : 0);
      }

      const depthLayers = 4;
      const depthSpacing = lerp(2.5, 3.5, morphT);

      for (let layer = depthLayers; layer >= 0; layer--) {
        const layerRatio = layer / depthLayers;
        const dxOff = lightAngle.x * layer * depthSpacing;
        const dyOff = lightAngle.y * layer * depthSpacing;

        for (let i = 0; i < N; i++) {
          const cur = curves[i];
          const typ = types[i];
          const isICELetter = typ === 2;
          const isBracket = typ === 1;

          let baseAlpha: number, baseLw: number;
          if (isICELetter) {
            baseAlpha = lerp(0.6, 1.0, morphT) + 0.03 * Math.sin(t * 0.3 + i);
            baseLw = lerp(3.0, 6.0, morphT);
          } else if (isBracket) {
            baseAlpha = lerp(0.35, 0.6, morphT) + 0.03 * Math.sin(t * 0.3 + i);
            baseLw = lerp(2.5, 4.0, morphT);
          } else {
            baseAlpha = lerp(0.2, 0.4, morphT) + 0.03 * Math.sin(t * 0.3 + i);
            baseLw = lerp(1.5, 2.5, morphT);
          }

          const shimmer = 0.15 * Math.sin(t * 2 + i * 0.8) * morphT;
          const layerCurve = offsetCurve(cur, dxOff, dyOff);

          if (layer === depthLayers) {
            ctx.save();
            drawBezier(ctx, offsetCurve(cur, dxOff + 3, dyOff + 4));
            ctx.strokeStyle = `rgba(0, 5, 15, ${baseAlpha * 0.25 * (isICELetter ? 1 : 0.5)})`;
            ctx.lineWidth = baseLw + 6;
            ctx.lineCap = "round";
            ctx.filter = "blur(4px)";
            ctx.stroke();
            ctx.restore();

            ctx.save();
            drawBezier(ctx, offsetCurve(cur, dxOff + 1.5, dyOff + 2));
            ctx.strokeStyle = `rgba(0, 20, 40, ${baseAlpha * 0.2})`;
            ctx.lineWidth = baseLw + 3;
            ctx.lineCap = "round";
            ctx.filter = "blur(2px)";
            ctx.stroke();
            ctx.restore();
          }

          if (layer > 0) {
            const depthAlpha = baseAlpha * (0.08 + layerRatio * 0.12);
            const depthLw = baseLw * (0.6 + layerRatio * 0.3);
            drawBezier(ctx, layerCurve);
            if (isICELetter) {
              ctx.strokeStyle = `rgba(20, 80, 110, ${depthAlpha})`;
            } else if (isBracket) {
              ctx.strokeStyle = `rgba(15, 60, 90, ${depthAlpha * 0.7})`;
            } else {
              ctx.strokeStyle = `rgba(10, 40, 70, ${depthAlpha * 0.5})`;
            }
            ctx.lineWidth = depthLw;
            ctx.lineCap = "round";
            ctx.stroke();
          }

          if (layer === 0) {
            drawBezier(ctx, cur);
            if (isICELetter) {
              const grad = ctx.createLinearGradient(cur.s.x, cur.s.y, cur.e.x, cur.e.y);
              const topLight = 0.15 * Math.sin(t * 0.8 + i * 0.5);
              grad.addColorStop(0, `rgba(50, 190, 220, ${baseAlpha * 0.85 + shimmer})`);
              grad.addColorStop(0.3, `rgba(80, 216, 240, ${Math.min(1, baseAlpha + shimmer + topLight)})`);
              grad.addColorStop(0.5, `rgba(130, 235, 255, ${Math.min(1, baseAlpha + shimmer + 0.15)})`);
              grad.addColorStop(0.7, `rgba(80, 216, 240, ${Math.min(1, baseAlpha + shimmer + topLight * 0.5)})`);
              grad.addColorStop(1, `rgba(40, 170, 200, ${baseAlpha * 0.8 + shimmer})`);
              ctx.strokeStyle = grad;
            } else if (isBracket) {
              const grad = ctx.createLinearGradient(cur.s.x, cur.s.y, cur.e.x, cur.e.y);
              grad.addColorStop(0, `rgba(70, 180, 215, ${baseAlpha + shimmer * 0.5})`);
              grad.addColorStop(0.5, `rgba(100, 210, 240, ${baseAlpha + shimmer * 0.3})`);
              grad.addColorStop(1, `rgba(60, 160, 200, ${baseAlpha + shimmer * 0.5})`);
              ctx.strokeStyle = grad;
            } else {
              ctx.strokeStyle = `rgba(50, 140, 180, ${baseAlpha})`;
            }
            ctx.lineWidth = baseLw;
            ctx.lineCap = "round";
            ctx.stroke();

            if (isICELetter) {
              drawBezier(ctx, offsetCurve(cur, -0.8, -1.2));
              const hlGrad = ctx.createLinearGradient(cur.s.x, cur.s.y - 5, cur.e.x, cur.e.y - 5);
              hlGrad.addColorStop(0, `rgba(200, 245, 255, ${(baseAlpha * 0.5 + shimmer * 0.8) * morphT})`);
              hlGrad.addColorStop(0.4, `rgba(255, 255, 255, ${(baseAlpha * 0.6 + shimmer) * morphT})`);
              hlGrad.addColorStop(0.6, `rgba(220, 250, 255, ${(baseAlpha * 0.45 + shimmer * 0.6) * morphT})`);
              hlGrad.addColorStop(1, `rgba(180, 240, 255, ${(baseAlpha * 0.3) * morphT})`);
              ctx.strokeStyle = hlGrad;
              ctx.lineWidth = baseLw * 0.35;
              ctx.stroke();
            }

            if (isBracket && morphT > 0.2) {
              drawBezier(ctx, offsetCurve(cur, -0.5, -0.8));
              ctx.strokeStyle = `rgba(200, 245, 255, ${baseAlpha * 0.3 * morphT})`;
              ctx.lineWidth = baseLw * 0.25;
              ctx.stroke();
            }

            if (isICELetter && morphT > 0.4) {
              const specT = Math.sin(t * 1.5 + i * 1.2) * 0.5 + 0.5;
              const specX = lerp(cur.s.x, cur.e.x, specT);
              const specY = lerp(cur.s.y, cur.e.y, specT) - 2;
              const specR = baseLw * 1.2;
              const spec = ctx.createRadialGradient(specX, specY, 0, specX, specY, specR);
              spec.addColorStop(0, `rgba(255, 255, 255, ${0.7 * morphT * (0.5 + shimmer)})`);
              spec.addColorStop(0.3, `rgba(220, 250, 255, ${0.3 * morphT})`);
              spec.addColorStop(1, `rgba(180, 240, 255, 0)`);
              ctx.beginPath();
              ctx.arc(specX, specY, specR, 0, Math.PI * 2);
              ctx.fillStyle = spec;
              ctx.fill();
            }

            if (isICELetter && morphT > 0.5) {
              const refractAlpha = 0.12 * morphT * (0.7 + shimmer);
              const mx = (cur.s.x + cur.e.x) / 2;
              const my = (cur.s.y + cur.e.y) / 2;
              const angle1 = Math.atan2(cur.e.y - cur.s.y, cur.e.x - cur.s.x) + Math.PI / 4;
              const angle2 = angle1 - Math.PI / 2;
              const fLen = baseLw * 2;

              ctx.beginPath();
              ctx.moveTo(mx - Math.cos(angle1) * fLen, my - Math.sin(angle1) * fLen);
              ctx.lineTo(mx + Math.cos(angle1) * fLen, my + Math.sin(angle1) * fLen);
              ctx.strokeStyle = `rgba(200, 250, 255, ${refractAlpha})`;
              ctx.lineWidth = 0.5;
              ctx.stroke();

              ctx.beginPath();
              ctx.moveTo(mx - Math.cos(angle2) * fLen * 0.6, my - Math.sin(angle2) * fLen * 0.6);
              ctx.lineTo(mx + Math.cos(angle2) * fLen * 0.6, my + Math.sin(angle2) * fLen * 0.6);
              ctx.strokeStyle = `rgba(180, 240, 255, ${refractAlpha * 0.6})`;
              ctx.lineWidth = 0.4;
              ctx.stroke();
            }

            const r1d = isICELetter ? lerp(5.5, 6.5, morphT) : types[i] === 0 ? lerp(3, 2.5, morphT) : lerp(4.5, 4, morphT);
            const r2d = isICELetter ? lerp(5, 6, morphT) : types[i] === 0 ? lerp(2.5, 2, morphT) : lerp(4, 3.5, morphT);
            const dotAlpha = isICELetter ? lerp(0.7, 1, morphT) : isBracket ? lerp(0.4, 0.6, morphT) : lerp(0.3, 0.45, morphT);

            if (isICELetter) {
              const glowR = r1d * 3;
              const glow = ctx.createRadialGradient(cur.s.x, cur.s.y, 0, cur.s.x, cur.s.y, glowR);
              glow.addColorStop(0, `rgba(80, 216, 240, ${dotAlpha * 0.6})`);
              glow.addColorStop(0.4, `rgba(60, 200, 230, ${dotAlpha * 0.25})`);
              glow.addColorStop(1, `rgba(50, 180, 220, 0)`);
              ctx.beginPath();
              ctx.arc(cur.s.x, cur.s.y, glowR, 0, Math.PI * 2);
              ctx.fillStyle = glow;
              ctx.fill();
            }

            const dotCol = isICELetter
              ? `rgba(160, 245, 255, ${dotAlpha})`
              : isBracket
                ? `rgba(120, 215, 245, ${dotAlpha})`
                : `rgba(70, 170, 210, ${dotAlpha})`;

            if (isICELetter) {
              ctx.beginPath();
              ctx.arc(cur.s.x + 1.5, cur.s.y + 2, r1d + 2, 0, Math.PI * 2);
              ctx.fillStyle = `rgba(0, 10, 20, ${dotAlpha * 0.2})`;
              ctx.fill();
            }

            ctx.beginPath();
            ctx.arc(cur.s.x, cur.s.y, r1d, 0, Math.PI * 2);
            const dotGrad = ctx.createRadialGradient(cur.s.x - r1d * 0.3, cur.s.y - r1d * 0.3, 0, cur.s.x, cur.s.y, r1d);
            dotGrad.addColorStop(0, `rgba(220, 255, 255, ${dotAlpha})`);
            dotGrad.addColorStop(0.5, dotCol);
            dotGrad.addColorStop(1, isICELetter ? `rgba(40, 160, 200, ${dotAlpha * 0.8})` : `rgba(30, 120, 160, ${dotAlpha * 0.6})`);
            ctx.fillStyle = dotGrad;
            ctx.fill();

            if (isICELetter) {
              ctx.beginPath();
              ctx.arc(cur.s.x - r1d * 0.25, cur.s.y - r1d * 0.25, r1d * 0.4, 0, Math.PI * 2);
              ctx.fillStyle = `rgba(255, 255, 255, ${dotAlpha * 0.5 * morphT})`;
              ctx.fill();
            }

            ctx.beginPath();
            ctx.arc(cur.e.x, cur.e.y, r2d, 0, Math.PI * 2);
            const dotGrad2 = ctx.createRadialGradient(cur.e.x - r2d * 0.3, cur.e.y - r2d * 0.3, 0, cur.e.x, cur.e.y, r2d);
            dotGrad2.addColorStop(0, `rgba(220, 255, 255, ${dotAlpha * 0.9})`);
            dotGrad2.addColorStop(0.5, dotCol);
            dotGrad2.addColorStop(1, isICELetter ? `rgba(40, 160, 200, ${dotAlpha * 0.7})` : `rgba(30, 120, 160, ${dotAlpha * 0.5})`);
            ctx.fillStyle = dotGrad2;
            ctx.fill();
          }
        }
      }

      if (morphT > 0.3) {
        const bloomAlpha = 0.08 * morphT * (0.8 + 0.2 * Math.sin(t * 0.5));
        const bglow = ctx.createRadialGradient(pivotX, pivotY, 0, pivotX, pivotY, 180 * (0.8 + morphT * 0.4));
        bglow.addColorStop(0, `rgba(80, 216, 240, ${bloomAlpha})`);
        bglow.addColorStop(0.5, `rgba(60, 180, 220, ${bloomAlpha * 0.4})`);
        bglow.addColorStop(1, `rgba(40, 140, 180, 0)`);
        ctx.beginPath();
        ctx.arc(pivotX, pivotY, 180 * (0.8 + morphT * 0.4), 0, Math.PI * 2);
        ctx.fillStyle = bglow;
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
      className="group relative p-5 rounded-md transition-all duration-300"
      style={{
        background: "rgba(140, 220, 255, 0.03)",
        border: "1px solid rgba(140, 220, 255, 0.06)",
      }}
      data-testid="card-feature"
    >
      <div className="flex items-start gap-4">
        <div
          className="shrink-0 w-10 h-10 rounded-md flex items-center justify-center"
          style={{ background: "rgba(80, 200, 240, 0.08)", border: "1px solid rgba(80, 200, 240, 0.12)" }}
        >
          <Icon className="w-5 h-5" style={{ color: "rgba(120, 220, 255, 0.9)" }} />
        </div>
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-white/90 mb-1">{title}</h3>
          <p className="text-xs leading-relaxed text-white/45">{desc}</p>
        </div>
      </div>
    </div>
  );
}

function CapabilityPill({ icon: Icon, label }: { icon: typeof Terminal; label: string }) {
  return (
    <div
      className="flex items-center gap-2.5 px-4 py-2.5 rounded-md"
      style={{
        background: "rgba(140, 220, 255, 0.04)",
        border: "1px solid rgba(140, 220, 255, 0.08)",
      }}
      data-testid="pill-capability"
    >
      <Icon className="w-4 h-4" style={{ color: "rgba(120, 220, 255, 0.7)" }} />
      <span className="text-xs font-medium text-white/60">{label}</span>
    </div>
  );
}

function StatsRow({ t }: { t: (k: string, d?: string) => string }) {
  const stats = [
    { value: "28+", label: t("landing.statTools", "AI Tools") },
    { value: "21", label: t("landing.statModels", "Free Models") },
    { value: "14", label: t("landing.statTemplates", "Templates") },
    { value: "0", label: t("landing.statCost", "API Cost") },
  ];

  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 max-w-2xl mx-auto">
      {stats.map((s, i) => (
        <div key={i} className="text-center" data-testid={`stat-${i}`}>
          <div className="text-2xl sm:text-3xl font-bold" style={{
            background: "linear-gradient(180deg, rgba(180, 240, 255, 0.95) 0%, rgba(80, 200, 240, 0.7) 100%)",
            WebkitBackgroundClip: "text",
            WebkitTextFillColor: "transparent",
            backgroundClip: "text",
          }}>
            {s.value}
          </div>
          <div className="text-[11px] text-white/35 mt-1 uppercase tracking-wider">{s.label}</div>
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
        background: "radial-gradient(ellipse 120% 80% at 50% 20%, #061420 0%, #071a2e 25%, #050f1e 50%, #030a16 75%, #020610 100%)",
      }}
    >
      <div className="absolute inset-0 pointer-events-none" style={{
        background: "radial-gradient(circle at 30% 20%, rgba(80, 200, 240, 0.06) 0%, transparent 50%), radial-gradient(circle at 70% 60%, rgba(100, 180, 255, 0.04) 0%, transparent 40%), radial-gradient(circle at 50% 80%, rgba(60, 160, 220, 0.03) 0%, transparent 50%)",
      }} />

      <nav
        className="fixed top-0 w-full z-50 transition-all duration-300"
        style={{
          background: scrolled ? "rgba(5, 15, 30, 0.85)" : "transparent",
          backdropFilter: scrolled ? "blur(16px)" : "none",
          borderBottom: scrolled ? "1px solid rgba(140, 220, 255, 0.06)" : "1px solid transparent",
        }}
        data-testid="landing-nav"
      >
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-4 px-6 sm:px-8 py-4">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-md flex items-center justify-center" style={{
              background: "linear-gradient(135deg, rgba(80, 200, 240, 0.15), rgba(60, 160, 220, 0.08))",
              border: "1px solid rgba(100, 210, 255, 0.15)",
            }}>
              <span className="text-[10px] font-bold" style={{ color: "rgba(140, 230, 255, 0.9)" }}>IC</span>
            </div>
            <span className="text-sm font-semibold tracking-wide text-white/50">ICE</span>
          </div>
          <div className="flex items-center flex-wrap gap-2">
            <Button
              variant="outline"
              size="icon"
              className="border-white/10 text-white/70 bg-white/5 rounded-full"
              onClick={toggleLang}
              data-testid="button-lang-toggle"
            >
              <Languages className="w-4 h-4" />
            </Button>
            <Button
              variant="outline"
              className="border-white/10 text-white/70 bg-white/5 rounded-full"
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
        <AnimatedLogo height="55dvh" />

        <div className="flex-1 flex flex-col items-center justify-start px-6 pb-8">
          <div className="text-center space-y-4 max-w-xl">
            <p
              className="text-lg sm:text-xl font-bold tracking-[0.12em] uppercase"
              data-testid="text-hero-subtitle"
              style={{
                background: "linear-gradient(135deg, #4dd8e8 0%, #7ae8f5 25%, #c8f4ff 50%, #7ae8f5 75%, #4dd8e8 100%)",
                WebkitBackgroundClip: "text",
                WebkitTextFillColor: "transparent",
                backgroundClip: "text",
                textShadow: "none",
                filter: "drop-shadow(0 0 25px rgba(80, 216, 232, 0.35))",
              }}
            >
              {t("app.subtitle", "Infinite . Control . Everywhere")}
            </p>

            <p className="text-sm sm:text-base text-white/40 max-w-md mx-auto leading-relaxed">
              {t("landing.tagline", "Does Everything. Anything. Anytime. Anywhere.")}
            </p>

            <div className="flex flex-wrap items-center justify-center gap-3 pt-2" data-testid="hero-actions">
              <Button
                size="lg"
                className="text-white border rounded-full px-10"
                style={{
                  background: "linear-gradient(135deg, rgba(80, 200, 240, 0.2), rgba(60, 160, 220, 0.15))",
                  borderColor: "rgba(100, 210, 255, 0.25)",
                  boxShadow: "0 0 20px rgba(100, 210, 255, 0.1), inset 0 1px 0 rgba(255,255,255,0.08)",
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
          <ChevronDown className="w-5 h-5 text-white/20 animate-bounce" />
        </div>
      </section>

      <section className="relative z-10 py-16 px-6" data-testid="landing-stats">
        <StatsRow t={t} />
      </section>

      <section className="relative z-10 py-16 px-6" data-testid="landing-features">
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-xl sm:text-2xl font-bold text-white/90 mb-2">
              {t("landing.featuresTitle", "Unlimited Power. Zero Cost.")}
            </h2>
            <p className="text-sm text-white/35">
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

      <section className="relative z-10 py-16 px-6" data-testid="landing-capabilities">
        <div className="max-w-3xl mx-auto">
          <div className="text-center mb-10">
            <h2 className="text-lg sm:text-xl font-semibold text-white/80 mb-2">
              {t("landing.capTitle", "Built for Real Work")}
            </h2>
            <p className="text-xs text-white/30">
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

      <section className="relative z-10 py-20 px-6" data-testid="landing-cta">
        <div className="max-w-lg mx-auto text-center">
          <h2 className="text-xl sm:text-2xl font-bold text-white/90 mb-3">
            {t("landing.ctaTitle", "Start Building Now")}
          </h2>
          <p className="text-sm text-white/35 mb-6">
            {t("landing.ctaDesc", "Sign in to access the full power of ICE — real AI, real tools, real results.")}
          </p>
          <Button
            size="lg"
            className="text-white border rounded-full px-10"
            style={{
              background: "linear-gradient(135deg, rgba(80, 200, 240, 0.2), rgba(60, 160, 220, 0.15))",
              borderColor: "rgba(100, 210, 255, 0.25)",
              boxShadow: "0 0 20px rgba(100, 210, 255, 0.1), inset 0 1px 0 rgba(255,255,255,0.08)",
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
      </section>

      <footer className="relative z-10 py-6 px-6" style={{ borderTop: "1px solid rgba(140, 220, 255, 0.04)" }} data-testid="landing-footer">
        <div className="max-w-6xl mx-auto flex flex-wrap items-end justify-between gap-4 text-[10px] text-white/20">
          <div className="flex flex-col gap-0.5">
            <span className="text-white/25">Owned by Absolute</span>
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

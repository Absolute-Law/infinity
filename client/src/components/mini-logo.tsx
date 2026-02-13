import { useEffect, useRef } from "react";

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
    curves.push({ s: p(infX(tA), infY(tA)), c1: p(infX(tB), infY(tB)), c2: p(infX(tC), infY(tC)), e: p(infX(tD), infY(tD)) });
  }
  const innerR = r * 0.35;
  const innerSegs = 4;
  for (let i = 0; i < innerSegs; i++) {
    const t0 = (i / innerSegs) * Math.PI * 2;
    const t1 = ((i + 1) / innerSegs) * Math.PI * 2;
    const infX = (t: number) => cx + innerR * Math.cos(t) / (1 + Math.sin(t) * Math.sin(t)) * 1.8;
    const infY = (t: number) => cy + innerR * Math.sin(t) * Math.cos(t) / (1 + Math.sin(t) * Math.sin(t)) * 1.8;
    curves.push({ s: p(infX(t0), infY(t0)), c1: p(infX(t0 + (t1 - t0) / 3), infY(t0 + (t1 - t0) / 3)), c2: p(infX(t0 + 2 * (t1 - t0) / 3), infY(t0 + 2 * (t1 - t0) / 3)), e: p(infX(t1), infY(t1)) });
  }
  curves.push(straight(p(cx - w * 0.1, cy - h * 0.6), p(cx + w * 0.1, cy + h * 0.6)));
  curves.push(straight(p(cx - w * 0.05, cy - h * 0.3), p(cx + w * 0.05, cy + h * 0.3)));
  const beamLen = w * 0.3;
  curves.push(straight(p(cx + w - beamLen * 0.5, cy - h * 0.5), p(cx + w + beamLen * 0.3, cy - h * 0.8)));
  curves.push(straight(p(cx - w - beamLen * 0.3, cy + h * 0.8), p(cx - w + beamLen * 0.5, cy + h * 0.5)));
  curves.push(straight(p(cx + w - beamLen * 0.5, cy + h * 0.5), p(cx + w + beamLen * 0.3, cy + h * 0.8)));
  curves.push(straight(p(cx - w - beamLen * 0.3, cy - h * 0.8), p(cx - w + beamLen * 0.5, cy - h * 0.5)));
  while (curves.length > N) curves.pop();
  while (curves.length < N) curves.push(straight(p(cx, cy), p(cx + 0.01, cy + 0.01)));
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
  for (let i = 0; i < 6; i++) curves.push(straight(outer[i], outer[(i + 1) % 6]));
  for (let i = 0; i < 6; i++) curves.push(straight(c, mid[i]));
  for (let i = 0; i < 6; i++) curves.push(straight(mid[i], outer[(i + 1) % 6]));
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

export function MiniLogo({ size = 32 }: { size?: number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const frameRef = useRef(0);
  const logoRef = useRef<Curve[]>([]);
  const infinityRef = useRef<Curve[]>([]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const dpr = window.devicePixelRatio || 1;
    const w = size;
    const h = size;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    canvas.style.width = w + "px";
    canvas.style.height = h + "px";
    const setupCtx = canvas.getContext("2d");
    if (setupCtx) setupCtx.scale(dpr, dpr);

    const sc = size * 0.32;
    logoRef.current = getLogo(w / 2, h / 2, sc);
    infinityRef.current = getInfinity(w / 2, h / 2, sc);

    let t = 0;
    const PHASE = 14;

    const render = () => {
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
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

      const moveFactor = isStill ? 0 : 1;
      const breath = Math.sin(t * 1.4) * 0.02 * moveFactor;

      const isDark = document.documentElement.classList.contains("dark");
      const baseColor = isDark ? [160, 120, 255] : [100, 60, 200];

      for (let i = 0; i < N; i++) {
        const c = lCv(logo[i], ice[i], morphT);
        const scale = 1 + breath;
        const cx = w / 2;
        const cy = h / 2;

        const transform = (pt: Pt): Pt => ({
          x: cx + (pt.x - cx) * scale,
          y: cy + (pt.y - cy) * scale,
        });

        const s = transform(c.s);
        const c1 = transform(c.c1);
        const c2 = transform(c.c2);
        const e = transform(c.e);

        const alpha = 0.5 + (i / N) * 0.5;
        ctx.beginPath();
        ctx.moveTo(s.x, s.y);
        ctx.bezierCurveTo(c1.x, c1.y, c2.x, c2.y, e.x, e.y);
        ctx.strokeStyle = `rgba(${baseColor[0]}, ${baseColor[1]}, ${baseColor[2]}, ${alpha})`;
        ctx.lineWidth = 1.2;
        ctx.lineCap = "round";
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(s.x, s.y, 1, 0, Math.PI * 2);
        ctx.arc(e.x, e.y, 1, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${baseColor[0]}, ${baseColor[1]}, ${baseColor[2]}, ${alpha * 0.6})`;
        ctx.fill();
      }

      frameRef.current = requestAnimationFrame(render);
    };

    frameRef.current = requestAnimationFrame(render);
    return () => cancelAnimationFrame(frameRef.current);
  }, [size]);

  return (
    <canvas
      ref={canvasRef}
      className="flex-shrink-0"
      data-testid="mini-logo-canvas"
      style={{ width: size, height: size }}
    />
  );
}
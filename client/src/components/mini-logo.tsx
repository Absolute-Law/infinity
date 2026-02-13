import { useEffect, useRef } from "react";

interface Pt { x: number; y: number; }
interface Curve { s: Pt; c1: Pt; c2: Pt; e: Pt; }

const N = 18;
function p(x: number, y: number): Pt { return { x, y }; }

function getInfinity(cx: number, cy: number, sc: number): Curve[] {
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
import { useEffect, useRef } from "react";

interface Pt { x: number; y: number; }
interface Curve { s: Pt; c1: Pt; c2: Pt; e: Pt; }

const N = 18;
function p(x: number, y: number): Pt { return { x, y }; }

function getInfinity(cx: number, cy: number, sc: number): Curve[] {
  const a = sc * 1.6;
  const b = a * 0.42;
  const straight = (p1: Pt, p2: Pt): Curve => ({
    s: p1, e: p2,
    c1: p(p1.x + (p2.x - p1.x) * 0.333, p1.y + (p2.y - p1.y) * 0.333),
    c2: p(p1.x + (p2.x - p1.x) * 0.667, p1.y + (p2.y - p1.y) * 0.667),
  });
  const curves: Curve[] = [];

  const infX = (t: number) => cx + a * Math.cos(t) / (1 + Math.sin(t) * Math.sin(t));
  const infY = (t: number) => cy + b * Math.sin(2 * t) / 2 / (1 + Math.sin(t) * Math.sin(t));

  const outerSegs = 12;
  for (let i = 0; i < outerSegs; i++) {
    const t0 = (i / outerSegs) * Math.PI * 2;
    const t1 = ((i + 1) / outerSegs) * Math.PI * 2;
    const dt = (t1 - t0);
    curves.push({
      s: p(infX(t0), infY(t0)),
      c1: p(infX(t0 + dt * 0.33), infY(t0 + dt * 0.33)),
      c2: p(infX(t0 + dt * 0.66), infY(t0 + dt * 0.66)),
      e: p(infX(t1), infY(t1)),
    });
  }

  const innerA = a * 0.55;
  const innerB = b * 0.55;
  const infXi = (t: number) => cx + innerA * Math.cos(t) / (1 + Math.sin(t) * Math.sin(t));
  const infYi = (t: number) => cy + innerB * Math.sin(2 * t) / 2 / (1 + Math.sin(t) * Math.sin(t));
  const innerSegs = 6;
  for (let i = 0; i < innerSegs; i++) {
    const t0 = (i / innerSegs) * Math.PI * 2;
    const t1 = ((i + 1) / innerSegs) * Math.PI * 2;
    const dt = t1 - t0;
    curves.push({
      s: p(infXi(t0), infYi(t0)),
      c1: p(infXi(t0 + dt * 0.33), infYi(t0 + dt * 0.33)),
      c2: p(infXi(t0 + dt * 0.66), infYi(t0 + dt * 0.66)),
      e: p(infXi(t1), infYi(t1)),
    });
  }

  while (curves.length > N) curves.pop();
  while (curves.length < N) curves.push(straight(p(cx, cy), p(cx + 0.01, cy + 0.01)));
  return curves;
}

function getLogo(cx: number, cy: number, sc: number): Curve[] {
  const r1 = sc * 0.95;
  const r2 = r1 * 0.5;
  const hexPt = (r: number, i: number, n: number, offset: number = 0): Pt => {
    const ang = (Math.PI * 2 * i) / n - Math.PI / 2 + offset;
    return p(cx + Math.cos(ang) * r, cy + Math.sin(ang) * r);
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

export function MiniLogo({ size = 32, ...rest }: { size?: number } & React.HTMLAttributes<HTMLCanvasElement>) {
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
      const inf = infinityRef.current;
      if (!logo.length || !inf.length) { frameRef.current = requestAnimationFrame(render); return; }

      const pos = (t % PHASE) / PHASE;
      let morphT: number;
      let isStill: boolean;
      if (pos < 4/14) { morphT = 0; isStill = true; }
      else if (pos < 7/14) { morphT = ease((pos - 4/14) / (3/14)); isStill = false; }
      else if (pos < 11/14) { morphT = 1; isStill = true; }
      else { morphT = 1 - ease((pos - 11/14) / (3/14)); isStill = false; }

      const moveFactor = isStill ? 0 : 1;
      const breath = Math.sin(t * 1.4) * 0.02 * moveFactor;

      const gold = [210, 185, 110];
      const goldDark = [180, 155, 80];
      const glowR = size > 40 ? 3 : 1.5;

      const drawCurve = (c: Curve, colorR: number, colorG: number, colorB: number, alpha: number, lw: number, yOff: number) => {
        const scale = 1 + breath;
        const ccx = w / 2;
        const ccy = h / 2;
        const transform = (pt: Pt): Pt => ({
          x: ccx + (pt.x - ccx) * scale,
          y: ccy + (pt.y - ccy) * scale + yOff,
        });

        const s = transform(c.s);
        const c1 = transform(c.c1);
        const c2 = transform(c.c2);
        const e = transform(c.e);

        ctx.beginPath();
        ctx.moveTo(s.x, s.y);
        ctx.bezierCurveTo(c1.x, c1.y, c2.x, c2.y, e.x, e.y);
        ctx.strokeStyle = `rgba(${colorR}, ${colorG}, ${colorB}, ${alpha})`;
        ctx.lineWidth = lw;
        ctx.lineCap = "round";
        ctx.stroke();

        const glow = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, glowR);
        glow.addColorStop(0, `rgba(${colorR}, ${colorG}, ${colorB}, ${alpha * 0.9})`);
        glow.addColorStop(1, `rgba(${colorR}, ${colorG}, ${colorB}, 0)`);
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(s.x, s.y, glowR, 0, Math.PI * 2);
        ctx.fill();

        const glow2 = ctx.createRadialGradient(e.x, e.y, 0, e.x, e.y, glowR);
        glow2.addColorStop(0, `rgba(${colorR}, ${colorG}, ${colorB}, ${alpha * 0.9})`);
        glow2.addColorStop(1, `rgba(${colorR}, ${colorG}, ${colorB}, 0)`);
        ctx.fillStyle = glow2;
        ctx.beginPath();
        ctx.arc(e.x, e.y, glowR, 0, Math.PI * 2);
        ctx.fill();
      };

      for (let i = 0; i < N; i++) {
        const c = lCv(logo[i], inf[i], morphT);
        const mix = i / N;
        const r = Math.round(lerp(gold[0], goldDark[0], mix));
        const g = Math.round(lerp(gold[1], goldDark[1], mix));
        const b = Math.round(lerp(gold[2], goldDark[2], mix));

        const shadowOff = size > 40 ? 2 : 0.8;
        drawCurve(c, Math.round(r * 0.4), Math.round(g * 0.4), Math.round(b * 0.4), 0.2 + (i / N) * 0.15, 1.0, shadowOff);

        drawCurve(c, r, g, b, 0.5 + (i / N) * 0.5, 1.2, 0);

        drawCurve(c, Math.min(255, r + 40), Math.min(255, g + 35), Math.min(255, b + 30), 0.15 + (i / N) * 0.2, 0.6, -(size > 40 ? 1.5 : 0.6));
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
      {...rest}
    />
  );
}

import { useEffect, useRef } from "react";

interface Pt { x: number; y: number; }
interface Curve { s: Pt; c1: Pt; c2: Pt; e: Pt; }

const N = 48;
function p(x: number, y: number): Pt { return { x, y }; }

function straight(a: Pt, b: Pt): Curve {
  return {
    s: a, e: b,
    c1: p(a.x + (b.x - a.x) * 0.333, a.y + (b.y - a.y) * 0.333),
    c2: p(a.x + (b.x - a.x) * 0.667, a.y + (b.y - a.y) * 0.667),
  };
}

function traceContour(imgData: ImageData, w: number, h: number): Pt[] {
  const isSet = (px: number, py: number) => {
    if (px < 0 || py < 0 || px >= w || py >= h) return false;
    return imgData.data[(py * w + px) * 4 + 3] > 128;
  };
  const isEdge = (px: number, py: number) => {
    if (!isSet(px, py)) return false;
    return !isSet(px-1,py) || !isSet(px+1,py) || !isSet(px,py-1) || !isSet(px,py+1);
  };

  const edgeSet = new Set<string>();
  const edges: Pt[] = [];
  for (let py = 0; py < h; py++) {
    for (let px = 0; px < w; px++) {
      if (isEdge(px, py)) {
        edgeSet.add(`${px},${py}`);
        edges.push(p(px, py));
      }
    }
  }
  if (edges.length === 0) return [];

  const ordered: Pt[] = [];
  const visited = new Set<string>();
  let cur = edges[0];
  ordered.push(cur);
  visited.add(`${cur.x},${cur.y}`);

  for (let step = 0; step < edges.length; step++) {
    let best: Pt | null = null;
    let bestDist = Infinity;
    for (const ep of edges) {
      const key = `${ep.x},${ep.y}`;
      if (visited.has(key)) continue;
      const dx = ep.x - cur.x;
      const dy = ep.y - cur.y;
      const d = dx * dx + dy * dy;
      if (d < bestDist) { bestDist = d; best = ep; }
    }
    if (!best) break;
    ordered.push(best);
    visited.add(`${best.x},${best.y}`);
    cur = best;
  }

  return ordered;
}

function getTextCurves(cx: number, cy: number, sc: number): Curve[] {
  const offCanvas = document.createElement("canvas");
  const fontSize = sc * 0.85;
  const cw = Math.ceil(sc * 7);
  const ch = Math.ceil(sc * 2.5);
  offCanvas.width = cw;
  offCanvas.height = ch;
  const offCtx = offCanvas.getContext("2d");
  if (!offCtx) {
    const c: Curve[] = [];
    while (c.length < N) c.push(straight(p(cx, cy), p(cx + 0.01, cy + 0.01)));
    return c;
  }

  offCtx.fillStyle = "white";
  offCtx.font = `bold ${fontSize}px "Inter", "Segoe UI", Arial, sans-serif`;
  offCtx.textAlign = "center";
  offCtx.textBaseline = "middle";
  offCtx.fillText("Infinity", cw / 2, ch / 2);

  const imgData = offCtx.getImageData(0, 0, cw, ch);
  const contour = traceContour(imgData, cw, ch);

  if (contour.length < 4) {
    const c: Curve[] = [];
    while (c.length < N) c.push(straight(p(cx, cy), p(cx + 0.01, cy + 0.01)));
    return c;
  }

  const mapped = contour.map(pt => p(
    cx + (pt.x - cw / 2),
    cy + (pt.y - ch / 2)
  ));

  const curves: Curve[] = [];
  const step = mapped.length / N;
  for (let i = 0; i < N; i++) {
    const idxA = Math.floor(i * step) % mapped.length;
    const idxB = Math.floor((i + 1) * step) % mapped.length;
    const idxC1 = Math.floor(i * step + step * 0.33) % mapped.length;
    const idxC2 = Math.floor(i * step + step * 0.66) % mapped.length;
    curves.push({
      s: mapped[idxA],
      c1: mapped[idxC1],
      c2: mapped[idxC2],
      e: mapped[idxB],
    });
  }

  while (curves.length > N) curves.pop();
  while (curves.length < N) curves.push(straight(p(cx, cy), p(cx + 0.01, cy + 0.01)));
  return curves;
}

function getLogo(cx: number, cy: number, sc: number): Curve[] {
  const r1 = sc * 0.95;
  const r2 = r1 * 0.5;
  const r3 = r1 * 0.25;
  const hexPt = (r: number, i: number, n: number, offset: number = 0): Pt => {
    const a = (Math.PI * 2 * i) / n - Math.PI / 2 + offset;
    return p(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
  };
  const c = p(cx, cy);
  const outer: Pt[] = [];
  for (let i = 0; i < 6; i++) outer.push(hexPt(r1, i, 6));
  const mid: Pt[] = [];
  for (let i = 0; i < 6; i++) mid.push(hexPt(r2, i, 6, Math.PI / 6));
  const inner: Pt[] = [];
  for (let i = 0; i < 6; i++) inner.push(hexPt(r3, i, 6));

  const curves: Curve[] = [];
  for (let i = 0; i < 6; i++) curves.push(straight(outer[i], outer[(i + 1) % 6]));
  for (let i = 0; i < 6; i++) curves.push(straight(c, mid[i]));
  for (let i = 0; i < 6; i++) curves.push(straight(mid[i], outer[(i + 1) % 6]));
  for (let i = 0; i < 6; i++) curves.push(straight(outer[i], mid[i]));
  for (let i = 0; i < 6; i++) curves.push(straight(mid[i], inner[i]));
  for (let i = 0; i < 6; i++) curves.push(straight(inner[i], inner[(i + 1) % 6]));
  for (let i = 0; i < 6; i++) curves.push(straight(c, inner[i]));
  for (let i = 0; i < 6; i++) curves.push(straight(inner[i], mid[(i + 1) % 6]));

  while (curves.length > N) curves.pop();
  while (curves.length < N) curves.push(straight(p(cx, cy), p(cx + 0.01, cy + 0.01)));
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
  const textRef = useRef<Curve[]>([]);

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
    textRef.current = getTextCurves(w / 2, h / 2, sc);

    let t = 0;
    const PHASE = 14;

    const render = () => {
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.clearRect(0, 0, w, h);
      t += 0.016;

      const logo = logoRef.current;
      const target = textRef.current;
      if (!logo.length || !target.length) { frameRef.current = requestAnimationFrame(render); return; }

      const pos = (t % PHASE) / PHASE;
      let morphT: number;
      let isStill: boolean;
      if (pos < 4/14) { morphT = 0; isStill = true; }
      else if (pos < 7/14) { morphT = ease((pos - 4/14) / (3/14)); isStill = false; }
      else if (pos < 11/14) { morphT = 1; isStill = true; }
      else { morphT = 1 - ease((pos - 11/14) / (3/14)); isStill = false; }

      const moveFactor = isStill ? 0 : 1;
      const breath = Math.sin(t * 1.4) * 0.02 * moveFactor;

      const goldA = [210, 185, 110];
      const goldB = [190, 165, 90];

      for (let i = 0; i < N; i++) {
        const c = lCv(logo[i], target[i], morphT);
        const scale = 1 + breath;
        const ccx = w / 2;
        const ccy = h / 2;

        const transform = (pt: Pt): Pt => ({
          x: ccx + (pt.x - ccx) * scale,
          y: ccy + (pt.y - ccy) * scale,
        });

        const s = transform(c.s);
        const c1 = transform(c.c1);
        const c2 = transform(c.c2);
        const e = transform(c.e);

        const mix = i / N;
        const r = Math.round(lerp(goldA[0], goldB[0], mix));
        const g = Math.round(lerp(goldA[1], goldB[1], mix));
        const b = Math.round(lerp(goldA[2], goldB[2], mix));
        const alpha = 0.5 + (i / N) * 0.5;

        ctx.beginPath();
        ctx.moveTo(s.x, s.y);
        ctx.bezierCurveTo(c1.x, c1.y, c2.x, c2.y, e.x, e.y);
        ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${alpha})`;
        ctx.lineWidth = 1.2;
        ctx.lineCap = "round";
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(s.x, s.y, 0.8, 0, Math.PI * 2);
        ctx.arc(e.x, e.y, 0.8, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${alpha * 0.5})`;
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
      {...rest}
    />
  );
}

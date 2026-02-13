import { useEffect, useRef } from "react";

interface Pt { x: number; y: number; }
interface Curve { s: Pt; c1: Pt; c2: Pt; e: Pt; }

const N = 18;
function p(x: number, y: number): Pt { return { x, y }; }

function getTextCurves(cx: number, cy: number, sc: number, text: string): Curve[] {
  const straight = (a: Pt, b: Pt): Curve => ({
    s: a, e: b,
    c1: p(a.x + (b.x - a.x) * 0.333, a.y + (b.y - a.y) * 0.333),
    c2: p(a.x + (b.x - a.x) * 0.667, a.y + (b.y - a.y) * 0.667),
  });

  const offCanvas = document.createElement("canvas");
  const fontSize = sc * 1.6;
  offCanvas.width = Math.ceil(sc * 8);
  offCanvas.height = Math.ceil(sc * 4);
  const offCtx = offCanvas.getContext("2d");
  if (!offCtx) {
    const curves: Curve[] = [];
    while (curves.length < N) curves.push(straight(p(cx, cy), p(cx + 0.01, cy + 0.01)));
    return curves;
  }

  offCtx.fillStyle = "white";
  offCtx.font = `bold ${fontSize}px "Inter", "Segoe UI", Arial, sans-serif`;
  offCtx.textAlign = "center";
  offCtx.textBaseline = "middle";
  offCtx.fillText(text, offCanvas.width / 2, offCanvas.height / 2);

  const imgData = offCtx.getImageData(0, 0, offCanvas.width, offCanvas.height);
  const points: Pt[] = [];
  const step = Math.max(1, Math.floor(Math.min(offCanvas.width, offCanvas.height) / 40));

  for (let py = 0; py < offCanvas.height; py += step) {
    for (let px = 0; px < offCanvas.width; px += step) {
      const idx = (py * offCanvas.width + px) * 4;
      if (imgData.data[idx + 3] > 128) {
        const mappedX = cx + (px - offCanvas.width / 2);
        const mappedY = cy + (py - offCanvas.height / 2);
        points.push(p(mappedX, mappedY));
      }
    }
  }

  if (points.length < 2) {
    const curves: Curve[] = [];
    while (curves.length < N) curves.push(straight(p(cx, cy), p(cx + 0.01, cy + 0.01)));
    return curves;
  }

  const curves: Curve[] = [];
  const targetCount = N;
  for (let i = 0; i < targetCount; i++) {
    const idxA = Math.floor((i / targetCount) * points.length) % points.length;
    const idxB = Math.floor(((i + 1) / targetCount) * points.length) % points.length;
    const spread = Math.min(points.length - 1, Math.floor(points.length / targetCount));
    const idxMidA = (idxA + Math.floor(spread * 0.33)) % points.length;
    const idxMidB = (idxA + Math.floor(spread * 0.66)) % points.length;
    curves.push({
      s: points[idxA],
      c1: points[idxMidA],
      c2: points[idxMidB],
      e: points[idxB],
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
    textRef.current = getTextCurves(w / 2, h / 2, sc, "Infinity");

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

      const gold = [210, 185, 110];
      const silver = [170, 170, 185];

      for (let i = 0; i < N; i++) {
        const c = lCv(logo[i], target[i], morphT);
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

        const mix = i / N;
        const r = Math.round(lerp(gold[0], silver[0], mix));
        const g = Math.round(lerp(gold[1], silver[1], mix));
        const b = Math.round(lerp(gold[2], silver[2], mix));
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

      if (morphT > 0.5) {
        const textAlpha = ease((morphT - 0.5) * 2) * 0.85;
        ctx.save();
        ctx.globalAlpha = textAlpha;
        ctx.font = `bold ${sc * 1.4}px "Inter", "Segoe UI", Arial, sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle = `rgba(${gold[0]}, ${gold[1]}, ${gold[2]}, 1)`;
        ctx.fillText("Infinity", w / 2, h / 2);
        ctx.restore();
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

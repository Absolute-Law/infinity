import { useEffect, useRef } from "react";

interface Pt { x: number; y: number; }
interface Curve { s: Pt; c1: Pt; c2: Pt; e: Pt; }

const N = 18;
function p(x: number, y: number): Pt { return { x, y }; }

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

function ease(t: number) {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export function MiniLogo({ size = 32, ...rest }: { size?: number } & React.HTMLAttributes<HTMLCanvasElement>) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const frameRef = useRef(0);
  const logoRef = useRef<Curve[]>([]);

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

    let t = 0;
    const PHASE = 14;

    const render = () => {
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.clearRect(0, 0, w, h);
      t += 0.016;

      const logo = logoRef.current;
      if (!logo.length) { frameRef.current = requestAnimationFrame(render); return; }

      const pos = (t % PHASE) / PHASE;
      let morphT: number;
      if (pos < 4/14) { morphT = 0; }
      else if (pos < 7/14) { morphT = ease((pos - 4/14) / (3/14)); }
      else if (pos < 11/14) { morphT = 1; }
      else { morphT = 1 - ease((pos - 11/14) / (3/14)); }

      const hexAlpha = 1 - morphT;
      const textAlpha = morphT;

      const gold = [210, 185, 110];
      const silver = [170, 170, 185];

      if (hexAlpha > 0.01) {
        const breath = Math.sin(t * 1.4) * 0.015;
        const scale = 1 + breath * (1 - morphT);
        const cx = w / 2;
        const cy = h / 2;

        for (let i = 0; i < N; i++) {
          const c = logo[i];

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
          const a = (0.5 + (i / N) * 0.5) * hexAlpha;

          ctx.beginPath();
          ctx.moveTo(s.x, s.y);
          ctx.bezierCurveTo(c1.x, c1.y, c2.x, c2.y, e.x, e.y);
          ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${a})`;
          ctx.lineWidth = 1.2;
          ctx.lineCap = "round";
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(s.x, s.y, 0.8, 0, Math.PI * 2);
          ctx.arc(e.x, e.y, 0.8, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${a * 0.5})`;
          ctx.fill();
        }
      }

      if (textAlpha > 0.01) {
        ctx.save();
        ctx.globalAlpha = textAlpha;

        const fontSize = size > 40 ? sc * 1.35 : sc * 1.6;
        ctx.font = `700 ${fontSize}px "Inter", "Segoe UI", system-ui, sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.letterSpacing = `${sc * 0.08}px`;

        ctx.shadowColor = `rgba(${gold[0]}, ${gold[1]}, ${gold[2]}, 0.4)`;
        ctx.shadowBlur = size > 40 ? 8 : 3;
        ctx.fillStyle = `rgb(${gold[0]}, ${gold[1]}, ${gold[2]})`;
        ctx.fillText("Infinity", w / 2, h / 2);

        ctx.shadowBlur = 0;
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

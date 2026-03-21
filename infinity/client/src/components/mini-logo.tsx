import { useEffect, useRef } from "react";

interface Pt { x: number; y: number; }

export function MiniLogo({ size = 32, ...rest }: { size?: number } & React.HTMLAttributes<HTMLCanvasElement>) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const frameRef = useRef(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    const w = size;
    const h = size;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    canvas.style.width = w + "px";
    canvas.style.height = h + "px";

    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) return;
    ctx.scale(dpr, dpr);

    const cx = w / 2;
    const cy = h / 2;
    const scale = Math.min(w, h) * 0.38;

    const gold1 = [212, 175, 55] as const;
    const gold2 = [245, 215, 110] as const;
    const gold3 = [160, 120, 30] as const;

    const infX = (t: number, a: number) => cx + a * Math.cos(t) / (1 + Math.sin(t) ** 2);
    const infY = (t: number, b: number) => cy + b * Math.sin(t) * Math.cos(t) / (1 + Math.sin(t) ** 2);

    const getPoints = (segments: number, a: number, b: number): Pt[] => {
      const pts: Pt[] = [];
      for (let i = 0; i <= segments; i++) {
        const t = (i / segments) * Math.PI * 2;
        pts.push({ x: infX(t, a), y: infY(t, b) });
      }
      return pts;
    };

    let start = performance.now();
    const CYCLE = 3000;

    const render = (now: number) => {
      ctx.clearRect(0, 0, w, h);
      const elapsed = (now - start) % CYCLE;
      const phase = elapsed / CYCLE;

      const breathe = 1 + Math.sin(phase * Math.PI * 2) * 0.08;
      const a = scale * 1.55 * breathe;
      const b = a * 0.42;

      const outerPts = getPoints(120, a, b);
      const innerPts = getPoints(120, a * 0.6, b * 0.6);

      const glowPulse = 0.1 + Math.sin(phase * Math.PI * 2) * 0.06;
      const glowSize = Math.max(size * 0.35, 8);
      const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, glowSize * 2);
      glow.addColorStop(0, `rgba(${gold1[0]}, ${gold1[1]}, ${gold1[2]}, ${glowPulse})`);
      glow.addColorStop(1, `rgba(${gold1[0]}, ${gold1[1]}, ${gold1[2]}, 0)`);
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(cx, cy, glowSize * 2, 0, Math.PI * 2);
      ctx.fill();

      const drawCurve = (pts: Pt[], lineW: number, r: number, g: number, bVal: number, alpha: number) => {
        if (pts.length < 2) return;
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < pts.length - 1; i++) {
          const xc = (pts[i].x + pts[i + 1].x) / 2;
          const yc = (pts[i].y + pts[i + 1].y) / 2;
          ctx.quadraticCurveTo(pts[i].x, pts[i].y, xc, yc);
        }
        const last = pts[pts.length - 1];
        ctx.lineTo(last.x, last.y);
        ctx.strokeStyle = `rgba(${r}, ${g}, ${bVal}, ${alpha})`;
        ctx.lineWidth = lineW;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.stroke();
      };

      const baseW = Math.max(0.8, size / 18);

      drawCurve(outerPts, baseW * 2.5, gold1[0], gold1[1], gold1[2], 0.06);
      drawCurve(outerPts, baseW * 1.4, gold1[0], gold1[1], gold1[2], 0.85);
      drawCurve(outerPts, baseW * 0.5, gold2[0], gold2[1], gold2[2], 0.45);
      drawCurve(innerPts, baseW * 0.8, gold3[0], gold3[1], gold3[2], 0.35);

      const trailLen = 40;
      const trailStart = Math.floor(phase * 120);
      const trailPts: Pt[] = [];
      for (let i = 0; i < trailLen; i++) {
        const idx = (trailStart + i) % outerPts.length;
        trailPts.push(outerPts[idx]);
      }
      if (trailPts.length > 2) {
        for (let j = 0; j < trailPts.length - 1; j++) {
          const alpha = (j / trailPts.length);
          const lw = baseW * (0.4 + alpha * 2.2);
          ctx.beginPath();
          ctx.moveTo(trailPts[j].x, trailPts[j].y);
          ctx.lineTo(trailPts[j + 1].x, trailPts[j + 1].y);
          ctx.strokeStyle = `rgba(${gold2[0]}, ${gold2[1]}, ${gold2[2]}, ${alpha * 0.95})`;
          ctx.lineWidth = lw;
          ctx.lineCap = "round";
          ctx.stroke();
        }

        const last3 = trailPts.slice(-3);
        ctx.beginPath();
        ctx.moveTo(last3[0].x, last3[0].y);
        for (let i = 1; i < last3.length; i++) ctx.lineTo(last3[i].x, last3[i].y);
        ctx.strokeStyle = `rgba(255, 255, 255, 0.85)`;
        ctx.lineWidth = baseW * 1.2;
        ctx.lineCap = "round";
        ctx.stroke();
      }

      const tipIdx = (trailStart + trailLen - 1) % outerPts.length;
      const tipPt = outerPts[tipIdx];
      const tipSize = size * 0.1 + Math.sin(phase * Math.PI * 4) * size * 0.02;
      const tipGlow = ctx.createRadialGradient(tipPt.x, tipPt.y, 0, tipPt.x, tipPt.y, tipSize);
      tipGlow.addColorStop(0, `rgba(255, 255, 255, 0.95)`);
      tipGlow.addColorStop(0.35, `rgba(${gold2[0]}, ${gold2[1]}, ${gold2[2]}, 0.7)`);
      tipGlow.addColorStop(1, `rgba(${gold2[0]}, ${gold2[1]}, ${gold2[2]}, 0)`);
      ctx.fillStyle = tipGlow;
      ctx.beginPath();
      ctx.arc(tipPt.x, tipPt.y, tipSize, 0, Math.PI * 2);
      ctx.fill();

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

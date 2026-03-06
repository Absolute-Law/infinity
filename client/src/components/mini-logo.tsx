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
    const CYCLE = 6000;

    const render = (now: number) => {
      ctx.clearRect(0, 0, w, h);
      const elapsed = (now - start) % CYCLE;
      const phase = elapsed / CYCLE;

      const breathe = 1 + Math.sin(phase * Math.PI * 2) * 0.04;
      const a = scale * 1.55 * breathe;
      const b = a * 0.42;

      const rotation = phase * Math.PI * 2 * 0.03;

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rotation);
      ctx.translate(-cx, -cy);

      const outerPts = getPoints(120, a, b);
      const innerPts = getPoints(120, a * 0.6, b * 0.6);

      const glowSize = Math.max(size * 0.3, 8);
      const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, glowSize * 2);
      glow.addColorStop(0, `rgba(${gold1[0]}, ${gold1[1]}, ${gold1[2]}, 0.12)`);
      glow.addColorStop(1, `rgba(${gold1[0]}, ${gold1[1]}, ${gold1[2]}, 0)`);
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(cx, cy, glowSize * 2, 0, Math.PI * 2);
      ctx.fill();

      const drawCurve = (pts: Pt[], lineW: number, r: number, g: number, b: number, alpha: number) => {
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
        ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${alpha})`;
        ctx.lineWidth = lineW;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.stroke();
      };

      const baseW = Math.max(0.8, size / 20);

      drawCurve(outerPts, baseW * 2.5, gold1[0], gold1[1], gold1[2], 0.08);

      drawCurve(outerPts, baseW * 1.4, gold1[0], gold1[1], gold1[2], 0.85);

      drawCurve(outerPts, baseW * 0.6, gold2[0], gold2[1], gold2[2], 0.5);

      drawCurve(innerPts, baseW * 0.9, gold3[0], gold3[1], gold3[2], 0.4);

      drawCurve(innerPts, baseW * 0.4, gold2[0], gold2[1], gold2[2], 0.25);

      const trailLen = 30;
      const trailStart = Math.floor(phase * 120) % 120;
      const trailPts: Pt[] = [];
      for (let i = 0; i < trailLen; i++) {
        const idx = (trailStart + i) % outerPts.length;
        trailPts.push(outerPts[idx]);
      }
      if (trailPts.length > 2) {
        const gradient = ctx.createLinearGradient(
          trailPts[0].x, trailPts[0].y,
          trailPts[trailPts.length - 1].x, trailPts[trailPts.length - 1].y
        );
        gradient.addColorStop(0, `rgba(${gold2[0]}, ${gold2[1]}, ${gold2[2]}, 0)`);
        gradient.addColorStop(0.5, `rgba(${gold2[0]}, ${gold2[1]}, ${gold2[2]}, 0.9)`);
        gradient.addColorStop(1, `rgba(255, 255, 255, 0.6)`);

        ctx.beginPath();
        ctx.moveTo(trailPts[0].x, trailPts[0].y);
        for (let i = 1; i < trailPts.length - 1; i++) {
          const xc = (trailPts[i].x + trailPts[i + 1].x) / 2;
          const yc = (trailPts[i].y + trailPts[i + 1].y) / 2;
          ctx.quadraticCurveTo(trailPts[i].x, trailPts[i].y, xc, yc);
        }
        ctx.strokeStyle = gradient;
        ctx.lineWidth = baseW * 1.8;
        ctx.lineCap = "round";
        ctx.stroke();
      }

      const tipIdx = (trailStart + trailLen - 1) % outerPts.length;
      const tipPt = outerPts[tipIdx];
      const tipGlow = ctx.createRadialGradient(tipPt.x, tipPt.y, 0, tipPt.x, tipPt.y, size * 0.08);
      tipGlow.addColorStop(0, `rgba(255, 255, 255, 0.9)`);
      tipGlow.addColorStop(0.4, `rgba(${gold2[0]}, ${gold2[1]}, ${gold2[2]}, 0.5)`);
      tipGlow.addColorStop(1, `rgba(${gold2[0]}, ${gold2[1]}, ${gold2[2]}, 0)`);
      ctx.fillStyle = tipGlow;
      ctx.beginPath();
      ctx.arc(tipPt.x, tipPt.y, size * 0.08, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();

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

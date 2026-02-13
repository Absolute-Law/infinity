import { useEffect, useRef } from "react";

interface Pt { x: number; y: number; }

function hexPoint(cx: number, cy: number, r: number, i: number, offset = 0): Pt {
  const a = (Math.PI * 2 * i) / 6 - Math.PI / 2 + offset;
  return { x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r };
}

export function MiniLogo({ size = 32, ...rest }: { size?: number } & React.HTMLAttributes<HTMLCanvasElement>) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const frameRef = useRef(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const dpr = window.devicePixelRatio || 1;
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    canvas.style.width = size + "px";
    canvas.style.height = size + "px";
    const setupCtx = canvas.getContext("2d");
    if (setupCtx) setupCtx.scale(dpr, dpr);

    let t = 0;
    const cx = size / 2;
    const cy = size / 2;

    const render = () => {
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.clearRect(0, 0, size, size);
      t += 0.012;

      const pulse = Math.sin(t * 1.8) * 0.03;
      const glowPulse = 0.15 + Math.sin(t * 1.2) * 0.1;

      const outerR = size * 0.38 * (1 + pulse);
      const midR = size * 0.26 * (1 + pulse * 0.6);
      const innerR = size * 0.14 * (1 + pulse * 0.3);

      const goldH = "43";
      const goldCore = `hsla(${goldH}, 80%, 55%,`;
      const goldBright = `hsla(${goldH}, 85%, 65%,`;
      const goldDim = `hsla(${goldH}, 70%, 40%,`;

      const glowGrad = ctx.createRadialGradient(cx, cy, innerR * 0.5, cx, cy, outerR * 1.3);
      glowGrad.addColorStop(0, `${goldCore}${glowPulse * 0.4})`);
      glowGrad.addColorStop(0.6, `${goldCore}${glowPulse * 0.15})`);
      glowGrad.addColorStop(1, `${goldCore}0)`);
      ctx.fillStyle = glowGrad;
      ctx.fillRect(0, 0, size, size);

      const drawHex = (r: number, color: string, lw: number, rot = 0) => {
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const pt = hexPoint(cx, cy, r, i, rot);
          if (i === 0) ctx.moveTo(pt.x, pt.y);
          else ctx.lineTo(pt.x, pt.y);
        }
        ctx.closePath();
        ctx.strokeStyle = color;
        ctx.lineWidth = lw;
        ctx.lineJoin = "round";
        ctx.stroke();
      };

      drawHex(outerR, `${goldCore}0.85)`, size > 40 ? 2 : 1.2);

      const slowRot = Math.sin(t * 0.5) * 0.08;
      drawHex(midR, `${goldBright}0.5)`, size > 40 ? 1.5 : 0.8, slowRot);

      drawHex(innerR, `${goldDim}0.6)`, size > 40 ? 1 : 0.6, -slowRot * 0.5);

      for (let i = 0; i < 6; i++) {
        const outer = hexPoint(cx, cy, outerR, i);
        const mid = hexPoint(cx, cy, midR, i, slowRot);
        ctx.beginPath();
        ctx.moveTo(outer.x, outer.y);
        ctx.lineTo(mid.x, mid.y);
        ctx.strokeStyle = `${goldCore}0.25)`;
        ctx.lineWidth = size > 40 ? 0.8 : 0.5;
        ctx.stroke();
      }

      for (let i = 0; i < 6; i++) {
        const mid = hexPoint(cx, cy, midR, i, slowRot);
        const inner = hexPoint(cx, cy, innerR, i, -slowRot * 0.5);
        ctx.beginPath();
        ctx.moveTo(mid.x, mid.y);
        ctx.lineTo(inner.x, inner.y);
        ctx.strokeStyle = `${goldDim}0.2)`;
        ctx.lineWidth = size > 40 ? 0.6 : 0.4;
        ctx.stroke();
      }

      const dotR = size > 40 ? 2 : 1;
      for (let i = 0; i < 6; i++) {
        const pt = hexPoint(cx, cy, outerR, i);
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, dotR, 0, Math.PI * 2);
        ctx.fillStyle = `${goldBright}0.9)`;
        ctx.fill();
      }

      const centerGlow = ctx.createRadialGradient(cx, cy, 0, cx, cy, innerR * 0.8);
      centerGlow.addColorStop(0, `${goldBright}${0.2 + glowPulse * 0.3})`);
      centerGlow.addColorStop(1, `${goldCore}0)`);
      ctx.fillStyle = centerGlow;
      ctx.beginPath();
      ctx.arc(cx, cy, innerR * 0.8, 0, Math.PI * 2);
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

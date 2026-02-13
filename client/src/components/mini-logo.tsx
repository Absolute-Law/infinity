import { useEffect, useRef } from "react";

export function MiniLogo({ size = 32, ...rest }: { size?: number } & React.HTMLAttributes<HTMLCanvasElement>) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const frameRef = useRef(0);
  const timeRef = useRef(0);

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

    const render = () => {
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const cx = size / 2;
      const cy = size / 2;
      timeRef.current += 0.016;
      const t = timeRef.current;

      ctx.clearRect(0, 0, size, size);

      const w = size * 0.38;
      const h = size * 0.22;
      const lineW = Math.max(1.5, size * 0.06);
      const isSmall = size <= 36;
      const segments = isSmall ? 80 : 120;

      const getInfinityPoint = (angle: number) => {
        const denom = 1 + Math.sin(angle) * Math.sin(angle);
        return {
          x: cx + (w * Math.cos(angle)) / denom,
          y: cy + (h * Math.sin(angle) * Math.cos(angle)) / denom,
        };
      };

      const drawGlow = () => {
        if (isSmall) return;
        const glowRadius = size * 0.12;
        const glowOpacity = Math.sin(t * 1.5) * 0.08 + 0.12;
        for (let i = 0; i < segments; i += 6) {
          const angle = (i / segments) * Math.PI * 2;
          const p = getInfinityPoint(angle);
          const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, glowRadius);
          glow.addColorStop(0, `rgba(56, 189, 248, ${glowOpacity})`);
          glow.addColorStop(1, `rgba(56, 189, 248, 0)`);
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(p.x, p.y, glowRadius, 0, Math.PI * 2);
          ctx.fill();
        }
      };

      const drawInfinity = () => {
        ctx.beginPath();
        for (let i = 0; i <= segments; i++) {
          const angle = (i / segments) * Math.PI * 2;
          const p = getInfinityPoint(angle);
          if (i === 0) ctx.moveTo(p.x, p.y);
          else ctx.lineTo(p.x, p.y);
        }
        ctx.closePath();

        const grad = ctx.createLinearGradient(cx - w, cy, cx + w, cy);
        const pulse = Math.sin(t * 2) * 0.15 + 0.85;
        grad.addColorStop(0, `rgba(56, 189, 248, ${pulse})`);
        grad.addColorStop(0.5, `rgba(45, 212, 191, ${pulse})`);
        grad.addColorStop(1, `rgba(56, 189, 248, ${pulse})`);

        ctx.strokeStyle = grad;
        ctx.lineWidth = lineW;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.stroke();
      };

      const drawInnerLine = () => {
        if (isSmall) return;
        ctx.beginPath();
        const innerScale = 0.78;
        for (let i = 0; i <= segments; i++) {
          const angle = (i / segments) * Math.PI * 2;
          const denom = 1 + Math.sin(angle) * Math.sin(angle);
          const x = cx + (w * innerScale * Math.cos(angle)) / denom;
          const y = cy + (h * innerScale * Math.sin(angle) * Math.cos(angle)) / denom;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.strokeStyle = `rgba(56, 189, 248, ${0.2 + Math.sin(t * 1.2) * 0.08})`;
        ctx.lineWidth = lineW * 0.4;
        ctx.stroke();
      };

      const drawCore = () => {
        const corePulse = Math.sin(t * 3) * 0.5 + 0.5;
        const coreR = Math.max(1.5, size * 0.04) + corePulse * Math.max(1, size * 0.02);

        const coreGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, coreR * 3);
        coreGrad.addColorStop(0, `rgba(255, 255, 255, ${0.9 * corePulse})`);
        coreGrad.addColorStop(0.3, `rgba(56, 189, 248, ${0.5 * corePulse})`);
        coreGrad.addColorStop(1, `rgba(45, 212, 191, 0)`);
        ctx.fillStyle = coreGrad;
        ctx.beginPath();
        ctx.arc(cx, cy, coreR * 3, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = `rgba(255, 255, 255, ${0.85 * corePulse})`;
        ctx.beginPath();
        ctx.arc(cx, cy, coreR, 0, Math.PI * 2);
        ctx.fill();
      };

      const drawParticles = () => {
        if (isSmall) return;
        const count = Math.max(4, Math.floor(size / 10));
        for (let i = 0; i < count; i++) {
          const offset = (t * 0.4 + i / count) % 1;
          const angle = offset * Math.PI * 2;
          const p = getInfinityPoint(angle);

          const pSize = Math.max(1, size * 0.015) * (1 + Math.sin(t * 2 + i) * 0.3);
          const opacity = Math.sin(t * 1.5 + (i / count) * Math.PI * 2) * 0.3 + 0.6;

          ctx.fillStyle = `rgba(255, 255, 255, ${opacity})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, pSize, 0, Math.PI * 2);
          ctx.fill();
        }
      };

      drawGlow();
      drawInfinity();
      drawInnerLine();
      drawParticles();
      drawCore();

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

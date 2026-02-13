import { useEffect, useRef } from "react";

export function MiniLogo({ size = 32, ...rest }: { size?: number } & React.HTMLAttributes<HTMLCanvasElement>) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const frameRef = useRef(0);
  const timeRef = useRef(0);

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

    const render = () => {
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const centerX = w / 2;
      const centerY = h / 2;
      const scale = size / 64;
      timeRef.current += 0.016;
      const t = timeRef.current;

      ctx.clearRect(0, 0, w, h);

      const isSmall = size <= 32;
      const numParticles = isSmall ? 0 : Math.floor(8 * scale);
      const glowIntensity = isSmall ? 1.5 : 2.5;

      const cyan = { r: 56, g: 189, b: 248 };
      const teal = { r: 45, g: 212, b: 191 };
      const white = { r: 255, g: 255, b: 255 };

      const infinityPath = (phase: number): Array<{ x: number; y: number }> => {
        const points: Array<{ x: number; y: number }> = [];
        const segments = isSmall ? 100 : 150;
        const amplitude = 8 * scale;
        const frequency = 1;

        for (let i = 0; i <= segments; i++) {
          const u = (i / segments) * Math.PI * 2;
          const x = centerX + Math.cos(u) * amplitude;
          const y = centerY + Math.sin(u * 2) * amplitude * 0.5;
          points.push({ x, y });
        }
        return points;
      };

      const drawInfinity = () => {
        const points = infinityPath(t);

        for (let i = 0; i < points.length - 1; i++) {
          const p1 = points[i];
          const p2 = points[i + 1];

          const progress = i / (points.length - 1);
          const pulseIntensity = Math.sin(t * 2 + progress * Math.PI * 2) * 0.3 + 0.7;

          const gradient = ctx.createLinearGradient(p1.x, p1.y, p2.x, p2.y);
          gradient.addColorStop(0, `rgba(${cyan.r}, ${cyan.g}, ${cyan.b}, ${0.8 * pulseIntensity})`);
          gradient.addColorStop(0.5, `rgba(${teal.r}, ${teal.g}, ${teal.b}, ${0.9 * pulseIntensity})`);
          gradient.addColorStop(1, `rgba(${cyan.r}, ${cyan.g}, ${cyan.b}, ${0.8 * pulseIntensity})`);

          ctx.strokeStyle = gradient;
          ctx.lineWidth = 2 * scale;
          ctx.lineCap = "round";
          ctx.lineJoin = "round";
          ctx.beginPath();
          ctx.moveTo(p1.x, p1.y);
          ctx.lineTo(p2.x, p2.y);
          ctx.stroke();
        }
      };

      const drawGlow = () => {
        const points = infinityPath(t);
        const glowRadius = 6 * scale;
        const glowOpacity = Math.sin(t * 1.5) * 0.15 + 0.2;

        for (let i = 0; i < points.length; i += Math.max(1, Math.floor(5 * scale))) {
          const p = points[i];
          const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, glowRadius);
          glow.addColorStop(0, `rgba(${cyan.r}, ${cyan.g}, ${cyan.b}, ${glowOpacity * glowIntensity})`);
          glow.addColorStop(0.5, `rgba(${teal.r}, ${teal.g}, ${teal.b}, ${glowOpacity * 0.5 * glowIntensity})`);
          glow.addColorStop(1, `rgba(${cyan.r}, ${cyan.g}, ${cyan.b}, 0)`);

          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(p.x, p.y, glowRadius, 0, Math.PI * 2);
          ctx.fill();
        }
      };

      const drawCoreEnergy = () => {
        const coreX = centerX;
        const coreY = centerY;
        const corePulse = Math.sin(t * 3) * 0.5 + 0.5;
        const coreSize = 2 * scale + corePulse * 1.5 * scale;

        const coreGradient = ctx.createRadialGradient(
          coreX, coreY, 0,
          coreX, coreY, coreSize * 2
        );
        coreGradient.addColorStop(0, `rgba(${white.r}, ${white.g}, ${white.b}, ${0.8 * corePulse})`);
        coreGradient.addColorStop(0.3, `rgba(${cyan.r}, ${cyan.g}, ${cyan.b}, ${0.6 * corePulse})`);
        coreGradient.addColorStop(1, `rgba(${teal.r}, ${teal.g}, ${teal.b}, 0)`);

        ctx.fillStyle = coreGradient;
        ctx.beginPath();
        ctx.arc(coreX, coreY, coreSize * 2, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = `rgba(${white.r}, ${white.g}, ${white.b}, ${0.9 * corePulse})`;
        ctx.beginPath();
        ctx.arc(coreX, coreY, coreSize, 0, Math.PI * 2);
        ctx.fill();
      };

      const drawParticles = () => {
        if (isSmall) return;

        const points = infinityPath(t);
        const totalParticles = numParticles;

        for (let i = 0; i < totalParticles; i++) {
          const offset = (t * 0.3 + (i / totalParticles)) % 1;
          const pointIndex = Math.floor(offset * (points.length - 1));
          const p = points[Math.min(pointIndex, points.length - 1)];

          const particleSize = (1 + Math.sin(t * 2 + i) * 0.5) * 0.8 * scale;
          const particleOpacity = Math.sin(t * 1.5 + (i / totalParticles) * Math.PI * 2) * 0.3 + 0.6;

          const particleGradient = ctx.createRadialGradient(
            p.x, p.y, 0,
            p.x, p.y, particleSize
          );
          particleGradient.addColorStop(0, `rgba(${white.r}, ${white.g}, ${white.b}, ${particleOpacity})`);
          particleGradient.addColorStop(1, `rgba(${cyan.r}, ${cyan.g}, ${cyan.b}, 0)`);

          ctx.fillStyle = particleGradient;
          ctx.beginPath();
          ctx.arc(p.x, p.y, particleSize, 0, Math.PI * 2);
          ctx.fill();
        }
      };

      drawGlow();
      drawInfinity();
      drawParticles();
      drawCoreEnergy();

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

import { useEffect, useRef } from "react";

type AvatarState = "idle" | "thinking" | "processing" | "success" | "error" | "listening";

interface WidgetAvatarProps {
  state: AvatarState;
  size?: number;
  className?: string;
}

function getStateConfig(state: AvatarState) {
  switch (state) {
    case "idle": return { speed: 3, glow: 0.3 };
    case "thinking": return { speed: 1.5, glow: 0.5 };
    case "processing": return { speed: 0.6, glow: 0.7 };
    case "success": return { speed: 0.8, glow: 0.9 };
    case "error": return { speed: 0.4, glow: 0.6 };
    case "listening": return { speed: 1, glow: 0.6 };
  }
}

export function WidgetAvatar({ state, size = 48, className = "" }: WidgetAvatarProps) {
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

    const config = getStateConfig(state);
    let t = 0;

    const render = () => {
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.clearRect(0, 0, size, size);
      t += 0.016;

      const cx = size / 2;
      const cy = size / 2;
      const w = size * 0.34;
      const h = size * 0.2;

      const breathe = 1 + Math.sin(t * (2 * Math.PI / config.speed)) * 0.04;
      const rotation = state === "processing" ? t * 2 : 0;

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rotation);
      ctx.scale(breathe, breathe);

      const glowPulse = config.glow + Math.sin(t * 2) * 0.1;
      const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, size * 0.45);
      gradient.addColorStop(0, `rgba(100, 180, 210, ${glowPulse * 0.15})`);
      gradient.addColorStop(1, `rgba(100, 180, 210, 0)`);
      ctx.fillStyle = gradient;
      ctx.fillRect(-size / 2, -size / 2, size, size);

      const steps = 100;
      ctx.beginPath();
      for (let i = 0; i <= steps; i++) {
        const angle = (i / steps) * Math.PI * 2;
        const denom = 1 + Math.sin(angle) * Math.sin(angle);
        const x = w * Math.cos(angle) / denom;
        const y = h * Math.sin(angle) * Math.cos(angle) / denom;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.strokeStyle = `rgba(100, 180, 210, ${0.8 + Math.sin(t * 1.5) * 0.15})`;
      ctx.lineWidth = size * 0.035;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.stroke();

      ctx.beginPath();
      for (let i = 0; i <= steps; i++) {
        const angle = (i / steps) * Math.PI * 2;
        const denom = 1 + Math.sin(angle) * Math.sin(angle);
        const x = w * 0.85 * Math.cos(angle) / denom;
        const y = h * 0.85 * Math.sin(angle) * Math.cos(angle) / denom;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.strokeStyle = `rgba(100, 175, 200, ${0.25 + Math.sin(t * 1.2) * 0.1})`;
      ctx.lineWidth = size * 0.015;
      ctx.stroke();

      ctx.restore();

      if (state === "error") {
        const shake = Math.sin(t * 20) * 1.5 * Math.max(0, 1 - t * 0.3);
        ctx.translate(shake, 0);
      }

      frameRef.current = requestAnimationFrame(render);
    };

    frameRef.current = requestAnimationFrame(render);
    return () => cancelAnimationFrame(frameRef.current);
  }, [size, state]);

  return (
    <div
      className={`relative ${className}`}
      style={{ width: size, height: size }}
      data-testid="widget-avatar"
      data-state={state}
    >
      <canvas
        ref={canvasRef}
        className="block"
        style={{ width: size, height: size }}
      />
    </div>
  );
}

export function MiniAvatar({ state, size = 24 }: { state: AvatarState; size?: number }) {
  return (
    <div
      className="flex items-center justify-center shrink-0"
      style={{ width: size, height: size }}
      data-testid="widget-mini-avatar"
      data-state={state}
    >
      <span
        className="cyber-shimmer-text font-bold"
        style={{ fontSize: size * 0.65, lineHeight: 1 }}
      >
        &#8734;
      </span>
    </div>
  );
}

export type { AvatarState };

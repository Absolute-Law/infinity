import { useEffect, useState } from "react";

type AvatarState = "idle" | "thinking" | "processing" | "success" | "error" | "listening";

interface WidgetAvatarProps {
  state: AvatarState;
  size?: number;
  className?: string;
}

function getTimeOfDay(): "morning" | "afternoon" | "evening" | "night" {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 12) return "morning";
  if (hour >= 12 && hour < 17) return "afternoon";
  if (hour >= 17 && hour < 21) return "evening";
  return "night";
}

function getTimeColors(time: ReturnType<typeof getTimeOfDay>) {
  switch (time) {
    case "morning":
      return { core: "#34d399", ring: "#6ee7b7", particle: "#fbbf24", bg: "rgba(52,211,153,0.08)" };
    case "afternoon":
      return { core: "#2dd4bf", ring: "#5eead4", particle: "#38bdf8", bg: "rgba(45,212,191,0.08)" };
    case "evening":
      return { core: "#818cf8", ring: "#a5b4fc", particle: "#f472b6", bg: "rgba(129,140,248,0.08)" };
    case "night":
      return { core: "#6366f1", ring: "#818cf8", particle: "#c084fc", bg: "rgba(99,102,241,0.08)" };
  }
}

function getStateConfig(state: AvatarState) {
  switch (state) {
    case "idle":
      return { animation: "ice-breathe", speed: "3s", eyeState: "open", mouthState: "smile" };
    case "thinking":
      return { animation: "ice-think", speed: "1.5s", eyeState: "look-up", mouthState: "neutral" };
    case "processing":
      return { animation: "ice-process", speed: "0.8s", eyeState: "focused", mouthState: "working" };
    case "success":
      return { animation: "ice-celebrate", speed: "0.6s", eyeState: "happy", mouthState: "grin" };
    case "error":
      return { animation: "ice-shake", speed: "0.4s", eyeState: "worried", mouthState: "frown" };
    case "listening":
      return { animation: "ice-pulse-listen", speed: "1s", eyeState: "open", mouthState: "open" };
  }
}

export function WidgetAvatar({ state, size = 48, className = "" }: WidgetAvatarProps) {
  const [time, setTime] = useState(getTimeOfDay());
  const [particles, setParticles] = useState<number[]>([0, 1, 2, 3, 4]);

  useEffect(() => {
    const interval = setInterval(() => setTime(getTimeOfDay()), 60000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (state === "success") {
      setParticles([0, 1, 2, 3, 4, 5, 6, 7]);
      const t = setTimeout(() => setParticles([0, 1, 2, 3, 4]), 2000);
      return () => clearTimeout(t);
    }
  }, [state]);

  const colors = getTimeColors(time);
  const config = getStateConfig(state);
  const s = size;
  const cx = s / 2;
  const cy = s / 2;
  const coreR = s * 0.22;
  const ringR = s * 0.35;

  return (
    <div
      className={`relative ${className}`}
      style={{ width: s, height: s }}
      data-testid="widget-avatar"
      data-state={state}
      data-time={time}
    >
      <svg
        width={s}
        height={s}
        viewBox={`0 0 ${s} ${s}`}
        className={`ice-avatar-svg ${config.animation}`}
        style={{ animationDuration: config.speed }}
      >
        <defs>
          <radialGradient id={`avatar-glow-${state}`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={colors.core} stopOpacity="0.3" />
            <stop offset="100%" stopColor={colors.core} stopOpacity="0" />
          </radialGradient>
          <filter id="avatar-blur">
            <feGaussianBlur in="SourceGraphic" stdDeviation="1.5" />
          </filter>
        </defs>

        <circle cx={cx} cy={cy} r={ringR + 4} fill={`url(#avatar-glow-${state})`} className="ice-glow-circle" />

        <circle
          cx={cx} cy={cy} r={ringR}
          fill="none"
          stroke={colors.ring}
          strokeWidth="1.5"
          strokeDasharray={state === "processing" ? "8 4" : state === "thinking" ? "3 6" : "none"}
          opacity="0.5"
          className={state === "processing" ? "ice-ring-spin" : state === "thinking" ? "ice-ring-pulse" : ""}
        />

        <circle
          cx={cx} cy={cy} r={coreR}
          fill={colors.core}
          opacity="0.9"
          className="ice-core"
        />
        <circle
          cx={cx} cy={cy} r={coreR * 0.6}
          fill="white"
          opacity="0.15"
          className="ice-inner-light"
        />

        {renderEyes(cx, cy, coreR, config.eyeState)}
        {renderMouth(cx, cy, coreR, config.mouthState)}

        {particles.map((i) => {
          const angle = (i / particles.length) * Math.PI * 2;
          const dist = ringR + 2;
          const px = cx + Math.cos(angle) * dist;
          const py = cy + Math.sin(angle) * dist;
          return (
            <circle
              key={i}
              cx={px}
              cy={py}
              r={state === "success" ? 2.5 : 1.5}
              fill={i % 2 === 0 ? colors.particle : colors.ring}
              opacity="0.7"
              className={`ice-particle ice-particle-${i}`}
              style={{ animationDelay: `${i * 0.15}s` }}
            />
          );
        })}
      </svg>
    </div>
  );
}

function renderEyes(cx: number, cy: number, r: number, eyeState: string) {
  const eyeSpacing = r * 0.4;
  const eyeY = cy - r * 0.15;
  const eyeR = r * 0.12;

  switch (eyeState) {
    case "happy":
      return (
        <>
          <path d={`M ${cx - eyeSpacing - eyeR} ${eyeY} Q ${cx - eyeSpacing} ${eyeY - eyeR * 2} ${cx - eyeSpacing + eyeR} ${eyeY}`} fill="none" stroke="white" strokeWidth="1.5" strokeLinecap="round" />
          <path d={`M ${cx + eyeSpacing - eyeR} ${eyeY} Q ${cx + eyeSpacing} ${eyeY - eyeR * 2} ${cx + eyeSpacing + eyeR} ${eyeY}`} fill="none" stroke="white" strokeWidth="1.5" strokeLinecap="round" />
        </>
      );
    case "worried":
      return (
        <>
          <circle cx={cx - eyeSpacing} cy={eyeY + 1} r={eyeR * 1.1} fill="white" opacity="0.9" />
          <circle cx={cx + eyeSpacing} cy={eyeY + 1} r={eyeR * 1.1} fill="white" opacity="0.9" />
        </>
      );
    case "look-up":
      return (
        <>
          <circle cx={cx - eyeSpacing} cy={eyeY - 1.5} r={eyeR} fill="white" opacity="0.9" className="ice-eye-think" />
          <circle cx={cx + eyeSpacing} cy={eyeY - 1.5} r={eyeR} fill="white" opacity="0.9" className="ice-eye-think" />
        </>
      );
    case "focused":
      return (
        <>
          <rect x={cx - eyeSpacing - eyeR} y={eyeY - eyeR * 0.4} width={eyeR * 2} height={eyeR * 0.8} rx={eyeR * 0.3} fill="white" opacity="0.9" />
          <rect x={cx + eyeSpacing - eyeR} y={eyeY - eyeR * 0.4} width={eyeR * 2} height={eyeR * 0.8} rx={eyeR * 0.3} fill="white" opacity="0.9" />
        </>
      );
    default:
      return (
        <>
          <circle cx={cx - eyeSpacing} cy={eyeY} r={eyeR} fill="white" opacity="0.9" />
          <circle cx={cx + eyeSpacing} cy={eyeY} r={eyeR} fill="white" opacity="0.9" />
        </>
      );
  }
}

function renderMouth(cx: number, cy: number, r: number, mouthState: string) {
  const mouthY = cy + r * 0.3;
  const mouthW = r * 0.35;

  switch (mouthState) {
    case "grin":
      return (
        <path d={`M ${cx - mouthW} ${mouthY} Q ${cx} ${mouthY + mouthW * 1.5} ${cx + mouthW} ${mouthY}`} fill="none" stroke="white" strokeWidth="1.2" strokeLinecap="round" />
      );
    case "frown":
      return (
        <path d={`M ${cx - mouthW * 0.6} ${mouthY + 2} Q ${cx} ${mouthY - 1} ${cx + mouthW * 0.6} ${mouthY + 2}`} fill="none" stroke="white" strokeWidth="1" strokeLinecap="round" />
      );
    case "working":
      return (
        <circle cx={cx} cy={mouthY + 1} r={mouthW * 0.3} fill="white" opacity="0.7" className="ice-mouth-work" />
      );
    case "open":
      return (
        <ellipse cx={cx} cy={mouthY + 1} rx={mouthW * 0.35} ry={mouthW * 0.45} fill="white" opacity="0.6" />
      );
    case "neutral":
      return (
        <line x1={cx - mouthW * 0.4} y1={mouthY + 1} x2={cx + mouthW * 0.4} y2={mouthY + 1} stroke="white" strokeWidth="1" strokeLinecap="round" opacity="0.7" />
      );
    default:
      return (
        <path d={`M ${cx - mouthW * 0.5} ${mouthY} Q ${cx} ${mouthY + mouthW * 0.8} ${cx + mouthW * 0.5} ${mouthY}`} fill="none" stroke="white" strokeWidth="1" strokeLinecap="round" />
      );
  }
}

export function MiniAvatar({ state, size = 24 }: { state: AvatarState; size?: number }) {
  const time = getTimeOfDay();
  const colors = getTimeColors(time);
  const config = getStateConfig(state);

  return (
    <div
      className={`ice-avatar-svg ${config.animation} rounded-full flex items-center justify-center shrink-0`}
      style={{
        width: size,
        height: size,
        background: `linear-gradient(135deg, ${colors.core}, ${colors.ring})`,
        animationDuration: config.speed,
      }}
      data-testid="widget-mini-avatar"
      data-state={state}
    >
      <svg width={size * 0.6} height={size * 0.6} viewBox="0 0 16 16">
        {renderEyes(8, 7, 6, config.eyeState)}
        {renderMouth(8, 7, 6, config.mouthState)}
      </svg>
    </div>
  );
}

export type { AvatarState };

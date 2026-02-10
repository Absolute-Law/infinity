import { useState, useRef, useCallback, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Video,
  VideoOff,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  GripHorizontal,
  Minimize2,
  Maximize2,
  X,
  Eye,
  Ear,
  MessageSquare,
  Send,
  AudioLines,
  Check,
  ChevronUp,
  ChevronDown,
} from "lucide-react";
import { ScrollArea } from "@/components/ui/scroll-area";

interface Pt { x: number; y: number; }
interface Curve { s: Pt; c1: Pt; c2: Pt; e: Pt; }

function mp(x: number, y: number): Pt { return { x, y }; }

function getMiniLogo(cx: number, cy: number, sc: number): Curve[] {
  const r1 = sc * 0.95;
  const r2 = r1 * 0.5;
  const hexPt = (r: number, i: number, n: number, offset = 0): Pt => {
    const a = (Math.PI * 2 * i) / n - Math.PI / 2 + offset;
    return mp(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
  };
  const c = mp(cx, cy);
  const outer: Pt[] = [];
  for (let i = 0; i < 6; i++) outer.push(hexPt(r1, i, 6));
  const mid: Pt[] = [];
  for (let i = 0; i < 6; i++) mid.push(hexPt(r2, i, 6, Math.PI / 6));
  const st = (a: Pt, b: Pt): Curve => ({
    s: a, e: b,
    c1: mp(a.x + (b.x - a.x) * 0.333, a.y + (b.y - a.y) * 0.333),
    c2: mp(a.x + (b.x - a.x) * 0.667, a.y + (b.y - a.y) * 0.667),
  });
  const curves: Curve[] = [];
  for (let i = 0; i < 6; i++) curves.push(st(outer[i], outer[(i + 1) % 6]));
  for (let i = 0; i < 6; i++) curves.push(st(c, mid[i]));
  for (let i = 0; i < 6; i++) curves.push(st(mid[i], outer[(i + 1) % 6]));
  while (curves.length > 18) curves.pop();
  return curves;
}

function getMiniICE(cx: number, cy: number, sc: number): Curve[] {
  const u = sc * 0.32, H = sc * 0.55, y = cy;
  const st = (a: Pt, b: Pt): Curve => ({
    s: a, e: b,
    c1: mp(a.x + (b.x - a.x) * 0.333, a.y + (b.y - a.y) * 0.333),
    c2: mp(a.x + (b.x - a.x) * 0.667, a.y + (b.y - a.y) * 0.667),
  });
  const iX = cx - u * 2.5;
  const cX = cx;
  const eX = cx + u * 2.5;
  return [
    st(mp(iX, y - H), mp(iX, y + H)),
    st(mp(iX - u * 0.4, y - H), mp(iX + u * 0.4, y - H)),
    st(mp(iX - u * 0.4, y + H), mp(iX + u * 0.4, y + H)),
    { s: mp(cX + u * 0.7, y - H), c1: mp(cX - u * 0.2, y - H * 1.1), c2: mp(cX - u * 0.7, y - H * 0.4), e: mp(cX - u * 0.7, y) },
    { s: mp(cX - u * 0.7, y), c1: mp(cX - u * 0.7, y + H * 0.4), c2: mp(cX - u * 0.2, y + H * 1.1), e: mp(cX + u * 0.7, y + H) },
    st(mp(eX - u * 0.5, y - H), mp(eX - u * 0.5, y + H)),
    st(mp(eX - u * 0.5, y - H), mp(eX + u * 0.5, y - H)),
    st(mp(eX - u * 0.5, y), mp(eX + u * 0.35, y)),
    st(mp(eX - u * 0.5, y + H), mp(eX + u * 0.5, y + H)),
    { s: mp(cx - u * 3.5, y - H * 1.15), c1: mp(cx - u * 1.5, y - H * 1.3), c2: mp(cx + u * 1.5, y - H * 1.3), e: mp(cx + u * 3.5, y - H * 1.15) },
    { s: mp(cx - u * 3.5, y + H * 1.15), c1: mp(cx - u * 1.5, y + H * 1.3), c2: mp(cx + u * 1.5, y + H * 1.3), e: mp(cx + u * 3.5, y + H * 1.15) },
    st(mp(cx - u * 3.7, y - H * 0.6), mp(cx - u * 3.7, y + H * 0.6)),
    st(mp(cx + u * 3.7, y - H * 0.6), mp(cx + u * 3.7, y + H * 0.6)),
    st(mp(iX - u * 0.3, y - H * 0.3), mp(iX + u * 0.3, y - H * 0.3)),
    st(mp(cX - u * 0.3, y - H * 0.6), mp(cX + u * 0.3, y + H * 0.6)),
    st(mp(eX - u * 0.2, y - H * 0.3), mp(eX + u * 0.2, y - H * 0.3)),
    st(mp(cx - u * 3.2, y - H * 0.9), mp(cx - u * 3.2, y + H * 0.9)),
    st(mp(cx + u * 3.2, y - H * 0.9), mp(cx + u * 3.2, y + H * 0.9)),
  ];
}

function mLerp(a: number, b: number, t: number) { return a + (b - a) * t; }
function mLPt(a: Pt, b: Pt, t: number): Pt { return { x: mLerp(a.x, b.x, t), y: mLerp(a.y, b.y, t) }; }
function mLCv(a: Curve, b: Curve, t: number): Curve {
  return { s: mLPt(a.s, b.s, t), c1: mLPt(a.c1, b.c1, t), c2: mLPt(a.c2, b.c2, t), e: mLPt(a.e, b.e, t) };
}
function mEase(t: number) {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export function MiniAnimatedLogo({ size = 64, className = "" }: { size?: number; className?: string }) {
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
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.scale(dpr, dpr);

    const cx = size / 2, cy = size / 2;
    const sc = size * 0.35;
    const logo = getMiniLogo(cx, cy, sc);
    const ice = getMiniICE(cx, cy, sc);
    let t = 0;
    const PHASE = 16;

    const render = () => {
      ctx.clearRect(0, 0, size, size);
      t += 0.005;
      const pos = (t % PHASE) / PHASE;
      let morphT: number;
      if (pos < 0.20) morphT = 0;
      else if (pos < 0.38) morphT = mEase((pos - 0.20) / 0.18);
      else if (pos < 0.62) morphT = 1;
      else if (pos < 0.80) morphT = 1 - mEase((pos - 0.62) / 0.18);
      else morphT = 0;

      const breath = Math.sin(t * 0.6) * 0.012 * (1 - morphT);
      const rot = Math.sin(t * 0.15) * 0.04 * (1 - morphT);
      const cosR = Math.cos(rot), sinR = Math.sin(rot);

      function rPt(pt: Pt): Pt {
        const dx = pt.x - cx, dy = pt.y - cy;
        return { x: cx + dx * cosR - dy * sinR + dx * breath, y: cy + dx * sinR + dy * cosR + dy * breath };
      }

      const drifts: { dx: number; dy: number }[] = [];
      const dAmt = 1 - morphT * 0.95;
      for (let pi = 0; pi < 13; pi++) {
        drifts.push({ dx: Math.sin(t * 0.35 + pi * 1.7) * 0.8 * dAmt, dy: Math.cos(t * 0.28 + pi * 1.3) * 0.6 * dAmt });
      }

      function pIdx(ci: number, isEnd: boolean): number {
        if (ci < 6) return isEnd ? (ci + 1) % 6 : ci;
        else if (ci < 12) return isEnd ? 7 + (ci - 6) : 12;
        else return isEnd ? ((ci - 12) + 1) % 6 : 7 + (ci - 12);
      }

      for (let i = 0; i < 18; i++) {
        const base = mLCv(logo[i], ice[i], morphT);
        const sD = drifts[pIdx(i, false)], eD = drifts[pIdx(i, true)];
        const c1D = { dx: mLerp(sD.dx, eD.dx, 0.333), dy: mLerp(sD.dy, eD.dy, 0.333) };
        const c2D = { dx: mLerp(sD.dx, eD.dx, 0.667), dy: mLerp(sD.dy, eD.dy, 0.667) };
        const cur: Curve = {
          s: rPt({ x: base.s.x + sD.dx, y: base.s.y + sD.dy }),
          c1: rPt({ x: base.c1.x + c1D.dx, y: base.c1.y + c1D.dy }),
          c2: rPt({ x: base.c2.x + c2D.dx, y: base.c2.y + c2D.dy }),
          e: rPt({ x: base.e.x + eD.dx, y: base.e.y + eD.dy }),
        };

        const isLetter = i >= 2 && i < 10;
        const isBracket = i < 2 || i === 10 || (i >= 11 && i < 13);
        let alpha: number, lw: number;
        if (isLetter) { alpha = mLerp(0.6, 1.0, morphT) + 0.03 * Math.sin(t * 0.3 + i); lw = mLerp(1.2, 2.0, morphT); }
        else if (isBracket) { alpha = mLerp(0.35, 0.6, morphT) + 0.03 * Math.sin(t * 0.3 + i); lw = mLerp(1.0, 1.5, morphT); }
        else { alpha = mLerp(0.2, 0.4, morphT) + 0.03 * Math.sin(t * 0.3 + i); lw = mLerp(0.8, 1.0, morphT); }
        const shimmer = 0.15 * Math.sin(t * 2 + i * 0.8) * morphT;

        ctx.beginPath();
        ctx.moveTo(cur.s.x, cur.s.y);
        ctx.bezierCurveTo(cur.c1.x, cur.c1.y, cur.c2.x, cur.c2.y, cur.e.x, cur.e.y);
        if (isLetter) {
          const grad = ctx.createLinearGradient(cur.s.x, cur.s.y, cur.e.x, cur.e.y);
          grad.addColorStop(0, `rgba(120, 200, 255, ${alpha + shimmer})`);
          grad.addColorStop(0.5, `rgba(200, 230, 255, ${Math.min(1, alpha + shimmer + 0.2)})`);
          grad.addColorStop(1, `rgba(100, 180, 255, ${alpha + shimmer})`);
          ctx.strokeStyle = grad;
        } else if (isBracket) {
          ctx.strokeStyle = `rgba(140, 180, 220, ${alpha + shimmer * 0.5})`;
        } else {
          ctx.strokeStyle = `rgba(80, 130, 180, ${alpha})`;
        }
        ctx.lineWidth = lw;
        ctx.lineCap = "round";
        ctx.stroke();

        if (isLetter && morphT > 0.3) {
          ctx.beginPath();
          ctx.moveTo(cur.s.x, cur.s.y);
          ctx.bezierCurveTo(cur.c1.x, cur.c1.y, cur.c2.x, cur.c2.y, cur.e.x, cur.e.y);
          ctx.strokeStyle = `rgba(255, 255, 255, ${(alpha * 0.3 + shimmer * 0.5) * morphT})`;
          ctx.lineWidth = lw * 0.3;
          ctx.stroke();
        }

        const r1d = isLetter ? 2.5 : isBracket ? 2 : 1.5;
        const dotAlpha = isLetter ? mLerp(0.7, 1, morphT) : isBracket ? mLerp(0.4, 0.6, morphT) : mLerp(0.3, 0.45, morphT);
        const dotCol = isLetter ? `rgba(180, 220, 255, ${dotAlpha})` : isBracket ? `rgba(140, 180, 220, ${dotAlpha})` : `rgba(80, 130, 180, ${dotAlpha})`;

        if (isLetter) {
          const glowR = r1d * 2.5;
          const glow = ctx.createRadialGradient(cur.s.x, cur.s.y, 0, cur.s.x, cur.s.y, glowR);
          glow.addColorStop(0, `rgba(120, 200, 255, ${dotAlpha * 0.4})`);
          glow.addColorStop(1, `rgba(120, 200, 255, 0)`);
          ctx.beginPath(); ctx.arc(cur.s.x, cur.s.y, glowR, 0, Math.PI * 2); ctx.fillStyle = glow; ctx.fill();
        }

        ctx.beginPath(); ctx.arc(cur.s.x, cur.s.y, r1d, 0, Math.PI * 2); ctx.fillStyle = dotCol; ctx.fill();
        ctx.beginPath(); ctx.arc(cur.e.x, cur.e.y, r1d * 0.9, 0, Math.PI * 2); ctx.fillStyle = dotCol; ctx.fill();
      }
      frameRef.current = requestAnimationFrame(render);
    };
    render();
    return () => cancelAnimationFrame(frameRef.current);
  }, [size]);

  return <canvas ref={canvasRef} className={className} style={{ width: size, height: size }} />;
}

function EntityTextInput({ onSend, isProcessing }: { onSend?: (text: string) => void; isProcessing?: boolean }) {
  const { t } = useTranslation();
  const [text, setText] = useState("");

  const handleSend = () => {
    if (!text.trim() || !onSend) return;
    onSend(text.trim());
    setText("");
  };

  return (
    <div className="flex items-center gap-1 px-2 py-2 border-t border-border">
      <Input
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            handleSend();
          }
        }}
        placeholder={t("entity.typeMessage", "Type a message...")}
        className="h-8 text-xs"
        disabled={isProcessing}
        data-testid="input-entity-text"
      />
      <Button
        size="icon"
        onClick={handleSend}
        disabled={isProcessing || !text.trim()}
        data-testid="button-entity-send"
      >
        <Send className="w-3.5 h-3.5" />
      </Button>
    </div>
  );
}

interface IceEntityOverlayProps {
  isCameraOn: boolean;
  isMicOn: boolean;
  isSpeaking: boolean;
  isListening: boolean;
  isTtsEnabled: boolean;
  currentTranscript: string;
  onToggleCamera: () => void;
  onToggleMic: () => void;
  onStopSpeaking: () => void;
  onToggleTts: () => void;
  videoRef: React.RefObject<HTMLVideoElement>;
  onSendVoice?: (text: string) => void;
  isProcessing?: boolean;
  agentStatus?: string;
  currentRound?: number;
  maxRounds?: number;
  completedSteps?: number;
  availableVoices?: { name: string; lang: string; id: string }[];
  selectedVoiceId?: string;
  onSelectVoice?: (id: string) => void;
}

export function IceEntityOverlay({
  isCameraOn,
  isMicOn,
  isTtsEnabled,
  isSpeaking,
  isListening,
  currentTranscript,
  onToggleCamera,
  onToggleMic,
  onStopSpeaking,
  onToggleTts,
  videoRef,
  onSendVoice,
  isProcessing,
  agentStatus,
  currentRound = 0,
  maxRounds = 15,
  completedSteps = 0,
  availableVoices = [],
  selectedVoiceId = "",
  onSelectVoice,
}: IceEntityOverlayProps) {
  const { t } = useTranslation();
  const [isMinimized, setIsMinimized] = useState(false);
  const [showVoiceSelector, setShowVoiceSelector] = useState(false);
  const [isHidden, setIsHidden] = useState(false);
  const [position, setPosition] = useState({ x: -1, y: -1 });
  const dragRef = useRef<HTMLDivElement>(null);
  const isDragging = useRef(false);
  const dragOffset = useRef({ x: 0, y: 0 });

  useEffect(() => {
    if (position.x === -1) {
      setPosition({ x: window.innerWidth - 280, y: 80 });
    }
  }, [position.x]);

  const handleDragStart = useCallback((clientX: number, clientY: number) => {
    isDragging.current = true;
    const rect = dragRef.current?.getBoundingClientRect();
    if (rect) {
      dragOffset.current = { x: clientX - rect.left, y: clientY - rect.top };
    }
  }, []);

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    handleDragStart(e.clientX, e.clientY);
    e.preventDefault();
  }, [handleDragStart]);

  const handleTouchStart = useCallback((e: React.TouchEvent) => {
    const touch = e.touches[0];
    if (touch) handleDragStart(touch.clientX, touch.clientY);
  }, [handleDragStart]);

  useEffect(() => {
    const handleMove = (clientX: number, clientY: number) => {
      if (!isDragging.current) return;
      const newX = Math.max(0, Math.min(window.innerWidth - 100, clientX - dragOffset.current.x));
      const newY = Math.max(0, Math.min(window.innerHeight - 100, clientY - dragOffset.current.y));
      setPosition({ x: newX, y: newY });
    };
    const handleMouseMove = (e: MouseEvent) => handleMove(e.clientX, e.clientY);
    const handleTouchMove = (e: TouchEvent) => { if (e.touches[0]) handleMove(e.touches[0].clientX, e.touches[0].clientY); };
    const handleEnd = () => { isDragging.current = false; };

    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleEnd);
    window.addEventListener("touchmove", handleTouchMove, { passive: true });
    window.addEventListener("touchend", handleEnd);
    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleEnd);
      window.removeEventListener("touchmove", handleTouchMove);
      window.removeEventListener("touchend", handleEnd);
    };
  }, []);

  if (isHidden) {
    return (
      <button
        className="fixed z-[9999] bottom-6 right-6 w-14 h-14 rounded-full flex items-center justify-center shadow-lg shadow-primary/30 hover-elevate active-elevate-2"
        onClick={() => setIsHidden(false)}
        data-testid="button-entity-show"
        style={{ zIndex: 9999, background: "radial-gradient(circle, #0d1f3c 0%, #060e1e 100%)" }}
      >
        <div className="relative">
          <MiniAnimatedLogo size={40} />
          {(isMicOn || isCameraOn) && (
            <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
          )}
        </div>
      </button>
    );
  }

  if (isMinimized) {
    return (
      <div
        ref={dragRef}
        className="fixed z-[9999] flex items-center gap-2 rounded-full bg-card/95 backdrop-blur-md border border-border shadow-xl px-3 py-2 select-none"
        style={{ left: position.x, top: position.y, zIndex: 9999 }}
        data-testid="entity-overlay-minimized"
      >
        <div
          className="cursor-grab active:cursor-grabbing"
          onMouseDown={handleMouseDown}
          onTouchStart={handleTouchStart}
        >
          <GripHorizontal className="w-3.5 h-3.5 text-muted-foreground" />
        </div>

        <div className="relative w-8 h-8 rounded-full overflow-hidden shrink-0" style={{ background: "radial-gradient(circle, #0d1f3c 0%, #060e1e 100%)" }}>
          {isCameraOn ? (
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center">
              <MiniAnimatedLogo size={28} />
            </div>
          )}
          {isSpeaking && (
            <div className="absolute inset-0 border-2 border-primary rounded-full animate-pulse" />
          )}
        </div>

        <div className="flex items-center gap-1">
          {isMicOn && isListening && (
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          )}
          {isSpeaking && (
            <span className="w-2 h-2 rounded-full bg-blue-400 animate-pulse" />
          )}
        </div>

        <Button size="icon" variant="ghost" onClick={() => setIsMinimized(false)} className="h-6 w-6" data-testid="button-entity-expand">
          <Maximize2 className="w-3 h-3" />
        </Button>
      </div>
    );
  }

  return (
    <div
      ref={dragRef}
      className="fixed z-[9999] w-64 rounded-xl bg-card/95 backdrop-blur-md border border-border shadow-2xl select-none overflow-visible"
      style={{ left: position.x, top: position.y, zIndex: 9999 }}
      data-testid="entity-overlay"
    >
      <div
        className="flex items-center justify-between gap-1 px-3 py-2 border-b border-border cursor-grab active:cursor-grabbing"
        onMouseDown={handleMouseDown}
        onTouchStart={handleTouchStart}
      >
        <div className="flex items-center gap-2">
          <GripHorizontal className="w-3.5 h-3.5 text-muted-foreground" />
          <span className="text-xs font-semibold tracking-wide" data-testid="text-entity-title">ICE</span>
          <Badge variant="outline" className="text-[9px] px-1.5 py-0">{t("entity.active", "ACTIVE")}</Badge>
        </div>
        <div className="flex items-center gap-0.5">
          <Button size="icon" variant="ghost" onClick={() => setIsMinimized(true)} className="h-6 w-6" data-testid="button-entity-minimize">
            <Minimize2 className="w-3 h-3" />
          </Button>
          <Button size="icon" variant="ghost" onClick={() => setIsHidden(true)} className="h-6 w-6" data-testid="button-entity-hide">
            <X className="w-3 h-3" />
          </Button>
        </div>
      </div>

      <div className="relative w-full aspect-video overflow-hidden" style={{ background: "radial-gradient(ellipse at 50% 40%, #0d1f3c 0%, #060e1e 60%, #030812 100%)" }}>
        {isCameraOn ? (
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className="w-full h-full object-cover scale-x-[-1]"
          />
        ) : (
          <div className={`w-full h-full flex flex-col items-center justify-center gap-1 ${isSpeaking ? "animate-pulse" : ""}`}>
            <MiniAnimatedLogo size={80} />
          </div>
        )}

        {isSpeaking && (
          <div className="absolute inset-0 border-2 border-primary/60 rounded-none animate-pulse pointer-events-none" />
        )}

        <div className="absolute top-2 left-2 flex items-center gap-1">
          {isCameraOn && (
            <Badge variant="secondary" className="text-[9px] px-1.5 py-0 gap-1 bg-black/60 text-white border-0">
              <Eye className="w-2.5 h-2.5" />
              {t("entity.seeing", "Seeing")}
            </Badge>
          )}
        </div>

        <div className="absolute top-2 right-2 flex items-center gap-1">
          {isListening && isMicOn && (
            <Badge variant="secondary" className="text-[9px] px-1.5 py-0 gap-1 bg-black/60 text-white border-0">
              <Ear className="w-2.5 h-2.5" />
              {t("entity.hearing", "Hearing")}
            </Badge>
          )}
          {isSpeaking && (
            <Badge variant="secondary" className="text-[9px] px-1.5 py-0 gap-1 bg-black/60 text-white border-0">
              <Volume2 className="w-2.5 h-2.5" />
              {t("entity.speaking", "Speaking")}
            </Badge>
          )}
        </div>

        {isSpeaking && (
          <div className="absolute bottom-2 left-2 right-2 flex justify-center gap-1">
            {[...Array(5)].map((_, i) => (
              <div
                key={i}
                className="w-1 bg-primary rounded-full"
                style={{
                  height: `${8 + Math.random() * 16}px`,
                  animation: `ice-voice-bar 0.5s ease-in-out ${i * 0.1}s infinite alternate`,
                }}
              />
            ))}
          </div>
        )}
      </div>

      {currentTranscript && (
        <div className="px-3 py-2 border-t border-border bg-muted/30">
          <div className="flex items-center gap-1.5 mb-1">
            <Mic className="w-3 h-3 text-emerald-400" />
            <span className="text-[10px] text-muted-foreground uppercase tracking-wider font-semibold">
              {t("entity.transcript", "Listening")}
            </span>
          </div>
          <p className="text-xs text-foreground/80 line-clamp-2" data-testid="text-entity-transcript">
            {currentTranscript}
          </p>
        </div>
      )}

      {agentStatus && (
        <div className="px-3 py-1.5 border-t border-border bg-primary/5">
          <div className="flex items-center gap-1.5">
            <MessageSquare className="w-3 h-3 text-primary animate-pulse" />
            <span className="text-[10px] text-primary truncate" data-testid="text-entity-status">
              {agentStatus}
            </span>
          </div>
        </div>
      )}

      {isProcessing && (
        <div className="px-3 py-2 border-t border-border" data-testid="entity-progress-bar">
          <div className="flex items-center justify-between gap-2 mb-1">
            <span className="text-[9px] font-semibold text-muted-foreground uppercase tracking-wider">
              {t("agent.progress", "Progress")}
            </span>
            <span className="text-[9px] text-muted-foreground">
              {currentRound > 0
                ? `${currentRound}/${maxRounds} · ${maxRounds - currentRound} ${t("agent.stepsRemaining", "remaining")}`
                : t("agent.analyzing", "Analyzing...")}
              {completedSteps > 0 && ` · ${completedSteps} ${t("agent.stepsCompleted", "done")}`}
            </span>
          </div>
          <div className="h-1 bg-muted rounded-full overflow-hidden">
            <div
              className="h-full bg-primary rounded-full transition-all duration-500 ease-out"
              style={{ width: currentRound > 0 ? `${Math.min(100, (currentRound / Math.max(1, maxRounds)) * 100)}%` : "5%" }}
            />
          </div>
        </div>
      )}

      {showVoiceSelector && availableVoices.length > 0 && (
        <div className="border-t border-border">
          <div className="flex items-center justify-between px-3 py-1.5 bg-muted/30">
            <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
              {t("entity.voiceModels", "Voice Models")} ({availableVoices.length})
            </span>
            <Button size="icon" variant="ghost" onClick={() => setShowVoiceSelector(false)} data-testid="button-close-voices">
              <ChevronDown className="w-3.5 h-3.5" />
            </Button>
          </div>
          <ScrollArea className="max-h-40">
            <div className="px-2 py-1 space-y-0.5">
              <button
                className={`w-full flex items-center gap-2 px-2 py-1.5 rounded text-[11px] text-start hover-elevate ${!selectedVoiceId ? "bg-primary/10 text-primary" : ""}`}
                onClick={() => onSelectVoice?.("")}
                data-testid="voice-option-auto"
              >
                {!selectedVoiceId && <Check className="w-3 h-3 text-primary shrink-0" />}
                {selectedVoiceId && <div className="w-3 h-3 shrink-0" />}
                <div className="flex-1 min-w-0">
                  <span className="font-medium">{t("entity.autoVoice", "Auto Select")}</span>
                </div>
              </button>
              {availableVoices.map((voice) => {
                const isSelected = selectedVoiceId === voice.id;
                const isArabic = voice.lang.startsWith("ar");
                const isSaudi = voice.lang.toLowerCase() === "ar-sa";
                return (
                  <button
                    key={voice.id}
                    className={`w-full flex items-center gap-2 px-2 py-1.5 rounded text-[11px] text-start hover-elevate ${isSelected ? "bg-primary/10 text-primary" : ""}`}
                    onClick={() => onSelectVoice?.(voice.id)}
                    data-testid={`voice-option-${voice.name.replace(/\s+/g, "-").toLowerCase()}`}
                  >
                    {isSelected && <Check className="w-3 h-3 text-primary shrink-0" />}
                    {!isSelected && <div className="w-3 h-3 shrink-0" />}
                    <div className="flex-1 min-w-0 truncate">
                      <span className="font-medium">{voice.name.replace(/Microsoft |Google |Apple /g, "")}</span>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {isSaudi && <Badge variant="default" className="text-[8px] px-1 py-0">SA</Badge>}
                      {isArabic && !isSaudi && <Badge variant="outline" className="text-[8px] px-1 py-0">AR</Badge>}
                      {!isArabic && <Badge variant="outline" className="text-[8px] px-1 py-0">EN</Badge>}
                    </div>
                  </button>
                );
              })}
            </div>
          </ScrollArea>
        </div>
      )}

      <div className="flex items-center justify-center gap-1 px-3 py-2 border-t border-border">
        <Button
          size="icon"
          variant={isCameraOn ? "default" : "ghost"}
          onClick={onToggleCamera}
          data-testid="button-entity-camera"
        >
          {isCameraOn ? <Video className="w-4 h-4" /> : <VideoOff className="w-4 h-4" />}
        </Button>
        <Button
          size="icon"
          variant={isMicOn ? "default" : "ghost"}
          onClick={onToggleMic}
          data-testid="button-entity-mic"
        >
          {isMicOn ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
        </Button>
        <Button
          size="icon"
          variant={isTtsEnabled ? "default" : "ghost"}
          onClick={() => { if (isSpeaking) onStopSpeaking(); onToggleTts(); }}
          data-testid="button-entity-speaker"
        >
          {isTtsEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
        </Button>
        <Button
          size="icon"
          variant={showVoiceSelector ? "default" : "ghost"}
          onClick={() => setShowVoiceSelector(!showVoiceSelector)}
          data-testid="button-entity-voice-selector"
        >
          <AudioLines className="w-4 h-4" />
        </Button>
      </div>

      <EntityTextInput onSend={onSendVoice} isProcessing={isProcessing} />
    </div>
  );
}

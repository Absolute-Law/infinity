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
  Zap,
  Eye,
  Ear,
  MessageSquare,
  Send,
} from "lucide-react";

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
  currentTranscript: string;
  onToggleCamera: () => void;
  onToggleMic: () => void;
  onStopSpeaking: () => void;
  videoRef: React.RefObject<HTMLVideoElement>;
  onSendVoice?: (text: string) => void;
  isProcessing?: boolean;
  agentStatus?: string;
  currentRound?: number;
  maxRounds?: number;
  completedSteps?: number;
}

export function IceEntityOverlay({
  isCameraOn,
  isMicOn,
  isSpeaking,
  isListening,
  currentTranscript,
  onToggleCamera,
  onToggleMic,
  onStopSpeaking,
  videoRef,
  onSendVoice,
  isProcessing,
  agentStatus,
  currentRound = 0,
  maxRounds = 15,
  completedSteps = 0,
}: IceEntityOverlayProps) {
  const { t } = useTranslation();
  const [isMinimized, setIsMinimized] = useState(false);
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
        className="fixed z-[9999] bottom-6 right-6 w-14 h-14 rounded-full bg-primary flex items-center justify-center shadow-lg shadow-primary/30 hover-elevate active-elevate-2"
        onClick={() => setIsHidden(false)}
        data-testid="button-entity-show"
        style={{ zIndex: 9999 }}
      >
        <div className="relative">
          <Zap className="w-6 h-6 text-primary-foreground" />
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

        <div className="relative w-8 h-8 rounded-full overflow-hidden bg-muted border border-border shrink-0">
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
              <Zap className="w-4 h-4 text-primary" />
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

      <div className="relative w-full aspect-video bg-black/90 overflow-hidden">
        {isCameraOn ? (
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className="w-full h-full object-cover scale-x-[-1]"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center gap-2">
            <div className={`w-16 h-16 rounded-full bg-primary/20 flex items-center justify-center ${isSpeaking ? "animate-pulse" : ""}`}>
              <Zap className={`w-8 h-8 text-primary ${isProcessing ? "animate-spin" : ""}`} />
            </div>
            <span className="text-[10px] text-muted-foreground">
              {t("entity.cameraOff", "Camera Off")}
            </span>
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
        {isSpeaking && (
          <Button
            size="icon"
            variant="ghost"
            onClick={onStopSpeaking}
            data-testid="button-entity-mute"
          >
            <VolumeX className="w-4 h-4" />
          </Button>
        )}
      </div>

      <EntityTextInput onSend={onSendVoice} isProcessing={isProcessing} />
    </div>
  );
}

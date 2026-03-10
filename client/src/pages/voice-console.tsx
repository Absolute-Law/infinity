import { useState, useCallback } from "react";
import { useTranslation } from "react-i18next";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { RiskBadge } from "@/components/status-badge";
import { AskICEButton } from "@/components/ask-ice-button";
import {
  Mic,
  MicOff,
  Play,
  Square,
  Volume2,
  CheckCircle2,
  XCircle,
  Clock,
  Loader2,
  Radio,
} from "lucide-react";

type SessionStatus = "idle" | "listening" | "processing" | "parsed" | "confirming";

const statusConfig: Record<SessionStatus, { label: string; icon: React.ReactNode; className: string }> = {
  idle: {
    label: "voice.idle",
    icon: <Radio className="w-3.5 h-3.5" />,
    className: "border-muted-foreground text-muted-foreground",
  },
  listening: {
    label: "voice.listening",
    icon: <Mic className="w-3.5 h-3.5" />,
    className: "border-emerald-500 dark:border-emerald-400 text-emerald-600 dark:text-emerald-400",
  },
  processing: {
    label: "voice.processing",
    icon: <Loader2 className="w-3.5 h-3.5 animate-spin" />,
    className: "border-yellow-500 dark:border-yellow-400 text-yellow-600 dark:text-yellow-400",
  },
  parsed: {
    label: "voice.parsedCommand",
    icon: <CheckCircle2 className="w-3.5 h-3.5" />,
    className: "border-chart-4 text-chart-4",
  },
  confirming: {
    label: "voice.confirm",
    icon: <Clock className="w-3.5 h-3.5" />,
    className: "border-primary text-primary",
  },
};

function getConfidenceColor(confidence: number) {
  if (confidence > 80) return "text-emerald-500 dark:text-emerald-400";
  if (confidence >= 60) return "text-yellow-500 dark:text-yellow-400";
  return "text-red-500 dark:text-red-400";
}

export default function VoiceConsole() {
  const { t } = useTranslation();
  const { toast } = useToast();

  const [status, setStatus] = useState<SessionStatus>("idle");
  const [sessionActive, setSessionActive] = useState(false);
  const [isHolding, setIsHolding] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [confidence, setConfidence] = useState(0);
  const [parsedCommand, setParsedCommand] = useState("");
  const [riskScore, setRiskScore] = useState(0);

  const { data: sessions, isLoading: sessionsLoading } = useQuery<any[]>({
    queryKey: ["/api/voice/sessions"],
  });

  const startSession = useMutation({
    mutationFn: async () => {
      await apiRequest("POST", "/api/voice/session/start", {});
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/voice/sessions"] });
      setSessionActive(true);
      setStatus("idle");
      setTranscript("");
      setConfidence(0);
      setParsedCommand("");
      setRiskScore(0);
    },
    onError: (err: Error) => {
      toast({ title: t("common.error"), description: err.message, variant: "destructive" });
    },
  });

  const endSession = useMutation({
    mutationFn: async () => {
      await apiRequest("POST", "/api/voice/session/end", {});
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/voice/sessions"] });
      setSessionActive(false);
      setStatus("idle");
      setTranscript("");
      setConfidence(0);
      setParsedCommand("");
      setRiskScore(0);
    },
    onError: (err: Error) => {
      toast({ title: t("common.error"), description: err.message, variant: "destructive" });
    },
  });

  const confirmExecution = useMutation({
    mutationFn: async () => {
      await apiRequest("POST", "/api/voice/confirm", { command: parsedCommand });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/voice/sessions"] });
      setStatus("idle");
      setTranscript("");
      setParsedCommand("");
      setConfidence(0);
      setRiskScore(0);
      toast({ title: t("common.success"), description: t("voice.confirm") });
    },
    onError: (err: Error) => {
      toast({ title: t("common.error"), description: err.message, variant: "destructive" });
    },
  });

  const handlePushToTalkDown = useCallback(() => {
    if (!sessionActive) return;
    setIsHolding(true);
    setStatus("listening");
  }, [sessionActive]);

  const handlePushToTalkUp = useCallback(() => {
    if (!sessionActive) return;
    setIsHolding(false);
    setStatus("processing");
  }, [sessionActive]);

  const handleCancel = useCallback(() => {
    setStatus("idle");
    setTranscript("");
    setParsedCommand("");
    setConfidence(0);
    setRiskScore(0);
  }, []);

  const handleReadBack = useCallback(() => {
    if (parsedCommand && "speechSynthesis" in window) {
      const utterance = new SpeechSynthesisUtterance(parsedCommand);
      window.speechSynthesis.speak(utterance);
    }
  }, [parsedCommand]);

  const statusConf = statusConfig[status];

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-xl font-bold flex items-center gap-2" data-testid="text-voice-title">
          <Mic className="w-5 h-5 text-primary" />
          {t("voice.title")}
        </h1>
        <p className="text-sm text-muted-foreground mt-0.5" data-testid="text-voice-subtitle">
          {t("voice.subtitle")}
        </p>
      </div>

      <Card data-testid="card-session-controls">
        <CardHeader>
          <CardTitle className="flex items-center justify-between gap-4 text-base flex-wrap">
            <span>{t("voice.title")}</span>
            <Badge variant="outline" className={`gap-1 ${statusConf.className}`} data-testid="badge-voice-status">
              {statusConf.icon}
              {t(statusConf.label)}
            </Badge>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center gap-3 flex-wrap">
            {!sessionActive ? (
              <Button
                onClick={() => startSession.mutate()}
                disabled={startSession.isPending}
                className="gap-2"
                data-testid="button-start-session"
              >
                <Play className="w-4 h-4" />
                {startSession.isPending ? t("common.loading") : t("voice.startSession")}
              </Button>
            ) : (
              <Button
                onClick={() => endSession.mutate()}
                disabled={endSession.isPending}
                variant="destructive"
                className="gap-2"
                data-testid="button-end-session"
              >
                <Square className="w-4 h-4" />
                {endSession.isPending ? t("common.loading") : t("voice.endSession")}
              </Button>
            )}
            <Button
              variant={isHolding ? "default" : "outline"}
              className="gap-2"
              disabled={!sessionActive}
              onMouseDown={handlePushToTalkDown}
              onMouseUp={handlePushToTalkUp}
              onMouseLeave={() => { if (isHolding) handlePushToTalkUp(); }}
              onTouchStart={handlePushToTalkDown}
              onTouchEnd={handlePushToTalkUp}
              data-testid="button-push-to-talk"
            >
              {isHolding ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
              {isHolding ? t("voice.release") : t("voice.pushToTalk")}
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card data-testid="card-transcript">
        <CardHeader>
          <CardTitle className="text-base">{t("voice.transcript")}</CardTitle>
        </CardHeader>
        <CardContent>
          {transcript ? (
            <div className="space-y-2">
              <p className="text-sm font-mono bg-muted/50 rounded-md p-3" data-testid="text-transcript">
                {transcript}
              </p>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs text-muted-foreground">{t("voice.confidence")}:</span>
                <span className={`text-sm font-mono font-semibold ${getConfidenceColor(confidence)}`} data-testid="text-confidence">
                  {confidence}%
                </span>
              </div>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground" data-testid="text-transcript-empty">
              {status === "listening" ? t("voice.listening") : t("voice.idle")}
            </p>
          )}
        </CardContent>
      </Card>

      <Card data-testid="card-parsed-command">
        <CardHeader>
          <CardTitle className="text-base">{t("voice.parsedCommand")}</CardTitle>
        </CardHeader>
        <CardContent>
          {parsedCommand ? (
            <div className="space-y-3">
              <p className="text-sm font-mono bg-muted/50 rounded-md p-3" data-testid="text-parsed-command">
                {parsedCommand}
              </p>
              <div className="flex items-center gap-4 flex-wrap">
                <RiskBadge score={riskScore} />
                <Button
                  variant="outline"
                  size="sm"
                  className="gap-2"
                  onClick={handleReadBack}
                  data-testid="button-read-back"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  {t("voice.readBack")}
                </Button>
              </div>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground" data-testid="text-parsed-empty">
              {t("common.noData")}
            </p>
          )}
        </CardContent>
      </Card>

      <Card data-testid="card-confirmation">
        <CardContent className="p-4 space-y-4">
          <p className="text-sm text-muted-foreground" data-testid="text-confirm-phrase">
            {t("voice.confirmPhrase")}
          </p>
          <div className="flex items-center gap-3 flex-wrap">
            <Button
              className="gap-2"
              disabled={!parsedCommand || confirmExecution.isPending}
              onClick={() => confirmExecution.mutate()}
              data-testid="button-confirm-execution"
            >
              <CheckCircle2 className="w-4 h-4" />
              {confirmExecution.isPending ? t("common.loading") : t("voice.confirm")}
            </Button>
            <Button
              variant="outline"
              className="gap-2"
              onClick={handleCancel}
              disabled={!parsedCommand}
              data-testid="button-cancel-voice"
            >
              <XCircle className="w-4 h-4" />
              {t("voice.cancel")}
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card data-testid="card-session-history">
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Clock className="w-4 h-4" />
            Session History
          </CardTitle>
        </CardHeader>
        <CardContent>
          {sessionsLoading ? (
            <div className="space-y-2">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : sessions && sessions.length > 0 ? (
            <div className="space-y-2">
              {sessions.map((session: any, index: number) => (
                <div
                  key={session.id || index}
                  className="flex items-center justify-between gap-3 p-3 bg-muted/50 rounded-md flex-wrap"
                  data-testid={`card-session-${session.id || index}`}
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium truncate">{session.command || session.transcript || "Session"}</p>
                    <p className="text-xs text-muted-foreground font-mono">
                      {session.createdAt ? new Date(session.createdAt).toLocaleString() : ""}
                    </p>
                  </div>
                  {session.status && (
                    <Badge variant="outline" className="text-xs" data-testid={`badge-session-status-${session.id || index}`}>
                      {session.status}
                    </Badge>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground" data-testid="text-no-sessions">
              {t("common.noData")}
            </p>
          )}
        </CardContent>
      </Card>
      <AskICEButton promptAr="ساعدني في إعداد نظام الصوت" promptEn="Help me set up the voice system" />
    </div>
  );
}

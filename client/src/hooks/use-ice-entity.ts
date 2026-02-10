import { useState, useRef, useCallback, useEffect } from "react";

interface UseIceEntityOptions {
  onVoiceInput?: (transcript: string) => void;
  autoStart?: boolean;
  language?: string;
  voiceGender?: "male" | "female";
}

export interface VoiceInfo {
  name: string;
  lang: string;
  id: string;
}

interface UseIceEntityReturn {
  cameraStream: MediaStream | null;
  isCameraOn: boolean;
  isMicOn: boolean;
  isSpeaking: boolean;
  isListening: boolean;
  isTtsEnabled: boolean;
  currentTranscript: string;
  availableVoices: VoiceInfo[];
  selectedVoiceId: string;
  setSelectedVoiceId: (id: string) => void;
  startCamera: () => Promise<void>;
  stopCamera: () => void;
  startMic: () => void;
  stopMic: () => void;
  toggleCamera: () => void;
  toggleMic: () => void;
  toggleTts: () => void;
  speak: (text: string, lang?: string) => void;
  stopSpeaking: () => void;
  videoRef: React.RefObject<HTMLVideoElement | null>;
  permissionsGranted: boolean;
  requestPermissions: () => Promise<boolean>;
}

function cleanTextForSpeech(text: string): string {
  let cleaned = text
    .replace(/```[\s\S]*?```/g, "")
    .replace(/`[^`]+`/g, (m) => m.slice(1, -1))
    .replace(/\*\*(.*?)\*\*/g, "$1")
    .replace(/\*(.*?)\*/g, "$1")
    .replace(/#{1,6}\s/g, "")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/[<>{}[\]|\\]/g, "")
    .replace(/\n{2,}/g, ". ")
    .replace(/\n/g, " ")
    .replace(/\s{2,}/g, " ")
    .trim();

  if (cleaned.length > 500) {
    cleaned = cleaned.slice(0, 500);
    const lastSentence = cleaned.lastIndexOf(".");
    if (lastSentence > 200) {
      cleaned = cleaned.slice(0, lastSentence + 1);
    }
  }

  return cleaned;
}

function getVoiceSettings(): { gender: "male" | "female"; ttsEnabled: boolean; voiceLang: string; voiceId: string } {
  try {
    const stored = localStorage.getItem("ice-settings");
    if (stored) {
      const parsed = JSON.parse(stored);
      return {
        gender: parsed.voiceGender || "female",
        ttsEnabled: parsed.ttsEnabled !== false,
        voiceLang: parsed.voiceLang || "auto",
        voiceId: parsed.voiceId || "",
      };
    }
  } catch {}
  return { gender: "female", ttsEnabled: true, voiceLang: "auto", voiceId: "" };
}

export function useIceEntity(options: UseIceEntityOptions = {}): UseIceEntityReturn {
  const { onVoiceInput, language, voiceGender } = options;

  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null);
  const [isCameraOn, setIsCameraOn] = useState(false);
  const [isMicOn, setIsMicOn] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [currentTranscript, setCurrentTranscript] = useState("");
  const [permissionsGranted, setPermissionsGranted] = useState(false);
  const [isTtsEnabled, setIsTtsEnabled] = useState(() => getVoiceSettings().ttsEnabled);
  const [availableVoices, setAvailableVoices] = useState<VoiceInfo[]>([]);
  const [selectedVoiceId, setSelectedVoiceIdState] = useState(() => getVoiceSettings().voiceId);
  const voiceDefsRef = useRef<Record<string, { pitch: number; rate: number }>>({});

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recognitionRef = useRef<any>(null);
  const onVoiceInputRef = useRef(onVoiceInput);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const micOnRef = useRef(false);
  const silenceTimerRef = useRef<any>(null);
  const speakingRef = useRef(false);

  useEffect(() => {
    onVoiceInputRef.current = onVoiceInput;
  }, [onVoiceInput]);

  useEffect(() => {
    fetch("/api/tts/voices")
      .then(r => r.json())
      .then((data: Record<string, { id: string; pitch?: number; rate?: number }[]>) => {
        const defs: Record<string, { pitch: number; rate: number }> = {};
        for (const voices of Object.values(data)) {
          for (const v of voices) {
            if (v.pitch !== undefined && v.rate !== undefined) {
              defs[v.id] = { pitch: v.pitch, rate: v.rate };
            }
          }
        }
        voiceDefsRef.current = defs;
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!("speechSynthesis" in window)) return;
    const loadVoices = () => {
      const voices = window.speechSynthesis.getVoices();
      if (voices.length > 0) {
        const arVoices = voices.filter((v) => v.lang.startsWith("ar"));
        const saVoices = arVoices.filter((v) => v.lang.toLowerCase() === "ar-sa");
        const enVoices = voices.filter((v) => v.lang.startsWith("en"));
        console.log(`[ICE TTS] ${voices.length} voices loaded. Arabic: ${arVoices.length} (Saudi: ${saVoices.length}), English: ${enVoices.length}`);
        if (saVoices.length > 0) console.log("[ICE TTS] Saudi voices:", saVoices.map((v) => `${v.name} (${v.lang})`));
        if (arVoices.length > 0) console.log("[ICE TTS] All Arabic voices:", arVoices.map((v) => `${v.name} (${v.lang})`));
        if (enVoices.length > 0) console.log("[ICE TTS] Top English voices:", enVoices.slice(0, 10).map((v) => `${v.name} (${v.lang})`));

        const relevant = voices.filter((v) => v.lang.startsWith("ar") || v.lang.startsWith("en"));
        const voiceInfos: VoiceInfo[] = relevant.map((v) => ({
          name: v.name,
          lang: v.lang,
          id: `${v.name}|${v.lang}`,
        }));
        setAvailableVoices(voiceInfos);
        const savedId = getVoiceSettings().voiceId;
        if (savedId && !voiceInfos.find((v) => v.id === savedId)) {
          setSelectedVoiceIdState("");
        }
      }
    };
    loadVoices();
    window.speechSynthesis.onvoiceschanged = loadVoices;
    return () => { window.speechSynthesis.onvoiceschanged = null; };
  }, []);

  const getLang = useCallback(() => {
    if (language) return language;
    const settings = getVoiceSettings();
    if (settings.voiceLang && settings.voiceLang !== "auto") return settings.voiceLang;
    return document.documentElement.dir === "rtl" ? "ar-SA" : "en-US";
  }, [language]);

  const startCamera = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: { ideal: 320 }, height: { ideal: 240 } },
      });
      streamRef.current = stream;
      setCameraStream(stream);
      setIsCameraOn(true);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch {
      console.warn("Camera access denied");
    }
  }, []);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraStream(null);
    setIsCameraOn(false);
  }, []);

  const toggleCamera = useCallback(() => {
    if (isCameraOn) {
      stopCamera();
    } else {
      startCamera();
    }
  }, [isCameraOn, startCamera, stopCamera]);

  const startMic = useCallback(() => {
    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) return;

    if (recognitionRef.current) {
      try { recognitionRef.current.stop(); } catch {}
    }
    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }

    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = getLang();

    let finalTranscript = "";

    recognition.onresult = (event: any) => {
      let interim = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        if (result.isFinal) {
          finalTranscript += result[0].transcript + " ";
        } else {
          interim += result[0].transcript;
        }
      }

      setCurrentTranscript(finalTranscript + interim);
      setIsListening(true);

      if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = setTimeout(() => {
        const text = finalTranscript.trim();
        if (text && onVoiceInputRef.current) {
          onVoiceInputRef.current(text);
          finalTranscript = "";
          setCurrentTranscript("");
        }
        silenceTimerRef.current = null;
      }, 2000);
    };

    recognition.onerror = (e: any) => {
      if (e.error !== "no-speech" && e.error !== "aborted") {
        console.warn("Speech recognition error:", e.error);
      }
    };

    recognition.onend = () => {
      if (micOnRef.current && recognitionRef.current) {
        try {
          recognition.start();
        } catch {}
      } else {
        setIsListening(false);
      }
    };

    recognitionRef.current = recognition;
    micOnRef.current = true;
    try {
      recognition.start();
      setIsMicOn(true);
      setIsListening(true);
    } catch {}
  }, [getLang]);

  const stopMic = useCallback(() => {
    micOnRef.current = false;
    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
    if (recognitionRef.current) {
      try { recognitionRef.current.stop(); } catch {}
      recognitionRef.current = null;
    }
    setIsMicOn(false);
    setIsListening(false);
    setCurrentTranscript("");
  }, []);

  const toggleMic = useCallback(() => {
    if (isMicOn) {
      stopMic();
    } else {
      startMic();
    }
  }, [isMicOn, startMic, stopMic]);

  const toggleTts = useCallback(() => {
    const next = !isTtsEnabled;
    setIsTtsEnabled(next);
    try {
      const stored = localStorage.getItem("ice-settings");
      const settings = stored ? JSON.parse(stored) : {};
      settings.ttsEnabled = next;
      localStorage.setItem("ice-settings", JSON.stringify(settings));
    } catch {}
  }, [isTtsEnabled]);

  const setSelectedVoiceId = useCallback((id: string) => {
    setSelectedVoiceIdState(id);
    try {
      const stored = localStorage.getItem("ice-settings");
      const settings = stored ? JSON.parse(stored) : {};
      settings.voiceId = id;
      localStorage.setItem("ice-settings", JSON.stringify(settings));
    } catch {}
  }, []);

  const stopSpeaking = useCallback(() => {
    speakingRef.current = false;
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current = null;
    }
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
  }, []);

  const speak = useCallback((text: string, lang?: string) => {
    if (!isTtsEnabled) return;
    if (!("speechSynthesis" in window)) return;

    const cleaned = cleanTextForSpeech(text);
    if (!cleaned) return;

    stopSpeaking();

    const currentLang = lang || getLang();
    const gender = voiceGender || getVoiceSettings().gender;

    const utterance = new SpeechSynthesisUtterance(cleaned);
    utterance.lang = currentLang;
    utterance.volume = 1.0;

    const voices = window.speechSynthesis.getVoices();
    const langPrefix = currentLang.split("-")[0];
    const isArabic = langPrefix === "ar";
    const userVoiceId = selectedVoiceId || getVoiceSettings().voiceId;

    if (userVoiceId) {
      if (userVoiceId.includes("|")) {
        const [vName, vLang] = userVoiceId.split("|");
        const exact = voices.find((v) => v.name === vName && v.lang === vLang);
        if (exact) {
          utterance.voice = exact;
          console.log(`[ICE TTS] Using browser voice: "${exact.name}" (${exact.lang})`);
        }
      }
    }

    if (!utterance.voice) {
      const scoreVoice = (v: SpeechSynthesisVoice): number => {
        if (!v.lang.startsWith(langPrefix)) return -1;
        let score = 0;
        const name = v.name.toLowerCase();
        const vLang = v.lang.toLowerCase();

        if (/wavenet|neural|natural|premium|enhanced|studio/i.test(name)) score += 100;
        if (/microsoft.*online.*natural|microsoft.*natural/i.test(name)) score += 90;
        if (/google/i.test(name)) score += 80;
        if (/microsoft.*online/i.test(name)) score += 75;
        if (/microsoft/i.test(name)) score += 40;
        if (/apple/i.test(name)) score += 50;

        if (isArabic) {
          if (vLang === "ar-sa") score += 150;
          if (/saudi|سعود/i.test(name)) score += 140;
          if (/hala/i.test(name)) score += 200;
          if (/naayf|fahad|noura|maha|salma/i.test(name)) score += 130;
          if (/majed|maged/i.test(name)) score += 90;
          if (/laila|leila|amina|zayd|tarik/i.test(name)) score += 80;
        } else {
          if (/samantha|karen|daniel|fiona|moira|tessa|alex/i.test(name)) score += 60;
          if (/jenny|aria|guy|ryan|zira|david|mark|eva/i.test(name)) score += 65;
        }

        if (gender === "female" && /female|woman/i.test(name)) score += 15;
        if (gender === "male" && /male(?!.)|\\bman\\b/i.test(name)) score += 15;
        if (v.lang === currentLang) score += 30;
        if (!v.localService) score += 10;
        return score;
      };

      const scored = voices
        .map((v) => ({ voice: v, score: scoreVoice(v) }))
        .filter((s) => s.score >= 0)
        .sort((a, b) => b.score - a.score);

      if (scored.length > 0) {
        utterance.voice = scored[0].voice;
        console.log(
          `[ICE TTS] Auto-selected: "${scored[0].voice.name}" (${scored[0].voice.lang}) score=${scored[0].score}`,
          scored.slice(0, 5).map((s) => `${s.voice.name}: ${s.score}`)
        );
      }
    }

    const userVoiceIdForDef = userVoiceId || getVoiceSettings().voiceId;
    const voiceDef = userVoiceIdForDef ? voiceDefsRef.current[userVoiceIdForDef] : undefined;

    if (voiceDef) {
      utterance.pitch = voiceDef.pitch;
      utterance.rate = voiceDef.rate;
    } else {
      const selectedName = utterance.voice?.name?.toLowerCase() || "";
      const isPremium = /wavenet|neural|natural|premium|enhanced|studio|google|hala|samantha|daniel|karen/i.test(selectedName);
      const isSaudi = /hala|saudi|ar-sa/i.test(selectedName + utterance.voice?.lang);
      utterance.rate = isSaudi ? 1.05 : (isPremium ? 1.05 : 1.1);
      utterance.pitch = gender === "male" ? 0.9 : (isPremium ? 1.0 : 1.05);
    }

    speakingRef.current = true;

    const speakViaServer = () => {
      const ttsLang = currentLang.startsWith("ar") ? "ar" : "en";
      const voiceParam = userVoiceId ? `&voice=${encodeURIComponent(userVoiceId)}` : "";
      const url = `/api/tts?text=${encodeURIComponent(cleaned)}&lang=${ttsLang}${voiceParam}`;
      const audio = new Audio(url);
      audioRef.current = audio;
      audio.onplay = () => { setIsSpeaking(true); };
      audio.onended = () => { speakingRef.current = false; setIsSpeaking(false); audioRef.current = null; };
      audio.onerror = () => { speakingRef.current = false; setIsSpeaking(false); audioRef.current = null; };
      audio.play().catch(() => { speakingRef.current = false; setIsSpeaking(false); });
    };

    const hasVoices = voices.length > 0 && utterance.voice;

    if (!hasVoices) {
      speakViaServer();
      return;
    }

    let didStart = false;
    utterance.onstart = () => { didStart = true; setIsSpeaking(true); };
    utterance.onend = () => { speakingRef.current = false; setIsSpeaking(false); };
    utterance.onerror = (e) => {
      if (!didStart) {
        speakViaServer();
      } else {
        speakingRef.current = false;
        setIsSpeaking(false);
      }
    };

    setIsSpeaking(true);
    window.speechSynthesis.speak(utterance);

    setTimeout(() => {
      if (!didStart && speakingRef.current) {
        try { window.speechSynthesis.cancel(); } catch {}
        speakViaServer();
      }
    }, 1500);
  }, [getLang, voiceGender, stopSpeaking, isTtsEnabled, selectedVoiceId]);

  const requestPermissions = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      stream.getTracks().forEach((t) => t.stop());
      setPermissionsGranted(true);
      return true;
    } catch {
      return false;
    }
  }, []);

  useEffect(() => {
    if ("speechSynthesis" in window) {
      window.speechSynthesis.getVoices();
    }
  }, []);

  useEffect(() => {
    return () => {
      micOnRef.current = false;
      speakingRef.current = false;
      if (silenceTimerRef.current) {
        clearTimeout(silenceTimerRef.current);
        silenceTimerRef.current = null;
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
      if (recognitionRef.current) {
        try { recognitionRef.current.stop(); } catch {}
        recognitionRef.current = null;
      }
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
      if ("speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  return {
    cameraStream,
    isCameraOn,
    isMicOn,
    isSpeaking,
    isListening,
    isTtsEnabled,
    currentTranscript,
    availableVoices,
    selectedVoiceId,
    setSelectedVoiceId,
    startCamera,
    stopCamera,
    startMic,
    stopMic,
    toggleCamera,
    toggleMic,
    toggleTts,
    speak,
    stopSpeaking,
    videoRef,
    permissionsGranted,
    requestPermissions,
  };
}

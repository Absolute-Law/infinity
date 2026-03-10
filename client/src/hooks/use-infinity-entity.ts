import { useState, useRef, useCallback, useEffect } from "react";

interface UseInfinityEntityOptions {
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

interface UseInfinityEntityReturn {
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
    const stored = localStorage.getItem("infinity-settings");
    if (stored) {
      const parsed = JSON.parse(stored);
      return {
        gender: parsed.voiceGender || "female",
        ttsEnabled: parsed.ttsEnabled !== false,
        voiceLang: parsed.voiceLang || "auto",
        voiceId: parsed.voiceId || "lulwa",
      };
    }
  } catch {}
  return { gender: "female", ttsEnabled: true, voiceLang: "auto", voiceId: "lulwa" };
}

const TAB_ID = Math.random().toString(36).slice(2, 10) + Date.now().toString(36);

let ttsChannel: BroadcastChannel | null = null;
try {
  ttsChannel = new BroadcastChannel("infinity-tts-coordination");
} catch {}

function notifyTtsStart() {
  try {
    ttsChannel?.postMessage({ type: "tts-start", tabId: TAB_ID });
    localStorage.setItem("infinity-tts-active-tab", TAB_ID);
    localStorage.setItem("infinity-tts-active-time", String(Date.now()));
  } catch {}
}

function notifyTtsStop() {
  try {
    ttsChannel?.postMessage({ type: "tts-stop", tabId: TAB_ID });
    if (localStorage.getItem("infinity-tts-active-tab") === TAB_ID) {
      localStorage.removeItem("infinity-tts-active-tab");
      localStorage.removeItem("infinity-tts-active-time");
    }
  } catch {}
}

function isAnotherTabSpeaking(): boolean {
  try {
    const activeTab = localStorage.getItem("infinity-tts-active-tab");
    const activeTime = parseInt(localStorage.getItem("infinity-tts-active-time") || "0", 10);
    if (activeTab && activeTab !== TAB_ID && Date.now() - activeTime < 15000) {
      return true;
    }
    if (activeTab && Date.now() - activeTime >= 15000) {
      localStorage.removeItem("infinity-tts-active-tab");
      localStorage.removeItem("infinity-tts-active-time");
    }
  } catch {}
  return false;
}

export function useInfinityEntity(options: UseInfinityEntityOptions = {}): UseInfinityEntityReturn {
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
  const audioUrlRef = useRef<string | null>(null);
  const micOnRef = useRef(false);
  const silenceTimerRef = useRef<any>(null);
  const speakingRef = useRef(false);

  useEffect(() => {
    const handleTtsMessage = (event: MessageEvent) => {
      if (event.data?.type === "tts-start" && event.data?.tabId !== TAB_ID) {
        if (audioRef.current) {
          audioRef.current.pause();
          audioRef.current.currentTime = 0;
          audioRef.current = null;
        }
        if ("speechSynthesis" in window) {
          window.speechSynthesis.cancel();
        }
        speakingRef.current = false;
        setIsSpeaking(false);
      }
    };
    ttsChannel?.addEventListener("message", handleTtsMessage);
    return () => {
      ttsChannel?.removeEventListener("message", handleTtsMessage);
      notifyTtsStop();
    };
  }, []);

  useEffect(() => {
    onVoiceInputRef.current = onVoiceInput;
  }, [onVoiceInput]);

  const serverVoicesRef = useRef<VoiceInfo[]>([]);

  useEffect(() => {
    fetch("/api/tts/voices")
      .then(r => {
        if (!r.ok) return {};
        return r.json();
      })
      .then((data: Record<string, { id: string; name?: string; gender?: string; pitch?: number; rate?: number; style?: string }[]>) => {
        if (!data || typeof data !== "object") return;
        const defs: Record<string, { pitch: number; rate: number }> = {};
        const serverVoices: VoiceInfo[] = [];
        const seen = new Set<string>();
        const langMap: Record<string, string> = { "ar-SA": "ar-SA", "ar": "ar", "en-US": "en-US", "en": "en" };

        for (const [langKey, voices] of Object.entries(data)) {
          if (!Array.isArray(voices)) continue;
          const displayLang = langMap[langKey] || langKey;
          if (langKey === "ar" || langKey === "en") continue;
          for (const v of voices) {
            if (v.pitch !== undefined && v.rate !== undefined) {
              defs[v.id] = { pitch: v.pitch, rate: v.rate };
            }
            if (!seen.has(v.id)) {
              seen.add(v.id);
              const styleSuffix = v.style ? ` (${v.style})` : "";
              serverVoices.push({
                name: `${v.name || v.id}${styleSuffix}`,
                lang: displayLang,
                id: v.id,
              });
            }
          }
        }
        voiceDefsRef.current = defs;
        serverVoicesRef.current = serverVoices;
        if (serverVoices.length > 0) {
          setAvailableVoices(serverVoices);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!("speechSynthesis" in window)) return;
    const loadVoices = () => {
      const voices = window.speechSynthesis.getVoices();
      if (voices.length > 0) {
        const arVoices = voices.filter((v) => v.lang.startsWith("ar"));
        const enVoices = voices.filter((v) => v.lang.startsWith("en"));
        console.log(`[Infinity TTS] ${voices.length} browser voices. Arabic: ${arVoices.length}, English: ${enVoices.length}`);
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
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        console.warn("[Infinity] Camera not supported on this device");
        return;
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: { ideal: 320 }, height: { ideal: 240 } },
      });
      streamRef.current = stream;
      setCameraStream(stream);
      setIsCameraOn(true);
    } catch (err) {
      console.warn("[Infinity] Camera access denied:", err);
    }
  }, []);

  useEffect(() => {
    if (cameraStream && videoRef.current) {
      videoRef.current.srcObject = cameraStream;
    }
  });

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
    if (!SpeechRecognition) {
      console.warn("[Infinity] Speech recognition not available on this device");
      return;
    }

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
      const stored = localStorage.getItem("infinity-settings");
      const settings = stored ? JSON.parse(stored) : {};
      settings.ttsEnabled = next;
      localStorage.setItem("infinity-settings", JSON.stringify(settings));
    } catch {}
  }, [isTtsEnabled]);

  const setSelectedVoiceId = useCallback((id: string) => {
    setSelectedVoiceIdState(id);
    try {
      const stored = localStorage.getItem("infinity-settings");
      const settings = stored ? JSON.parse(stored) : {};
      settings.voiceId = id;
      localStorage.setItem("infinity-settings", JSON.stringify(settings));
    } catch {}
  }, []);

  const stopSpeaking = useCallback(() => {
    speakingRef.current = false;
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current = null;
    }
    if (audioUrlRef.current) {
      URL.revokeObjectURL(audioUrlRef.current);
      audioUrlRef.current = null;
    }
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
    notifyTtsStop();
  }, []);

  const speak = useCallback((text: string, lang?: string) => {
    if (!isTtsEnabled) return;

    const cleaned = cleanTextForSpeech(text);
    if (!cleaned) return;

    if (isAnotherTabSpeaking()) {
      console.log("[Infinity TTS] Another tab is speaking, skipping");
      return;
    }

    stopSpeaking();

    const currentLang = lang || getLang();
    const userVoiceId = selectedVoiceId || getVoiceSettings().voiceId;

    speakingRef.current = true;
    setIsSpeaking(true);
    notifyTtsStart();

    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

    if (isIOS) {
      speakViaBrowserRef.current(cleaned, currentLang, userVoiceId);
      return;
    }

    const ttsLang = currentLang.startsWith("ar") ? "ar" : "en";
    const voiceParam = userVoiceId ? `&voice=${encodeURIComponent(userVoiceId)}` : "";
    const url = `/api/tts?text=${encodeURIComponent(cleaned)}&lang=${ttsLang}${voiceParam}`;

    console.log("[Infinity TTS] Fetching server audio...");

    fetch(url)
      .then(response => {
        if (!response.ok) throw new Error(`TTS server returned ${response.status}`);
        return response.blob();
      })
      .then(blob => {
        if (!speakingRef.current) return;
        const blobUrl = URL.createObjectURL(blob);
        audioUrlRef.current = blobUrl;
        const audio = new Audio(blobUrl);
        audioRef.current = audio;

        audio.onplay = () => {
          console.log("[Infinity TTS] Server audio playing (Noura)");
          setIsSpeaking(true);
        };
        audio.onended = () => {
          console.log("[Infinity TTS] Server audio ended");
          speakingRef.current = false;
          setIsSpeaking(false);
          audioRef.current = null;
          if (audioUrlRef.current === blobUrl) {
            URL.revokeObjectURL(blobUrl);
            audioUrlRef.current = null;
          }
          notifyTtsStop();
        };
        audio.onerror = () => {
          if (!speakingRef.current) return;
          console.warn("[Infinity TTS] Audio playback error, trying browser");
          audioRef.current = null;
          URL.revokeObjectURL(blobUrl);
          if (audioUrlRef.current === blobUrl) audioUrlRef.current = null;
          speakViaBrowserRef.current(cleaned, currentLang, userVoiceId);
        };

        audio.play().catch((err) => {
          if (!speakingRef.current) return;
          console.warn("[Infinity TTS] Audio play failed, trying browser", err);
          audioRef.current = null;
          URL.revokeObjectURL(blobUrl);
          if (audioUrlRef.current === blobUrl) audioUrlRef.current = null;
          speakViaBrowserRef.current(cleaned, currentLang, userVoiceId);
        });
      })
      .catch((err) => {
        if (!speakingRef.current) return;
        console.warn("[Infinity TTS] Server fetch failed, trying browser", err);
        speakViaBrowserRef.current(cleaned, currentLang, userVoiceId);
      });
  }, [getLang, stopSpeaking, isTtsEnabled, selectedVoiceId]);

  const speakViaBrowserRef = useRef((cleaned: string, currentLang: string, userVoiceId: string) => {});

  speakViaBrowserRef.current = (cleaned: string, currentLang: string, userVoiceId: string) => {
    if (!("speechSynthesis" in window)) {
      speakingRef.current = false;
      setIsSpeaking(false);
      notifyTtsStop();
      return;
    }

    const gender = voiceGender || getVoiceSettings().gender;
    const utterance = new SpeechSynthesisUtterance(cleaned);
    utterance.lang = currentLang;
    utterance.volume = 1.0;

    const voices = window.speechSynthesis.getVoices();
    const langPrefix = currentLang.split("-")[0];
    const isArabic = langPrefix === "ar";

    if (userVoiceId && userVoiceId.includes("|")) {
      const [vName, vLang] = userVoiceId.split("|");
      const exact = voices.find((v) => v.name === vName && v.lang === vLang);
      if (exact) {
        utterance.voice = exact;
        console.log(`[Infinity TTS] Browser voice: "${exact.name}" (${exact.lang})`);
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
        if (/microsoft/i.test(name)) score += 40;

        if (isArabic) {
          if (vLang === "ar-sa") score += 150;
          if (/hala/i.test(name)) score += 200;
          if (/naayf|fahad|noura|maha|salma/i.test(name)) score += 130;
        } else {
          if (/samantha|karen|daniel|jenny|aria|guy|ryan/i.test(name)) score += 65;
        }

        if (gender === "female" && /female|woman/i.test(name)) score += 15;
        if (gender === "male" && /male(?!.)/i.test(name)) score += 15;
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
      }
    }

    const voiceDef = userVoiceId ? voiceDefsRef.current[userVoiceId] : undefined;
    if (voiceDef) {
      utterance.pitch = voiceDef.pitch;
      utterance.rate = voiceDef.rate;
    } else {
      const selectedName = utterance.voice?.name?.toLowerCase() || "";
      const isPremium = /wavenet|neural|natural|premium|enhanced|studio|google|hala|samantha|daniel|karen/i.test(selectedName);
      const isSaudi = /hala|saudi|ar-sa/i.test(selectedName + utterance.voice?.lang);
      utterance.rate = isSaudi ? 1.2 : (isPremium ? 1.2 : 1.25);
      utterance.pitch = gender === "male" ? 0.9 : (isPremium ? 1.0 : 1.05);
    }

    utterance.onstart = () => { setIsSpeaking(true); };
    utterance.onend = () => { speakingRef.current = false; setIsSpeaking(false); notifyTtsStop(); };
    utterance.onerror = () => { speakingRef.current = false; setIsSpeaking(false); notifyTtsStop(); };

    window.speechSynthesis.speak(utterance);
  };

  const requestPermissions = useCallback(async () => {
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        console.warn("[Infinity] MediaDevices API not available");
        setPermissionsGranted(false);
        return false;
      }
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      stream.getTracks().forEach((t) => t.stop());
      setPermissionsGranted(true);
      return true;
    } catch {
      setPermissionsGranted(false);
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
      if (audioUrlRef.current) {
        URL.revokeObjectURL(audioUrlRef.current);
        audioUrlRef.current = null;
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

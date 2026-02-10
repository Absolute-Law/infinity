/**
 * TTS & Voice Model System Backup
 * Saved on: 2026-02-10
 * 
 * This file contains:
 * 1. Server-side voice definitions (ARABIC_VOICES, ENGLISH_VOICES, ALL_VOICES)
 * 2. Server-side TTS routes (/api/tts/voices, /api/tts)
 * 3. Client-side useIceEntity hook TTS-related code
 * 4. Client-side voice model dropdown UI from agent.tsx toolbar
 */

// ============================================================
// SERVER: Voice Definitions (from server/replit_integrations/chat/routes.ts)
// ============================================================

interface VoiceDef {
  id: string;
  name: string;
  gender: string;
  pitch: number;
  rate: number;
  style: string;
}

const ARABIC_VOICES: VoiceDef[] = [
  { id: "ar-female-1", name: "ليلى", gender: "female", pitch: 1.15, rate: 1.12, style: "warm" },
  { id: "ar-female-2", name: "فاطمة", gender: "female", pitch: 1.05, rate: 1.15, style: "calm" },
  { id: "ar-female-3", name: "نورة", gender: "female", pitch: 1.25, rate: 1.2, style: "bright" },
  { id: "ar-female-4", name: "سارة", gender: "female", pitch: 1.0, rate: 1.08, style: "gentle" },
  { id: "ar-female-5", name: "مريم", gender: "female", pitch: 1.1, rate: 1.15, style: "clear" },
  { id: "ar-female-6", name: "هند", gender: "female", pitch: 0.95, rate: 1.2, style: "confident" },
  { id: "ar-female-7", name: "أمل", gender: "female", pitch: 1.2, rate: 1.12, style: "cheerful" },
  { id: "ar-female-8", name: "دانة", gender: "female", pitch: 1.08, rate: 1.25, style: "energetic" },
  { id: "ar-female-9", name: "ريم", gender: "female", pitch: 1.12, rate: 1.05, style: "soft" },
  { id: "ar-female-10", name: "جوري", gender: "female", pitch: 1.18, rate: 1.18, style: "friendly" },
  { id: "ar-female-11", name: "لمى", gender: "female", pitch: 1.03, rate: 1.08, style: "elegant" },
  { id: "ar-female-12", name: "عائشة", gender: "female", pitch: 1.22, rate: 1.15, style: "expressive" },
  { id: "ar-male-1", name: "أحمد", gender: "male", pitch: 0.85, rate: 1.15, style: "professional" },
  { id: "ar-male-2", name: "محمد", gender: "male", pitch: 0.75, rate: 1.1, style: "deep" },
  { id: "ar-male-3", name: "خالد", gender: "male", pitch: 0.9, rate: 1.2, style: "strong" },
  { id: "ar-male-4", name: "عبدالله", gender: "male", pitch: 0.8, rate: 1.08, style: "calm" },
  { id: "ar-male-5", name: "سلطان", gender: "male", pitch: 0.7, rate: 1.15, style: "authoritative" },
  { id: "ar-male-6", name: "فهد", gender: "male", pitch: 0.88, rate: 1.22, style: "energetic" },
  { id: "ar-male-7", name: "سعود", gender: "male", pitch: 0.78, rate: 1.1, style: "warm" },
  { id: "ar-male-8", name: "تركي", gender: "male", pitch: 0.92, rate: 1.15, style: "clear" },
  { id: "ar-male-9", name: "عمر", gender: "male", pitch: 0.82, rate: 1.2, style: "confident" },
  { id: "ar-male-10", name: "ياسر", gender: "male", pitch: 0.95, rate: 1.12, style: "friendly" },
  { id: "ar-male-11", name: "ناصر", gender: "male", pitch: 0.72, rate: 1.05, style: "deep" },
  { id: "ar-male-12", name: "بندر", gender: "male", pitch: 0.88, rate: 1.18, style: "natural" },
];

const ENGLISH_VOICES: VoiceDef[] = [
  { id: "en-female-1", name: "Sarah", gender: "female", pitch: 1.1, rate: 1.15, style: "warm" },
  { id: "en-female-2", name: "Emily", gender: "female", pitch: 1.2, rate: 1.1, style: "gentle" },
  { id: "en-female-3", name: "Jessica", gender: "female", pitch: 1.0, rate: 1.2, style: "clear" },
  { id: "en-female-4", name: "Olivia", gender: "female", pitch: 1.15, rate: 1.08, style: "elegant" },
  { id: "en-female-5", name: "Sophia", gender: "female", pitch: 1.25, rate: 1.15, style: "bright" },
  { id: "en-female-6", name: "Emma", gender: "female", pitch: 1.05, rate: 1.22, style: "energetic" },
  { id: "en-female-7", name: "Isabella", gender: "female", pitch: 1.18, rate: 1.05, style: "soft" },
  { id: "en-female-8", name: "Ava", gender: "female", pitch: 1.08, rate: 1.18, style: "friendly" },
  { id: "en-male-1", name: "James", gender: "male", pitch: 0.85, rate: 1.15, style: "professional" },
  { id: "en-male-2", name: "David", gender: "male", pitch: 0.75, rate: 1.1, style: "deep" },
  { id: "en-male-3", name: "Michael", gender: "male", pitch: 0.9, rate: 1.2, style: "confident" },
  { id: "en-male-4", name: "William", gender: "male", pitch: 0.8, rate: 1.08, style: "calm" },
  { id: "en-male-5", name: "Alexander", gender: "male", pitch: 0.7, rate: 1.15, style: "authoritative" },
  { id: "en-male-6", name: "Daniel", gender: "male", pitch: 0.92, rate: 1.22, style: "energetic" },
  { id: "en-male-7", name: "Benjamin", gender: "male", pitch: 0.82, rate: 1.1, style: "warm" },
  { id: "en-male-8", name: "Lucas", gender: "male", pitch: 0.88, rate: 1.18, style: "natural" },
];

const ALL_VOICES: Record<string, VoiceDef[]> = {
  "ar-SA": ARABIC_VOICES,
  "ar": ARABIC_VOICES,
  "en-US": ENGLISH_VOICES,
  "en": ENGLISH_VOICES,
};

function findVoiceDef(voiceId: string): VoiceDef | undefined {
  for (const voices of Object.values(ALL_VOICES)) {
    const found = voices.find(v => v.id === voiceId);
    if (found) return found;
  }
  return undefined;
}

// ============================================================
// SERVER: TTS Routes (from server/replit_integrations/chat/routes.ts)
// ============================================================

/*
  app.get("/api/tts/voices", (_req: Request, res: Response) => {
    const allVoices: Record<string, { id: string; name: string; gender: string; pitch: number; rate: number; style: string }[]> = {};
    for (const [locale, voices] of Object.entries(ALL_VOICES)) {
      allVoices[locale] = voices;
    }
    res.json(allVoices);
  });

  app.get("/api/tts", async (req: Request, res: Response) => {
    try {
      const text = req.query.text as string;
      const lang = (req.query.lang as string) || "en-US";
      const voiceId = req.query.voice as string;

      if (!text) return res.status(400).json({ error: "Text is required" });

      const voiceDef = voiceId ? findVoiceDef(voiceId) : undefined;
      const ttsLang = lang.startsWith("ar") ? "ar" : "en";

      const speed = voiceDef ? voiceDef.rate : 1.15;
      const ttSpeed = Math.max(0.5, Math.min(speed, 1.5));

      const maxChunkLen = 200;
      const chunks: string[] = [];
      let remaining = text;
      while (remaining.length > 0) {
        if (remaining.length <= maxChunkLen) {
          chunks.push(remaining);
          break;
        }
        let splitIdx = remaining.lastIndexOf(".", maxChunkLen);
        if (splitIdx < 20) splitIdx = remaining.lastIndexOf(" ", maxChunkLen);
        if (splitIdx < 20) splitIdx = maxChunkLen;
        chunks.push(remaining.substring(0, splitIdx + 1).trim());
        remaining = remaining.substring(splitIdx + 1).trim();
      }

      const audioBuffers: Buffer[] = [];
      for (const chunk of chunks) {
        if (!chunk) continue;
        const url = `https://translate.google.com/translate_tts?ie=UTF-8&tl=${encodeURIComponent(ttsLang)}&client=tw-ob&q=${encodeURIComponent(chunk)}&ttsspeed=${ttSpeed}`;
        const response = await fetch(url, {
          headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36" },
        });
        if (!response.ok) continue;
        const arrayBuf = await response.arrayBuffer();
        audioBuffers.push(Buffer.from(arrayBuf));
      }

      if (audioBuffers.length === 0) {
        return res.status(500).json({ error: "TTS generation failed" });
      }

      const combined = Buffer.concat(audioBuffers);
      res.setHeader("Content-Type", "audio/mpeg");
      res.setHeader("Content-Length", combined.length);
      res.setHeader("Cache-Control", "public, max-age=3600");
      if (voiceDef) {
        res.setHeader("X-Voice-Pitch", String(voiceDef.pitch));
        res.setHeader("X-Voice-Rate", String(voiceDef.rate));
        res.setHeader("X-Voice-Name", encodeURIComponent(voiceDef.name));
      }
      res.send(combined);
    } catch (error: any) {
      console.error("TTS error:", error);
      res.status(500).json({ error: "TTS generation failed" });
    }
  });
*/

// ============================================================
// CLIENT: Voice Model Dropdown UI (from agent.tsx toolbar)
// ============================================================

/*
  {entity.availableVoices.length > 0 && (
    <Select value={entity.selectedVoiceId} onValueChange={(v) => entity.setSelectedVoiceId(v)}>
      <SelectTrigger className="w-[140px] text-[11px]" data-testid="select-entity-voice">
        <Volume2 className="w-3 h-3 shrink-0" />
        <SelectValue placeholder={t("entity.selectVoice", "Voice")} />
      </SelectTrigger>
      <SelectContent>
        {entity.availableVoices.map((v) => (
          <SelectItem key={v.id} value={v.id} className="text-[11px]">
            {v.name} ({v.lang})
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )}
*/

// ============================================================
// CLIENT: useIceEntity TTS functions (speak, stopSpeaking, toggleTts, voice fetching)
// Located in: client/src/hooks/use-ice-entity.ts
// ============================================================

/*
  Full TTS-related code from useIceEntity hook:
  - cleanTextForSpeech() function
  - getVoiceSettings() function  
  - TAB_ID, ttsChannel, notifyTtsStart(), notifyTtsStop(), isAnotherTabSpeaking()
  - Server voice fetch via /api/tts/voices
  - Browser speechSynthesis voice loading
  - speak() function with server TTS + browser fallback
  - speakViaBrowserRef with voice scoring
  - stopSpeaking() function
  - toggleTts() function
  - availableVoices, selectedVoiceId state
  
  See the full hook file for complete implementation.
  The hook file was at: client/src/hooks/use-ice-entity.ts
*/

// ============================================================
// CLIENT: Agent page speak calls (from agent.tsx)
// ============================================================

/*
  // Greeting on first conversation:
  entityRef.current.speak("أهلاً بك في لا نهاية، من هنا نبدأ كل شيء.", "ar-SA");
  entityRef.current.speak("Welcome to Infinity. From here, we start everything.", "en-US");

  // After AI response:
  entity.speak(accumulated);
*/

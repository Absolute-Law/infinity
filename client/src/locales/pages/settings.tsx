import { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { setLocale } from "@/lib/i18n";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { Settings as SettingsIcon, Globe, Mic, Shield, Volume2 } from "lucide-react";

interface VoiceOption {
  id: string;
  name: string;
  gender: string;
  pitch?: number;
  rate?: number;
  style?: string;
}

interface InfinitySettings {
  voiceEnabled: boolean;
  pushToTalk: boolean;
  readBackMandatory: boolean;
  confidenceThreshold: number;
  manualOnly: boolean;
  highRiskTyped: boolean;
  dualControl: boolean;
  voiceGender: "male" | "female";
  voiceLang: string;
  ttsEnabled: boolean;
  voiceId: string;
}

const defaultSettings: InfinitySettings = {
  voiceEnabled: false,
  pushToTalk: true,
  readBackMandatory: true,
  confidenceThreshold: 60,
  manualOnly: true,
  highRiskTyped: true,
  dualControl: true,
  voiceGender: "female",
  voiceLang: "auto",
  ttsEnabled: true,
  voiceId: "",
};

function loadSettings(): InfinitySettings {
  try {
    const stored = localStorage.getItem("infinity-settings");
    if (stored) {
      return { ...defaultSettings, ...JSON.parse(stored) };
    }
  } catch {}
  return { ...defaultSettings };
}

export default function Settings() {
  const { t, i18n } = useTranslation();
  const { toast } = useToast();
  const [settings, setSettings] = useState<InfinitySettings>(loadSettings);
  const [voices, setVoices] = useState<Record<string, VoiceOption[]>>({});

  const currentLocale = i18n.language || "en-US";

  useEffect(() => {
    fetch("/api/tts/voices")
      .then((r) => r.json())
      .then((data) => setVoices(data))
      .catch(() => {});
  }, []);

  function handleLocaleChange(value: string) {
    setLocale(value);
  }

  function updateSetting<K extends keyof InfinitySettings>(key: K, value: InfinitySettings[K]) {
    setSettings((prev) => ({ ...prev, [key]: value }));
  }

  function handleSave() {
    localStorage.setItem("infinity-settings", JSON.stringify(settings));
    toast({
      title: t("common.success"),
      description: t("settings.saved"),
    });
  }

  function getAvailableVoices(): VoiceOption[] {
    const lang = settings.voiceLang === "auto" ? currentLocale : settings.voiceLang;
    const langVoices = voices[lang] || voices[lang.split("-")[0]] || [];
    if (settings.voiceGender) {
      const filtered = langVoices.filter((v) => v.gender === settings.voiceGender);
      return filtered.length > 0 ? filtered : langVoices;
    }
    return langVoices;
  }

  function handleTestVoice() {
    const lang = settings.voiceLang === "auto" ? currentLocale : settings.voiceLang;
    const isArabic = lang.startsWith("ar");
    const testText = isArabic
      ? "مرحباً، أنا آيس، كيانك الذكي. أنا جاهز لخدمتك."
      : "Hello, I am Infinity, your intelligent entity. I am ready to serve you.";

    const selectedVoiceDef = settings.voiceId
      ? availableVoices.find(v => v.id === settings.voiceId)
      : undefined;

    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();

      const trySpeak = () => {
        const utterance = new SpeechSynthesisUtterance(testText);
        utterance.lang = lang;
        utterance.volume = 1.0;

        const pitch = selectedVoiceDef?.pitch ?? (settings.voiceGender === "male" ? 0.85 : 1.1);
        const rate = selectedVoiceDef?.rate ?? 1.0;
        utterance.pitch = pitch;
        utterance.rate = rate;

        const browserVoices = window.speechSynthesis.getVoices();
        const langPrefix = lang.split("-")[0];
        const matchingVoices = browserVoices.filter(v => v.lang.startsWith(langPrefix));

        if (matchingVoices.length > 0) {
          if (isArabic) {
            const saVoices = matchingVoices.filter(v => v.lang.toLowerCase() === "ar-sa");
            utterance.voice = saVoices.length > 0 ? saVoices[0] : matchingVoices[0];
          } else {
            utterance.voice = matchingVoices[0];
          }
        }

        utterance.onerror = () => {
          fallbackToServerTTS(testText, lang, settings.voiceId);
        };

        window.speechSynthesis.speak(utterance);
      };

      const browserVoices = window.speechSynthesis.getVoices();
      if (browserVoices.length === 0) {
        window.speechSynthesis.onvoiceschanged = () => {
          window.speechSynthesis.onvoiceschanged = null;
          trySpeak();
        };
        setTimeout(() => {
          if (window.speechSynthesis.getVoices().length === 0) {
            fallbackToServerTTS(testText, lang, settings.voiceId);
          }
        }, 2000);
      } else {
        trySpeak();
      }
    } else {
      fallbackToServerTTS(testText, lang, settings.voiceId);
    }
  }

  function fallbackToServerTTS(text: string, lang: string, voiceId: string) {
    const params = new URLSearchParams({ text, lang });
    if (voiceId) params.set("voice", voiceId);
    const audio = new Audio(`/api/tts?${params.toString()}`);
    audio.play().catch(() => {
      toast({ title: t("common.error"), description: "TTS failed", variant: "destructive" });
    });
  }

  const availableVoices = getAvailableVoices();

  return (
    <div className="h-full overflow-y-auto p-8">
      <div className="max-w-4xl mx-auto">
        <h1 className="text-3xl font-bold text-foreground mb-8 flex items-center gap-3" data-testid="text-settings-title">
          <SettingsIcon className="w-7 h-7" />
          {t("settings.title")}
        </h1>

        <div className="space-y-6">

          <div className="border border-border rounded-lg overflow-hidden" data-testid="section-language-settings">
            <div className="px-4 py-3 bg-muted/50 text-sm font-medium flex items-center gap-2">
              <Globe className="w-4 h-4 text-muted-foreground" />
              {t("settings.language.title")}
            </div>
            <div className="px-4 py-3 border-t border-border flex items-center justify-between gap-4">
              <Label htmlFor="locale-select" data-testid="label-language">
                {t("settings.language.locale")}
              </Label>
              <Select value={currentLocale} onValueChange={handleLocaleChange} data-testid="select-locale">
                <SelectTrigger className="w-48" id="locale-select" data-testid="select-locale-trigger">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ar-SA" data-testid="select-locale-ar">ar-SA العربية</SelectItem>
                  <SelectItem value="en-US" data-testid="select-locale-en">en-US English</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="border border-border rounded-lg overflow-hidden" data-testid="section-voinfinity-settings">
            <div className="px-4 py-3 bg-muted/50 text-sm font-medium flex items-center gap-2">
              <Volume2 className="w-4 h-4 text-muted-foreground" />
              {t("settings.voice.title")}
            </div>
            <div className="px-4 py-3 border-t border-border flex items-center justify-between gap-4">
              <Label htmlFor="tts-enabled" data-testid="label-tts-enabled">
                {t("settings.voice.ttsEnabled", "Text-to-Speech")}
              </Label>
              <Switch
                id="tts-enabled"
                checked={settings.ttsEnabled}
                onCheckedChange={(v) => updateSetting("ttsEnabled", v)}
                data-testid="switch-tts-enabled"
              />
            </div>
            <div className="px-4 py-3 border-t border-border flex items-center justify-between gap-4">
              <Label data-testid="label-voice-lang">
                {t("settings.voice.voiceLang", "Voice Language")}
              </Label>
              <Select value={settings.voiceLang} onValueChange={(v) => {
                updateSetting("voiceLang", v);
                updateSetting("voiceId", "");
              }}>
                <SelectTrigger className="w-48" data-testid="select-voice-lang-trigger">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="auto" data-testid="select-voice-lang-auto">
                    {t("settings.voice.auto", "Auto-detect")}
                  </SelectItem>
                  <SelectItem value="ar-SA" data-testid="select-voice-lang-ar">
                    العربية (ar-SA)
                  </SelectItem>
                  <SelectItem value="en-US" data-testid="select-voice-lang-en">
                    English (en-US)
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="px-4 py-3 border-t border-border flex items-center justify-between gap-4">
              <Label data-testid="label-voice-gender">
                {t("settings.voice.gender", "Voice Gender")}
              </Label>
              <Select value={settings.voiceGender} onValueChange={(v) => {
                updateSetting("voiceGender", v as "male" | "female");
                updateSetting("voiceId", "");
              }}>
                <SelectTrigger className="w-48" data-testid="select-voice-gender-trigger">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="female" data-testid="select-voice-female">
                    {t("settings.voice.female", "Female")}
                  </SelectItem>
                  <SelectItem value="male" data-testid="select-voice-male">
                    {t("settings.voice.male", "Male")}
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
            {availableVoices.length > 0 && (
              <div className="px-4 py-3 border-t border-border flex items-center justify-between gap-4">
                <Label data-testid="label-voice-id">
                  {t("settings.voice.neuralVoice", "Neural Voice")}
                </Label>
                <Select
                  value={settings.voiceId || "auto-select"}
                  onValueChange={(v) => updateSetting("voiceId", v === "auto-select" ? "" : v)}
                >
                  <SelectTrigger className="w-48" data-testid="select-voice-id-trigger">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="auto-select" data-testid="select-voice-auto">
                      {t("settings.voice.autoSelect", "Auto-select")}
                    </SelectItem>
                    {availableVoices.map((v) => (
                      <SelectItem key={v.id} value={v.id} data-testid={`select-voice-${v.id}`}>
                        {v.name} - {v.style || (v.gender === "male" ? t("settings.voice.male", "Male") : t("settings.voice.female", "Female"))}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            <div className="px-4 py-3 border-t border-border">
              <div className="rounded-md bg-muted/50 p-3 text-xs text-muted-foreground" data-testid="text-voice-engine">
                {t("settings.voice.engineInfo", "Powered by Web Speech API + Google TTS - 24 Arabic voices (12 male, 12 female) and 16 English voices with unique pitch and speed")}
              </div>
            </div>
            <div className="px-4 py-3 border-t border-border">
              <Button variant="outline" onClick={handleTestVoice} className="w-full gap-2" data-testid="button-test-voice">
                <Volume2 className="w-4 h-4" />
                {t("settings.voice.testVoice", "Test Voice")}
              </Button>
            </div>
          </div>

          <div className="border border-border rounded-lg overflow-hidden" data-testid="section-mic-settings">
            <div className="px-4 py-3 bg-muted/50 text-sm font-medium flex items-center gap-2">
              <Mic className="w-4 h-4 text-muted-foreground" />
              {t("settings.voice.micTitle", "Microphone Settings")}
            </div>
            <div className="px-4 py-3 border-t border-border flex items-center justify-between gap-4">
              <Label htmlFor="voice-enabled" data-testid="label-voice-enabled">
                {t("settings.voice.enabled")}
              </Label>
              <Switch
                id="voice-enabled"
                checked={settings.voiceEnabled}
                onCheckedChange={(v) => updateSetting("voiceEnabled", v)}
                data-testid="switch-voice-enabled"
              />
            </div>
            <div className="px-4 py-3 border-t border-border flex items-center justify-between gap-4">
              <Label htmlFor="push-to-talk" data-testid="label-push-to-talk">
                {t("settings.voice.pushToTalk")}
              </Label>
              <Switch
                id="push-to-talk"
                checked={settings.pushToTalk}
                onCheckedChange={(v) => updateSetting("pushToTalk", v)}
                data-testid="switch-push-to-talk"
              />
            </div>
            <div className="px-4 py-3 border-t border-border flex items-center justify-between gap-4">
              <Label htmlFor="read-back" data-testid="label-read-back">
                {t("settings.voice.readBackMandatory")}
              </Label>
              <Switch
                id="read-back"
                checked={settings.readBackMandatory}
                onCheckedChange={(v) => updateSetting("readBackMandatory", v)}
                data-testid="switch-read-back"
              />
            </div>
            <div className="px-4 py-3 border-t border-border">
              <div className="flex items-center justify-between gap-4 mb-2">
                <Label data-testid="label-confidence-threshold">
                  {t("settings.voice.confidenceThreshold")}
                </Label>
                <span className="text-sm font-mono text-muted-foreground" data-testid="text-confidence-value">
                  {settings.confidenceThreshold}%
                </span>
              </div>
              <Slider
                value={[settings.confidenceThreshold]}
                onValueChange={([v]) => updateSetting("confidenceThreshold", v)}
                min={0}
                max={100}
                step={1}
                data-testid="slider-confidence-threshold"
              />
            </div>
          </div>

          <div className="border border-border rounded-lg overflow-hidden" data-testid="section-governance-settings">
            <div className="px-4 py-3 bg-muted/50 text-sm font-medium flex items-center gap-2">
              <Shield className="w-4 h-4 text-muted-foreground" />
              {t("settings.governance.title")}
            </div>
            <div className="px-4 py-3 border-t border-border flex items-center justify-between gap-4">
              <Label htmlFor="manual-only" className="text-muted-foreground" data-testid="label-manual-only">
                {t("settings.governance.manualOnly")}
              </Label>
              <Switch
                id="manual-only"
                checked={true}
                disabled
                data-testid="switch-manual-only"
              />
            </div>
            <div className="px-4 py-3 border-t border-border flex items-center justify-between gap-4">
              <Label htmlFor="high-risk-typed" data-testid="label-high-risk-typed">
                {t("settings.governance.highRiskTyped")}
              </Label>
              <Switch
                id="high-risk-typed"
                checked={settings.highRiskTyped}
                onCheckedChange={(v) => updateSetting("highRiskTyped", v)}
                data-testid="switch-high-risk-typed"
              />
            </div>
            <div className="px-4 py-3 border-t border-border flex items-center justify-between gap-4">
              <Label htmlFor="dual-control" data-testid="label-dual-control">
                {t("settings.governance.dualControl")}
              </Label>
              <Switch
                id="dual-control"
                checked={settings.dualControl}
                onCheckedChange={(v) => updateSetting("dualControl", v)}
                data-testid="switch-dual-control"
              />
            </div>
          </div>

          <Button onClick={handleSave} className="w-full gap-2" data-testid="button-save-settings">
            <SettingsIcon className="w-4 h-4" />
            {t("settings.save")}
          </Button>
        </div>
      </div>
    </div>
  );
}

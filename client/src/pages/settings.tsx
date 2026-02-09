import { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { setLocale } from "@/lib/i18n";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { Settings as SettingsIcon, Globe, Mic, Shield } from "lucide-react";

interface IceSettings {
  voiceEnabled: boolean;
  pushToTalk: boolean;
  readBackMandatory: boolean;
  confidenceThreshold: number;
  manualOnly: boolean;
  highRiskTyped: boolean;
  dualControl: boolean;
}

const defaultSettings: IceSettings = {
  voiceEnabled: false,
  pushToTalk: true,
  readBackMandatory: true,
  confidenceThreshold: 60,
  manualOnly: true,
  highRiskTyped: true,
  dualControl: true,
};

function loadSettings(): IceSettings {
  try {
    const stored = localStorage.getItem("ice-settings");
    if (stored) {
      return { ...defaultSettings, ...JSON.parse(stored) };
    }
  } catch {}
  return { ...defaultSettings };
}

export default function Settings() {
  const { t, i18n } = useTranslation();
  const { toast } = useToast();
  const [settings, setSettings] = useState<IceSettings>(loadSettings);

  const currentLocale = i18n.language || "en-US";

  function handleLocaleChange(value: string) {
    setLocale(value);
  }

  function updateSetting<K extends keyof IceSettings>(key: K, value: IceSettings[K]) {
    setSettings((prev) => ({ ...prev, [key]: value }));
  }

  function handleSave() {
    localStorage.setItem("ice-settings", JSON.stringify(settings));
    toast({
      title: t("common.success"),
      description: t("settings.saved"),
    });
  }

  return (
    <div className="p-6 max-w-3xl mx-auto space-y-6">
      <div>
        <h1 className="text-xl font-bold flex items-center gap-2" data-testid="text-settings-title">
          <SettingsIcon className="w-5 h-5 text-primary" />
          {t("settings.title")}
        </h1>
        <p className="text-sm text-muted-foreground mt-0.5" data-testid="text-settings-subtitle">
          {t("settings.subtitle")}
        </p>
      </div>

      <Card data-testid="card-language-settings">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Globe className="w-4 h-4" />
            {t("settings.language.title")}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between gap-4 flex-wrap">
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
        </CardContent>
      </Card>

      <Card data-testid="card-voice-settings">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Mic className="w-4 h-4" />
            {t("settings.voice.title")}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="flex items-center justify-between gap-4 flex-wrap">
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
          <div className="flex items-center justify-between gap-4 flex-wrap">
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
          <div className="flex items-center justify-between gap-4 flex-wrap">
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
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-4 flex-wrap">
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
        </CardContent>
      </Card>

      <Card data-testid="card-governance-settings">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Shield className="w-4 h-4" />
            {t("settings.governance.title")}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="flex items-center justify-between gap-4 flex-wrap">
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
          <div className="flex items-center justify-between gap-4 flex-wrap">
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
          <div className="flex items-center justify-between gap-4 flex-wrap">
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
        </CardContent>
      </Card>

      <Button onClick={handleSave} className="w-full gap-2" data-testid="button-save-settings">
        <SettingsIcon className="w-4 h-4" />
        {t("settings.save")}
      </Button>
    </div>
  );
}

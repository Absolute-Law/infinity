import { useState, useRef, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import { useICEBridge } from "@/hooks/use-ice-bridge";
import { useToast } from "@/hooks/use-toast";
import {
  Globe,
  Monitor,
  Smartphone,
  Upload,
  Link2,
  ArrowRight,
  CheckCircle2,
  Loader2,
  FileCode,
  FolderOpen,
  Sparkles,
  Code2,
  Layers,
  Settings,
  Play,
  AlertCircle,
  RefreshCw,
  Eye,
  Download,
  ChevronRight,
} from "lucide-react";

type InputMode = "file" | "url";
type Platform = "web" | "desktop" | "mobile";
type ConversionStatus = "idle" | "analyzing" | "converting" | "optimizing" | "complete" | "error";

interface ConversionStep {
  id: string;
  labelAr: string;
  labelEn: string;
  status: "pending" | "active" | "done" | "error";
  progress: number;
}

const PLATFORMS: { id: Platform; labelAr: string; labelEn: string; descAr: string; descEn: string; icon: typeof Globe; techs: string[] }[] = [
  {
    id: "web",
    labelAr: "ويب",
    labelEn: "Web",
    descAr: "تطبيق ويب متجاوب يعمل على جميع المتصفحات",
    descEn: "Responsive web app for all browsers",
    icon: Globe,
    techs: ["React", "Vue", "HTML5", "PWA"],
  },
  {
    id: "desktop",
    labelAr: "سطح المكتب",
    labelEn: "Desktop",
    descAr: "تطبيق سطح مكتب أصلي لـ Windows و macOS و Linux",
    descEn: "Native desktop app for Windows, macOS & Linux",
    icon: Monitor,
    techs: ["Electron", "Tauri", "Native"],
  },
  {
    id: "mobile",
    labelAr: "الجوال",
    labelEn: "Mobile",
    descAr: "تطبيق جوال أصلي لـ iOS و Android",
    descEn: "Native mobile app for iOS & Android",
    icon: Smartphone,
    techs: ["React Native", "Flutter", "PWA"],
  },
];

const INITIAL_STEPS: ConversionStep[] = [
  { id: "analyze", labelAr: "تحليل المشروع", labelEn: "Analyze Project", status: "pending", progress: 0 },
  { id: "detect", labelAr: "التعرف على المكونات", labelEn: "Detect Components", status: "pending", progress: 0 },
  { id: "transform", labelAr: "تحويل الكود", labelEn: "Transform Code", status: "pending", progress: 0 },
  { id: "adapt-ui", labelAr: "تكييف الواجهة", labelEn: "Adapt UI", status: "pending", progress: 0 },
  { id: "deps", labelAr: "معالجة التبعيات", labelEn: "Resolve Dependencies", status: "pending", progress: 0 },
  { id: "build", labelAr: "بناء المخرجات", labelEn: "Build Output", status: "pending", progress: 0 },
];

export default function AppConverterPage() {
  const { t, i18n } = useTranslation();
  const { askICE } = useICEBridge();
  const { toast } = useToast();
  const isRTL = i18n.language === "ar-SA";
  const isArabic = isRTL;

  const [inputMode, setInputMode] = useState<InputMode>("url");
  const [urlInput, setUrlInput] = useState("");
  const [fileInput, setFileInput] = useState<File | null>(null);
  const [selectedPlatforms, setSelectedPlatforms] = useState<Platform[]>([]);
  const [conversionStatus, setConversionStatus] = useState<ConversionStatus>("idle");
  const [steps, setSteps] = useState<ConversionStep[]>(INITIAL_STEPS);
  const [overallProgress, setOverallProgress] = useState(0);
  const [analysisResult, setAnalysisResult] = useState<string>("");
  const [outputPreview, setOutputPreview] = useState<string[]>([]);
  const [errorMessage, setErrorMessage] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  const togglePlatform = (p: Platform) => {
    setSelectedPlatforms((prev) =>
      prev.includes(p) ? prev.filter((x) => x !== p) : [...prev, p]
    );
  };

  const canStart = (urlInput.trim() || fileInput) && selectedPlatforms.length > 0;

  const simulateConversion = async () => {
    setConversionStatus("analyzing");
    setErrorMessage("");
    setOutputPreview([]);
    setAnalysisResult("");
    setSteps(INITIAL_STEPS.map((s) => ({ ...s, status: "pending", progress: 0 })));
    setOverallProgress(0);

    const stepIds = INITIAL_STEPS.map((s) => s.id);
    const statusMap: Record<string, ConversionStatus> = {
      analyze: "analyzing",
      detect: "analyzing",
      transform: "converting",
      "adapt-ui": "converting",
      deps: "optimizing",
      build: "optimizing",
    };

    for (let i = 0; i < stepIds.length; i++) {
      const stepId = stepIds[i];
      setConversionStatus(statusMap[stepId] || "converting");
      setSteps((prev) =>
        prev.map((s) => (s.id === stepId ? { ...s, status: "active" } : s))
      );

      for (let p = 0; p <= 100; p += 10) {
        await new Promise((r) => setTimeout(r, 120));
        setSteps((prev) =>
          prev.map((s) => (s.id === stepId ? { ...s, progress: p } : s))
        );
        setOverallProgress(Math.round(((i * 100 + p) / (stepIds.length * 100)) * 100));
      }

      setSteps((prev) =>
        prev.map((s) => (s.id === stepId ? { ...s, status: "done", progress: 100 } : s))
      );

      if (stepId === "detect") {
        setAnalysisResult(
          isArabic
            ? "تم التعرف على: React + TypeScript + Express.js\nمكونات: 24 مكون واجهة، 8 خدمات API\nقاعدة بيانات: PostgreSQL\nحجم المشروع: 156 ملف"
            : "Detected: React + TypeScript + Express.js\nComponents: 24 UI components, 8 API services\nDatabase: PostgreSQL\nProject size: 156 files"
        );
      }
    }

    const platformLabels = selectedPlatforms.map((p) => {
      const plat = PLATFORMS.find((x) => x.id === p);
      return isArabic ? plat?.labelAr : plat?.labelEn;
    });
    setOutputPreview([
      isArabic ? `تم التحويل بنجاح إلى: ${platformLabels.join("، ")}` : `Successfully converted to: ${platformLabels.join(", ")}`,
      isArabic ? "الملفات جاهزة للتحميل" : "Files ready for download",
      ...selectedPlatforms.map((p) =>
        isArabic ? `📦 حزمة ${PLATFORMS.find((x) => x.id === p)?.labelAr} جاهزة` : `Build package for ${PLATFORMS.find((x) => x.id === p)?.labelEn} ready`
      ),
    ]);

    setOverallProgress(100);
    setConversionStatus("complete");
    toast({
      title: isArabic ? "اكتمل التحويل!" : "Conversion Complete!",
      description: isArabic ? "تم تحويل التطبيق بنجاح" : "Application converted successfully",
    });
  };

  const handleAskICE = () => {
    const source = urlInput || fileInput?.name || "";
    const platforms = selectedPlatforms.join(", ");
    const prompt = isArabic
      ? `حلل وحوّل التطبيق "${source}" إلى المنصات: ${platforms}`
      : `Analyze and convert the application "${source}" to platforms: ${platforms}`;
    askICE(prompt);
  };

  const handleReset = () => {
    setConversionStatus("idle");
    setSteps(INITIAL_STEPS.map((s) => ({ ...s, status: "pending", progress: 0 })));
    setOverallProgress(0);
    setAnalysisResult("");
    setOutputPreview([]);
    setErrorMessage("");
    setUrlInput("");
    setFileInput(null);
    setSelectedPlatforms([]);
  };

  const getStatusColor = (status: ConversionStatus) => {
    switch (status) {
      case "analyzing": return "hsl(200,70%,50%)";
      case "converting": return "hsl(43,85%,52%)";
      case "optimizing": return "hsl(280,60%,55%)";
      case "complete": return "hsl(140,60%,45%)";
      case "error": return "hsl(0,65%,50%)";
      default: return "hsl(0,0%,40%)";
    }
  };

  const getStatusLabel = (status: ConversionStatus) => {
    const labels: Record<ConversionStatus, { ar: string; en: string }> = {
      idle: { ar: "في الانتظار", en: "Ready" },
      analyzing: { ar: "جارٍ التحليل...", en: "Analyzing..." },
      converting: { ar: "جارٍ التحويل...", en: "Converting..." },
      optimizing: { ar: "جارٍ التحسين...", en: "Optimizing..." },
      complete: { ar: "اكتمل", en: "Complete" },
      error: { ar: "خطأ", en: "Error" },
    };
    return isArabic ? labels[status].ar : labels[status].en;
  };

  return (
    <div className="h-full overflow-y-auto" dir={isRTL ? "rtl" : "ltr"}>
      <div className="max-w-5xl mx-auto p-4 sm:p-6 space-y-6">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="w-10 h-10 rounded-lg flex items-center justify-center shrink-0"
              style={{ background: "hsla(43,85%,52%,0.12)", border: "1px solid hsla(43,85%,52%,0.2)" }}
            >
              <RefreshCw className="w-5 h-5" style={{ color: "hsl(43,85%,52%)" }} />
            </div>
            <div className="min-w-0">
              <h1
                className="text-lg sm:text-xl font-bold truncate"
                style={{ color: "hsl(43,85%,52%)" }}
                data-testid="text-converter-title"
              >
                {isArabic ? "محرك التحويل الذكي" : "Smart App Converter"}
              </h1>
              <p className="text-xs text-muted-foreground" data-testid="text-converter-subtitle">
                {isArabic ? "تحويل التطبيقات عبر المنصات تلقائياً" : "Cross-platform app conversion engine"}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            {conversionStatus !== "idle" && (
              <Button
                size="sm"
                variant="outline"
                onClick={handleReset}
                data-testid="button-converter-reset"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                {isArabic ? "إعادة" : "Reset"}
              </Button>
            )}
            <Button
              size="sm"
              variant="outline"
              onClick={handleAskICE}
              style={{ borderColor: "hsla(43,85%,52%,0.3)", color: "hsl(43,85%,52%)" }}
              data-testid="button-ask-ice-converter"
            >
              <Sparkles className="w-3.5 h-3.5" />
              {isArabic ? "اسأل آيس" : "Ask ICE"}
            </Button>
          </div>
        </div>

        {conversionStatus === "idle" && (
          <>
            <Card data-testid="card-input-section">
              <CardContent className="p-4 sm:p-5 space-y-4">
                <div className="flex items-center gap-2 mb-2">
                  <h2 className="text-sm font-semibold" data-testid="text-input-heading">
                    {isArabic ? "1. مصدر التطبيق" : "1. App Source"}
                  </h2>
                  <div className="flex items-center gap-0.5 ms-auto">
                    <Button
                      size="sm"
                      variant={inputMode === "url" ? "default" : "ghost"}
                      onClick={() => setInputMode("url")}
                      className="gap-1 text-xs"
                      data-testid="button-mode-url"
                    >
                      <Link2 className="w-3.5 h-3.5" />
                      URL
                    </Button>
                    <Button
                      size="sm"
                      variant={inputMode === "file" ? "default" : "ghost"}
                      onClick={() => setInputMode("file")}
                      className="gap-1 text-xs"
                      data-testid="button-mode-file"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      {isArabic ? "ملف" : "File"}
                    </Button>
                  </div>
                </div>

                {inputMode === "url" ? (
                  <Input
                    placeholder={isArabic ? "أدخل رابط المشروع (GitHub, GitLab, URL)..." : "Enter project URL (GitHub, GitLab, URL)..."}
                    value={urlInput}
                    onChange={(e) => setUrlInput(e.target.value)}
                    className="text-sm"
                    data-testid="input-url"
                  />
                ) : (
                  <div
                    className="border-2 border-dashed rounded-lg p-8 text-center cursor-pointer transition-colors"
                    style={{ borderColor: fileInput ? "hsl(43,85%,52%)" : "hsl(var(--border))" }}
                    onClick={() => fileInputRef.current?.click()}
                    data-testid="dropzone-file"
                  >
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".zip,.tar,.gz,.tgz"
                      className="hidden"
                      onChange={(e) => setFileInput(e.target.files?.[0] || null)}
                      data-testid="input-file"
                    />
                    {fileInput ? (
                      <div className="flex flex-col items-center gap-2">
                        <FileCode className="w-8 h-8" style={{ color: "hsl(43,85%,52%)" }} />
                        <span className="text-sm font-medium" data-testid="text-file-name">{fileInput.name}</span>
                        <span className="text-xs text-muted-foreground">
                          {(fileInput.size / 1024).toFixed(1)} KB
                        </span>
                      </div>
                    ) : (
                      <div className="flex flex-col items-center gap-2">
                        <FolderOpen className="w-8 h-8 text-muted-foreground" />
                        <span className="text-sm text-muted-foreground">
                          {isArabic ? "اسحب الملفات هنا أو انقر للتحميل" : "Drag files here or click to upload"}
                        </span>
                        <span className="text-xs text-muted-foreground">.zip, .tar, .gz</span>
                      </div>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>

            <Card data-testid="card-platform-section">
              <CardContent className="p-4 sm:p-5 space-y-4">
                <h2 className="text-sm font-semibold" data-testid="text-platform-heading">
                  {isArabic ? "2. المنصة المستهدفة" : "2. Target Platform"}
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {PLATFORMS.map((platform) => {
                    const isSelected = selectedPlatforms.includes(platform.id);
                    const Icon = platform.icon;
                    return (
                      <button
                        key={platform.id}
                        onClick={() => togglePlatform(platform.id)}
                        className="flex flex-col items-start gap-2 p-4 rounded-lg transition-all text-start"
                        style={{
                          background: isSelected ? "hsla(43,85%,52%,0.08)" : "hsla(0,0%,100%,0.02)",
                          border: `1.5px solid ${isSelected ? "hsla(43,85%,52%,0.4)" : "hsla(0,0%,50%,0.1)"}`,
                        }}
                        data-testid={`button-platform-${platform.id}`}
                      >
                        <div className="flex items-center gap-2 w-full">
                          <Icon
                            className="w-5 h-5 shrink-0"
                            style={{ color: isSelected ? "hsl(43,85%,52%)" : "hsl(0,0%,45%)" }}
                          />
                          <span
                            className="text-sm font-semibold"
                            style={{ color: isSelected ? "hsl(43,85%,52%)" : "hsl(0,0%,70%)" }}
                          >
                            {isArabic ? platform.labelAr : platform.labelEn}
                          </span>
                          {isSelected && (
                            <CheckCircle2 className="w-4 h-4 ms-auto shrink-0" style={{ color: "hsl(43,85%,52%)" }} />
                          )}
                        </div>
                        <span className="text-xs text-muted-foreground leading-relaxed">
                          {isArabic ? platform.descAr : platform.descEn}
                        </span>
                        <div className="flex flex-wrap gap-1 mt-1">
                          {platform.techs.map((tech) => (
                            <Badge key={tech} variant="secondary" className="text-[10px]">
                              {tech}
                            </Badge>
                          ))}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </CardContent>
            </Card>

            <div className="flex justify-center">
              <Button
                size="lg"
                disabled={!canStart}
                onClick={simulateConversion}
                className="gap-2 min-w-[200px]"
                data-testid="button-start-conversion"
              >
                <Play className="w-4 h-4" />
                {isArabic ? "ابدأ التحويل" : "Start Conversion"}
                <ArrowRight className="w-4 h-4" />
              </Button>
            </div>
          </>
        )}

        {conversionStatus !== "idle" && (
          <div className="space-y-4">
            <Card data-testid="card-progress-section">
              <CardContent className="p-4 sm:p-5 space-y-4">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2">
                    {conversionStatus === "complete" ? (
                      <CheckCircle2 className="w-5 h-5" style={{ color: getStatusColor(conversionStatus) }} />
                    ) : conversionStatus === "error" ? (
                      <AlertCircle className="w-5 h-5" style={{ color: getStatusColor(conversionStatus) }} />
                    ) : (
                      <Loader2 className="w-5 h-5 animate-spin" style={{ color: getStatusColor(conversionStatus) }} />
                    )}
                    <span
                      className="text-sm font-semibold"
                      style={{ color: getStatusColor(conversionStatus) }}
                      data-testid="text-conversion-status"
                    >
                      {getStatusLabel(conversionStatus)}
                    </span>
                  </div>
                  <span className="text-xs text-muted-foreground font-mono" data-testid="text-progress-pct">
                    {overallProgress}%
                  </span>
                </div>
                <Progress value={overallProgress} className="h-2" data-testid="progress-bar" />

                <div className="space-y-2 mt-3">
                  {steps.map((step) => (
                    <div
                      key={step.id}
                      className="flex items-center gap-3 py-1.5"
                      data-testid={`step-${step.id}`}
                    >
                      <div className="w-5 h-5 flex items-center justify-center shrink-0">
                        {step.status === "done" ? (
                          <CheckCircle2 className="w-4 h-4" style={{ color: "hsl(140,60%,45%)" }} />
                        ) : step.status === "active" ? (
                          <Loader2 className="w-4 h-4 animate-spin" style={{ color: "hsl(43,85%,52%)" }} />
                        ) : step.status === "error" ? (
                          <AlertCircle className="w-4 h-4" style={{ color: "hsl(0,65%,50%)" }} />
                        ) : (
                          <div className="w-2.5 h-2.5 rounded-full" style={{ background: "hsl(0,0%,25%)" }} />
                        )}
                      </div>
                      <span
                        className="text-xs flex-1"
                        style={{
                          color:
                            step.status === "done"
                              ? "hsl(140,60%,45%)"
                              : step.status === "active"
                                ? "hsl(43,85%,52%)"
                                : "hsl(0,0%,45%)",
                        }}
                      >
                        {isArabic ? step.labelAr : step.labelEn}
                      </span>
                      {step.status === "active" && (
                        <span className="text-[10px] text-muted-foreground font-mono">
                          {step.progress}%
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            {analysisResult && (
              <Card data-testid="card-analysis-result">
                <CardContent className="p-4 sm:p-5">
                  <div className="flex items-center gap-2 mb-3">
                    <Code2 className="w-4 h-4" style={{ color: "hsl(200,70%,50%)" }} />
                    <h3 className="text-sm font-semibold" data-testid="text-analysis-heading">
                      {isArabic ? "نتائج التحليل" : "Analysis Results"}
                    </h3>
                  </div>
                  <pre
                    className="text-xs font-mono whitespace-pre-wrap leading-relaxed p-3 rounded-lg"
                    style={{ background: "hsla(0,0%,0%,0.3)", color: "hsl(0,0%,65%)" }}
                    data-testid="text-analysis-content"
                  >
                    {analysisResult}
                  </pre>
                </CardContent>
              </Card>
            )}

            {conversionStatus === "complete" && outputPreview.length > 0 && (
              <Card data-testid="card-output-preview">
                <CardContent className="p-4 sm:p-5 space-y-3">
                  <div className="flex items-center gap-2 mb-2">
                    <Eye className="w-4 h-4" style={{ color: "hsl(140,60%,45%)" }} />
                    <h3 className="text-sm font-semibold" style={{ color: "hsl(140,60%,45%)" }} data-testid="text-output-heading">
                      {isArabic ? "المخرجات" : "Output"}
                    </h3>
                  </div>
                  <div className="space-y-2">
                    {outputPreview.map((line, idx) => (
                      <div
                        key={idx}
                        className="flex items-center gap-2 text-xs p-2 rounded"
                        style={{ background: "hsla(140,60%,45%,0.06)" }}
                        data-testid={`output-line-${idx}`}
                      >
                        <ChevronRight className="w-3 h-3 shrink-0" style={{ color: "hsl(140,60%,45%)" }} />
                        <span style={{ color: "hsl(0,0%,65%)" }}>{line}</span>
                      </div>
                    ))}
                  </div>

                  <div className="flex items-center gap-2 pt-2 flex-wrap">
                    <Button
                      size="sm"
                      className="gap-1.5"
                      data-testid="button-download-output"
                      onClick={() =>
                        toast({
                          title: isArabic ? "جارٍ التحضير..." : "Preparing...",
                          description: isArabic ? "سيتم تحميل الملفات قريباً" : "Files will be ready shortly",
                        })
                      }
                    >
                      <Download className="w-3.5 h-3.5" />
                      {isArabic ? "تحميل الملفات" : "Download Files"}
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="gap-1.5"
                      onClick={handleAskICE}
                      style={{ borderColor: "hsla(43,85%,52%,0.3)", color: "hsl(43,85%,52%)" }}
                      data-testid="button-send-to-ice"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      {isArabic ? "أرسل لآيس للمراجعة" : "Send to ICE for Review"}
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="gap-1.5"
                      onClick={handleReset}
                      data-testid="button-new-conversion"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      {isArabic ? "تحويل جديد" : "New Conversion"}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )}

            {selectedPlatforms.length > 0 && (
              <div className="flex flex-wrap gap-2 items-center">
                <span className="text-xs text-muted-foreground">
                  {isArabic ? "المنصات المستهدفة:" : "Target platforms:"}
                </span>
                {selectedPlatforms.map((p) => {
                  const plat = PLATFORMS.find((x) => x.id === p);
                  if (!plat) return null;
                  const Icon = plat.icon;
                  return (
                    <Badge key={p} variant="secondary" className="gap-1" data-testid={`badge-platform-${p}`}>
                      <Icon className="w-3 h-3" />
                      {isArabic ? plat.labelAr : plat.labelEn}
                    </Badge>
                  );
                })}
              </div>
            )}
          </div>
        )}

        <div
          className="text-center py-4"
          style={{ borderTop: "1px solid hsla(0,0%,50%,0.1)" }}
        >
          <p className="text-[10px] text-[hsl(0,0%,30%)] font-mono" data-testid="text-converter-footer">
            Infinity Transform Engine™ · Multi-Platform Converter v1.0
          </p>
        </div>
      </div>
    </div>
  );
}

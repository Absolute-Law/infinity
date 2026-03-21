import { useState, useRef, useEffect, useCallback } from "react";
import { useTranslation } from "react-i18next";
import { useQuery } from "@tanstack/react-query";
import { queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useSearch } from "wouter";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

import {
  Search,
  Send,
  Globe,
  ShoppingCart,
  Smartphone,
  UtensilsCrossed,
  FileText,
  LayoutDashboard,
  Brain,
  Compass,
  Code2,
  Server,
  Database,
  ArrowRight,
  ArrowDown,
  CheckCircle2,
  Loader2,
  Sparkles,
  Rocket,
  Eye,
  Download,
  FolderOpen,
  ChevronRight,
  Terminal,
  Gamepad2,
  Play,
  X,
  FileCode,
  Folder,
  AlertCircle,
  Package,
  CircleDot,
  Activity,
  Monitor,
  Clock,
  Hash,
  Maximize2,
  Minimize2,
  PanelLeftClose,
  PanelLeftOpen,
  RotateCcw,
  Settings,
  Layers,
} from "lucide-react";

function useDeviceType(): "mobile" | "tablet" | "desktop" {
  const [device, setDevice] = useState<"mobile" | "tablet" | "desktop">(() => {
    const w = window.innerWidth;
    if (w < 768) return "mobile";
    if (w <= 1024) return "tablet";
    return "desktop";
  });

  useEffect(() => {
    const handler = () => {
      const w = window.innerWidth;
      if (w < 768) setDevice("mobile");
      else if (w <= 1024) setDevice("tablet");
      else setDevice("desktop");
    };
    window.addEventListener("resize", handler);
    return () => window.removeEventListener("resize", handler);
  }, []);

  return device;
}

const CATEGORIES = [
  { id: "all", icon: Compass, labelKey: "builder.catAll" },
  { id: "website", icon: Globe, labelKey: "builder.catWebsite" },
  { id: "ecommerce", icon: ShoppingCart, labelKey: "builder.catEcommerce" },
  { id: "mobile", icon: Smartphone, labelKey: "builder.catMobile" },
  { id: "restaurant", icon: UtensilsCrossed, labelKey: "builder.catRestaurant" },
  { id: "landing", icon: FileText, labelKey: "builder.catLanding" },
  { id: "dashboard", icon: LayoutDashboard, labelKey: "builder.catDashboard" },
  { id: "ai-ml", icon: Brain, labelKey: "builder.catAIML" },
  { id: "game", icon: Gamepad2, labelKey: "builder.catGame" },
  { id: "api", icon: Server, labelKey: "builder.catAPI" },
  { id: "tool", icon: Settings, labelKey: "builder.catTool" },
];

const TEMPLATES = [
  { id: "empty", nameKey: "builder.tplEmpty", descKey: "builder.tplEmptyDesc", category: "all", icon: Code2, color: "from-slate-500 to-slate-700" },
  { id: "html", nameKey: "builder.tplHTML", descKey: "builder.tplHTMLDesc", category: "website", icon: Globe, color: "from-orange-500 to-red-600" },
  { id: "node", nameKey: "builder.tplNode", descKey: "builder.tplNodeDesc", category: "api", icon: Server, color: "from-green-500 to-emerald-700" },
  { id: "react", nameKey: "builder.tplReact", descKey: "builder.tplReactDesc", category: "website", icon: Code2, color: "from-cyan-400 to-blue-600" },
  { id: "python", nameKey: "builder.tplPython", descKey: "builder.tplPythonDesc", category: "tool", icon: Terminal, color: "from-yellow-400 to-amber-600" },
  { id: "game-html", nameKey: "builder.tplGame", descKey: "builder.tplGameDesc", category: "game", icon: Gamepad2, color: "from-rose-500 to-pink-600" },
  { id: "api", nameKey: "builder.tplAPI", descKey: "builder.tplAPIDesc", category: "api", icon: Server, color: "from-blue-500 to-indigo-700" },
  { id: "fullstack", nameKey: "builder.tplFullstack", descKey: "builder.tplFullstackDesc", category: "website", icon: Code2, color: "from-indigo-500 to-blue-700" },
  { id: "dashboard", nameKey: "builder.tplDashboard", descKey: "builder.tplDashboardDesc", category: "dashboard", icon: LayoutDashboard, color: "from-teal-500 to-emerald-700" },
  { id: "ecommerce", nameKey: "builder.tplEcommerce", descKey: "builder.tplEcommerceDesc", category: "ecommerce", icon: ShoppingCart, color: "from-emerald-400 to-green-700" },
  { id: "mobile-pwa", nameKey: "builder.tplMobilePWA", descKey: "builder.tplMobilePWADesc", category: "mobile", icon: Smartphone, color: "from-pink-500 to-rose-700" },
  { id: "ai-ml", nameKey: "builder.tplAIML", descKey: "builder.tplAIMLDesc", category: "ai-ml", icon: Brain, color: "from-amber-500 to-orange-700" },
  { id: "mobile-native", nameKey: "builder.tplMobileNative", descKey: "builder.tplMobileNativeDesc", category: "mobile", icon: Smartphone, color: "from-sky-400 to-blue-700" },
  { id: "system-tool", nameKey: "builder.tplSystemTool", descKey: "builder.tplSystemToolDesc", category: "tool", icon: Settings, color: "from-gray-500 to-zinc-700" },
];

const STEPS = [
  { id: 1, labelKey: "builder.stepDescribe", icon: FileText },
  { id: 2, labelKey: "builder.stepPlan", icon: Sparkles },
  { id: 3, labelKey: "builder.stepGenerate", icon: Code2 },
  { id: 4, labelKey: "builder.stepPreview", icon: Eye },
  { id: 5, labelKey: "builder.stepDeploy", icon: Rocket },
];

interface FileNode {
  name: string;
  path: string;
  type: "file" | "dir";
  size?: number;
  children?: FileNode[];
}

interface ToolCallInfo {
  tool: string;
  args: Record<string, any>;
  id: string;
  round: number;
  success?: boolean;
  timestamp?: number;
}

interface TerminalEntry {
  type: "system" | "tool" | "result" | "error" | "info" | "ai";
  text: string;
  timestamp: number;
  toolName?: string;
  success?: boolean;
}

const TOOL_ICONS: Record<string, typeof Code2> = {
  create_project: FolderOpen,
  write_file: FileCode,
  read_file: FileText,
  execute_shell: Terminal,
  install_packages: Package,
  analyze_code: Search,
  package_project: Download,
  edit_file: Code2,
  delete_path: X,
  list_directory: Folder,
  find_files: Search,
  run_javascript: Play,
  run_python: Play,
  web_fetch: Globe,
  http_request: Globe,
  download_file: Download,
  run_sql: Database,
  search_files: Search,
  move_rename: ArrowRight,
  copy_path: Folder,
  file_info: FileText,
  system_info: Server,
  translate_text: Globe,
  wikipedia_search: Search,
  web_search: Search,
  get_weather: Globe,
};

function getToolIcon(toolName: string) {
  return TOOL_ICONS[toolName] || Terminal;
}

function getToolLabel(toolName: string, t: any): string {
  const labels: Record<string, string> = {
    create_project: t("builder.toolCreateProject", "Create Project"),
    write_file: t("builder.toolWriteFile", "Write File"),
    read_file: t("builder.toolReadFile", "Read File"),
    execute_shell: t("builder.toolShell", "Execute Command"),
    install_packages: t("builder.toolInstall", "Install Packages"),
    analyze_code: t("builder.toolAnalyze", "Analyze Code"),
    package_project: t("builder.toolPackage", "Package Project"),
    edit_file: t("builder.toolEditFile", "Edit File"),
    delete_path: t("builder.toolDelete", "Delete"),
    list_directory: t("builder.toolListDir", "List Directory"),
    find_files: t("builder.toolFindFiles", "Find Files"),
    search_files: t("builder.toolSearchFiles", "Search Files"),
    run_javascript: t("builder.toolRunJS", "Run JavaScript"),
    run_python: t("builder.toolRunPython", "Run Python"),
    web_fetch: t("builder.toolWebFetch", "Fetch URL"),
    download_file: t("builder.toolDownloadFile", "Download File"),
    run_sql: t("builder.toolRunSQL", "Run SQL"),
  };
  return labels[toolName] || toolName;
}

function FileTreeView({ node, depth = 0 }: { node: FileNode; depth?: number }) {
  const [expanded, setExpanded] = useState(depth < 2);

  if (node.type === "dir") {
    return (
      <div>
        <button
          className="flex items-center gap-1.5 py-1 px-1 w-full text-left text-xs hover-elevate rounded"
          style={{ paddingInlineStart: `${depth * 14 + 4}px` }}
          onClick={() => setExpanded(!expanded)}
          data-testid={`file-tree-dir-${node.name}`}
        >
          <ChevronRight className={`w-3 h-3 text-[hsl(0,0%,40%)] transition-transform ${expanded ? "rotate-90" : ""}`} />
          <Folder className="w-3.5 h-3.5 text-[hsl(43,85%,52%)]" />
          <span className="text-[hsl(0,0%,70%)]">{node.name}</span>
        </button>
        {expanded && node.children?.map((child) => (
          <FileTreeView key={child.path} node={child} depth={depth + 1} />
        ))}
      </div>
    );
  }

  return (
    <div
      className="flex items-center gap-1.5 py-1 px-1 text-xs text-[hsl(0,0%,50%)]"
      style={{ paddingInlineStart: `${depth * 14 + 4}px` }}
      data-testid={`file-tree-file-${node.name}`}
    >
      <FileCode className="w-3.5 h-3.5 text-[hsl(0,0%,35%)]" />
      <span className="truncate">{node.name}</span>
    </div>
  );
}

export default function BuilderPage() {
  const { t, i18n } = useTranslation();
  const { toast } = useToast();
  const isRTL = i18n.language === "ar-SA";
  const inputRef = useRef<HTMLInputElement>(null);
  const terminalRef = useRef<HTMLDivElement>(null);

  const searchString = useSearch();
  const urlParams = new URLSearchParams(searchString);
  const initialPrompt = urlParams.get("prompt") || "";

  const [prompt, setPrompt] = useState(initialPrompt);
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [currentStep, setCurrentStep] = useState(1);
  const [selectedTemplate, setSelectedTemplate] = useState<string | null>(null);
  const [projectName, setProjectName] = useState("");
  const [generatedProject, setGeneratedProject] = useState<string | null>(null);
  const [showPreview, setShowPreview] = useState(false);
  const [autoTriggered, setAutoTriggered] = useState(false);
  const [showSidebar, setShowSidebar] = useState(() => window.innerWidth >= 768);

  const [showNextSteps, setShowNextSteps] = useState(false);
  const [downloadDevice, setDownloadDevice] = useState("");
  const [iframeLoaded, setIframeLoaded] = useState(false);
  const deviceType = useDeviceType();

  const [isGeneratingPlan, setIsGeneratingPlan] = useState(false);
  const [planText, setPlanText] = useState("");
  const [planError, setPlanError] = useState("");

  const [isBuilding, setIsBuilding] = useState(false);
  const [buildToolCalls, setBuildToolCalls] = useState<ToolCallInfo[]>([]);
  const [buildProgress, setBuildProgress] = useState("");
  const [buildError, setBuildError] = useState("");
  const [buildResponse, setBuildResponse] = useState("");
  const [elapsedTime, setElapsedTime] = useState(0);
  const [terminalEntries, setTerminalEntries] = useState<TerminalEntry[]>([]);

  useEffect(() => {
    if (initialPrompt && !autoTriggered && currentStep === 1) {
      setAutoTriggered(true);
      const autoDetect = detectTemplateFromPrompt(initialPrompt);
      if (autoDetect) {
        setSelectedTemplate(autoDetect);
      }
      const cleanName = initialPrompt.trim().split(/\s+/).slice(0, 3).join("-").toLowerCase().replace(/[^a-z0-9\u0600-\u06FF-]/g, "").replace(/-{2,}/g, "-").replace(/^-|-$/g, "") || "infinity-project";
      setProjectName(cleanName);
      startPlanGeneration(initialPrompt, autoDetect || "empty", cleanName);
    }
  }, [initialPrompt, autoTriggered]);

  useEffect(() => {
    let interval: any;
    if (isBuilding || isGeneratingPlan) {
      setElapsedTime(0);
      interval = setInterval(() => setElapsedTime(prev => prev + 1), 1000);
    }
    return () => clearInterval(interval);
  }, [isBuilding, isGeneratingPlan]);

  useEffect(() => {
    setIframeLoaded(false);
  }, [generatedProject]);

  useEffect(() => {
    if (terminalRef.current) {
      terminalRef.current.scrollTop = terminalRef.current.scrollHeight;
    }
  }, [terminalEntries, buildResponse, planText]);

  const filteredTemplates = TEMPLATES.filter((tmpl) => {
    const matchesCategory = selectedCategory === "all" || tmpl.category === selectedCategory;
    const matchesSearch = searchQuery === "" ||
      t(tmpl.nameKey).toLowerCase().includes(searchQuery.toLowerCase()) ||
      t(tmpl.descKey).toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  const { data: projectFiles } = useQuery<FileNode[]>({
    queryKey: ["/api/projects", generatedProject, "files"],
    enabled: !!generatedProject && currentStep >= 4,
  });

  const addTerminalEntry = useCallback((entry: Omit<TerminalEntry, "timestamp">) => {
    setTerminalEntries(prev => [...prev, { ...entry, timestamp: Date.now() }]);
  }, []);

  const startPlanGeneration = async (description: string, template: string, name: string) => {
    setIsGeneratingPlan(true);
    setPlanText("");
    setPlanError("");
    setCurrentStep(2);
    setTerminalEntries([]);
    addTerminalEntry({ type: "system", text: `$ infinity plan --project="${name}" --template="${template}"` });
    addTerminalEntry({ type: "info", text: t("builder.analyzingRequirements", "Analyzing project requirements...") });

    try {
      const response = await fetch("/api/builder/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: description,
          template,
          projectName: name,
          phase: "plan",
        }),
      });

      if (!response.ok) {
        const errText = await response.text().catch(() => "");
        throw new Error(errText || "Failed to generate plan");
      }

      const reader = response.body?.getReader();
      const decoder = new TextDecoder();
      let accumulated = "";

      if (reader) {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          const text = decoder.decode(value, { stream: true });
          const lines = text.split("\n");
          for (const line of lines) {
            if (line.startsWith("data: ")) {
              try {
                const event = JSON.parse(line.slice(6));
                if (event.type === "token" && event.content) {
                  accumulated += event.content;
                  setPlanText(accumulated);
                }
                if (event.type === "error") {
                  setPlanError(event.error || "Plan generation failed");
                  addTerminalEntry({ type: "error", text: `ERROR: ${event.error || "Plan generation failed"}` });
                }
                if (event.type === "done") {
                  addTerminalEntry({ type: "info", text: t("builder.planComplete", "Plan generated successfully") });
                  break;
                }
              } catch {}
            }
          }
        }
      }
    } catch (err: any) {
      setPlanError(err.message || "Failed to generate plan");
      addTerminalEntry({ type: "error", text: `ERROR: ${err.message || "Failed to generate plan"}` });
      setIsGeneratingPlan(false);
      return;
    }
    setIsGeneratingPlan(false);
    addTerminalEntry({ type: "info", text: t("builder.autoApprove", "Auto-approving plan... starting build in 2 seconds") });
    setTimeout(() => {
      startProjectBuild();
    }, 2000);
  };

  const startProjectBuild = async () => {
    setCurrentStep(3);
    setIsBuilding(true);
    setBuildToolCalls([]);
    setBuildProgress("");
    setBuildError("");
    setBuildResponse("");
    setTerminalEntries([]);
    addTerminalEntry({ type: "system", text: `$ infinity build --project="${projectName}"` });
    addTerminalEntry({ type: "info", text: t("builder.startingBuild", "Starting build process...") });

    try {
      const response = await fetch("/api/builder/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt,
          template: selectedTemplate || "empty",
          projectName,
          phase: "build",
        }),
      });

      if (!response.ok) {
        const errText = await response.text().catch(() => "");
        throw new Error(errText || "Failed to start build");
      }

      const reader = response.body?.getReader();
      const decoder = new TextDecoder();
      let accumulated = "";

      if (reader) {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          const text = decoder.decode(value, { stream: true });
          const lines = text.split("\n");
          for (const line of lines) {
            if (line.startsWith("data: ")) {
              try {
                const event = JSON.parse(line.slice(6));

                if (event.type === "token" && event.content) {
                  accumulated += event.content;
                  setBuildResponse(accumulated);
                }

                if (event.type === "tool_call") {
                  const label = getToolLabel(event.tool, t);
                  const detail = event.args?.path || event.args?.file_path || event.args?.name || event.args?.command?.slice(0, 60) || "";
                  setBuildProgress(label);
                  setBuildToolCalls(prev => [...prev, {
                    tool: event.tool,
                    args: event.args || {},
                    id: event.id,
                    round: event.round || 0,
                    timestamp: Date.now(),
                  }]);
                  addTerminalEntry({
                    type: "tool",
                    text: `[${label}] ${detail}`,
                    toolName: event.tool,
                  });
                }

                if (event.type === "tool_result") {
                  const result = event.result;
                  const success = result?.success !== false && !result?.error;
                  setBuildToolCalls(prev =>
                    prev.map(tc => tc.id === event.id ? { ...tc, success } : tc)
                  );
                  setBuildProgress("");
                  addTerminalEntry({
                    type: "result",
                    text: success
                      ? `  OK ${t("builder.success", "completed")}`
                      : `  FAIL ${result?.error || t("builder.failed", "failed")}`,
                    success,
                  });
                }

                if (event.type === "done") {
                  setGeneratedProject(event.projectName || projectName);
                  setCurrentStep(4);
                  queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
                  addTerminalEntry({ type: "info", text: `\n${t("builder.buildComplete", "Build completed successfully!")}` });
                  toast({ title: t("builder.projectCreated", "Project created successfully!") });
                }

                if (event.type === "error") {
                  setBuildError(event.error || "Build failed");
                  addTerminalEntry({ type: "error", text: `ERROR: ${event.error || "Build failed"}` });
                }
              } catch {}
            }
          }
        }
      }
    } catch (err: any) {
      setBuildError(err.message || "Build failed");
      addTerminalEntry({ type: "error", text: `ERROR: ${err.message || "Build failed"}` });
    } finally {
      setIsBuilding(false);
    }
  };

  const handlePromptSubmit = () => {
    if (!prompt.trim()) return;
    const autoDetect = detectTemplateFromPrompt(prompt);
    if (autoDetect) setSelectedTemplate(autoDetect);
    const cleanName = prompt.trim().split(/\s+/).slice(0, 3).join("-").toLowerCase().replace(/[^a-z0-9\u0600-\u06FF-]/g, "").replace(/-{2,}/g, "-").replace(/^-|-$/g, "") || "infinity-project";
    setProjectName(cleanName);
    startPlanGeneration(prompt, autoDetect || selectedTemplate || "empty", cleanName);
  };

  const handleApprovePlan = () => {
    startProjectBuild();
  };

  const handleStartOver = () => {
    setPrompt("");
    setSelectedTemplate(null);
    setProjectName("");
    setGeneratedProject(null);
    setShowPreview(false);
    setShowNextSteps(false);
    setDownloadDevice("");
    setIframeLoaded(false);
    setPlanText("");
    setPlanError("");
    setBuildToolCalls([]);
    setBuildProgress("");
    setBuildError("");
    setBuildResponse("");
    setIsBuilding(false);
    setIsGeneratingPlan(false);
    setCurrentStep(1);
    setElapsedTime(0);
    setTerminalEntries([]);
  };

  const detectTemplateFromPrompt = (text: string): string | null => {
    const lower = text.toLowerCase();
    if (/game|لعبة/.test(lower)) return "game-html";
    if (/ecommerce|e-commerce|متجر|تجارة/.test(lower)) return "ecommerce";
    if (/dashboard|لوحة.*تحكم|إحصائيات/.test(lower)) return "dashboard";
    if (/mobile|تطبيق.*هاتف|جوال/.test(lower)) return "mobile-pwa";
    if (/api|rest|واجهة.*برمج/.test(lower)) return "api";
    if (/fullstack|full.stack|كامل/.test(lower)) return "fullstack";
    if (/ai|ml|ذكاء.*اصطناعي|تعلم.*آلي/.test(lower)) return "ai-ml";
    if (/react|ريأكت/.test(lower)) return "react";
    if (/python|بايثون/.test(lower)) return "python";
    if (/node|نود/.test(lower)) return "node";
    if (/landing|هبوط/.test(lower)) return "html";
    if (/restaurant|مطعم/.test(lower)) return "fullstack";
    if (/tool|أداة|cli/.test(lower)) return "system-tool";
    if (/website|موقع|صفحة/.test(lower)) return "html";
    return null;
  };

  const formatTime = (s: number) => {
    const m = Math.floor(s / 60);
    const sec = s % 60;
    return m > 0 ? `${m}m ${sec}s` : `${sec}s`;
  };

  const getEntryColor = (type: string, success?: boolean) => {
    switch (type) {
      case "system": return "hsl(43,85%,52%)";
      case "tool": return "hsl(48,70%,58%)";
      case "result": return success ? "hsl(140,60%,50%)" : "hsl(0,55%,55%)";
      case "error": return "hsl(0,55%,55%)";
      case "info": return "hsl(0,0%,45%)";
      case "ai": return "hsl(0,0%,55%)";
      default: return "hsl(0,0%,45%)";
    }
  };

  const successCount = buildToolCalls.filter(tc => tc.success === true).length;
  const failCount = buildToolCalls.filter(tc => tc.success === false).length;
  const pendingCount = buildToolCalls.filter(tc => tc.success === undefined).length;

  const isWorkspaceView = currentStep >= 2;

  return (
    <div className="h-full overflow-hidden flex flex-col" dir={isRTL ? "rtl" : "ltr"}>
      {isWorkspaceView ? (
        <div className="flex flex-1 overflow-hidden">
          {showSidebar && (
            <div
              className="fixed inset-0 bg-black/50 z-40 md:hidden"
              onClick={() => setShowSidebar(false)}
              data-testid="sidebar-backdrop"
            />
          )}
          {showSidebar && (
            <div
              className="fixed inset-y-0 start-0 z-50 w-56 md:relative md:z-auto shrink-0 border-e border-[hsl(0,0%,10%)] overflow-hidden flex flex-col"
              style={{ background: "hsl(0,0%,4%)" }}
              data-testid="sidebar-progress"
            >
              <div className="px-3 py-2 border-b border-[hsl(0,0%,10%)] flex items-center gap-2" style={{ background: "hsl(0,0%,5%)" }}>
                <span className="text-xs font-bold tracking-[0.15em] text-[hsl(43,85%,52%)]" style={{ fontFamily: "'Oxanium', 'Orbitron', sans-serif" }}>∞</span>
                <span className="text-xs font-semibold text-[hsl(43,85%,52%)]">Infinity</span>
                {(isBuilding || isGeneratingPlan) && (
                  <span className="text-xs font-mono text-[hsl(0,0%,40%)] ms-auto">{formatTime(elapsedTime)}</span>
                )}
              </div>

              <div className="flex-1 overflow-y-auto">
                <div className="p-3 space-y-3">
                  <div className="space-y-0.5">
                    <span className="text-xs uppercase tracking-wider text-[hsl(0,0%,30%)] font-medium">
                      {t("builder.progress", "Progress")}
                    </span>
                    {STEPS.map((step) => {
                      const isActive = currentStep === step.id;
                      const isCompleted = currentStep > step.id;
                      return (
                        <div
                          key={step.id}
                          className={`flex items-center gap-2 px-2 py-2 rounded text-sm transition-all ${
                            isActive
                              ? "bg-[hsl(43,85%,52%,0.08)] text-[hsl(43,85%,52%)]"
                              : isCompleted
                              ? "text-[hsl(0,0%,50%)]"
                              : "text-[hsl(0,0%,25%)]"
                          }`}
                          data-testid={`progress-step-${step.id}`}
                        >
                          {isCompleted ? (
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                          ) : isActive ? (
                            <CircleDot className="w-3.5 h-3.5 text-[hsl(43,85%,52%)] shrink-0" />
                          ) : (
                            <div className="w-3.5 h-3.5 rounded-full border border-[hsl(0,0%,20%)] shrink-0 flex items-center justify-center">
                              <span className="text-xs">{step.id}</span>
                            </div>
                          )}
                          <span className="font-medium">{t(step.labelKey)}</span>
                          {isActive && (isBuilding || isGeneratingPlan) && (
                            <Loader2 className="w-3 h-3 animate-spin ms-auto shrink-0" />
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {projectName && (
                    <div className="space-y-1.5 pt-2 border-t border-[hsl(0,0%,10%)]">
                      <span className="text-xs uppercase tracking-wider text-[hsl(0,0%,30%)] font-medium">
                        {t("builder.projectInfo", "Project")}
                      </span>
                      <div className="flex items-center gap-2">
                        <FolderOpen className="w-3 h-3 text-[hsl(43,85%,52%)]" />
                        <span className="text-xs text-[hsl(0,0%,65%)] truncate">{projectName}</span>
                      </div>
                      {selectedTemplate && (
                        <div className="flex items-center gap-2">
                          <Layers className="w-3 h-3 text-[hsl(0,0%,35%)]" />
                          <span className="text-xs text-[hsl(0,0%,45%)]">
                            {t(TEMPLATES.find(tmpl => tmpl.id === selectedTemplate)?.nameKey || "")}
                          </span>
                        </div>
                      )}
                    </div>
                  )}

                  {buildToolCalls.length > 0 && (
                    <div className="space-y-1.5 pt-2 border-t border-[hsl(0,0%,10%)]">
                      <span className="text-xs uppercase tracking-wider text-[hsl(0,0%,30%)] font-medium">
                        {t("builder.stats", "Statistics")}
                      </span>
                      <div className="grid grid-cols-3 gap-1">
                        <div className="text-center p-2 rounded" style={{ background: "hsl(0,0%,7%)" }}>
                          <div className="text-sm font-bold text-[hsl(43,85%,52%)]">{buildToolCalls.length}</div>
                          <div className="text-xs text-[hsl(0,0%,35%)]">{t("builder.total", "Total")}</div>
                        </div>
                        <div className="text-center p-2 rounded" style={{ background: "hsl(0,0%,7%)" }}>
                          <div className="text-sm font-bold text-emerald-500">{successCount}</div>
                          <div className="text-xs text-[hsl(0,0%,35%)]">{t("builder.done", "OK")}</div>
                        </div>
                        <div className="text-center p-2 rounded" style={{ background: "hsl(0,0%,7%)" }}>
                          <div className="text-sm font-bold text-[hsl(0,0%,45%)]">{pendingCount || failCount}</div>
                          <div className="text-xs text-[hsl(0,0%,35%)]">{failCount > 0 ? t("builder.failed", "Err") : t("builder.pending", "...")}</div>
                        </div>
                      </div>
                    </div>
                  )}

                  {projectFiles && projectFiles.length > 0 && (
                    <div className="space-y-1.5 pt-2 border-t border-[hsl(0,0%,10%)]">
                      <span className="text-xs uppercase tracking-wider text-[hsl(0,0%,30%)] font-medium">
                        {t("builder.fileTree", "Files")}
                      </span>
                      <div className="max-h-48 overflow-y-auto" data-testid="sidebar-file-tree">
                        {projectFiles.map((node) => (
                          <FileTreeView key={node.path} node={node} />
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          <div className="flex-1 flex flex-col overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 border-b border-[hsl(0,0%,10%)] shrink-0" style={{ background: "hsl(0,0%,5%)" }}>
              <div className="flex items-center gap-2">
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={() => setShowSidebar(!showSidebar)}
                  data-testid="button-toggle-sidebar"
                >
                  {showSidebar ? <PanelLeftClose className="w-4 h-4" /> : <PanelLeftOpen className="w-4 h-4" />}
                </Button>
                <div className="flex items-center gap-1.5">
                  <Terminal className="w-3.5 h-3.5 text-[hsl(43,85%,52%)]" />
                  <span className="text-xs font-mono text-[hsl(0,0%,45%)]">
                    {currentStep === 2 ? t("builder.planPhase", "Planning") : currentStep === 3 ? t("builder.buildPhase", "Building") : t("builder.complete", "Complete")}
                  </span>
                </div>
                {(isBuilding || isGeneratingPlan) && (
                  <div className="flex items-center gap-1.5">
                    <div className="w-1.5 h-1.5 rounded-full bg-[hsl(43,85%,52%)] animate-pulse" />
                    <span className="text-xs text-[hsl(43,85%,52%)] font-mono">{t("builder.live", "LIVE")}</span>
                  </div>
                )}
              </div>
              <div className="flex items-center gap-2">
                {(isBuilding || isGeneratingPlan) && (
                  <div className="flex items-center gap-1">
                    <Clock className="w-3 h-3 text-[hsl(0,0%,35%)]" />
                    <span className="text-xs font-mono text-[hsl(0,0%,40%)]">{formatTime(elapsedTime)}</span>
                  </div>
                )}
                {buildToolCalls.length > 0 && (
                  <span className="text-xs font-mono text-[hsl(0,0%,35%)]">
                    {buildToolCalls.length} ops
                  </span>
                )}
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={handleStartOver}
                  disabled={isBuilding}
                  className="gap-1 text-xs text-[hsl(0,0%,40%)]"
                  data-testid="button-start-over"
                >
                  <RotateCcw className="w-3 h-3" />
                  {t("builder.startOver", "Reset")}
                </Button>
              </div>
            </div>

            <div className="flex flex-col md:flex-row flex-1 overflow-hidden">
              <div className={`flex-1 flex flex-col overflow-hidden ${showPreview ? "md:w-1/2" : ""}`}>
                <div
                  ref={terminalRef}
                  className="flex-1 overflow-y-auto p-3 font-mono text-xs sm:text-sm leading-relaxed"
                  style={{ background: "hsl(0,0%,2%)" }}
                  data-testid="terminal-main"
                >
                  {currentStep === 2 && (
                    <>
                      {terminalEntries.map((entry, i) => (
                        <div key={i} className="py-px break-words" style={{ color: getEntryColor(entry.type, entry.success) }}>
                          {entry.text}
                        </div>
                      ))}

                      {planText && (
                        <div className="mt-2 pt-2 border-t border-[hsl(0,0%,8%)]">
                          <div className="text-xs text-[hsl(0,0%,30%)] mb-1">--- Plan Output ---</div>
                          <pre className="text-[hsl(0,0%,55%)] whitespace-pre-wrap break-words">{planText}</pre>
                        </div>
                      )}

                      {planError && (
                        <div className="flex items-center gap-2 mt-2" style={{ color: "hsl(0,55%,55%)" }}>
                          <AlertCircle className="w-3 h-3 shrink-0" />
                          <span>{planError}</span>
                          <button
                            onClick={() => startPlanGeneration(prompt, selectedTemplate || "empty", projectName)}
                            className="text-[hsl(43,85%,52%)] underline ms-2"
                            data-testid="button-retry-plan"
                          >
                            {t("builder.retry", "Retry")}
                          </button>
                        </div>
                      )}

                      {(isGeneratingPlan || planText) && (
                        <div className="flex items-center gap-1 mt-1">
                          <span className="text-[hsl(43,85%,52%)]">$</span>
                          {isGeneratingPlan && <span className="inline-block w-2 h-4 bg-[hsl(43,85%,52%)] animate-pulse">_</span>}
                        </div>
                      )}
                    </>
                  )}

                  {currentStep >= 3 && (
                    <>
                      {terminalEntries.map((entry, i) => {
                        const ToolIcon = entry.toolName ? getToolIcon(entry.toolName) : null;
                        return (
                          <div key={i} className="py-px flex items-start gap-1.5 break-words" style={{ color: getEntryColor(entry.type, entry.success) }}>
                            {entry.type === "tool" && ToolIcon && (
                              <ToolIcon className="w-3 h-3 shrink-0 mt-0.5 opacity-50" />
                            )}
                            {entry.type === "tool" && (
                              <span className="text-[hsl(0,0%,22%)] select-none shrink-0">
                                {terminalEntries.slice(0, i + 1).filter(e => e.type === "tool").length.toString().padStart(2, "0")}
                              </span>
                            )}
                            <span className="break-words min-w-0">{entry.text}</span>
                          </div>
                        );
                      })}

                      {buildResponse && !isBuilding && currentStep >= 4 && (
                        <div className="mt-2 pt-2 border-t border-[hsl(0,0%,8%)]">
                          <div className="text-xs text-[hsl(0,0%,30%)] mb-1">--- AI Summary ---</div>
                          <pre className="text-[hsl(0,0%,50%)] whitespace-pre-wrap break-words">{buildResponse}</pre>
                        </div>
                      )}

                      {buildError && (
                        <div className="flex items-center gap-2 mt-2 pt-2 border-t border-[hsl(0,0%,8%)]" style={{ color: "hsl(0,55%,55%)" }}>
                          <AlertCircle className="w-3 h-3 shrink-0" />
                          <span>{buildError}</span>
                          <button
                            onClick={startProjectBuild}
                            className="text-[hsl(43,85%,52%)] underline ms-2"
                            data-testid="button-retry-build"
                          >
                            {t("builder.retry", "Retry")}
                          </button>
                        </div>
                      )}

                      {isBuilding && (
                        <div className="flex items-center gap-1 mt-1">
                          <span className="text-[hsl(43,85%,52%)]">$</span>
                          <span className="inline-block w-2 h-4 bg-[hsl(43,85%,52%)] animate-pulse">_</span>
                          {buildProgress && <span className="text-[hsl(0,0%,30%)] ms-2">{buildProgress}</span>}
                        </div>
                      )}
                    </>
                  )}
                </div>

                {currentStep === 2 && planText && !isGeneratingPlan && !planError && (
                  <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 border-t border-[hsl(0,0%,10%)]" style={{ background: "hsl(0,0%,4%)" }}>
                    <span className="text-xs text-[hsl(0,0%,40%)]">{t("builder.reviewPlan", "Review the plan above")}</span>
                    <div className="flex items-center gap-2 flex-wrap">
                      <Button variant="outline" size="sm" onClick={handleStartOver} className="text-xs" data-testid="button-reject-plan">
                        {t("builder.reject", "Reject")}
                      </Button>
                      <Button size="sm" onClick={handleApprovePlan} className="gap-1.5 text-xs" data-testid="button-approve-plan">
                        <Play className="w-3 h-3" />
                        {t("builder.approveBuild", "Approve & Build")}
                      </Button>
                    </div>
                  </div>
                )}

                {currentStep >= 4 && generatedProject && (
                  <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 border-t border-[hsl(0,0%,10%)]" style={{ background: "hsl(0,0%,4%)" }}>
                    <div className="flex items-center gap-2 min-w-0">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                      <span className="text-xs text-[hsl(0,0%,55%)] truncate">
                        {t("builder.projectReady", "Project Generated!")} — {generatedProject}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setShowPreview(!showPreview)}
                        className="gap-1.5 text-xs"
                        data-testid="button-toggle-preview"
                      >
                        {showPreview ? <Minimize2 className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                        {t("builder.preview", "Preview")}
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-xs"
                        data-testid="button-download-project"
                        onClick={() => {
                          const a = document.createElement("a");
                          a.href = `/api/projects/${generatedProject}/download`;
                          a.download = "";
                          document.body.appendChild(a);
                          a.click();
                          document.body.removeChild(a);
                          setShowNextSteps(true);
                          setDownloadDevice(deviceType);
                        }}
                      >
                        <Download className="w-3 h-3" />
                        {t("builder.download", "تحميل")}
                      </Button>
                      <Button size="sm" variant="outline" onClick={handleStartOver} className="gap-1.5 text-xs" data-testid="button-create-another">
                        <Sparkles className="w-3 h-3" />
                        {t("builder.createAnother", "New")}
                      </Button>
                    </div>
                  </div>
                )}

                {showNextSteps && generatedProject && currentStep >= 4 && (
                  <div
                    className="border-t border-[hsl(0,0%,10%)] px-4 py-3"
                    style={{ background: "hsl(0,0%,3%)" }}
                    data-testid="container-next-steps"
                  >
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <div className="flex items-center gap-2">
                        {downloadDevice === "mobile" ? (
                          <Smartphone className="w-4 h-4 text-[hsl(43,85%,52%)]" />
                        ) : downloadDevice === "tablet" ? (
                          <Layers className="w-4 h-4 text-[hsl(43,85%,52%)]" />
                        ) : (
                          <Monitor className="w-4 h-4 text-[hsl(43,85%,52%)]" />
                        )}
                        <span className="text-sm font-semibold text-[hsl(0,0%,70%)]">
                          {t("builder.nextSteps", "الخطوات التالية")}
                        </span>
                      </div>
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => setShowNextSteps(false)}
                        data-testid="button-dismiss-next-steps"
                      >
                        <X className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                    <div className="space-y-2">
                      {downloadDevice === "desktop" ? (
                        <>
                          <div className="flex items-start gap-2">
                            <span className="text-xs font-bold text-[hsl(43,85%,52%)] mt-0.5">1</span>
                            <span className="text-xs text-[hsl(0,0%,55%)]">
                              {t("builder.stepExtractZip", "فك ضغط الملف (Extract the ZIP file)")}
                            </span>
                          </div>
                          <div className="flex items-start gap-2">
                            <span className="text-xs font-bold text-[hsl(43,85%,52%)] mt-0.5">2</span>
                            <span className="text-xs text-[hsl(0,0%,55%)]">
                              {t("builder.stepOpenEditor", "افتح المجلد في محرر الأكواد مثل VS Code")}
                            </span>
                          </div>
                          <div className="flex items-start gap-2">
                            <span className="text-xs font-bold text-[hsl(43,85%,52%)] mt-0.5">3</span>
                            <span className="text-xs text-[hsl(0,0%,55%)]">
                              {t("builder.stepRunProject", "شغّل المشروع (npm install && npm start أو افتح index.html)")}
                            </span>
                          </div>
                        </>
                      ) : downloadDevice === "mobile" ? (
                        <>
                          <div className="flex items-start gap-2">
                            <span className="text-xs font-bold text-[hsl(43,85%,52%)] mt-0.5">1</span>
                            <span className="text-xs text-[hsl(0,0%,55%)]">
                              {t("builder.stepOpenFiles", "افتح الملف من تطبيق الملفات (Open from Files app)")}
                            </span>
                          </div>
                          <div className="flex items-start gap-2">
                            <span className="text-xs font-bold text-[hsl(43,85%,52%)] mt-0.5">2</span>
                            <span className="text-xs text-[hsl(0,0%,55%)]">
                              {t("builder.stepExtractMobile", "استخدم تطبيق مثل \"Documents\" أو \"iZip\" لفك الضغط")}
                            </span>
                          </div>
                          <div className="flex items-start gap-2">
                            <span className="text-xs font-bold text-[hsl(43,85%,52%)] mt-0.5">3</span>
                            <span className="text-xs text-[hsl(0,0%,55%)]">
                              {t("builder.stepShareMobile", "شارك المشروع عبر AirDrop أو البريد لفتحه على الكمبيوتر")}
                            </span>
                          </div>
                        </>
                      ) : (
                        <>
                          <div className="flex items-start gap-2">
                            <span className="text-xs font-bold text-[hsl(43,85%,52%)] mt-0.5">1</span>
                            <span className="text-xs text-[hsl(0,0%,55%)]">
                              {t("builder.stepOpenFilesTablet", "افتح الملف من تطبيق الملفات (Open from Files app)")}
                            </span>
                          </div>
                          <div className="flex items-start gap-2">
                            <span className="text-xs font-bold text-[hsl(43,85%,52%)] mt-0.5">2</span>
                            <span className="text-xs text-[hsl(0,0%,55%)]">
                              {t("builder.stepExtractTablet", "فك الضغط باستخدام تطبيق ملفات مدمج")}
                            </span>
                          </div>
                          <div className="flex items-start gap-2">
                            <span className="text-xs font-bold text-[hsl(43,85%,52%)] mt-0.5">3</span>
                            <span className="text-xs text-[hsl(0,0%,55%)]">
                              {t("builder.stepShareTablet", "شارك المشروع لفتحه على الكمبيوتر للتطوير")}
                            </span>
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {showPreview && generatedProject && (
                <div className="w-full md:w-1/2 max-h-[50vh] md:max-h-none border-t md:border-t-0 md:border-s border-[hsl(0,0%,10%)] flex flex-col" data-testid="container-live-preview">
                  <div className="flex items-center justify-between gap-2 px-3 py-1.5 border-b border-[hsl(0,0%,10%)]" style={{ background: "hsl(0,0%,5%)" }}>
                    <div className="flex items-center gap-2">
                      <Monitor className="w-3.5 h-3.5 text-[hsl(43,85%,52%)]" />
                      <span className="text-xs font-mono text-[hsl(0,0%,45%)]">
                        {t("builder.livePreview", "Live Preview")}
                      </span>
                    </div>
                    <Button size="icon" variant="ghost" onClick={() => setShowPreview(false)} data-testid="button-close-preview">
                      <X className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                  <div className="relative flex-1 min-h-[300px]">
                    {!iframeLoaded && (
                      <div className="absolute inset-0 flex items-center justify-center z-10" style={{ background: "hsl(0,0%,5%)" }} data-testid="preview-loading-overlay">
                        <div className="flex flex-col items-center gap-2">
                          <Loader2 className="w-6 h-6 text-[hsl(43,85%,52%)] animate-spin" />
                          <span className="text-xs text-[hsl(0,0%,40%)]">{t("builder.loadingPreview", "جاري تحميل المعاينة...")}</span>
                        </div>
                      </div>
                    )}
                    <iframe
                      src={`/api/projects/${generatedProject}/preview`}
                      className="w-full h-full bg-white"
                      style={{ minHeight: "300px" }}
                      sandbox="allow-scripts allow-same-origin"
                      title={`${generatedProject} preview`}
                      onLoad={() => setIframeLoaded(true)}
                      data-testid="iframe-live-preview"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto">
          <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
            <div className="text-center space-y-3 pt-8 pb-4 relative" data-testid="container-hero">
              <div
                className="absolute inset-0 pointer-events-none"
                style={{
                  background: "radial-gradient(ellipse 600px 300px at 50% 40%, hsla(43,85%,52%,0.06) 0%, transparent 70%)",
                }}
              />
              <div className="relative">
                <span className="text-5xl font-bold cyber-shimmer-text" style={{ fontFamily: "'Oxanium', 'Orbitron', sans-serif" }}>∞</span>
                <h1 className="text-2xl sm:text-3xl font-bold text-foreground mt-3" data-testid="text-builder-title">
                  {t("builder.title", "What do you want to build?")}
                </h1>
                <p className="text-sm text-muted-foreground max-w-lg mx-auto mt-2" data-testid="text-builder-subtitle">
                  {t("builder.subtitle", "Describe your project and Infinity will build it")}
                </p>
              </div>
            </div>

            <div className="max-w-3xl mx-auto" data-testid="container-prompt">
              <div
                className="rounded-md overflow-hidden border border-[hsl(0,0%,12%)]"
                style={{ boxShadow: "0 0 30px 2px hsla(43,85%,52%,0.08)" }}
              >
                <div className="flex items-center gap-2 px-4 py-1.5 border-b border-[hsl(0,0%,12%)]" style={{ background: "hsl(0,0%,6%)" }}>
                  <Terminal className="w-3.5 h-3.5 text-[hsl(43,85%,52%)]" />
                  <span className="text-xs font-mono text-[hsl(0,0%,30%)]">{t("builder.command", "command")}</span>
                </div>
                <div className="flex items-center gap-3 px-3 py-3" style={{ background: "hsl(0,0%,2%)" }}>
                  <span className="text-[hsl(43,85%,52%)] font-mono text-base ps-1">$</span>
                  <input
                    ref={inputRef}
                    type="text"
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && handlePromptSubmit()}
                    placeholder={t("builder.promptPlaceholder", "Describe your project...")}
                    className="flex-1 bg-transparent border-0 outline-none text-base text-foreground placeholder:text-[hsl(0,0%,22%)] font-mono"
                    data-testid="input-project-prompt"
                  />
                  <Button
                    size="default"
                    onClick={handlePromptSubmit}
                    disabled={!prompt.trim()}
                    data-testid="button-submit-prompt"
                  >
                    {isRTL ? <Send className="w-4 h-4 rotate-180" /> : <Send className="w-4 h-4" />}
                  </Button>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-center gap-4 sm:gap-8 md:gap-14 py-4 flex-wrap" data-testid="container-arch-diagram">
              {[
                { icon: Code2, label: t("builder.frontend", "Frontend"), color: "hsl(43,85%,52%)" },
                { icon: Server, label: t("builder.backend", "Backend"), color: "hsl(38,70%,42%)" },
                { icon: Database, label: t("builder.database", "Database"), color: "hsl(33,50%,38%)" },
              ].map((item, idx) => (
                <div key={idx} className="flex items-center gap-5 sm:gap-7">
                  <div className="flex flex-col items-center gap-2">
                    <div className="w-12 h-12 rounded-md border border-[hsl(0,0%,15%)] flex items-center justify-center" style={{ background: "hsl(0,0%,5%)" }}>
                      <item.icon className="w-5 h-5" style={{ color: item.color }} />
                    </div>
                    <span className="text-xs text-[hsl(0,0%,35%)]">{item.label}</span>
                  </div>
                  {idx < 2 && <ArrowRight className="w-4 h-4 text-[hsl(0,0%,18%)] hidden sm:block" />}
                  {idx < 2 && <ArrowDown className="w-4 h-4 text-[hsl(0,0%,18%)] sm:hidden" />}
                </div>
              ))}
            </div>

            <div className="space-y-4">
              <div className="flex items-center gap-2 flex-wrap justify-center" data-testid="container-categories">
                {CATEGORIES.map((cat) => {
                  const Icon = cat.icon;
                  const isActive = selectedCategory === cat.id;
                  return (
                    <Button
                      key={cat.id}
                      size="sm"
                      variant={isActive ? "default" : "outline"}
                      onClick={() => setSelectedCategory(cat.id)}
                      className="gap-1.5 text-sm"
                      data-testid={`button-cat-${cat.id}`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      {t(cat.labelKey)}
                    </Button>
                  );
                })}
              </div>

              <div className="flex items-center gap-2 max-w-md mx-auto">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 absolute start-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={t("builder.searchTemplates", "Search templates...")}
                    className="ps-9 text-sm"
                    data-testid="input-search-templates"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4" data-testid="container-template-grid">
                {filteredTemplates.map((tmpl) => {
                  const Icon = tmpl.icon;
                  const isSelected = selectedTemplate === tmpl.id;
                  return (
                    <Card
                      key={tmpl.id}
                      className={`cursor-pointer hover-elevate transition-all ${
                        isSelected ? "ring-2 ring-[hsl(43,85%,52%)]" : ""
                      }`}
                      style={isSelected ? { boxShadow: "0 0 20px 2px hsla(43,85%,52%,0.1)" } : undefined}
                      onClick={() => {
                        setSelectedTemplate(tmpl.id);
                        if (inputRef.current) inputRef.current.focus();
                      }}
                      data-testid={`card-template-${tmpl.id}`}
                    >
                      <CardContent className="p-5 space-y-3">
                        <div className={`w-12 h-12 rounded-lg bg-gradient-to-br ${tmpl.color} flex items-center justify-center`}>
                          <Icon className="w-5 h-5 text-white" />
                        </div>
                        <div>
                          <p className="text-sm font-semibold truncate">{t(tmpl.nameKey)}</p>
                          <p className="text-xs text-muted-foreground line-clamp-2 mt-1">{t(tmpl.descKey)}</p>
                        </div>
                        {isSelected && (
                          <Badge variant="default" className="text-xs">
                            {t("builder.selected", "Selected")}
                          </Badge>
                        )}
                      </CardContent>
                    </Card>
                  );
                })}
              </div>

              {filteredTemplates.length === 0 && (
                <div className="text-center py-8">
                  <p className="text-xs text-muted-foreground" data-testid="text-no-templates">
                    {t("builder.noTemplates", "No templates match your search")}
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

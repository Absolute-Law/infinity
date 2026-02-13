import { useState, useRef, useEffect } from "react";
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
  Wrench,
  Play,
  X,
  FileCode,
  Folder,
  AlertCircle,
  Hammer,
  Package,
  Zap,
} from "lucide-react";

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
  { id: "tool", icon: Wrench, labelKey: "builder.catTool" },
];

const TEMPLATES = [
  { id: "empty", nameKey: "builder.tplEmpty", descKey: "builder.tplEmptyDesc", category: "all", icon: Code2, color: "from-slate-500 to-slate-700" },
  { id: "html", nameKey: "builder.tplHTML", descKey: "builder.tplHTMLDesc", category: "website", icon: Globe, color: "from-orange-500 to-red-600" },
  { id: "node", nameKey: "builder.tplNode", descKey: "builder.tplNodeDesc", category: "api", icon: Server, color: "from-green-500 to-emerald-700" },
  { id: "react", nameKey: "builder.tplReact", descKey: "builder.tplReactDesc", category: "website", icon: Code2, color: "from-violet-400 to-indigo-600" },
  { id: "python", nameKey: "builder.tplPython", descKey: "builder.tplPythonDesc", category: "tool", icon: Terminal, color: "from-yellow-400 to-amber-600" },
  { id: "game-html", nameKey: "builder.tplGame", descKey: "builder.tplGameDesc", category: "game", icon: Gamepad2, color: "from-purple-500 to-pink-600" },
  { id: "api", nameKey: "builder.tplAPI", descKey: "builder.tplAPIDesc", category: "api", icon: Server, color: "from-blue-500 to-indigo-700" },
  { id: "fullstack", nameKey: "builder.tplFullstack", descKey: "builder.tplFullstackDesc", category: "website", icon: Code2, color: "from-indigo-500 to-violet-700" },
  { id: "dashboard", nameKey: "builder.tplDashboard", descKey: "builder.tplDashboardDesc", category: "dashboard", icon: LayoutDashboard, color: "from-violet-500 to-purple-700" },
  { id: "ecommerce", nameKey: "builder.tplEcommerce", descKey: "builder.tplEcommerceDesc", category: "ecommerce", icon: ShoppingCart, color: "from-emerald-400 to-green-700" },
  { id: "mobile-pwa", nameKey: "builder.tplMobilePWA", descKey: "builder.tplMobilePWADesc", category: "mobile", icon: Smartphone, color: "from-pink-500 to-rose-700" },
  { id: "ai-ml", nameKey: "builder.tplAIML", descKey: "builder.tplAIMLDesc", category: "ai-ml", icon: Brain, color: "from-amber-500 to-orange-700" },
  { id: "mobile-native", nameKey: "builder.tplMobileNative", descKey: "builder.tplMobileNativeDesc", category: "mobile", icon: Smartphone, color: "from-sky-400 to-blue-700" },
  { id: "system-tool", nameKey: "builder.tplSystemTool", descKey: "builder.tplSystemToolDesc", category: "tool", icon: Wrench, color: "from-gray-500 to-zinc-700" },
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
  return TOOL_ICONS[toolName] || Wrench;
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

function ArchitectureDiagram() {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col items-center gap-3 py-6" data-testid="container-arch-diagram">
      <div className="flex items-center gap-4 sm:gap-8 flex-wrap justify-center">
        <div className="flex flex-col items-center gap-2">
          <div className="w-14 h-14 rounded-lg bg-gradient-to-br from-violet-500/20 to-indigo-500/20 border border-violet-500/30 flex items-center justify-center">
            <Code2 className="w-6 h-6 text-violet-400" />
          </div>
          <Badge variant="outline" className="text-[10px]">
            {t("builder.frontend", "Frontend")}
          </Badge>
        </div>

        <ArrowRight className="w-5 h-5 text-muted-foreground hidden sm:block" />
        <ArrowDown className="w-5 h-5 text-muted-foreground sm:hidden" />

        <div className="flex flex-col items-center gap-2">
          <div className="w-14 h-14 rounded-lg bg-gradient-to-br from-emerald-500/20 to-green-500/20 border border-emerald-500/30 flex items-center justify-center">
            <Server className="w-6 h-6 text-emerald-400" />
          </div>
          <Badge variant="outline" className="text-[10px]">
            {t("builder.backend", "Backend")}
          </Badge>
        </div>

        <ArrowRight className="w-5 h-5 text-muted-foreground hidden sm:block" />
        <ArrowDown className="w-5 h-5 text-muted-foreground sm:hidden" />

        <div className="flex flex-col items-center gap-2">
          <div className="w-14 h-14 rounded-lg bg-gradient-to-br from-amber-500/20 to-orange-500/20 border border-amber-500/30 flex items-center justify-center">
            <Database className="w-6 h-6 text-amber-400" />
          </div>
          <Badge variant="outline" className="text-[10px]">
            {t("builder.database", "Database")}
          </Badge>
        </div>
      </div>
    </div>
  );
}

function StepIndicator({ currentStep }: { currentStep: number }) {
  const { t } = useTranslation();
  return (
    <div className="flex items-center justify-center gap-1 sm:gap-2 flex-wrap" data-testid="container-step-indicator">
      {STEPS.map((step, idx) => {
        const isActive = currentStep === step.id;
        const isCompleted = currentStep > step.id;
        const Icon = step.icon;
        return (
          <div key={step.id} className="flex items-center gap-1 sm:gap-2">
            <div
              className={`flex items-center gap-1.5 px-2 sm:px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                isCompleted
                  ? "bg-primary/15 text-primary"
                  : isActive
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted/50 text-muted-foreground"
              }`}
              data-testid={`step-${step.id}`}
            >
              {isCompleted ? (
                <CheckCircle2 className="w-3.5 h-3.5" />
              ) : (
                <Icon className="w-3.5 h-3.5" />
              )}
              <span className="hidden sm:inline">{t(step.labelKey)}</span>
              <span className="sm:hidden">{step.id}</span>
            </div>
            {idx < STEPS.length - 1 && (
              <ChevronRight className="w-3.5 h-3.5 text-muted-foreground/50" />
            )}
          </div>
        );
      })}
    </div>
  );
}

function FileTreeView({ node, depth = 0 }: { node: FileNode; depth?: number }) {
  const [expanded, setExpanded] = useState(depth < 2);

  if (node.type === "dir") {
    return (
      <div>
        <button
          className="flex items-center gap-1.5 py-0.5 px-1 w-full text-left text-xs hover-elevate rounded"
          style={{ paddingLeft: `${depth * 12 + 4}px` }}
          onClick={() => setExpanded(!expanded)}
        >
          <ChevronRight className={`w-3 h-3 text-muted-foreground transition-transform ${expanded ? "rotate-90" : ""}`} />
          <Folder className="w-3.5 h-3.5 text-amber-500" />
          <span>{node.name}/</span>
        </button>
        {expanded && node.children?.map((child) => (
          <FileTreeView key={child.path} node={child} depth={depth + 1} />
        ))}
      </div>
    );
  }

  return (
    <div
      className="flex items-center gap-1.5 py-0.5 px-1 text-xs text-muted-foreground"
      style={{ paddingLeft: `${depth * 12 + 4}px` }}
    >
      <FileCode className="w-3.5 h-3.5" />
      <span className="truncate">{node.name}</span>
    </div>
  );
}

function ToolCallCard({ call, t }: { call: ToolCallInfo; t: any }) {
  const Icon = getToolIcon(call.tool);
  const label = getToolLabel(call.tool, t);

  let detail = "";
  if (call.args.path || call.args.file_path) {
    detail = call.args.path || call.args.file_path;
  } else if (call.args.name) {
    detail = call.args.name;
  } else if (call.args.command) {
    detail = call.args.command.slice(0, 60);
  } else if (call.args.packages) {
    detail = (call.args.packages || []).join(", ");
  }

  return (
    <div className="flex items-center gap-2 py-1.5 px-2 rounded-md bg-muted/30 text-xs" data-testid={`tool-call-${call.id}`}>
      {call.success === undefined ? (
        <Loader2 className="w-3.5 h-3.5 animate-spin text-primary shrink-0" />
      ) : call.success ? (
        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
      ) : (
        <AlertCircle className="w-3.5 h-3.5 text-destructive shrink-0" />
      )}
      <Icon className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
      <span className="font-medium">{label}</span>
      {detail && <span className="text-muted-foreground truncate max-w-[200px]">{detail}</span>}
    </div>
  );
}

export default function BuilderPage() {
  const { t, i18n } = useTranslation();
  const { toast } = useToast();
  const isRTL = i18n.language === "ar-SA";
  const inputRef = useRef<HTMLInputElement>(null);
  const toolLogRef = useRef<HTMLDivElement>(null);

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

  const [isGeneratingPlan, setIsGeneratingPlan] = useState(false);
  const [planText, setPlanText] = useState("");
  const [planError, setPlanError] = useState("");

  const [isBuilding, setIsBuilding] = useState(false);
  const [buildToolCalls, setBuildToolCalls] = useState<ToolCallInfo[]>([]);
  const [buildProgress, setBuildProgress] = useState("");
  const [buildError, setBuildError] = useState("");
  const [buildResponse, setBuildResponse] = useState("");

  useEffect(() => {
    if (initialPrompt && !autoTriggered && currentStep === 1) {
      setAutoTriggered(true);
      const autoDetect = detectTemplateFromPrompt(initialPrompt);
      if (autoDetect) {
        setSelectedTemplate(autoDetect);
      }
      const cleanName = initialPrompt.trim().split(/\s+/).slice(0, 3).join("-").toLowerCase().replace(/[^a-z0-9-]/g, "") || "my-project";
      setProjectName(cleanName);
      startPlanGeneration(initialPrompt, autoDetect || "empty", cleanName);
    }
  }, [initialPrompt, autoTriggered]);

  useEffect(() => {
    if (toolLogRef.current) {
      toolLogRef.current.scrollTop = toolLogRef.current.scrollHeight;
    }
  }, [buildToolCalls]);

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

  const startPlanGeneration = async (description: string, template: string, name: string) => {
    setIsGeneratingPlan(true);
    setPlanText("");
    setPlanError("");
    setCurrentStep(2);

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
        throw new Error("Failed to generate plan");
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
                }
                if (event.type === "done") {
                  break;
                }
              } catch {}
            }
          }
        }
      }
    } catch (err: any) {
      setPlanError(err.message || "Failed to generate plan");
    } finally {
      setIsGeneratingPlan(false);
    }
  };

  const startProjectBuild = async () => {
    setCurrentStep(3);
    setIsBuilding(true);
    setBuildToolCalls([]);
    setBuildProgress("");
    setBuildError("");
    setBuildResponse("");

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
        throw new Error("Failed to start build");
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
                  setBuildProgress(getToolLabel(event.tool, t));
                  setBuildToolCalls(prev => [...prev, {
                    tool: event.tool,
                    args: event.args || {},
                    id: event.id,
                    round: event.round || 0,
                  }]);
                }

                if (event.type === "tool_result") {
                  const result = event.result;
                  const success = result?.success !== false && !result?.error;
                  setBuildToolCalls(prev =>
                    prev.map(tc => tc.id === event.id ? { ...tc, success } : tc)
                  );
                  setBuildProgress("");
                }

                if (event.type === "done") {
                  setGeneratedProject(event.projectName || projectName);
                  setCurrentStep(4);
                  queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
                  toast({ title: t("builder.projectCreated", "Project created successfully!") });
                }

                if (event.type === "error") {
                  setBuildError(event.error || "Build failed");
                }
              } catch {}
            }
          }
        }
      }
    } catch (err: any) {
      setBuildError(err.message || "Build failed");
    } finally {
      setIsBuilding(false);
    }
  };

  const handlePromptSubmit = () => {
    if (!prompt.trim()) return;

    const autoDetect = detectTemplateFromPrompt(prompt);
    if (autoDetect) {
      setSelectedTemplate(autoDetect);
    }

    const cleanName = prompt.trim().split(/\s+/).slice(0, 3).join("-").toLowerCase().replace(/[^a-z0-9-]/g, "") || "my-project";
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
    setPlanText("");
    setPlanError("");
    setBuildToolCalls([]);
    setBuildProgress("");
    setBuildError("");
    setBuildResponse("");
    setIsBuilding(false);
    setIsGeneratingPlan(false);
    setCurrentStep(1);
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

  return (
    <div className="h-full overflow-y-auto" dir={isRTL ? "rtl" : "ltr"}>
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-8">

        {currentStep > 1 && (
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <StepIndicator currentStep={currentStep} />
            <Button
              size="sm"
              variant="outline"
              onClick={handleStartOver}
              disabled={isBuilding}
              data-testid="button-start-over"
            >
              <X className="w-3.5 h-3.5" />
              {t("builder.startOver", "Start Over")}
            </Button>
          </div>
        )}

        {currentStep === 1 && (
          <>
            <div className="text-center space-y-3" data-testid="container-hero">
              <h1 className="text-2xl sm:text-3xl font-bold text-foreground" data-testid="text-builder-title">
                {t("builder.title", "Automate Everything in One")}
              </h1>
              <p className="text-sm text-muted-foreground max-w-lg mx-auto" data-testid="text-builder-subtitle">
                {t("builder.subtitle", "Frontend . Backend . Database & More")}
              </p>
            </div>

            <div className="max-w-2xl mx-auto" data-testid="container-prompt">
              <div className="relative">
                <Input
                  ref={inputRef}
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handlePromptSubmit()}
                  placeholder={t("builder.promptPlaceholder", "Describe your project... e.g. Build an order management system for a coffee shop")}
                  className="pr-12 py-6 text-sm"
                  data-testid="input-project-prompt"
                />
                <Button
                  size="icon"
                  className="absolute top-1/2 -translate-y-1/2 end-1.5"
                  onClick={handlePromptSubmit}
                  disabled={!prompt.trim()}
                  data-testid="button-submit-prompt"
                >
                  {isRTL ? <Send className="w-4 h-4 rotate-180" /> : <Send className="w-4 h-4" />}
                </Button>
              </div>
            </div>

            <ArchitectureDiagram />

            <div className="space-y-4">
              <div className="text-center">
                <p className="text-sm text-muted-foreground" data-testid="text-community-tagline">
                  {t("builder.communityTagline", "Unleash the flow of shared creative ideas")}
                </p>
              </div>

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
                      className="gap-1.5"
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

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3" data-testid="container-template-grid">
                {filteredTemplates.map((tmpl) => {
                  const Icon = tmpl.icon;
                  const isSelected = selectedTemplate === tmpl.id;
                  return (
                    <Card
                      key={tmpl.id}
                      className={`cursor-pointer hover-elevate transition-all ${
                        isSelected ? "ring-2 ring-primary" : ""
                      }`}
                      onClick={() => {
                        setSelectedTemplate(tmpl.id);
                        if (inputRef.current) inputRef.current.focus();
                      }}
                      data-testid={`card-template-${tmpl.id}`}
                    >
                      <CardContent className="p-3 space-y-2">
                        <div className={`w-9 h-9 rounded-md bg-gradient-to-br ${tmpl.color} flex items-center justify-center`}>
                          <Icon className="w-4 h-4 text-white" />
                        </div>
                        <div>
                          <p className="text-sm font-medium truncate">{t(tmpl.nameKey)}</p>
                          <p className="text-[11px] text-muted-foreground line-clamp-2 mt-0.5">{t(tmpl.descKey)}</p>
                        </div>
                        {isSelected && (
                          <Badge variant="default" className="text-[9px]">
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
                  <p className="text-sm text-muted-foreground" data-testid="text-no-templates">
                    {t("builder.noTemplates", "No templates match your search")}
                  </p>
                </div>
              )}
            </div>

            <div className="space-y-3">
              <h2 className="text-lg font-semibold text-center" data-testid="text-how-it-works">
                {t("builder.howItWorks", "How It Works")}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
                {STEPS.map((step, idx) => {
                  const Icon = step.icon;
                  return (
                    <div key={step.id} className="flex sm:flex-col items-center gap-2 sm:gap-1.5 text-center">
                      <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                        <Icon className="w-4.5 h-4.5 text-primary" />
                      </div>
                      <div>
                        <p className="text-xs font-medium">{t(step.labelKey)}</p>
                      </div>
                      {idx < STEPS.length - 1 && (
                        <ChevronRight className="w-3.5 h-3.5 text-muted-foreground/50 hidden sm:block" />
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </>
        )}

        {currentStep === 2 && (
          <div className="max-w-2xl mx-auto space-y-6" data-testid="container-plan-step">
            <div className="text-center space-y-2">
              <Sparkles className="w-8 h-8 text-primary mx-auto" />
              <h2 className="text-xl font-bold" data-testid="text-plan-title">
                {t("builder.planTitle", "Project Plan")}
              </h2>
              <p className="text-sm text-muted-foreground">
                {t("builder.planDescriptionAI", "Infinity AI is analyzing your project and creating a build plan")}
              </p>
            </div>

            <Card>
              <CardContent className="p-4 space-y-4">
                <div className="flex items-center gap-2 flex-wrap">
                  <Badge variant="outline" data-testid="badge-project-name">{projectName}</Badge>
                  {selectedTemplate && (
                    <Badge variant="secondary" data-testid="badge-template">
                      {t(TEMPLATES.find(tmpl => tmpl.id === selectedTemplate)?.nameKey || "")}
                    </Badge>
                  )}
                  <Badge variant="secondary" className="gap-1">
                    <Brain className="w-3 h-3" />
                    {t("builder.aiPowered", "AI-Powered")}
                  </Badge>
                </div>

                <div className="text-xs text-muted-foreground">
                  <p className="font-medium mb-1">{t("builder.yourPrompt", "Your Description")}:</p>
                  <p className="italic">{prompt}</p>
                </div>

                {isGeneratingPlan && !planText && (
                  <div className="flex items-center gap-3 py-8 justify-center">
                    <Loader2 className="w-5 h-5 animate-spin text-primary" />
                    <span className="text-sm text-muted-foreground">
                      {t("builder.generatingPlan", "AI is analyzing and creating your build plan...")}
                    </span>
                  </div>
                )}

                {planError && (
                  <div className="flex items-center gap-2 py-4 text-destructive">
                    <AlertCircle className="w-4 h-4" />
                    <span className="text-sm">{planError}</span>
                    <Button size="sm" variant="outline" onClick={() => startPlanGeneration(prompt, selectedTemplate || "empty", projectName)}>
                      {t("builder.retry", "Retry")}
                    </Button>
                  </div>
                )}

                {planText && (
                  <div>
                    <p className="text-xs text-muted-foreground font-medium mb-2 flex items-center gap-1.5">
                      <Zap className="w-3.5 h-3.5 text-primary" />
                      {t("builder.executionSteps", "Execution Steps")}:
                      {isGeneratingPlan && <Loader2 className="w-3 h-3 animate-spin" />}
                    </p>
                    <pre className="text-xs text-muted-foreground whitespace-pre-wrap font-mono leading-relaxed">{planText}</pre>
                  </div>
                )}

                {planText && !isGeneratingPlan && !planError && (
                  <div className="flex items-center gap-2 justify-center pt-2">
                    <Button variant="outline" onClick={handleStartOver} data-testid="button-reject-plan">
                      {t("builder.reject", "Reject")}
                    </Button>
                    <Button onClick={handleApprovePlan} className="gap-1.5" data-testid="button-approve-plan">
                      <Hammer className="w-4 h-4" />
                      {t("builder.approveBuild", "Approve & Build")}
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        )}

        {currentStep === 3 && (
          <div className="max-w-3xl mx-auto space-y-6" data-testid="container-generating">
            <div className="text-center space-y-3">
              <div className="relative w-20 h-20 mx-auto">
                <div className="absolute inset-0 rounded-full border-2 border-primary/20 animate-ping" />
                <div className="absolute inset-2 rounded-full border-2 border-primary/40 animate-pulse" />
                <div className="absolute inset-0 flex items-center justify-center">
                  <Hammer className="w-8 h-8 text-primary animate-spin" />
                </div>
              </div>
              <h2 className="text-xl font-bold" data-testid="text-generating-title">
                {t("builder.buildingProject", "Infinity is Building Your Project...")}
              </h2>
              <p className="text-sm text-muted-foreground">
                {t("builder.buildingDesc", "AI Agent is using its tools to create files, write code, and configure your project")}
              </p>
              {buildProgress && (
                <Badge variant="secondary" className="gap-1.5">
                  <Loader2 className="w-3 h-3 animate-spin" />
                  {buildProgress}
                </Badge>
              )}
            </div>

            <Card>
              <CardContent className="p-4 space-y-3">
                <div className="flex items-center gap-2">
                  <Terminal className="w-4 h-4 text-primary" />
                  <span className="text-sm font-medium">
                    {t("builder.toolLog", "Build Log")} ({buildToolCalls.length} {t("builder.operations", "operations")})
                  </span>
                </div>

                <div ref={toolLogRef} className="max-h-64 overflow-y-auto space-y-1.5" data-testid="container-tool-log">
                  {buildToolCalls.map((call) => (
                    <ToolCallCard key={call.id} call={call} t={t} />
                  ))}
                  {isBuilding && buildToolCalls.length === 0 && (
                    <div className="flex items-center gap-2 py-4 justify-center text-muted-foreground">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span className="text-xs">{t("builder.waitingForAgent", "Waiting for AI Agent to start...")}</span>
                    </div>
                  )}
                </div>

                {buildResponse && (
                  <div className="border-t pt-3">
                    <p className="text-xs text-muted-foreground font-medium mb-1">
                      {t("builder.agentOutput", "Agent Output")}:
                    </p>
                    <pre className="text-xs text-muted-foreground whitespace-pre-wrap font-mono max-h-32 overflow-y-auto">{buildResponse}</pre>
                  </div>
                )}

                {buildError && (
                  <div className="flex items-center gap-2 text-destructive border-t pt-3">
                    <AlertCircle className="w-4 h-4" />
                    <span className="text-xs">{buildError}</span>
                    <Button size="sm" variant="outline" onClick={startProjectBuild}>
                      {t("builder.retry", "Retry")}
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        )}

        {currentStep >= 4 && generatedProject && (
          <div className="space-y-6" data-testid="container-result">
            <div className="text-center space-y-2">
              <CheckCircle2 className="w-10 h-10 text-primary mx-auto" />
              <h2 className="text-xl font-bold" data-testid="text-result-title">
                {currentStep === 5
                  ? t("builder.deployReady", "Ready for Deployment!")
                  : t("builder.projectReady", "Project Generated!")}
              </h2>
              <p className="text-sm text-muted-foreground">
                {t("builder.projectReadyDescAI", "Infinity AI Agent built your project with real code. Preview it or download.")}
              </p>
            </div>

            {buildToolCalls.length > 0 && (
              <Card>
                <CardContent className="p-4 space-y-2">
                  <p className="text-xs font-medium flex items-center gap-1.5">
                    <Zap className="w-3.5 h-3.5 text-primary" />
                    {t("builder.buildSummary", "Build Summary")}
                  </p>
                  <div className="flex items-center gap-3 text-xs text-muted-foreground flex-wrap">
                    <span className="flex items-center gap-1">
                      <Wrench className="w-3 h-3" />
                      {buildToolCalls.length} {t("builder.toolsUsed", "tools used")}
                    </span>
                    <span className="flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3 text-emerald-500" />
                      {buildToolCalls.filter(tc => tc.success).length} {t("builder.succeeded", "succeeded")}
                    </span>
                    <span className="flex items-center gap-1">
                      <FileCode className="w-3 h-3" />
                      {(() => {
                        const writeCount = buildToolCalls.filter(tc => tc.tool === "write_file" || tc.tool === "edit_file").length;
                        const countFiles = (nodes: FileNode[] | undefined): number => {
                          if (!nodes) return 0;
                          return nodes.reduce((acc, n) => acc + (n.type === "file" ? 1 : countFiles(n.children)), 0);
                        };
                        const totalFiles = countFiles(projectFiles);
                        return totalFiles > writeCount ? totalFiles : writeCount;
                      })()} {t("builder.filesWritten", "files")}
                    </span>
                  </div>
                </CardContent>
              </Card>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <Card>
                <CardContent className="p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2">
                      <FolderOpen className="w-5 h-5 text-primary" />
                      <span className="font-medium text-sm" data-testid="text-generated-name">{generatedProject}</span>
                    </div>
                    {selectedTemplate && (
                      <Badge variant="secondary" className="text-[10px]">
                        {t(TEMPLATES.find(tmpl => tmpl.id === selectedTemplate)?.nameKey || "")}
                      </Badge>
                    )}
                  </div>

                  <p className="text-xs text-muted-foreground line-clamp-2" data-testid="text-generated-desc">
                    {prompt}
                  </p>

                  <div className="border border-border rounded-md max-h-60 overflow-y-auto p-2" data-testid="container-file-tree">
                    {projectFiles && projectFiles.length > 0 ? (
                      projectFiles.map((node) => (
                        <FileTreeView key={node.path} node={node} />
                      ))
                    ) : (
                      <div className="flex items-center justify-center py-4">
                        <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-2 flex-wrap">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setShowPreview(!showPreview)}
                      className="gap-1.5"
                      data-testid="button-toggle-preview"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      {t("builder.preview", "Preview")}
                    </Button>

                    <Button
                      size="sm"
                      variant="outline"
                      asChild
                      data-testid="button-download-project"
                    >
                      <a href={`/api/projects/${generatedProject}/download`} download>
                        <Download className="w-3.5 h-3.5" />
                        {t("builder.download", "Download")}
                      </a>
                    </Button>

                    {currentStep === 5 && (
                      <Badge variant="default" className="gap-1 text-[10px]">
                        <CheckCircle2 className="w-3 h-3" />
                        {t("builder.deployed", "Deploy files ready")}
                      </Badge>
                    )}
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-4 space-y-3">
                  <h3 className="text-sm font-semibold flex items-center gap-2">
                    <Play className="w-4 h-4 text-primary" />
                    {t("builder.nextSteps", "Next Steps")}
                  </h3>
                  <div className="space-y-2">
                    {[
                      { key: "builder.nextStep1", text: "Open the Agent and ask Infinity to customize your project further", icon: Sparkles },
                      { key: "builder.nextStep2", text: "Browse your project files in the Projects page", icon: FolderOpen },
                      { key: "builder.nextStep3", text: "Generate deployment files for Docker/cloud hosting", icon: Rocket },
                      { key: "builder.nextStep4", text: "Download the ZIP and run locally", icon: Download },
                    ].map((item, idx) => {
                      const Icon = item.icon;
                      return (
                        <div key={idx} className="flex items-start gap-2 text-xs text-muted-foreground">
                          <Icon className="w-3.5 h-3.5 mt-0.5 shrink-0 text-primary/60" />
                          <span>{t(item.key, item.text)}</span>
                        </div>
                      );
                    })}
                  </div>

                  <Button
                    size="sm"
                    variant="outline"
                    onClick={handleStartOver}
                    className="w-full gap-1.5 mt-2"
                    data-testid="button-create-another"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    {t("builder.createAnother", "Create Another Project")}
                  </Button>
                </CardContent>
              </Card>
            </div>

            {showPreview && (
              <Card data-testid="container-live-preview">
                <CardContent className="p-0">
                  <div className="flex items-center justify-between gap-2 px-4 py-2 border-b bg-muted/30">
                    <span className="text-xs text-muted-foreground">
                      {t("builder.livePreview", "Live Preview")} - {generatedProject}
                    </span>
                    <Button size="icon" variant="ghost" onClick={() => setShowPreview(false)}>
                      <X className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                  <iframe
                    src={`/api/projects/${generatedProject}/preview`}
                    className="w-full bg-white"
                    style={{ height: "400px" }}
                    sandbox="allow-scripts allow-same-origin"
                    title={`${generatedProject} preview`}
                    data-testid="iframe-live-preview"
                  />
                </CardContent>
              </Card>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

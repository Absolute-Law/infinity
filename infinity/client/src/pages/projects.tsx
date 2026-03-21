import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import {
  FolderOpen,
  Download,
  Trash2,
  FileCode,
  Folder,
  ChevronRight,
  ChevronDown,
  PackageOpen,
  Loader2,
  Eye,
  EyeOff,
  Rocket,
  Play,
  X,
  Maximize2,
  Minimize2,
  Sparkles,
  Copy,
} from "lucide-react";

interface Project {
  name: string;
  description: string;
  template: string;
  createdAt: string;
  fileCount: number;
  dirCount: number;
  hasZip: boolean;
  downloadUrl: string | null;
}

interface FileNode {
  name: string;
  path: string;
  type: "file" | "dir";
  size?: number;
  children?: FileNode[];
}

const TEMPLATE_LABELS: Record<string, string> = {
  html: "HTML",
  node: "Node.js",
  react: "React",
  python: "Python",
  "game-html": "Game",
  empty: "Custom",
  api: "REST API",
  fullstack: "Full Stack",
  dashboard: "Dashboard",
  ecommerce: "E-Commerce",
  "mobile-pwa": "Mobile PWA",
};

const TEMPLATE_COLORS: Record<string, string> = {
  html: "bg-orange-500/10 text-orange-500",
  node: "bg-green-500/10 text-green-500",
  react: "bg-sky-500/10 text-sky-500",
  python: "bg-yellow-500/10 text-yellow-500",
  "game-html": "bg-purple-500/10 text-purple-500",
  empty: "bg-zinc-500/10 text-zinc-500",
  api: "bg-teal-500/10 text-teal-500",
  fullstack: "bg-indigo-500/10 text-indigo-500",
  dashboard: "bg-blue-500/10 text-blue-500",
  ecommerce: "bg-pink-500/10 text-pink-500",
  "mobile-pwa": "bg-amber-500/10 text-amber-500",
};

function FileTreeItem({ node, projectName }: { node: FileNode; projectName: string }) {
  const [open, setOpen] = useState(false);

  if (node.type === "dir") {
    return (
      <div>
        <button
          className="flex items-center gap-1.5 py-1 w-full text-start hover:bg-muted/50 rounded px-1"
          onClick={() => setOpen(!open)}
          data-testid={`dir-${node.path}`}
        >
          {open ? <ChevronDown className="w-3.5 h-3.5 text-muted-foreground" /> : <ChevronRight className="w-3.5 h-3.5 text-muted-foreground" />}
          <Folder className="w-3.5 h-3.5 text-[hsl(43,85%,52%)]" />
          <span className="text-xs font-mono text-muted-foreground">{node.name}</span>
        </button>
        {open && node.children && (
          <div className="ps-4">
            {node.children.map((child) => (
              <FileTreeItem key={child.path} node={child} projectName={projectName} />
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="flex items-center gap-1.5 py-1 px-1" data-testid={`file-${node.path}`}>
      <FileCode className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
      <span className="text-xs font-mono text-muted-foreground truncate">{node.name}</span>
      {node.size !== undefined && (
        <span className="text-[10px] text-muted-foreground/50 ms-auto shrink-0">{node.size} lines</span>
      )}
      <Button
        size="icon"
        variant="ghost"
        className="w-6 h-6 shrink-0"
        onClick={() => {
          window.open(`/api/projects/${projectName}/asset?path=${encodeURIComponent(node.path)}`, "_blank");
        }}
        data-testid={`button-view-file-${node.path}`}
      >
        <Copy className="w-3 h-3" />
      </Button>
    </div>
  );
}

function FullScreenPreview({ projectName, onClose }: { projectName: string; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-[100] bg-black flex flex-col" style={{ paddingTop: "env(safe-area-inset-top)" }}>
      <div className="flex items-center justify-between px-3 py-2 bg-[hsl(0,0%,8%)] border-b border-[hsl(0,0%,15%)] shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <Play className="w-4 h-4 text-emerald-500" />
          <span className="text-sm font-mono text-white/80 truncate">{projectName}</span>
        </div>
        <Button
          size="sm"
          variant="ghost"
          onClick={onClose}
          className="text-white/60 hover:text-white"
          data-testid="button-close-fullscreen"
        >
          <X className="w-4 h-4" />
        </Button>
      </div>
      <iframe
        src={`/api/projects/${projectName}/preview`}
        className="flex-1 w-full bg-white"
        sandbox="allow-scripts allow-same-origin allow-forms allow-modals allow-popups"
        title={`${projectName} fullscreen preview`}
        data-testid="iframe-fullscreen-preview"
      />
    </div>
  );
}

function ProjectItem({ project }: { project: Project }) {
  const { t } = useTranslation();
  const { toast } = useToast();
  const [showFiles, setShowFiles] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [fullScreen, setFullScreen] = useState(false);

  const { data: files, isLoading: filesLoading } = useQuery<FileNode[]>({
    queryKey: ["/api/projects", project.name, "files"],
    queryFn: async () => {
      const res = await fetch(`/api/projects/${project.name}/files`);
      if (!res.ok) throw new Error("Failed to load files");
      return res.json();
    },
    enabled: showFiles,
  });

  const deleteMutation = useMutation({
    mutationFn: async () => {
      await apiRequest("DELETE", `/api/projects/${project.name}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
      toast({ title: t("projects.deleted", "Project deleted") });
    },
  });

  const deployMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", `/api/projects/${project.name}/deploy-files`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects"] });
      toast({ title: t("projects.deploySuccess", "Deploy files generated") });
    },
    onError: () => {
      toast({ title: t("projects.deployError", "Deploy failed"), variant: "destructive" });
    },
  });

  const templateColor = TEMPLATE_COLORS[project.template] || "bg-muted text-muted-foreground";

  return (
    <>
      {fullScreen && <FullScreenPreview projectName={project.name} onClose={() => setFullScreen(false)} />}

      <div className="border border-border rounded-lg overflow-hidden" data-testid={`card-project-${project.name}`}>
        <div className="px-4 py-3 bg-muted/50 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 min-w-0 flex-wrap">
            <span className="text-sm font-medium font-mono truncate" data-testid={`text-project-name-${project.name}`}>
              {project.name}
            </span>
            {project.template && (
              <Badge variant="secondary" className={`text-[10px] ${templateColor}`} data-testid={`badge-template-${project.name}`}>
                {TEMPLATE_LABELS[project.template] || project.template}
              </Badge>
            )}
          </div>
          {project.createdAt && (
            <span className="text-xs text-muted-foreground shrink-0" data-testid={`text-date-${project.name}`}>
              {new Date(project.createdAt).toLocaleDateString()}
            </span>
          )}
        </div>

        <div className="px-4 py-3">
          {project.description && (
            <p className="text-sm text-muted-foreground mb-3 line-clamp-2" data-testid={`text-description-${project.name}`}>
              {project.description}
            </p>
          )}

          <div className="flex items-center gap-4 text-xs text-muted-foreground mb-3">
            <span className="flex items-center gap-1" data-testid={`text-filecount-${project.name}`}>
              <FileCode className="w-3.5 h-3.5" />
              {project.fileCount} {t("projects.files", "ملفات")}
            </span>
            <span className="flex items-center gap-1" data-testid={`text-dircount-${project.name}`}>
              <Folder className="w-3.5 h-3.5" />
              {project.dirCount} {t("projects.folders", "مجلدات")}
            </span>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <Button
              size="sm"
              onClick={() => setFullScreen(true)}
              className="bg-emerald-600 hover:bg-emerald-700 text-white"
              data-testid={`button-run-${project.name}`}
            >
              <Play className="w-3.5 h-3.5" />
              {t("projects.run", "تشغيل")}
            </Button>

            <Button
              size="sm"
              variant="outline"
              onClick={() => setShowFiles(!showFiles)}
              data-testid={`button-browse-${project.name}`}
            >
              {showFiles ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              {showFiles ? t("projects.hideFiles", "إخفاء") : t("projects.browseFiles", "ملفات")}
            </Button>

            <Button
              size="sm"
              variant="outline"
              onClick={() => setShowPreview(!showPreview)}
              data-testid={`button-preview-${project.name}`}
            >
              {showPreview ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
              {t("projects.preview", "معاينة")}
            </Button>

            <Button
              size="sm"
              variant="outline"
              onClick={() => deployMutation.mutate()}
              disabled={deployMutation.isPending}
              data-testid={`button-deploy-${project.name}`}
            >
              {deployMutation.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Rocket className="w-3.5 h-3.5" />}
              {t("projects.deployFiles", "ملفات النشر")}
            </Button>

            {project.hasZip && project.downloadUrl && (
              <Button size="sm" variant="outline" asChild data-testid={`button-download-${project.name}`}>
                <a href={project.downloadUrl} download>
                  <Download className="w-3.5 h-3.5" />
                  {t("projects.download", "تحميل ZIP")}
                </a>
              </Button>
            )}

            {!project.hasZip && (
              <Badge variant="outline" className="text-[10px]" data-testid={`badge-nozip-${project.name}`}>
                <PackageOpen className="w-3 h-3" />
                {t("projects.askInfinity", "اطلب من إنفينتي التحسين")}
              </Badge>
            )}

            <Button
              size="icon"
              variant="ghost"
              className="text-destructive"
              onClick={() => deleteMutation.mutate()}
              disabled={deleteMutation.isPending}
              data-testid={`button-delete-${project.name}`}
            >
              <Trash2 className="w-3.5 h-3.5" />
            </Button>
          </div>
        </div>

        {showFiles && (
          <div className="border-t border-border px-4 py-3" data-testid={`filetree-${project.name}`}>
            <div className="max-h-80 overflow-y-auto">
              {filesLoading ? (
                <div className="flex items-center justify-center py-4">
                  <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
                </div>
              ) : files && files.length > 0 ? (
                files.map((node) => (
                  <FileTreeItem key={node.path} node={node} projectName={project.name} />
                ))
              ) : (
                <p className="text-sm text-muted-foreground text-center py-2" data-testid={`text-nofiles-${project.name}`}>
                  {t("projects.noFiles", "لا توجد ملفات")}
                </p>
              )}
            </div>
          </div>
        )}

        {showPreview && (
          <div className="border-t border-border" data-testid={`preview-${project.name}`}>
            <div className="flex items-center justify-between gap-2 px-4 py-2 bg-muted/50">
              <span className="text-xs text-muted-foreground truncate" data-testid={`text-preview-label-${project.name}`}>
                {t("projects.livePreview", "معاينة مباشرة")} — {project.name}
              </span>
              <div className="flex items-center gap-1">
                <Button size="icon" variant="ghost" onClick={() => setFullScreen(true)} data-testid={`button-fullscreen-${project.name}`}>
                  <Maximize2 className="w-3.5 h-3.5" />
                </Button>
                <Button size="icon" variant="ghost" onClick={() => setShowPreview(false)} data-testid={`button-close-preview-${project.name}`}>
                  <X className="w-3.5 h-3.5" />
                </Button>
              </div>
            </div>
            <iframe
              src={`/api/projects/${project.name}/preview`}
              className="w-full bg-white"
              style={{ height: "70vh" }}
              sandbox="allow-scripts allow-same-origin allow-forms allow-modals allow-popups"
              title={`${project.name} preview`}
              data-testid={`iframe-preview-${project.name}`}
            />
          </div>
        )}
      </div>
    </>
  );
}

export default function ProjectsPage() {
  const { t } = useTranslation();

  const { data: projects, isLoading } = useQuery<Project[]>({
    queryKey: ["/api/projects"],
  });

  return (
    <div className="h-full overflow-y-auto p-4 sm:p-8">
      <div className="max-w-5xl mx-auto">
        <h1 className="text-2xl sm:text-3xl font-bold text-foreground mb-6 sm:mb-8 flex items-center gap-3" data-testid="text-projects-title">
          <FolderOpen className="w-6 sm:w-7 h-6 sm:h-7" />
          {t("projects.title", "المشاريع")}
        </h1>

        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" data-testid="loader-projects" />
          </div>
        ) : projects && projects.length > 0 ? (
          <div className="space-y-4">
            {projects.map((project) => (
              <ProjectItem key={project.name} project={project} />
            ))}
          </div>
        ) : (
          <div className="border border-border rounded-lg overflow-hidden" data-testid="container-empty-projects">
            <div className="flex flex-col items-center justify-center py-16 px-4 space-y-4">
              <FolderOpen className="w-16 h-16 text-muted-foreground/30" />
              <div className="text-center space-y-2">
                <p className="font-medium text-muted-foreground" data-testid="text-empty-title">
                  {t("projects.empty", "لا توجد مشاريع بعد")}
                </p>
                <p className="text-sm text-muted-foreground/80 max-w-md" data-testid="text-empty-hint">
                  {t("projects.emptyHint", 'اذهب لصفحة الوكيل واطلب من إنفينتي بناء شيء. مثال: "ابني لي لعبة ثعبان" أو "أنشئ موقع معرض أعمال"')}
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

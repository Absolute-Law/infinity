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
  ExternalLink,
  X,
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
  react: "bg-cyan-500/10 text-cyan-500",
  python: "bg-yellow-500/10 text-yellow-500",
  "game-html": "bg-purple-500/10 text-purple-500",
  empty: "bg-muted text-muted-foreground",
  api: "bg-blue-500/10 text-blue-500",
  fullstack: "bg-indigo-500/10 text-indigo-500",
  dashboard: "bg-violet-500/10 text-violet-500",
  ecommerce: "bg-emerald-500/10 text-emerald-500",
  "mobile-pwa": "bg-pink-500/10 text-pink-500",
};

function FileTreeItem({ node, projectName, depth = 0 }: { node: FileNode; projectName: string; depth?: number }) {
  const [expanded, setExpanded] = useState(false);
  const [fileContent, setFileContent] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const viewFile = async () => {
    if (fileContent !== null) {
      setFileContent(null);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`/api/projects/${projectName}/file?path=${encodeURIComponent(node.path)}`);
      const data = await res.json();
      setFileContent(data.content || "");
    } catch {
      setFileContent("Error loading file");
    }
    setLoading(false);
  };

  const formatSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  if (node.type === "dir") {
    return (
      <div>
        <button
          className="flex items-center gap-1.5 py-1 px-2 w-full text-left text-sm hover-elevate rounded-md"
          style={{ paddingLeft: `${depth * 16 + 8}px` }}
          onClick={() => setExpanded(!expanded)}
          data-testid={`tree-dir-${node.name}`}
        >
          {expanded ? <ChevronDown className="w-3.5 h-3.5 text-muted-foreground" /> : <ChevronRight className="w-3.5 h-3.5 text-muted-foreground" />}
          <Folder className="w-4 h-4 text-amber-500" />
          <span>{node.name}/</span>
        </button>
        {expanded && node.children?.map((child) => (
          <FileTreeItem key={child.path} node={child} projectName={projectName} depth={depth + 1} />
        ))}
      </div>
    );
  }

  return (
    <div>
      <button
        className="flex items-center gap-1.5 py-1 px-2 w-full text-left text-sm hover-elevate rounded-md"
        style={{ paddingLeft: `${depth * 16 + 8}px` }}
        onClick={viewFile}
        data-testid={`tree-file-${node.name}`}
      >
        <FileCode className="w-4 h-4 text-muted-foreground" />
        <span className="flex-1 truncate">{node.name}</span>
        {node.size !== undefined && (
          <span className="text-[10px] text-muted-foreground">{formatSize(node.size)}</span>
        )}
        {loading && <Loader2 className="w-3 h-3 animate-spin" />}
      </button>
      {fileContent !== null && (
        <div className="mx-2 mb-2 p-3 bg-muted/50 rounded-md overflow-x-auto" style={{ marginLeft: `${depth * 16 + 8}px` }}>
          <pre className="text-xs font-mono whitespace-pre-wrap break-all">{fileContent}</pre>
        </div>
      )}
    </div>
  );
}

function ProjectItem({ project }: { project: Project }) {
  const { t } = useTranslation();
  const { toast } = useToast();
  const [showFiles, setShowFiles] = useState(false);
  const [showPreview, setShowPreview] = useState(false);

  const { data: files, isLoading: filesLoading } = useQuery<FileNode[]>({
    queryKey: ["/api/projects", project.name, "files"],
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
    onSuccess: (data: any) => {
      queryClient.invalidateQueries({ queryKey: ["/api/projects", project.name, "files"] });
      toast({
        title: t("projects.deployFilesGenerated", "Deploy files generated"),
        description: data.output?.split("\n")[0] || "",
      });
    },
    onError: () => {
      toast({
        title: t("projects.deployFilesFailed", "Failed to generate deploy files"),
        variant: "destructive",
      });
    },
  });

  const templateColor = TEMPLATE_COLORS[project.template] || "bg-muted text-muted-foreground";

  return (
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
          <p className="text-sm text-muted-foreground mb-3 truncate" data-testid={`text-description-${project.name}`}>
            {project.description}
          </p>
        )}

        <div className="flex items-center gap-4 text-xs text-muted-foreground mb-3">
          <span className="flex items-center gap-1" data-testid={`text-filecount-${project.name}`}>
            <FileCode className="w-3.5 h-3.5" />
            {project.fileCount} {t("projects.files", "files")}
          </span>
          <span className="flex items-center gap-1" data-testid={`text-dircount-${project.name}`}>
            <Folder className="w-3.5 h-3.5" />
            {project.dirCount} {t("projects.folders", "folders")}
          </span>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <Button
            size="sm"
            variant="outline"
            onClick={() => setShowFiles(!showFiles)}
            data-testid={`button-browse-${project.name}`}
          >
            {showFiles ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            {showFiles ? t("projects.hideFiles", "Hide") : t("projects.browseFiles", "Browse")}
          </Button>

          <Button
            size="sm"
            variant="outline"
            onClick={() => setShowPreview(!showPreview)}
            data-testid={`button-preview-${project.name}`}
          >
            <ExternalLink className="w-3.5 h-3.5" />
            {t("projects.preview", "Preview")}
          </Button>

          <Button
            size="sm"
            variant="outline"
            onClick={() => deployMutation.mutate()}
            disabled={deployMutation.isPending}
            data-testid={`button-deploy-${project.name}`}
          >
            {deployMutation.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Rocket className="w-3.5 h-3.5" />}
            {t("projects.deployFiles", "Deploy Files")}
          </Button>

          {project.hasZip && project.downloadUrl && (
            <Button size="sm" variant="outline" asChild data-testid={`button-download-${project.name}`}>
              <a href={project.downloadUrl} download>
                <Download className="w-3.5 h-3.5" />
                {t("projects.download", "Download ZIP")}
              </a>
            </Button>
          )}

          {!project.hasZip && (
            <Badge variant="outline" className="text-[10px]" data-testid={`badge-nozip-${project.name}`}>
              <PackageOpen className="w-3 h-3" />
              {t("projects.askInfinity", "Ask Infinity to package")}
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
                {t("projects.noFiles", "No files found")}
              </p>
            )}
          </div>
        </div>
      )}

      {showPreview && (
        <div className="border-t border-border" data-testid={`preview-${project.name}`}>
          <div className="flex items-center justify-between gap-2 px-4 py-2 bg-muted/50">
            <span className="text-xs text-muted-foreground truncate" data-testid={`text-preview-label-${project.name}`}>
              {t("projects.livePreview", "Live Preview")} - {project.name}
            </span>
            <Button size="icon" variant="ghost" onClick={() => setShowPreview(false)} data-testid={`button-close-preview-${project.name}`}>
              <X className="w-3.5 h-3.5" />
            </Button>
          </div>
          <iframe
            src={`/api/projects/${project.name}/preview`}
            className="w-full bg-white"
            style={{ height: "400px" }}
            sandbox="allow-scripts"
            title={`${project.name} preview`}
            data-testid={`iframe-preview-${project.name}`}
          />
        </div>
      )}
    </div>
  );
}

export default function ProjectsPage() {
  const { t } = useTranslation();

  const { data: projects, isLoading } = useQuery<Project[]>({
    queryKey: ["/api/projects"],
  });

  return (
    <div className="h-full overflow-y-auto p-8">
      <div className="max-w-5xl mx-auto">
        <h1 className="text-3xl font-bold text-foreground mb-8 flex items-center gap-3" data-testid="text-projects-title">
          <FolderOpen className="w-7 h-7" />
          {t("projects.title", "Projects")}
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
                  {t("projects.empty", "No projects yet")}
                </p>
                <p className="text-sm text-muted-foreground/80 max-w-md" data-testid="text-empty-hint">
                  {t("projects.emptyHint", 'Go to the Agent page and ask Infinity to build something. For example: "Build me a snake game" or "Create a portfolio website"')}
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

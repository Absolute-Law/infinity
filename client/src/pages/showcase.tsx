import { useTranslation } from "react-i18next";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Trophy,
  FolderOpen,
  FileCode,
  Folder,
  Calendar,
  User,
  Sparkles,
} from "lucide-react";

interface ShowcaseProject {
  name: string;
  description: string;
  template: string;
  createdAt: string;
  fileCount: number;
  dirCount: number;
  author: string;
}

const TEMPLATE_COLORS: Record<string, string> = {
  html: "text-orange-400",
  node: "text-emerald-400",
  react: "text-violet-400",
  python: "text-yellow-400",
  "game-html": "text-pink-400",
};

export default function ShowcasePage() {
  const { t } = useTranslation();

  const { data: projects, isLoading } = useQuery<ShowcaseProject[]>({
    queryKey: ["/api/showcase"],
  });

  return (
    <div className="h-full overflow-y-auto p-6">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="space-y-2">
          <h1 className="text-2xl font-bold flex items-center gap-2" data-testid="text-showcase-title">
            <Trophy className="w-6 h-6 text-amber-400" />
            {t("showcase.title", "Project Showcase")}
          </h1>
          <p className="text-sm text-muted-foreground">
            {t("showcase.subtitle", "Projects built by Infinity users — explore what's possible with autonomous AI")}
          </p>
        </div>

        {isLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <Card key={i}>
                <CardHeader className="pb-3">
                  <Skeleton className="h-5 w-3/4" />
                </CardHeader>
                <CardContent>
                  <Skeleton className="h-4 w-full mb-2" />
                  <Skeleton className="h-4 w-2/3" />
                </CardContent>
              </Card>
            ))}
          </div>
        ) : projects && projects.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {projects.map((project) => (
              <Card key={`${project.author}-${project.name}`} className="hover-elevate" data-testid={`card-showcase-${project.name}`}>
                <CardHeader className="flex flex-row items-start justify-between gap-2 pb-2">
                  <div className="space-y-1 min-w-0">
                    <CardTitle className="text-base truncate flex items-center gap-2">
                      <FolderOpen className={`w-4 h-4 shrink-0 ${TEMPLATE_COLORS[project.template] || "text-muted-foreground"}`} />
                      {project.name}
                    </CardTitle>
                  </div>
                  {project.template && (
                    <Badge variant="secondary" className="shrink-0 text-[10px]">
                      {project.template}
                    </Badge>
                  )}
                </CardHeader>
                <CardContent className="space-y-3">
                  {project.description && (
                    <p className="text-sm text-muted-foreground line-clamp-2" data-testid={`text-showcase-desc-${project.name}`}>
                      {project.description}
                    </p>
                  )}
                  <div className="flex items-center gap-3 text-xs text-muted-foreground/70 flex-wrap">
                    <span className="flex items-center gap-1">
                      <FileCode className="w-3 h-3" />
                      {project.fileCount} {t("showcase.files", "files")}
                    </span>
                    <span className="flex items-center gap-1">
                      <Folder className="w-3 h-3" />
                      {project.dirCount} {t("showcase.dirs", "dirs")}
                    </span>
                    <span className="flex items-center gap-1">
                      <User className="w-3 h-3" />
                      {project.author}
                    </span>
                    {project.createdAt && (
                      <span className="flex items-center gap-1">
                        <Calendar className="w-3 h-3" />
                        {project.createdAt}
                      </span>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        ) : (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-16 space-y-4">
              <Sparkles className="w-16 h-16 text-muted-foreground/30" />
              <div className="text-center space-y-2">
                <p className="font-medium text-muted-foreground">
                  {t("showcase.empty", "No projects yet")}
                </p>
                <p className="text-sm text-muted-foreground/80 max-w-md">
                  {t("showcase.emptyHint", "Be the first! Ask Infinity to build something and your project will appear here for everyone to see.")}
                </p>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}

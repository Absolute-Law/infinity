import { useTranslation } from "react-i18next";
import { useQuery } from "@tanstack/react-query";
import { Loader2, Globe, MoreVertical } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { AskICEButton } from "@/components/ask-ice-button";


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

export default function PublishedPage() {
  const { t } = useTranslation();

  const { data: projects, isLoading } = useQuery<Project[]>({
    queryKey: ["/api/projects"],
  });

  const publishedProjects = projects?.filter(p => p.hasZip) || [];

  return (
    <div className="h-full overflow-y-auto p-8">
      <div className="max-w-4xl mx-auto">
        <h1 className="text-3xl font-bold text-foreground mb-8" data-testid="text-published-title">
          {t("published.title", "Published apps")}
        </h1>

        {isLoading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
          </div>
        ) : publishedProjects.length > 0 ? (
          <div className="space-y-2">
            {publishedProjects.map((project) => (
              <div
                key={project.name}
                className="flex items-center justify-between gap-4 p-4 rounded-lg border border-border hover-elevate"
                data-testid={`row-published-${project.name}`}
              >
                <div className="flex items-center gap-3 flex-1 min-w-0">
                  <div className="w-8 h-8 rounded-md bg-primary/10 flex items-center justify-center shrink-0">
                    <Globe className="w-4 h-4 text-primary" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">
                      {project.name}.ice.app
                    </p>
                    <div className="flex items-center gap-2 mt-0.5">
                      <Badge variant="secondary" className="text-[10px]">
                        {t("published.autoscale", "Autoscale")}
                      </Badge>
                      <span className="text-[11px] text-muted-foreground">
                        {t("published.lastPublished", "last published")} {new Date(project.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="w-2 h-2 rounded-full bg-emerald-500" />
                  <Button size="icon" variant="ghost" data-testid={`button-published-menu-${project.name}`}>
                    <Globe className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-16">
            <Globe className="w-16 h-16 text-muted-foreground/20 mx-auto mb-4" />
            <p className="text-muted-foreground">
              {t("published.empty", "No published apps yet. Deploy a project to see it here.")}
            </p>
          </div>
        )}
      </div>
      <AskICEButton promptAr="ساعدني في إدارة التطبيقات المنشورة" promptEn="Help me manage published apps" />
    </div>
  );
}

import { useTranslation } from "react-i18next";
import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import {
  Search,
  Plus,
  Code2,
  CheckCircle2,
  Loader2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

const LANGUAGES = [
  { name: "Python", users: "34.5M", color: "bg-blue-600", verified: true },
  { name: "HTML, CSS, JS", users: "10.8M", color: "bg-orange-500", verified: true },
  { name: "Node.js", users: "6.3M", color: "bg-green-600", verified: true },
  { name: "C++", users: "4.7M", color: "bg-blue-500", verified: true },
  { name: "Java", users: "4.5M", color: "bg-red-500", verified: true },
  { name: "C", users: "4.3M", color: "bg-gray-500", verified: true },
  { name: "C#", users: "732.2K", color: "bg-purple-600", verified: true },
  { name: "Bash", users: "622K", color: "bg-gray-700 dark:bg-gray-400", verified: true },
  { name: "PHP", users: "549.7K", color: "bg-indigo-500", verified: true },
  { name: "Go", users: "491.4K", color: "bg-cyan-500", verified: true },
  { name: "Rust", users: "338.9K", color: "bg-orange-600", verified: true },
  { name: "TypeScript", users: "205.9K", color: "bg-blue-400", verified: true },
];

const TEMPLATES = [
  { id: "empty", nameKey: "builder.tplEmpty", descKey: "builder.tplEmptyDesc" },
  { id: "html", nameKey: "builder.tplHTML", descKey: "builder.tplHTMLDesc" },
  { id: "node", nameKey: "builder.tplNode", descKey: "builder.tplNodeDesc" },
  { id: "react", nameKey: "builder.tplReact", descKey: "builder.tplReactDesc" },
  { id: "python", nameKey: "builder.tplPython", descKey: "builder.tplPythonDesc" },
  { id: "game-html", nameKey: "builder.tplGame", descKey: "builder.tplGameDesc" },
  { id: "api", nameKey: "builder.tplAPI", descKey: "builder.tplAPIDesc" },
  { id: "fullstack", nameKey: "builder.tplFullstack", descKey: "builder.tplFullstackDesc" },
  { id: "dashboard", nameKey: "builder.tplDashboard", descKey: "builder.tplDashboardDesc" },
  { id: "ecommerce", nameKey: "builder.tplEcommerce", descKey: "builder.tplEcommerceDesc" },
  { id: "mobile-pwa", nameKey: "builder.tplMobilePWA", descKey: "builder.tplMobilePWADesc" },
  { id: "ai-ml", nameKey: "builder.tplAIML", descKey: "builder.tplAIMLDesc" },
  { id: "mobile-native", nameKey: "builder.tplMobileNative", descKey: "builder.tplMobileNativeDesc" },
  { id: "system-tool", nameKey: "builder.tplSystemTool", descKey: "builder.tplSystemToolDesc" },
];

export default function FrameworksPage() {
  const { t } = useTranslation();
  const { toast } = useToast();
  const [searchQuery, setSearchQuery] = useState("");

  const filteredLanguages = LANGUAGES.filter(l =>
    l.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const filteredTemplates = TEMPLATES.filter(tmpl =>
    t(tmpl.nameKey).toLowerCase().includes(searchQuery.toLowerCase()) ||
    t(tmpl.descKey).toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="h-full overflow-y-auto p-8">
      <div className="max-w-5xl mx-auto">
        <div className="flex items-center justify-between gap-4 mb-2 flex-wrap">
          <h1 className="text-3xl font-bold text-foreground" data-testid="text-frameworks-title">
            {t("frameworks.title", "Developer Frameworks")}
          </h1>
          <div className="flex items-center gap-2">
            <Button className="gap-2" data-testid="button-create-framework">
              <Plus className="w-4 h-4" />
              {t("frameworks.create", "Create")}
            </Button>
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder={t("frameworks.searchPlaceholder", "Search Frameworks")}
                className="pl-9 w-[200px] text-sm"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                data-testid="input-search-frameworks"
              />
            </div>
          </div>
        </div>

        <p className="text-sm text-muted-foreground mb-2">
          {t("frameworks.desc", "Developer frameworks are advanced coding stacks that can be used to start your next project.")}
        </p>
        <a href="#" className="text-sm text-primary mb-8 inline-block" data-testid="link-how-to-publish">
          {t("frameworks.howToPublish", "How to publish a Framework")}
        </a>

        <div className="space-y-10 mt-6">
          <div>
            <h2 className="text-xl font-bold mb-4" data-testid="text-languages-title">
              {t("frameworks.languages", "Languages")}
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
              {filteredLanguages.map((lang) => (
                <div
                  key={lang.name}
                  className="border border-border rounded-lg p-4 hover-elevate cursor-pointer"
                  data-testid={`card-lang-${lang.name}`}
                >
                  <div className="flex items-center gap-2 mb-2">
                    <div className={`w-8 h-8 rounded-md ${lang.color} flex items-center justify-center`}>
                      <Code2 className="w-4 h-4 text-white" />
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <p className="text-sm font-medium truncate">{lang.name}</p>
                    {lang.verified && <CheckCircle2 className="w-3.5 h-3.5 text-primary shrink-0" />}
                  </div>
                  <p className="text-[11px] text-muted-foreground mt-0.5">+ {lang.users}</p>
                </div>
              ))}
            </div>
          </div>

          <div>
            <h2 className="text-xl font-bold mb-4" data-testid="text-templates-title">
              {t("frameworks.templates", "Infinity Templates")}
            </h2>
            <p className="text-sm text-muted-foreground mb-4">
              {t("frameworks.templatesDesc", "14 project templates available. Ask Infinity to create a project using any template.")}
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
              {filteredTemplates.map((tmpl) => (
                <div
                  key={tmpl.id}
                  className="border border-border rounded-lg p-4 hover-elevate cursor-pointer"
                  data-testid={`card-template-${tmpl.id}`}
                >
                  <div className="w-8 h-8 rounded-md bg-primary/10 flex items-center justify-center mb-2">
                    <Code2 className="w-4 h-4 text-primary" />
                  </div>
                  <p className="text-sm font-medium">{t(tmpl.nameKey)}</p>
                  <p className="text-[11px] text-muted-foreground mt-0.5">{t(tmpl.descKey)}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

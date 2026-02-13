import { useTranslation } from "react-i18next";
import { useQuery } from "@tanstack/react-query";
import {
  Search,
  Plus,
  Database,
  HardDrive,
  Shield,
  Globe,
  Zap,
  Loader2,
  Terminal,
  FileCode,
  FolderOpen,
  BarChart3,
  Package,
  Download,
  Copy,
  Move,
  Scissors,
  Play,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useState } from "react";

const MANAGED_INTEGRATIONS = [
  { name: "PostgreSQL Database", type: "Database", icon: Database, status: "active" },
  { name: "Object Storage", type: "Storage", icon: HardDrive, status: "active" },
  { name: "Replit Auth", type: "Authentication", icon: Shield, status: "active" },
  { name: "AI Models (21)", type: "AI/ML", icon: Zap, status: "active" },
];

const TOOL_CONNECTORS = [
  { name: "execute_shell", description: "Execute shell commands with timeout protection", icon: Terminal },
  { name: "read_file", description: "Read file contents from the filesystem", icon: FileCode },
  { name: "write_file", description: "Write content to files", icon: FileCode },
  { name: "list_directory", description: "Browse directory contents", icon: FolderOpen },
  { name: "search_files", description: "Search for patterns across files", icon: Search },
  { name: "analyze_code", description: "Analyze code quality and patterns", icon: BarChart3 },
  { name: "create_project", description: "Create projects from templates", icon: Package },
  { name: "web_fetch", description: "Fetch content from URLs", icon: Globe },
  { name: "run_sql", description: "Execute SQL queries with safety checks", icon: Database },
  { name: "download_file", description: "Download files from URLs", icon: Download },
  { name: "copy_path", description: "Copy files and directories", icon: Copy },
  { name: "move_rename", description: "Move or rename files", icon: Move },
  { name: "edit_file", description: "Edit file contents with find/replace", icon: Scissors },
  { name: "run_python", description: "Execute Python code", icon: Play },
  { name: "run_javascript", description: "Execute JavaScript/TypeScript code", icon: Play },
  { name: "translate_text", description: "Translate text between 100+ languages", icon: Globe },
  { name: "search_web", description: "Search the web via DuckDuckGo", icon: Search },
  { name: "wikipedia", description: "Look up Wikipedia articles", icon: Globe },
  { name: "weather", description: "Get weather data from Open-Meteo", icon: Globe },
];

export default function IntegrationsPage() {
  const { t } = useTranslation();
  const [searchQuery, setSearchQuery] = useState("");

  const filteredConnectors = TOOL_CONNECTORS.filter(
    c => c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
         c.description.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="h-full overflow-y-auto p-8">
      <div className="max-w-4xl mx-auto">
        <div className="flex items-center justify-between gap-4 mb-8 flex-wrap">
          <h1 className="text-3xl font-bold text-foreground flex items-center gap-3" data-testid="text-integrations-title">
            <Zap className="w-7 h-7" />
            {t("integrations.title", "Integrations")}
          </h1>
          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder={t("integrations.searchPlaceholder", "Search integrations")}
                className="pl-9 w-[220px] text-sm"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                data-testid="input-search-integrations"
              />
            </div>
            <Button variant="outline" className="gap-2 text-sm" data-testid="button-request-integration">
              <Plus className="w-4 h-4" />
              {t("integrations.requestIntegration", "Request an integration")}
            </Button>
          </div>
        </div>

        <div className="space-y-8">
          <div>
            <h2 className="text-xl font-bold mb-2" data-testid="text-managed-title">
              {t("integrations.managedTitle", "Infinity managed")}
            </h2>
            <p className="text-sm text-muted-foreground mb-4">
              {t("integrations.managedDesc", "These are built-in integrations that work automatically. Start using them right away.")}
            </p>
            <div className="border border-border rounded-lg overflow-hidden">
              <div className="grid grid-cols-3 gap-4 px-4 py-2.5 bg-muted/50 text-xs font-medium text-muted-foreground uppercase tracking-wider">
                <span>{t("integrations.name", "Name")}</span>
                <span>{t("integrations.type", "Type")}</span>
                <span className="text-right">{t("integrations.status", "Status")}</span>
              </div>
              {MANAGED_INTEGRATIONS.map((item) => (
                <div
                  key={item.name}
                  className="grid grid-cols-3 gap-4 px-4 py-3 border-t border-border items-center hover-elevate"
                  data-testid={`row-managed-${item.name}`}
                >
                  <div className="flex items-center gap-2">
                    <item.icon className="w-4 h-4 text-muted-foreground" />
                    <span className="text-sm font-medium">{item.name}</span>
                  </div>
                  <span className="text-sm text-muted-foreground">{item.type}</span>
                  <div className="text-right">
                    <Badge variant="secondary" className="text-[10px]">
                      {t("integrations.active", "Active")}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div>
            <h2 className="text-xl font-bold mb-2" data-testid="text-connectors-title">
              {t("integrations.connectorsTitle", "Tools & Connectors")}
            </h2>
            <p className="text-sm text-muted-foreground mb-4">
              {t("integrations.connectorsDesc", "These are the 28 tools available to Infinity Agent. All tools are active and ready to use.")}
            </p>
            <div className="border border-border rounded-lg overflow-hidden">
              <div className="grid grid-cols-3 gap-4 px-4 py-2.5 bg-muted/50 text-xs font-medium text-muted-foreground uppercase tracking-wider">
                <span>{t("integrations.name", "Name")}</span>
                <span>{t("integrations.description", "Description")}</span>
                <span className="text-right">{t("integrations.connectionStatus", "Connection Status")}</span>
              </div>
              {filteredConnectors.map((item) => (
                <div
                  key={item.name}
                  className="grid grid-cols-3 gap-4 px-4 py-3 border-t border-border items-center hover-elevate"
                  data-testid={`row-connector-${item.name}`}
                >
                  <div className="flex items-center gap-2">
                    <item.icon className="w-4 h-4 text-muted-foreground" />
                    <span className="text-sm font-medium font-mono">{item.name}</span>
                  </div>
                  <span className="text-sm text-muted-foreground truncate">{item.description}</span>
                  <div className="text-right">
                    <Badge variant="outline" className="text-[10px] text-emerald-500 border-emerald-500/30">
                      {t("integrations.connected", "Connected")}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

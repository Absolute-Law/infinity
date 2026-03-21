import { useTranslation } from "react-i18next";
import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import type { MemoryEntry } from "@shared/schema";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Brain, Search, Star, Archive, Plus, Tag } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { AskICEButton } from "@/components/ask-ice-button";


const typeConfig: Record<string, { label: string; className: string }> = {
  episodic: {
    label: "Episodic",
    className: "border-blue-500 text-blue-600 dark:text-blue-400",
  },
  semantic: {
    label: "Semantic",
    className: "border-purple-500 text-purple-600 dark:text-purple-400",
  },
  procedural: {
    label: "Procedural",
    className: "border-green-500 text-green-600 dark:text-green-400",
  },
  decision: {
    label: "Decision",
    className: "border-orange-500 text-orange-600 dark:text-orange-400",
  },
};

function MemoryCard({
  entry,
  onPin,
  onArchive,
  pinPending,
  archivePending,
}: {
  entry: MemoryEntry;
  onPin: (id: string) => void;
  onArchive: (id: string) => void;
  pinPending: boolean;
  archivePending: boolean;
}) {
  const { t } = useTranslation();
  const config = typeConfig[entry.type] || typeConfig.episodic;

  return (
    <Card data-testid={`card-memory-${entry.id}`}>
      <CardContent className="p-4">
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div className="flex-1 min-w-0 space-y-2">
            <div className="flex items-center gap-2 flex-wrap">
              <Badge variant="outline" className={`text-[10px] ${config.className}`}>
                {t(`memory.types.${entry.type}`)}
              </Badge>
              {entry.pinned && (
                <Star className="w-3 h-3 text-yellow-500 fill-yellow-500" />
              )}
              <span className="text-[10px] text-muted-foreground font-mono" data-testid={`text-timestamp-${entry.id}`}>
                {new Date(entry.createdAt).toLocaleString()}
              </span>
            </div>

            <p className="text-sm" data-testid={`text-content-${entry.id}`}>{entry.content}</p>

            {entry.tags && entry.tags.length > 0 && (
              <div className="flex items-center gap-1.5 flex-wrap">
                <Tag className="w-3 h-3 text-muted-foreground" />
                {entry.tags.map((tag, idx) => (
                  <Badge key={idx} variant="secondary" className="text-[10px]" data-testid={`badge-tag-${entry.id}-${idx}`}>
                    {tag}
                  </Badge>
                ))}
              </div>
            )}

            <div className="flex items-center gap-4 flex-wrap text-[10px] text-muted-foreground">
              <span data-testid={`text-source-${entry.id}`}>
                {t("memory.source")}: {entry.source}
              </span>
              <span data-testid={`text-confidence-${entry.id}`}>
                {t("memory.confidence")}: {entry.confidence}%
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1 flex-shrink-0">
            <Button
              size="icon"
              variant="ghost"
              className="toggle-elevate"
              onClick={() => onPin(entry.id)}
              disabled={pinPending}
              data-testid={`button-pin-${entry.id}`}
            >
              <Star className={`w-4 h-4 ${entry.pinned ? "text-yellow-500 fill-yellow-500" : ""}`} />
            </Button>
            <Button
              size="icon"
              variant="ghost"
              onClick={() => onArchive(entry.id)}
              disabled={archivePending}
              data-testid={`button-archive-${entry.id}`}
            >
              <Archive className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export default function Memory() {
  const { t } = useTranslation();
  const { toast } = useToast();
  const [filter, setFilter] = useState<"all" | "timeline" | "pinned">("all");
  const [searchText, setSearchText] = useState("");
  const [showAddForm, setShowAddForm] = useState(false);
  const [newContent, setNewContent] = useState("");
  const [newType, setNewType] = useState("episodic");
  const [newTags, setNewTags] = useState("");
  const [searchResults, setSearchResults] = useState<MemoryEntry[] | null>(null);

  const { data: allMemories, isLoading } = useQuery<MemoryEntry[]>({
    queryKey: ["/api/memory"],
  });

  const { data: pinnedMemories, isLoading: pinnedLoading } = useQuery<MemoryEntry[]>({
    queryKey: ["/api/memory", "pinned"],
    queryFn: async () => {
      const res = await fetch("/api/memory?pinned=true");
      return res.json();
    },
    enabled: filter === "pinned",
  });

  const ingestMutation = useMutation({
    mutationFn: async (data: { content: string; type: string; tags: string[] }) => {
      await apiRequest("POST", "/api/memory/ingest", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/memory"] });
      setNewContent("");
      setNewType("episodic");
      setNewTags("");
      setShowAddForm(false);
      toast({ title: t("common.success"), description: t("memory.ingestSuccess") });
    },
    onError: (err: Error) => {
      toast({ title: t("common.error"), description: err.message, variant: "destructive" });
    },
  });

  const pinMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("POST", "/api/memory/pin", { id });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/memory"] });
    },
    onError: (err: Error) => {
      toast({ title: t("common.error"), description: err.message, variant: "destructive" });
    },
  });

  const archiveMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("POST", "/api/memory/archive", { id });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/memory"] });
    },
    onError: (err: Error) => {
      toast({ title: t("common.error"), description: err.message, variant: "destructive" });
    },
  });

  const searchMutation = useMutation({
    mutationFn: async (query: string) => {
      const res = await apiRequest("POST", "/api/memory/recall", { query });
      return res.json();
    },
    onSuccess: (data: MemoryEntry[]) => {
      setSearchResults(data);
    },
    onError: (err: Error) => {
      toast({ title: t("common.error"), description: err.message, variant: "destructive" });
    },
  });

  const handleSearch = (value: string) => {
    setSearchText(value);
    if (value.trim()) {
      searchMutation.mutate(value.trim());
    } else {
      setSearchResults(null);
    }
  };

  const handleSubmit = () => {
    if (!newContent.trim()) return;
    const tags = newTags
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);
    ingestMutation.mutate({ content: newContent.trim(), type: newType, tags });
  };

  let displayedMemories: MemoryEntry[] = [];
  if (searchResults) {
    displayedMemories = searchResults;
  } else if (filter === "pinned") {
    displayedMemories = pinnedMemories || [];
  } else if (filter === "timeline") {
    displayedMemories = [...(allMemories || [])].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  } else {
    displayedMemories = allMemories || [];
  }

  const loading = filter === "pinned" ? pinnedLoading : isLoading;

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-6">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-xl font-bold flex items-center gap-2" data-testid="text-page-title">
            <Brain className="w-5 h-5 text-primary" />
            {t("memory.title")}
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5" data-testid="text-page-subtitle">
            {t("memory.subtitle")}
          </p>
        </div>
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input
          value={searchText}
          onChange={(e) => handleSearch(e.target.value)}
          placeholder={t("memory.search")}
          className="pl-9"
          data-testid="input-search-memory"
        />
      </div>

      <div className="flex items-center gap-2 flex-wrap">
        <Button
          variant="outline"
          className={`toggle-elevate ${filter === "all" ? "toggle-elevated" : ""}`}
          onClick={() => { setFilter("all"); setSearchResults(null); }}
          data-testid="button-filter-all"
        >
          {t("memory.all")}
        </Button>
        <Button
          variant="outline"
          className={`toggle-elevate ${filter === "timeline" ? "toggle-elevated" : ""}`}
          onClick={() => { setFilter("timeline"); setSearchResults(null); }}
          data-testid="button-filter-timeline"
        >
          {t("memory.timeline")}
        </Button>
        <Button
          variant="outline"
          className={`toggle-elevate ${filter === "pinned" ? "toggle-elevated" : ""}`}
          onClick={() => { setFilter("pinned"); setSearchResults(null); }}
          data-testid="button-filter-pinned"
        >
          {t("memory.pinned")}
        </Button>
      </div>

      <Card>
        <CardHeader
          className="cursor-pointer flex flex-row items-center justify-between gap-2 pb-2"
          onClick={() => setShowAddForm(!showAddForm)}
          data-testid="button-toggle-add-form"
        >
          <CardTitle className="text-sm flex items-center gap-2">
            <Plus className="w-4 h-4" />
            {t("memory.addMemory")}
          </CardTitle>
        </CardHeader>
        {showAddForm && (
          <CardContent className="space-y-3">
            <Textarea
              value={newContent}
              onChange={(e) => setNewContent(e.target.value)}
              placeholder={t("memory.contentPlaceholder")}
              className="resize-none"
              rows={3}
              data-testid="input-memory-content"
            />
            <div className="flex items-center gap-3 flex-wrap">
              <Select value={newType} onValueChange={setNewType}>
                <SelectTrigger className="w-[160px]" data-testid="select-memory-type">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="episodic">{t("memory.types.episodic", "Episodic")}</SelectItem>
                  <SelectItem value="semantic">{t("memory.types.semantic", "Semantic")}</SelectItem>
                  <SelectItem value="procedural">{t("memory.types.procedural", "Procedural")}</SelectItem>
                  <SelectItem value="decision">{t("memory.types.decision", "Decision")}</SelectItem>
                </SelectContent>
              </Select>
              <Input
                value={newTags}
                onChange={(e) => setNewTags(e.target.value)}
                placeholder={t("memory.tagsPlaceholder")}
                className="flex-1 min-w-[150px]"
                data-testid="input-memory-tags"
              />
            </div>
            <Button
              onClick={handleSubmit}
              disabled={!newContent.trim() || ingestMutation.isPending}
              className="gap-2"
              data-testid="button-submit-memory"
            >
              <Plus className="w-4 h-4" />
              {ingestMutation.isPending ? t("common.loading") : t("common.create")}
            </Button>
          </CardContent>
        )}
      </Card>

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <Card key={i}>
              <CardContent className="p-4 space-y-2">
                <Skeleton className="h-4 w-1/3" />
                <Skeleton className="h-3 w-2/3" />
                <Skeleton className="h-3 w-1/4" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : displayedMemories.length === 0 ? (
        <Card>
          <CardContent className="p-12 text-center">
            <Brain className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
            <h3 className="text-sm font-medium mb-1">{t("memory.noMemories")}</h3>
            <p className="text-xs text-muted-foreground">
              {searchText ? t("memory.noMatch", "لا توجد ذكريات تطابق بحثك.") : t("memory.addFirst", "أضف أول ذكرى للبدء.")}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          {displayedMemories.map((entry) => (
            <MemoryCard
              key={entry.id}
              entry={entry}
              onPin={(id) => pinMutation.mutate(id)}
              onArchive={(id) => archiveMutation.mutate(id)}
              pinPending={pinMutation.isPending}
              archivePending={archiveMutation.isPending}
            />
          ))}
        </div>
      )}
      <AskICEButton promptAr="راجع الذاكرة واسترجع المعلومات المهمة" promptEn="Review memory and retrieve important info" />
    </div>
  );
}

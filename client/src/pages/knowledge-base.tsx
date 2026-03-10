import { useTranslation } from "react-i18next";
import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { BookOpen, Search, Plus, Trash2, FileText, Tag, Database } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { AskICEButton } from "@/components/ask-ice-button";


interface RagDocument {
  id: string;
  title: string;
  source: string;
  chunkCount: number;
  totalTokens: number;
  tags: string[];
  createdAt: string;
}

interface SearchResult {
  chunk: string;
  score: number;
  documentTitle: string;
  documentId: string;
}

export default function KnowledgeBase() {
  const { t } = useTranslation();
  const { toast } = useToast();
  const [showAddForm, setShowAddForm] = useState(false);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [source, setSource] = useState("upload");
  const [tags, setTags] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<SearchResult[] | null>(null);

  const { data: documents, isLoading } = useQuery<RagDocument[]>({
    queryKey: ["/api/rag/documents"],
  });

  const addMutation = useMutation({
    mutationFn: async (data: { title: string; content: string; source: string; tags: string[] }) => {
      await apiRequest("POST", "/api/rag/documents", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/rag/documents"] });
      setTitle("");
      setContent("");
      setSource("upload");
      setTags("");
      setShowAddForm(false);
      toast({ title: t("common.success"), description: t("rag.added") });
    },
    onError: (err: Error) => {
      toast({ title: t("common.error"), description: err.message, variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest("DELETE", `/api/rag/documents/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/rag/documents"] });
      toast({ title: t("common.success"), description: t("rag.deleted") });
    },
    onError: (err: Error) => {
      toast({ title: t("common.error"), description: err.message, variant: "destructive" });
    },
  });

  const searchMutation = useMutation({
    mutationFn: async (query: string) => {
      const res = await apiRequest("POST", "/api/rag/search", { query, limit: 5 });
      return res.json();
    },
    onSuccess: (data: SearchResult[]) => {
      setSearchResults(data);
    },
    onError: (err: Error) => {
      toast({ title: t("common.error"), description: err.message, variant: "destructive" });
    },
  });

  const handleSubmit = () => {
    if (!title.trim() || !content.trim()) return;
    const tagList = tags
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);
    addMutation.mutate({ title: title.trim(), content: content.trim(), source, tags: tagList });
  };

  const handleSearch = () => {
    if (!searchQuery.trim()) {
      setSearchResults(null);
      return;
    }
    searchMutation.mutate(searchQuery.trim());
  };

  const handleDelete = (id: string) => {
    if (window.confirm(t("rag.deleteConfirm"))) {
      deleteMutation.mutate(id);
    }
  };

  const totalDocuments = documents?.length || 0;
  const totalChunks = documents?.reduce((sum, doc) => sum + (doc.chunkCount || 0), 0) || 0;

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-6">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-xl font-bold flex items-center gap-2" data-testid="text-page-title">
            <BookOpen className="w-5 h-5" style={{ color: "hsl(43, 80%, 55%)" }} />
            {t("rag.title")}
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5" data-testid="text-page-subtitle">
            {t("rag.subtitle")}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-4 flex-wrap">
        <Card className="flex-1 min-w-[140px]">
          <CardContent className="p-4 flex items-center gap-3">
            <Database className="w-5 h-5" style={{ color: "hsl(43, 80%, 55%)" }} />
            <div>
              <p className="text-2xl font-bold" data-testid="text-total-documents">{totalDocuments}</p>
              <p className="text-xs text-muted-foreground">{t("rag.totalDocuments")}</p>
            </div>
          </CardContent>
        </Card>
        <Card className="flex-1 min-w-[140px]">
          <CardContent className="p-4 flex items-center gap-3">
            <FileText className="w-5 h-5" style={{ color: "hsl(43, 80%, 55%)" }} />
            <div>
              <p className="text-2xl font-bold" data-testid="text-total-chunks">{totalChunks}</p>
              <p className="text-xs text-muted-foreground">{t("rag.totalChunks")}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader
          className="cursor-pointer flex flex-row items-center justify-between gap-2 pb-2"
          onClick={() => setShowAddForm(!showAddForm)}
          data-testid="button-toggle-add-form"
        >
          <CardTitle className="text-sm flex items-center gap-2">
            <Plus className="w-4 h-4" />
            {t("rag.addDocument")}
          </CardTitle>
        </CardHeader>
        {showAddForm && (
          <CardContent className="space-y-3">
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={t("rag.documentTitle")}
              data-testid="input-document-title"
            />
            <Textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder={t("rag.contentPlaceholder")}
              className="resize-none"
              rows={5}
              data-testid="input-document-content"
            />
            <div className="flex items-center gap-3 flex-wrap">
              <Select value={source} onValueChange={setSource}>
                <SelectTrigger className="w-[160px]" data-testid="select-source">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="upload">{t("rag.sourceUpload")}</SelectItem>
                  <SelectItem value="web">{t("rag.sourceWeb")}</SelectItem>
                  <SelectItem value="api">{t("rag.sourceApi")}</SelectItem>
                </SelectContent>
              </Select>
              <Input
                value={tags}
                onChange={(e) => setTags(e.target.value)}
                placeholder={t("rag.tagsPlaceholder")}
                className="flex-1 min-w-[150px]"
                data-testid="input-tags"
              />
            </div>
            <Button
              onClick={handleSubmit}
              disabled={!title.trim() || !content.trim() || addMutation.isPending}
              className="gap-2"
              data-testid="button-add-document"
            >
              <Plus className="w-4 h-4" />
              {addMutation.isPending ? t("rag.adding") : t("rag.addBtn")}
            </Button>
          </CardContent>
        )}
      </Card>

      <div className="flex items-center gap-2 flex-wrap">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleSearch()}
            placeholder={t("rag.searchPlaceholder")}
            className="pl-9"
            data-testid="input-search"
          />
        </div>
        <Button
          onClick={handleSearch}
          disabled={searchMutation.isPending}
          variant="outline"
          data-testid="button-search"
        >
          <Search className="w-4 h-4" />
          {searchMutation.isPending ? t("rag.searching") : t("rag.search")}
        </Button>
      </div>

      {searchResults && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <Search className="w-4 h-4" style={{ color: "hsl(43, 80%, 55%)" }} />
              {t("rag.searchResults")}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {searchResults.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-4" data-testid="text-no-results">
                {t("rag.noResults")}
              </p>
            ) : (
              searchResults.map((result, idx) => (
                <Card key={idx} data-testid={`card-search-result-${idx}`}>
                  <CardContent className="p-3 space-y-2">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="text-xs text-muted-foreground" data-testid={`text-from-document-${idx}`}>
                        {t("rag.fromDocument")}: {result.documentTitle}
                      </span>
                      <Badge variant="outline" className="text-[10px]" style={{ borderColor: "hsl(43, 80%, 55%)", color: "hsl(43, 80%, 55%)" }}>
                        {t("rag.relevance")}: {(result.score * 100).toFixed(1)}%
                      </Badge>
                    </div>
                    <p className="text-sm" data-testid={`text-result-content-${idx}`}>{result.chunk}</p>
                  </CardContent>
                </Card>
              ))
            )}
          </CardContent>
        </Card>
      )}

      <div>
        <h2 className="text-sm font-semibold mb-3 flex items-center gap-2" data-testid="text-documents-heading">
          <FileText className="w-4 h-4" />
          {t("rag.documents")}
        </h2>

        {isLoading ? (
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
        ) : !documents || documents.length === 0 ? (
          <Card>
            <CardContent className="p-12 text-center">
              <BookOpen className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
              <h3 className="text-sm font-medium mb-1" data-testid="text-no-documents">{t("rag.noDocuments")}</h3>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-2">
            {documents.map((doc) => (
              <Card key={doc.id} data-testid={`card-document-${doc.id}`}>
                <CardContent className="p-4">
                  <div className="flex items-start justify-between gap-3 flex-wrap">
                    <div className="flex-1 min-w-0 space-y-2">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-medium" data-testid={`text-doc-title-${doc.id}`}>
                          {doc.title}
                        </span>
                        <Badge variant="outline" className="text-[10px]" data-testid={`badge-source-${doc.id}`}>
                          {doc.source}
                        </Badge>
                      </div>

                      {doc.tags && doc.tags.length > 0 && (
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <Tag className="w-3 h-3 text-muted-foreground" />
                          {doc.tags.map((tag, idx) => (
                            <Badge key={idx} variant="secondary" className="text-[10px]" data-testid={`badge-tag-${doc.id}-${idx}`}>
                              {tag}
                            </Badge>
                          ))}
                        </div>
                      )}

                      <div className="flex items-center gap-4 flex-wrap text-[10px] text-muted-foreground">
                        <span data-testid={`text-chunks-${doc.id}`}>
                          {doc.chunkCount} {t("rag.chunks")}
                        </span>
                        <span data-testid={`text-tokens-${doc.id}`}>
                          {doc.totalTokens} {t("rag.tokens")}
                        </span>
                        <span data-testid={`text-date-${doc.id}`}>
                          {new Date(doc.createdAt).toLocaleString()}
                        </span>
                      </div>
                    </div>

                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => handleDelete(doc.id)}
                      disabled={deleteMutation.isPending}
                      data-testid={`button-delete-${doc.id}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
      <AskICEButton promptAr="ساعدني في تنظيم قاعدة المعرفة" promptEn="Help me organize the knowledge base" />
    </div>
  );
}
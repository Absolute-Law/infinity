import { useState, useRef, useEffect, useCallback, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { useQuery, useMutation } from "@tanstack/react-query";
import DOMPurify from "dompurify";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Send,
  Plus,
  Trash2,
  Bot,
  User,
  ImagePlus,
  Camera,
  Loader2,
  MessageSquare,
  Cpu,
  Eye,
  X,
  Sparkles,
} from "lucide-react";
import type { Conversation, Message } from "@shared/schema";

interface AgentModel {
  id: string;
  name: string;
  provider: string;
  vision: boolean;
}

interface ConversationWithMessages extends Conversation {
  messages: Message[];
}

function MarkdownContent({ content }: { content: string }) {
  const parts = content.split(/(```[\s\S]*?```)/g);
  return (
    <div className="space-y-2 text-sm leading-relaxed">
      {parts.map((part, i) => {
        if (part.startsWith("```")) {
          const lines = part.slice(3, -3).split("\n");
          const lang = lines[0]?.trim() || "";
          const code = lang ? lines.slice(1).join("\n") : lines.join("\n");
          return (
            <div key={i} className="rounded-md overflow-hidden border border-border">
              {lang && (
                <div className="bg-muted px-3 py-1 text-xs text-muted-foreground font-mono">
                  {lang}
                </div>
              )}
              <pre className="bg-muted/50 p-3 overflow-x-auto text-xs">
                <code>{code}</code>
              </pre>
            </div>
          );
        }
        return (
          <div key={i} className="whitespace-pre-wrap">
            {part.split("\n").map((line, j) => {
              if (line.startsWith("### ")) return <h3 key={j} className="font-semibold text-base mt-3 mb-1">{line.slice(4)}</h3>;
              if (line.startsWith("## ")) return <h2 key={j} className="font-semibold text-lg mt-4 mb-1">{line.slice(3)}</h2>;
              if (line.startsWith("# ")) return <h1 key={j} className="font-bold text-xl mt-4 mb-2">{line.slice(2)}</h1>;
              if (line.startsWith("- ")) return <div key={j} className="flex gap-2 ml-2"><span className="text-muted-foreground">-</span><span>{line.slice(2)}</span></div>;
              if (/^\d+\. /.test(line)) return <div key={j} className="flex gap-2 ml-2"><span className="text-muted-foreground">{line.match(/^\d+/)?.[0]}.</span><span>{line.replace(/^\d+\.\s*/, "")}</span></div>;
              if (line.startsWith("> ")) return <div key={j} className="border-l-2 border-primary/50 pl-3 italic text-muted-foreground">{line.slice(2)}</div>;
              if (line.startsWith("**") && line.endsWith("**")) return <strong key={j}>{line.slice(2, -2)}</strong>;
              if (line.trim() === "") return <div key={j} className="h-2" />;
              const formatted = line
                .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
                .replace(/`(.*?)`/g, '<code class="bg-muted px-1 py-0.5 rounded text-xs font-mono">$1</code>');
              return <div key={j} dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(formatted) }} />;
            })}
          </div>
        );
      })}
    </div>
  );
}

export default function AgentPage() {
  const { t } = useTranslation();
  const { toast } = useToast();
  const [selectedConversation, setSelectedConversation] = useState<number | null>(null);
  const [selectedModel, setSelectedModel] = useState("deepseek/deepseek-v3.2");
  const [input, setInput] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamingContent, setStreamingContent] = useState("");
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [showWebcam, setShowWebcam] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const { data: models } = useQuery<AgentModel[]>({
    queryKey: ["/api/agent/models"],
  });

  const { data: conversations, isLoading: convLoading } = useQuery<Conversation[]>({
    queryKey: ["/api/conversations"],
  });

  const { data: activeConversation } = useQuery<ConversationWithMessages>({
    queryKey: ["/api/conversations", selectedConversation],
    enabled: !!selectedConversation,
  });

  const createConversation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/conversations", { title: "New Chat" });
      return res.json();
    },
    onSuccess: (data: Conversation) => {
      queryClient.invalidateQueries({ queryKey: ["/api/conversations"] });
      setSelectedConversation(data.id);
    },
  });

  const deleteConversation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/conversations/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/conversations"] });
      setSelectedConversation(null);
    },
  });

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [activeConversation?.messages, streamingContent]);

  const currentModel = models?.find(m => m.id === selectedModel);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => setImagePreview(reader.result as string);
      reader.readAsDataURL(file);
    }
  };

  const startWebcam = useCallback(async () => {
    try {
      const mediaStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
      streamRef.current = mediaStream;
      if (videoRef.current) {
        videoRef.current.srcObject = mediaStream;
      }
      setShowWebcam(true);
    } catch {
      toast({ title: t("agent.webcamError", "Could not access camera"), variant: "destructive" });
    }
  }, [toast, t]);

  const captureWebcam = useCallback(() => {
    if (videoRef.current && canvasRef.current) {
      const ctx = canvasRef.current.getContext("2d");
      if (ctx) {
        canvasRef.current.width = videoRef.current.videoWidth;
        canvasRef.current.height = videoRef.current.videoHeight;
        ctx.drawImage(videoRef.current, 0, 0);
        const dataUrl = canvasRef.current.toDataURL("image/jpeg", 0.8);
        setImagePreview(dataUrl);
        stopWebcam();
      }
    }
  }, []);

  const stopWebcam = useCallback(() => {
    streamRef.current?.getTracks().forEach(t => t.stop());
    streamRef.current = null;
    setShowWebcam(false);
  }, []);

  const sendMessage = async () => {
    if (!input.trim() && !imagePreview) return;
    if (!selectedConversation) return;
    if (isStreaming) return;

    const content = input.trim();
    setInput("");
    setIsStreaming(true);
    setStreamingContent("");

    try {
      const body: any = { content, model: selectedModel };
      if (imagePreview) {
        body.imageData = imagePreview;
        setImagePreview(null);
      }

      const response = await fetch(`/api/conversations/${selectedConversation}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      if (!response.ok) {
        throw new Error("Failed to send message");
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
                const data = JSON.parse(line.slice(6));
                if (data.content) {
                  accumulated += data.content;
                  setStreamingContent(accumulated);
                }
                if (data.done) {
                  break;
                }
                if (data.error) {
                  toast({ title: data.error, variant: "destructive" });
                }
              } catch {}
            }
          }
        }
      }
    } catch (err: any) {
      toast({ title: err.message || "Error", variant: "destructive" });
    } finally {
      setIsStreaming(false);
      setStreamingContent("");
      queryClient.invalidateQueries({ queryKey: ["/api/conversations", selectedConversation] });
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const allMessages = activeConversation?.messages || [];

  return (
    <div className="flex h-full" data-testid="agent-page">
      <div className="w-64 border-r border-border flex flex-col bg-sidebar">
        <div className="p-3 border-b border-border flex items-center justify-between gap-2">
          <h3 className="text-sm font-medium text-sidebar-foreground truncate">
            {t("agent.conversations", "Conversations")}
          </h3>
          <Button
            size="icon"
            variant="ghost"
            onClick={() => createConversation.mutate()}
            disabled={createConversation.isPending}
            data-testid="button-new-conversation"
          >
            <Plus className="w-4 h-4" />
          </Button>
        </div>
        <ScrollArea className="flex-1">
          <div className="p-2 space-y-1">
            {convLoading ? (
              Array.from({ length: 3 }).map((_, i) => (
                <Skeleton key={i} className="h-9 w-full" />
              ))
            ) : conversations?.length === 0 ? (
              <div className="text-center py-8 text-sm text-muted-foreground">
                {t("agent.noConversations", "No conversations yet")}
              </div>
            ) : (
              conversations?.map((conv) => (
                <div
                  key={conv.id}
                  className={`flex items-center gap-2 rounded-md px-2 py-1.5 cursor-pointer group hover-elevate ${
                    selectedConversation === conv.id ? "bg-sidebar-accent" : ""
                  }`}
                  onClick={() => setSelectedConversation(conv.id)}
                  data-testid={`conversation-item-${conv.id}`}
                >
                  <MessageSquare className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                  <span className="text-sm truncate flex-1">{conv.title}</span>
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-6 w-6 opacity-0 group-hover:opacity-100 shrink-0"
                    onClick={(e) => {
                      e.stopPropagation();
                      deleteConversation.mutate(conv.id);
                    }}
                    data-testid={`button-delete-conversation-${conv.id}`}
                  >
                    <Trash2 className="w-3 h-3" />
                  </Button>
                </div>
              ))
            )}
          </div>
        </ScrollArea>
        <div className="p-3 border-t border-border space-y-2">
          <div className="flex items-center gap-2">
            <Cpu className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
            <Select value={selectedModel} onValueChange={setSelectedModel}>
              <SelectTrigger className="text-xs h-8" data-testid="select-model">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {models?.map((m) => (
                  <SelectItem key={m.id} value={m.id}>
                    <div className="flex items-center gap-2">
                      <span>{m.name}</span>
                      {m.vision && <Eye className="w-3 h-3 text-blue-400" />}
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {currentModel && (
            <div className="flex items-center gap-1.5">
              <Badge variant="outline" className="text-[10px]">{currentModel.provider}</Badge>
              {currentModel.vision && <Badge variant="secondary" className="text-[10px]">{t("agent.vision", "Vision")}</Badge>}
            </div>
          )}
        </div>
      </div>

      <div className="flex-1 flex flex-col">
        {!selectedConversation ? (
          <div className="flex-1 flex items-center justify-center">
            <div className="text-center space-y-4 max-w-md px-4">
              <div className="w-16 h-16 mx-auto rounded-full bg-primary/10 flex items-center justify-center">
                <Sparkles className="w-8 h-8 text-primary" />
              </div>
              <h2 className="text-2xl font-bold" data-testid="text-agent-welcome">
                {t("agent.title", "ICE Agent")}
              </h2>
              <p className="text-muted-foreground text-sm">
                {t("agent.description", "Your autonomous AI engineering partner. Start a new conversation to begin.")}
              </p>
              <Button
                onClick={() => createConversation.mutate()}
                disabled={createConversation.isPending}
                data-testid="button-start-conversation"
              >
                <Plus className="w-4 h-4 mr-2" />
                {t("agent.newChat", "New Conversation")}
              </Button>
            </div>
          </div>
        ) : (
          <>
            <ScrollArea className="flex-1">
              <div className="max-w-3xl mx-auto p-4 space-y-4">
                {allMessages.length === 0 && !isStreaming && (
                  <div className="text-center py-12 text-muted-foreground text-sm">
                    {t("agent.startPrompt", "Send a message to start the conversation")}
                  </div>
                )}
                {allMessages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex gap-3 ${msg.role === "user" ? "justify-end" : "justify-start"}`}
                    data-testid={`message-${msg.role}-${msg.id}`}
                  >
                    {msg.role === "assistant" && (
                      <div className="w-7 h-7 rounded-full bg-primary/10 flex items-center justify-center shrink-0 mt-1">
                        <Bot className="w-4 h-4 text-primary" />
                      </div>
                    )}
                    <div
                      className={`max-w-[80%] rounded-lg px-4 py-3 ${
                        msg.role === "user"
                          ? "bg-primary text-primary-foreground"
                          : "bg-muted"
                      }`}
                    >
                      {msg.role === "assistant" ? (
                        <MarkdownContent content={msg.content} />
                      ) : (
                        <p className="text-sm whitespace-pre-wrap">{msg.content}</p>
                      )}
                    </div>
                    {msg.role === "user" && (
                      <div className="w-7 h-7 rounded-full bg-secondary flex items-center justify-center shrink-0 mt-1">
                        <User className="w-4 h-4" />
                      </div>
                    )}
                  </div>
                ))}
                {isStreaming && streamingContent && (
                  <div className="flex gap-3 justify-start" data-testid="message-streaming">
                    <div className="w-7 h-7 rounded-full bg-primary/10 flex items-center justify-center shrink-0 mt-1">
                      <Bot className="w-4 h-4 text-primary" />
                    </div>
                    <div className="max-w-[80%] rounded-lg px-4 py-3 bg-muted">
                      <MarkdownContent content={streamingContent} />
                    </div>
                  </div>
                )}
                {isStreaming && !streamingContent && (
                  <div className="flex gap-3 justify-start">
                    <div className="w-7 h-7 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                      <Bot className="w-4 h-4 text-primary" />
                    </div>
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      {t("agent.thinking", "Thinking...")}
                    </div>
                  </div>
                )}
                <div ref={messagesEndRef} />
              </div>
            </ScrollArea>

            <div className="border-t border-border p-4">
              <div className="max-w-3xl mx-auto space-y-2">
                {imagePreview && (
                  <div className="relative inline-block">
                    <img
                      src={imagePreview}
                      alt="Upload preview"
                      className="h-20 rounded-md border border-border"
                    />
                    <Button
                      size="icon"
                      variant="destructive"
                      className="absolute -top-2 -right-2 h-5 w-5 rounded-full"
                      onClick={() => setImagePreview(null)}
                    >
                      <X className="w-3 h-3" />
                    </Button>
                  </div>
                )}
                <div className="flex items-end gap-2">
                  <div className="flex gap-1">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={handleImageUpload}
                    />
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={isStreaming}
                      title={t("agent.uploadImage", "Upload Image")}
                      data-testid="button-upload-image"
                    >
                      <ImagePlus className="w-4 h-4" />
                    </Button>
                    <Dialog open={showWebcam} onOpenChange={(open) => { if (!open) stopWebcam(); }}>
                      <DialogTrigger asChild>
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={startWebcam}
                          disabled={isStreaming}
                          title={t("agent.camera", "Camera")}
                          data-testid="button-camera"
                        >
                          <Camera className="w-4 h-4" />
                        </Button>
                      </DialogTrigger>
                      <DialogContent>
                        <DialogHeader>
                          <DialogTitle>{t("agent.camera", "Camera")}</DialogTitle>
                        </DialogHeader>
                        <div className="space-y-3">
                          <video
                            ref={videoRef}
                            autoPlay
                            playsInline
                            muted
                            className="w-full rounded-md bg-black"
                          />
                          <canvas ref={canvasRef} className="hidden" />
                          <div className="flex justify-center gap-2">
                            <Button onClick={captureWebcam} data-testid="button-capture">
                              <Camera className="w-4 h-4 mr-2" />
                              {t("agent.capture", "Capture")}
                            </Button>
                            <Button variant="outline" onClick={stopWebcam}>
                              {t("agent.cancel", "Cancel")}
                            </Button>
                          </div>
                        </div>
                      </DialogContent>
                    </Dialog>
                  </div>
                  <Textarea
                    ref={textareaRef}
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder={t("agent.placeholder", "Message ICE Agent...")}
                    className="resize-none min-h-[44px] max-h-[200px] text-sm"
                    rows={1}
                    disabled={isStreaming}
                    data-testid="input-agent-message"
                  />
                  <Button
                    size="icon"
                    onClick={sendMessage}
                    disabled={isStreaming || (!input.trim() && !imagePreview)}
                    data-testid="button-send-message"
                  >
                    {isStreaming ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                  </Button>
                </div>
                <p className="text-[10px] text-muted-foreground text-center">
                  {t("agent.governanceNote", "ICE Agent operates under strict governance — no lies, no fake tasks, no unauthorized actions")}
                </p>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

import { useState, useRef } from "react";
import { useTranslation } from "react-i18next";
import DOMPurify from "dompurify";
import { Badge } from "@/components/ui/badge";
import {
  Terminal,
  FileCode,
  Loader2,
  CheckCircle2,
  XCircle,
  ChevronDown,
  ChevronRight,
  Wrench,
  Monitor,
  Play,
} from "lucide-react";

export interface ToolCallEvent {
  type: "tool_call";
  tool: string;
  args: Record<string, any>;
  id: string;
}

export interface ToolResultEvent {
  type: "tool_result";
  tool: string;
  result: {
    tool: string;
    success: boolean;
    output: string;
    error?: string;
    metadata?: Record<string, any>;
  };
  id: string;
}

const TOOL_ICONS: Record<string, any> = {
  execute_shell: Terminal,
  read_file: FileCode,
};

export function getToolLabel(tool: string, t: (key: string, fallback: string) => string): string {
  return t(`agent.toolLabel_${tool}`, tool);
}

export function ToolCallBlock({ toolCall, toolResult, isLive }: {
  toolCall: ToolCallEvent;
  toolResult?: ToolResultEvent;
  isLive?: boolean;
}) {
  const { t } = useTranslation();
  const [expanded, setExpanded] = useState(false);
  const Icon = TOOL_ICONS[toolCall.tool] || Wrench;
  const label = getToolLabel(toolCall.tool, t);
  const result = toolResult?.result;
  const isSuccess = result?.success;

  let argsPreview = "";
  if (toolCall.args.command) argsPreview = toolCall.args.command;
  else if (toolCall.args.url) argsPreview = toolCall.args.url;
  else if (toolCall.args.query) argsPreview = toolCall.args.query.slice(0, 80);
  else if (toolCall.args.code) argsPreview = toolCall.args.code.split("\n")[0]?.slice(0, 60) || "";
  else if (toolCall.args.source) argsPreview = `${toolCall.args.source} -> ${toolCall.args.destination || ""}`;
  else if (toolCall.args.packages) argsPreview = (toolCall.args.packages as string[]).join(", ");
  else if (toolCall.args.search) argsPreview = `"${toolCall.args.search.slice(0, 40)}" in ${toolCall.args.path || ""}`;
  else if (toolCall.args.path) argsPreview = toolCall.args.path;
  else if (toolCall.args.pattern) argsPreview = `"${toolCall.args.pattern}"`;
  else if (toolCall.args.name) argsPreview = toolCall.args.name;

  return (
    <div className="border border-border rounded-md overflow-hidden my-2 bg-card/50" data-testid={`tool-block-${toolCall.id}`}>
      <button
        className="flex items-center gap-2 w-full px-3 py-2 text-xs hover-elevate"
        onClick={() => setExpanded(!expanded)}
        data-testid={`button-toggle-tool-${toolCall.id}`}
      >
        <div className="w-5 h-5 rounded bg-primary/10 flex items-center justify-center shrink-0">
          <Icon className="w-3 h-3 text-primary" />
        </div>
        <Badge variant="outline" className="text-[10px] shrink-0 font-mono">{label}</Badge>
        {argsPreview && (
          <code className="text-muted-foreground truncate text-[11px] font-mono flex-1 text-left" data-testid={`text-tool-args-${toolCall.id}`}>
            {argsPreview}
          </code>
        )}
        <span className="ml-auto flex items-center gap-1 shrink-0">
          {isLive && !result && (
            <Loader2 className="w-3 h-3 animate-spin text-primary" />
          )}
          {result && isSuccess && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" data-testid={`status-tool-success-${toolCall.id}`} />}
          {result && !isSuccess && <XCircle className="w-3.5 h-3.5 text-red-400" data-testid={`status-tool-error-${toolCall.id}`} />}
          {expanded ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
        </span>
      </button>
      {expanded && (
        <div className="border-t border-border">
          {toolCall.args && Object.keys(toolCall.args).length > 0 && (
            <div className="px-3 py-2 bg-muted/30">
              <div className="text-[10px] text-muted-foreground uppercase tracking-wider mb-1 font-semibold">{t("agent.toolInput", "Input")}</div>
              <pre className="text-[11px] font-mono whitespace-pre-wrap break-all text-foreground" data-testid={`text-tool-input-${toolCall.id}`}>
                {toolCall.args.command || toolCall.args.query || toolCall.args.code || toolCall.args.content?.slice(0, 500) || JSON.stringify(toolCall.args, null, 2)}
              </pre>
            </div>
          )}
          {result && (
            <div className={`px-3 py-2 ${isSuccess ? "bg-emerald-500/5" : "bg-red-500/5"}`}>
              <div className="text-[10px] text-muted-foreground uppercase tracking-wider mb-1 font-semibold">
                {isSuccess ? t("agent.toolOutput", "Output") : t("agent.toolError", "Error")}
              </div>
              <pre className="text-[11px] font-mono whitespace-pre-wrap break-all max-h-64 overflow-y-auto text-foreground" data-testid={`text-tool-output-${toolCall.id}`}>
                {result.output || result.error || t("agent.noOutput", "(no output)")}
              </pre>
              {result.error && result.output && (
                <>
                  <div className="text-[10px] text-red-400 uppercase tracking-wider mt-2 mb-1 font-semibold">{t("agent.stderr", "Stderr")}</div>
                  <pre className="text-[11px] font-mono whitespace-pre-wrap break-all text-red-400">
                    {result.error}
                  </pre>
                </>
              )}
            </div>
          )}
          {isLive && !result && (
            <div className="px-3 py-3 flex items-center gap-2 text-xs text-muted-foreground">
              <Loader2 className="w-3 h-3 animate-spin text-primary" />
              {t("agent.executing", "Executing...")}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function LivePreview({ code, lang }: { code: string; lang: string }) {
  const [showPreview, setShowPreview] = useState(false);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const { t } = useTranslation();

  const isPreviewable = /^(html|htm|svg|css|javascript|js|tsx|jsx)$/i.test(lang);

  const buildPreviewContent = () => {
    const darkBase = `body{font-family:system-ui,-apple-system,sans-serif;margin:12px;color:#e4e4e7;background:#18181b}*{box-sizing:border-box}`;
    if (/^(html|htm|svg)$/i.test(lang)) {
      const hasFullHtml = /<html|<!doctype/i.test(code);
      return hasFullHtml
        ? code
        : `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>${darkBase}</style></head><body>${code}</body></html>`;
    }
    if (/^css$/i.test(lang)) {
      return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>${darkBase}\n${code}</style></head><body><div class="preview-root"><h3>CSS Preview</h3><p>Sample paragraph text</p><button>Sample Button</button><div class="box">Box Element</div></div></body></html>`;
    }
    if (/^(javascript|js|tsx|jsx)$/i.test(lang)) {
      return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>${darkBase}</style></head><body><div id="root"></div><div id="output"></div><script>try{${code}}catch(e){document.getElementById('output').textContent='Error: '+e.message;}</script></body></html>`;
    }
    return "";
  };

  const previewContent = buildPreviewContent();
  if (!isPreviewable) return null;

  return (
    <div className="border-t border-border">
      <button
        className="flex items-center gap-1.5 w-full px-3 py-1.5 text-[10px] text-muted-foreground hover-elevate font-mono uppercase tracking-wider"
        onClick={() => setShowPreview(!showPreview)}
        data-testid="button-toggle-preview"
      >
        <Monitor className="w-3 h-3" />
        {showPreview ? t("agent.hidePreview", "Hide Preview") : t("agent.showPreview", "Live Preview")}
        {showPreview ? <ChevronDown className="w-3 h-3 ml-auto" /> : <ChevronRight className="w-3 h-3 ml-auto" />}
      </button>
      {showPreview && (
        <div className="bg-background border-t border-border">
          <iframe
            ref={iframeRef}
            srcDoc={previewContent}
            sandbox="allow-scripts"
            className="w-full border-0 rounded-b-md bg-white"
            style={{ minHeight: "200px", maxHeight: "500px", height: "300px" }}
            title="Live Preview"
            data-testid="iframe-live-preview"
          />
        </div>
      )}
    </div>
  );
}

export function MarkdownContent({ content }: { content: string }) {
  const { t } = useTranslation();
  const parts = content.split(/(```[\s\S]*?```)/g);
  return (
    <div className="space-y-2 text-sm leading-relaxed">
      {parts.map((part, i) => {
        if (part.startsWith("```")) {
          const lines = part.slice(3, -3).split("\n");
          const lang = lines[0]?.trim() || "";
          const code = lang ? lines.slice(1).join("\n") : lines.join("\n");
          const isPreviewable = /^(html|htm|svg|css|javascript|js|tsx|jsx)$/i.test(lang);
          return (
            <div key={i} className="rounded-md overflow-hidden border border-border">
              {lang && (
                <div className="bg-muted/80 px-3 py-1.5 text-[10px] text-muted-foreground font-mono uppercase tracking-wider flex items-center gap-1.5">
                  <FileCode className="w-3 h-3" />
                  {lang}
                  {isPreviewable && (
                    <Badge variant="secondary" className="text-[8px] px-1 py-0 ml-auto no-default-hover-elevate no-default-active-elevate">
                      <Play className="w-2 h-2 mr-0.5" />
                      {t("projects.preview", "Preview")}
                    </Badge>
                  )}
                </div>
              )}
              <pre className="bg-muted/30 p-3 overflow-x-auto text-xs">
                <code className="font-mono">{code}</code>
              </pre>
              <LivePreview code={code} lang={lang} />
            </div>
          );
        }
        return (
          <div key={i} className="whitespace-pre-wrap">
            {part.split("\n").map((line, j) => {
              if (line.startsWith("### ")) return <h3 key={j} className="font-semibold text-base mt-3 mb-1">{line.slice(4)}</h3>;
              if (line.startsWith("## ")) return <h2 key={j} className="font-semibold text-lg mt-4 mb-1">{line.slice(3)}</h2>;
              if (line.startsWith("# ")) return <h1 key={j} className="font-bold text-xl mt-4 mb-2">{line.slice(2)}</h1>;
              if (line.startsWith("- ")) return <div key={j} className="flex gap-2 ml-2"><span className="text-primary/60">-</span><span>{line.slice(2)}</span></div>;
              if (/^\d+\. /.test(line)) return <div key={j} className="flex gap-2 ml-2"><span className="text-primary/60">{line.match(/^\d+/)?.[0]}.</span><span>{line.replace(/^\d+\.\s*/, "")}</span></div>;
              if (line.startsWith("> ")) return <div key={j} className="border-l-2 border-primary/40 pl-3 italic text-muted-foreground">{line.slice(2)}</div>;
              if (line.startsWith("**") && line.endsWith("**")) return <strong key={j}>{line.slice(2, -2)}</strong>;
              if (line.trim() === "") return <div key={j} className="h-2" />;
              const formatted = line
                .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
                .replace(/`(.*?)`/g, '<code class="bg-muted px-1.5 py-0.5 rounded text-xs font-mono text-primary">$1</code>');
              return <div key={j} dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(formatted) }} />;
            })}
          </div>
        );
      })}
    </div>
  );
}

export function SavedToolBlocks({ toolCalls, toolResults }: { toolCalls: any[]; toolResults: any[] }) {
  if (!toolCalls || toolCalls.length === 0) return null;
  return (
    <div className="space-y-1">
      {toolCalls.map((tc: any, i: number) => {
        const stableId = tc.id || `saved-${i}`;
        const tr = toolResults?.find((r: any) => r.id === tc.id) || toolResults?.[i];
        return (
          <ToolCallBlock
            key={stableId}
            toolCall={{ type: "tool_call", tool: tc.tool, args: tc.args || {}, id: stableId }}
            toolResult={tr ? { type: "tool_result", tool: tr.tool, result: tr.result, id: tr.id || stableId } : undefined}
          />
        );
      })}
    </div>
  );
}

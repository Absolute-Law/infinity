import { useState, useRef, useEffect } from "react";
import { useTranslation } from "react-i18next";
import {
  X,
  RefreshCw,
  Maximize2,
  Minimize2,
  ExternalLink,
  Monitor,
  Globe,
} from "lucide-react";
import { Button } from "@/components/ui/button";

interface PreviewPanelProps {
  content: string;
  title?: string;
  projectUrl?: string;
  onClose: () => void;
}

export function PreviewPanel({ content, title, projectUrl, onClose }: PreviewPanelProps) {
  const { t, i18n } = useTranslation();
  const isArabic = i18n.language === "ar-SA";
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [iframeKey, setIframeKey] = useState(0);

  const displayUrl = projectUrl || (isArabic ? "معاينة آيس" : "ICE Preview");

  const handleRefresh = () => {
    setIframeKey(prev => prev + 1);
  };

  const handleFullscreen = () => {
    setIsFullscreen(prev => !prev);
  };

  const handleOpenExternal = () => {
    if (projectUrl) {
      window.open(projectUrl, "_blank");
      return;
    }
    const blob = new Blob([content], { type: "text/html" });
    const url = URL.createObjectURL(blob);
    window.open(url, "_blank");
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  };

  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isFullscreen) {
        setIsFullscreen(false);
      }
    };
    window.addEventListener("keydown", handleEsc);
    return () => window.removeEventListener("keydown", handleEsc);
  }, [isFullscreen]);

  return (
    <div
      className={`flex flex-col bg-[hsl(0,0%,5%)] ${
        isFullscreen
          ? "fixed inset-0 z-[100]"
          : "w-1/2 h-full border-s border-border"
      }`}
      data-testid="preview-panel"
    >
      <div
        className="flex items-center gap-2 px-3 py-2 border-b shrink-0"
        style={{
          borderColor: "hsla(43,76%,50%,0.1)",
          background: "linear-gradient(180deg, hsl(0,0%,8%) 0%, hsl(0,0%,5%) 100%)",
        }}
      >
        <div className="flex items-center gap-1.5">
          <div className="w-2.5 h-2.5 rounded-full cursor-pointer hover:brightness-125" style={{ background: "hsl(0,65%,50%)" }} onClick={onClose} />
          <div className="w-2.5 h-2.5 rounded-full" style={{ background: "hsl(45,90%,55%)" }} />
          <div className="w-2.5 h-2.5 rounded-full cursor-pointer hover:brightness-125" style={{ background: "hsl(140,60%,45%)" }} onClick={handleFullscreen} />
        </div>

        <div
          className="flex-1 flex items-center gap-2 mx-2 px-3 py-1 rounded-md text-xs truncate"
          style={{
            background: "hsla(0,0%,100%,0.04)",
            border: "1px solid hsla(0,0%,100%,0.06)",
            color: "hsl(0,0%,55%)",
          }}
          data-testid="preview-url-bar"
        >
          <Globe className="w-3 h-3 shrink-0 text-primary/50" />
          <span className="truncate">{displayUrl}</span>
        </div>

        <div className="flex items-center gap-0.5 shrink-0">
          <Button
            size="icon"
            variant="ghost"
            className="w-7 h-7"
            onClick={handleRefresh}
            title={isArabic ? "تحديث" : "Refresh"}
            data-testid="button-preview-refresh"
          >
            <RefreshCw className="w-3 h-3" />
          </Button>
          <Button
            size="icon"
            variant="ghost"
            className="w-7 h-7"
            onClick={handleOpenExternal}
            title={isArabic ? "فتح خارجياً" : "Open External"}
            data-testid="button-preview-external"
          >
            <ExternalLink className="w-3 h-3" />
          </Button>
          <Button
            size="icon"
            variant="ghost"
            className="w-7 h-7"
            onClick={handleFullscreen}
            title={isArabic ? "ملء الشاشة" : "Fullscreen"}
            data-testid="button-preview-fullscreen"
          >
            {isFullscreen ? <Minimize2 className="w-3 h-3" /> : <Maximize2 className="w-3 h-3" />}
          </Button>
          <Button
            size="icon"
            variant="ghost"
            className="w-7 h-7"
            onClick={onClose}
            title={isArabic ? "إغلاق" : "Close"}
            data-testid="button-preview-close"
          >
            <X className="w-3 h-3" />
          </Button>
        </div>
      </div>

      <div className="flex-1 relative bg-white">
        {projectUrl ? (
          <iframe
            key={iframeKey}
            ref={iframeRef}
            src={projectUrl}
            sandbox="allow-scripts allow-same-origin allow-modals allow-forms allow-popups"
            className="w-full h-full border-0"
            title={title || "Preview"}
            data-testid="iframe-preview-panel"
          />
        ) : content ? (
          <iframe
            key={iframeKey}
            ref={iframeRef}
            srcDoc={content}
            sandbox="allow-scripts allow-modals"
            className="w-full h-full border-0"
            title={title || "Preview"}
            data-testid="iframe-preview-panel"
          />
        ) : (
          <div className="flex flex-col items-center justify-center h-full gap-3 bg-[hsl(0,0%,5%)]">
            <Monitor className="w-12 h-12 text-muted-foreground/20" />
            <p className="text-sm text-muted-foreground/40">
              {isArabic ? "لا توجد معاينة بعد" : "No preview yet"}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

export function extractPreviewContent(text: string): string | null {
  const codeBlockRegex = /```(html|htm|svg|css|javascript|js|tsx|jsx)\n([\s\S]*?)```/gi;
  let lastMatch: { lang: string; code: string } | null = null;

  let match;
  while ((match = codeBlockRegex.exec(text)) !== null) {
    lastMatch = { lang: match[1], code: match[2] };
  }

  if (!lastMatch) return null;

  const { lang, code } = lastMatch;
  const darkBase = `body{font-family:system-ui,-apple-system,sans-serif;margin:0;padding:12px;color:#e4e4e7;background:#18181b}*{box-sizing:border-box}`;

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

  return null;
}

export function extractProjectPreview(toolCalls: any[], toolResults: any[]): string | null {
  for (let i = toolCalls.length - 1; i >= 0; i--) {
    const tc = toolCalls[i];
    if (tc.tool === "write_file" && tc.args?.path) {
      const path = tc.args.path as string;
      if (/\.(html|htm)$/i.test(path)) {
        const projectMatch = path.match(/^projects\/[^/]+\/([^/]+)\//);
        if (projectMatch) {
          return `/api/projects/${projectMatch[1]}/preview`;
        }
      }
    }
  }
  return null;
}

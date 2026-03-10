import { Sparkles } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useICEBridge } from "@/hooks/use-ice-bridge";

interface AskICEButtonProps {
  promptAr: string;
  promptEn: string;
  context?: string;
}

export function AskICEButton({ promptAr, promptEn, context }: AskICEButtonProps) {
  const { i18n } = useTranslation();
  const { askICE } = useICEBridge();
  const isArabic = i18n.language === "ar-SA";

  const handleClick = () => {
    const prompt = isArabic ? promptAr : promptEn;
    askICE(context ? `${prompt}\n\n${context}` : prompt);
  };

  return (
    <button
      onClick={handleClick}
      className="fixed bottom-16 end-4 z-[55] flex items-center gap-2 px-3 py-2 rounded-full transition-all duration-300 hover:scale-105 active:scale-95 group"
      style={{
        background: "hsla(43,76%,50%,0.15)",
        backdropFilter: "blur(12px)",
        border: "1px solid hsla(43,76%,50%,0.3)",
        boxShadow: "0 0 20px -5px hsla(43,76%,50%,0.2)",
      }}
      data-testid="button-ask-ice"
    >
      <Sparkles className="w-4 h-4 text-[hsl(43,76%,50%)] group-hover:animate-pulse" />
      <span className="text-xs font-semibold text-[hsl(43,76%,50%)]">
        {isArabic ? "اسأل آيس" : "Ask ICE"}
      </span>
    </button>
  );
}

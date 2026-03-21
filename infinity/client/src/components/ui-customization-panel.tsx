import { useTranslation } from "react-i18next";
import { useTheme, COLOR_THEMES } from "@/components/theme-provider";
import { Button } from "@/components/ui/button";
import {
  Paintbrush,
  X,
  Check,
  Sun,
  Moon,
} from "lucide-react";

export function UICustomizationPanel({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { i18n } = useTranslation();
  const isArabic = i18n.language === "ar-SA";
  const { theme, colorTheme, setColorTheme, toggleTheme } = useTheme();

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4" data-testid="panel-customization">
      <div
        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
        onClick={onClose}
      />
      <div
        className="relative w-full max-w-md max-h-[85vh] rounded-xl overflow-hidden flex flex-col bg-background border border-border shadow-2xl"
        dir={isArabic ? "rtl" : "ltr"}
      >
        <div className="flex items-center justify-between px-4 py-3 border-b">
          <h2 className="text-sm font-bold flex items-center gap-2" data-testid="text-customization-title">
            <Paintbrush className="w-4 h-4 text-primary" />
            {isArabic ? "تخصيص الواجهة" : "Customize UI"}
          </h2>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-muted transition-colors"
            data-testid="button-close-customization"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">
              {isArabic ? "الوضع" : "Mode"}
            </span>
            <Button
              size="sm"
              variant="outline"
              onClick={toggleTheme}
              className="gap-1.5 text-xs"
              data-testid="button-toggle-theme-mode"
            >
              {theme === "dark" ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
              {theme === "dark" ? (isArabic ? "فاتح" : "Light") : (isArabic ? "داكن" : "Dark")}
            </Button>
          </div>

          <div>
            <span className="text-xs font-medium text-muted-foreground block mb-2">
              {isArabic ? "لون الثيم" : "Color Theme"}
            </span>
            <div className="grid grid-cols-4 gap-2">
              {COLOR_THEMES.map(ct => (
                <button
                  key={ct.id}
                  onClick={() => setColorTheme(ct.id)}
                  className={`relative flex flex-col items-center gap-1.5 p-2.5 rounded-lg border transition-all ${
                    colorTheme === ct.id
                      ? "border-primary bg-primary/10 ring-1 ring-primary"
                      : "border-border hover:border-primary/40 hover:bg-muted/50"
                  }`}
                  data-testid={`button-theme-${ct.id}`}
                >
                  <div
                    className="w-8 h-8 rounded-full border-2 border-background shadow-md"
                    style={{ background: ct.preview }}
                  />
                  <span className="text-[10px] font-medium truncate w-full text-center">
                    {isArabic ? ct.nameAr : ct.name}
                  </span>
                  {colorTheme === ct.id && (
                    <div className="absolute -top-1 -end-1 w-4 h-4 rounded-full bg-primary flex items-center justify-center">
                      <Check className="w-2.5 h-2.5 text-primary-foreground" />
                    </div>
                  )}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

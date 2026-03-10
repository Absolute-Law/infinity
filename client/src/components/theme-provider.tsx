import { useState, useEffect, useCallback, createContext, useContext } from "react";

type Theme = "light" | "dark";

export interface ColorTheme {
  id: string;
  name: string;
  nameAr: string;
  hue: number;
  sat: number;
  lightness: number;
  preview: string;
}

export const COLOR_THEMES: ColorTheme[] = [
  { id: "gold", name: "Gold", nameAr: "ذهبي", hue: 43, sat: 85, lightness: 52, preview: "hsl(43,85%,52%)" },
  { id: "ice", name: "Ice Blue", nameAr: "أزرق جليدي", hue: 199, sat: 80, lightness: 52, preview: "hsl(199,80%,52%)" },
  { id: "emerald", name: "Emerald", nameAr: "زمردي", hue: 160, sat: 75, lightness: 42, preview: "hsl(160,75%,42%)" },
  { id: "ruby", name: "Ruby", nameAr: "ياقوتي", hue: 350, sat: 78, lightness: 50, preview: "hsl(350,78%,50%)" },
  { id: "violet", name: "Violet", nameAr: "بنفسجي", hue: 270, sat: 70, lightness: 55, preview: "hsl(270,70%,55%)" },
  { id: "cyan", name: "Cyan", nameAr: "سماوي", hue: 185, sat: 75, lightness: 48, preview: "hsl(185,75%,48%)" },
  { id: "rose", name: "Rose", nameAr: "وردي", hue: 330, sat: 70, lightness: 55, preview: "hsl(330,70%,55%)" },
  { id: "orange", name: "Orange", nameAr: "برتقالي", hue: 25, sat: 90, lightness: 50, preview: "hsl(25,90%,50%)" },
];

function applyColorTheme(themeId: string, isDark: boolean) {
  const theme = COLOR_THEMES.find(t => t.id === themeId) || COLOR_THEMES[0];
  const { hue: h, sat: s, lightness: l } = theme;
  const root = document.documentElement;

  root.style.setProperty("--primary", `${h} ${s}% ${l}%`);
  root.style.setProperty("--ring", `${h} ${s}% ${l}%`);
  root.style.setProperty("--sidebar-primary", `${h} ${s}% ${l}%`);
  root.style.setProperty("--sidebar-ring", `${h} ${s}% ${l}%`);

  root.style.setProperty("--chart-1", `${h} ${Math.max(s - 3, 50)}% ${isDark ? l + 6 : l}%`);
  root.style.setProperty("--chart-2", `${(h - 7 + 360) % 360} ${Math.max(s - 10, 50)}% ${isDark ? l : l - 4}%`);
  root.style.setProperty("--chart-4", `${(h + 5) % 360} ${Math.max(s - 15, 50)}% ${isDark ? l + 6 : l + 3}%`);

  if (isDark) {
    const r = hslToRgb(h, s / 100, l / 100);
    root.style.setProperty("--button-outline", `rgba(${r[0]},${r[1]},${r[2]}, .10)`);
    root.style.setProperty("--badge-outline", `rgba(${r[0]},${r[1]},${r[2]}, .05)`);
    root.style.setProperty("--elevate-1", `rgba(${r[0]},${r[1]},${r[2]}, .04)`);
    root.style.setProperty("--elevate-2", `rgba(${r[0]},${r[1]},${r[2]}, .08)`);
    root.style.setProperty("--accent-foreground", `${h} ${Math.max(s - 5, 50)}% 82%`);
  }

  const shimmerEl = document.querySelector<HTMLStyleElement>("#infinity-shimmer-style");
  const shimmerCSS = `
    .cyber-shimmer-text {
      background: linear-gradient(90deg,
        hsl(${h} ${s}% ${l}%) 0%,
        hsl(${(h + 5) % 360} ${Math.min(s + 5, 95)}% ${l + 16}%) 25%,
        hsl(${(h - 5 + 360) % 360} ${Math.max(s - 5, 50)}% ${l + 8}%) 50%,
        hsl(${(h + 5) % 360} ${Math.min(s + 5, 95)}% ${l + 16}%) 75%,
        hsl(${h} ${s}% ${l}%) 100%
      ) !important;
      background-size: 200% 100% !important;
      -webkit-background-clip: text !important;
      background-clip: text !important;
      -webkit-text-fill-color: transparent !important;
      animation: cyber-shimmer 4s ease-in-out infinite !important;
    }
  `;
  if (shimmerEl) {
    shimmerEl.textContent = shimmerCSS;
  } else {
    const style = document.createElement("style");
    style.id = "infinity-shimmer-style";
    style.textContent = shimmerCSS;
    document.head.appendChild(style);
  }
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs((h / 60) % 2 - 1));
  const m = l - c / 2;
  let r = 0, g = 0, b = 0;
  if (h < 60) { r = c; g = x; }
  else if (h < 120) { r = x; g = c; }
  else if (h < 180) { g = c; b = x; }
  else if (h < 240) { g = x; b = c; }
  else if (h < 300) { r = x; b = c; }
  else { r = c; b = x; }
  return [Math.round((r + m) * 255), Math.round((g + m) * 255), Math.round((b + m) * 255)];
}

const ThemeContext = createContext<{
  theme: Theme;
  colorTheme: string;
  toggleTheme: () => void;
  setColorTheme: (id: string) => void;
}>({
  theme: "dark",
  colorTheme: "gold",
  toggleTheme: () => {},
  setColorTheme: () => {},
});

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setTheme] = useState<Theme>(() => {
    if (typeof window !== "undefined") {
      return (localStorage.getItem("infinity-theme") as Theme) || "dark";
    }
    return "dark";
  });

  const [colorTheme, setColorThemeState] = useState<string>(() => {
    if (typeof window !== "undefined") {
      return localStorage.getItem("infinity-color-theme") || "gold";
    }
    return "gold";
  });

  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove("light", "dark");
    root.classList.add(theme);
    localStorage.setItem("infinity-theme", theme);
    applyColorTheme(colorTheme, theme === "dark");
  }, [theme, colorTheme]);

  useEffect(() => {
    const handler = (e: StorageEvent) => {
      if (e.key === "infinity-color-theme" && e.newValue) {
        setColorThemeState(e.newValue);
      }
    };
    window.addEventListener("storage", handler);
    return () => window.removeEventListener("storage", handler);
  }, []);

  const toggleTheme = () => {
    setTheme((prev) => (prev === "dark" ? "light" : "dark"));
  };

  const setColorTheme = useCallback((id: string) => {
    const valid = COLOR_THEMES.find(t => t.id === id);
    if (valid) {
      setColorThemeState(id);
      localStorage.setItem("infinity-color-theme", id);
    }
  }, []);

  return (
    <ThemeContext.Provider value={{ theme, colorTheme, toggleTheme, setColorTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}

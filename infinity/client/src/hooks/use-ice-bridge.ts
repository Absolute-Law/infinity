import { useCallback, useEffect } from "react";
import { useLocation } from "wouter";

const ICE_BRIDGE_KEY = "ice-bridge-prompt";
const ICE_BRIDGE_EVENT = "ice-bridge-prompt";

export function useICEBridge() {
  const [, navigate] = useLocation();

  const askICE = useCallback((prompt: string) => {
    localStorage.setItem(ICE_BRIDGE_KEY, JSON.stringify({ prompt, ts: Date.now() }));
    navigate("/");
    setTimeout(() => {
      window.dispatchEvent(new CustomEvent(ICE_BRIDGE_EVENT, { detail: prompt }));
    }, 200);
  }, [navigate]);

  return { askICE };
}

export function useICEBridgeListener(onPrompt: (prompt: string) => void) {
  useEffect(() => {
    const handleEvent = (e: Event) => {
      const prompt = (e as CustomEvent<string>).detail;
      if (prompt) {
        onPrompt(prompt);
        localStorage.removeItem(ICE_BRIDGE_KEY);
      }
    };

    window.addEventListener(ICE_BRIDGE_EVENT, handleEvent);

    const stored = localStorage.getItem(ICE_BRIDGE_KEY);
    if (stored) {
      try {
        const { prompt, ts } = JSON.parse(stored);
        if (prompt && Date.now() - ts < 10000) {
          localStorage.removeItem(ICE_BRIDGE_KEY);
          setTimeout(() => onPrompt(prompt), 300);
        } else {
          localStorage.removeItem(ICE_BRIDGE_KEY);
        }
      } catch {
        localStorage.removeItem(ICE_BRIDGE_KEY);
      }
    }

    return () => window.removeEventListener(ICE_BRIDGE_EVENT, handleEvent);
  }, [onPrompt]);
}

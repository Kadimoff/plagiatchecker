"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { CheckCircle2, Info, XCircle, X } from "lucide-react";

type Tone = "success" | "error" | "info";

type ToastItem = {
  id: number;
  message: string;
  tone: Tone;
  leaving?: boolean;
};

type ToastApi = {
  push: (message: string, tone?: Tone) => void;
};

const ToastContext = createContext<ToastApi | null>(null);

const toneStyles: Record<Tone, { bar: string; icon: string; Icon: typeof Info }> = {
  success: { bar: "bg-accent", icon: "text-accent", Icon: CheckCircle2 },
  error: { bar: "bg-red", icon: "text-red", Icon: XCircle },
  info: { bar: "bg-cyan", icon: "text-cyan", Icon: Info }
};

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const idRef = useRef(0);

  const remove = useCallback((id: number) => {
    setToasts((cur) => cur.map((t) => (t.id === id ? { ...t, leaving: true } : t)));
    window.setTimeout(() => {
      setToasts((cur) => cur.filter((t) => t.id !== id));
    }, 300);
  }, []);

  const push = useCallback(
    (message: string, tone: Tone = "info") => {
      const id = ++idRef.current;
      setToasts((cur) => [...cur, { id, message, tone }]);
      window.setTimeout(() => remove(id), 3500);
    },
    [remove]
  );

  return (
    <ToastContext.Provider value={{ push }}>
      {children}
      <div className="pointer-events-none fixed bottom-6 right-6 z-[60] flex w-[min(92vw,360px)] flex-col gap-2">
        {toasts.map((t) => {
          const { bar, icon, Icon } = toneStyles[t.tone];
          return (
            <div
              key={t.id}
              className={`pointer-events-auto relative flex items-start gap-3 overflow-hidden rounded-lg border border-border bg-card/95 px-4 py-3 shadow-card backdrop-blur ${
                t.leaving ? "animate-toastOut" : "animate-toastIn"
              }`}
            >
              <span className={`absolute left-0 top-0 h-full w-1 ${bar}`} />
              <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${icon}`} />
              <span className="flex-1 text-sm text-fg">{t.message}</span>
              <button
                type="button"
                onClick={() => remove(t.id)}
                className="text-dim transition-colors hover:text-fg"
                aria-label="Dismiss"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastApi {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    return { push: () => undefined };
  }
  return ctx;
}

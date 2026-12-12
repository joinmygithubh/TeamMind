import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";
import { create } from "zustand";

export interface ToastItem {
  id: string;
  title: string;
  tone: "success" | "error" | "info";
}

interface ToastStore {
  toasts: ToastItem[];
  push: (title: string, tone?: ToastItem["tone"]) => void;
  dismiss: (id: string) => void;
}

export const useToastStore = create<ToastStore>((set) => ({
  toasts: [],
  push: (title, tone = "info") => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    set((s) => ({ toasts: [...s.toasts, { id, title, tone }] }));
    setTimeout(() => {
      set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
    }, 3500);
  },
  dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));

export function ToastViewport() {
  const { toasts, dismiss } = useToastStore();
  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-4 right-4 z-50 flex w-80 flex-col gap-2">
      {toasts.map((t) => (
        <div
          key={t.id}
          className="flex items-center justify-between gap-2 rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-xs font-medium text-[#111827] shadow-lg"
        >
          <span className="flex items-center gap-2">
            {t.tone === "success" && <CheckCircle2 className="h-4 w-4 text-[#10B981]" />}
            {t.tone === "error" && <AlertCircle className="h-4 w-4 text-rose-500" />}
            {t.tone === "info" && <Info className="h-4 w-4 text-[#6366F1]" />}
            <span>{t.title}</span>
          </span>
          <button type="button" onClick={() => dismiss(t.id)} className="text-slate-400 hover:text-slate-600">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}

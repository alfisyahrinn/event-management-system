import React from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';

export interface ToastItem {
  id: string;
  title: string;
  message?: string;
  tone: 'success' | 'error' | 'warning' | 'info';
}

export const ToastHost: React.FC<{
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}> = ({ toasts, onDismiss }) => {
  if (toasts.length === 0) return null;
  return (
    <div className="fixed bottom-4 right-4 z-[70] flex w-full max-w-sm flex-col gap-2 pointer-events-none">
      {toasts.map((t) => {
        const toneCls =
          t.tone === 'success'
            ? 'border-emerald-200 bg-white text-[#102A43]'
            : t.tone === 'error'
            ? 'border-red-200 bg-white text-[#102A43]'
            : t.tone === 'warning'
            ? 'border-amber-200 bg-white text-[#102A43]'
            : 'border-blue-200 bg-white text-[#102A43]';
        const Icon =
          t.tone === 'success'
            ? CheckCircle2
            : t.tone === 'error' || t.tone === 'warning'
            ? AlertCircle
            : Info;
        const iconColor =
          t.tone === 'success'
            ? 'text-emerald-600'
            : t.tone === 'error'
            ? 'text-red-600'
            : t.tone === 'warning'
            ? 'text-amber-600'
            : 'text-[#0068AC]';

        return (
          <div
            key={t.id}
            className={`pointer-events-auto flex items-start gap-3 rounded-xl border p-3.5 shadow-lg ${toneCls}`}
          >
            <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${iconColor}`} />
            <div className="min-w-0 flex-1">
              <div className="text-sm font-semibold">{t.title}</div>
              {t.message && <div className="mt-0.5 text-xs text-slate-600">{t.message}</div>}
            </div>
            <button
              type="button"
              onClick={() => onDismiss(t.id)}
              className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              aria-label="Tutup notifikasi"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
};

import React from 'react';
import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmText?: string;
  cancelText?: string;
  variant?: 'danger' | 'warning' | 'primary';
  requireTypedText?: string;
  reasonLabel?: string;
  requireReason?: boolean;
  /** extra controls shown under the description (e.g. a choice) */
  children?: React.ReactNode;
  onConfirm: (reason?: string) => void;
  onCancel: () => void;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  open,
  title,
  description,
  confirmText = 'Konfirmasi',
  cancelText = 'Batal',
  variant = 'warning',
  requireTypedText,
  reasonLabel = 'Alasan tindakan',
  requireReason = false,
  children,
  onConfirm,
  onCancel,
}) => {
  const [typed, setTyped] = React.useState('');
  const [reason, setReason] = React.useState('');

  React.useEffect(() => {
    if (open) {
      setTyped('');
      setReason('');
    }
  }, [open]);

  if (!open) return null;

  const isDisabled =
    (requireTypedText ? typed.trim() !== requireTypedText.trim() : false) ||
    (requireReason ? reason.trim().length < 3 : false);

  const iconBg =
    variant === 'danger'
      ? 'bg-red-50 text-red-600'
      : variant === 'primary'
      ? 'bg-blue-50 text-[#004B87]'
      : 'bg-amber-50 text-amber-600';

  const btnCls =
    variant === 'danger'
      ? 'bg-red-600 hover:bg-red-700 text-white'
      : variant === 'primary'
      ? 'bg-[#004B87] hover:bg-[#003866] text-white'
      : 'bg-amber-600 hover:bg-amber-700 text-white';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-2xl border border-slate-200">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${iconBg}`}>
              {variant === 'danger' ? (
                <AlertTriangle className="h-5 w-5" />
              ) : variant === 'primary' ? (
                <CheckCircle2 className="h-5 w-5" />
              ) : (
                <Info className="h-5 w-5" />
              )}
            </div>
            <div>
              <h3 className="text-base font-semibold text-[#102A43]">{title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{description}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            aria-label="Tutup dialog"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {children && <div className="mt-4">{children}</div>}

        {(requireReason || requireTypedText) && (
          <div className="mt-4 space-y-3 border-t border-slate-100 pt-4">
            {requireReason && (
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  {reasonLabel} <span className="text-red-500">*</span>
                </label>
                <textarea
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  rows={2}
                  placeholder="Tuliskan alasan yang jelas untuk dicatat pada audit log..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-[#102A43] focus:border-[#0068AC] focus:outline-none focus:ring-2 focus:ring-[#0068AC]/15"
                />
              </div>
            )}
            {requireTypedText && (
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Ketik <span className="font-mono font-semibold text-[#102A43]">{requireTypedText}</span> untuk konfirmasi
                </label>
                <input
                  type="text"
                  value={typed}
                  onChange={(e) => setTyped(e.target.value)}
                  placeholder={requireTypedText}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono text-[#102A43] focus:border-[#0068AC] focus:outline-none focus:ring-2 focus:ring-[#0068AC]/15"
                />
              </div>
            )}
          </div>
        )}

        <div className="mt-6 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            {cancelText}
          </button>
          <button
            type="button"
            disabled={isDisabled}
            onClick={() => onConfirm(reason.trim() || undefined)}
            className={`rounded-lg px-4 py-2 text-sm font-medium transition-colors whitespace-nowrap disabled:opacity-45 disabled:cursor-not-allowed ${btnCls}`}
          >
            {confirmText}
          </button>
        </div>
      </div>
    </div>
  );
};

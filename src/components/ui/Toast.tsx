import { RotateCcw, X } from 'lucide-react';
import type { UndoToastState } from '../../hooks/useIncomeStore';

interface ToastProps {
  toast: UndoToastState | null;
  onUndo: () => void;
  onDismiss: () => void;
}

export function Toast({ toast, onUndo, onDismiss }: ToastProps) {
  if (!toast) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="no-print fixed right-4 bottom-20 left-4 z-40 mx-auto flex max-w-sm items-center justify-between gap-3 rounded-full bg-[#1E2438] px-4 py-2.5 text-xs font-medium text-white shadow-xl md:right-6 md:bottom-6 md:left-auto md:mx-0 dark:border dark:border-[#343E57] dark:bg-[#1F273B]"
    >
      <span className="truncate">{toast.message}</span>

      <div className="flex shrink-0 items-center gap-1.5">
        {toast.canUndo && (
          <button
            type="button"
            onClick={onUndo}
            className="inline-flex items-center gap-1 rounded-full bg-[#8CE3CB] px-3 py-1 text-xs font-bold text-[#141926] transition hover:bg-[#76D8BD]"
          >
            <RotateCcw className="h-3 w-3" />
            Undo
          </button>
        )}
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss notification"
          className="flex h-6 w-6 items-center justify-center rounded-full text-slate-400 transition hover:bg-white/10 hover:text-white"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

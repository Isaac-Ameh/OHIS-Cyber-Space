import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import { useApp } from '../context/AppContext';

export function ToastBanner() {
  const { toast, dismissToast } = useApp();
  if (!toast) return null;

  const toneClasses =
    toast.tone === 'success'
      ? 'bg-success-container text-on-success-container border-success/30'
      : toast.tone === 'warning'
      ? 'bg-warning-container text-on-warning-container border-warning/30'
      : 'bg-secondary-container text-on-secondary-container border-primary/20';

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-5 right-5 z-50 max-w-sm w-[calc(100vw-2.5rem)]"
    >
      <div
        className={`flex items-center justify-between gap-3 px-4 py-3 rounded-xl border shadow-md ${toneClasses}`}
      >
        <div className="flex items-center gap-2.5 text-sm font-medium">
          {toast.tone === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
          ) : toast.tone === 'warning' ? (
            <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
          ) : (
            <Info className="w-4 h-4 shrink-0" aria-hidden="true" />
          )}
          <span>{toast.message}</span>
        </div>
        <button
          type="button"
          aria-label="Dismiss notification"
          onClick={dismissToast}
          className="p-1 rounded-md hover:bg-black/5 shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}

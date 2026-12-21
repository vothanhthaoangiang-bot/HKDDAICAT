import { CheckCircle2, AlertCircle, X } from 'lucide-react';

export interface ToastMessage {
  id: number;
  type: 'success' | 'error';
  text: string;
}

interface ToastProps {
  toast: ToastMessage | null;
  onDismiss: () => void;
}

export function Toast({ toast, onDismiss }: ToastProps) {
  if (!toast) return null;

  const isSuccess = toast.type === 'success';

  return (
    <div
      role="status"
      aria-live="polite"
      className="no-print fixed bottom-20 left-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 lg:bottom-6 lg:left-auto lg:right-6 lg:translate-x-0"
    >
      <div
        className={`flex items-center gap-3 rounded-lg border px-4 py-3 text-sm font-medium shadow-lg transition-all ${
          isSuccess
            ? 'border-emerald-200 bg-white text-forest-900'
            : 'border-red-200 bg-white text-red-800'
        }`}
      >
        {isSuccess ? (
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
        ) : (
          <AlertCircle className="h-4 w-4 shrink-0 text-red-700" aria-hidden="true" />
        )}
        <span className="flex-1 leading-snug">{toast.text}</span>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Đóng thông báo"
          className="rounded p-1 text-muted hover:bg-canvas hover:text-ink"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

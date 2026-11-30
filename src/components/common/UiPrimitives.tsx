import React, { Component, createContext, useContext, useState } from 'react';
import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import { sanitizeExternalUrl } from '../../utils/format';

// ==================== SAFE IMAGE (ZERO BROKEN IMAGE POLICY) ====================

interface SafeImageProps {
  src?: string | null;
  alt: string;
  className?: string;
  aspectClass?: string;
  fallbackLabel?: string;
}

export function SafeImage({ src, alt, className = '', aspectClass = 'aspect-[4/3]', fallbackLabel }: SafeImageProps) {
  const [errored, setErrored] = useState(false);
  const validSrc = sanitizeExternalUrl(src);

  if (!validSrc || errored) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-[#F8F6F0] border border-[#111111]/10 text-[#252525]/60 p-6 text-center ${aspectClass} ${className}`}
        role="img"
        aria-label={alt}
      >
        <div className="w-10 h-10 border border-[#D4AF37]/60 flex items-center justify-center mb-3">
          <span className="font-serif text-sm text-[#111111] tracking-wider">MJ</span>
        </div>
        <span className="text-xs tracking-wide text-[#252525]/70 max-w-[180px] line-clamp-2">
          {fallbackLabel || alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={validSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      loading="lazy"
      onError={() => setErrored(true)}
      className={className}
    />
  );
}

// ==================== TOAST & CONFIRM DIALOG ====================

interface ToastItem {
  id: string;
  type: 'success' | 'error' | 'info';
  message: string;
}

interface ConfirmOptions {
  title: string;
  message: string;
  confirmLabel?: string;
  destructive?: boolean;
}

interface UiFeedbackContextValue {
  notify: (message: string, type?: 'success' | 'error' | 'info') => void;
  confirm: (options: ConfirmOptions) => Promise<boolean>;
}

const UiFeedbackContext = createContext<UiFeedbackContextValue | null>(null);

export function UiFeedbackProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [confirmState, setConfirmState] = useState<{
    options: ConfirmOptions;
    resolve: (ok: boolean) => void;
  } | null>(null);

  const notify = (message: string, type: 'success' | 'error' | 'info' = 'info') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, type, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  };

  const confirm = (options: ConfirmOptions) => {
    return new Promise<boolean>((resolve) => {
      setConfirmState({ options, resolve });
    });
  };

  const handleConfirmChoice = (choice: boolean) => {
    if (confirmState) {
      confirmState.resolve(choice);
      setConfirmState(null);
    }
  };

  return (
    <UiFeedbackContext.Provider value={{ notify, confirm }}>
      {children}

      {/* Toast Stack */}
      <div
        className="fixed bottom-5 right-5 z-50 flex flex-col gap-2.5 max-w-sm w-[calc(100%-2.5rem)] pointer-events-none no-print"
        aria-live="polite"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto flex items-start gap-3 px-4 py-3.5 text-sm shadow-lg border transition-all ${
              t.type === 'success'
                ? 'bg-[#111111] text-white border-[#D4AF37]/50'
                : t.type === 'error'
                ? 'bg-[#111111] text-white border-red-500/60'
                : 'bg-white text-[#111111] border-[#111111]/15'
            }`}
          >
            {t.type === 'success' && <CheckCircle2 className="w-4 h-4 text-[#D4AF37] shrink-0 mt-0.5" />}
            {t.type === 'error' && <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />}
            {t.type === 'info' && <Info className="w-4 h-4 text-[#D4AF37] shrink-0 mt-0.5" />}
            <span className="flex-1 leading-snug">{t.message}</span>
            <button
              type="button"
              onClick={() => setToasts((prev) => prev.filter((item) => item.id !== t.id))}
              className="opacity-70 hover:opacity-100 p-0.5"
              aria-label="Dismiss notification"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>

      {/* Confirmation Dialog */}
      {confirmState && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs no-print"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-[#111111]/15 max-w-md w-full p-6 shadow-2xl">
            <h3 className="font-serif text-xl text-[#111111] mb-2">{confirmState.options.title}</h3>
            <p className="text-sm text-[#252525]/80 leading-relaxed mb-6">{confirmState.options.message}</p>
            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => handleConfirmChoice(false)}
                className="px-4 py-2 text-sm font-medium text-[#252525] border border-[#111111]/20 hover:bg-[#F8F6F0] transition-colors whitespace-nowrap"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handleConfirmChoice(true)}
                className={`px-4 py-2 text-sm font-medium text-white transition-colors whitespace-nowrap ${
                  confirmState.options.destructive
                    ? 'bg-red-700 hover:bg-red-800'
                    : 'bg-[#111111] hover:bg-[#252525]'
                }`}
              >
                {confirmState.options.confirmLabel || 'Confirm'}
              </button>
            </div>
          </div>
        </div>
      )}
    </UiFeedbackContext.Provider>
  );
}

export function useUiFeedback(): UiFeedbackContextValue {
  const ctx = useContext(UiFeedbackContext);
  if (!ctx) throw new Error('useUiFeedback must be used inside UiFeedbackProvider');
  return ctx;
}

// ==================== ERROR BOUNDARY ====================

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<{ children: React.ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let readable = error.message || 'An unexpected error occurred.';
    try {
      const parsed = JSON.parse(readable);
      if (parsed?.error) {
        readable = `${parsed.error} (${parsed.operationType} on ${parsed.path || 'database'})`;
      }
    } catch {
      // Plain error message
    }
    return { hasError: true, message: readable };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F8F6F0] flex items-center justify-center p-6">
          <div className="bg-white border border-[#111111]/15 max-w-lg w-full p-8">
            <p className="text-xs tracking-widest text-[#B08D26] font-medium mb-2">System Recovery</p>
            <h1 className="font-serif text-2xl text-[#111111] mb-3">Something interrupted this view</h1>
            <p className="text-sm text-[#252525]/80 mb-6 break-words">{this.state.message}</p>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, message: '' });
                window.location.href = '/';
              }}
              className="px-5 py-2.5 bg-[#111111] text-white text-sm font-medium hover:bg-[#252525] transition-colors"
            >
              Return to Showroom
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

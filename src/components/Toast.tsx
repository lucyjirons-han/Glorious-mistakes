'use client';

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';

interface ToastAction {
  label: string;
  onAction: () => void;
}

interface ToastOptions {
  /** A button in the toast, such as Undo. The toast then stays up longer. */
  action?: ToastAction;
}

type ShowToast = (message: string, options?: ToastOptions) => void;

const ToastContext = createContext<ShowToast>(() => {});

const PLAIN_MS = 3500;
/** Long enough to notice the Undo button and reach it from the keyboard. */
const ACTION_MS = 8000;

/** A friendly little toast that doubles as a polite screen-reader announcement. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<{ id: number; message: string; action?: ToastAction } | null>(null);
  const timer = useRef<number | undefined>(undefined);

  const hideAfter = useCallback((ms: number) => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setToast(null), ms);
  }, []);

  const show = useCallback<ShowToast>(
    (message, options) => {
      setToast({ id: Date.now(), message, action: options?.action });
      hideAfter(options?.action ? ACTION_MS : PLAIN_MS);
    },
    [hideAfter],
  );

  useEffect(() => () => window.clearTimeout(timer.current), []);

  // While someone is pointing at or tabbed into a toast with a button, keep it up.
  const pause = () => window.clearTimeout(timer.current);
  const resume = () => toast?.action && hideAfter(ACTION_MS / 2);

  return (
    <ToastContext.Provider value={show}>
      {children}
      <div className="toast-region" role="status" aria-live="polite">
        {toast && (
          <p
            key={toast.id}
            className={`toast${toast.action ? ' toast--action' : ''}`}
            onMouseEnter={toast.action ? pause : undefined}
            onMouseLeave={toast.action ? resume : undefined}
            onFocus={toast.action ? pause : undefined}
            onBlur={toast.action ? resume : undefined}
          >
            {toast.message}
            {toast.action && (
              <button
                type="button"
                className="toast__action"
                onClick={() => {
                  toast.action?.onAction();
                  window.clearTimeout(timer.current);
                  setToast(null);
                }}
              >
                {toast.action.label}
              </button>
            )}
          </p>
        )}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ShowToast {
  return useContext(ToastContext);
}

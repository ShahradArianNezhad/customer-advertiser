import { createContext, useContext, useState, useCallback, type ReactNode } from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';

type ToastType = 'success' | 'error' | 'info';
interface Toast { id: number; type: ToastType; message: string; }

const ToastContext = createContext<{
  push: (message: string, type?: ToastType) => void;
} | undefined>(undefined);

let counter = 0;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const push = useCallback((message: string, type: ToastType = 'success') => {
    const id = ++counter;
    setToasts((prev) => [...prev, { id, type, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3800);
  }, []);

  const remove = (id: number) => setToasts((prev) => prev.filter((t) => t.id !== id));

  return (
    <ToastContext.Provider value={{ push }}>
      {children}
      <div className="fixed bottom-20 end-4 z-50 flex flex-col gap-2 pointer-events-none md:bottom-6 md:end-6">
        {toasts.map((t) => {
          const Icon = t.type === 'success' ? CheckCircle2 : t.type === 'error' ? AlertCircle : Info;
          const color =
            t.type === 'success' ? 'text-emerald-600' :
            t.type === 'error' ? 'text-red-600' : 'text-blue-600';
          return (
            <div
              key={t.id}
              className="pointer-events-auto flex items-start gap-2.5 bg-white rounded-xl shadow-pop border border-cream-200 px-4 py-3 min-w-[280px] max-w-sm animate-scale-in"
            >
              <Icon className={`w-5 h-5 mt-0.5 shrink-0 ${color}`} />
              <p className="text-sm text-ink-700 flex-1">{t.message}</p>
              <button onClick={() => remove(t.id)} className="text-ink-300 hover:text-ink-500">
                <X className="w-4 h-4" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within ToastProvider');
  return ctx;
}

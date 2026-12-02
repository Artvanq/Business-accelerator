import React, { createContext, useCallback, useContext, useState } from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';

type ToastTone = 'success' | 'error' | 'info';
interface ToastItem {
  id: number;
  message: string;
  tone: ToastTone;
}

const ToastContext = createContext<(message: string, tone?: ToastTone) => void>(() => {});

export function useToast() {
  return useContext(ToastContext);
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);

  const push = useCallback((message: string, tone: ToastTone = 'success') => {
    const id = Date.now() + Math.random();
    setItems(prev => [...prev.slice(-3), { id, message, tone }]);
    setTimeout(() => {
      setItems(prev => prev.filter(i => i.id !== id));
    }, 3600);
  }, []);

  return (
    <ToastContext.Provider value={push}>
      {children}
      <div className="fixed bottom-4 right-4 z-[80] flex flex-col gap-2 pointer-events-none max-w-sm">
        {items.map(item => (
          <div
            key={item.id}
            className="pointer-events-auto surface-elevated rounded-xl px-3.5 py-2.5 flex items-center gap-2.5 text-[13px] text-zinc-900 dark:text-zinc-100 animate-fade-scale"
          >
            {item.tone === 'success' && <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />}
            {item.tone === 'error' && <AlertCircle className="w-4 h-4 text-rose-500 shrink-0" />}
            {item.tone === 'info' && <Info className="w-4 h-4 text-sky-500 shrink-0" />}
            <span className="flex-1 leading-snug">{item.message}</span>
            <button
              type="button"
              onClick={() => setItems(prev => prev.filter(i => i.id !== item.id))}
              className="text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

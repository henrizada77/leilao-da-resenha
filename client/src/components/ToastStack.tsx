import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';

export interface UIToast {
  id: string;
  type: 'info' | 'warning' | 'success' | 'error';
  message: string;
}

interface ToastStackProps {
  toasts: UIToast[];
  onDismiss: (id: string) => void;
}

export const ToastStack: React.FC<ToastStackProps> = ({ toasts, onDismiss }) => {
  return (
    <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-[calc(100vw-2rem)] pointer-events-none">
      <AnimatePresence>
        {toasts.map((t) => {
          const styles =
            t.type === 'error'
              ? 'bg-[#2B0C17] border-[#FF3B5C]/45 text-[#FFD5DC]'
              : t.type === 'warning'
                ? 'bg-[#2B2007] border-[#FFB800]/45 text-[#FFE5A3]'
                : t.type === 'success'
                  ? 'bg-[#06291A] border-[#00E676]/45 text-[#C7FDE1]'
                  : 'bg-[#0D1526] border-white/15 text-slate-100';

          return (
            <motion.div
              key={t.id}
              initial={{ opacity: 0, x: 24, scale: 0.96 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: 24, scale: 0.96 }}
              className={`pointer-events-auto flex items-start gap-2.5 px-3.5 py-3 rounded-xl border shadow-xl text-sm font-medium ${styles}`}
            >
              {t.type === 'error' || t.type === 'warning' ? (
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              ) : t.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              ) : (
                <Info className="w-4 h-4 shrink-0 mt-0.5" />
              )}
              <span className="flex-1 leading-snug">{t.message}</span>
              <button
                type="button"
                onClick={() => onDismiss(t.id)}
                className="opacity-70 hover:opacity-100"
                aria-label="Fechar aviso"
              >
                <X className="w-4 h-4" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
};

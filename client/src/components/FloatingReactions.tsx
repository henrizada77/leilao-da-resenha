import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { LIVE_REACTIONS, type ReactionBroadcast } from '@leilao/shared';

interface FloatingReactionsProps {
  reactions: ReactionBroadcast[];
  onSend: (emoji: string, text?: string) => void;
}

export const FloatingReactionsOverlay: React.FC<{ reactions: ReactionBroadcast[] }> = ({
  reactions,
}) => {
  return (
    <div className="fixed bottom-20 right-4 sm:right-8 z-40 pointer-events-none flex flex-col items-end gap-2 max-w-[85vw]">
      <AnimatePresence>
        {reactions.map((r) => (
          <motion.div
            key={r.id}
            initial={{ opacity: 0, y: 24, scale: 0.78 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -42, scale: 0.9 }}
            transition={{ duration: 0.3, ease: 'easeOut' }}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-full border shadow-xl ${
              r.text
                ? 'bg-[#132B06]/95 border-[#84FF00]/65 text-white'
                : 'bg-[#0E1422]/95 border-white/15 text-slate-100'
            }`}
          >
            <span className="text-xl leading-none shrink-0">{r.emoji}</span>
            <span className="text-xs font-extrabold text-[#84FF00] shrink-0">
              {r.nickname}
            </span>
            {r.text && (
              <span className="text-xs font-bold text-white truncate max-w-[200px]">
                “{r.text}”
              </span>
            )}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
};

export const ReactionBar: React.FC<{ onSend: FloatingReactionsProps['onSend'] }> = ({
  onSend,
}) => {
  return (
    <div className="inline-flex items-center gap-1 p-1 rounded-full bg-[#111726] border border-white/12">
      {LIVE_REACTIONS.map((emoji) => (
        <button
          key={emoji}
          type="button"
          onClick={() => onSend(emoji)}
          className="w-9 h-9 rounded-full flex items-center justify-center text-lg hover:bg-white/10 active:scale-90 transition"
          title={`Reagir com ${emoji}`}
          aria-label={`Reagir com ${emoji}`}
        >
          {emoji}
        </button>
      ))}
    </div>
  );
};

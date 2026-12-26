import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { LIVE_REACTIONS, type ReactionBroadcast } from '@leilao/shared';

interface FloatingReactionsProps {
  reactions: ReactionBroadcast[];
  onSend: (emoji: string) => void;
}

export const FloatingReactionsOverlay: React.FC<{ reactions: ReactionBroadcast[] }> = ({
  reactions,
}) => {
  return (
    <div className="fixed bottom-24 right-4 sm:right-8 z-40 pointer-events-none flex flex-col items-end gap-2">
      <AnimatePresence>
        {reactions.map((r) => (
          <motion.div
            key={r.id}
            initial={{ opacity: 0, y: 24, scale: 0.7 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -48, scale: 0.9 }}
            transition={{ duration: 0.35, ease: 'easeOut' }}
            className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#0D1526]/95 border border-white/15 shadow-lg"
          >
            <span className="text-xl leading-none">{r.emoji}</span>
            <span className="text-xs font-semibold text-slate-200 max-w-[110px] truncate">
              {r.nickname}
            </span>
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
    <div className="inline-flex items-center gap-1 p-1 rounded-full bg-[#0D1526] border border-white/10">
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

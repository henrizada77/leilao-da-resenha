import React, { useMemo } from 'react';
import { motion } from 'framer-motion';
import { CheckCircle2, Layers, Sparkles, X } from 'lucide-react';
import {
  STARTING_BUDGET,
  evaluatePlayerCollection,
  type PlayerState,
  type ThemeSummary,
} from '@leilao/shared';

interface CollectionModalProps {
  player: PlayerState;
  theme: ThemeSummary | null;
  isOwnCollection: boolean;
  onClose: () => void;
}

export const CollectionModal: React.FC<CollectionModalProps> = ({
  player,
  theme,
  isOwnCollection,
  onClose,
}) => {
  const preview = useMemo(() => {
    if (!theme) return null;
    return evaluatePlayerCollection({
      playerId: player.id,
      nickname: player.nickname,
      avatar: player.avatar,
      items: player.collection,
      remainingBudget: player.budget,
      theme,
      fanVotes: 0,
    });
  }, [player, theme]);

  const spent = player.collection.reduce((sum, a) => sum + a.paidPrice, 0);
  const ownedIds = new Set(player.collection.map((a) => a.item.id));

  return (
    <div
      className="fixed inset-0 z-50 bg-[#04070E]/90 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0.92, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 16 }}
        transition={{ duration: 0.14 }}
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-2xl max-h-[90vh] bg-[#0E1422] border border-[#84FF00]/25 rounded-t-3xl sm:rounded-3xl flex flex-col overflow-hidden shadow-2xl"
      >
        {/* Header matching collage */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10 bg-[#0A0F1B]">
          <div className="flex items-center gap-3">
            <span className="text-3xl">{player.avatar}</span>
            <div>
              <h2 className="font-display text-2xl font-black text-white leading-tight">
                {isOwnCollection ? 'Minha Coleção' : `Coleção de ${player.nickname}`}
              </h2>
              <p className="text-xs text-slate-400">
                {theme ? theme.shortTitle : 'Rodada atual'} • {player.collection.length}{' '}
                {player.collection.length === 1 ? 'objeto' : 'objetos'} • Gastou R$ {spent}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-10 h-10 rounded-full bg-white/8 hover:bg-white/15 flex items-center justify-center text-slate-200 transition"
            aria-label="Fechar coleção"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* 3-Column Collectible Grid matching collage */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                <Layers className="w-4 h-4 text-[#84FF00]" />
                Objetos Conquistados ({player.collection.length})
              </h3>
              {preview && (
                <span className="text-xs font-bold text-[#FFD028] tabular-nums">
                  Nota parcial: {preview.technicalScore} pts
                </span>
              )}
            </div>

            {player.collection.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-white/15 bg-[#090D18] py-10 px-4 text-center">
                <p className="text-slate-200 font-bold">Nenhum objeto conquistado ainda.</p>
                <p className="text-xs text-slate-400 mt-1">
                  Dê lances estratégicos (+1, +5, +10 ou valor digitado) para montar combos!
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {player.collection.map((acq) => (
                  <div
                    key={`${acq.item.id}-${acq.wonAt}`}
                    className={`rounded-2xl p-3.5 border flex flex-col items-center text-center justify-between gap-2 ${
                      acq.item.rarity === 'cilada'
                        ? 'bg-[#250C15] border-[#FF3B5C]/45'
                        : acq.item.rarity === 'lendario'
                          ? 'bg-[#211A0A] border-[#FFD028]/45'
                          : 'bg-[#141D31] border-white/10'
                    }`}
                  >
                    <div className="text-4xl leading-none pt-1">{acq.item.emoji}</div>
                    <div>
                      <div className="font-bold text-xs sm:text-sm text-white leading-tight">
                        {acq.item.name}
                      </div>
                      <div className="text-[11px] font-extrabold text-[#84FF00] mt-1 tabular-nums">
                        Pago: R$ {acq.paidPrice}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Combos */}
          {theme && theme.synergies.length > 0 && (
            <div>
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-400 flex items-center gap-1.5 mb-2.5">
                <Sparkles className="w-4 h-4 text-[#FFD028]" />
                Combos do Tema ({preview?.synergies.length ?? 0}/{theme.synergies.length})
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {theme.synergies.map((syn) => {
                  const active = syn.requiredItemIds.every((id) => ownedIds.has(id));
                  const partialCount = syn.requiredItemIds.filter((id) => ownedIds.has(id)).length;
                  return (
                    <div
                      key={syn.id}
                      className={`rounded-2xl px-3.5 py-3 border ${
                        active
                          ? 'bg-[#132B06] border-[#84FF00]/55'
                          : partialCount > 0
                            ? 'bg-[#182034] border-[#FFD028]/40'
                            : 'bg-[#0B101D] border-white/8 opacity-75'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-sm text-white flex items-center gap-1.5">
                          <span>{syn.badgeEmoji}</span>
                          {syn.name}
                        </span>
                        <span
                          className={`text-xs font-extrabold tabular-nums whitespace-nowrap shrink-0 ${
                            active ? 'text-[#84FF00]' : 'text-[#FFD028]'
                          }`}
                        >
                          +{syn.bonusPoints} pts
                        </span>
                      </div>
                      <p className="text-xs text-slate-300 mt-1">{syn.description}</p>
                      <div className="mt-1.5 text-[11px] font-bold">
                        {active ? (
                          <span className="text-[#84FF00] inline-flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5" /> Combo ativo!
                          </span>
                        ) : (
                          <span className="text-slate-400">
                            {partialCount}/{syn.requiredItemIds.length} itens
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Bottom "Seu Saldo" bar inspired by collage */}
        <div className="px-5 py-4 border-t border-white/10 bg-[#0A0F1B] flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="text-4xl leading-none">💵</span>
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
                {isOwnCollection ? 'Seu Saldo' : `Saldo de ${player.nickname}`}
              </div>
              <div className="font-display text-3xl font-black text-[#84FF00] leading-none tabular-nums">
                R$ {player.budget}
              </div>
            </div>
          </div>
          <div className="text-right text-xs text-slate-400 tabular-nums">
            <div>Orçamento inicial: R$ {STARTING_BUDGET}</div>
            <div>Total gasto: R$ {spent}</div>
          </div>
        </div>
      </motion.div>
    </div>
  );
};

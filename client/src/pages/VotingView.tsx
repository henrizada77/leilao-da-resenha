import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  CheckCircle2,
  Clock,
  FastForward,
  Gamepad2,
  Heart,
  ShieldOff,
  SkipForward,
  Sparkles,
  Trophy,
} from 'lucide-react';
import {
  evaluatePlayerCollection,
  type ReactionBroadcast,
  type RoomStateSnapshot,
} from '@leilao/shared';
import { CountdownRing } from '../components/CountdownRing';
import { AntiTediumWidget } from '../components/AntiTediumWidget';
import { FloatingReactionsOverlay } from '../components/FloatingReactions';
import { soundEngine } from '../utils/soundEngine';

interface VotingViewProps {
  room: RoomStateSnapshot;
  myPlayerId: string;
  reactions: ReactionBroadcast[];
  onVote: (targetPlayerId: string) => void;
  onSkipVote: () => void;
  onExtendVoting: () => void;
  onEndVotingEarly: () => void;
  onSendReaction: (emoji: string, text?: string) => void;
}

export const VotingView: React.FC<VotingViewProps> = ({
  room,
  myPlayerId,
  reactions,
  onVote,
  onSkipVote,
  onExtendVoting,
  onEndVotingEarly,
  onSendReaction,
}) => {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showAntiTedium, setShowAntiTedium] = useState(false);
  const me = room.players.find((p) => p.id === myPlayerId);
  const activePlayers = room.players.filter((p) => !p.isSpectator);
  const voting = room.voting;
  const hasVoted = Boolean(me?.hasVoted);
  const isSpectator = Boolean(me?.isSpectator);
  const isHost = Boolean(me?.isHost);
  const isVoteOnly = room.settings.winnerMode === 'vote_only';

  const previewsByPlayer = useMemo(() => {
    const map = new Map<string, ReturnType<typeof evaluatePlayerCollection>>();
    if (!room.currentTheme) return map;
    for (const p of activePlayers) {
      map.set(
        p.id,
        evaluatePlayerCollection({
          playerId: p.id,
          nickname: p.nickname,
          avatar: p.avatar,
          items: p.collection,
          remainingBudget: p.budget,
          theme: room.currentTheme,
          fanVotes: 0,
          winnerMode: room.settings.winnerMode,
        })
      );
    }
    return map;
  }, [activePlayers, room.currentTheme, room.settings.winnerMode]);

  const handleVoteClick = (targetId: string) => {
    if (hasVoted || isSpectator || targetId === myPlayerId) return;
    soundEngine.playClick();
    setSelectedId(targetId);
    onVote(targetId);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 lg:px-6 py-6 sm:py-8 space-y-6" data-testid="voting-view">
      {/* Header Banner */}
      <div className="card-studio rounded-3xl p-5 sm:p-7 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#84FF00] text-[#071103] text-xs font-black uppercase tracking-wider">
            <Trophy className="w-3.5 h-3.5" />
            {isVoteOnly
              ? 'Votação da Galera Decide 100% o Campeão!'
              : 'Julgamento da Galera • +15 pts por voto!'}
          </div>
          <h1 className="font-arcade text-3xl sm:text-5xl uppercase text-white leading-none title-arcade-shadow">
            Quem ganhou: {room.currentTheme?.shortTitle}?
          </h1>
          <p className="text-sm text-slate-300">
            {room.currentTheme?.icon} Analise as coleções, defenda sua montagem na call e vote em
            quem mandou melhor — não vale votar em si mesmo!
          </p>
        </div>

        <div className="flex items-center gap-4 shrink-0">
          {voting && (
            <div className="text-right">
              <div className="text-[11px] font-bold uppercase text-slate-400">Votos</div>
              <div className="font-display text-2xl font-black text-[#84FF00] tabular-nums">
                {voting.votedCount}/{voting.totalVoters}
              </div>
            </div>
          )}

          {voting && (
            <CountdownRing
              endsAt={voting.endsAt}
              durationMs={voting.durationMs || 45000}
              playTicks={false}
              compact
            />
          )}
        </div>
      </div>

      {/* Collections Presentation Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {activePlayers.map((player) => {
          const isMe = player.id === myPlayerId;
          const spent = player.collection.reduce((sum, a) => sum + a.paidPrice, 0);
          const votesForPlayer = voting?.votesByTarget[player.id] ?? 0;
          const isPicked = selectedId === player.id;
          const preview = previewsByPlayer.get(player.id);

          return (
            <motion.div
              key={player.id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              className={`card-arena rounded-3xl p-5 flex flex-col justify-between gap-4 border ${
                isPicked
                  ? 'border-[#84FF00]'
                  : isMe
                    ? 'border-white/15 bg-[#0D1322]'
                    : 'border-white/10'
              }`}
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-12 h-12 rounded-full bg-[#182136] border border-white/15 flex items-center justify-center text-2xl shrink-0">
                      {player.avatar}
                    </div>
                    <div className="min-w-0">
                      <div className="font-bold text-white text-lg truncate">
                        {player.nickname}
                        {isMe && (
                          <span className="ml-1.5 text-xs text-slate-400 font-normal">(você)</span>
                        )}
                      </div>
                      <div className="text-xs text-slate-400 tabular-nums">
                        Gastou <strong className="text-white">R$ {spent}</strong> • Sobrou{' '}
                        <strong className="text-[#84FF00]">R$ {player.budget}</strong>
                      </div>
                    </div>
                  </div>

                  {votesForPlayer > 0 && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#3A0E1B] border border-[#FF3B5C]/45 text-xs font-extrabold text-[#FF8599] tabular-nums">
                      <Heart className="w-3.5 h-3.5 fill-current" />
                      {votesForPlayer}
                    </span>
                  )}
                </div>

                {/* Unlocked Combos badges */}
                {preview && preview.synergies.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {preview.synergies.map((syn) => (
                      <span
                        key={syn.id}
                        className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#132B06] border border-[#84FF00]/40 text-[11px] font-bold text-[#C5FF87]"
                      >
                        <Sparkles className="w-3 h-3 text-[#84FF00]" />
                        {syn.badgeEmoji} {syn.name}
                      </span>
                    ))}
                  </div>
                )}

                {/* Items List */}
                {player.collection.length === 0 ? (
                  <div className="rounded-2xl bg-[#080B13] border border-dashed border-white/12 py-6 px-3 text-center text-xs text-slate-400">
                    Terminou sem nenhum objeto (0 itens).
                  </div>
                ) : (
                  <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                    {player.collection.map((acq) => (
                      <div
                        key={`${acq.item.id}-${acq.wonAt}`}
                        className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#080B13] border border-white/8 text-xs"
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <span className="text-lg shrink-0">{acq.item.emoji}</span>
                          <span className="font-semibold text-slate-200 truncate">
                            {acq.item.name}
                          </span>
                        </span>
                        <span className="text-[#84FF00] font-extrabold shrink-0 tabular-nums">
                          R$ {acq.paidPrice}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Action Button */}
              {isMe ? (
                <button
                  type="button"
                  disabled
                  data-testid="btn-vote-self"
                  className="w-full py-3 rounded-full bg-white/5 border border-white/10 text-xs font-bold uppercase tracking-wider text-slate-400 inline-flex items-center justify-center gap-1.5 cursor-not-allowed"
                >
                  <ShieldOff className="w-4 h-4" />
                  Sua coleção (voto bloqueado)
                </button>
              ) : isSpectator ? (
                <div className="text-center text-xs font-semibold text-slate-400 py-2">
                  Espectadores acompanham o julgamento ao vivo
                </div>
              ) : hasVoted ? (
                <div
                  className={`w-full py-3 rounded-full text-center text-xs font-extrabold uppercase tracking-wider inline-flex items-center justify-center gap-1.5 ${
                    isPicked
                      ? 'bg-[#132B06] border border-[#84FF00]/55 text-[#84FF00]'
                      : 'bg-white/5 text-slate-400'
                  }`}
                >
                  {isPicked ? (
                    <>
                      <CheckCircle2 className="w-4 h-4" /> Voto confirmado!
                    </>
                  ) : (
                    'Voto enviado — aguardando a mesa'
                  )}
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => handleVoteClick(player.id)}
                  data-testid={`btn-vote-${player.nickname}`}
                  className="w-full btn-bid-primary py-3 rounded-full font-display text-base font-black uppercase tracking-wide inline-flex items-center justify-center gap-2"
                >
                  <Heart className="w-4 h-4" />
                  Votar como Campeão
                </button>
              )}
            </motion.div>
          );
        })}
      </div>

      {/* Debate & Host Controls */}
      <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
        <button
          type="button"
          onClick={() => {
            soundEngine.playClick();
            setShowAntiTedium(true);
          }}
          className="px-5 py-2.5 rounded-full bg-[#132B06] hover:bg-[#1D3E0A] border border-[#84FF00]/55 text-sm font-extrabold text-[#84FF00] inline-flex items-center gap-2 transition"
        >
          <Gamepad2 className="w-4 h-4" />
          Antitédio & Zoeira
        </button>

        {!isSpectator && !hasVoted && (
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onSkipVote();
            }}
            className="px-5 py-2.5 rounded-full bg-[#111726] hover:bg-[#192338] border border-white/12 text-sm font-bold text-slate-300 inline-flex items-center gap-2 transition"
          >
            <SkipForward className="w-4 h-4" />
            Pular voto
          </button>
        )}

        {isHost && (
          <>
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onExtendVoting();
              }}
              className="px-5 py-2.5 rounded-full bg-[#111726] hover:bg-[#192338] border border-[#FFD028]/40 text-sm font-bold text-[#FFD028] inline-flex items-center gap-2 transition"
            >
              <Clock className="w-4 h-4" />
              +15s para resenha
            </button>

            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onEndVotingEarly();
              }}
              className="px-5 py-2.5 rounded-full bg-[#182136] hover:bg-[#233152] border border-white/15 text-sm font-bold text-white inline-flex items-center gap-2 transition"
            >
              <FastForward className="w-4 h-4 text-[#84FF00]" />
              Encerrar e revelar campeão
            </button>
          </>
        )}
      </div>

      <FloatingReactionsOverlay reactions={reactions} />

      <AnimatePresence>
        {showAntiTedium && (
          <AntiTediumWidget
            onSendTaunt={(emoji, text) => onSendReaction(emoji, text)}
            onClose={() => setShowAntiTedium(false)}
          />
        )}
      </AnimatePresence>
    </div>
  );
};

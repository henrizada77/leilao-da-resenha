import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Award,
  Check,
  ChevronDown,
  ChevronUp,
  Coins,
  Copy,
  Download,
  Flame,
  Heart,
  History,
  MessageCircle,
  PiggyBank,
  RotateCcw,
  Share2,
  Sparkles,
  Trophy,
  Zap,
} from 'lucide-react';
import type {
  AwardHighlight,
  MatchAwards,
  RoomStateSnapshot,
} from '@leilao/shared';
import { CountdownRing } from '../components/CountdownRing';
import {
  buildShareText,
  downloadResultCardPng,
  openWhatsAppShare,
} from '../utils/shareCard';
import { soundEngine } from '../utils/soundEngine';

interface ResultsViewProps {
  room: RoomStateSnapshot;
  myPlayerId: string;
  onNextRound: () => void;
  onPlayAgain: () => void;
  onNavigate: (path: string) => void;
}

const CONFETTI_COLORS = ['#FFD028', '#84FF00', '#FFF2B2', '#38BDF8', '#FFFFFF'];

const ConfettiBurst: React.FC = () => {
  const pieces = Array.from({ length: 30 }, (_, i) => ({
    id: i,
    left: `${(i * 37) % 100}%`,
    delay: (i % 7) * 0.14,
    duration: 2.2 + (i % 5) * 0.35,
    color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
    rotate: (i % 2 === 0 ? 1 : -1) * (180 + (i % 4) * 90),
  }));

  return (
    <div className="pointer-events-none fixed inset-0 z-10 overflow-hidden" aria-hidden="true">
      {pieces.map((p) => (
        <motion.div
          key={p.id}
          initial={{ y: -30, opacity: 1, rotate: 0 }}
          animate={{ y: '105vh', opacity: [1, 1, 0], rotate: p.rotate }}
          transition={{ duration: p.duration, delay: p.delay, ease: 'easeIn' }}
          style={{ left: p.left, backgroundColor: p.color }}
          className="absolute top-0 w-2.5 h-3.5 rounded-sm"
        />
      ))}
    </div>
  );
};

export const ResultsView: React.FC<ResultsViewProps> = ({
  room,
  myPlayerId,
  onNextRound,
  onPlayAgain,
  onNavigate,
}) => {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [copiedShare, setCopiedShare] = useState(false);

  const isFinal = room.phase === 'MATCH_RESULTS' && Boolean(room.matchResult);
  const me = room.players.find((p) => p.id === myPlayerId);
  const isHost = Boolean(me?.isHost);

  useEffect(() => {
    soundEngine.playVictoryFanfare();
  }, [room.phase, room.currentRound]);

  // MD3 Intermediate Round Results
  if (!isFinal) {
    const latestRound = room.roundResults[room.roundResults.length - 1];
    if (!latestRound) return null;
    const roundWinner = latestRound.rankings[0];

    return (
      <div className="max-w-5xl mx-auto px-4 py-6 sm:py-10 space-y-6" data-testid="round-results-view">
        <div className="card-arena rounded-3xl p-6 sm:p-8 text-center space-y-4 border border-[#FFD028]/45">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#2B2007] border border-[#FFD028]/55 text-xs font-extrabold uppercase tracking-wider text-[#FFD028]">
            Fim da Rodada {latestRound.roundNumber} de {room.totalRounds} • {latestRound.themeIcon}{' '}
            {latestRound.themeTitle}
          </div>

          {roundWinner && (
            <div>
              <div className="text-6xl mb-2">{roundWinner.avatar}</div>
              <h1 className="font-arcade text-4xl sm:text-6xl uppercase text-white leading-none title-arcade-shadow">
                {roundWinner.nickname} venceu a rodada!
              </h1>
              <p className="text-lg text-[#84FF00] font-extrabold mt-2 tabular-nums">
                {latestRound.winnerMode === 'vote_only'
                  ? `${roundWinner.fanVotes} voto(s) da galera • ${roundWinner.totalScore} pts`
                  : `${roundWinner.totalScore} pontos • ${roundWinner.items.length} objetos • Sobrou R$ ${roundWinner.remaining}`}
              </p>
            </div>
          )}

          <div className="pt-3 flex flex-col sm:flex-row items-center justify-center gap-4">
            {room.nextRoundAutoAt && (
              <div className="flex items-center gap-2 text-sm text-slate-300">
                <span>Próxima rodada com novos R$ 100 em:</span>
                <CountdownRing
                  endsAt={room.nextRoundAutoAt}
                  durationMs={14000}
                  playTicks={false}
                  compact
                />
              </div>
            )}

            {isHost && (
              <button
                type="button"
                onClick={onNextRound}
                data-testid="btn-next-round"
                className="btn-bid-primary px-7 py-3 rounded-full font-display text-lg font-black uppercase inline-flex items-center gap-2"
              >
                Iniciar Rodada {room.currentRound + 1} Agora
                <ArrowRight className="w-5 h-5" />
              </button>
            )}
          </div>
        </div>

        <div className="card-arena rounded-3xl p-5 sm:p-6 space-y-3">
          <h2 className="font-display text-2xl font-black text-white">
            Classificação da Rodada {latestRound.roundNumber}
          </h2>
          <div className="divide-y divide-white/8 rounded-2xl border border-white/10 bg-[#080B13] overflow-hidden">
            {latestRound.rankings.map((r, idx) => {
              const totalCum =
                room.players.find((p) => p.id === r.playerId)?.totalScore ?? r.totalScore;
              return (
                <div key={r.playerId} className="px-4 py-3.5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="font-display text-2xl font-black text-[#FFD028] w-7">
                      {idx + 1}º
                    </span>
                    <span className="text-2xl">{r.avatar}</span>
                    <div className="min-w-0">
                      <div className="font-bold text-white truncate">{r.nickname}</div>
                      <div className="text-xs text-slate-400">
                        {r.items.length} itens • R$ {r.spent} gastos • ❤️ {r.fanVotes} voto(s)
                      </div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-display text-2xl font-black text-[#84FF00] tabular-nums">
                      +{r.totalScore} pts
                    </div>
                    <div className="text-[11px] text-slate-400 tabular-nums">
                      Total MD3: {totalCum} pts
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  // FINAL MATCH RESULTS — matching collage's golden trophy + 1º/2º/3º pedestals + Destaques da Partida!
  const result = room.matchResult!;
  const champion = result.finalRankings[0];
  const podiumOrder = [
    result.finalRankings[1],
    result.finalRankings[0],
    result.finalRankings[2],
  ].filter(Boolean);

  const handleCopyShare = async () => {
    soundEngine.playClick();
    const text = buildShareText(result);
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopiedShare(true);
    setTimeout(() => setCopiedShare(false), 2500);
  };

  const awardEntries: Array<{
    key: keyof MatchAwards;
    icon: React.ReactNode;
    data: AwardHighlight | null;
  }> = [
    { key: 'bestPurchase', icon: <Sparkles className="w-5 h-5 text-[#FFD028]" />, data: result.awards.bestPurchase },
    { key: 'highestBid', icon: <Zap className="w-5 h-5 text-[#FFD028]" />, data: result.awards.highestBid },
    { key: 'biggestSaver', icon: <PiggyBank className="w-5 h-5 text-[#FB7185]" />, data: result.awards.biggestSaver },
    { key: 'mostContested', icon: <Flame className="w-5 h-5 text-[#FF3B5C]" />, data: result.awards.mostContested },
    { key: 'bestCollection', icon: <Trophy className="w-5 h-5 text-[#84FF00]" />, data: result.awards.bestCollection },
    { key: 'fanFavorite', icon: <Heart className="w-5 h-5 text-[#FB7185]" />, data: result.awards.fanFavorite },
  ];

  return (
    <div
      className="relative max-w-7xl mx-auto px-4 lg:px-6 py-6 sm:py-8 space-y-7"
      data-testid="results-view"
    >
      <ConfettiBurst />

      {/* Golden Trophy + SVG Ribbon RESULTADO FINAL Podium Stage matching collage */}
      <section
        className="relative z-20 card-arena rounded-[2rem] p-6 sm:p-9 text-center overflow-hidden border-2 border-[#FFD028]/55"
        style={{
          backgroundImage:
            'radial-gradient(ellipse 75% 55% at 50% 0%, rgba(255, 208, 40, 0.26), transparent 65%)',
        }}
      >
        <motion.div
          initial={{ scale: 0.88, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 260, damping: 20 }}
          className="space-y-5"
        >
          <motion.div
            animate={{ y: [0, -7, 0] }}
            transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
            className="text-7xl leading-none drop-shadow-[0_10px_24px_rgba(255,208,40,0.55)]"
          >
            🏆
          </motion.div>

          {/* Golden Ribbon Banner Header */}
          <div className="inline-flex flex-col items-center">
            <div className="relative inline-flex items-center justify-center px-8 sm:px-14 py-2.5 rounded-2xl bg-gradient-to-b from-[#FFE66D] via-[#FFD028] to-[#C88E00] border-2 border-[#FFF5C2] shadow-[0_12px_30px_rgba(255,208,40,0.38)] -rotate-1">
              <h1 className="font-arcade text-4xl sm:text-6xl uppercase text-[#1B1100] leading-none tracking-wide">
                RESULTADO FINAL
              </h1>
            </div>
            <p className="text-xs sm:text-sm font-bold text-slate-300 mt-3">
              {result.mode} •{' '}
              {result.winnerMode === 'vote_only'
                ? 'Decidido na Votação da Galera'
                : result.winnerMode === 'hybrid'
                  ? 'Pontuação Técnica + Votação da Galera'
                  : 'Pontuação Técnica Automática'}
            </p>
          </div>

          {champion && (
            <div
              className="text-lg sm:text-2xl font-extrabold text-white"
              data-testid="champion-name"
            >
              Campeão:{' '}
              <span className="text-[#84FF00]">
                {champion.avatar} {champion.nickname}
              </span>{' '}
              ({champion.totalScore} pts
              {result.winnerMode === 'vote_only' ? ` • ${champion.fanVotes} voto(s)` : ''})
            </div>
          )}

          {/* Sculpted 2º | 1º | 3º Golden Pedestals matching collage */}
          {podiumOrder.length >= 2 && (
            <div className="pt-4 grid grid-cols-3 gap-3 sm:gap-5 max-w-2xl mx-auto items-end">
              {podiumOrder.map((p) => {
                const isFirst = p.rank === 1;
                const isSecond = p.rank === 2;
                return (
                  <div key={p.playerId} className="flex flex-col items-center">
                    <div
                      className={`w-16 h-16 sm:w-20 sm:h-20 rounded-full border-2 flex items-center justify-center text-3xl sm:text-5xl -mb-5 relative z-10 shadow-2xl ${
                        isFirst
                          ? 'bg-[#2B2007] border-[#FFD028]'
                          : 'bg-[#182136] border-slate-400/55'
                      }`}
                    >
                      {p.avatar}
                    </div>
                    <div
                      className={`w-full rounded-t-3xl pt-7 pb-5 px-2 sm:px-4 border flex flex-col items-center justify-center shadow-xl ${
                        isFirst
                          ? 'min-h-[180px] bg-gradient-to-b from-[#C79218] via-[#7C5A0D] to-[#2B1F06] border-[#FFD028]'
                          : isSecond
                            ? 'min-h-[144px] bg-gradient-to-b from-[#4A4539] via-[#2B2823] to-[#14161F] border-slate-400/40'
                            : 'min-h-[128px] bg-gradient-to-b from-[#543B21] via-[#312316] to-[#14161F] border-amber-700/50'
                      }`}
                    >
                      <div className="font-display text-3xl font-black text-white leading-none">
                        {p.rank}º
                      </div>
                      <div className="font-bold text-sm sm:text-lg text-white truncate max-w-full mt-1">
                        {p.nickname}
                      </div>
                      <div className="font-display text-xl sm:text-2xl font-black text-[#FFD028] tabular-nums">
                        {result.winnerMode === 'vote_only'
                          ? `${p.fanVotes} voto${p.fanVotes === 1 ? '' : 's'}`
                          : `${p.totalScore} pts`}
                      </div>
                      <div className="text-[11px] font-bold text-slate-200/85 mt-0.5 tabular-nums">
                        R$ {p.totalSpent} gastos
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Primary Share Pill + Replay Actions */}
          <div className="pt-4 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={handleCopyShare}
              data-testid="btn-share-result"
              className="btn-bid-primary px-8 py-3.5 rounded-full font-display text-lg font-black uppercase tracking-wide inline-flex items-center gap-2"
            >
              {copiedShare ? <Check className="w-5 h-5" /> : <Share2 className="w-5 h-5" />}
              {copiedShare ? 'Resultado Copiado!' : 'Compartilhar Resultado'}
            </button>

            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                openWhatsAppShare(buildShareText(result));
              }}
              className="px-5 py-3.5 rounded-full bg-[#15803D] hover:bg-[#16A34A] text-sm font-bold text-white inline-flex items-center gap-2 transition"
            >
              <MessageCircle className="w-4 h-4" />
              WhatsApp
            </button>

            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                downloadResultCardPng(result);
              }}
              className="px-5 py-3.5 rounded-full bg-[#141D31] hover:bg-[#1D2A47] border border-white/15 text-sm font-bold text-white inline-flex items-center gap-2 transition"
            >
              <Download className="w-4 h-4 text-[#FFD028]" />
              Card PNG
            </button>

            {isHost && (
              <button
                type="button"
                onClick={onPlayAgain}
                data-testid="btn-play-again"
                className="px-6 py-3.5 rounded-full bg-[#182136] hover:bg-[#233152] border border-[#84FF00]/55 text-[#84FF00] font-display text-base font-black uppercase inline-flex items-center gap-2 transition"
              >
                <RotateCcw className="w-4 h-4" />
                Jogar Novamente
              </button>
            )}

            <button
              type="button"
              onClick={() => onNavigate('/historico')}
              data-testid="btn-go-history"
              className="px-5 py-3.5 rounded-full bg-[#0B101D] hover:bg-[#141D31] border border-white/12 text-sm font-bold text-slate-200 inline-flex items-center gap-2 transition"
            >
              <History className="w-4 h-4 text-[#FFD028]" />
              Histórico
            </button>
          </div>
        </motion.div>
      </section>

      {/* Widescreen 2-Column PC Breakdown: Destaques (Left 5 cols) + Ranking Completo (Right 7 cols) */}
      <div className="relative z-20 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-5 card-arena rounded-3xl p-5 sm:p-6 space-y-4">
          <h2 className="font-display text-2xl font-black text-white flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-[#FFD028]" />
            Destaques da Partida
          </h2>
          <div className="space-y-3">
            {awardEntries
              .filter((e) => e.data !== null)
              .map(({ key, icon, data }) => (
                <div
                  key={key}
                  data-testid={`award-${key}`}
                  className="rounded-2xl bg-[#090E1A] border border-white/10 p-3.5 flex items-center gap-3"
                >
                  <div className="w-11 h-11 rounded-xl bg-white/6 flex items-center justify-center shrink-0">
                    {icon}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                      {data!.title}
                    </div>
                    <div className="font-bold text-sm text-white truncate">
                      {data!.playerAvatar} {data!.playerName}
                    </div>
                    <div className="text-xs text-[#84FF00] font-bold truncate">
                      {data!.metricLabel} • {data!.subtitle}
                    </div>
                  </div>
                </div>
              ))}
          </div>
        </section>

        <section className="lg:col-span-7 card-arena rounded-3xl p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-2xl font-black text-white flex items-center gap-2">
              <Award className="w-6 h-6 text-[#84FF00]" />
              Ranking & Coleções Completas
            </h2>
            <span className="text-xs text-slate-400">Clique para detalhar combos e itens</span>
          </div>

        <div className="space-y-3">
          {result.finalRankings.map((player) => {
            const expanded = expandedId === player.playerId || player.rank === 1;
            const breakdown = player.latestBreakdown;

            return (
              <div
                key={player.playerId}
                className={`rounded-2xl border overflow-hidden ${
                  player.rank === 1
                    ? 'bg-[#122014] border-[#84FF00]/50'
                    : 'bg-[#0B101D] border-white/10'
                }`}
              >
                <button
                  type="button"
                  onClick={() =>
                    setExpandedId((prev) => (prev === player.playerId ? null : player.playerId))
                  }
                  className="w-full px-4 py-4 flex flex-wrap items-center justify-between gap-3 text-left hover:bg-white/[0.02] transition"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="font-display text-2xl font-black text-[#FFD028] w-8 tabular-nums">
                      {player.rank}º
                    </span>
                    <span className="text-3xl">{player.avatar}</span>
                    <div className="min-w-0">
                      <div className="font-bold text-lg text-white truncate">
                        {player.nickname}
                        {player.playerId === myPlayerId && (
                          <span className="ml-2 text-xs text-slate-400 font-normal">(você)</span>
                        )}
                      </div>
                      <div className="text-xs text-slate-400 tabular-nums">
                        {player.itemsCount} itens • Gastou R$ {player.totalSpent} • Sobrou R${' '}
                        {player.totalRemaining}
                        {player.fanVotes > 0 && ` • ❤️ ${player.fanVotes} voto(s)`}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="text-right">
                      <div className="font-display text-2xl font-black text-[#84FF00] leading-none tabular-nums">
                        {player.totalScore} pts
                      </div>
                      <div className="text-[11px] text-slate-400 tabular-nums">
                        Técnica {player.technicalScore}
                        {player.voteBonus > 0 ? ` + Votos ${player.voteBonus}` : ''}
                      </div>
                    </div>
                    {expanded ? (
                      <ChevronUp className="w-5 h-5 text-slate-400" />
                    ) : (
                      <ChevronDown className="w-5 h-5 text-slate-400" />
                    )}
                  </div>
                </button>

                {expanded && (
                  <div className="px-4 pb-4 pt-2 border-t border-white/8 space-y-3">
                    <div className="flex flex-wrap gap-2 text-xs font-bold tabular-nums">
                      <span className="px-2.5 py-1 rounded-full bg-white/6 text-slate-200">
                        Base itens: +{breakdown.baseScore}
                      </span>
                      {breakdown.synergyBonus > 0 && (
                        <span className="px-2.5 py-1 rounded-full bg-[#132B06] text-[#84FF00]">
                          Combos: +{breakdown.synergyBonus}
                        </span>
                      )}
                      {breakdown.diversityBonus > 0 && (
                        <span className="px-2.5 py-1 rounded-full bg-[#0C2D48] text-[#7DD3FC]">
                          Equilíbrio: +{breakdown.diversityBonus}
                        </span>
                      )}
                      {breakdown.efficiencyBonus > 0 && (
                        <span className="px-2.5 py-1 rounded-full bg-white/6 text-slate-200">
                          Economia: +{breakdown.efficiencyBonus}
                        </span>
                      )}
                      {breakdown.surpriseBonus > 0 && (
                        <span className="px-2.5 py-1 rounded-full bg-[#362706] text-[#FFD028]">
                          Surpresa: +{breakdown.surpriseBonus}
                        </span>
                      )}
                      {breakdown.penaltyTotal > 0 && (
                        <span className="px-2.5 py-1 rounded-full bg-[#3A0E1B] text-[#FF8599]">
                          Ciladas: -{breakdown.penaltyTotal}
                        </span>
                      )}
                      {player.voteBonus > 0 && (
                        <span className="px-2.5 py-1 rounded-full bg-[#3A0E1B] text-[#FB7185]">
                          Votos da Galera: +{player.voteBonus}
                        </span>
                      )}
                    </div>

                    {player.synergiesUnlocked.length > 0 && (
                      <div className="flex flex-wrap gap-2">
                        {player.synergiesUnlocked.map((syn, idx) => (
                          <span
                            key={`${syn.id}-${idx}`}
                            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#132B06] border border-[#84FF00]/45 text-xs font-bold text-[#C5FF87]"
                          >
                            <span>{syn.badgeEmoji}</span>
                            {syn.name} (+{syn.bonusPoints})
                          </span>
                        ))}
                      </div>
                    )}

                    <div className="flex flex-wrap gap-2">
                      {player.allItems.length === 0 ? (
                        <span className="text-xs text-slate-400">Nenhum objeto adquirido.</span>
                      ) : (
                        player.allItems.map((acq) => (
                          <span
                            key={`${acq.item.id}-${acq.wonAt}`}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#141D31] border border-white/10 text-xs font-semibold text-slate-200 tabular-nums"
                          >
                            <span className="text-base">{acq.item.emoji}</span>
                            {acq.item.name}
                            <strong className="text-[#84FF00]">R$ {acq.paidPrice}</strong>
                          </span>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
        </section>
      </div>
    </div>
  );
};

import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Activity,
  Crown,
  Eye,
  Flame,
  Gamepad2,
  Gavel,
  Layers,
  Send,
  ShieldAlert,
  SkipForward,
  Sparkles,
  Zap,
} from 'lucide-react';
import {
  STARTING_BUDGET,
  type PlayerState,
  type ReactionBroadcast,
  type RoomStateSnapshot,
} from '@leilao/shared';
import { ItemArtwork } from '../components/ItemArtwork';
import { CountdownRing } from '../components/CountdownRing';
import { FloatingReactionsOverlay, ReactionBar } from '../components/FloatingReactions';
import { CollectionModal } from '../components/CollectionModal';
import { AntiTediumWidget } from '../components/AntiTediumWidget';
import { soundEngine } from '../utils/soundEngine';

interface AuctionViewProps {
  room: RoomStateSnapshot;
  myPlayerId: string;
  reactions: ReactionBroadcast[];
  onPlaceBid: (amount: number, expectedCurrentBid: number) => void;
  onPassItem: () => void;
  onSkipItem: () => void;
  onSendReaction: (emoji: string, text?: string) => void;
  biddingPending: boolean;
}

export const AuctionView: React.FC<AuctionViewProps> = ({
  room,
  myPlayerId,
  reactions,
  onPlaceBid,
  onPassItem,
  onSkipItem,
  onSendReaction,
  biddingPending,
}) => {
  const [inspectPlayerId, setInspectPlayerId] = useState<string | null>(null);
  const [showAntiTedium, setShowAntiTedium] = useState(false);
  const [customBidInput, setCustomBidInput] = useState<string>('');

  const me = room.players.find((p) => p.id === myPlayerId);
  const activePlayers = useMemo(
    () => room.players.filter((p) => !p.isSpectator),
    [room.players]
  );
  const auction = room.auction;
  const resolution = room.lastResolution;
  const eventBanner = room.eventBanner;

  const isLeader = Boolean(auction && auction.highestBidderId === myPlayerId);
  const isHost = Boolean(me?.isHost);
  const isSpectator = Boolean(me?.isSpectator);
  const passedIds = auction?.passedPlayerIds ?? [];
  const hasPassed = passedIds.includes(myPlayerId);
  const connectedActiveCount = activePlayers.filter((p) => p.connected).length;
  const myBudget = me?.budget ?? 0;
  const currentBid = auction?.currentBid ?? 0;
  const minNextBid = currentBid + 1;

  const baseCanBid =
    room.phase === 'AUCTION_ACTIVE' &&
    Boolean(auction) &&
    !auction?.resolved &&
    !isSpectator &&
    !isLeader &&
    !hasPassed &&
    !biddingPending;

  useEffect(() => {
    setCustomBidInput('');
  }, [auction?.sequenceId]);

  const submitBid = (amount: number) => {
    if (!baseCanBid || !auction) return;
    if (!Number.isInteger(amount) || amount < minNextBid || amount > myBudget) return;
    onPlaceBid(amount, auction.currentBid);
  };

  const handleCustomBidSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseInt(customBidInput, 10);
    if (!Number.isFinite(parsed)) return;
    submitBid(parsed);
    setCustomBidInput('');
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (inspectPlayerId) return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.code === 'Space' && baseCanBid && myBudget >= minNextBid && auction) {
        e.preventDefault();
        onPlaceBid(minNextBid, auction.currentBid);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [baseCanBid, myBudget, minNextBid, auction, inspectPlayerId, onPlaceBid]);

  const inspectedPlayer: PlayerState | null = inspectPlayerId
    ? room.players.find((p) => p.id === inspectPlayerId) ?? null
    : null;

  const parsedCustom = parseInt(customBidInput, 10);
  const customValid =
    baseCanBid &&
    Number.isInteger(parsedCustom) &&
    parsedCustom >= minNextBid &&
    parsedCustom <= myBudget;

  if (room.phase === 'EVENT_BANNER' && eventBanner) {
    const accentClasses =
      eventBanner.accent === 'crimson'
        ? 'border-[#FF3B5C] bg-[#250A14]'
        : eventBanner.accent === 'gold'
          ? 'border-[#FFD028] bg-[#241B05]'
          : eventBanner.accent === 'cyan'
            ? 'border-[#38BDF8] bg-[#0B1E33]'
            : 'border-[#84FF00] bg-[#132B06]';

    return (
      <div className="min-h-[calc(100vh-4.5rem)] flex items-center justify-center px-4 py-10">
        <motion.div
          initial={{ scale: 0.88, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className={`max-w-xl w-full rounded-3xl border-2 p-8 sm:p-10 text-center shadow-2xl ${accentClasses}`}
          data-testid="event-banner"
        >
          <div className="text-7xl mb-4">{eventBanner.emoji}</div>
          <h2 className="font-arcade text-4xl sm:text-5xl uppercase text-white title-arcade-shadow">
            {eventBanner.title}
          </h2>
          <p className="text-base sm:text-lg text-slate-200 mt-3 leading-relaxed">
            {eventBanner.subtitle}
          </p>
        </motion.div>
      </div>
    );
  }

  const quickSteps =
    currentBid === 0
      ? [
          { label: 'R$ 1', sublabel: 'Abrir', amount: 1, primary: true, testId: 'btn-bid-plus-1' },
          { label: 'R$ 5', sublabel: 'Abrir forte', amount: 5, primary: false, testId: 'btn-bid-plus-5' },
          { label: 'R$ 10', sublabel: 'Pressão', amount: 10, primary: false, testId: 'btn-bid-plus-10' },
        ]
      : [
          { label: '+ R$ 1', sublabel: `Vai a R$ ${currentBid + 1}`, amount: currentBid + 1, primary: true, testId: 'btn-bid-plus-1' },
          { label: '+ R$ 5', sublabel: `Vai a R$ ${currentBid + 5}`, amount: currentBid + 5, primary: false, testId: 'btn-bid-plus-5' },
          { label: '+ R$ 10', sublabel: `Vai a R$ ${currentBid + 10}`, amount: currentBid + 10, primary: false, testId: 'btn-bid-plus-10' },
        ];

  return (
    <div
      className="max-w-[1380px] mx-auto px-4 lg:px-6 py-4 lg:py-5 pb-10"
      data-testid="auction-view"
    >
      {/* Top Broadcast Ticker Bar */}
      <div className="mb-4 card-arena rounded-2xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="px-3 py-1 rounded-full bg-[#090E1A] border border-white/12 text-xs font-extrabold text-slate-200 shrink-0">
            Rodada {room.currentRound} de {room.totalRounds}
          </span>
          <span className="text-sm sm:text-base lg:text-lg font-black text-white truncate flex items-center gap-2">
            <span>{room.currentTheme?.icon ?? '🎯'}</span>
            {room.currentTheme?.title ?? 'Leilão ao Vivo'}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {auction?.cashback ? (
            <span className="px-3 py-1 rounded-full bg-[#132B06] border border-[#84FF00]/45 text-xs font-extrabold text-[#84FF00]">
              💸 Cashback R$ {auction.cashback}
            </span>
          ) : null}
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setShowAntiTedium(true);
            }}
            data-testid="btn-open-antitedio"
            className="px-3 py-1 rounded-full bg-[#132B06] hover:bg-[#1D3E0A] border border-[#84FF00]/45 text-xs font-extrabold text-[#84FF00] inline-flex items-center gap-1 transition"
          >
            <Gamepad2 className="w-3.5 h-3.5" />
            Antitédio
          </button>
          {isHost && room.phase === 'AUCTION_ACTIVE' && auction && !auction.resolved && (
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onSkipItem();
              }}
              data-testid="btn-admin-skip"
              title="Avançar este item imediatamente (Admin)"
              className="px-3 py-1 rounded-full bg-white/8 hover:bg-white/15 border border-white/15 text-xs font-bold text-slate-200 inline-flex items-center gap-1 transition"
            >
              <SkipForward className="w-3.5 h-3.5 text-[#FFD028]" />
              Pular (Admin)
            </button>
          )}
          {auction && (
            <span
              className="px-3.5 py-1 rounded-full bg-[#132B06] border border-[#84FF00]/50 text-xs font-black text-[#84FF00] font-mono"
              data-testid="auction-item-counter"
            >
              Item {auction.itemIndex + 1}/{auction.totalItems}
            </span>
          )}
        </div>
      </div>

      {/* Main Widescreen Broadcast Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left/Center Main Auction Stage (8 cols on PC) */}
        <section className="lg:col-span-8 relative pt-4">
          {auction && (
            <>
              {/* Iconic Overlapping Neon-Lime Item Pill straddling top of stage card */}
              <div className="flex justify-center -mb-5 relative z-10 px-4">
                <div className="inline-flex items-center gap-2.5 px-6 sm:px-8 py-2 rounded-full bg-[#84FF00] text-[#071103] shadow-[0_10px_28px_rgba(132,255,0,0.42)] max-w-full">
                  <span className="text-xl sm:text-2xl leading-none shrink-0">
                    {auction.item.emoji}
                  </span>
                  <h2
                    className="font-display text-lg sm:text-2xl xl:text-3xl font-black uppercase tracking-wide leading-none truncate"
                    data-testid="auction-item-name"
                  >
                    {auction.item.name}
                  </h2>
                </div>
              </div>

              <div
                className={`card-studio rounded-[2rem] pt-9 pb-5 px-4 sm:px-6 relative overflow-hidden space-y-5 ${
                  auction.isLightning ? 'border-[#FF3B5C]/70' : ''
                }`}
              >
                {/* Stage Split: Holographic Artwork Left + Price & Timer HUD Right */}
                <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-stretch">
                  <div className="md:col-span-7 flex flex-col gap-3">
                    <ItemArtwork
                      item={auction.item}
                      size="lg"
                      isLightning={auction.isLightning}
                      isSurprise={auction.isSurprise}
                      scoreMultiplier={auction.scoreMultiplier}
                    />
                    <p className="text-sm sm:text-[15px] text-slate-200 leading-snug px-1 font-medium">
                      {auction.item.description}
                    </p>

                    {/* Criteria badges (hidden on Mystery Box) */}
                    {!auction.item.isMysteryMasked &&
                      room.currentTheme &&
                      (() => {
                        const revealedItem = auction.item;
                        return (
                          <div className="flex flex-wrap gap-1.5">
                            {room.currentTheme.criteria
                              .filter((c) => c.key !== 'combinacao')
                              .map((c) => {
                                const score = revealedItem.scores[c.key] ?? 0;
                                return (
                                  <span
                                    key={c.key}
                                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold tabular-nums border ${
                                      score < 0
                                        ? 'bg-[#2B0C17] border-[#FF3B5C]/45 text-[#FF8599]'
                                        : score >= 8
                                          ? 'bg-[#132B06] border-[#84FF00]/45 text-[#C5FF87]'
                                          : 'bg-[#090E1A] border-white/10 text-slate-300'
                                    }`}
                                  >
                                    <span>{c.icon}</span>
                                    {c.label}: {score > 0 ? `+${score}` : score}
                                  </span>
                                );
                              })}
                            {revealedItem.penalty > 0 && (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-extrabold bg-[#3A0E1B] border border-[#FF3B5C]/60 text-[#FF8599]">
                                <ShieldAlert className="w-3.5 h-3.5" />
                                Penalidade -{revealedItem.penalty}
                              </span>
                            )}
                          </div>
                        );
                      })()}
                  </div>

                  {/* Right HUD: Giant Neon Price + Leader Spotlight + Countdown Ring */}
                  <div className="md:col-span-5 rounded-3xl bg-[#090E1A] border border-white/12 p-5 flex flex-col items-center justify-between text-center gap-4 shadow-inner">
                    <div className="w-full space-y-2.5">
                      <div className="text-xs font-extrabold uppercase tracking-widest text-slate-400">
                        {currentBid === 0 ? 'Lance Inicial Livre' : 'Maior Lance Atual'}
                      </div>

                      {auction.highestBidderId ? (
                        <div
                          className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#18233A] border border-[#FFD028]/60 shadow"
                          data-testid="auction-leader"
                        >
                          <span className="text-xl">{auction.highestBidderAvatar}</span>
                          <span className="font-bold text-sm text-white">
                            {auction.highestBidderNickname}
                            {isLeader ? ' (você)' : ''}
                          </span>
                          <Crown className="w-4 h-4 text-[#FFD028]" />
                        </div>
                      ) : (
                        <div className="text-xs font-semibold text-slate-400">
                          Ninguém ofertou ainda — abra o leilão!
                        </div>
                      )}

                      <motion.div
                        key={currentBid}
                        initial={{ scale: 1.18 }}
                        animate={{ scale: 1 }}
                        transition={{ type: 'spring', stiffness: 450, damping: 20 }}
                        data-testid="auction-current-bid"
                        className="font-display text-6xl xl:text-7xl font-black text-[#84FF00] leading-none tabular-nums pt-1 drop-shadow-[0_6px_18px_rgba(132,255,0,0.28)]"
                      >
                        R$ {currentBid === 0 ? '—' : currentBid}
                      </motion.div>

                      {auction.uncontested && currentBid > 0 && (
                        <div className="inline-block px-3 py-1 rounded-full bg-[#FFD028]/20 text-[#FFD028] text-xs font-extrabold uppercase">
                          Ninguém cobre! Martelo descendo...
                        </div>
                      )}
                    </div>

                    <div className="pt-1">
                      <CountdownRing
                        endsAt={auction.endsAt}
                        durationMs={auction.durationMs}
                        paused={room.phase !== 'AUCTION_ACTIVE'}
                        playTicks={room.phase === 'AUCTION_ACTIVE'}
                      />
                    </div>
                  </div>
                </div>

                {/* Arcade Bidding Console: +1 / +5 / +10 + Typed Bid + Reactions */}
                <div className="rounded-3xl bg-[#090E1A] border border-white/12 p-4 space-y-3">
                  {isSpectator ? (
                    <div className="py-3 text-center text-sm font-bold text-slate-300 flex items-center justify-center gap-2">
                      <Eye className="w-5 h-5 text-[#38BDF8]" />
                      Você está assistindo como espectador — mande reações ao vivo!
                    </div>
                  ) : isLeader ? (
                    <div
                      data-testid="btn-place-bid"
                      className="py-4 px-5 rounded-full bg-[#132B06] border-2 border-[#84FF00]/65 text-[#84FF00] font-display text-xl sm:text-2xl font-black uppercase text-center flex items-center justify-center gap-2.5"
                    >
                      <Crown className="w-6 h-6 text-[#FFD028]" />
                      Você está liderando com R$ {currentBid}!
                    </div>
                  ) : hasPassed ? (
                    <div
                      data-testid="passed-banner"
                      className="py-3.5 px-5 rounded-2xl sm:rounded-full bg-[#151D30] border border-white/15 text-slate-200 font-bold text-sm sm:text-base text-center flex flex-wrap items-center justify-center gap-3"
                    >
                      <span className="inline-flex items-center gap-2">
                        <SkipForward className="w-5 h-5 text-slate-400" />
                        Você passou este item ({passedIds.length}/
                        {Math.max(1, connectedActiveCount - (auction.highestBidderId ? 1 : 0))}{' '}
                        passaram)
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowAntiTedium(true)}
                        className="px-3.5 py-1 rounded-full bg-[#132B06] border border-[#84FF00]/55 text-xs font-extrabold text-[#84FF00] inline-flex items-center gap-1"
                      >
                        <Gamepad2 className="w-3.5 h-3.5" />
                        Jogar Antitédio
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="grid grid-cols-3 gap-2.5">
                        {quickSteps.map((step) => {
                          const disabled = !baseCanBid || myBudget < step.amount;
                          return (
                            <button
                              key={step.label}
                              type="button"
                              disabled={disabled}
                              onClick={() => submitBid(step.amount)}
                              data-testid={step.primary ? 'btn-place-bid' : step.testId}
                              className={`py-3 sm:py-3.5 px-2 sm:px-4 rounded-2xl sm:rounded-full font-display font-black uppercase flex flex-col items-center justify-center leading-tight ${
                                step.primary ? 'btn-bid-primary' : 'btn-bid-step'
                              }`}
                            >
                              <span className="text-base sm:text-2xl whitespace-nowrap inline-flex items-center gap-1.5">
                                {step.primary &&
                                  (auction.isLightning ? (
                                    <Zap className="w-4 h-4 sm:w-5 sm:h-5 fill-current shrink-0" />
                                  ) : (
                                    <Gavel className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
                                  ))}
                                {step.label}
                              </span>
                              <span
                                className={`text-[10px] sm:text-xs font-bold tabular-nums whitespace-nowrap ${
                                  step.primary ? 'text-[#071103]/85' : 'text-slate-400'
                                }`}
                              >
                                {step.sublabel}
                              </span>
                            </button>
                          );
                        })}
                      </div>

                      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 pt-0.5">
                        <form
                          onSubmit={handleCustomBidSubmit}
                          className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 flex-1"
                        >
                          <div className="relative flex-1">
                            <span className="absolute left-4 top-1/2 -translate-y-1/2 text-sm font-extrabold text-[#84FF00]">
                              R$
                            </span>
                            <input
                              type="number"
                              inputMode="numeric"
                              min={minNextBid}
                              max={myBudget}
                              step={1}
                              disabled={!baseCanBid || myBudget < minNextBid}
                              value={customBidInput}
                              onChange={(e) => setCustomBidInput(e.target.value)}
                              data-testid="input-custom-bid"
                              placeholder={
                                currentBid === 0
                                  ? `Lance inicial (R$ 1–${myBudget})`
                                  : `Outro valor (R$ ${minNextBid}–${myBudget})`
                              }
                              className="w-full pl-11 pr-4 py-2.5 rounded-2xl sm:rounded-full bg-[#121A2D] border border-white/15 text-white font-bold text-sm placeholder:text-slate-500 focus:border-[#84FF00] focus:outline-none tabular-nums"
                            />
                          </div>
                          <button
                            type="submit"
                            disabled={!customValid}
                            data-testid="btn-submit-custom-bid"
                            className="px-5 py-2.5 rounded-2xl sm:rounded-full bg-[#1C2C14] hover:bg-[#263E1B] disabled:opacity-40 border border-[#84FF00]/60 text-[#84FF00] font-display text-sm font-black uppercase tracking-wide inline-flex items-center justify-center gap-1.5 transition shrink-0"
                          >
                            <Send className="w-4 h-4" />
                            {currentBid === 0 ? 'Abrir Lance' : 'Cobrir'}
                          </button>
                        </form>

                        <button
                          type="button"
                          disabled={room.phase !== 'AUCTION_ACTIVE' || auction.resolved}
                          onClick={() => {
                            soundEngine.playClick();
                            onPassItem();
                          }}
                          data-testid="btn-pass-item"
                          className="px-5 py-2.5 rounded-2xl sm:rounded-full bg-[#1A2133] hover:bg-[#27314A] disabled:opacity-40 border border-white/18 text-slate-200 hover:text-white font-display text-sm font-black uppercase tracking-wide inline-flex items-center justify-center gap-1.5 transition shrink-0"
                        >
                          <SkipForward className="w-4 h-4 text-slate-300" />
                          Passar Item
                          {passedIds.length > 0 && (
                            <span className="ml-0.5 px-1.5 py-0.5 rounded-full bg-white/10 text-[11px] font-bold tabular-nums">
                              {passedIds.length}
                            </span>
                          )}
                        </button>

                        <div className="flex justify-center sm:justify-end">
                          <ReactionBar
                            onSend={(emoji) => {
                              soundEngine.playClick();
                              onSendReaction(emoji);
                            }}
                          />
                        </div>
                      </div>
                    </>
                  )}
                </div>

                {/* Mobile/Tablet compact player chips (Desktop uses rich right sidebar) */}
                <div className="lg:hidden space-y-3">
                  {auction.bidHistory.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      {[...auction.bidHistory]
                        .reverse()
                        .slice(0, 4)
                        .map((b) => (
                          <span
                            key={`${b.playerId}-${b.amount}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/6 text-xs font-semibold text-slate-300 tabular-nums"
                          >
                            <span>{b.avatar}</span>
                            <span>{b.nickname}</span>
                            <strong className="text-[#84FF00]">R$ {b.amount}</strong>
                          </span>
                        ))}
                    </div>
                  )}

                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                    {activePlayers.map((p) => {
                      const leading = auction.highestBidderId === p.id;
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => setInspectPlayerId(p.id)}
                          className={`rounded-2xl py-2.5 px-2 border text-center relative transition ${
                            leading
                              ? 'bg-[#1D253B] border-[#FFD028]'
                              : 'bg-[#090E1A] border-white/10'
                          }`}
                        >
                          {leading && (
                            <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 text-sm">
                              👑
                            </span>
                          )}
                          <div className="text-2xl leading-none">{p.avatar}</div>
                          <div className="text-[11px] font-bold text-slate-200 truncate mt-1">
                            {p.nickname}
                          </div>
                          <div
                            className="text-xs font-black text-[#84FF00] tabular-nums"
                            data-testid={`player-budget-${p.nickname}`}
                          >
                            R$ {p.budget}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Sold / Mystery Reveal / No-Bid Overlay */}
                <AnimatePresence>
                  {room.phase === 'AUCTION_SOLD' && resolution && (
                    <motion.div
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className="absolute inset-0 z-20 bg-[#070B14]/96 backdrop-blur-md flex items-center justify-center p-6"
                      data-testid="auction-resolution-overlay"
                    >
                      <motion.div
                        initial={{ scale: 0.85, y: 20 }}
                        animate={{ scale: 1, y: 0 }}
                        transition={{ type: 'spring', stiffness: 320, damping: 24 }}
                        className="max-w-md w-full text-center space-y-4"
                      >
                        {resolution.sold ? (
                          <>
                            <div className="inline-flex items-center gap-2 px-5 py-1.5 rounded-full bg-[#84FF00] text-[#071103] text-xs font-black uppercase tracking-wider shadow-lg">
                              <Gavel className="w-4 h-4" />
                              {resolution.wasMystery ? 'Caixa Misteriosa Revelada!' : 'Vendido!'}
                            </div>

                            <div className="text-8xl leading-none drop-shadow-[0_12px_20px_rgba(0,0,0,0.75)]">
                              {resolution.item.emoji}
                            </div>

                            <h3 className="font-arcade text-4xl sm:text-5xl uppercase text-white leading-tight title-arcade-shadow">
                              {resolution.item.name}
                            </h3>

                            {resolution.wasMystery && (
                              <p className="text-sm text-slate-300">{resolution.item.description}</p>
                            )}

                            <div className="rounded-2xl bg-[#121A2D] border-2 border-[#FFD028]/70 px-5 py-4 inline-flex items-center gap-3.5 shadow-xl">
                              <span className="text-4xl">{resolution.winnerAvatar}</span>
                              <div className="text-left">
                                <div className="text-xs font-extrabold uppercase text-[#FFD028]">
                                  Arrematado por
                                </div>
                                <div className="font-display text-2xl font-black text-white">
                                  {resolution.winnerNickname} •{' '}
                                  <span className="text-[#84FF00]">R$ {resolution.finalPrice}</span>
                                </div>
                              </div>
                            </div>

                            <div className="flex flex-wrap justify-center gap-2">
                              {resolution.cashbackApplied > 0 && (
                                <span className="px-3 py-1 rounded-full bg-[#132B06] text-[#84FF00] text-xs font-bold">
                                  💸 Cashback de +R$ {resolution.cashbackApplied}!
                                </span>
                              )}
                              {resolution.surpriseBonus > 0 && (
                                <span className="px-3 py-1 rounded-full bg-[#362706] text-[#FFD028] text-xs font-bold inline-flex items-center gap-1">
                                  <Sparkles className="w-3.5 h-3.5" />
                                  Achado do Dia: +{resolution.surpriseBonus} pts!
                                </span>
                              )}
                              {resolution.item.rarity === 'cilada' && (
                                <span className="px-3 py-1 rounded-full bg-[#3A0E1B] text-[#FF8599] text-xs font-bold">
                                  🤡 CILADA! -{resolution.item.penalty} pts na apuração!
                                </span>
                              )}
                            </div>
                          </>
                        ) : (
                          <>
                            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/10 text-xs font-extrabold uppercase tracking-wider text-slate-300">
                              Ninguém deu lance
                            </div>
                            <div className="text-7xl opacity-60">{resolution.item.emoji}</div>
                            <h3 className="font-arcade text-4xl uppercase text-slate-200">
                              {resolution.item.name} encalhou!
                            </h3>
                            <p className="text-sm text-slate-400">
                              Objeto retirado sem vencedor. Próximo item chegando...
                            </p>
                          </>
                        )}
                      </motion.div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </>
          )}
        </section>

        {/* Right Arena Sidebar (PC Broadcast Standings + Live Bid Feed) */}
        <aside className="lg:col-span-4 space-y-4 lg:pt-4">
          {/* Card 1: Mesa ao Vivo with visual Budget Progress Bars */}
          <div className="card-arena rounded-3xl p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-black uppercase tracking-wide text-white flex items-center gap-2">
                <Flame className="w-5 h-5 text-[#FFD028]" />
                Mesa ao Vivo
              </h3>
              <span className="text-[11px] font-semibold text-slate-400">Clique p/ coleção</span>
            </div>

            <div className="space-y-2.5 max-h-[360px] overflow-y-auto pr-1">
              {activePlayers.map((p) => {
                const leading = auction?.highestBidderId === p.id;
                const playerPassed = passedIds.includes(p.id);
                const isMe = p.id === myPlayerId;
                const budgetPct = Math.max(0, Math.min(100, (p.budget / STARTING_BUDGET) * 100));

                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setInspectPlayerId(p.id)}
                    data-testid={`player-card-${p.nickname}`}
                    className={`w-full text-left rounded-2xl p-3 border transition ${
                      leading
                        ? 'bg-[#1A243E] border-[#FFD028]/75 shadow-md'
                        : playerPassed
                          ? 'bg-[#090E1A]/70 border-white/8 opacity-65'
                          : isMe
                            ? 'bg-[#122214] border-[#84FF00]/45'
                            : 'bg-[#090E1A] border-white/10 hover:bg-[#141D31]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className={`w-10 h-10 rounded-full flex items-center justify-center text-xl shrink-0 border ${
                            leading
                              ? 'bg-[#2B2007] border-[#FFD028]'
                              : 'bg-[#162138] border-white/12'
                          }`}
                        >
                          {p.avatar}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="font-bold text-sm text-white truncate">
                              {p.nickname}
                            </span>
                            {leading && <Crown className="w-3.5 h-3.5 text-[#FFD028] shrink-0" />}
                            {playerPassed && (
                              <span className="px-1.5 py-0.5 rounded bg-white/10 text-[10px] font-bold uppercase text-slate-300 shrink-0">
                                Passou
                              </span>
                            )}
                            {!p.connected && (
                              <span className="text-[10px] text-[#FF8599] font-bold">offline</span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-400 flex items-center gap-1">
                            <Layers className="w-3 h-3" />
                            {p.collection.length}{' '}
                            {p.collection.length === 1 ? 'objeto' : 'objetos'}
                          </div>
                        </div>
                      </div>

                      <div className="font-display text-xl font-black text-[#84FF00] tabular-nums shrink-0">
                        R$ {p.budget}
                      </div>
                    </div>

                    {/* Visual Budget Meter */}
                    <div className="mt-2 h-1.5 w-full rounded-full bg-white/8 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${budgetPct}%`,
                          backgroundColor: leading ? '#FFD028' : '#84FF00',
                        }}
                      />
                    </div>

                    {p.collection.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1">
                        {p.collection.map((acq) => (
                          <span
                            key={`${acq.item.id}-${acq.wonAt}`}
                            title={`${acq.item.name} (R$ ${acq.paidPrice})`}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/6 text-xs"
                          >
                            <span>{acq.item.emoji}</span>
                            <span className="text-[10px] text-slate-300 tabular-nums">
                              R${acq.paidPrice}
                            </span>
                          </span>
                        ))}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Card 2: Live Bid Ticker Feed (Desktop PC Broadcast feel!) */}
          <div className="hidden lg:block card-arena rounded-3xl p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-black uppercase tracking-wide text-white flex items-center gap-2">
                <Activity className="w-4 h-4 text-[#84FF00]" />
                Lances ao Vivo
              </h3>
              <span className="text-[11px] font-mono text-slate-400">
                [Espaço] = +R$ 1
              </span>
            </div>

            {auction && auction.bidHistory.length > 0 ? (
              <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
                {[...auction.bidHistory]
                  .reverse()
                  .slice(0, 8)
                  .map((b, idx) => (
                    <div
                      key={`${b.playerId}-${b.amount}`}
                      className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs ${
                        idx === 0
                          ? 'bg-[#132B06]/90 border border-[#84FF00]/40 text-white'
                          : 'bg-[#090E1A] text-slate-300'
                      }`}
                    >
                      <span className="flex items-center gap-2 min-w-0 font-bold">
                        <span className="text-base leading-none">{b.avatar}</span>
                        <span className="truncate">{b.nickname}</span>
                      </span>
                      <span className="font-display text-sm font-black text-[#84FF00] tabular-nums shrink-0">
                        R$ {b.amount}
                      </span>
                    </div>
                  ))}
              </div>
            ) : (
              <div className="rounded-xl bg-[#090E1A] border border-dashed border-white/10 py-5 px-3 text-center text-xs text-slate-400">
                Aguardando o primeiro lance da mesa...
              </div>
            )}
          </div>
        </aside>
      </div>

      <FloatingReactionsOverlay reactions={reactions} />

      <AnimatePresence>
        {inspectedPlayer && (
          <CollectionModal
            player={inspectedPlayer}
            theme={room.currentTheme}
            isOwnCollection={inspectedPlayer.id === myPlayerId}
            onClose={() => setInspectPlayerId(null)}
          />
        )}
      </AnimatePresence>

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

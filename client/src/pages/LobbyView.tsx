import React, { useEffect, useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import {
  Check,
  Copy,
  Eye,
  Gamepad2,
  Lock,
  LogOut,
  MessageCircle,
  Play,
  Scale,
  Settings2,
  Shuffle,
  Sparkles,
  UserMinus,
  Users,
  Zap,
} from 'lucide-react';
import type {
  ReactionBroadcast,
  RoomSettings,
  RoomStateSnapshot,
  ThemeSummary,
  WinnerMode,
} from '@leilao/shared';
import { apiListThemes } from '../services/api';
import { AntiTediumWidget } from '../components/AntiTediumWidget';
import { FloatingReactionsOverlay } from '../components/FloatingReactions';
import { soundEngine } from '../utils/soundEngine';

interface LobbyViewProps {
  room: RoomStateSnapshot;
  myPlayerId: string;
  reactions: ReactionBroadcast[];
  onUpdateSettings: (settings: Partial<RoomSettings>) => void;
  onStartGame: () => void;
  onToggleSpectator: () => void;
  onKickPlayer: (targetId: string) => void;
  onLeave: () => void;
  onSendReaction: (emoji: string, text?: string) => void;
  starting: boolean;
}

const WINNER_MODE_OPTIONS: Array<{
  id: WinnerMode;
  title: string;
  desc: string;
  badge: string;
}> = [
  {
    id: 'hybrid',
    title: 'Misto (Pontos + Voto)',
    desc: 'Critérios + combos + voto da galera (+15 pts cada)',
    badge: 'Padrão',
  },
  {
    id: 'vote_only',
    title: 'Voto da Galera (100%)',
    desc: 'Vocês votam entre si quem montou a melhor coleção!',
    badge: 'Resenha',
  },
  {
    id: 'auto',
    title: 'Automático (Juiz)',
    desc: 'Só pontuação técnica por critérios e combos, sem votação',
    badge: 'Rápido',
  },
];

export const LobbyView: React.FC<LobbyViewProps> = ({
  room,
  myPlayerId,
  reactions,
  onUpdateSettings,
  onStartGame,
  onToggleSpectator,
  onKickPlayer,
  onLeave,
  onSendReaction,
  starting,
}) => {
  const [themes, setThemes] = useState<ThemeSummary[]>([]);
  const [copiedType, setCopiedType] = useState<'code' | 'link' | null>(null);
  const [showAntiTedium, setShowAntiTedium] = useState(false);

  useEffect(() => {
    apiListThemes()
      .then(setThemes)
      .catch(() => {});
  }, []);

  const me = room.players.find((p) => p.id === myPlayerId);
  const isHost = Boolean(me?.isHost);
  const activePlayers = room.players.filter((p) => !p.isSpectator);
  const spectators = room.players.filter((p) => p.isSpectator);
  const connectedActiveCount = activePlayers.filter((p) => p.connected).length;
  const canStart = isHost && connectedActiveCount >= 2 && !starting;

  const inviteUrl = `${window.location.origin}/sala/${room.roomCode}`;

  const copyToClipboard = async (text: string, type: 'code' | 'link') => {
    soundEngine.playClick();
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
    setCopiedType(type);
    setTimeout(() => setCopiedType(null), 2000);
  };

  const handleWhatsAppInvite = () => {
    soundEngine.playClick();
    const msg = `🔨 BORA PRO LEILÃO DA RESENHA!\nVocê começa com R$ 100 fictícios para montar a melhor coleção.\n\nCódigo da sala: *#${room.roomCode}*\nEntre direto pelo link: ${inviteUrl}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');
  };

  const maxManualThemes = room.settings.mode === 'MD3' ? 3 : 1;

  const toggleThemeChoice = (themeId: string) => {
    if (!isHost) return;
    soundEngine.playClick();
    const current = room.settings.selectedThemeIds;
    if (current.includes(themeId)) {
      onUpdateSettings({ selectedThemeIds: current.filter((id) => id !== themeId) });
    } else if (maxManualThemes === 1) {
      onUpdateSettings({ selectedThemeIds: [themeId] });
    } else {
      const next = [...current, themeId].slice(-maxManualThemes);
      onUpdateSettings({ selectedThemeIds: next });
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 lg:px-6 py-6 lg:py-8 space-y-6">
      {/* Top Room Pill Bar */}
      <div className="card-arena rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => copyToClipboard(room.roomCode, 'code')}
            className="px-4 py-2 rounded-full bg-[#090E1A] border border-white/15 inline-flex items-center gap-2 text-sm font-extrabold text-white hover:border-[#84FF00]/60 transition"
          >
            <span>Sala #{room.roomCode}</span>
            {copiedType === 'code' ? (
              <Check className="w-4 h-4 text-[#84FF00]" />
            ) : (
              <Copy className="w-3.5 h-3.5 text-slate-400" />
            )}
          </button>

          <span className="px-3.5 py-2 rounded-full bg-[#132B06] border border-[#84FF00]/45 text-xs font-extrabold text-[#84FF00] inline-flex items-center gap-1.5">
            <Lock className="w-3.5 h-3.5" />
            Privada
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setShowAntiTedium(true);
            }}
            data-testid="btn-open-antitedio"
            className="px-4 py-2 rounded-full bg-[#132B06] hover:bg-[#1D3E0A] border border-[#84FF00]/55 text-xs sm:text-sm font-extrabold text-[#84FF00] inline-flex items-center gap-1.5 transition"
          >
            <Gamepad2 className="w-4 h-4" />
            Antitédio
          </button>

          <button
            type="button"
            onClick={() => copyToClipboard(inviteUrl, 'link')}
            className="px-4 py-2 rounded-full bg-[#162138] hover:bg-[#203052] border border-white/12 text-xs sm:text-sm font-bold text-white inline-flex items-center gap-1.5 transition"
          >
            {copiedType === 'link' ? (
              <Check className="w-4 h-4 text-[#84FF00]" />
            ) : (
              <Copy className="w-4 h-4 text-[#84FF00]" />
            )}
            {copiedType === 'link' ? 'Link copiado!' : 'Copiar Link'}
          </button>

          <button
            type="button"
            onClick={handleWhatsAppInvite}
            className="px-4 py-2 rounded-full bg-[#15803D] hover:bg-[#16A34A] text-xs sm:text-sm font-bold text-white inline-flex items-center gap-1.5 transition shadow"
          >
            <MessageCircle className="w-4 h-4" />
            Convidar no WhatsApp
          </button>

          <button
            type="button"
            onClick={onLeave}
            className="px-3.5 py-2 rounded-full bg-white/5 hover:bg-[#3A0E1B] border border-white/10 text-xs sm:text-sm font-semibold text-slate-300 hover:text-[#FF8599] inline-flex items-center gap-1.5 transition"
          >
            <LogOut className="w-4 h-4" />
            Sair
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: VIP Pass & Players Roster */}
        <section className="lg:col-span-5 card-studio rounded-3xl p-6 space-y-5">
          <div className="text-center space-y-2">
            <h1 className="font-display text-2xl sm:text-3xl font-black text-white">
              Aguardando os jogadores...
            </h1>
            <p className="text-xs sm:text-sm text-slate-400">
              Compartilhe o código ou o link no grupo do WhatsApp!
            </p>
            <button
              type="button"
              onClick={() => copyToClipboard(room.roomCode, 'code')}
              data-testid="lobby-room-code"
              className="mt-2 inline-flex items-center gap-3 px-7 py-3.5 rounded-2xl bg-[#080B13] border-2 border-[#84FF00]/45 hover:border-[#84FF00] transition shadow-[0_0_24px_rgba(132,255,0,0.12)]"
            >
              <span className="font-mono text-3xl sm:text-4xl font-bold tracking-[0.22em] text-white">
                {room.roomCode}
              </span>
              {copiedType === 'code' ? (
                <Check className="w-5 h-5 text-[#84FF00]" />
              ) : (
                <Copy className="w-5 h-5 text-slate-400" />
              )}
            </button>
          </div>

          <div
            className={
              activePlayers.length > 6
                ? 'grid grid-cols-1 sm:grid-cols-2 gap-2'
                : 'divide-y divide-white/8'
            }
          >
            {activePlayers.map((p) => (
              <div
                key={p.id}
                data-testid={`lobby-player-${p.nickname}`}
                className={`flex items-center justify-between gap-2.5 ${
                  activePlayers.length > 6
                    ? 'p-2.5 rounded-2xl bg-[#090E1A] border border-white/8'
                    : 'py-3'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-11 h-11 rounded-full bg-[#182136] border-2 border-white/15 flex items-center justify-center text-2xl shrink-0">
                    {p.avatar}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-white truncate">
                        {p.nickname}
                        {p.id === myPlayerId && (
                          <span className="text-xs text-slate-400 font-normal ml-1">(você)</span>
                        )}
                      </span>
                      {p.isHost && (
                        <span className="px-2 py-0.5 rounded-md bg-[#132B06] border border-[#84FF00]/50 text-[10px] font-extrabold uppercase text-[#84FF00]">
                          Admin
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-400">
                      {p.connected ? 'Pronto • R$ 100' : 'Reconectando...'}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {isHost && p.id !== myPlayerId && (
                    <button
                      type="button"
                      onClick={() => onKickPlayer(p.id)}
                      className="p-1.5 rounded-full text-slate-400 hover:text-[#FF3B5C] hover:bg-white/5 transition"
                      title={`Remover ${p.nickname}`}
                    >
                      <UserMinus className="w-4 h-4" />
                    </button>
                  )}
                  <span
                    className={`w-7 h-7 rounded-full flex items-center justify-center ${
                      p.connected
                        ? 'bg-[#84FF00] text-[#071103]'
                        : 'bg-slate-700 text-slate-300'
                    }`}
                  >
                    <Check className="w-4 h-4 stroke-[3]" />
                  </span>
                </div>
              </div>
            ))}
          </div>

          {spectators.length > 0 && (
            <div className="pt-2 border-t border-white/8">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2 flex items-center gap-1.5">
                <Eye className="w-3.5 h-3.5 text-[#38BDF8]" />
                Arquibancada / Espectadores ({spectators.length})
              </div>
              <div className="flex flex-wrap gap-2">
                {spectators.map((s) => (
                  <span
                    key={s.id}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#080B13] border border-white/10 text-xs font-semibold text-slate-300"
                  >
                    <span>{s.avatar}</span>
                    {s.nickname}
                  </span>
                ))}
              </div>
            </div>
          )}

          <div className="pt-2 space-y-3">
            <button
              type="button"
              onClick={onToggleSpectator}
              className="w-full py-2.5 rounded-full bg-white/5 hover:bg-white/10 text-xs font-bold text-slate-300 inline-flex items-center justify-center gap-1.5 transition"
            >
              <Eye className="w-3.5 h-3.5 text-[#38BDF8]" />
              {me?.isSpectator ? 'Entrar como Jogador' : 'Ir para Arquibancada (Espectador)'}
            </button>

            <div className="flex items-center gap-3">
              <div className="px-4 py-3.5 rounded-full bg-[#080B13] border border-white/12 inline-flex items-center gap-2 font-bold text-sm text-white shrink-0 tabular-nums">
                <Users className="w-4 h-4 text-[#84FF00]" />
                {activePlayers.length} / 12
              </div>

              {isHost ? (
                <button
                  type="button"
                  disabled={!canStart}
                  onClick={onStartGame}
                  data-testid="btn-start-game"
                  className="flex-1 btn-bid-primary py-3.5 px-5 rounded-full font-display text-xl font-black uppercase tracking-wide inline-flex items-center justify-center gap-2"
                >
                  {starting
                    ? 'Preparando...'
                    : connectedActiveCount < 2
                      ? 'Falta 2º Jogador'
                      : 'Iniciar Partida'}
                  <Play className="w-5 h-5 fill-current" />
                </button>
              ) : (
                <div className="flex-1 rounded-full bg-[#080B13] border border-white/10 py-3.5 px-4 text-center text-xs font-bold text-slate-300">
                  Aguardando admin iniciar...
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Right: Match Rules Studio Console */}
        <section className="lg:col-span-7 card-arena rounded-3xl p-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-2xl font-black text-white flex items-center gap-2">
              <Settings2 className="w-5 h-5 text-[#84FF00]" />
              Console de Regras
            </h2>
            {isHost ? (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  onUpdateSettings({
                    bidTimerSeconds: 7,
                    itemsPerRound: 10,
                    chaosEnabled: true,
                    winnerMode: 'vote_only',
                    votingEnabled: true,
                  });
                }}
                className="px-3.5 py-1.5 rounded-full bg-[#2B2007] hover:bg-[#3F2E09] border border-[#FFD028]/55 text-xs font-extrabold text-[#FFD028] inline-flex items-center gap-1.5 transition"
              >
                <Zap className="w-3.5 h-3.5 fill-current" />
                Preset Turbo Antitédio
              </button>
            ) : (
              <span className="text-xs font-semibold text-slate-400">
                Configurado pelo admin
              </span>
            )}
          </div>

          <div className="space-y-2.5">
            <div className="text-xs font-extrabold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
              <Scale className="w-4 h-4 text-[#FFD028]" />
              Quem decide quem ganhou o tema?
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {WINNER_MODE_OPTIONS.map((opt) => {
                const selected = room.settings.winnerMode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={!isHost}
                    onClick={() =>
                      onUpdateSettings({
                        winnerMode: opt.id,
                        votingEnabled: opt.id !== 'auto',
                      })
                    }
                    data-testid={`setting-winner-${opt.id}`}
                    className={`p-3.5 rounded-2xl border text-left transition ${
                      selected
                        ? 'bg-[#132B06] border-[#84FF00] text-white'
                        : 'bg-[#090E1A] border-white/10 text-slate-300'
                    } ${isHost ? 'hover:bg-[#172136]' : 'cursor-default'}`}
                  >
                    <div className="flex items-center justify-between gap-1 mb-1">
                      <span
                        className={`text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full ${
                          selected
                            ? 'bg-[#84FF00] text-[#071103]'
                            : 'bg-white/10 text-slate-400'
                        }`}
                      >
                        {opt.badge}
                      </span>
                    </div>
                    <div className="font-bold text-sm leading-tight">{opt.title}</div>
                    <div className="text-[11px] text-slate-400 mt-1 leading-snug">{opt.desc}</div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {(['MD1', 'MD3'] as const).map((m) => (
              <button
                key={m}
                type="button"
                disabled={!isHost}
                onClick={() => onUpdateSettings({ mode: m })}
                data-testid={`setting-mode-${m}`}
                className={`p-3.5 rounded-2xl border text-left transition ${
                  room.settings.mode === m
                    ? 'bg-[#132B06] border-[#84FF00] text-white'
                    : 'bg-[#090E1A] border-white/10 text-slate-300'
                } ${!isHost ? 'cursor-default' : 'hover:bg-[#182136]'}`}
              >
                <div className="font-display text-xl font-black">{m}</div>
                <div className="text-xs text-slate-300">
                  {m === 'MD1' ? '1 rodada • 1 tema' : '3 rodadas • R$ 100 novos/rodada'}
                </div>
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
                Objetos por rodada
              </div>
              <div className="grid grid-cols-5 gap-1.5">
                {([6, 10, 12, 16, 20] as const).map((count) => (
                  <button
                    key={count}
                    type="button"
                    disabled={!isHost}
                    onClick={() => onUpdateSettings({ itemsPerRound: count })}
                    data-testid={`setting-items-${count}`}
                    className={`py-2.5 rounded-xl border font-display text-lg font-bold tabular-nums transition ${
                      room.settings.itemsPerRound === count
                        ? 'bg-[#132B06] border-[#84FF00] text-[#84FF00]'
                        : 'bg-[#090E1A] border-white/10 text-slate-300'
                    }`}
                  >
                    {count}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
                Cronômetro por lance
              </div>
              <div className="grid grid-cols-3 gap-2">
                {([10, 7, 5] as const).map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    disabled={!isHost}
                    onClick={() => onUpdateSettings({ bidTimerSeconds: sec })}
                    data-testid={`setting-timer-${sec}`}
                    className={`py-2.5 rounded-xl border font-display text-lg font-bold tabular-nums transition ${
                      room.settings.bidTimerSeconds === sec
                        ? 'bg-[#132B06] border-[#84FF00] text-[#84FF00]'
                        : 'bg-[#090E1A] border-white/10 text-slate-300'
                    }`}
                  >
                    {sec}s
                  </button>
                ))}
              </div>
            </div>
          </div>

          <button
            type="button"
            disabled={!isHost}
            onClick={() => onUpdateSettings({ chaosEnabled: !room.settings.chaosEnabled })}
            data-testid="setting-toggle-chaos"
            className={`w-full p-3.5 rounded-2xl border flex items-center justify-between gap-3 text-left transition ${
              room.settings.chaosEnabled
                ? 'bg-[#1E192D] border-[#FFD028]/50'
                : 'bg-[#090E1A] border-white/10 opacity-70'
            }`}
          >
            <div className="flex items-center gap-2.5">
              <Sparkles className="w-5 h-5 text-[#FFD028] shrink-0" />
              <div>
                <div className="font-bold text-sm text-white">Caos & Eventos Especiais</div>
                <div className="text-xs text-slate-400">
                  Leilão Relâmpago 5s, Caixa Misteriosa, Rodada 1.5x e Cashback
                </div>
              </div>
            </div>
            <span
              className={`text-xs font-extrabold uppercase px-2.5 py-1 rounded-full ${
                room.settings.chaosEnabled
                  ? 'bg-[#FFD028] text-[#1A1200]'
                  : 'bg-white/10 text-slate-400'
              }`}
            >
              {room.settings.chaosEnabled ? 'ATIVO' : 'OFF'}
            </span>
          </button>

          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Seleção de Temas
              </div>
              <div className="inline-flex rounded-full bg-[#090E1A] border border-white/10 p-1">
                <button
                  type="button"
                  disabled={!isHost}
                  onClick={() => onUpdateSettings({ themeSelection: 'random' })}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-bold inline-flex items-center gap-1.5 transition ${
                    room.settings.themeSelection === 'random'
                      ? 'bg-[#84FF00] text-[#071103]'
                      : 'text-slate-300'
                  }`}
                >
                  <Shuffle className="w-3.5 h-3.5" />
                  Sortear Aleatório
                </button>
                <button
                  type="button"
                  disabled={!isHost}
                  onClick={() => onUpdateSettings({ themeSelection: 'manual' })}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition ${
                    room.settings.themeSelection === 'manual'
                      ? 'bg-[#84FF00] text-[#071103]'
                      : 'text-slate-300'
                  }`}
                >
                  Escolher ({maxManualThemes})
                </button>
              </div>
            </div>

            {room.settings.themeSelection === 'manual' ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2 max-h-56 overflow-y-auto pr-1">
                {themes.map((t) => {
                  const selected = room.settings.selectedThemeIds.includes(t.id);
                  return (
                    <button
                      key={t.id}
                      type="button"
                      disabled={!isHost}
                      onClick={() => toggleThemeChoice(t.id)}
                      className={`px-3 py-2.5 rounded-xl border text-left flex items-center gap-2 transition ${
                        selected
                          ? 'bg-[#132B06] border-[#84FF00] text-white'
                          : 'bg-[#090E1A] border-white/8 text-slate-300 hover:bg-[#182136]'
                      }`}
                    >
                      <span className="text-xl shrink-0">{t.icon}</span>
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-bold truncate">{t.shortTitle}</div>
                        <div className="text-[10px] text-slate-400 truncate">
                          {t.itemCount} objetos
                        </div>
                      </div>
                      {selected && <Check className="w-4 h-4 text-[#84FF00] shrink-0" />}
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="rounded-2xl bg-[#090E1A] border border-white/8 px-4 py-3 text-xs text-slate-300">
                A roleta vai sortear automaticamente entre{' '}
                <strong className="text-[#84FF00]">{themes.length || 25} temas disponíveis</strong>{' '}
                sem repetir na mesma partida.
              </div>
            )}
          </div>
        </section>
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

import React, { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Dice5,
  Eye,
  Grid2x2,
  History,
  Plus,
} from 'lucide-react';
import {
  AVATAR_EMOJIS,
  pickRandomAvatar,
  pickRandomNickname,
  type GameMode,
} from '@leilao/shared';
import { soundEngine } from '../utils/soundEngine';

interface MenuPageProps {
  nickname: string;
  avatar: string;
  onChangeProfile: (nickname: string, avatar: string) => void;
  onCreateRoom: (mode: GameMode) => Promise<void>;
  onJoinRoom: (roomCode: string, asSpectator: boolean) => Promise<void>;
  onNavigate: (path: string) => void;
  loading: boolean;
}

export const MenuPage: React.FC<MenuPageProps> = ({
  nickname,
  avatar,
  onChangeProfile,
  onCreateRoom,
  onJoinRoom,
  onNavigate,
  loading,
}) => {
  const [joinCode, setJoinCode] = useState('');
  const [activePanel, setActivePanel] = useState<'none' | 'create' | 'join' | 'spectator'>('none');
  const [createMode, setCreateMode] = useState<GameMode>('MD1');
  const [error, setError] = useState<string | null>(null);

  const validateNick = (): boolean => {
    if (nickname.trim().length < 2) {
      setError('Digite um apelido com pelo menos 2 letras para jogar.');
      return false;
    }
    setError(null);
    return true;
  };

  const handleCreate = async (modeOverride?: GameMode) => {
    if (!validateNick()) return;
    soundEngine.playClick();
    try {
      await onCreateRoom(modeOverride ?? createMode);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao criar sala.');
    }
  };

  const handleJoin = async (e: React.FormEvent, forceSpectator = false) => {
    e.preventDefault();
    if (!validateNick()) return;
    const cleaned = joinCode.trim().toUpperCase();
    if (cleaned.length < 4) {
      setError('Digite o código da sala (ex: RES48K).');
      return;
    }
    soundEngine.playClick();
    try {
      await onJoinRoom(cleaned, forceSpectator || activePanel === 'spectator');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível entrar na sala.');
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 lg:px-6 py-8 lg:py-12 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-arcade text-4xl sm:text-5xl uppercase text-white leading-none title-arcade-shadow">
            Criar ou Entrar em uma <span className="text-[#84FF00]">Sala</span>
          </h1>
          <p className="text-sm sm:text-base text-slate-300 mt-2">
            Monte seu passaporte de jogador à esquerda e escolha como entrar na mesa.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate('/historico')}
            className="px-4 py-2.5 rounded-full bg-[#131B2E] hover:bg-[#1C2842] border border-white/12 text-xs sm:text-sm font-bold text-slate-200 inline-flex items-center gap-1.5 transition"
          >
            <History className="w-4 h-4 text-[#FFD028]" />
            Histórico
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/temas')}
            className="px-4 py-2.5 rounded-full bg-[#131B2E] hover:bg-[#1C2842] border border-white/12 text-xs sm:text-sm font-bold text-slate-200 inline-flex items-center gap-1.5 transition"
          >
            <BookOpen className="w-4 h-4 text-[#84FF00]" />
            Banco de Temas
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-2xl bg-[#2B0C17] border border-[#FF3B5C]/50 px-4 py-3 text-sm font-semibold text-[#FFD5DC]"
        >
          {error}
        </div>
      )}

      {/* Widescreen 12-Column PC Cockpit */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left 5 cols: Full Player Passport Card with 6x4 Avatar Grid (zero horizontal scroll on PC!) */}
        <section className="lg:col-span-5 card-arena rounded-3xl p-6 flex flex-col justify-between gap-5">
          <div className="space-y-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-2xl font-black text-white">Seu Passaporte</h2>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  onChangeProfile(pickRandomNickname(), pickRandomAvatar());
                }}
                className="px-3.5 py-1.5 rounded-full bg-white/8 hover:bg-white/15 text-xs font-bold text-slate-200 inline-flex items-center gap-1.5 transition"
              >
                <Dice5 className="w-4 h-4 text-[#84FF00]" />
                Sortear
              </button>
            </div>

            {/* Live Player Badge Preview */}
            <div className="rounded-2xl bg-[#090E1A] border border-[#84FF00]/30 p-4 flex items-center gap-4">
              <div className="w-16 h-16 rounded-2xl bg-[#162138] border-2 border-[#84FF00] flex items-center justify-center text-4xl shrink-0 shadow-[0_0_24px_rgba(132,255,0,0.2)]">
                {avatar}
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                  Na mesa como
                </div>
                <div className="font-display text-2xl font-black text-white truncate">
                  {nickname.trim() || 'Seu Apelido'}
                </div>
                <div className="text-xs font-extrabold text-[#84FF00] tabular-nums">
                  Orçamento inicial: R$ 100
                </div>
              </div>
            </div>

            <div>
              <label
                htmlFor="player-nickname"
                className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1.5"
              >
                Apelido
              </label>
              <input
                id="player-nickname"
                data-testid="input-nickname"
                type="text"
                maxLength={20}
                value={nickname}
                onChange={(e) => onChangeProfile(e.target.value, avatar)}
                placeholder="Ex: Thiago, Camila, ReiDoLance"
                className="w-full px-4 py-3 rounded-2xl bg-[#080B13] border border-white/15 text-white placeholder:text-slate-500 font-bold focus:border-[#84FF00] focus:outline-none"
              />
            </div>

            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2.5">
                Escolha seu avatar (24 opções)
              </div>
              <div className="grid grid-cols-6 gap-2">
                {AVATAR_EMOJIS.map((emoji) => {
                  const selected = avatar === emoji;
                  return (
                    <button
                      key={emoji}
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        onChangeProfile(nickname, emoji);
                      }}
                      className={`h-11 rounded-xl text-2xl flex items-center justify-center border transition ${
                        selected
                          ? 'bg-[#132B06] border-[#84FF00] scale-105 shadow-[0_0_16px_rgba(132,255,0,0.25)]'
                          : 'bg-[#090E1A] border-white/10 hover:bg-[#182136] hover:border-white/25'
                      }`}
                      aria-label={`Selecionar avatar ${emoji}`}
                    >
                      {emoji}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* Right 7 cols: Iconic Two Neon Tiles + Spectator Bar matching collage */}
        <div className="lg:col-span-7 flex flex-col justify-between gap-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 flex-1">
            {/* Tile 1: Criar Sala */}
            <div
              className={`card-neon-tile rounded-3xl p-6 flex flex-col justify-between gap-6 ${
                activePanel === 'create' ? 'border-[#84FF00]' : ''
              }`}
            >
              <div className="text-center space-y-2.5 pt-3">
                <div className="w-20 h-20 mx-auto rounded-3xl bg-[#132B06] border border-[#84FF00]/50 flex items-center justify-center text-[#84FF00] shadow-[0_0_28px_rgba(132,255,0,0.18)]">
                  <Plus className="w-11 h-11 stroke-[3]" />
                </div>
                <h2 className="font-display text-3xl font-black text-white">Criar Sala</h2>
                <p className="text-sm text-slate-300">
                  Comece uma nova partida privada e convide pelo WhatsApp
                </p>
              </div>

              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-2.5">
                  {(['MD1', 'MD3'] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => {
                        setCreateMode(m);
                        setActivePanel('create');
                      }}
                      className={`py-2.5 px-3 rounded-2xl border text-center transition ${
                        createMode === m
                          ? 'bg-[#132B06] border-[#84FF00] text-[#84FF00]'
                          : 'bg-[#080B13] border-white/10 text-slate-300 hover:bg-[#182136]'
                      }`}
                    >
                      <div className="font-display text-xl font-black">{m}</div>
                      <div className="text-[11px] text-slate-400">
                        {m === 'MD1' ? '1 rodada' : '3 rodadas'}
                      </div>
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  disabled={loading}
                  onClick={() => handleCreate()}
                  data-testid="btn-create-room"
                  className="w-full btn-bid-primary py-4 rounded-full font-display text-lg font-black uppercase tracking-wide inline-flex items-center justify-center gap-2"
                >
                  {loading ? 'Criando...' : 'Criar Sala Agora'}
                  <ArrowRight className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Tile 2: Entrar com Código */}
            <div
              className={`card-neon-tile rounded-3xl p-6 flex flex-col justify-between gap-6 ${
                activePanel === 'join' ? 'border-[#84FF00]' : ''
              }`}
            >
              <div className="text-center space-y-2.5 pt-3">
                <div className="w-20 h-20 mx-auto rounded-3xl bg-[#132B06] border border-[#84FF00]/50 flex items-center justify-center text-[#84FF00] shadow-[0_0_28px_rgba(132,255,0,0.18)]">
                  <Grid2x2 className="w-10 h-10 stroke-[2.5]" />
                </div>
                <h2 className="font-display text-3xl font-black text-white">Entrar com Código</h2>
                <p className="text-sm text-slate-300">
                  Digite o código de 6 letras enviado pela galera
                </p>
              </div>

              <form onSubmit={(e) => handleJoin(e, false)} className="space-y-3">
                <input
                  type="text"
                  data-testid="input-room-code"
                  maxLength={8}
                  value={joinCode}
                  onFocus={() => setActivePanel('join')}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  placeholder="EX: RES48K"
                  className="w-full px-4 py-3.5 rounded-2xl bg-[#080B13] border border-white/15 font-mono text-2xl font-bold uppercase tracking-[0.22em] text-center text-white placeholder:text-slate-600 focus:border-[#84FF00] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={loading}
                  data-testid="btn-join-room"
                  className="w-full py-4 rounded-full bg-[#19243D] hover:bg-[#233356] border border-[#84FF00]/60 text-[#84FF00] font-display text-lg font-black uppercase tracking-wide transition disabled:opacity-50"
                >
                  Entrar na Mesa
                </button>
              </form>
            </div>
          </div>

          {/* OU Divider + Spectator Pill + Playful Tagline */}
          <div className="space-y-3">
            <div className="flex items-center gap-4 text-xs font-extrabold uppercase tracking-widest text-slate-500">
              <div className="h-px flex-1 bg-white/10" />
              <span>OU</span>
              <div className="h-px flex-1 bg-white/10" />
            </div>

            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setActivePanel((p) => (p === 'spectator' ? 'none' : 'spectator'));
              }}
              className="w-full py-4 px-6 rounded-full bg-[#131B2E] hover:bg-[#1B2742] border border-white/15 text-white font-display text-base font-black uppercase tracking-wider inline-flex items-center justify-center gap-2.5 transition"
            >
              Jogar como Espectador
              <Eye className="w-5 h-5 text-[#38BDF8]" />
            </button>

            {activePanel === 'spectator' && (
              <form
                onSubmit={(e) => handleJoin(e, true)}
                className="card-arena rounded-2xl p-4 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center"
              >
                <input
                  type="text"
                  maxLength={8}
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  placeholder="Código da sala para assistir..."
                  className="flex-1 px-4 py-2.5 rounded-xl bg-[#080B13] border border-white/15 font-mono text-base font-bold uppercase tracking-widest text-white focus:border-[#38BDF8] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={loading}
                  className="px-6 py-2.5 rounded-full bg-[#38BDF8] text-[#051424] font-extrabold text-sm uppercase"
                >
                  Assistir ao Vivo
                </button>
              </form>
            )}

            <p className="text-center font-arcade text-xl text-slate-200 pt-1">
              Reúna a galera e bora jogar! <span className="text-[#84FF00]">👑</span>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

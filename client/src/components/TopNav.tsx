import React from 'react';
import { BookOpen, History, Home, Layers, Volume2, VolumeX, Wifi, WifiOff } from 'lucide-react';
import { BrandLogo } from './BrandLogo';

interface TopNavProps {
  currentPath: string;
  onNavigate: (path: string) => void;
  muted: boolean;
  onToggleMute: () => void;
  connected: boolean;
  roomCode?: string;
  myBudget?: number;
  myItemsCount?: number;
  onOpenMyCollection?: () => void;
}

export const TopNav: React.FC<TopNavProps> = ({
  currentPath,
  onNavigate,
  muted,
  onToggleMute,
  connected,
  roomCode,
  myBudget,
  myItemsCount,
  onOpenMyCollection,
}) => {
  const inRoom = Boolean(roomCode);

  return (
    <header className="sticky top-0 z-30 bg-[#080B13]/88 backdrop-blur-xl border-b border-white/10 relative">
      <div
        className="absolute bottom-0 inset-x-0 h-[1px] pointer-events-none"
        style={{
          background:
            'linear-gradient(90deg, transparent 0%, rgba(132,255,0,0.45) 50%, transparent 100%)',
        }}
      />

      <div className="max-w-7xl mx-auto px-4 lg:px-6 h-16 lg:h-[72px] flex items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="text-left focus-visible:outline-none rounded-xl hover:opacity-95 transition"
            aria-label="Ir para página inicial"
          >
            <BrandLogo size="sm" showText />
          </button>

          {connected && (
            <span className="hidden md:inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#132B06]/80 border border-[#84FF00]/30 text-[11px] font-extrabold uppercase tracking-wider text-[#C5FF87]">
              <span className="w-2 h-2 rounded-full bg-[#84FF00] animate-pulse" />
              Arena Online
            </span>
          )}
        </div>

        <div className="flex items-center gap-2.5">
          {!inRoom && (
            <nav
              className="hidden sm:flex items-center gap-1 p-1 rounded-full bg-[#101625] border border-white/8 mr-1"
              aria-label="Navegação principal"
            >
              <button
                type="button"
                onClick={() => onNavigate('/menu')}
                className={`px-4 py-1.5 rounded-full text-sm font-bold inline-flex items-center gap-1.5 transition ${
                  currentPath === '/menu'
                    ? 'bg-[#84FF00] text-[#071103]'
                    : 'text-slate-300 hover:bg-white/6 hover:text-white'
                }`}
              >
                <Home className="w-4 h-4" />
                Jogar
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/historico')}
                className={`px-4 py-1.5 rounded-full text-sm font-bold inline-flex items-center gap-1.5 transition ${
                  currentPath === '/historico'
                    ? 'bg-[#84FF00] text-[#071103]'
                    : 'text-slate-300 hover:bg-white/6 hover:text-white'
                }`}
              >
                <History className="w-4 h-4" />
                Histórico
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/temas')}
                className={`px-4 py-1.5 rounded-full text-sm font-bold inline-flex items-center gap-1.5 transition ${
                  currentPath === '/temas'
                    ? 'bg-[#84FF00] text-[#071103]'
                    : 'text-slate-300 hover:bg-white/6 hover:text-white'
                }`}
              >
                <BookOpen className="w-4 h-4" />
                Temas
              </button>
            </nav>
          )}

          {inRoom && typeof myBudget === 'number' && (
            <div className="flex items-center gap-2.5">
              <div
                className="px-4 py-1.5 rounded-full bg-[#132B06] border border-[#84FF00]/55 flex items-center gap-2 shadow-sm"
                data-testid="nav-budget"
              >
                <span className="text-base leading-none hidden sm:inline">💵</span>
                <span className="text-[11px] font-extrabold uppercase text-[#C5FF87] hidden md:inline">
                  Saldo
                </span>
                <span className="font-display text-xl font-black text-[#84FF00] leading-none tabular-nums">
                  R$ {myBudget}
                </span>
              </div>

              {onOpenMyCollection && (
                <button
                  type="button"
                  onClick={onOpenMyCollection}
                  data-testid="btn-my-collection"
                  className="px-4 py-2 rounded-full bg-[#162138] hover:bg-[#1F2E4D] border border-white/15 text-sm font-bold text-white inline-flex items-center gap-2 transition"
                >
                  <Layers className="w-4 h-4 text-[#FFD028]" />
                  <span className="hidden sm:inline">Minha Coleção</span>
                  <span className="px-2 py-0.5 rounded-full bg-[#84FF00]/20 text-[#84FF00] text-xs font-black tabular-nums">
                    {myItemsCount ?? 0}
                  </span>
                </button>
              )}
            </div>
          )}

          <span
            title={connected ? 'Conectado em tempo real' : 'Reconectando ao servidor...'}
            className={`w-10 h-10 rounded-full border flex items-center justify-center ${
              connected
                ? 'bg-[#111726] border-white/12 text-[#84FF00]'
                : 'bg-[#3A0E1B] border-[#FF3B5C]/45 text-[#FF3B5C] animate-pulse'
            }`}
          >
            {connected ? <Wifi className="w-4 h-4" /> : <WifiOff className="w-4 h-4" />}
          </span>

          <button
            type="button"
            onClick={onToggleMute}
            className="w-10 h-10 rounded-full bg-[#111726] hover:bg-[#1A243B] border border-white/12 flex items-center justify-center text-slate-200 transition"
            title={muted ? 'Ativar efeitos sonoros' : 'Silenciar efeitos sonoros'}
            aria-label={muted ? 'Ativar efeitos sonoros' : 'Silenciar efeitos sonoros'}
          >
            {muted ? (
              <VolumeX className="w-4 h-4 text-slate-400" />
            ) : (
              <Volume2 className="w-4 h-4 text-[#84FF00]" />
            )}
          </button>
        </div>
      </div>
    </header>
  );
};

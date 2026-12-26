import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  BookOpen,
  Gavel,
  History,
  Play,
  RotateCcw,
  Sparkles,
  Trophy,
  Users,
} from 'lucide-react';
import { HeroGavelStage } from '../components/HeroGavelStage';
import { getLastBrowserRoomSession, type StoredRoomSession } from '../utils/session';
import { apiGetRoomInfo } from '../services/api';

interface HomePageProps {
  onPlay: () => void;
  onNavigate: (path: string) => void;
  onReconnectRoom: (session: StoredRoomSession) => void;
}

const DEMO_TICKS = [
  { item: 'CHURRASQUEIRA', emoji: '🔥', bid: 12, leader: 'Lucas', avatar: '🦈', sec: 8, combo: 'Combo Dominguinho (+18 pts)', step: '+R$ 1' },
  { item: 'CHURRASQUEIRA', emoji: '🔥', bid: 17, leader: 'Camila', avatar: '🦊', sec: 10, combo: 'Saltou +R$ 5 na mesa!', step: '+R$ 5' },
  { item: 'PISCINA INFINITA', emoji: '🏊', bid: 25, leader: 'Thiago', avatar: '🦁', sec: 6, combo: 'Lance inicial digitado!', step: 'Livre' },
  { item: 'CAIXA MISTERIOSA', emoji: '🎁', bid: 14, leader: 'Rafa', avatar: '🐸', sec: 3, combo: 'Lendário ou Cilada?', step: '+R$ 10' },
];

export const HomePage: React.FC<HomePageProps> = ({
  onPlay,
  onNavigate,
  onReconnectRoom,
}) => {
  const [tickIdx, setTickIdx] = useState(0);
  const [reconnectOffer, setReconnectOffer] = useState<StoredRoomSession | null>(null);

  useEffect(() => {
    const id = setInterval(() => {
      setTickIdx((prev) => (prev + 1) % DEMO_TICKS.length);
    }, 2400);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    const saved = getLastBrowserRoomSession();
    if (!saved) return;
    apiGetRoomInfo(saved.roomCode)
      .then((info) => {
        if (info && info.phase !== 'MATCH_RESULTS') {
          setReconnectOffer(saved);
        }
      })
      .catch(() => {});
  }, []);

  const demo = DEMO_TICKS[tickIdx];

  return (
    <div className="relative">
      <div className="max-w-7xl mx-auto px-4 lg:px-6 pt-6 pb-14 lg:pt-10 lg:pb-16">
        {reconnectOffer && (
          <div className="mb-6 rounded-2xl bg-[#132B06]/90 border border-[#84FF00]/55 p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-xl">
            <div className="flex items-center gap-3">
              <RotateCcw className="w-5 h-5 text-[#84FF00] shrink-0" />
              <div>
                <div className="font-bold text-white text-sm">
                  Partida em andamento encontrada na sala #{reconnectOffer.roomCode}
                </div>
                <div className="text-xs text-[#C5FF87]">
                  Volte exatamente de onde parou com seu saldo e coleção intactos.
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onReconnectRoom(reconnectOffer)}
              className="btn-bid-primary px-5 py-2.5 rounded-full font-extrabold text-sm shrink-0"
            >
              Voltar para Sala #{reconnectOffer.roomCode}
            </button>
          </div>
        )}

        {/* Widescreen PC Broadcast Hero Split */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 xl:gap-12 items-center">
          {/* Left Stage: Crown + Chunky Arcade Title + CTA + Gavel/Cash Illustration */}
          <div className="lg:col-span-6 flex flex-col items-center lg:items-start text-center lg:text-left space-y-5">
            <div className="inline-flex flex-col items-center lg:items-start">
              <svg
                width="68"
                height="42"
                viewBox="0 0 64 40"
                fill="none"
                className="mb-1 drop-shadow-[0_6px_18px_rgba(255,208,40,0.48)]"
                aria-hidden="true"
              >
                <path
                  d="M6 34L12 10L25 22L32 4L39 22L52 10L58 34H6Z"
                  fill="#FFD028"
                  stroke="#FFF2B2"
                  strokeWidth="2.5"
                  strokeLinejoin="round"
                />
                <circle cx="12" cy="8" r="3.5" fill="#FFF2B2" />
                <circle cx="32" cy="4" r="4.2" fill="#FFF2B2" />
                <circle cx="52" cy="8" r="3.5" fill="#FFF2B2" />
              </svg>

              <h1 className="font-arcade uppercase leading-[0.86] title-arcade-shadow select-none">
                <span className="block text-5xl sm:text-7xl xl:text-[5.2rem] text-white -rotate-1">
                  LEILÃO DA
                </span>
                <span className="block text-6xl sm:text-8xl xl:text-[6.2rem] text-[#84FF00] -rotate-2 mt-0.5">
                  RESENHA
                </span>
              </h1>
            </div>

            <p className="text-base sm:text-lg xl:text-xl text-slate-200 max-w-xl font-medium leading-relaxed">
              Leilões ao vivo, desafios absurdos e muita zoeira com seus amigos! Comece com{' '}
              <strong className="text-[#84FF00] font-extrabold">R$ 100 fictícios</strong>, dê lances
              de +1, +5, +10 ou valor digitado e vença no voto da galera ou nos combos.
            </p>

            {/* Primary Giant Lime Pill CTA Row */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full sm:w-auto">
              <button
                type="button"
                onClick={onPlay}
                data-testid="home-play-btn"
                className="btn-bid-primary px-11 py-4 rounded-full font-display text-2xl sm:text-3xl font-black uppercase tracking-wide inline-flex items-center justify-center gap-3"
              >
                JOGAR
                <Play className="w-6 h-6 fill-current" />
              </button>

              <button
                type="button"
                onClick={() => onNavigate('/historico')}
                className="px-6 py-4 rounded-full bg-[#131B2E] hover:bg-[#1C2842] border border-white/15 text-slate-100 font-bold text-sm sm:text-base inline-flex items-center justify-center gap-2 transition"
              >
                <History className="w-5 h-5 text-[#FFD028]" />
                Histórico
              </button>

              <button
                type="button"
                onClick={() => onNavigate('/temas')}
                className="px-6 py-4 rounded-full bg-[#131B2E] hover:bg-[#1C2842] border border-white/15 text-slate-100 font-bold text-sm sm:text-base inline-flex items-center justify-center gap-2 transition"
              >
                <BookOpen className="w-5 h-5 text-[#84FF00]" />
                25+ Temas
              </button>
            </div>

            {/* Illustrated Gavel + Cash Stacks + Golden Crown Centerpiece (from collage Panel 1!) */}
            <div className="w-full pt-1">
              <HeroGavelStage />
            </div>
          </div>

          {/* Right Stage: Live Widescreen TV Broadcast Monitor */}
          <div className="lg:col-span-6">
            <div className="card-studio rounded-[2rem] p-5 sm:p-7 relative overflow-hidden">
              {/* Top Broadcast Telemetry */}
              <div className="flex items-center justify-between gap-2 mb-6">
                <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#090E1A] border border-white/12">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#84FF00] animate-pulse" />
                  <span className="text-xs font-extrabold uppercase tracking-wider text-slate-100">
                    Ao Vivo • Melhor Quintal
                  </span>
                </div>
                <span className="px-3.5 py-1.5 rounded-full bg-[#090E1A] border border-white/12 font-mono text-xs font-bold text-[#84FF00]">
                  ⏱ 00:0{demo.sec}
                </span>
              </div>

              {/* Overlapping Lime Item Pill */}
              <div className="flex justify-center -mb-5 relative z-10">
                <span className="px-7 py-2 rounded-full bg-[#84FF00] text-[#071103] font-display text-lg sm:text-xl font-black uppercase tracking-wide shadow-[0_10px_24px_rgba(132,255,0,0.38)]">
                  {demo.item}
                </span>
              </div>

              <motion.div
                key={`${demo.item}-${demo.bid}`}
                initial={{ opacity: 0.78, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.22 }}
                className="rounded-3xl bg-[#090E1A] border border-white/12 pt-9 pb-6 px-5"
              >
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-5 items-center">
                  {/* Spotlight item pedestal */}
                  <div className="sm:col-span-6 h-40 rounded-2xl bg-gradient-to-b from-[#1A2642] via-[#11192C] to-[#080C16] border border-[#84FF00]/25 flex flex-col items-center justify-center relative overflow-hidden">
                    <div
                      className="absolute inset-x-6 bottom-3 h-4 rounded-full blur-md"
                      style={{ background: 'rgba(132, 255, 0, 0.28)' }}
                    />
                    <span className="text-7xl leading-none relative z-10 drop-shadow-[0_12px_16px_rgba(0,0,0,0.7)]">
                      {demo.emoji}
                    </span>
                    <span className="text-[11px] text-[#C5FF87] font-bold mt-2 px-3 py-0.5 rounded-full bg-black/55 relative z-10">
                      {demo.combo}
                    </span>
                  </div>

                  {/* Live price & leader */}
                  <div className="sm:col-span-6 text-center space-y-2">
                    <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
                      Maior Lance Atual
                    </div>
                    <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#162138] border border-[#FFD028]/50 text-sm font-bold text-white">
                      <span className="text-lg">{demo.avatar}</span>
                      <span>{demo.leader}</span>
                      <span className="text-xs text-[#FFD028]">👑</span>
                    </div>
                    <div className="font-display text-6xl font-black text-[#84FF00] leading-none tabular-nums">
                      R$ {demo.bid}
                    </div>
                    <div className="text-[11px] font-bold text-slate-400">
                      Última jogada: <span className="text-white">{demo.step}</span>
                    </div>
                  </div>
                </div>

                {/* Clickable preview bid buttons */}
                <div className="mt-5 grid grid-cols-3 gap-2.5">
                  <button
                    type="button"
                    onClick={onPlay}
                    className="btn-bid-primary py-3 rounded-full font-display text-base font-black uppercase"
                  >
                    + R$ 1
                  </button>
                  <button
                    type="button"
                    onClick={onPlay}
                    className="btn-bid-step py-3 rounded-full font-display text-base font-black uppercase"
                  >
                    + R$ 5
                  </button>
                  <button
                    type="button"
                    onClick={onPlay}
                    className="btn-bid-step py-3 rounded-full font-display text-base font-black uppercase"
                  >
                    + R$ 10
                  </button>
                </div>
              </motion.div>

              {/* Bottom Player Roster Strip */}
              <div className="mt-4 grid grid-cols-4 gap-2.5 text-center">
                {[
                  { name: 'Thiago', avatar: '🦁', cash: 96, crown: true },
                  { name: 'Lucas', avatar: '🦈', cash: 88, crown: false },
                  { name: 'Camila', avatar: '🦊', cash: 100, crown: false },
                  { name: 'Rafa', avatar: '🐸', cash: 97, crown: false },
                ].map((p) => (
                  <div
                    key={p.name}
                    className={`rounded-2xl py-2.5 px-1.5 border relative ${
                      p.crown
                        ? 'bg-[#18223A] border-[#FFD028]/60'
                        : 'bg-[#090E1A] border-white/10'
                    }`}
                  >
                    {p.crown && (
                      <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 text-xs">👑</span>
                    )}
                    <div className="text-2xl leading-none">{p.avatar}</div>
                    <div className="text-xs font-bold text-slate-200 truncate mt-1">{p.name}</div>
                    <div className="text-xs font-black text-[#84FF00] tabular-nums">
                      R$ {p.cash}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Clean 3-Column Feature Strip */}
        <div className="mt-12 pt-8 border-t border-white/10 grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="card-arena rounded-2xl p-5 flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-[#132B06] border border-[#84FF00]/40 flex items-center justify-center shrink-0">
              <Sparkles className="w-5 h-5 text-[#84FF00]" />
            </div>
            <div>
              <div className="font-display text-lg font-black uppercase text-white">
                25 Temas & 500 Objetos
              </div>
              <p className="text-xs sm:text-sm text-slate-400 mt-1 leading-relaxed">
                Do plano de assalto e reality show ao apocalipse zumbi e carro tunado. Dispute
                combos secretos e Caixas Misteriosas.
              </p>
            </div>
          </div>

          <div className="card-arena rounded-2xl p-5 flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-[#2B2007] border border-[#FFD028]/45 flex items-center justify-center shrink-0">
              <Gavel className="w-5 h-5 text-[#FFD028]" />
            </div>
            <div>
              <div className="font-display text-lg font-black uppercase text-white">
                Lances +1, +5, +10 ou Livre
              </div>
              <p className="text-xs sm:text-sm text-slate-400 mt-1 leading-relaxed">
                Digite o lance inicial para intimidar a mesa ou acelere a disputa com cronômetro
                sincronizado no servidor.
              </p>
            </div>
          </div>

          <div className="card-arena rounded-2xl p-5 flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-[#0A253B] border border-[#38BDF8]/45 flex items-center justify-center shrink-0">
              <Trophy className="w-5 h-5 text-[#38BDF8]" />
            </div>
            <div>
              <div className="font-display text-lg font-black uppercase text-white">
                Voto da Galera ou Juiz
              </div>
              <p className="text-xs sm:text-sm text-slate-400 mt-1 leading-relaxed">
                Vocês decidem se o campeão vence 100% na votação entre amigos, nos pontos técnicos
                ou no modo misto!
              </p>
            </div>
          </div>
        </div>

        {/* Bottom quick meta line */}
        <div className="mt-6 flex flex-wrap items-center justify-center gap-x-8 gap-y-2 text-xs font-bold text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <Users className="w-4 h-4 text-[#84FF00]" />2 a 12 jogadores + espectadores
          </span>
          <span>Sem cadastro • Link direto pro WhatsApp</span>
          <span>Reconexão automática em tempo real</span>
        </div>
      </div>
    </div>
  );
};

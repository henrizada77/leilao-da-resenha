import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import type { ThemeDrawState } from '@leilao/shared';
import { CountdownRing } from '../components/CountdownRing';
import { soundEngine } from '../utils/soundEngine';

interface ThemeDrawViewProps {
  draw: ThemeDrawState;
}

export const ThemeDrawView: React.FC<ThemeDrawViewProps> = ({ draw }) => {
  const [locked, setLocked] = useState(false);
  const [displayIdx, setDisplayIdx] = useState(0);

  useEffect(() => {
    setLocked(false);
    let step = 0;
    let timer: ReturnType<typeof setTimeout>;
    const maxSteps = 14;

    const tick = () => {
      step += 1;
      if (step >= maxSteps) {
        setLocked(true);
        soundEngine.playThemeReveal();
        return;
      }
      setDisplayIdx((prev) => (prev + 1) % Math.max(1, draw.candidates.length));
      soundEngine.playRouletteTick();
      timer = setTimeout(tick, 70 + step * 14);
    };

    timer = setTimeout(tick, 80);
    return () => clearTimeout(timer);
  }, [draw.selectedTheme.id, draw.roundNumber, draw.candidates.length]);

  const currentCandidate = locked
    ? draw.selectedTheme
    : draw.candidates[displayIdx] ?? draw.selectedTheme;

  // Split last word in Neon Lime just like the collage ("QUEM MONTA O MELHOR" + "QUINTAL?")
  const words = currentCandidate.title.split(' ');
  const highlightWord = words.pop() ?? '';
  const leadWords = words.join(' ');

  return (
    <div
      className="min-h-[calc(100vh-4rem)] flex items-center justify-center px-4 py-10 relative overflow-hidden"
      data-testid="theme-draw-view"
    >
      {/* Radiant Lime Spotlight Burst matching collage */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 48%, rgba(132, 255, 0, 0.22) 0%, rgba(132, 255, 0, 0.04) 40%, transparent 70%)',
        }}
      />

      <div className="relative z-10 max-w-2xl w-full text-center space-y-6">
        <div className="inline-flex items-center gap-2 px-6 py-2 rounded-full bg-[#84FF00] text-[#071103] font-display text-sm sm:text-base font-black uppercase tracking-wide shadow-lg">
          TEMA DA RODADA {draw.roundNumber}/{draw.totalRounds}:
        </div>

        <motion.div
          key={locked ? 'locked' : displayIdx}
          initial={{ scale: 0.94, opacity: 0.7 }}
          animate={{ scale: locked ? 1.02 : 1, opacity: 1 }}
          transition={{ duration: locked ? 0.32 : 0.08 }}
          className="space-y-6"
        >
          <h1 className="font-arcade uppercase text-4xl sm:text-6xl leading-[0.95] title-arcade-shadow -rotate-1">
            <span className="text-white">{leadWords} </span>
            <span className="text-[#84FF00]">{highlightWord}</span>
          </h1>

          <div className="w-40 h-40 mx-auto rounded-3xl bg-[#111726]/90 border-2 border-[#84FF00]/50 flex items-center justify-center text-8xl shadow-2xl">
            {currentCandidate.icon}
          </div>

          {locked ? (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-4"
            >
              <p className="text-slate-200 text-base max-w-lg mx-auto font-medium">
                {draw.selectedTheme.description}
              </p>

              <div className="flex flex-wrap items-center justify-center gap-2">
                {draw.selectedTheme.criteria.map((c) => (
                  <span
                    key={c.key}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#111726] border border-white/12 text-xs font-bold text-slate-200"
                  >
                    <span>{c.icon}</span>
                    {c.label}
                  </span>
                ))}
              </div>
            </motion.div>
          ) : (
            <p className="text-sm font-bold text-slate-400">
              Girando a roleta de temas da resenha...
            </p>
          )}
        </motion.div>

        <div className="pt-2 flex flex-col items-center gap-2">
          <span className="text-sm font-bold text-slate-300">Preparem seus lances...</span>
          <CountdownRing endsAt={draw.endsAt} durationMs={4000} playTicks={false} />
        </div>
      </div>
    </div>
  );
};

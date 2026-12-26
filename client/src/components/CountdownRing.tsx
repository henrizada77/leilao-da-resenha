import React, { useEffect, useRef, useState } from 'react';
import { getSyncedServerNow } from '../services/socket';
import { soundEngine } from '../utils/soundEngine';

interface CountdownRingProps {
  endsAt: number;
  durationMs: number;
  paused?: boolean;
  playTicks?: boolean;
  compact?: boolean;
}

export const CountdownRing: React.FC<CountdownRingProps> = ({
  endsAt,
  durationMs,
  paused = false,
  playTicks = true,
  compact = false,
}) => {
  const [remainingMs, setRemainingMs] = useState<number>(() =>
    Math.max(0, endsAt - getSyncedServerNow())
  );
  const lastSecondRef = useRef<number>(-1);

  useEffect(() => {
    if (paused) return;
    let rafId = 0;

    const update = () => {
      const rem = Math.max(0, endsAt - getSyncedServerNow());
      setRemainingMs(rem);

      if (playTicks && rem > 0) {
        const sec = Math.ceil(rem / 1000);
        if (sec !== lastSecondRef.current && sec <= 5 && sec >= 1) {
          lastSecondRef.current = sec;
          soundEngine.playTick(sec <= 3);
        }
      }

      if (rem > 0) {
        rafId = requestAnimationFrame(update);
      }
    };

    lastSecondRef.current = -1;
    rafId = requestAnimationFrame(update);
    return () => cancelAnimationFrame(rafId);
  }, [endsAt, paused, playTicks]);

  const progress = durationMs > 0 ? Math.max(0, Math.min(1, remainingMs / durationMs)) : 0;
  const wholeSeconds = Math.ceil(remainingMs / 1000);
  const secondsDisplay = (remainingMs / 1000).toFixed(1);

  const isUrgent = wholeSeconds <= 3 && remainingMs > 0;
  const isWarning = wholeSeconds <= 5 && wholeSeconds > 3;

  const strokeColor = isUrgent ? '#FF3B5C' : isWarning ? '#FFD028' : '#84FF00';
  const textColor = isUrgent
    ? 'text-[#FF3B5C]'
    : isWarning
      ? 'text-[#FFD028]'
      : 'text-[#84FF00]';

  if (compact) {
    return (
      <div className="flex items-center gap-2">
        <div className="w-24 h-2 rounded-full bg-white/10 overflow-hidden">
          <div
            className="h-full rounded-full transition-[background-color] duration-150"
            style={{ width: `${progress * 100}%`, backgroundColor: strokeColor }}
          />
        </div>
        <span className={`font-display text-xl font-black tabular-nums ${textColor}`}>
          00:{String(wholeSeconds).padStart(2, '0')}
        </span>
      </div>
    );
  }

  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - progress);

  return (
    <div
      className={`relative inline-flex items-center justify-center ${
        isUrgent ? 'animate-pulse' : ''
      }`}
      aria-label={`Tempo restante: ${secondsDisplay} segundos`}
    >
      <svg className="w-24 h-24 -rotate-90" viewBox="0 0 92 92">
        <circle
          cx="46"
          cy="46"
          r={radius}
          fill="#0B101D"
          stroke="rgba(255,255,255,0.12)"
          strokeWidth="6.5"
        />
        <circle
          cx="46"
          cy="46"
          r={radius}
          fill="none"
          stroke={strokeColor}
          strokeWidth="6.5"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span
          className={`font-display text-3xl font-black leading-none tabular-nums ${textColor}`}
          data-testid="auction-timer"
        >
          {secondsDisplay}
        </span>
        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
          seg
        </span>
      </div>
    </div>
  );
};

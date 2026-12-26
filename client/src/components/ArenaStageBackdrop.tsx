import React from 'react';

interface ArenaStageBackdropProps {
  mood?: 'lime' | 'gold' | 'urgent';
}

export const ArenaStageBackdrop: React.FC<ArenaStageBackdropProps> = ({ mood = 'lime' }) => {
  const beamColor =
    mood === 'gold'
      ? 'rgba(255, 208, 40, 0.16)'
      : mood === 'urgent'
        ? 'rgba(255, 59, 92, 0.16)'
        : 'rgba(132, 255, 0, 0.14)';

  const secondaryBeam =
    mood === 'gold'
      ? 'rgba(132, 255, 0, 0.07)'
      : 'rgba(56, 189, 248, 0.08)';

  return (
    <div
      className="fixed inset-0 pointer-events-none overflow-hidden z-0 select-none"
      aria-hidden="true"
    >
      {/* Top center stadium volumetric spotlight */}
      <div
        className="absolute -top-32 left-1/2 -translate-x-1/2 w-[1200px] h-[620px] rounded-full blur-3xl transition-colors duration-700"
        style={{
          background: `radial-gradient(ellipse at 50% 25%, ${beamColor} 0%, transparent 70%)`,
        }}
      />

      {/* Side rim spotlights for wide PC monitors (1440px-1920px) */}
      <div
        className="hidden lg:block absolute top-10 -left-48 w-[580px] h-[580px] rounded-full blur-3xl"
        style={{
          background: `radial-gradient(circle, ${secondaryBeam} 0%, transparent 68%)`,
        }}
      />
      <div
        className="hidden lg:block absolute top-16 -right-48 w-[580px] h-[580px] rounded-full blur-3xl"
        style={{
          background: `radial-gradient(circle, ${beamColor} 0%, transparent 68%)`,
        }}
      />

      {/* Subtle watermark game-show pattern (crowns, bills, gavels) inspired by reference collage */}
      <svg className="absolute inset-0 w-full h-full opacity-[0.045]" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <pattern
            id="resenha-watermark"
            width="180"
            height="180"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(-14)"
          >
            {/* Crown outline */}
            <path
              d="M22 46L28 24L40 34L48 18L56 34L68 24L74 46H22Z"
              stroke="#84FF00"
              strokeWidth="2.5"
              fill="none"
              strokeLinejoin="round"
            />
            {/* Cash bill outline */}
            <rect
              x="110"
              y="30"
              width="48"
              height="26"
              rx="5"
              stroke="#84FF00"
              strokeWidth="2.5"
              fill="none"
            />
            <circle cx="134" cy="43" r="6" stroke="#84FF00" strokeWidth="2" fill="none" />
            {/* Gavel outline */}
            <g transform="translate(40 112) rotate(-32)">
              <rect x="0" y="0" width="28" height="14" rx="4" stroke="#FFD028" strokeWidth="2.4" fill="none" />
              <line x1="14" y1="14" x2="14" y2="42" stroke="#FFD028" strokeWidth="2.8" strokeLinecap="round" />
            </g>
            {/* Star spark */}
            <path
              d="M136 116L140 128L152 132L140 136L136 148L132 136L120 132L132 128Z"
              stroke="#84FF00"
              strokeWidth="2"
              fill="none"
            />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#resenha-watermark)" />
      </svg>

      {/* Subtle studio floor perspective grid on wide PC displays */}
      <div
        className="hidden lg:block absolute bottom-0 inset-x-0 h-56 opacity-25"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(132, 255, 0, 0.08) 1px, transparent 1px), linear-gradient(to bottom, rgba(132, 255, 0, 0.08) 1px, transparent 1px)',
          backgroundSize: '64px 48px',
          maskImage: 'linear-gradient(to top, black 0%, transparent 100%)',
          WebkitMaskImage: 'linear-gradient(to top, black 0%, transparent 100%)',
        }}
      />

      {/* Edge vignette */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 85% 85% at 50% 45%, transparent 52%, rgba(4, 6, 12, 0.72) 100%)',
        }}
      />
    </div>
  );
};

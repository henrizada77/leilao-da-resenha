import React from 'react';

export const HeroGavelStage: React.FC = () => {
  return (
    <div className="relative w-full max-w-md mx-auto lg:mx-0 select-none" aria-hidden="true">
      <svg viewBox="0 0 460 155" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-full h-auto drop-shadow-[0_18px_32px_rgba(0,0,0,0.65)]">
        <defs>
          <radialGradient id="stageFloorGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#84FF00" stopOpacity="0.32" />
            <stop offset="65%" stopColor="#84FF00" stopOpacity="0.06" />
            <stop offset="100%" stopColor="#84FF00" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="woodHead" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#E89A3C" />
            <stop offset="50%" stopColor="#B8621B" />
            <stop offset="100%" stopColor="#6E3309" />
          </linearGradient>
          <linearGradient id="goldTrim" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#FFF099" />
            <stop offset="50%" stopColor="#FFD028" />
            <stop offset="100%" stopColor="#B47B00" />
          </linearGradient>
          <linearGradient id="cashTop" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#84FF00" />
            <stop offset="100%" stopColor="#2EA043" />
          </linearGradient>
          <linearGradient id="cashSide" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#1E7A32" />
            <stop offset="100%" stopColor="#0E3B18" />
          </linearGradient>
        </defs>

        {/* Reflective Neon Stage Floor */}
        <ellipse cx="230" cy="132" rx="205" ry="20" fill="url(#stageFloorGlow)" />
        <ellipse cx="230" cy="134" rx="180" ry="6" fill="#060911" fillOpacity="0.7" />

        {/* Wooden Auction Sound Block (Left) */}
        <ellipse cx="115" cy="126" rx="64" ry="12" fill="#5A2807" />
        <rect x="51" y="114" width="128" height="12" fill="#8A4411" />
        <ellipse cx="115" cy="114" rx="64" ry="11" fill="url(#woodHead)" stroke="#FFD028" strokeWidth="1.8" />
        <ellipse cx="115" cy="114" rx="46" ry="7" fill="none" stroke="#FFF099" strokeOpacity="0.45" strokeWidth="1.2" />

        {/* Wooden & Gold Auction Gavel striking */}
        <g transform="translate(82 32) rotate(-28)">
          {/* Handle */}
          <rect x="44" y="42" width="108" height="14" rx="7" fill="url(#woodHead)" stroke="#532305" strokeWidth="1.5" />
          <rect x="136" y="41" width="12" height="16" rx="4" fill="url(#goldTrim)" />
          {/* Gavel Head */}
          <rect x="6" y="16" width="52" height="66" rx="10" fill="url(#woodHead)" stroke="#4B1F04" strokeWidth="1.5" />
          {/* Gold Bands */}
          <rect x="2" y="14" width="60" height="11" rx="5.5" fill="url(#goldTrim)" />
          <rect x="2" y="73" width="60" height="11" rx="5.5" fill="url(#goldTrim)" />
          <rect x="14" y="25" width="8" height="48" rx="4" fill="#FFF2B2" fillOpacity="0.28" />
        </g>

        {/* Impact Neon Sparks */}
        <path d="M168 88L182 78" stroke="#84FF00" strokeWidth="3" strokeLinecap="round" />
        <path d="M174 100L192 98" stroke="#FFD028" strokeWidth="2.5" strokeLinecap="round" />
        <path d="M58 84L44 74" stroke="#84FF00" strokeWidth="2.5" strokeLinecap="round" />

        {/* Stack of R$ 100 Bills #1 (Center-Right) */}
        <g transform="translate(215 62)">
          <rect x="0" y="34" width="96" height="34" rx="5" fill="url(#cashSide)" stroke="#0A2811" strokeWidth="1.5" />
          <line x1="4" y1="44" x2="92" y2="44" stroke="#84FF00" strokeOpacity="0.3" strokeWidth="1.5" />
          <line x1="4" y1="54" x2="92" y2="54" stroke="#84FF00" strokeOpacity="0.3" strokeWidth="1.5" />
          <path d="M0 34L16 14H112L96 34H0Z" fill="url(#cashTop)" stroke="#D9FFAD" strokeWidth="1.5" />
          {/* Golden currency band */}
          <path d="M38 34L54 14H72L56 34H38Z" fill="url(#goldTrim)" />
          <rect x="38" y="34" width="18" height="34" fill="#D49B00" />
          <text x="20" y="29" fill="#07220D" fontSize="11" fontWeight="900" fontFamily="Rubik, sans-serif">R$100</text>
        </g>

        {/* Stack of R$ 100 Bills #2 (Right, slightly forward) */}
        <g transform="translate(282 82)">
          <rect x="0" y="24" width="94" height="26" rx="5" fill="url(#cashSide)" stroke="#0A2811" strokeWidth="1.5" />
          <line x1="4" y1="33" x2="90" y2="33" stroke="#84FF00" strokeOpacity="0.3" strokeWidth="1.5" />
          <path d="M0 24L14 8H108L94 24H0Z" fill="url(#cashTop)" stroke="#D9FFAD" strokeWidth="1.5" />
          <path d="M36 24L50 8H68L54 24H36Z" fill="url(#goldTrim)" />
          <rect x="36" y="24" width="18" height="26" fill="#D49B00" />
        </g>

        {/* Golden Trophy Crown resting atop the right cash stack */}
        <g transform="translate(330 22) rotate(10)">
          <path
            d="M8 58L16 20L34 38L48 10L62 38L80 20L88 58H8Z"
            fill="url(#goldTrim)"
            stroke="#FFF5C2"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <rect x="10" y="56" width="76" height="10" rx="5" fill="#D49B00" stroke="#FFF5C2" strokeWidth="1.5" />
          <circle cx="16" cy="18" r="4.5" fill="#FFF5C2" />
          <circle cx="48" cy="8" r="5.5" fill="#FFF5C2" />
          <circle cx="80" cy="18" r="4.5" fill="#FFF5C2" />
          <circle cx="48" cy="46" r="4.5" fill="#84FF00" />
        </g>
      </svg>
    </div>
  );
};

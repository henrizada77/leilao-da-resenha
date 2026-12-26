import React from 'react';
import { Flame, HelpCircle, ShieldAlert, Sparkles, Star } from 'lucide-react';
import type { ItemRarity, PublicAuctionItem, ThemeItem } from '@leilao/shared';

interface ItemArtworkProps {
  item: PublicAuctionItem | ThemeItem;
  size?: 'sm' | 'md' | 'lg';
  isLightning?: boolean;
  isSurprise?: boolean;
  scoreMultiplier?: number;
}

function hashSeed(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

const RARITY_STYLES: Record<
  ItemRarity,
  {
    label: string;
    bg: string;
    ring: string;
    badgeBg: string;
    badgeText: string;
    accentHex: string;
    spotlightHex: string;
  }
> = {
  comum: {
    label: 'COMUM',
    bg: 'from-[#18243E] via-[#10182B] to-[#080C17]',
    ring: 'border-white/15',
    badgeBg: 'bg-slate-900/90 border-slate-500/40',
    badgeText: 'text-slate-200',
    accentHex: '#84FF00',
    spotlightHex: 'rgba(132, 255, 0, 0.22)',
  },
  raro: {
    label: 'RARO',
    bg: 'from-[#0D2E4D] via-[#0E1E36] to-[#080E1C]',
    ring: 'border-[#38BDF8]/55',
    badgeBg: 'bg-[#0A2942] border-[#38BDF8]/65',
    badgeText: 'text-[#7DD3FC]',
    accentHex: '#38BDF8',
    spotlightHex: 'rgba(56, 189, 248, 0.30)',
  },
  lendario: {
    label: 'LENDÁRIO',
    bg: 'from-[#3D2B07] via-[#1F1A18] to-[#0A0D17]',
    ring: 'border-[#FFD028]/70',
    badgeBg: 'bg-[#3D2A05] border-[#FFD028]/75',
    badgeText: 'text-[#FFE27A]',
    accentHex: '#FFD028',
    spotlightHex: 'rgba(255, 208, 40, 0.34)',
  },
  cilada: {
    label: 'CILADA',
    bg: 'from-[#3C0D1D] via-[#1C101E] to-[#090B14]',
    ring: 'border-[#FF3B5C]/65',
    badgeBg: 'bg-[#3D0D1D] border-[#FF3B5C]/70',
    badgeText: 'text-[#FF95A8]',
    accentHex: '#FF3B5C',
    spotlightHex: 'rgba(255, 59, 92, 0.30)',
  },
  misterioso: {
    label: 'MISTERIOSO',
    bg: 'from-[#1D204D] via-[#111735] to-[#080B18]',
    ring: 'border-[#38BDF8]/65',
    badgeBg: 'bg-[#172554] border-[#38BDF8]/70',
    badgeText: 'text-[#7DD3FC]',
    accentHex: '#38BDF8',
    spotlightHex: 'rgba(56, 189, 248, 0.32)',
  },
};

export const ItemArtwork: React.FC<ItemArtworkProps> = ({
  item,
  size = 'lg',
  isLightning = false,
  isSurprise = false,
  scoreMultiplier = 1,
}) => {
  const rarity: ItemRarity = item.rarity;
  const style = RARITY_STYLES[rarity] ?? RARITY_STYLES.comum;
  const seedNum = hashSeed(item.artSeed || item.id);
  const isMystery = 'isMysteryMasked' in item && item.isMysteryMasked;
  const isLegendary = rarity === 'lendario';

  const heightClass =
    size === 'lg' ? 'h-52 sm:h-60 lg:h-64' : size === 'md' ? 'h-36' : 'h-20';
  const emojiSize =
    size === 'lg' ? 'text-7xl sm:text-8xl lg:text-[6.2rem]' : size === 'md' ? 'text-5xl' : 'text-3xl';

  return (
    <div
      className={`relative w-full ${heightClass} rounded-2xl overflow-hidden border-2 ${style.ring} bg-gradient-to-b ${style.bg} flex items-center justify-center select-none shadow-inner ${
        isLegendary ? 'legendary-sheen' : ''
      }`}
    >
      {/* Overhead Volumetric Spotlight Cone */}
      <div
        className="absolute -top-8 left-1/2 -translate-x-1/2 w-80 h-60 pointer-events-none"
        style={{
          background: `radial-gradient(ellipse at 50% 10%, ${style.spotlightHex} 0%, transparent 72%)`,
        }}
      />

      {/* Holographic Stage Geometry & Pedestal */}
      <svg
        className="absolute inset-0 w-full h-full pointer-events-none"
        viewBox="0 0 420 260"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <defs>
          <pattern
            id={`dots-${seedNum % 997}`}
            width="20"
            height="20"
            patternUnits="userSpaceOnUse"
          >
            <circle cx="2" cy="2" r="1.1" fill={style.accentHex} fillOpacity="0.22" />
          </pattern>
        </defs>
        <rect width="420" height="260" fill={`url(#dots-${seedNum % 997})`} />

        {/* Overhead stage cone lines */}
        <polygon
          points="135,0 285,0 385,260 35,260"
          fill={style.accentHex}
          fillOpacity="0.07"
        />

        {/* Illuminated Pedestal Base */}
        <ellipse
          cx="210"
          cy="214"
          rx="116"
          ry="18"
          fill={style.accentHex}
          fillOpacity="0.16"
        />
        <ellipse
          cx="210"
          cy="214"
          rx="92"
          ry="12"
          fill="none"
          stroke={style.accentHex}
          strokeOpacity="0.55"
          strokeWidth="1.8"
        />
        <ellipse cx="210" cy="214" rx="58" ry="7" fill="#060912" fillOpacity="0.65" />
      </svg>

      {/* Halo Ring behind the Emblem */}
      <div
        className={`absolute w-36 h-36 sm:w-44 sm:h-44 rounded-full border pointer-events-none ${
          isMystery ? 'border-dashed border-[#38BDF8]/55 animate-slow-spin' : 'border-white/10'
        }`}
        style={{
          boxShadow: `inset 0 0 36px ${style.spotlightHex}`,
        }}
      />

      {/* Top left rarity & modifier badges */}
      {size !== 'sm' && (
        <div className="absolute top-3 left-3 flex flex-wrap items-center gap-1.5 z-10">
          <span
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border text-[11px] font-black tracking-wider uppercase ${style.badgeBg} ${style.badgeText}`}
          >
            {rarity === 'lendario' && <Star className="w-3.5 h-3.5 fill-current" />}
            {rarity === 'raro' && <Sparkles className="w-3.5 h-3.5" />}
            {rarity === 'cilada' && <ShieldAlert className="w-3.5 h-3.5" />}
            {rarity === 'misterioso' && <HelpCircle className="w-3.5 h-3.5" />}
            {style.label}
          </span>

          {scoreMultiplier > 1 && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FFD028] text-[#1A1200] text-[11px] font-black uppercase tracking-wider shadow">
              <Flame className="w-3.5 h-3.5" />
              {scoreMultiplier}x PTS
            </span>
          )}

          {isSurprise && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#84FF00] text-[#071103] text-[11px] font-black uppercase tracking-wider shadow">
              SURPRESA +10
            </span>
          )}
        </div>
      )}

      {/* Top right lightning badge */}
      {isLightning && size !== 'sm' && (
        <div className="absolute top-3 right-3 z-10">
          <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#FF3B5C] text-white text-[11px] font-black uppercase tracking-wider animate-pulse shadow-lg">
            ⚡ RELÂMPAGO 5s
          </span>
        </div>
      )}

      {/* Center Focal Emblem floating over pedestal */}
      <div className="relative z-10 flex flex-col items-center pb-3">
        <div
          className={`${emojiSize} leading-none drop-shadow-[0_18px_24px_rgba(0,0,0,0.75)] ${
            isMystery ? 'animate-bounce' : ''
          }`}
          role="img"
          aria-label={item.name}
        >
          {item.emoji}
        </div>
        {size === 'lg' && item.tagLine && (
          <span className="mt-3 px-3.5 py-1 rounded-full bg-[#070B14]/80 border border-white/15 text-xs font-bold text-slate-100 shadow-md">
            {item.tagLine}
          </span>
        )}
      </div>
    </div>
  );
};

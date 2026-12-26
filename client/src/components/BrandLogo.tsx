import React from 'react';

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showText?: boolean;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({ size = 'md', showText = true }) => {
  const iconDim = size === 'lg' ? 68 : size === 'sm' ? 36 : 46;

  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <svg
        width={iconDim}
        height={iconDim}
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0"
        aria-hidden="true"
      >
        <rect
          x="3"
          y="3"
          width="58"
          height="58"
          rx="16"
          fill="#101625"
          stroke="#84FF00"
          strokeWidth="2.5"
        />
        {/* Golden crown top */}
        <path
          d="M20 20L24 12L32 17L40 12L44 20H20Z"
          fill="#FFD028"
          stroke="#FFF3B0"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
        {/* Gavel strike pad */}
        <rect x="14" y="47" width="22" height="5.5" rx="2.75" fill="#FFD028" />
        {/* Gavel handle */}
        <path
          d="M34 33L48 47"
          stroke="#E2E8F0"
          strokeWidth="5"
          strokeLinecap="round"
        />
        {/* Gavel head in Acid Lime */}
        <g transform="rotate(-42 30 30)">
          <rect x="19" y="24" width="22" height="12" rx="4" fill="#84FF00" />
          <rect x="17" y="23" width="4" height="14" rx="2" fill="#FFFFFF" />
          <rect x="39" y="23" width="4" height="14" rx="2" fill="#FFFFFF" />
        </g>
      </svg>

      {showText && (
        <div className="leading-none">
          <div
            className={`font-arcade uppercase tracking-tight text-white ${
              size === 'lg'
                ? 'text-4xl sm:text-5xl'
                : size === 'sm'
                  ? 'text-xl'
                  : 'text-2xl'
            }`}
          >
            LEILÃO DA <span className="text-[#84FF00]">RESENHA</span>
          </div>
        </div>
      )}
    </div>
  );
};

import React, { useId, useState } from 'react';
import { Gift } from 'lucide-react';
import { withBase } from '../lib/http.ts';
import type { Prize } from '../types/index.ts';

interface PrizeVisualProps {
  prize: Pick<Prize, 'imageUrl' | 'svgKey' | 'productName' | 'isGrandPrize'>;
  className?: string;
  darkBg?: boolean;
  transparentBg?: boolean;
}

function WatchIllustration({ dark }: { dark?: boolean }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  return (
    <svg viewBox="0 0 240 240" className="w-full h-full drop-shadow-[0_14px_24px_rgba(0,0,0,0.55)]" aria-hidden="true">
      <defs>
        <linearGradient id={`ws${id}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor={dark ? '#94A3B8' : '#475569'} />
          <stop offset="28%" stopColor={dark ? '#E2E8F0' : '#94A3B8'} />
          <stop offset="50%" stopColor="#FFE37A" />
          <stop offset="72%" stopColor={dark ? '#CBD5E1' : '#64748B'} />
          <stop offset="100%" stopColor={dark ? '#475569' : '#1E293B'} />
        </linearGradient>
        <linearGradient id={`wg${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FFF0A6" />
          <stop offset="40%" stopColor="#F5BD22" />
          <stop offset="75%" stopColor="#C88809" />
          <stop offset="100%" stopColor="#FFE37A" />
        </linearGradient>
        <radialGradient id={`wd${id}`} cx="42%" cy="34%" r="70%">
          <stop offset="0%" stopColor="#165094" />
          <stop offset="55%" stopColor="#072852" />
          <stop offset="100%" stopColor="#021126" />
        </radialGradient>
      </defs>
      {/* Top & bottom stainless + gold two-tone bracelet */}
      <g>
        <rect x="86" y="14" width="68" height="62" rx="8" fill={`url(#ws${id})`} />
        <line x1="86" y1="30" x2="154" y2="30" stroke="#0F172A" strokeWidth="1.4" strokeOpacity="0.4" />
        <line x1="86" y1="46" x2="154" y2="46" stroke="#0F172A" strokeWidth="1.4" strokeOpacity="0.4" />
        <line x1="86" y1="62" x2="154" y2="62" stroke="#0F172A" strokeWidth="1.4" strokeOpacity="0.4" />
        <rect x="108" y="14" width="24" height="62" fill={`url(#wg${id})`} opacity="0.88" />
        <rect x="86" y="164" width="68" height="62" rx="8" fill={`url(#ws${id})`} />
        <line x1="86" y1="180" x2="154" y2="180" stroke="#0F172A" strokeWidth="1.4" strokeOpacity="0.4" />
        <line x1="86" y1="196" x2="154" y2="196" stroke="#0F172A" strokeWidth="1.4" strokeOpacity="0.4" />
        <line x1="86" y1="212" x2="154" y2="212" stroke="#0F172A" strokeWidth="1.4" strokeOpacity="0.4" />
        <rect x="108" y="164" width="24" height="62" fill={`url(#wg${id})`} opacity="0.88" />
      </g>
      {/* Crown */}
      <rect x="184" y="109" width="12" height="22" rx="4" fill={`url(#wg${id})`} />
      {/* Gold Case & Bezel */}
      <circle cx="120" cy="120" r="68" fill={`url(#wg${id})`} />
      <circle cx="120" cy="120" r="61" fill={`url(#wd${id})`} stroke="#FFF0A6" strokeWidth="1" strokeOpacity="0.55" />
      {/* Hour indices */}
      {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((deg) => (
        <rect
          key={deg}
          x={deg % 90 === 0 ? 117.5 : 118.5}
          y={deg % 90 === 0 ? 66 : 69}
          width={deg % 90 === 0 ? 5 : 3}
          height={deg % 90 === 0 ? 14 : 9}
          rx="1"
          fill="#FFE37A"
          transform={`rotate(${deg} 120 120)`}
        />
      ))}
      {/* Hands */}
      <polygon points="116,122 120,79 124,122" fill={`url(#wg${id})`} transform="rotate(-48 120 120)" />
      <polygon points="117.5,124 120,69 122.5,124" fill="#FFF8DC" transform="rotate(62 120 120)" />
      <line x1="120" y1="130" x2="120" y2="66" stroke="#FFDA55" strokeWidth="1.5" transform="rotate(155 120 120)" />
      <circle cx="120" cy="120" r="5" fill={`url(#wg${id})`} stroke="#031B3A" strokeWidth="1.5" />
      {/* Subtle glass sheen */}
      <path d="M74 96 A56 56 0 0 1 164 90 L138 120 Z" fill="white" opacity="0.08" />
    </svg>
  );
}

function TabletIllustration() {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  return (
    <svg viewBox="0 0 260 190" className="w-full h-full drop-shadow-[0_14px_24px_rgba(0,0,0,0.55)]" aria-hidden="true">
      <defs>
        <linearGradient id={`tf${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#E2E8F0" />
          <stop offset="50%" stopColor="#94A3B8" />
          <stop offset="100%" stopColor="#334155" />
        </linearGradient>
        <linearGradient id={`ts${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#041E40" />
          <stop offset="50%" stopColor="#0077C2" />
          <stop offset="100%" stopColor="#02142E" />
        </linearGradient>
      </defs>
      <g transform="rotate(-6 125 96)">
        <rect x="34" y="22" width="174" height="136" rx="14" fill={`url(#tf${id})`} />
        <rect x="41" y="29" width="160" height="122" rx="10" fill={`url(#ts${id})`} />
        <path d="M41 118 Q92 64 146 98 T201 72 L201 151 L41 151 Z" fill="#00B4FF" fillOpacity="0.32" />
        <path d="M41 132 Q104 82 158 118 T201 94 L201 151 L41 151 Z" fill="#F7B928" fillOpacity="0.34" />
        <circle cx="121" cy="34" r="1.8" fill="#94A3B8" />
      </g>
      <path d="M188 150 L232 48 L240 51 L196 153 L187 160 Z" fill="#F1F5F9" stroke="#64748B" strokeWidth="0.6" />
      <polygon points="187,160 188,150 196,153" fill="#F7B928" />
    </svg>
  );
}

export const PrizeVisual: React.FC<PrizeVisualProps> = ({
  prize,
  className = '',
  darkBg = true,
  transparentBg = false,
}) => {
  const [imgError, setImgError] = useState(false);

  if (prize.imageUrl && !imgError) {
    return (
      <img
        src={withBase(prize.imageUrl)}
        alt={prize.productName}
        referrerPolicy="no-referrer"
        onError={() => setImgError(true)}
        style={
          transparentBg
            ? {
                WebkitMaskImage:
                  'radial-gradient(ellipse 88% 86% at 50% 50%, rgba(0,0,0,1) 66%, rgba(0,0,0,0) 100%)',
                maskImage:
                  'radial-gradient(ellipse 88% 86% at 50% 50%, rgba(0,0,0,1) 66%, rgba(0,0,0,0) 100%)',
              }
            : undefined
        }
        className={`${transparentBg ? 'object-contain rounded-xl' : 'object-cover'} ${className}`}
      />
    );
  }

  return (
    <div
      className={`flex items-center justify-center ${
        transparentBg
          ? 'bg-transparent'
          : darkBg
          ? 'bg-gradient-to-br from-[#062247] via-[#031B3A] to-[#021227]'
          : 'bg-gradient-to-br from-[#EBF2FA] via-[#F3F7FC] to-[#E2ECF7]'
      } ${className}`}
    >
      {prize.svgKey === 'watch' ? (
        <WatchIllustration dark={darkBg} />
      ) : prize.svgKey === 'tablet' ? (
        <TabletIllustration />
      ) : (
        <Gift className={`w-12 h-12 ${prize.isGrandPrize ? 'text-[#F7B928]' : 'text-[#0068AC]'}`} />
      )}
    </div>
  );
};

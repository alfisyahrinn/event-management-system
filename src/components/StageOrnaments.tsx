import React from 'react';

export const LaurelBranchSvg: React.FC<{ side: 'left' | 'right'; className?: string }> = ({
  side,
  className = '',
}) => (
  <svg
    viewBox="0 0 36 68"
    fill="none"
    aria-hidden="true"
    className={`${side === 'right' ? 'scale-x-[-1]' : ''} ${className}`}
  >
    <path
      d="M28 62C14 50 9 33 16 10"
      stroke="url(#laurelStem)"
      strokeWidth="1.8"
      strokeLinecap="round"
    />
    {[
      { x: 18, y: 12, r: -28 },
      { x: 14, y: 20, r: -48 },
      { x: 12, y: 29, r: -62 },
      { x: 13, y: 39, r: -78 },
      { x: 17, y: 48, r: -96 },
      { x: 23, y: 56, r: -116 },
    ].map((leaf, i) => (
      <g key={i} transform={`translate(${leaf.x} ${leaf.y}) rotate(${leaf.r})`}>
        <ellipse cx="0" cy="-5" rx="3.2" ry="6.2" fill="url(#laurelGold)" />
        <ellipse cx="-3.6" cy="-1.5" rx="2.6" ry="5" transform="rotate(-38 -3.6 -1.5)" fill="url(#laurelGold)" opacity="0.9" />
      </g>
    ))}
    <defs>
      <linearGradient id="laurelStem" x1="12" y1="62" x2="20" y2="8" gradientUnits="userSpaceOnUse">
        <stop stopColor="#B87A0B" />
        <stop offset="0.5" stopColor="#FFDA55" />
        <stop offset="1" stopColor="#FFF0A6" />
      </linearGradient>
      <linearGradient id="laurelGold" x1="0" y1="-10" x2="0" y2="4" gradientUnits="userSpaceOnUse">
        <stop stopColor="#FFF0A6" />
        <stop offset="0.55" stopColor="#F5BD22" />
        <stop offset="1" stopColor="#B87A0B" />
      </linearGradient>
    </defs>
  </svg>
);

export const GoldPodiumSvg: React.FC<{ className?: string; variant?: 'showcase' | 'grand' }> = ({
  className = '',
  variant = 'showcase',
}) => {
  const uid = variant === 'grand' ? 'gp' : 'sc';
  return (
    <svg viewBox="0 0 360 88" fill="none" aria-hidden="true" className={className}>
      <defs>
        <radialGradient id={`${uid}FloorGlow`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#FFDA55" stopOpacity="0.55" />
          <stop offset="55%" stopColor="#D99B0C" stopOpacity="0.18" />
          <stop offset="100%" stopColor="#02142E" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${uid}Rim`} x1="0" y1="0" x2="360" y2="0" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#8B5A06" />
          <stop offset="22%" stopColor="#FFE88A" />
          <stop offset="50%" stopColor="#FFF8D1" />
          <stop offset="78%" stopColor="#F5BD22" />
          <stop offset="100%" stopColor="#8B5A06" />
        </linearGradient>
        <linearGradient id={`${uid}Side`} x1="0" y1="30" x2="0" y2="72" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={variant === 'grand' ? '#B98212' : '#0B2F60'} />
          <stop offset="45%" stopColor={variant === 'grand' ? '#5E3F04' : '#041833'} />
          <stop offset="100%" stopColor={variant === 'grand' ? '#F5BD22' : '#020F24'} />
        </linearGradient>
        <radialGradient id={`${uid}Top`} cx="50%" cy="46%" r="52%">
          <stop offset="0%" stopColor={variant === 'grand' ? '#3B2C0A' : '#124682'} />
          <stop offset="75%" stopColor={variant === 'grand' ? '#1A1405' : '#041C3D'} />
          <stop offset="100%" stopColor={variant === 'grand' ? '#8C620D' : '#02122A'} />
        </radialGradient>
      </defs>
      {/* Floor Halo */}
      <ellipse cx="180" cy="60" rx="172" ry="26" fill={`url(#${uid}FloorGlow)`} />
      {/* Cylinder Base */}
      <path d="M40 36 V54 C40 68 103 77 180 77 C257 77 320 68 320 54 V36 Z" fill={`url(#${uid}Side)`} />
      {/* Bottom Gold Trim */}
      <path
        d="M40 54 C40 68 103 77 180 77 C257 77 320 68 320 54"
        stroke={`url(#${uid}Rim)`}
        strokeWidth="3"
        strokeLinecap="round"
        opacity="0.92"
      />
      {/* Podium Top Disc */}
      <ellipse cx="180" cy="36" rx="140" ry="22" fill={`url(#${uid}Top)`} stroke={`url(#${uid}Rim)`} strokeWidth="3.2" />
      <ellipse cx="180" cy="36" rx="126" ry="16" stroke="#FFF2B8" strokeWidth="1" strokeOpacity="0.4" />
    </svg>
  );
};

export const GoldWavesSvg: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg
    viewBox="0 0 1440 200"
    fill="none"
    preserveAspectRatio="none"
    aria-hidden="true"
    className={`pointer-events-none ${className}`}
  >
    <defs>
      <linearGradient id="waveGoldA" x1="0" y1="0" x2="1440" y2="0" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#FFDA55" stopOpacity="0" />
        <stop offset="20%" stopColor="#FFE58A" stopOpacity="0.6" />
        <stop offset="50%" stopColor="#FFF5C2" stopOpacity="0.85" />
        <stop offset="80%" stopColor="#F5BD22" stopOpacity="0.65" />
        <stop offset="100%" stopColor="#FFDA55" stopOpacity="0" />
      </linearGradient>
      <linearGradient id="waveGoldB" x1="0" y1="0" x2="1440" y2="0" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#F5BD22" stopOpacity="0.45" />
        <stop offset="35%" stopColor="#FFDA55" stopOpacity="0.15" />
        <stop offset="70%" stopColor="#FFE58A" stopOpacity="0.55" />
        <stop offset="100%" stopColor="#FFF5C2" stopOpacity="0.9" />
      </linearGradient>
    </defs>
    <path
      d="M-20 120 C 260 205, 580 170, 960 125 C 1180 98, 1340 60, 1460 18"
      stroke="url(#waveGoldB)"
      strokeWidth="2.5"
    />
    <path
      d="M-20 142 C 300 182, 720 185, 1080 142 C 1250 122, 1360 88, 1460 52"
      stroke="url(#waveGoldA)"
      strokeWidth="1.5"
      opacity="0.8"
    />
    <path
      d="M-20 170 C 420 198, 960 165, 1460 112"
      stroke="url(#waveGoldA)"
      strokeWidth="1"
      opacity="0.55"
    />
  </svg>
);

export const GoldConfettiAccentsSvg: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg viewBox="0 0 1200 220" fill="none" preserveAspectRatio="none" aria-hidden="true" className={className}>
    <defs>
      <linearGradient id="cfGold" x1="0" y1="0" x2="1" y2="1">
        <stop stopColor="#FFF0A6" />
        <stop offset="0.5" stopColor="#F5BD22" />
        <stop offset="1" stopColor="#B87A0B" />
      </linearGradient>
    </defs>
    {/* Left side golden ribbons */}
    <path d="M26 24 Q40 16 48 34 L34 42 Q26 28 26 24Z" fill="url(#cfGold)" opacity="0.85" />
    <path d="M78 46 Q94 42 104 58 L90 70 Q80 54 78 46Z" fill="url(#cfGold)" opacity="0.7" />
    <rect x="18" y="88" width="14" height="7" rx="1.5" transform="rotate(-24 18 88)" fill="url(#cfGold)" opacity="0.65" />
    <path d="M46 112 Q64 98 76 124 L60 132 Q50 116 46 112Z" fill="url(#cfGold)" opacity="0.75" />
    <circle cx="96" cy="28" r="2.2" fill="#FFF0A6" opacity="0.75" />
    <circle cx="132" cy="74" r="1.8" fill="#FFDA55" opacity="0.65" />

    {/* Right side golden ribbons */}
    <path d="M1118 22 Q1136 18 1142 36 L1126 42 Q1120 26 1118 22Z" fill="url(#cfGold)" opacity="0.85" />
    <path d="M1076 62 Q1098 54 1104 72 L1086 78 Q1078 68 1076 62Z" fill="url(#cfGold)" opacity="0.75" />
    <rect x="1152" y="80" width="16" height="8" rx="1.5" transform="rotate(28 1152 80)" fill="url(#cfGold)" opacity="0.72" />
    <path d="M1042 104 Q1062 96 1068 114 L1052 120 Q1046 110 1042 104Z" fill="url(#cfGold)" opacity="0.7" />
    <rect x="1096" y="132" width="13" height="6" rx="1.5" transform="rotate(-18 1096 132)" fill="url(#cfGold)" opacity="0.6" />
    <circle cx="1018" cy="36" r="2.2" fill="#FFF0A6" opacity="0.7" />
    <circle cx="1168" cy="148" r="2" fill="#FFDA55" opacity="0.65" />
  </svg>
);

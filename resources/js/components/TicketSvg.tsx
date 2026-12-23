import React from 'react';

const TICKET_PATH =
  'M 18 0 L 278 0 A 12 12 0 0 0 302 0 L 362 0 Q 380 0 380 18 L 380 33 L 374 33 L 374 43 L 380 43 L 380 57 L 374 57 L 374 67 L 380 67 L 380 81 L 374 81 L 374 91 L 380 91 L 380 105 L 374 105 L 374 115 L 380 115 L 380 129 L 374 129 L 374 139 L 380 139 L 380 153 L 374 153 L 374 163 L 380 163 L 380 177 L 374 177 L 374 187 L 380 187 L 380 202 Q 380 220 362 220 L 302 220 A 12 12 0 0 0 278 220 L 18 220 Q 0 220 0 202 L 0 187 L 6 187 L 6 177 L 0 177 L 0 163 L 6 163 L 6 153 L 0 153 L 0 139 L 6 139 L 6 129 L 0 129 L 0 115 L 6 115 L 6 105 L 0 105 L 0 91 L 6 91 L 6 81 L 0 81 L 0 67 L 6 67 L 6 57 L 0 57 L 0 43 L 6 43 L 6 33 L 0 33 L 0 18 Q 0 0 18 0 Z';

const RAYS_PATH =
  'M145 110 L625 110 L619 185 Z M145 110 L602 258 L573 328 Z M145 110 L533 392 L484 449 Z M145 110 L427 498 L363 538 Z M145 110 L293 567 L220 584 Z M145 110 L145 590 L70 584 Z M145 110 L-3 567 L-73 538 Z M145 110 L-137 498 L-194 449 Z M145 110 L-243 392 L-283 328 Z M145 110 L-312 258 L-329 185 Z M145 110 L-335 110 L-329 35 Z M145 110 L-312 -38 L-283 -108 Z M145 110 L-243 -172 L-194 -229 Z M145 110 L-137 -278 L-73 -318 Z M145 110 L-3 -347 L70 -364 Z M145 110 L145 -370 L220 -364 Z M145 110 L293 -347 L363 -318 Z M145 110 L427 -278 L484 -229 Z M145 110 L533 -172 L573 -108 Z M145 110 L602 -38 L619 35 Z';

export const TicketSvgDefs: React.FC<{ prefix?: string }> = ({ prefix = 'pimtk' }) => (
  <svg width="0" height="0" className="absolute pointer-events-none" aria-hidden="true">
    <defs>
      <path id={`${prefix}-path`} d={TICKET_PATH} />
      <clipPath id={`${prefix}-clip`}>
        <use href={`#${prefix}-path`} />
      </clipPath>
      <path id={`${prefix}-rays`} d={RAYS_PATH} />
      <radialGradient id={`${prefix}-grad`} cx="38%" cy="50%" r="70%">
        <stop offset="0" stopColor="#4F93F0" />
        <stop offset="0.55" stopColor="#0C4DA4" />
        <stop offset="1" stopColor="#042956" />
      </radialGradient>
      <radialGradient id={`${prefix}-glow`} cx="38%" cy="50%" r="40%">
        <stop offset="0" stopColor="#7FB8FF" stopOpacity="0.62" />
        <stop offset="1" stopColor="#7FB8FF" stopOpacity="0" />
      </radialGradient>
      <radialGradient id={`${prefix}-grad-gold`} cx="38%" cy="50%" r="72%">
        <stop offset="0" stopColor="#2664C4" />
        <stop offset="0.58" stopColor="#0B3B85" />
        <stop offset="1" stopColor="#031F45" />
      </radialGradient>
    </defs>
  </svg>
);

interface TicketCardProps {
  badge: string;
  name?: string;
  dept?: string;
  prizeName?: string;
  label?: string;
  slot: number;
  quota: number;
  variant: 'badge' | 'full';
  hot?: boolean;
  winning?: boolean;
  isGrand?: boolean;
  animatedText?: boolean;
  prefix?: string;
  className?: string;
  style?: React.CSSProperties;
}

export const TicketCard: React.FC<TicketCardProps> = ({
  badge,
  name,
  dept,
  prizeName,
  label,
  slot,
  quota,
  variant,
  hot = false,
  winning = false,
  isGrand = false,
  animatedText = false,
  prefix = 'pimtk',
  className = '',
  style,
}) => {
  const dropFilter = hot
    ? 'drop-shadow(0 0 14px rgba(255, 218, 85, 0.85)) drop-shadow(0 0 38px rgba(255, 218, 85, 0.42))'
    : 'none';

  return (
    <div
      className={`pim-ticket relative aspect-[380/220] select-none ${
        winning ? 'animate-pim-ticket-win' : ''
      } ${className}`}
      style={{
        filter: winning ? undefined : dropFilter,
        ...style,
      }}
    >
      <svg
        viewBox="0 0 380 220"
        shapeRendering="geometricPrecision"
        textRendering="geometricPrecision"
        className="absolute inset-0 h-full w-full overflow-visible"
        aria-hidden="true"
      >
        <use
          href={`#${prefix}-path`}
          fill={`url(#${prefix}-${isGrand && hot ? 'grad-gold' : 'grad'})`}
        />
        <g clipPath={`url(#${prefix}-clip)`}>
          <use href={`#${prefix}-rays`} fill="rgba(255,255,255,0.09)" />
          <ellipse cx="145" cy="110" rx="140" ry="95" fill={`url(#${prefix}-glow)`} />
        </g>
        <line
          x1="290"
          y1="22"
          x2="290"
          y2="198"
          stroke="rgba(255,255,255,0.42)"
          strokeWidth="1.5"
          strokeDasharray="6 5"
        />
        <use
          href={`#${prefix}-path`}
          fill="none"
          stroke={hot ? '#FFE58A' : '#BFD8FF'}
          strokeWidth={hot ? 4 : 3}
        />
      </svg>

      {/* Gold Twinkling Star on Hot Ticket */}
      {hot && (
        <div
          className="animate-pim-twinkle pointer-events-none absolute -top-[6%] -right-[3.5%] w-[8.5%] aspect-square"
          style={{
            background: 'linear-gradient(#FFF1B8, #F5B800)',
            clipPath:
              'polygon(50% 0, 61% 35%, 98% 35%, 68% 57%, 79% 91%, 50% 70%, 21% 91%, 32% 57%, 2% 35%, 39% 35%)',
            filter: 'drop-shadow(0 0 6px #FFDA55)',
          }}
        />
      )}

      {/* Left Main Section */}
      <div className="absolute top-0 bottom-0 left-0 w-[76.3%] flex flex-col items-center justify-center text-center px-[5cqw]">
        {variant === 'badge' ? (
          <>
            <div
              className={`font-bold uppercase tracking-[0.8cqw] ${
                hot ? 'text-[#FFDA55]' : 'text-[#BFD8FF]'
              }`}
              style={{ fontSize: '3.2cqw' }}
            >
              NO. BADGE
            </div>
            <div
              className="font-extrabold text-white leading-[1.15] tabular-nums tracking-tight whitespace-nowrap"
              style={{ fontSize: `${Math.min(16, 110 / Math.max(1, badge.length))}cqw` }} // long badges (IMR…) shrink to fit
            >
              {badge}
            </div>
            {prizeName && (
              <div
                className="font-medium text-white/75 truncate max-w-full"
                style={{ fontSize: '3.2cqw' }}
              >
                {prizeName}
              </div>
            )}
          </>
        ) : (
          <>
            <div
              className="font-bold uppercase tracking-[0.75cqw] text-[#FFDA55]"
              style={{ fontSize: '3.1cqw' }}
            >
              {label || 'KANDIDAT PEMENANG'}
            </div>
            <div
              className={`font-extrabold uppercase leading-[1.12] tracking-tight text-white [text-wrap:balance] max-w-full break-words ${
                animatedText ? 'animate-pim-ticket-rise' : ''
              }`}
              style={{
                fontSize: (name?.length || 0) > 22 ? '6.1cqw' : '7.2cqw',
                margin: '1.1cqw 0',
                animationDelay: animatedText ? '260ms' : undefined,
              }}
            >
              {name || '—'}
            </div>
            <div
              className={`font-extrabold text-[#FFDA55] tabular-nums ${
                animatedText ? 'animate-pim-ticket-rise' : ''
              }`}
              style={{
                fontSize: '4.1cqw',
                animationDelay: animatedText ? '400ms' : undefined,
              }}
            >
              No. Badge {badge}
            </div>
            <div
              className={`font-bold uppercase tracking-[0.45cqw] text-white/70 ${
                animatedText ? 'animate-pim-ticket-rise' : ''
              }`}
              style={{
                marginTop: '3.4cqw',
                fontSize: '2.5cqw',
                animationDelay: animatedText ? '520ms' : undefined,
              }}
            >
              UNIT / DEPARTEMEN
            </div>
            <div
              className={`font-bold text-white truncate max-w-full ${
                animatedText ? 'animate-pim-ticket-rise' : ''
              }`}
              style={{
                fontSize: '4.1cqw',
                animationDelay: animatedText ? '580ms' : undefined,
              }}
            >
              {dept || '-'}
            </div>
          </>
        )}
      </div>

      {/* Right Stub Section */}
      <div className="absolute top-0 bottom-0 left-[76.3%] right-0 flex flex-col items-center justify-center text-center">
        <div
          className="font-bold uppercase tracking-[0.6cqw] text-white/70"
          style={{ fontSize: '2.9cqw' }}
        >
          SLOT
        </div>
        <div
          className={`font-extrabold leading-[1.1] tabular-nums ${
            hot ? 'text-[#FFDA55]' : 'text-[#BFD8FF]'
          }`}
          style={{ fontSize: '9cqw' }}
        >
          #{slot}
        </div>
        <div className="font-medium text-white/70 tabular-nums" style={{ fontSize: '3cqw' }}>
          dari {quota}
        </div>
      </div>
    </div>
  );
};

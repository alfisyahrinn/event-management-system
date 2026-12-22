import React from 'react';
import { Award } from 'lucide-react';
import { PIM_LOGO_URL } from '../data/constants.ts';
import type { DrawResult, Prize } from '../types/index.ts';

interface MysteryCard3DProps {
  slotIndex: number;
  isRevealed: boolean;
  isActive: boolean;
  isSuspense: boolean;
  isDimmed: boolean;
  theme: Prize['cardTheme'];
  winner?: DrawResult;
  showBadge: boolean;
  showUnit: boolean;
  flipSeconds: number;
  reducedMotion: boolean;
  compact?: boolean;
  isSingleHero?: boolean;
  onClick?: () => void;
}

export const MysteryCard3D: React.FC<MysteryCard3DProps> = ({
  slotIndex,
  isRevealed,
  isActive,
  isSuspense,
  isDimmed,
  theme,
  winner,
  showBadge,
  showUnit,
  flipSeconds,
  reducedMotion,
  compact = false,
  isSingleHero = false,
  onClick,
}) => {
  const isGold = theme === 'GOLD_PRESTIGE';
  const durationMs = reducedMotion ? 180 : Math.max(400, Math.round(flipSeconds * 1000));

  const nameLen = winner?.participantName?.length || 0;
  const winnerNameSize = isSingleHero
    ? nameLen > 24
      ? 'clamp(1.25rem, 2.4vw, 2.2rem)'
      : 'clamp(1.6rem, 3vw, 2.75rem)'
    : compact
    ? nameLen > 22
      ? '0.72rem'
      : '0.84rem'
    : nameLen > 22
    ? 'clamp(0.9rem, 1.35vw, 1.25rem)'
    : 'clamp(1.05rem, 1.65vw, 1.5rem)';

  const closedBg = isGold
    ? 'bg-gradient-to-br from-[#3B2602] via-[#1C1202] to-[#0A0805]'
    : theme === 'SAPPHIRE'
    ? 'bg-gradient-to-br from-[#063A73] via-[#042147] to-[#021229]'
    : 'bg-gradient-to-br from-[#004B87] via-[#03234D] to-[#02132B]';

  const openBg = isGold
    ? 'bg-gradient-to-br from-[#FFFDF7] via-[#FFF6DC] to-[#FDE8B0]'
    : 'bg-gradient-to-br from-[#FFFFFF] via-[#F7FAFE] to-[#EAF1F9]';

  const cardClasses = `relative h-full w-full perspective-1600 transition-all duration-500 ease-out ${
    onClick ? 'cursor-pointer' : ''
  } ${isActive ? 'z-20 -translate-y-2 scale-[1.06]' : ''} ${
    isDimmed && !isActive ? 'opacity-45 scale-[0.96]' : 'opacity-100'
  }`;

  return (
    <div className={cardClasses} onClick={onClick}>
      <div
        className={`relative h-full w-full preserve-3d ${
          isSuspense && !reducedMotion ? 'animate-pim-suspense' : ''
        }`}
        style={{
          transform: isRevealed ? 'rotateY(180deg)' : 'rotateY(0deg)',
          transition: `transform ${durationMs}ms cubic-bezier(0.22, 1, 0.36, 1)`,
        }}
      >
        {/* BACK / CLOSED FACE (MYSTERY) */}
        <div
          className={`absolute inset-0 backface-hidden overflow-hidden rounded-2xl border-2 ${
            isGold ? 'border-[#FFCC00]' : 'border-[#F7B928]/85'
          } ${closedBg} ${
            isActive || isSuspense
              ? 'animate-pim-gold-glow'
              : 'shadow-[0_18px_42px_rgba(0,0,0,0.52)]'
          }`}
        >
          {/* Inner double gold frame */}
          <div
            className={`absolute inset-[6px] rounded-[11px] border ${
              isGold ? 'border-[#FFE394]/60' : 'border-[#FFE394]/35'
            } pointer-events-none`}
          />

          {/* Geometric Corner Ornaments */}
          <div className="pointer-events-none absolute top-2.5 left-2.5 h-3.5 w-3.5 border-t-2 border-l-2 border-[#FFCC00]/75" />
          <div className="pointer-events-none absolute top-2.5 right-2.5 h-3.5 w-3.5 border-t-2 border-r-2 border-[#FFCC00]/75" />
          <div className="pointer-events-none absolute bottom-2.5 left-2.5 h-3.5 w-3.5 border-b-2 border-l-2 border-[#FFCC00]/75" />
          <div className="pointer-events-none absolute bottom-2.5 right-2.5 h-3.5 w-3.5 border-b-2 border-r-2 border-[#FFCC00]/75" />

          {/* Subtle radial glow */}
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background: isGold
                ? 'radial-gradient(circle at 50% 42%, rgba(255,204,0,0.28), transparent 64%)'
                : 'radial-gradient(circle at 50% 42%, rgba(0,153,229,0.26), transparent 65%)',
            }}
          />

          {/* Holographic shimmer sweep */}
          {!reducedMotion && (
            <div className="pointer-events-none absolute inset-0 overflow-hidden">
              <div className="animate-pim-shimmer absolute inset-y-0 w-1/2 bg-gradient-to-r from-transparent via-white/15 to-transparent" />
            </div>
          )}

          {/* Content */}
          <div className="relative z-10 flex h-full flex-col items-center justify-between p-3 sm:p-4 text-center">
            <div className="flex w-full items-center justify-between">
              <div
                className={`${
                  compact ? 'h-5 w-5' : 'h-8 w-8'
                } flex items-center justify-center shrink-0`}
              >
                <img
                  src={PIM_LOGO_URL}
                  alt=""
                  className="h-full w-full object-contain drop-shadow-[0_2px_6px_rgba(0,0,0,0.5)]"
                />
              </div>
              <span
                className={`font-mono font-semibold tracking-wider text-[#FFE394] tabular-nums ${
                  compact ? 'text-[9px]' : 'text-xs'
                }`}
              >
                #{String(slotIndex + 1).padStart(2, '0')}
              </span>
            </div>

            <div className="flex flex-col items-center justify-center">
              <div
                className={`font-[var(--font-stage)] font-extrabold leading-none select-none bg-gradient-to-b from-[#FFF3C4] via-[#FFCC00] to-[#C88809] bg-clip-text text-transparent drop-shadow-[0_4px_14px_rgba(247,185,40,0.45)] ${
                  isSingleHero
                    ? 'text-7xl sm:text-8xl'
                    : compact
                    ? 'text-3xl'
                    : 'text-5xl sm:text-6xl'
                }`}
              >
                ?
              </div>
              {!compact && (
                <div className="mt-2 text-[10px] sm:text-xs font-medium tracking-[0.2em] text-[#FFE394]/80 uppercase">
                  {isGold ? 'Grand Prize' : 'Mystery Card'}
                </div>
              )}
            </div>

            <div className="w-full border-t border-[#FFE394]/20 pt-1.5">
              <span
                className={`font-medium tracking-wider text-blue-100/75 uppercase ${
                  compact ? 'text-[8px]' : 'text-[10px]'
                }`}
              >
                PT Pupuk Iskandar Muda
              </span>
            </div>
          </div>
        </div>

        {/* FRONT / OPEN FACE (WINNER) */}
        <div
          className={`absolute inset-0 backface-hidden rotate-y-180 overflow-hidden rounded-2xl border-2 border-[#F7B928] ${openBg} ${
            isActive
              ? 'shadow-[0_0_64px_rgba(255,204,0,0.72),0_22px_54px_rgba(0,0,0,0.62)]'
              : 'shadow-[0_0_38px_rgba(247,185,40,0.48),0_20px_50px_rgba(0,0,0,0.58)]'
          }`}
        >
          {/* Subtle shimmer on open winner card */}
          {!reducedMotion && isActive && (
            <div className="pointer-events-none absolute inset-0 overflow-hidden">
              <div className="animate-pim-shimmer absolute inset-y-0 w-1/2 bg-gradient-to-r from-transparent via-[#FFCC00]/20 to-transparent" />
            </div>
          )}

          {/* Inner hairline gold border */}
          <div className="pointer-events-none absolute inset-[6px] rounded-[11px] border border-[#D49714]/45" />

          {/* Corner ornaments */}
          <div className="pointer-events-none absolute top-2.5 left-2.5 h-3 w-3 border-t-2 border-l-2 border-[#B87A0B]/70" />
          <div className="pointer-events-none absolute top-2.5 right-2.5 h-3 w-3 border-t-2 border-r-2 border-[#B87A0B]/70" />
          <div className="pointer-events-none absolute bottom-2.5 left-2.5 h-3 w-3 border-b-2 border-l-2 border-[#B87A0B]/70" />
          <div className="pointer-events-none absolute bottom-2.5 right-2.5 h-3 w-3 border-b-2 border-r-2 border-[#B87A0B]/70" />

          <div className="relative z-10 flex h-full flex-col items-center justify-between p-3 sm:p-5 text-center">
            <div className="flex w-full items-center justify-between">
              <img
                src={PIM_LOGO_URL}
                alt="PT PIM"
                className={`${compact ? 'h-5 w-5' : 'h-8 w-8'} object-contain`}
              />
              <span
                className={`font-semibold tracking-[0.18em] text-[#B87A0B] uppercase ${
                  compact ? 'text-[8px]' : 'text-[11px]'
                }`}
              >
                Selamat
              </span>
              <Award className={`${compact ? 'h-4 w-4' : 'h-5 w-5'} text-[#C88809]`} />
            </div>

            <div className="my-auto flex flex-col items-center justify-center px-1">
              {showBadge && winner?.participantBadge && (
                <div
                  className={`font-mono font-bold tracking-widest text-[#004B87] tabular-nums ${
                    isSingleHero ? 'text-xl sm:text-2xl mb-2' : compact ? 'text-[10px] mb-1' : 'text-sm sm:text-base mb-1.5'
                  }`}
                >
                  {winner.participantBadge}
                </div>
              )}

              <div
                className="font-[var(--font-stage)] font-extrabold leading-tight tracking-tight text-[#031B3A] [text-wrap:balance] break-words"
                style={{ fontSize: winnerNameSize }}
              >
                {winner ? winner.participantName : '—'}
              </div>

              {showUnit && winner?.participantUnit && (
                <div
                  className={`mt-1.5 font-semibold text-[#0068AC] ${
                    isSingleHero ? 'text-base sm:text-xl' : compact ? 'text-[9px]' : 'text-xs sm:text-sm'
                  }`}
                >
                  {winner.participantUnit}
                </div>
              )}
            </div>

            <div className="w-full border-t border-[#D49714]/25 pt-1.5 flex items-center justify-center gap-1.5">
              <span
                className={`font-semibold text-[#8A5A00] uppercase tracking-wider ${
                  compact ? 'text-[7px]' : 'text-[10px]'
                }`}
              >
                {winner?.status === 'CONFIRMED'
                  ? 'Pemenang Resmi'
                  : winner?.status === 'PENDING'
                  ? 'Menunggu Konfirmasi'
                  : `Kartu #${slotIndex + 1}`}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

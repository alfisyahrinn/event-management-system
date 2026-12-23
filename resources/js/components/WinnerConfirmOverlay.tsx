import React, { useEffect, useRef, useState } from 'react';
import { Check, Clock, X } from 'lucide-react';
import type { DrawResult } from '../types/index.ts';
import { TicketCard } from './TicketSvg.tsx';

interface WinnerConfirmOverlayProps {
  winner: DrawResult;
  prizeName: string;
  quota: number;
  isGrand?: boolean;
  compact?: boolean;
  callSeconds?: number;
  ticketPrefix: string;
  onConfirmYes?: (resultId: string) => void;
  onConfirmNo?: (resultId: string) => void;
}

export const WinnerConfirmOverlay: React.FC<WinnerConfirmOverlayProps> = ({
  winner,
  prizeName,
  quota,
  isGrand = false,
  compact = false,
  callSeconds = 30,
  ticketPrefix,
  onConfirmYes,
  onConfirmNo,
}) => {
  const [secondsLeft, setSecondsLeft] = useState(callSeconds);
  const [noArmed, setNoArmed] = useState(false);
  const armTimerRef = useRef<number>(0);

  useEffect(() => {
    setSecondsLeft(callSeconds);
    setNoArmed(false);
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => {
      window.clearInterval(id);
      window.clearTimeout(armTimerRef.current);
    };
  }, [winner.id, callSeconds]);

  const handleNoClick = () => {
    if (!onConfirmNo) return;
    if (!noArmed) {
      setNoArmed(true);
      window.clearTimeout(armTimerRef.current);
      armTimerRef.current = window.setTimeout(() => setNoArmed(false), 3000);
      return;
    }
    window.clearTimeout(armTimerRef.current);
    setNoArmed(false);
    onConfirmNo(winner.id);
  };

  const handleYesClick = () => {
    onConfirmYes?.(winner.id);
  };

  // Keyboard shortcuts (Enter = Ada, Backspace/Delete = Tidak Ada) on full stage
  useEffect(() => {
    if (compact) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLElement && e.target.closest('input, textarea, select')) return;
      if (e.key === 'Enter' && onConfirmYes) {
        e.preventDefault();
        onConfirmYes(winner.id);
      } else if ((e.key === 'Backspace' || e.key === 'Delete') && onConfirmNo) {
        e.preventDefault();
        handleNoClick();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const isLate = secondsLeft <= 0;
  const slotNum = winner.slotIndex + 1;

  return (
    <div
      className="absolute inset-0 z-40 flex flex-col items-center justify-center px-4 text-center"
      style={{
        background:
          'radial-gradient(ellipse at 50% 35%, rgba(11,74,145,0.44), rgba(2,27,58,0.95) 72%)',
        backdropFilter: 'blur(5px)',
      }}
    >
      {/* Center Overhead Spotlight Cone */}
      <div
        className="pointer-events-none absolute -top-6 left-1/2 -translate-x-1/2 h-[92%] w-[520px] opacity-80"
        style={{
          clipPath: 'polygon(46% 0, 54% 0, 85% 100%, 15% 100%)',
          background: 'linear-gradient(rgba(255,229,138,0.34), rgba(255,229,138,0) 80%)',
          filter: 'blur(24px)',
        }}
      />

      {/* Candidate Gold Pill */}
      <div
        className={`relative rounded-full bg-[#FFDA55] font-extrabold text-[#221B50] shadow-lg ${
          compact ? 'px-3 py-1 text-[9px] mb-2' : 'px-6 py-2.5 text-sm mb-5'
        }`}
      >
        Kandidat Pemenang #{slotNum} dari {quota} • {prizeName}
      </div>

      {/* Big Candidate Ticket */}
      <div
        className="relative animate-pim-ticket-reveal"
        style={{
          width: compact ? 'min(265px, 68%)' : 'min(590px, 78vw)',
        }}
      >
        <TicketCard
          badge={winner.participantBadge}
          name={winner.participantName}
          dept={winner.participantUnit}
          label="KANDIDAT PEMENANG"
          slot={slotNum}
          quota={quota}
          variant="full"
          hot
          isGrand={isGrand}
          animatedText
          prefix={ticketPrefix}
          className="w-full"
        />
      </div>

      {/* Question */}
      <h2
        className={`relative font-extrabold text-white tracking-tight ${
          compact ? 'mt-2.5 text-xs mb-1' : 'mt-7 text-2xl sm:text-3xl mb-3'
        }`}
      >
        Apakah pemenang hadir?
      </h2>

      {/* Countdown Timer Pill */}
      <div
        className={`relative inline-flex items-center gap-1.5 rounded-full border font-bold tabular-nums ${
          isLate
            ? 'border-red-400/60 bg-red-500/20 text-red-300 animate-pim-beat'
            : 'border-[#FFDA55]/40 bg-[#FFDA55]/15 text-[#FFDA55]'
        } ${compact ? 'px-2.5 py-0.5 text-[9px]' : 'px-4 py-1.5 text-sm'}`}
      >
        <Clock className={compact ? 'h-2.5 w-2.5' : 'h-4 w-4'} />
        <span>{isLate ? 'Waktu habis' : `00:${String(secondsLeft).padStart(2, '0')}`}</span>
      </div>

      {/* Decision Buttons */}
      <div
        className={`relative flex items-center justify-center ${
          compact ? 'gap-2.5 mt-2.5' : 'gap-6 mt-7 flex-col sm:flex-row'
        }`}
      >
        <button
          type="button"
          onClick={handleNoClick}
          className={`flex items-center justify-center gap-2 font-extrabold transition-all duration-150 ${
            noArmed
              ? 'animate-pim-beat border-2 border-red-300 bg-gradient-to-br from-[#EF4444] to-[#B91C1C] text-white'
              : 'border-2 border-red-400/65 bg-gradient-to-br from-[#7F1D1D]/55 to-[#EF4444]/25 text-red-100 hover:shadow-[0_10px_28px_rgba(239,68,68,0.3)]'
          } ${
            compact
              ? 'h-8 min-w-[100px] rounded-xl px-3 text-[10px]'
              : 'h-[72px] w-[250px] rounded-[22px] text-xl hover:-translate-y-0.5'
          }`}
        >
          <span
            className={`flex items-center justify-center rounded-full shrink-0 ${
              noArmed ? 'bg-white/25 text-white' : 'bg-red-500/30 text-white'
            } ${compact ? 'h-4 w-4' : 'h-10 w-10'}`}
          >
            <X className={compact ? 'h-2.5 w-2.5 stroke-[3]' : 'h-6 w-6 stroke-[3]'} />
          </span>
          <span className="whitespace-nowrap">{noArmed ? 'Yakin? Klik lagi' : 'Tidak Ada'}</span>
        </button>

        <button
          type="button"
          onClick={handleYesClick}
          className={`animate-pim-btn-shine relative overflow-hidden flex items-center justify-center gap-2 bg-gradient-to-br from-[#34D399] to-[#059669] font-extrabold text-white shadow-[0_10px_30px_rgba(16,185,129,0.42)] transition-all duration-150 hover:shadow-[0_14px_38px_rgba(16,185,129,0.62)] ${
            compact
              ? 'h-8 min-w-[100px] rounded-xl px-3 text-[10px]'
              : 'h-[72px] w-[250px] rounded-[22px] text-xl hover:-translate-y-0.5'
          }`}
        >
          <span
            className={`flex items-center justify-center rounded-full bg-white text-[#059669] shadow-sm shrink-0 ${
              compact ? 'h-4 w-4' : 'h-10 w-10'
            }`}
          >
            <Check className={compact ? 'h-2.5 w-2.5 stroke-[3]' : 'h-6 w-6 stroke-[3]'} />
          </span>
          <span className="whitespace-nowrap">Ada</span>
        </button>
      </div>
    </div>
  );
};

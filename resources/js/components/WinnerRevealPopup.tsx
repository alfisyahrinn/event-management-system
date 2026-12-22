import React, { useEffect, useState } from 'react';
import { Trophy } from 'lucide-react';
import type { DrawResult } from '../types/index.ts';
import { TicketCard } from './TicketSvg.tsx';

interface WinnerRevealPopupProps {
  winner: DrawResult;
  tierName: string;
  productName: string;
  quota: number;
  isGrand?: boolean;
  compact?: boolean;
  ticketPrefix: string;
  autoCloseMs: number;
  /** Mode Auto: tampilkan hitungan mundur sebelum undian berikutnya */
  showCountdown?: boolean;
  onClose: () => void;
}

// Shown right after the reel lands; the winner joins the list below only after this closes.
export const WinnerRevealPopup: React.FC<WinnerRevealPopupProps> = ({
  winner,
  tierName,
  productName,
  quota,
  isGrand = false,
  compact = false,
  ticketPrefix,
  autoCloseMs,
  showCountdown = false,
  onClose,
}) => {
  const [secondsLeft, setSecondsLeft] = useState(Math.ceil(autoCloseMs / 1000));

  useEffect(() => {
    if (!showCountdown) return;
    setSecondsLeft(Math.ceil(autoCloseMs / 1000));
    const id = window.setInterval(() => setSecondsLeft((n) => Math.max(1, n - 1)), 1000);
    return () => window.clearInterval(id);
  }, [winner.id, autoCloseMs, showCountdown]);

  useEffect(() => {
    const t = window.setTimeout(onClose, autoCloseMs);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === 'Escape' || e.key === ' ') onClose();
    };
    if (!compact) window.addEventListener('keydown', onKey);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener('keydown', onKey);
    };
  }, [winner.id, autoCloseMs, compact, onClose]);

  return (
    <div
      role="dialog"
      aria-label={`Pemenang ${winner.participantName}`}
      onClick={onClose}
      className="absolute inset-0 z-40 flex flex-col items-center justify-center px-4 text-center cursor-pointer"
      style={{
        background: 'radial-gradient(ellipse at 50% 35%, rgba(11,74,145,0.44), rgba(2,27,58,0.95) 72%)',
        backdropFilter: 'blur(5px)',
      }}
    >
      <div
        className={`relative inline-flex items-center gap-2 rounded-full bg-[#FFDA55] font-extrabold text-[#221B50] shadow-lg ${
          compact ? 'px-3 py-1 text-[9px] mb-2' : 'px-7 py-3 text-lg mb-6'
        }`}
      >
        <Trophy className={compact ? 'h-3 w-3' : 'h-5 w-5'} />
        SELAMAT PEMENANG KE-{winner.slotIndex + 1}
      </div>

      <div className="relative animate-pim-ticket-reveal" style={{ width: compact ? 'min(265px, 68%)' : 'min(620px, 80vw)' }}>
        <TicketCard
          badge={winner.participantBadge}
          name={winner.participantName}
          dept={winner.participantUnit}
          label="PEMENANG"
          slot={winner.slotIndex + 1}
          quota={quota}
          variant="full"
          hot
          isGrand={isGrand}
          prefix={ticketPrefix}
          className="w-full"
        />
      </div>

      <div className={`relative font-extrabold text-white ${compact ? 'mt-2 text-sm' : 'mt-7 text-4xl sm:text-5xl'}`}>
        {winner.participantName}
      </div>
      <div className={`relative font-mono font-bold text-[#FFE394] ${compact ? 'mt-0.5 text-[10px]' : 'mt-2 text-2xl'}`}>
        No. Badge: {winner.participantBadge}
        {winner.participantUnit ? ` • ${winner.participantUnit}` : ''}
      </div>
      {productName && (
        <div className={`relative text-blue-100/85 ${compact ? 'mt-1 text-[9px]' : 'mt-3 text-xl'}`}>
          Hadiah: <span className="font-bold text-white">{productName}</span>
        </div>
      )}
      {showCountdown && (
        <div className={`relative flex flex-col items-center ${compact ? 'mt-1.5 gap-0.5' : 'mt-5 gap-2'}`}>
          <div
            key={secondsLeft}
            className={`animate-pim-card-enter flex items-center justify-center rounded-full border-2 border-[#FFDA55] bg-[#031B3A] font-mono font-extrabold tabular-nums text-[#FFDA55] ${
              compact ? 'h-7 w-7 text-sm' : 'h-16 w-16 text-4xl'
            }`}
          >
            {secondsLeft}
          </div>
          <div className={`font-semibold text-white/90 ${compact ? 'text-[8px]' : 'text-lg'}`}>
            Pengundian akan otomatis dilanjutkan
          </div>
        </div>
      )}
    </div>
  );
};

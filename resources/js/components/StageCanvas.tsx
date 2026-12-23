import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { Trophy } from 'lucide-react';
import { PIM_LOGO_URL, STAGE_BACKDROP_URL } from '../data/constants.ts';
import type { DrawResult, Participant, PimEvent, Prize, StageState } from '../types/index.ts';
import { PrizeVisual } from './PrizeVisual.tsx';
import { DrawHeading, FitHeight, WinnerList } from './DrawBoard.tsx';
import {
  GoldPodiumSvg,
  GoldWavesSvg,
} from './StageOrnaments.tsx';
import { BoxDraw3D, CARD_SHOW_MS } from './BoxDraw3D.tsx';
import { TicketReel } from './TicketReel.tsx';
import { TicketSvgDefs } from './TicketSvg.tsx';
import { WinnersRecap } from './WinnersRecap.tsx';
import { WinnerConfirmOverlay } from './WinnerConfirmOverlay.tsx';
import { WinnerRevealPopup } from './WinnerRevealPopup.tsx';
import { audioManager } from '../utils/audioManager.ts';

interface StageCanvasProps {
  event: PimEvent;
  prizes: Prize[];
  results: DrawResult[];
  stageState: StageState;
  rollingCandidates?: Participant[];
  compact?: boolean;
  enableAudio?: boolean;
  onCardClick?: (slotIndex: number) => void;
  onWinnerLanded?: (winner: DrawResult) => void;
  onConfirmWinner?: (resultId: string) => void;
  onDisqualifyWinner?: (resultId: string) => void;
}

const DUST_SEEDS = Array.from({ length: 28 }, (_, i) => ({
  left: (i * 3.7 + 2) % 97,
  bottom: (i * 8.5) % 80,
  size: (i % 3) + 2,
  delay: (i * 0.42) % 6,
  duration: 4.8 + (i % 5) * 1.3,
}));

export const StageCanvas: React.FC<StageCanvasProps> = ({
  event,
  prizes,
  results,
  stageState,
  rollingCandidates = [],
  compact = false,
  enableAudio = true,
  onCardClick,
  onWinnerLanded,
  onConfirmWinner,
  onDisqualifyWinner,
}) => {
  const rawId = useId();
  const ticketPrefix = useMemo(() => `pimtk-${rawId.replace(/[^a-zA-Z0-9]/g, '')}`, [rawId]);
  const canvasWrapRef = useRef<HTMLDivElement>(null);
  const confirmTimerRef = useRef<number>(0);

  const [showConfirmForId, setShowConfirmForId] = useState<string | null>(null);
  const [landedResultId, setLandedResultId] = useState<string | null>(null);
  const [popupResultId, setPopupResultId] = useState<string | null>(null);
  const closePopup = useCallback(() => setPopupResultId(null), []);

  const activePrize = useMemo(
    () => prizes.find((p) => p.id === stageState.activePrizeId) || prizes[0],
    [prizes, stageState.activePrizeId],
  );
  const isBox = activePrize?.drawStyle === 'BOX_3D';

  // Raw active winner (needed by TicketReel to land on exact CSPRNG winner)
  const activeWinner = useMemo(() => {
    if (!activePrize || stageState.activeSlotIndex === null) return null;
    return (
      results.find(
        (r) =>
          r.prizeId === activePrize.id &&
          r.slotIndex === stageState.activeSlotIndex &&
          (r.status === 'PENDING' || r.status === 'CONFIRMED'),
      ) || null
    );
  }, [results, activePrize, stageState.activeSlotIndex]);

  // A result is hidden from visible winner lists/slots until the TicketReel lands on it
  const isResultHidden = useCallback(
    (r: DrawResult) =>
      r.id === popupResultId ||
      (Boolean(stageState.pendingWinnerResultId) &&
        r.id === stageState.pendingWinnerResultId &&
        landedResultId !== r.id),
    [stageState.pendingWinnerResultId, landedResultId, popupResultId],
  );

  const prizeWinnersMap = useMemo(() => {
    const map = new Map<number, DrawResult>();
    if (!activePrize) return map;
    results
      .filter(
        (r) =>
          r.prizeId === activePrize.id &&
          (r.status === 'PENDING' || r.status === 'CONFIRMED') &&
          !isResultHidden(r),
      )
      .forEach((r) => {
        map.set(r.slotIndex, r);
      });
    return map;
  }, [results, activePrize, isResultHidden]);

  const confirmedAll = useMemo(
    () =>
      results
        .filter((r) => (r.status === 'CONFIRMED' || r.status === 'PENDING') && !isResultHidden(r))
        .sort((a, b) => a.drawOrder - b.drawOrder),
    [results, isResultHidden],
  );

  const isSpinPhase =
    stageState.phase === 'SELECTION' ||
    stageState.phase === 'SUSPENSE' ||
    stageState.phase === 'COUNTDOWN';

  const isWinnerRevealed =
    activeWinner !== null &&
    !isResultHidden(activeWinner) &&
    stageState.phase === 'REVEAL' &&
    stageState.viewMode === 'DRAWING';

  const isRevealPhase =
    stageState.phase === 'REVEAL' &&
    stageState.viewMode === 'DRAWING' &&
    activeWinner !== null;

  // Only animate a winner whose draw this screen actually saw. After a refresh the
  // last winner is already revealed, so it must not spin and pop up again.
  const seenDrawRef = useRef<string | null>(null);
  if (stageState.pendingWinnerResultId) seenDrawRef.current = stageState.pendingWinnerResultId;
  const isOldReveal =
    stageState.phase === 'REVEAL' &&
    !stageState.pendingWinnerResultId &&
    activeWinner !== null &&
    seenDrawRef.current !== activeWinner.id;

  const winnerTarget = useMemo(() => {
    if (!activeWinner) return null;
    return {
      badge: activeWinner.participantBadge,
      name: activeWinner.participantName,
      dept: activeWinner.participantUnit,
    };
  }, [activeWinner]);

  // Reset local landed flag when a new spin starts or goes idle
  useEffect(() => {
    if (isSpinPhase || stageState.phase === 'IDLE') {
      setLandedResultId(null);
      setPopupResultId(null);
    }
  }, [isSpinPhase, stageState.phase]);

  // Clear confirmation overlay when leaving REVEAL phase or winner is no longer PENDING
  useEffect(() => {
    if (!isRevealPhase || !activeWinner || activeWinner.status !== 'PENDING') {
      window.clearTimeout(confirmTimerRef.current);
      setShowConfirmForId(null);
    }
  }, [isRevealPhase, activeWinner]);

  useEffect(() => () => window.clearTimeout(confirmTimerRef.current), []);

  // Box 3D: every winner's card stays CARD_SHOW_MS; after the last one the recap list of all winners takes over
  useEffect(() => {
    if (!isBox || !popupResultId) return;
    const t = window.setTimeout(() => setPopupResultId(null), CARD_SHOW_MS);
    return () => window.clearTimeout(t);
  }, [isBox, popupResultId]);

  // A held card must not keep hiding its winner once the operator moves to another prize or view
  useEffect(() => {
    setPopupResultId(null);
  }, [activePrize?.id, stageState.viewMode]);

  const fireConfetti = useCallback(() => {
    if (compact) return;
    const intensity = Math.max(0.25, event.settings.confettiIntensity / 100);
    const isGrand = Boolean(activePrize?.isGrandPrize);
    const fire = (originX: number) => {
      confetti({
        particleCount: Math.round((isGrand ? 120 : 75) * intensity),
        spread: isGrand ? 100 : 74,
        startVelocity: isGrand ? 50 : 40,
        origin: { x: originX, y: 0.64 },
        colors: ['#FFDA55', '#FFE58A', '#FFFFFF', '#4F93F0', '#2A71CF', '#34D399'],
        zIndex: 90,
      });
    };
    fire(0.14);
    fire(0.86);
    if (isGrand && event.settings.fireworksEnabled) {
      window.setTimeout(() => fire(0.5), 420);
      window.setTimeout(() => {
        fire(0.25);
        fire(0.75);
      }, 900);
    }
  }, [compact, event.settings.confettiIntensity, event.settings.fireworksEnabled, activePrize?.isGrandPrize]);

  const handleReelLanded = useCallback(() => {
    if (activeWinner) {
      setLandedResultId(activeWinner.id);
      // Box 3D shows the winner card itself (no popup), but the name still stays out of the list meanwhile
      setPopupResultId(activeWinner.id);
      onWinnerLanded?.(activeWinner);
    }
    fireConfetti();
    if (enableAudio && !isBox) {
      audioManager.play(activePrize?.isGrandPrize ? 'grandPrize' : 'reveal', event.settings.audio);
    }
    // Winners are auto-confirmed via RFID attendance — no confirmation popup needed
  }, [
    activeWinner,
    isBox,
    onWinnerLanded,
    fireConfetti,
    enableAudio,
    activePrize?.isGrandPrize,
    event.settings.audio,
  ]);

  if (stageState.blankScreen || stageState.viewMode === 'BLANK') {
    return (
      <div className="relative h-full w-full bg-black flex items-center justify-center select-none overflow-hidden" />
    );
  }

  const isGrand = Boolean(activePrize?.isGrandPrize);
  const quota = activePrize?.quota || 1;
  const drawnCount = prizeWinnersMap.size;
  const isSim = stageState.mode === 'SIMULATION';
  const showFx = !event.settings.reducedMotion && !event.settings.performanceMode;
  const showParticles = showFx && event.settings.particleIntensity > 0;

  // Next 0-based slot number shown on reel header & stub
  const displaySlotIndex = (() => {
    // The slot being drawn (spinning, or its winner not shown yet / still on screen). Once that winner is done the
    // heading moves on to the next free slot by itself, instead of waiting for "Buka Kartu Berikutnya".
    const slotInProgress =
      stageState.activeSlotIndex !== null &&
      !isOldReveal &&
      (isSpinPhase ||
        (stageState.phase === 'REVEAL' &&
          (Boolean(popupResultId) || (activeWinner !== null && landedResultId !== activeWinner.id))));
    if (slotInProgress) return stageState.activeSlotIndex as number;
    for (let i = 0; i < quota; i++) {
      if (!prizeWinnersMap.has(i)) return i;
    }
    return Math.max(0, quota - 1);
  })();
  const displaySlotNumber = displaySlotIndex + 1;

  const confirmOverlayWinner: DrawResult | null = null;
  void showConfirmForId;
  void isWinnerRevealed;

  const isAllWinnersView = stageState.viewMode === 'ALL_WINNERS';

  // All drawn and shown: hide the reel/box so the winners can be read and photographed
  const drawFinished =
    drawnCount >= quota &&
    !isSpinPhase &&
    !popupResultId &&
    !(stageState.phase === 'REVEAL' && !isOldReveal && activeWinner && landedResultId !== activeWinner.id);
  const showBoxLayer =
    isBox && Boolean(activePrize) && !drawFinished &&
    (stageState.viewMode === 'CARDS_READY' || stageState.viewMode === 'DRAWING');

  return (
    <div
      ref={canvasWrapRef}
      className={`relative h-full w-full overflow-hidden bg-[#02142E] text-white select-none flex flex-col justify-between antialiased ${
        compact ? 'text-[10px]' : ''
      }`}
    >
      <TicketSvgDefs prefix={ticketPrefix} />

      {/* Stage Hero Backdrop Image */}
      <img
        src={STAGE_BACKDROP_URL}
        alt=""
        aria-hidden="true"
        referrerPolicy="no-referrer"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-90 transition-opacity duration-700"
      />

      {/* Balanced Navy & Warm Gold Stage Readability Vignette */}
      <div
        className="pointer-events-none absolute inset-0 transition-all duration-700"
        style={{
          background:
            isGrand || isRevealPhase
              ? 'radial-gradient(ellipse 76% 62% at 50% 44%, rgba(27,59,111,0.34) 0%, rgba(4,24,54,0.62) 55%, rgba(2,14,34,0.88) 100%)'
              : 'radial-gradient(ellipse 80% 64% at 50% 42%, rgba(6,33,73,0.32) 0%, rgba(3,27,58,0.58) 56%, rgba(2,14,34,0.86) 100%)',
        }}
      />

      {/* Per-event theme backdrop, darkened so stage text stays readable */}
      {event.settings.stageBackgroundUrl && (
        <div
          className="absolute inset-0 bg-cover bg-center"
          style={{
            backgroundImage: `linear-gradient(rgba(2,14,34,0.55), rgba(2,14,34,0.75)), url("${event.settings.stageBackgroundUrl}")`,
          }}
        />
      )}

      {/* Subtle Warm Gold Studio Key Light behind Center Reel */}
      <div
        className="pointer-events-none absolute inset-0 transition-opacity duration-700"
        style={{
          background:
            isGrand || isRevealPhase
              ? 'radial-gradient(circle 48% at 50% 48%, rgba(255,212,64,0.2) 0%, rgba(255,204,0,0.05) 42%, transparent 72%)'
              : 'radial-gradient(circle 42% at 50% 48%, rgba(0,153,229,0.14) 0%, transparent 70%)',
        }}
      />

      {/* Rotating Conic LED Halo Aura */}
      {showFx && (
        <div
          className="animate-pim-aura pointer-events-none absolute left-1/2 top-1/2 h-[140vmax] w-[140vmax] opacity-25"
          style={{
            background: isGrand
              ? 'conic-gradient(from 0deg, transparent 0deg 55deg, rgba(255,204,0,0.24) 80deg, transparent 130deg 230deg, rgba(0,153,229,0.2) 265deg, transparent 320deg 360deg)'
              : 'conic-gradient(from 0deg, transparent 0deg 65deg, rgba(0,153,229,0.22) 95deg, transparent 145deg 235deg, rgba(247,185,40,0.14) 270deg, transparent 320deg 360deg)',
          }}
        />
      )}

      {/* Animated Stage Spotlights */}
      {showFx && (
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div
            className="animate-pim-beam absolute -top-28 left-[14%] h-[135%] w-[16%] origin-top"
            style={{
              background: isGrand
                ? 'linear-gradient(180deg, rgba(255,204,0,0.28), transparent 72%)'
                : 'linear-gradient(180deg, rgba(0,153,229,0.25), transparent 72%)',
              filter: 'blur(26px)',
            }}
          />
          <div
            className="animate-pim-beam absolute -top-28 right-[14%] h-[135%] w-[16%] origin-top"
            style={{
              animationDelay: '2.8s',
              background: isGrand
                ? 'linear-gradient(180deg, rgba(255,227,148,0.26), transparent 72%)'
                : 'linear-gradient(180deg, rgba(247,185,40,0.18), transparent 72%)',
              filter: 'blur(26px)',
            }}
          />
          <div
            className="animate-pim-beam absolute -top-28 left-[42%] h-[130%] w-[16%] origin-top"
            style={{
              animationDelay: '4.8s',
              background:
                isSpinPhase || isRevealPhase
                  ? 'linear-gradient(180deg, rgba(255,204,0,0.22), transparent 68%)'
                  : 'linear-gradient(180deg, rgba(0,153,229,0.14), transparent 68%)',
              filter: 'blur(30px)',
            }}
          />
        </div>
      )}

      {/* Gold Dust Particles */}
      {showParticles && (
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          {DUST_SEEDS.slice(
            0,
            Math.round((event.settings.particleIntensity / 100) * DUST_SEEDS.length),
          ).map((d, i) => (
            <span
              key={i}
              className="animate-pim-dust absolute rounded-full bg-[#FFE394]"
              style={
                {
                  left: `${d.left}%`,
                  bottom: `${d.bottom}%`,
                  width: `${d.size}px`,
                  height: `${d.size}px`,
                  animationDelay: `${d.delay}s`,
                  '--dust-duration': `${d.duration}s`,
                  boxShadow: '0 0 10px rgba(255,204,0,0.85)',
                } as React.CSSProperties
              }
            />
          ))}
        </div>
      )}

      {/* Stage LED Frame Borders + Crisp Gold Corner Accents */}
      <div className="pointer-events-none absolute inset-2 xl:inset-4 rounded-2xl border border-white/12 z-10">
        <span className={`absolute -top-px -left-px border-t-2 border-l-2 border-[#FFDA55]/75 rounded-tl-2xl ${compact ? 'h-4 w-4' : 'h-8 w-8 xl:h-10 xl:w-10'}`} />
        <span className={`absolute -top-px -right-px border-t-2 border-r-2 border-[#FFDA55]/75 rounded-tr-2xl ${compact ? 'h-4 w-4' : 'h-8 w-8 xl:h-10 xl:w-10'}`} />
        <span className={`absolute -bottom-px -left-px border-b-2 border-l-2 border-[#FFDA55]/75 rounded-bl-2xl ${compact ? 'h-4 w-4' : 'h-8 w-8 xl:h-10 xl:w-10'}`} />
        <span className={`absolute -bottom-px -right-px border-b-2 border-r-2 border-[#FFDA55]/75 rounded-br-2xl ${compact ? 'h-4 w-4' : 'h-8 w-8 xl:h-10 xl:w-10'}`} />
      </div>

      {/* Simulation Badge on Stage */}
      {isSim && (
        <div className="pointer-events-none absolute top-3 right-3 z-40 rounded border border-amber-300/70 bg-amber-500/90 px-2.5 py-0.5 font-mono text-[10px] font-bold tracking-widest text-[#031B3A] uppercase">
          MODE SIMULASI
        </div>
      )}

      {/* Top Header Strip */}
      {/* Box 3D: full-screen transparent WebGL layer (above the stage background, below the heading) */}
      {showBoxLayer && activePrize && (
        <div className="pointer-events-none absolute inset-0 z-[15]">
                <BoxDraw3D
                  phase={isOldReveal ? 'IDLE' : stageState.phase}
                  resultId={isOldReveal ? null : activeWinner?.id ?? null}
                  winner={isOldReveal ? null : winnerTarget}
                  prizeName={activePrize.productName}
                  label={activePrize.productName}
                  slotNumber={displaySlotNumber}
                  boxStyle={activePrize.boxStyle}
                  muted={!enableAudio || event.settings.audio.muted}
                  volume={(event.settings.audio.masterVolume / 100) * (event.settings.audio.sfxVolume / 100)}
                  lowPower={compact}
                  onLanded={handleReelLanded}
                />
        </div>
      )}

      <header
        className={`relative z-20 flex items-center justify-between shrink-0 ${
          isAllWinnersView
            ? compact
              ? 'px-3 pt-2 pb-0.5'
              : 'px-8 xl:px-12 pt-4 xl:pt-5 pb-1'
            : compact
            ? 'px-4 pt-3'
            : 'px-8 xl:px-14 pt-6 xl:pt-8'
        }`}
      >
        <div className="flex items-center gap-2.5">
          <div
            className={`${
              isAllWinnersView
                ? compact
                  ? 'h-6 w-6'
                  : 'h-11 w-11 xl:h-12 xl:w-12'
                : compact
                ? 'h-8 w-8'
                : 'h-14 w-14 xl:h-16 xl:w-16'
            } flex items-center justify-center shrink-0`}
          >
            <img
              src={PIM_LOGO_URL}
              alt="PT Pupuk Iskandar Muda"
              className="h-full w-full object-contain drop-shadow-[0_4px_14px_rgba(0,0,0,0.55)]"
            />
          </div>
          {event.settings.eventLogoUrl && (
            <img
              src={event.settings.eventLogoUrl}
              alt={`Logo ${event.name}`}
              className={`${compact ? 'h-8' : 'h-14 xl:h-16'} w-auto max-w-[40%] object-contain shrink-0 drop-shadow-[0_4px_14px_rgba(0,0,0,0.55)]`}
            />
          )}
          <div className="leading-tight">
            <div
              className={`font-semibold tracking-[0.18em] text-[#FFE394] uppercase ${
                compact ? 'text-[8px]' : 'text-xs xl:text-sm'
              }`}
            >
              PT Pupuk Iskandar Muda
            </div>
            <div
              className={`font-[var(--font-stage)] font-bold text-white ${
                compact ? 'text-xs' : 'text-lg xl:text-2xl'
              }`}
            >
              {event.name}
            </div>
          </div>
        </div>
        <div className="text-right shrink-0">
          {isAllWinnersView ? (
            <div
              className={`inline-flex items-center border border-[#FFDA55]/85 bg-gradient-to-b from-[#0A3061]/90 to-[#031A38]/90 text-white shadow-[0_0_16px_rgba(255,218,85,0.25)] rounded-full ${
                compact ? 'px-2 py-0.5 gap-1' : 'px-4 py-1.5 gap-2'
              }`}
            >
              <Trophy className={`text-[#FFDA55] ${compact ? 'h-2.5 w-2.5' : 'h-4 w-4'}`} />
              <span
                className={`font-[var(--font-stage)] font-extrabold tabular-nums whitespace-nowrap ${
                  compact ? 'text-[10px]' : 'text-lg xl:text-2xl'
                }`}
              >
                {confirmedAll.length} Pemenang
              </span>
            </div>
          ) : (
            <div
              className={`font-mono font-semibold text-[#FFCC00] tabular-nums ${
                compact ? 'text-[10px]' : 'text-sm xl:text-base'
              }`}
            >
              {event.year}
            </div>
          )}
        </div>
        {isAllWinnersView && (
          <div className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 flex justify-center">
            <h1
              className={`font-[var(--font-stage)] font-extrabold text-white tracking-tight drop-shadow-[0_4px_14px_rgba(0,0,0,0.45)] ${
                compact ? 'text-base' : 'text-4xl xl:text-5xl'
              }`}
            >
              Rekap Pemenang
            </h1>
          </div>
        )}
      </header>

      {/* Main Stage Center Content */}
      <div
        className={`relative z-20 flex-1 min-h-0 flex flex-col items-center justify-center ${
          isAllWinnersView
            ? compact
              ? 'py-1 overflow-hidden'
              : 'py-2 xl:py-3 overflow-hidden'
            : compact
            ? 'py-1'
            : 'py-2'
        }`}
      >
        {stageState.viewMode === 'OPENING' && (
          <div className="text-center flex flex-col items-center animate-pim-card-enter px-6">
            <div className="relative flex items-center justify-center">
              {showFx && (
                <div
                  className={`animate-pim-pulse-ring absolute rounded-full border-2 border-[#FFCC00]/55 ${
                    compact ? 'h-20 w-20' : 'h-44 w-44 xl:h-52 xl:w-52'
                  }`}
                />
              )}
              <div
                className={`${
                  compact ? 'h-16 w-16 mb-3' : 'h-32 w-32 xl:h-40 xl:w-40 mb-6'
                } relative flex items-center justify-center ${
                  showFx ? 'animate-pim-float' : ''
                }`}
              >
                <img
                  src={PIM_LOGO_URL}
                  alt="Logo PT PIM"
                  className="h-full w-full object-contain drop-shadow-[0_0_32px_rgba(255,204,0,0.55)]"
                />
              </div>
            </div>
            <div
              className={`font-semibold tracking-[0.26em] text-[#FFE394] uppercase ${
                compact ? 'text-[9px]' : 'text-sm xl:text-base'
              }`}
            >
              Selamat Datang
            </div>
            <h1
              className={`mt-2 font-[var(--font-stage)] font-extrabold tracking-tight text-white [text-wrap:balance] ${
                compact ? 'text-xl' : 'text-5xl xl:text-6xl'
              }`}
            >
              {event.name}
            </h1>
            <div className="relative mt-4 h-[2px] w-44 overflow-hidden rounded-full bg-white/15">
              {showFx && (
                <div className="animate-pim-sweep h-full w-1/2 bg-gradient-to-r from-transparent via-[#FFCC00] to-transparent" />
              )}
            </div>
            <p
              className={`mt-3 text-blue-100/85 ${
                compact ? 'text-[10px]' : 'text-lg xl:text-xl'
              }`}
            >
              {event.subtitle}
            </p>
          </div>
        )}

        {stageState.viewMode === 'PRIZE_SHOWCASE' && activePrize && (
          <div className="relative w-full h-full flex items-center justify-center overflow-hidden animate-pim-card-enter">
            {/* Sweeping Golden Horizon Waves */}
            <GoldWavesSvg
              className={`absolute inset-x-0 bottom-0 w-full ${
                compact ? 'h-16' : 'h-44 xl:h-52'
              }`}
            />

            {/* Split 2-Column Broadcast Hero Showcase */}
            <div
              className={`relative z-10 w-full max-w-6xl mx-auto grid grid-cols-12 items-center ${
                compact ? 'px-4 gap-3' : 'px-10 xl:px-14 gap-8 xl:gap-12'
              }`}
            >
              {/* Left: Prize on Glowing 3D Golden Podium */}
              <div className="col-span-6 relative flex flex-col items-center justify-center">
                {/* Dramatic Spotlight Cone behind Product */}
                <div
                  className="pointer-events-none absolute -top-16 left-1/2 -translate-x-1/2 w-[125%] h-[135%] opacity-55"
                  style={{
                    background:
                      'radial-gradient(ellipse 52% 62% at 48% 42%, rgba(92,175,255,0.45) 0%, rgba(255,218,85,0.12) 48%, transparent 74%)',
                  }}
                />
                <div
                  className={`relative z-10 flex items-end justify-center ${
                    showFx ? 'animate-pim-float' : ''
                  } ${
                    compact
                      ? 'h-[155px] w-[190px] mb-[-22px]'
                      : 'h-[350px] w-[420px] xl:h-[420px] xl:w-[500px] mb-[-48px]'
                  }`}
                >
                  <PrizeVisual
                    prize={activePrize}
                    className="max-h-full max-w-full w-auto h-full"
                    darkBg
                    transparentBg
                  />
                </div>
                <GoldPodiumSvg
                  variant={isGrand ? 'grand' : 'showcase'}
                  className={`relative z-0 ${compact ? 'w-[180px]' : 'w-[360px] xl:w-[440px]'}`}
                />
              </div>

              {/* Right: Editorial Gold & White Hero Typography */}
              <div className="col-span-6 flex flex-col items-center text-center">
                <div
                  className={`flex items-center justify-center font-bold tracking-[0.26em] uppercase text-[#FFDA55] ${
                    compact ? 'gap-1.5 text-[10px]' : 'gap-3 text-lg xl:text-2xl'
                  }`}
                >
                  <span className={`h-px bg-gradient-to-r from-transparent to-[#FFDA55] ${compact ? 'w-6' : 'w-14 xl:w-20'}`} />
                  <span className="text-[0.8em]">◆</span>
                  <span>{isGrand ? 'Grand Door Prize' : event.luckyDrawTitle}</span>
                  <span className="text-[0.8em]">◆</span>
                  <span className={`h-px bg-gradient-to-l from-transparent to-[#FFDA55] ${compact ? 'w-6' : 'w-14 xl:w-20'}`} />
                </div>

                <div
                  className={`font-[var(--font-stage)] font-extrabold uppercase tracking-[0.06em] bg-gradient-to-b from-[#FFF3BA] via-[#FFD859] to-[#E09F15] bg-clip-text text-transparent ${
                    compact ? 'mt-1 text-2xl leading-none' : 'mt-3 text-5xl xl:text-7xl leading-none'
                  }`}
                >
                  {activePrize.tierName}
                </div>

                <h2
                  className={`font-[var(--font-stage)] font-extrabold text-white tracking-tight drop-shadow-[0_6px_18px_rgba(0,0,0,0.45)] ${
                    compact ? 'mt-0.5 text-3xl leading-[1.06]' : 'mt-2 text-6xl xl:text-8xl leading-[1.05]'
                  }`}
                >
                  {activePrize.productName}
                </h2>

                {activePrize.description && (
                  <p
                    className={`text-blue-100 max-w-xl [text-wrap:balance] ${
                      compact ? 'mt-1.5 text-[11px] leading-snug' : 'mt-4 text-xl xl:text-3xl leading-snug'
                    }`}
                  >
                    {activePrize.description}
                  </p>
                )}

                {/* Metallic Gold Winner Quota Pill */}
                <div
                  className={`inline-flex items-center rounded-full border border-[#FFF2B2]/90 bg-gradient-to-b from-[#FFE98E] via-[#F9C623] to-[#C88809] text-[#031B3A] shadow-[0_10px_28px_rgba(249,198,35,0.42),inset_0_2px_2px_rgba(255,255,255,0.65)] ${
                    compact ? 'mt-2.5 px-4 py-1 gap-2' : 'mt-6 px-8 py-3 gap-4'
                  }`}
                >
                  <Trophy className={compact ? 'h-4 w-4 shrink-0' : 'h-8 w-8 xl:h-10 xl:w-10 shrink-0'} />
                  <span className={`w-px bg-[#031B3A]/35 ${compact ? 'h-3' : 'h-6 xl:h-7'}`} />
                  <span
                    className={`font-[var(--font-stage)] font-extrabold whitespace-nowrap tabular-nums ${
                      compact ? 'text-sm' : 'text-3xl xl:text-4xl'
                    }`}
                  >
                    {activePrize.quota} Pemenang
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TICKET REEL LUCKY DRAW: prize on top, reel, then the numbered winner list */}
        {(stageState.viewMode === 'CARDS_READY' || stageState.viewMode === 'DRAWING') &&
          activePrize &&
          (() => {
            const finished = drawFinished;
            // Box 3D: only the heading here; the box itself is a full-screen layer (see below the frame)
            if (isBox && !finished) {
              return (
                <div className={`relative w-full h-full flex flex-col items-center justify-start ${compact ? 'pt-1' : 'pt-[2vh]'}`}>
                  <DrawHeading
                    prize={activePrize}
                    title={
                      popupResultId && activeWinner?.id === popupResultId
                        ? `Selamat, Pemenang #${activeWinner.slotIndex + 1}!`
                        : `Siapa Pemenang #${displaySlotNumber}?`
                    }
                    big={false}
                    compact={compact}
                  />
                  {drawnCount > 0 && (
                    <div className={`absolute inset-x-0 z-[25] flex justify-center ${compact ? 'bottom-[1%]' : 'bottom-[2.5vh]'}`}>
                      <div className="w-full max-w-[78%]">
                        <WinnerList
                          quota={quota}
                          winners={prizeWinnersMap}
                          currentSlot={displaySlotIndex}
                          spinning={isSpinPhase}
                          big={false}
                          compact={compact}
                        />
                      </div>
                    </div>
                  )}
                </div>
              );
            }
            return (
              <FitHeight>
                <DrawHeading
                  prize={activePrize}
                  title={
                    finished
                      ? `Selamat kepada ${quota} Pemenang ${activePrize.tierName}!`
                      : `Siapa Pemenang #${displaySlotNumber}?`
                  }
                  big={finished}
                  compact={compact}
                />
                {!finished && (
                  <div className={`w-full ${compact ? 'mb-1.5' : 'mb-3.5'}`}>
                <TicketReel
                  candidates={rollingCandidates}
                  prizeName={activePrize.productName}
                  slotNumber={displaySlotNumber}
                  quota={quota}
                  phase={isOldReveal ? 'IDLE' : stageState.phase}
                  winnerTarget={isOldReveal ? null : winnerTarget}
                  isGrand={isGrand}
                  compact={compact}
                  reducedMotion={event.settings.reducedMotion}
                  audioSettings={event.settings.audio}
                  enableAudio={enableAudio}
                  stopDurationMs={stageState.stopDurationMs ?? 2800}
                  ticketPrefix={ticketPrefix}
                  onLanded={handleReelLanded}
                />
                  </div>
                )}
                {(!isBox || finished) && (
                <WinnerList
                  quota={quota}
                  winners={prizeWinnersMap}
                  currentSlot={displaySlotIndex}
                  highlightId={finished ? undefined : activeWinner?.id}
                  spinning={isSpinPhase || (isRevealPhase && !isWinnerRevealed)}
                  big={finished}
                  compact={compact}
                  onPick={onCardClick}
                />
                )}
              </FitHeight>
            );
          })()}

        {/* ALL WINNERS RECAP — GRAND DOOR PRIZE PODIUM HERO + 3x2 PRIZE-IMAGE CARDS (Matches Reference) */}
        {stageState.viewMode === 'ALL_WINNERS' && (() => {
          const orderedPrizes = [...prizes].sort((a, b) => a.order - b.order);
          const groupedAll = orderedPrizes
            .map((prize) => ({
              prize,
              winners: confirmedAll
                .filter((w) => w.prizeId === prize.id)
                .sort((a, b) => a.slotIndex - b.slotIndex),
            }))
            .filter((g) => g.winners.length > 0);

          const grandGroups = groupedAll.filter((g) => g.prize.isGrandPrize);
          // Order regular categories top-down (Hadiah 1, Hadiah 2, Hadiah 3, ..., Hadiah 6)
          const regularGroups = groupedAll
            .filter((g) => !g.prize.isGrandPrize)
            .sort((a, b) => b.prize.order - a.prize.order);

          return (
            <div
              className={`relative w-full h-full mx-auto overflow-hidden animate-pim-card-enter ${
                compact ? 'px-1' : 'px-2'
              }`}
            >
              <GoldWavesSvg
                className={`absolute inset-x-0 bottom-0 w-full opacity-55 ${compact ? 'h-12' : 'h-28'}`}
              />
              {groupedAll.length === 0 ? (
                <div className="relative z-10 h-full flex items-center justify-center">
                  <div
                    className={`w-full max-w-xl rounded-2xl border border-dashed border-[#FFDA55]/35 bg-[#042147]/60 text-center ${
                      compact ? 'py-5 px-3' : 'py-12 px-8'
                    }`}
                  >
                    <Trophy
                      className={`mx-auto text-[#FFDA55]/60 ${compact ? 'h-5 w-5 mb-1.5' : 'h-10 w-10 mb-3'}`}
                    />
                    <div className={`font-semibold text-white/90 ${compact ? 'text-[11px]' : 'text-2xl'}`}>
                      Belum ada pemenang tercatat
                    </div>
                    <div className={`text-blue-200/70 mt-0.5 ${compact ? 'text-[8px]' : 'text-base'}`}>
                      Rekap seluruh kategori akan tampil otomatis setelah pengundian selesai.
                    </div>
                  </div>
                </div>
              ) : (
                <div className="relative z-10 h-full">
                  <WinnersRecap grand={grandGroups} regular={regularGroups} />
                </div>
              )}
            </div>
          );
        })()}

        {(stageState.viewMode === 'SPONSOR' || stageState.viewMode === 'INTERMISSION') && (
          <div className="text-center max-w-3xl px-6 animate-pim-card-enter">
            <div
              className={`tracking-[0.26em] text-[#FFE394] uppercase font-semibold ${
                compact ? 'text-[9px]' : 'text-sm'
              }`}
            >
              {stageState.viewMode === 'SPONSOR' ? 'Didukung Oleh' : 'Jeda Acara'}
            </div>
            <h2
              className={`mt-2 font-[var(--font-stage)] font-extrabold text-white ${
                compact ? 'text-xl' : 'text-5xl'
              }`}
            >
              {stageState.viewMode === 'SPONSOR'
                ? 'PT Pupuk Iskandar Muda'
                : 'Sesi Selanjutnya Segera Dimulai'}
            </h2>
            <div className="mx-auto relative mt-4 h-[2px] w-40 overflow-hidden rounded-full bg-white/15">
              {showFx && (
                <div className="animate-pim-sweep h-full w-1/2 bg-gradient-to-r from-transparent via-[#FFCC00] to-transparent" />
              )}
            </div>
            <p className={`mt-3 text-blue-100/80 ${compact ? 'text-[10px]' : 'text-xl'}`}>
              {event.settings.tagline}
            </p>
          </div>
        )}

        {stageState.viewMode === 'CLOSING' && (
          <div className="text-center max-w-3xl px-6 animate-pim-card-enter">
            <div
              className={`${
                compact ? 'h-12 w-12 mb-2' : 'h-24 w-24 mb-5'
              } mx-auto flex items-center justify-center ${
                showFx ? 'animate-pim-float' : ''
              }`}
            >
              <img
                src={PIM_LOGO_URL}
                alt="Logo PT PIM"
                className="h-full w-full object-contain drop-shadow-[0_0_28px_rgba(255,204,0,0.5)]"
              />
            </div>
            <h2
              className={`font-[var(--font-stage)] font-extrabold text-white ${
                compact ? 'text-xl' : 'text-5xl'
              }`}
            >
              Terima Kasih
            </h2>
            <p
              className={`mt-2 text-[#FFE394] font-medium ${
                compact ? 'text-[10px]' : 'text-xl'
              }`}
            >
              Atas Kehadiran &amp; Partisipasi Anda dalam {event.name}
            </p>
          </div>
        )}
      </div>

      {/* Winner popup: shown after the reel lands, before the name joins the list */}
      {!isBox && popupResultId && activeWinner?.id === popupResultId && activePrize && (
        <WinnerRevealPopup
          winner={activeWinner}
          tierName={activePrize.tierName}
          productName={activePrize.productName}
          quota={activePrize.quota}
          isGrand={isGrand}
          compact={compact}
          ticketPrefix={ticketPrefix}
          autoCloseMs={stageState.autoRunning ? 3000 : 8000}
          showCountdown={
            stageState.autoRunning &&
            !stageState.paused &&
            results.filter(
              (r) => r.prizeId === activePrize.id && (r.status === 'PENDING' || r.status === 'CONFIRMED'),
            ).length < activePrize.quota
          }
          onClose={closePopup}
        />
      )}

      {/* Confirmation Overlay (Exact Reference Design) */}
      {confirmOverlayWinner && activePrize && (
        <WinnerConfirmOverlay
          winner={confirmOverlayWinner}
          tierName={activePrize.tierName}
          quota={activePrize.quota}
          isGrand={isGrand}
          compact={compact}
          callSeconds={30}
          ticketPrefix={ticketPrefix}
          onConfirmYes={onConfirmWinner}
          onConfirmNo={onDisqualifyWinner}
        />
      )}

      {/* Bottom Footer Progress Strip */}
      <footer
        className={`relative z-20 flex items-center justify-between border-t border-white/12 shrink-0 ${
          isAllWinnersView
            ? compact
              ? 'px-3 py-1 text-[6.5px]'
              : 'px-8 xl:px-12 py-2.5 text-xs'
            : compact
            ? 'px-4 py-2 text-[8px]'
            : 'px-8 xl:px-14 py-4 text-xs xl:text-sm'
        }`}
      >
        <div className="text-blue-100/75 truncate">{event.settings.tagline}</div>
        {activePrize &&
          (stageState.viewMode === 'CARDS_READY' || stageState.viewMode === 'DRAWING') && (
            <div className="flex items-center gap-3 font-mono font-semibold text-[#FFE394] tabular-nums shrink-0 ml-4">
              <span>
                Pemenang: {drawnCount} / {activePrize.quota}
              </span>
            </div>
          )}
      </footer>
    </div>
  );
};

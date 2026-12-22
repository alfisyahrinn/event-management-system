import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { EventSettings, Participant, StageState } from '../types/index.ts';
import { audioManager } from '../utils/audioManager.ts';
import { TicketCard } from './TicketSvg.tsx';

const VISIBLE = 9;
const SPIN_SPEED = 14; // cards per second at full speed

const mod = (n: number, m: number) => ((n % m) + m) % m;

function deterministicShuffle<T>(items: T[], seedStr: string): T[] {
  const arr = items.slice();
  let h = 2166136261;
  for (let i = 0; i < seedStr.length; i++) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  for (let i = arr.length - 1; i > 0; i--) {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    const j = (h >>> 0) % (i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export interface ReelWinnerTarget {
  badge: string;
  name: string;
  dept: string;
}

interface TicketReelProps {
  candidates: Participant[];
  prizeName: string;
  slotNumber: number; // 1-based slot being drawn
  quota: number;
  phase: StageState['phase'];
  winnerTarget: ReelWinnerTarget | null;
  isGrand?: boolean;
  compact?: boolean;
  reducedMotion?: boolean;
  audioSettings: EventSettings['audio'];
  enableAudio?: boolean;
  stopDurationMs?: number;
  ticketPrefix: string;
  onLanded?: () => void;
}

interface ReelItem {
  badge: string;
  name: string;
  dept: string;
}

export const TicketReel: React.FC<TicketReelProps> = ({
  candidates,
  prizeName,
  slotNumber,
  quota,
  phase,
  winnerTarget,
  isGrand = false,
  compact = false,
  reducedMotion = false,
  audioSettings,
  enableAudio = true,
  stopDurationMs = 2800,
  ticketPrefix,
  onLanded,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const slotRefs = useRef<(HTMLDivElement | null)[]>([]);
  const rafRef = useRef<number>(0);

  // Physics state kept in refs for silky 60fps transforms
  const posRef = useRef<number>(0);
  const velRef = useRef<number>(0);
  const lastBaseRef = useRef<number>(0);
  const lastTickRef = useRef<number>(0);
  const modeRef = useRef<'idle' | 'spinning' | 'stopping' | 'landed'>('idle');
  const targetIdxRef = useRef<number | null>(null);
  const overridesRef = useRef<Map<number, ReelItem>>(new Map());
  const onLandedRef = useRef(onLanded);
  onLandedRef.current = onLanded;

  const [size, setSize] = useState({ cw: compact ? 155 : 380, step: compact ? 172 : 426 });
  const [baseIdx, setBaseIdx] = useState(0);
  const [isSpinningVisual, setIsSpinningVisual] = useState(false);
  const [landedWinIdx, setLandedWinIdx] = useState<number | null>(null);

  const poolItems = useMemo<ReelItem[]>(() => {
    const mapped = candidates.map((p) => ({
      badge: p.badge,
      name: p.name,
      dept: p.unitKerja,
    }));
    const list = deterministicShuffle(mapped, `${prizeName}-${slotNumber}-${candidates.length}`);
    if (list.length > 0) return list;
    if (winnerTarget) return [winnerTarget];
    return [{ badge: '000000', name: '—', dept: '-' }];
  }, [candidates, prizeName, slotNumber, winnerTarget]);

  const poolRef = useRef(poolItems);
  poolRef.current = poolItems;

  const itemAt = useCallback((idx: number): ReelItem => {
    const ov = overridesRef.current.get(idx);
    if (ov) return ov;
    const arr = poolRef.current;
    return arr[mod(idx, arr.length)] || { badge: '000000', name: '—', dept: '-' };
  }, []);

  const sizeRef = useRef(size);
  sizeRef.current = size;

  const paintTransforms = useCallback(() => {
    const { cw, step } = sizeRef.current;
    const p = posRef.current;
    const speed = Math.abs(velRef.current);
    const base = Math.floor(p);

    for (let j = 0; j < VISIBLE; j++) {
      const el = slotRefs.current[j];
      if (!el) continue;
      const idx = base - 4 + j;
      const d = idx - p;
      const dist = Math.abs(d);
      const scale =
        dist <= 1 ? 1.12 - 0.22 * dist : Math.max(0.8, 0.9 - (dist - 1) * 0.05);
      const opacity = Math.max(0, 1 - Math.min(dist, 3.5) * 0.24);
      const blur = speed > 5 && dist > 0.5 ? `blur(${Math.min(3, speed / 6).toFixed(1)}px)` : '';

      el.style.transform = `translate3d(${d * step - cw / 2}px, -50%, 0) scale(${scale})`;
      el.style.opacity = String(opacity);
      el.style.zIndex = String(10 - Math.round(dist));
      el.style.filter = blur;
    }

    if (base !== lastBaseRef.current) {
      lastBaseRef.current = base;
      setBaseIdx(base);
    }

    const centre = Math.round(p);
    if (centre !== lastTickRef.current) {
      lastTickRef.current = centre;
      if (enableAudio && (modeRef.current === 'spinning' || modeRef.current === 'stopping')) {
        const ratio = Math.min(1, speed / SPIN_SPEED);
        audioManager.play('spinTick', audioSettings, 0.8 + ratio * 0.55);
      }
    }
  }, [enableAudio, audioSettings]);

  // Measure container width responsively
  useEffect(() => {
    const measure = () => {
      const width = containerRef.current?.clientWidth || window.innerWidth;
      const cw = compact
        ? Math.round(Math.min(200, Math.max(115, width * 0.26)))
        : Math.round(Math.min(500, Math.max(250, width * 0.265)));
      const step = Math.round(cw * 1.02 + (compact ? 14 : 40));
      setSize({ cw, step });
    };
    measure();
    const ro = new ResizeObserver(measure);
    if (containerRef.current) ro.observe(containerRef.current);
    window.addEventListener('resize', measure);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [compact]);

  // Repaint on size / baseIdx changes
  useEffect(() => {
    paintTransforms();
  }, [size, baseIdx, paintTransforms]);

  // React to draw phase transitions
  useEffect(() => {
    const isSpinPhase =
      phase === 'SELECTION' || phase === 'SUSPENSE' || phase === 'COUNTDOWN';

    if (isSpinPhase) {
      if (modeRef.current === 'spinning') return;
      cancelAnimationFrame(rafRef.current);
      overridesRef.current.clear();
      targetIdxRef.current = null;
      setLandedWinIdx(null);
      modeRef.current = 'spinning';
      setIsSpinningVisual(true);

      if (reducedMotion) {
        return;
      }

      let last = performance.now();
      const loop = (t: number) => {
        if (modeRef.current !== 'spinning') return;
        const dt = Math.min(0.05, (t - last) / 1000);
        last = t;
        velRef.current = Math.min(SPIN_SPEED, velRef.current + SPIN_SPEED * dt * 1.7);
        posRef.current -= velRef.current * dt;
        paintTransforms();
        rafRef.current = requestAnimationFrame(loop);
      };
      rafRef.current = requestAnimationFrame(loop);
      return;
    }

    if (phase === 'REVEAL' && winnerTarget) {
      if (modeRef.current === 'stopping' || modeRef.current === 'landed') return;
      cancelAnimationFrame(rafRef.current);

      const p0 = posRef.current;
      const distance = reducedMotion ? 0 : 18;
      const target = Math.floor(p0) - distance;

      overridesRef.current.clear();
      overridesRef.current.set(target, winnerTarget);
      const others = poolRef.current.filter((item) => item.badge !== winnerTarget.badge);
      for (let k = 1; k <= 5 && others.length > 0; k++) {
        overridesRef.current.set(target - k, others[(k * 3) % others.length]);
        overridesRef.current.set(target + k, others[(k * 7 + 1) % others.length]);
      }
      targetIdxRef.current = target;
      // Force re-render so overridden winner content paints onto slots immediately
      setBaseIdx(Math.floor(p0));

      if (reducedMotion || distance === 0 || stopDurationMs <= 0) {
        posRef.current = target;
        velRef.current = 0;
        modeRef.current = 'landed';
        setIsSpinningVisual(false);
        setLandedWinIdx(target);
        setBaseIdx(target);
        paintTransforms();
        onLandedRef.current?.();
        return;
      }

      modeRef.current = 'stopping';
      setIsSpinningVisual(true);
      const durMs = Math.max(900, stopDurationMs);
      const t0 = performance.now();

      const stopLoop = (t: number) => {
        if (modeRef.current !== 'stopping') return;
        const k = Math.min(1, (t - t0) / durMs);
        const eased = 1 - Math.pow(1 - k, 3);
        velRef.current = (3 * Math.pow(1 - k, 2) * (p0 - target)) / (durMs / 1000);
        posRef.current = p0 - (p0 - target) * eased;
        paintTransforms();

        if (k < 1) {
          rafRef.current = requestAnimationFrame(stopLoop);
        } else {
          posRef.current = target;
          velRef.current = 0;
          modeRef.current = 'landed';
          setIsSpinningVisual(false);
          setLandedWinIdx(target);
          setBaseIdx(target);
          paintTransforms();
          onLandedRef.current?.();
        }
      };
      rafRef.current = requestAnimationFrame(stopLoop);
      return;
    }

    if (phase === 'IDLE' || phase === 'ROUND_COMPLETED') {
      if (modeRef.current !== 'idle') {
        cancelAnimationFrame(rafRef.current);
        modeRef.current = 'idle';
        velRef.current = 0;
        overridesRef.current.clear();
        targetIdxRef.current = null;
        setIsSpinningVisual(false);
        setLandedWinIdx(null);
        paintTransforms();
      }
    }
  }, [phase, winnerTarget, reducedMotion, stopDurationMs, paintTransforms]);

  useEffect(() => () => cancelAnimationFrame(rafRef.current), []);

  const reelHeight = Math.round(size.cw * (220 / 380) * 1.12 + (compact ? 28 : 88));

  return (
    <div
      ref={containerRef}
      className="relative w-full overflow-hidden border-y border-[#FFDA55]/30 bg-[#021B3A]/45 backdrop-blur-[2px]"
      style={{ height: `${reelHeight}px` }}
    >
      {/* Center Vertical Gold Needle */}
      <div
        className={`pointer-events-none absolute top-0 bottom-0 left-1/2 -translate-x-1/2 z-20 ${
          compact ? 'w-[2px]' : 'w-[3px]'
        } ${isSpinningVisual ? 'animate-pim-needle' : ''}`}
        style={{
          background: 'linear-gradient(#FFDA55, #FFF6D1, #FFDA55)',
          boxShadow: '0 0 14px #FFDA55',
        }}
      />

      {/* Top & Bottom Gold Triangle Pointers */}
      <div
        className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 z-30 w-0 h-0"
        style={{
          borderLeft: `${compact ? 7 : 14}px solid transparent`,
          borderRight: `${compact ? 7 : 14}px solid transparent`,
          borderTop: `${compact ? 10 : 20}px solid #FFDA55`,
          filter: 'drop-shadow(0 0 6px #FFDA55)',
        }}
      />
      <div
        className="pointer-events-none absolute bottom-0 left-1/2 -translate-x-1/2 z-30 w-0 h-0"
        style={{
          borderLeft: `${compact ? 7 : 14}px solid transparent`,
          borderRight: `${compact ? 7 : 14}px solid transparent`,
          borderBottom: `${compact ? 10 : 20}px solid #FFDA55`,
          filter: 'drop-shadow(0 0 6px #FFDA55)',
        }}
      />

      {/* Ticket Cards Strip */}
      <div className="absolute inset-0">
        {Array.from({ length: VISIBLE }, (_, j) => {
          const idx = baseIdx - 4 + j;
          const item = itemAt(idx);
          const dist = Math.abs(idx - posRef.current);
          const isHot = dist < 0.5;
          const isWin = landedWinIdx !== null && idx === landedWinIdx;

          return (
            <div
              key={j}
              ref={(el) => {
                slotRefs.current[j] = el;
              }}
              className="absolute left-1/2 top-1/2 will-change-transform"
              style={{ width: `${size.cw}px` }}
            >
              <TicketCard
                badge={item.badge}
                prizeName={prizeName}
                slot={slotNumber}
                quota={quota}
                variant="badge"
                hot={isHot}
                winning={isWin}
                isGrand={isGrand}
                prefix={ticketPrefix}
                className="w-full"
              />
            </div>
          );
        })}
      </div>

      {/* Left & Right Gradient Edge Fades */}
      <div
        className="pointer-events-none absolute inset-y-0 left-0 w-[16%] z-20"
        style={{
          background: 'linear-gradient(90deg, rgba(3,27,58,0.96) 0%, rgba(3,27,58,0) 100%)',
        }}
      />
      <div
        className="pointer-events-none absolute inset-y-0 right-0 w-[16%] z-20"
        style={{
          background: 'linear-gradient(-90deg, rgba(3,27,58,0.96) 0%, rgba(3,27,58,0) 100%)',
        }}
      />
    </div>
  );
};

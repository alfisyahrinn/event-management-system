import React, { useLayoutEffect, useRef, useState } from 'react';
import type { DrawResult, Prize } from '../types/index.ts';
import { PrizeVisual } from './PrizeVisual.tsx';

const GOLD = 'linear-gradient(180deg,#FFE98E,#F9C623 55%,#C88809)';
const STAGE_FONT = 'var(--font-stage)';
const MONO_FONT = 'var(--font-mono)';

/** Shrinks its content only when the screen is too short, so nothing overlaps. */
export const FitHeight: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const outer = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);

  useLayoutEffect(() => {
    const o = outer.current;
    const i = inner.current;
    if (!o || !i) return;
    // offsetHeight ignores transforms, so scaling cannot feed back into the measurement
    const measure = () => setScale(Math.min(1, o.clientHeight / (i.offsetHeight || 1)));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(o);
    observer.observe(i);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={outer} style={{ position: 'relative', width: '100%', height: '100%', alignSelf: 'stretch', minHeight: 0 }}>
      <div
        ref={inner}
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: '50%',
          transform: `translateY(-50%) scale(${scale})`,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
        }}
      >
        {children}
      </div>
    </div>
  );
};

/** Prize picture + heading. `big` is used once every winner has been drawn. */
export const DrawHeading: React.FC<{
  prize: Prize;
  title: string;
  big: boolean;
  compact: boolean;
}> = ({ prize, title, big, compact }) => {
  const u = compact ? 0.45 : 1;
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: big ? 'column' : 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: (big ? 6 : 24) * u,
        textAlign: 'center',
        padding: `0 ${16 * u}px`,
        marginBottom: (big ? 18 : 10) * u,
      }}
    >
      <div style={{ width: (big ? 300 : 170) * u, height: (big ? 180 : 108) * u, flexShrink: 0 }}>
        <PrizeVisual prize={prize} className="h-full w-full object-contain" darkBg transparentBg />
      </div>
      <div>
        <div
          style={{
            color: '#FFDA55',
            font: `800 ${22 * u}px/1.4 ${STAGE_FONT}`,
            letterSpacing: '0.2em',
            textTransform: 'uppercase',
          }}
        >
          {prize.tierName} • {prize.productName}
        </div>
        <h2 style={{ margin: 0, color: '#fff', font: `800 ${(big ? 50 : 54) * u}px/1.2 ${STAGE_FONT}` }}>{title}</h2>
      </div>
    </div>
  );
};

/** Numbered list "1. badge - name", read top to bottom, then the next column. */
export const WinnerList: React.FC<{
  quota: number;
  winners: Map<number, DrawResult>;
  currentSlot: number;
  highlightId?: string;
  spinning: boolean;
  big: boolean;
  compact: boolean;
  onPick?: (slotIndex: number) => void;
}> = ({ quota, winners, currentSlot, highlightId, spinning, big, compact, onPick }) => {
  const u = compact ? 0.45 : 1;
  const cols = big ? (quota <= 5 ? 1 : quota <= 12 ? 2 : 3) : quota <= 1 ? 1 : quota <= 4 ? 2 : 3;
  const rows = Math.ceil(quota / cols);
  const colWidth = (big ? (cols === 1 ? 860 : cols === 2 ? 680 : 450) : cols === 1 ? 560 : 440) * u;

  // Every row uses one text size, small enough for the longest name to stay on one line
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setWidth(el.clientWidth);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const base = (big ? (quota <= 5 ? 40 : quota <= 12 ? 34 : 26) : 23) * u;
  const longest = Math.max(14, ...Array.from(winners.values(), (w) => w.participantName.length));
  const actualCol = width ? Math.min(colWidth, (width - 48 * u - (cols - 1) * 16 * u) / cols) : colWidth;
  const font = Math.min(base, actualCol / (9.4 + longest * 0.64));

  return (
    <div
      ref={ref}
      style={{
        display: 'grid',
        gridAutoFlow: 'column',
        gridTemplateRows: `repeat(${rows}, auto)`,
        gridTemplateColumns: `repeat(${cols}, minmax(0, ${colWidth}px))`,
        justifyContent: 'center',
        gap: `${(big ? 12 : 8) * u}px ${16 * u}px`,
        width: '100%',
        boxSizing: 'border-box',
        padding: `0 ${24 * u}px`,
      }}
    >
      {Array.from({ length: quota }, (_, i) => {
        const w = winners.get(i);
        const current = !w && i === currentSlot;
        const highlight = Boolean(w && w.id === highlightId);
        return (
          <button
            key={i}
            type="button"
            disabled={Boolean(w) || !onPick}
            onClick={() => !w && onPick?.(i)}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: font * 0.45,
              minWidth: 0,
              textAlign: 'left',
              padding: `${font * 0.22}px ${font * 0.55}px`,
              borderRadius: font * 0.45,
              border: w
                ? `${highlight ? 2 : 1}px solid ${highlight ? '#FFEA8A' : 'rgba(255,218,85,0.65)'}`
                : current
                ? '2px solid #FFDA55'
                : '1px dashed rgba(255,255,255,0.25)',
              background: w || current ? 'linear-gradient(180deg,rgba(14,63,125,0.95),rgba(3,26,56,0.95))' : 'rgba(3,27,58,0.6)',
              boxShadow: highlight ? '0 0 22px rgba(255,218,85,0.5)' : 'none',
              color: w || current ? '#fff' : 'rgba(255,255,255,0.45)',
              font: `700 ${font}px/1.35 ${STAGE_FONT}`,
              cursor: !w && onPick ? 'pointer' : 'default',
            }}
          >
            <span style={{ color: '#FFDA55', fontWeight: 800, minWidth: font * 1.5, flexShrink: 0 }}>{i + 1}.</span>
            {w ? (
              <>
                <span
                  style={{
                    flexShrink: 0,
                    background: GOLD,
                    color: '#031B3A',
                    borderRadius: font * 0.3,
                    padding: `0 ${font * 0.3}px`,
                    font: `800 ${font * 0.9}px/1.4 ${MONO_FONT}`,
                  }}
                >
                  {w.participantBadge}
                </span>
                <span style={{ flexShrink: 0, color: '#FFDA55' }}>-</span>
                <span style={{ minWidth: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{w.participantName}</span>
              </>
            ) : (
              <span>{current ? (spinning ? 'Mengundi…' : 'Siap Undi') : 'Menunggu'}</span>
            )}
          </button>
        );
      })}
    </div>
  );
};

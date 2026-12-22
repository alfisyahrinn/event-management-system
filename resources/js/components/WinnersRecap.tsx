import React, { useLayoutEffect, useRef, useState } from 'react';
import { Trophy } from 'lucide-react';
import type { DrawResult, Prize } from '../types/index.ts';

export interface WinnerGroup {
  prize: Prize;
  winners: DrawResult[];
}

// Everything is laid out on a 1600px-wide virtual canvas and then scaled, so the
// small Control Center preview and the big LED screen look exactly the same.
const BASE_W = 1600;
const PAD = 28;
const GOLD = 'linear-gradient(180deg,#FFE98E,#F9C623 55%,#C88809)';
const STAGE_FONT = 'var(--font-stage)';
const MONO_FONT = 'var(--font-mono)';

const columnsFor = (n: number) =>
  n <= 3 ? Math.max(1, n) : n === 4 ? 2 : n <= 6 || n === 9 ? 3 : 4;

// Real text width in "em", so long names are sized correctly instead of being cut off
let measureCtx: CanvasRenderingContext2D | null = null;
const emWidth = (text: string, weight = 800) => {
  measureCtx ??= document.createElement('canvas').getContext('2d');
  if (!measureCtx) return text.length * 0.68;
  measureCtx.font = `${weight} 100px Sora, "Plus Jakarta Sans", sans-serif`;
  return measureCtx.measureText(text).width / 100;
};

// One shared style for all regular cards, so every category looks the same
interface CardLook {
  headerH: number;
  titleSize: number;
  bodyH: number;
  cols: number;
  rows: number;
  rowH: number;
  font: number;
  stacked: boolean;
  colW: number;
  badgeW: number;
}

const badgeEm = (winners: DrawResult[]) =>
  Math.max(4, ...winners.map((x) => x.participantBadge.length)) * 0.5 + 0.7;
const longestNameEm = (winners: DrawResult[]) =>
  Math.max(4.5, ...winners.map((x) => emWidth(x.participantName) * 1.03));

// Largest text size at which the fullest card and the longest name still fit
function fitList(count: number, nameEm: number, bEm: number, w: number, h: number) {
  const options: { cols: number; rows: number; stacked: boolean; font: number }[] = [];
  for (let cols = 1; cols <= Math.min(4, count); cols++) {
    const rows = Math.ceil(count / cols);
    const colW = (w - (cols - 1) * 18) / cols;
    const rowH = h / rows;
    options.push({ cols, rows, stacked: false, font: Math.min(rowH * 0.62, colW / (nameEm + bEm + 0.6), 34) });
    options.push({ cols, rows, stacked: true, font: Math.min(rowH / 2.35, colW / nameEm, 34) });
  }
  const best = (stacked: boolean) =>
    options.filter((o) => o.stacked === stacked).sort((a, b) => b.font - a.font)[0];
  const inline = best(false);
  const stacked = best(true);
  // Keep "badge beside name" unless stacking is clearly more readable
  return inline.font >= stacked.font * 0.8 ? inline : stacked;
}

function cardLook(groups: WinnerGroup[], w: number, h: number): CardLook {
  const all = groups.flatMap((g) => g.winners);
  const count = Math.max(1, ...groups.map((g) => g.winners.length));
  const nameEm = longestNameEm(all);
  const bEm = badgeEm(all);
  const headerH = Math.max(46, Math.min(76, h * 0.24));
  const bodyH = h - headerH - 16;
  const innerW = w - 32;

  const fit = fitList(count, nameEm, bEm, innerW, bodyH);
  const titleW = w - headerH - 36;
  const titleSize = Math.min(
    headerH * 0.45,
    30,
    ...groups.map((g) => titleW / (emWidth(`${g.prize.tierName} • ${g.prize.productName}`) * 1.04)),
  );
  const colMax = (innerW - (fit.cols - 1) * 18) / fit.cols;
  const content = fit.font * (fit.stacked ? nameEm : nameEm + bEm + 0.6);

  return {
    headerH,
    titleSize,
    bodyH,
    cols: fit.cols,
    rows: fit.rows,
    rowH: Math.min(bodyH / fit.rows, fit.font * (fit.stacked ? 2.8 : 2.1)),
    font: fit.font,
    stacked: fit.stacked,
    colW: Math.min(colMax, content),
    badgeW: fit.font * bEm,
  };
}

const Badge: React.FC<{ text: string; size: number }> = ({ text, size }) => (
  <span
    style={{
      flexShrink: 0,
      background: GOLD,
      color: '#031B3A',
      borderRadius: size * 0.3,
      padding: `0 ${size * 0.4}px`,
      font: `800 ${size}px/1.4 ${MONO_FONT}`,
    }}
  >
    {text}
  </span>
);

const ellipsis: React.CSSProperties = {
  whiteSpace: 'nowrap',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  minWidth: 0,
};

const cardStyle: React.CSSProperties = {
  border: '2px solid rgba(255,218,85,0.75)',
  borderRadius: 18,
  background: 'linear-gradient(145deg,rgba(9,50,102,0.95),rgba(3,26,56,0.96))',
  boxShadow: '0 10px 24px rgba(0,0,0,0.4)',
  overflow: 'hidden',
  boxSizing: 'border-box',
  minWidth: 0,
  minHeight: 0,
};

const CategoryCard: React.FC<WinnerGroup & { index: number; w: number; h: number; look: CardLook }> = ({
  prize,
  winners,
  index,
  w,
  h,
  look,
}) => {
  const { headerH, bodyH } = look;
  return (
    <section
      className="animate-pim-card-enter"
      style={{
        ...cardStyle,
        width: w,
        height: h,
        display: 'flex',
        flexDirection: 'column',
        animationDelay: `${Math.min(index * 45, 360)}ms`,
      }}
    >
      <div
        style={{
          height: headerH,
          flexShrink: 0,
          display: 'flex',
          alignItems: 'center',
          gap: 12,
          background: 'rgba(255,218,85,0.13)',
          borderBottom: '1px solid rgba(255,218,85,0.45)',
          paddingRight: 12,
        }}
      >
        <span
          style={{
            height: '100%',
            width: headerH,
            flexShrink: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: GOLD,
            color: '#031B3A',
            font: `800 ${headerH * 0.46}px/1 ${STAGE_FONT}`,
          }}
        >
          {index + 1}
        </span>
        <div style={{ ...ellipsis, flex: 1, color: '#fff', font: `800 ${look.titleSize}px/1.3 ${STAGE_FONT}` }}>
          {prize.tierName} <span style={{ color: '#FFDA55' }}>•</span> {prize.productName}
        </div>
      </div>
      <div style={{ height: bodyH, margin: '8px 16px', display: 'flex', gap: 16 }}>
        {/* Rows start at the same height in every card */}
        <div
          style={{
            flex: 1,
            minWidth: 0,
            display: 'grid',
            gridAutoFlow: 'column',
            gridTemplateColumns: `repeat(${look.cols}, ${look.colW}px)`,
            gridTemplateRows: `repeat(${look.rows}, ${look.rowH}px)`,
            justifyContent: 'center',
            alignContent: 'start',
            columnGap: 18,
          }}
        >
          {winners.map((x) => (
            <div
              key={x.id}
              style={{
                display: 'flex',
                flexDirection: look.stacked ? 'column' : 'row',
                alignItems: 'center',
                justifyContent: look.stacked ? 'center' : 'flex-start',
                gap: look.stacked ? 0 : look.font * 0.6,
                minWidth: 0,
                borderBottom: '1px solid rgba(255,255,255,0.12)',
              }}
            >
              <span style={{ width: look.badgeW, flexShrink: 0, display: 'flex', justifyContent: 'center' }}>
                <Badge text={x.participantBadge} size={look.font * 0.8} />
              </span>
              <span style={{ ...ellipsis, maxWidth: '100%', color: '#fff', font: `700 ${look.font}px/1.25 ${STAGE_FONT}` }}>
                {x.participantName}
              </span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

const GrandCard: React.FC<WinnerGroup & { w: number; h: number }> = ({ prize, winners, w, h }) => {
  const textW = w - 48;
  const labelSize = Math.max(17, Math.min(30, h * 0.14));
  const fit = fitList(winners.length, longestNameEm(winners), badgeEm(winners), textW, h - labelSize * 1.6 - 24);
  const nameSize = Math.min(46, fit.font * 1.3, (textW / fit.cols) / (longestNameEm(winners) + badgeEm(winners)), (h - labelSize * 1.6 - 24) / fit.rows * 0.64);
  return (
    <section
      className="animate-pim-card-enter"
      style={{
        ...cardStyle,
        height: h,
        display: 'flex',
        alignItems: 'center',
        gap: 24,
        padding: '10px 24px',
        borderColor: '#FFDA55',
        boxShadow: '0 0 34px rgba(255,218,85,0.35)',
      }}
    >
      <div style={{ flex: 1, minWidth: 0, textAlign: 'center' }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            gap: 10,
            color: '#FFDA55',
            font: `800 ${labelSize}px/1.5 ${STAGE_FONT}`,
            textTransform: 'uppercase',
            whiteSpace: 'nowrap',
          }}
        >
          <Trophy size={labelSize * 1.2} />
          {prize.tierName} • {prize.productName}
        </div>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: `repeat(${fit.cols}, minmax(0,1fr))`,
            columnGap: 14,
          }}
        >
          {winners.map((x) => (
            <div
              key={x.id}
              style={{
                display: 'flex',
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: nameSize * 0.5,
                minWidth: 0,
              }}
            >
              <span style={{ ...ellipsis, maxWidth: '100%', color: '#fff', font: `800 ${nameSize}px/1.25 ${STAGE_FONT}` }}>
                {x.participantName}
              </span>
              <Badge text={x.participantBadge} size={nameSize * 0.7} />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export const WinnersRecap: React.FC<{ grand: WinnerGroup[]; regular: WinnerGroup[] }> = ({
  grand,
  regular,
}) => {
  const ref = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ w: 0, h: 0 });

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setBox({ w: el.clientWidth, h: el.clientHeight });
    measure();
    // Measure again once the web font is ready
    document.fonts?.load('800 100px Sora').then(() => setBox((b) => ({ ...b })));
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const scale = box.w / BASE_W;
  const height = scale ? box.h / scale : 0;
  const total = grand.length + regular.length;
  const gap = total > 6 ? 14 : 20;
  const innerW = BASE_W - PAD * 2;
  const innerH = height - 16;

  const cols = columnsFor(regular.length);
  const rows = Math.ceil(regular.length / cols);
  const cardW = (innerW - gap * (cols - 1)) / cols;
  const grandShare = !regular.length ? 0.7 : rows <= 1 ? 0.36 : rows === 2 ? 0.26 : 0.19;
  const grandH = grand.length ? Math.min(innerH * grandShare, regular.length ? 260 : 420) : 0;
  const gridH = innerH - grandH - (grand.length && regular.length ? gap : 0);
  // Few categories: do not stretch cards into huge empty boxes
  const cardH = rows ? Math.min((gridH - gap * (rows - 1)) / rows, 440) : 0;
  const width = regular.length === 1 ? Math.min(cardW, 960) : cardW;
  const look = regular.length && cardH > 0 ? cardLook(regular, width, cardH) : null;

  return (
    <div ref={ref} style={{ position: 'relative', width: '100%', height: '100%', overflow: 'hidden' }}>
      {scale > 0 && (
        <div
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            width: BASE_W,
            height,
            transform: `scale(${scale})`,
            transformOrigin: 'top left',
            boxSizing: 'border-box',
            padding: `8px ${PAD}px`,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            gap,
          }}
        >
          {grand.length > 0 && (
            <div style={{ display: 'grid', gridTemplateColumns: `repeat(${grand.length}, minmax(0,1fr))`, gap }}>
              {grand.map((g) => (
                <GrandCard key={g.prize.id} {...g} w={(innerW - gap * (grand.length - 1)) / grand.length} h={grandH} />
              ))}
            </div>
          )}
          {look && (
            // Same size for every card; an incomplete last row is centred
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap }}>
              {regular.map((g, i) => (
                <CategoryCard key={g.prize.id} {...g} index={i} w={width} h={cardH} look={look} />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

import type { Participant } from '../types/index.ts';

/** Who may be drawn: active, and TKO / TKNO always (no check-in needed); Magang only after checking in. Same rule as the server. */
export const canBeDrawn = (p: Pick<Participant, 'active' | 'category' | 'attended'>): boolean =>
  p.active && (p.category === 'TKO' || p.category === 'TKNO' || p.attended);

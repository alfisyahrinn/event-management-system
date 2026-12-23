import type { Participant } from '../types/index.ts';

/** Who may be drawn: active, and TKO always (no check-in needed); TKNO and Magang only after checking in. Same rule as the server. */
export const canBeDrawn = (p: Pick<Participant, 'active' | 'category' | 'attended'>): boolean =>
  p.active && (p.category === 'TKO' || p.attended);

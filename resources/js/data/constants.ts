import { withBase } from '../lib/http.ts';
import type { EventSettings } from '../types/index.ts';

export const PIM_LOGO_URL = withBase('/assets/aistudio/image_1a5152ea.png');
export const STAGE_BACKDROP_URL = withBase('/images/stage_hero_backdrop_1797821033618.jpg');

export const UNIT_KERJA_LIST = [
  'Produksi',
  'Teknik & Pemeliharaan',
  'Keuangan & Akuntansi',
  'SDM & Umum',
  'K3 & Lingkungan',
  'Pengadaan',
  'Pemasaran',
  'Logistik & Distribusi',
  'Perencanaan & Pengembangan',
  'Teknologi Informasi',
  'Sekretariat Perusahaan',
  'Jaminan Kualitas',
];

/** Fallback only (e.g. before any data arrives). The real defaults live on the server: App\Support\EventSettings. */
export const DEFAULT_EVENT_SETTINGS: EventSettings = {
  eligibilityRule: 'ATTENDED_ONLY',
  eligibilityLocked: false,
  countdownSeconds: 3,
  grandCountdownSeconds: 10,
  suspenseSeconds: 2,
  cardFlipSeconds: 1.2,
  celebrationSeconds: 2.2,
  autoDelaySeconds: 4.5,
  autoModeEnabled: false,
  cardsPerPage: 10,
  showBadgeOnStage: true,
  showUnitOnStage: true,
  glowIntensity: 75,
  particleIntensity: 65,
  confettiIntensity: 85,
  fireworksEnabled: true,
  cameraZoomEnabled: true,
  reducedMotion: false,
  performanceMode: false,
  tagline: 'Bersama Tumbuh Berkelanjutan · PT Pupuk Iskandar Muda',
  audio: {
    muted: false,
    masterVolume: 85,
    musicVolume: 55,
    sfxVolume: 85,
  },
};

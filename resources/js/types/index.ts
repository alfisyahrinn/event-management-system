export type UserRole =
  | 'SUPER_ADMIN'
  | 'ADMIN_EVENT'
  | 'OPERATOR_LUCKY_DRAW'
  | 'OPERATOR_ABSENSI'
  | 'VIEWER'
  | 'STAGE_DISPLAY';

export type ParticipantCategory = 'TKO' | 'TKNO';

export type EventStatus =
  | 'DRAFT'
  | 'PERSIAPAN'
  | 'BERLANGSUNG'
  | 'DIJEDA'
  | 'SELESAI'
  | 'DIARSIPKAN';

export type DrawMode = 'OFFICIAL' | 'SIMULATION';

export type PrizeStatus =
  | 'BELUM_DIMULAI'
  | 'SEDANG_BERLANGSUNG'
  | 'MENUNGGU_KONFIRMASI'
  | 'SELESAI'
  | 'DIJEDA';

export type DrawResultStatus =
  | 'PENDING'
  | 'CONFIRMED'
  | 'DISQUALIFIED'
  | 'CANCELLED_RETURNED'
  | 'REPLACED';

export type PrizeClaimStatus =
  | 'BELUM_DIAMBIL'
  | 'SUDAH_DIAMBIL'
  | 'DIWAKILKAN'
  | 'DITUNDA';

export type StageViewMode =
  | 'OPENING'
  | 'PRIZE_SHOWCASE'
  | 'CARDS_READY'
  | 'DRAWING'
  | 'ALL_WINNERS'
  | 'SPONSOR'
  | 'INTERMISSION'
  | 'CLOSING'
  | 'BLANK';

export type DrawPhase =
  | 'IDLE'
  | 'ENTRANCE'
  | 'SELECTION'
  | 'SUSPENSE'
  | 'COUNTDOWN'
  | 'REVEAL'
  | 'CELEBRATION'
  | 'ROUND_COMPLETED';

export type EligibilityRule = 'ALL_ACTIVE' | 'ATTENDED_ONLY';

export interface UserAccount {
  id: string;
  name: string;
  username: string;
  email: string;
  role: UserRole;
  unit: string;
  active: boolean;
  lastLoginAt?: string;
}

export interface StageDeviceToken {
  id: string;
  label: string;
  eventId: string;
  token: string;
  pairingCode: string;
  expiresAt: string;
  revoked: boolean;
  lastSeenAt?: string;
  connected?: boolean;
}

export interface EventSettings {
  eligibilityRule: EligibilityRule;
  eligibilityLocked: boolean;
  countdownSeconds: number;
  grandCountdownSeconds: number;
  suspenseSeconds: number;
  cardFlipSeconds: number;
  celebrationSeconds: number;
  autoDelaySeconds: number;
  autoModeEnabled: boolean;
  cardsPerPage: number;
  showBadgeOnStage: boolean;
  showUnitOnStage: boolean;
  glowIntensity: number; // 0-100
  particleIntensity: number; // 0-100
  confettiIntensity: number; // 0-100
  fireworksEnabled: boolean;
  cameraZoomEnabled: boolean;
  reducedMotion: boolean;
  performanceMode: boolean;
  tagline: string;
  // Per-event theme (data URLs); empty = default PIM look
  stageBackgroundUrl?: string;
  eventLogoUrl?: string;
  audio: {
    muted: boolean;
    masterVolume: number;
    musicVolume: number;
    sfxVolume: number;
  };
}

export interface PimEvent {
  id: string;
  name: string;
  subtitle: string;
  luckyDrawTitle: string;
  description: string;
  date: string;
  startTime: string;
  endTime: string;
  location: string;
  year: number;
  status: EventStatus;
  isActive: boolean;
  configLocked: boolean;
  settings: EventSettings;
  createdAt: string;
  updatedAt: string;
}

export interface Participant {
  id: string;
  eventId: string;
  no: number;
  name: string;
  badge: string; // STRING preserving leading zeros
  unitKerja: string;
  cardNumber: string; // STRING preserving leading zeros
  category: ParticipantCategory;
  active: boolean;
  attended: boolean;
  checkInAt?: string;
  hatDistributed: boolean;
  hatDistributedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Prize {
  id: string;
  eventId: string;
  tierName: string; // e.g. "Hadiah 6", "Grand Door Prize"
  productName: string; // e.g. "Jam Tangan"
  description: string;
  quota: number;
  imageUrl?: string; // /src/assets/images/... or dataUrl uploaded by user
  listImageUrl?: string; // optional light-background photo for the prize list page (falls back to imageUrl)
  svgKey?: 'watch' | 'tablet' | 'smartphone' | 'tv' | 'laptop' | 'motor' | 'car' | 'gift';
  order: number;
  cardTheme: 'ROYAL_BLUE' | 'SAPPHIRE' | 'GOLD_PRESTIGE';
  animationPreset: 'CLASSIC' | 'CINEMATIC' | 'GOLDEN_MOMENT';
  // Lucky draw animation for this prize: ticket reel (default) or the three.js mystery box
  drawStyle?: 'REEL' | 'BOX_3D';
  // Box 3D colour; empty = PIM blue
  boxStyle?: 'BLUE' | 'RED_GOLD' | 'BLACK_GOLD' | 'KRAFT';
  isGrandPrize: boolean;
  active: boolean;
  status: PrizeStatus;
}

export interface DrawResult {
  id: string;
  eventId: string;
  mode: DrawMode;
  prizeId: string;
  slotIndex: number; // 0-based within prize quota
  participantId: string;
  // Immutable snapshot so history never shifts when master data changes
  participantName: string;
  participantBadge: string;
  participantUnit: string;
  participantCategory: ParticipantCategory;
  prizeTierName: string;
  prizeProductName: string;
  drawOrder: number;
  status: DrawResultStatus;
  claimStatus: PrizeClaimStatus;
  claimNote?: string;
  claimedAt?: string;
  drawnAt: string;
  drawnBy: string;
  confirmedAt?: string;
  confirmedBy?: string;
  cancelledAt?: string;
  cancelledBy?: string;
  cancelReason?: string;
  replacedByResultId?: string;
  replacesResultId?: string;
}

export interface ActivityLog {
  id: string;
  eventId: string;
  timestamp: string;
  actorName: string;
  actorRole: UserRole;
  action: string;
  category:
    | 'AUTH'
    | 'EVENT'
    | 'PARTICIPANT'
    | 'PRIZE'
    | 'DRAW'
    | 'WINNER'
    | 'ATTENDANCE'
    | 'SETTINGS'
    | 'SYSTEM';
  description: string;
  mode?: DrawMode;
}

export interface StageState {
  eventId: string;
  mode: DrawMode;
  viewMode: StageViewMode;
  activePrizeId: string | null;
  phase: DrawPhase;
  activeSlotIndex: number | null;
  revealedSlotIndices: number[];
  pendingWinnerResultId?: string | null;
  stopDurationMs?: number;
  countdownValue: number | null;
  autoRunning: boolean;
  paused: boolean;
  blankScreen: boolean;
  audioUnlocked: boolean;
  sequence: number;
  lastCommandId: string;
  lastCommandLabel: string;
  updatedAt: string;
}

export interface AttendanceRecord {
  id: string;
  eventId: string;
  participantId: string;
  badge: string;
  name: string;
  unitKerja: string;
  category: ParticipantCategory;
  cardNumber: string;
  checkedInAt: string;
  deskName: string;
  operatorName: string;
  hatEligible: boolean;
  hatDistributed: boolean;
  hatDistributedAt?: string;
}

export interface PimAppState {
  version: number;
  currentUser: UserAccount | null;
  users: UserAccount[];
  stageTokens: StageDeviceToken[];
  events: PimEvent[];
  activeEventId: string;
  participants: Participant[];
  simulationParticipants: Participant[];
  prizes: Prize[];
  drawResults: DrawResult[]; // Official results
  simulationResults: DrawResult[]; // Isolated simulation results
  attendanceRecords: AttendanceRecord[];
  activityLogs: ActivityLog[];
  activeDrawMode: DrawMode;
  stageState: StageState;
  lastSyncedAt: string;
}

export const ROLE_LABELS: Record<UserRole, string> = {
  SUPER_ADMIN: 'Super Admin',
  ADMIN_EVENT: 'Admin Event',
  OPERATOR_LUCKY_DRAW: 'Operator Lucky Draw',
  OPERATOR_ABSENSI: 'Operator Absensi',
  VIEWER: 'Viewer / Management',
  STAGE_DISPLAY: 'Layar Panggung',
};

export const ROLE_PERMISSIONS: Record<
  UserRole,
  {
    manageEvents: boolean;
    manageParticipants: boolean;
    managePrizes: boolean;
    runDraw: boolean;
    confirmWinner: boolean;
    cancelConfirmedWinner: boolean;
    manageAttendance: boolean;
    manageUsers: boolean;
    manageSettings: boolean;
    resetOfficial: boolean;
    exportCardNumber: boolean;
    viewAudit: boolean;
  }
> = {
  SUPER_ADMIN: {
    manageEvents: true,
    manageParticipants: true,
    managePrizes: true,
    runDraw: true,
    confirmWinner: true,
    cancelConfirmedWinner: true,
    manageAttendance: true,
    manageUsers: true,
    manageSettings: true,
    resetOfficial: true,
    exportCardNumber: true,
    viewAudit: true,
  },
  ADMIN_EVENT: {
    manageEvents: true,
    manageParticipants: true,
    managePrizes: true,
    runDraw: true,
    confirmWinner: true,
    cancelConfirmedWinner: false,
    manageAttendance: false,
    manageUsers: false,
    manageSettings: true,
    resetOfficial: false,
    exportCardNumber: true,
    viewAudit: true,
  },
  OPERATOR_LUCKY_DRAW: {
    manageEvents: false,
    manageParticipants: false,
    managePrizes: false,
    runDraw: true,
    confirmWinner: true,
    cancelConfirmedWinner: false,
    manageAttendance: false,
    manageUsers: false,
    manageSettings: false,
    resetOfficial: false,
    exportCardNumber: false,
    viewAudit: false,
  },
  OPERATOR_ABSENSI: {
    manageEvents: false,
    manageParticipants: false,
    managePrizes: false,
    runDraw: false,
    confirmWinner: false,
    cancelConfirmedWinner: false,
    manageAttendance: true,
    manageUsers: false,
    manageSettings: false,
    resetOfficial: false,
    exportCardNumber: false,
    viewAudit: false,
  },
  VIEWER: {
    manageEvents: false,
    manageParticipants: false,
    managePrizes: false,
    runDraw: false,
    confirmWinner: false,
    cancelConfirmedWinner: false,
    manageAttendance: false,
    manageUsers: false,
    manageSettings: false,
    resetOfficial: false,
    exportCardNumber: false,
    viewAudit: true,
  },
  STAGE_DISPLAY: {
    manageEvents: false,
    manageParticipants: false,
    managePrizes: false,
    runDraw: false,
    confirmWinner: false,
    cancelConfirmedWinner: false,
    manageAttendance: false,
    manageUsers: false,
    manageSettings: false,
    resetOfficial: false,
    exportCardNumber: false,
    viewAudit: false,
  },
};

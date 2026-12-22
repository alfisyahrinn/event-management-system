import type {
  ActivityLog,
  EventSettings,
  Participant,
  PimAppState,
  PimEvent,
  Prize,
  StageDeviceToken,
  UserAccount,
} from '../types/index.ts';
import { generatePairingCode, generateToken } from '../utils/cryptoRandom.ts';

export const PIM_LOGO_URL = '/assets/aistudio/image_1a5152ea.png';
export const STAGE_BACKDROP_URL = '/src/assets/images/stage_hero_backdrop_1797821033618.jpg';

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

const FIRST_NAMES_M = [
  'Teuku', 'Muhammad', 'Cut', 'Ahmad', 'Rizki', 'Fauzan', 'Syahrul', 'Budi', 'Hendra', 'Zulkifli',
  'Ilham', 'Arif', 'Dedi', 'Ridwan', 'Fadli', 'Rahmat', 'Yusri', 'Salman', 'Ismail', 'Taufik',
  'Muzakkir', 'Haris', 'Nanda', 'Reza', 'Farhan', 'Surya', 'Agus', 'Eko', 'Iqbal', 'Rizal',
  'Saiful', 'Bambang', 'Hidayat', 'Khairul', 'Maulana', 'Arman', 'Fajar', 'Bayu', 'Galih', 'Dimas',
];

const FIRST_NAMES_F = [
  'Cut', 'Siti', 'Nurul', 'Dewi', 'Putri', 'Intan', 'Rina', 'Ayu', 'Nadia', 'Fitri',
  'Laila', 'Rahma', 'Sarah', 'Dina', 'Maya', 'Wulan', 'Tiara', 'Anisa', 'Farah', 'Syifa',
  'Yulia', 'Mila', 'Nisa', 'Aisyah', 'Kartika', 'Ratna', 'Siska', 'Vina', 'Mega', 'Indah',
];

const LAST_NAMES = [
  'Iskandar', 'Fauzi', 'Ramadhan', 'Hidayat', 'Pratama', 'Saputra', 'Setiawan', 'Santoso', 'Wijaya', 'Nugroho',
  'Syahputra', 'Maulana', 'Nasution', 'Lubis', 'Harahap', 'Siregar', 'Kusuma', 'Permana', 'Gunawan', 'Hakim',
  'Zainal', 'Mansur', 'Yusuf', 'Ibrahim', 'Rahman', 'Malik', 'Aziz', 'Hasan', 'Usman', 'Basri',
  'Maharani', 'Puspita', 'Lestari', 'Handayani', 'Rahayu', 'Wulandari', 'Safitri', 'Amalia', 'Sari', 'Pertiwi',
  'Meutia', 'Nyak', 'Aulia', 'Khairina', 'Fadhilah', 'Azzahra', 'Hasanah', 'Nurmala', 'Mulyani', 'Kurniawan',
];

export function generateIndonesianParticipants(
  eventId: string,
  total: number,
  tkoRatio = 0.7,
  prefixBadge = '001',
  prefixCard = '00091',
): Participant[] {
  const now = new Date().toISOString();
  const tkoCount = Math.round(total * tkoRatio);
  const result: Participant[] = [];

  for (let i = 0; i < total; i++) {
    const isFemale = i % 3 === 1;
    const fnList = isFemale ? FIRST_NAMES_F : FIRST_NAMES_M;
    const first = fnList[(i * 7 + Math.floor(i / 5)) % fnList.length];
    const last = LAST_NAMES[(i * 11 + Math.floor(i / 3)) % LAST_NAMES.length];
    const mid = i % 13 === 0 ? ` ${LAST_NAMES[(i * 3 + 7) % LAST_NAMES.length]}` : '';
    const name = `${first}${mid} ${last}`.replace(/\s+/g, ' ').trim();
    const numStr = String(i + 1).padStart(4, '0');
    const badge = `${prefixBadge}${numStr.slice(1)}`; // 6-digit string with leading zeros
    const cardNumber = `${prefixCard}${String(10000 + i + 1)}`;
    const unitKerja = UNIT_KERJA_LIST[(i * 5 + Math.floor(i / 11)) % UNIT_KERJA_LIST.length];
    const category = i < tkoCount ? 'TKO' : 'TKNO';
    const attended = i % 10 < 7; // 70% sample check-in for rich dashboard preview
    const hatDistributed = category === 'TKO' && attended && i % 5 < 3;

    result.push({
      id: `${eventId}_p_${badge}`,
      eventId,
      no: i + 1,
      name,
      badge,
      unitKerja,
      cardNumber,
      category,
      active: true,
      attended,
      checkInAt: attended ? new Date(Date.now() - (total - i) * 18000).toISOString() : undefined,
      hatDistributed,
      hatDistributedAt: hatDistributed ? new Date(Date.now() - (total - i) * 15000).toISOString() : undefined,
      createdAt: now,
      updatedAt: now,
    });
  }
  return result;
}

export function createDefaultPrizes(eventId: string): Prize[] {
  return [
    {
      id: `${eventId}_prize_6`,
      eventId,
      tierName: 'Hadiah 6',
      productName: 'Jam Tangan',
      description: 'Jam tangan eksklusif edisi apresiasi karyawan PT Pupuk Iskandar Muda.',
      quota: 5,
      svgKey: 'watch',
      order: 1,
      cardTheme: 'ROYAL_BLUE',
      animationPreset: 'CLASSIC',
      isGrandPrize: false,
      active: true,
      status: 'BELUM_DIMULAI',
    },
    {
      id: `${eventId}_prize_5`,
      eventId,
      tierName: 'Hadiah 5',
      productName: 'Tablet',
      description: 'Tablet layar lebar performa tinggi untuk produktivitas dan hiburan keluarga.',
      quota: 4,
      svgKey: 'tablet',
      order: 2,
      cardTheme: 'ROYAL_BLUE',
      animationPreset: 'CLASSIC',
      isGrandPrize: false,
      active: true,
      status: 'BELUM_DIMULAI',
    },
    {
      id: `${eventId}_prize_4`,
      eventId,
      tierName: 'Hadiah 4',
      productName: 'Smartphone',
      description: 'Smartphone flagship kamera profesional edisi titanium.',
      quota: 3,
      imageUrl: '/src/assets/images/prize_smartphone_1797821031499.jpg',
      svgKey: 'smartphone',
      order: 3,
      cardTheme: 'SAPPHIRE',
      animationPreset: 'CINEMATIC',
      isGrandPrize: false,
      active: true,
      status: 'BELUM_DIMULAI',
    },
    {
      id: `${eventId}_prize_3`,
      eventId,
      tierName: 'Hadiah 3',
      productName: 'Smart TV 55 Inch',
      description: 'Televisi pintar Ultra HD 4K 55 inci dengan layar tanpa bingkai.',
      quota: 2,
      imageUrl: '/src/assets/images/prize_smart_tv_1797821031392.jpg',
      svgKey: 'tv',
      order: 4,
      cardTheme: 'SAPPHIRE',
      animationPreset: 'CINEMATIC',
      isGrandPrize: false,
      active: true,
      status: 'BELUM_DIMULAI',
    },
    {
      id: `${eventId}_prize_2`,
      eventId,
      tierName: 'Hadiah 2',
      productName: 'Laptop',
      description: 'Laptop ultrathin berbahan aluminium premium untuk kinerja maksimal.',
      quota: 1,
      imageUrl: '/src/assets/images/prize_laptop_1797821033574.jpg',
      svgKey: 'laptop',
      order: 5,
      cardTheme: 'SAPPHIRE',
      animationPreset: 'CINEMATIC',
      isGrandPrize: false,
      active: true,
      status: 'BELUM_DIMULAI',
    },
    {
      id: `${eventId}_prize_1`,
      eventId,
      tierName: 'Hadiah 1',
      productName: 'Sepeda Motor',
      description: 'Sepeda motor matic modern warna biru metalik edisi spesial.',
      quota: 1,
      imageUrl: '/src/assets/images/prize_motor_1797821031716.jpg',
      svgKey: 'motor',
      order: 6,
      cardTheme: 'GOLD_PRESTIGE',
      animationPreset: 'CINEMATIC',
      isGrandPrize: false,
      active: true,
      status: 'BELUM_DIMULAI',
    },
    {
      id: `${eventId}_prize_grand`,
      eventId,
      tierName: 'Grand Door Prize',
      productName: 'Mobil',
      description: 'Hadiah utama SUV modern warna putih mutiara untuk satu karyawan beruntung.',
      quota: 1,
      imageUrl: '/src/assets/images/prize_mobil_grand_1797821031988.jpg',
      svgKey: 'car',
      order: 7,
      cardTheme: 'GOLD_PRESTIGE',
      animationPreset: 'GOLDEN_MOMENT',
      isGrandPrize: true,
      active: true,
      status: 'BELUM_DIMULAI',
    },
  ];
}

// Peserta dummy untuk acara baru yang belum punya data (dipakai tombol "Isi Data Dummy").
export function createDemoParticipants(eventId: string): Participant[] {
  return generateIndonesianParticipants(eventId, 120, 0.7, '001', '00091');
}

// 5 kategori door prize default untuk acara baru yang belum punya hadiah.
export function createDoorPrizes(eventId: string): Prize[] {
  return [
    {
      id: `${eventId}_dp_1`,
      eventId,
      tierName: 'Door Prize 1',
      productName: 'Rice Cooker',
      description: 'Rice cooker digital multifungsi untuk kebutuhan rumah tangga sehari-hari.',
      quota: 5,
      svgKey: 'gift',
      order: 1,
      cardTheme: 'ROYAL_BLUE',
      animationPreset: 'CLASSIC',
      isGrandPrize: false,
      active: true,
      status: 'BELUM_DIMULAI',
    },
    {
      id: `${eventId}_dp_2`,
      eventId,
      tierName: 'Door Prize 2',
      productName: 'Blender',
      description: 'Blender kaca berdaya tinggi dengan pisau stainless steel.',
      quota: 4,
      svgKey: 'gift',
      order: 2,
      cardTheme: 'ROYAL_BLUE',
      animationPreset: 'CLASSIC',
      isGrandPrize: false,
      active: true,
      status: 'BELUM_DIMULAI',
    },
    {
      id: `${eventId}_dp_3`,
      eventId,
      tierName: 'Door Prize 3',
      productName: 'Setrika Uap',
      description: 'Setrika uap modern dengan pengatur suhu presisi.',
      quota: 3,
      svgKey: 'gift',
      order: 3,
      cardTheme: 'SAPPHIRE',
      animationPreset: 'CINEMATIC',
      isGrandPrize: false,
      active: true,
      status: 'BELUM_DIMULAI',
    },
    {
      id: `${eventId}_dp_4`,
      eventId,
      tierName: 'Door Prize 4',
      productName: 'Kipas Angin Berdiri',
      description: 'Kipas angin berdiri hemat listrik dengan ayunan otomatis.',
      quota: 2,
      svgKey: 'gift',
      order: 4,
      cardTheme: 'SAPPHIRE',
      animationPreset: 'CINEMATIC',
      isGrandPrize: false,
      active: true,
      status: 'BELUM_DIMULAI',
    },
    {
      id: `${eventId}_dp_5`,
      eventId,
      tierName: 'Door Prize 5',
      productName: 'Mesin Cuci',
      description: 'Mesin cuci front loading kapasitas 8 kg hemat air dan energi.',
      quota: 1,
      svgKey: 'gift',
      order: 5,
      cardTheme: 'GOLD_PRESTIGE',
      animationPreset: 'GOLDEN_MOMENT',
      isGrandPrize: false,
      active: true,
      status: 'BELUM_DIMULAI',
    },
  ];
}

export const DEMO_USERS: UserAccount[] = [
  {
    id: 'user_super_admin',
    name: 'Super Admin PIM',
    username: 'superadmin',
    email: 'superadmin@pim.co.id',
    role: 'SUPER_ADMIN',
    unit: 'Panitia Acara PT PIM',
    active: true,
  },
];

export function buildInitialState(): PimAppState {
  const now = new Date().toISOString();
  const mainEventId = 'evt_akhir_tahun_2026';
  const secondEventId = 'evt_town_hall_2027';

  const events: PimEvent[] = [
    {
      id: mainEventId,
      name: 'Acara Akhir Tahun 2026',
      subtitle: 'Pengantongan Terakhir & Employee Appreciation',
      luckyDrawTitle: 'LUCKY DRAW',
      description: 'Rangkaian perayaan akhir tahun, penghargaan karyawan, Lucky Draw, dan Grand Door Prize PT Pupuk Iskandar Muda.',
      date: '2026-12-28',
      startTime: '08:00',
      endTime: '17:00',
      location: 'Gedung Serba Guna PT PIM, Krueng Geukueh, Aceh Utara',
      year: 2026,
      status: 'BERLANGSUNG',
      isActive: true,
      configLocked: false,
      settings: structuredClone(DEFAULT_EVENT_SETTINGS),
      createdAt: now,
      updatedAt: now,
    },
    {
      id: secondEventId,
      name: 'Town Hall Meeting 2027',
      subtitle: 'Menyambut Tahun Baru dengan Semangat Kolaborasi',
      luckyDrawTitle: 'DOOR PRIZE',
      description: 'Pertemuan tahunan jajaran manajemen dan seluruh karyawan PT Pupuk Iskandar Muda.',
      date: '2027-01-18',
      startTime: '09:00',
      endTime: '12:30',
      location: 'Auditorium Utama PT PIM',
      year: 2027,
      status: 'PERSIAPAN',
      isActive: false,
      configLocked: false,
      settings: structuredClone(DEFAULT_EVENT_SETTINGS),
      createdAt: now,
      updatedAt: now,
    },
  ];

  const participants = generateIndonesianParticipants(mainEventId, 500, 0.7, '001', '00091');
  const simulationParticipants = generateIndonesianParticipants(mainEventId, 200, 0.7, '901', '00099');
  const prizes = createDefaultPrizes(mainEventId);

  const stageTokens: StageDeviceToken[] = [
    {
      id: 'stage_tok_main',
      label: 'LED Panggung Utama',
      eventId: mainEventId,
      token: generateToken(20),
      pairingCode: generatePairingCode(),
      expiresAt: new Date(Date.now() + 7 * 24 * 3600 * 1000).toISOString(),
      revoked: false,
    },
  ];

  const activityLogs: ActivityLog[] = [
    {
      id: 'log_init_1',
      eventId: mainEventId,
      timestamp: now,
      actorName: 'Sistem',
      actorRole: 'SUPER_ADMIN',
      action: 'Inisialisasi Data',
      category: 'SYSTEM',
      description: 'Data awal Acara Akhir Tahun 2026 siap digunakan (500 peserta, 7 kategori hadiah).',
    },
  ];

  return {
    version: 1,
    currentUser: null,
    users: DEMO_USERS,
    stageTokens,
    events,
    activeEventId: mainEventId,
    participants,
    simulationParticipants,
    prizes,
    drawResults: [],
    simulationResults: [],
    attendanceRecords: participants
      .filter((p) => p.attended)
      .slice(0, 12)
      .map((p) => ({
        id: `att_${p.id}`,
        eventId: mainEventId,
        participantId: p.id,
        badge: p.badge,
        name: p.name,
        unitKerja: p.unitKerja,
        category: p.category,
        cardNumber: p.cardNumber,
        checkedInAt: p.checkInAt || now,
        deskName: 'Meja Registrasi A',
        operatorName: 'Siti Rahma',
        hatEligible: p.category === 'TKO',
        hatDistributed: p.hatDistributed,
        hatDistributedAt: p.hatDistributedAt,
      })),
    activityLogs,
    activeDrawMode: 'OFFICIAL',
    stageState: {
      eventId: mainEventId,
      mode: 'OFFICIAL',
      viewMode: 'CARDS_READY',
      activePrizeId: prizes[0].id,
      phase: 'IDLE',
      activeSlotIndex: null,
      revealedSlotIndices: [],
      countdownValue: null,
      autoRunning: false,
      paused: false,
      blankScreen: false,
      audioUnlocked: false,
      sequence: 1,
      lastCommandId: 'init_1',
      lastCommandLabel: 'Siap digunakan',
      updatedAt: now,
    },
    lastSyncedAt: now,
  };
}

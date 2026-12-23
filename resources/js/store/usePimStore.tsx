import { canBeDrawn } from '../utils/eligibility.ts';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { router, usePage } from '@inertiajs/react';
import { useConnectionStatus, useEchoPublic } from '@laravel/echo-react';
import type {
  AttendanceRecord,
  ConnectedStage,
  DrawMode,
  DrawResult,
  EventSettings,
  EventStatus,
  Participant,
  ParticipantCategory,
  PimEvent,
  LastScan,
  PimSnapshot,
  Prize,
  PrizeClaimStatus,
  RolePermissions,
  StageDeviceToken,
  StageState,
  StageViewMode,
  UserAccount,
  UserRole,
} from '../types/index.ts';
import { NO_PERMISSIONS } from '../types/index.ts';
import { DEFAULT_EVENT_SETTINGS } from '../data/constants.ts';
import { sfx } from '../box3d/sound.js';
import { api, authHeaders, failed, rememberStageToken, snakeKeys, withBase } from '../lib/http.ts';
import type { ToastItem } from '../components/ToastHost.tsx';
import { ToastHost } from '../components/ToastHost.tsx';

/*
 * Client side of the PIM data. The pages talk to this hook exactly as before (same names), but the data now lives on
 * the server: reads come from the Inertia `pim` prop, writes are requests to Laravel. Every write returns a Promise
 * and shows its own success/failure toast, so pages must not toast the same result again.
 */

type Tone = ToastItem['tone'];

export interface Outcome {
  ok: boolean;
  error?: string;
}

export interface RfidScanResult {
  outcome: 'SUCCESS_TKO' | 'SUCCESS_TKNO' | 'DUPLICATE' | 'NOT_FOUND';
  message: string;
  participant?: Participant;
  record?: AttendanceRecord;
}

interface DrawExecutionOptions {
  prizeId: string;
  slotIndex: number;
  mode?: DrawMode;
}

export interface EventFormData {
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
}

export type PrizeFormData = Omit<Prize, 'id' | 'eventId' | 'order' | 'status'> & { imageFile?: File | null };

interface ToastPayload {
  tone: Tone;
  title: string;
  message?: string | null;
}

interface PageProps {
  pim: PimSnapshot | null;
  flash: { toast: ToastPayload | null; stageToken?: StageDeviceToken | null };
  eventId?: string;
  boxSounds?: string[];
  [key: string]: unknown;
}

interface PimStoreContextValue {
  state: PimSnapshot;
  activeEvent: PimEvent;
  activeParticipants: Participant[];
  activePrizes: Prize[];
  activeResults: DrawResult[];
  eligibleParticipants: Participant[];
  permissions: RolePermissions;
  connectedStages: ConnectedStage[];
  notify: (title: string, message?: string, tone?: Tone) => void;
  // Auth
  logout: () => void;
  // Events
  setActiveEvent: (eventId: string) => Promise<Outcome>;
  createEvent: (data: EventFormData) => Promise<Outcome>;
  updateEvent: (eventId: string, patch: Partial<Omit<PimEvent, 'id' | 'settings'>>) => Promise<Outcome>;
  duplicateEvent: (eventId: string) => Promise<Outcome>;
  fillDemoData: (eventId: string) => Promise<Outcome>;
  resetToTownHall: () => Promise<Outcome>;
  updateAudioSettings: (patch: Partial<EventSettings['audio']>) => void;
  // Participants
  addParticipant: (data: Omit<Participant, 'id' | 'eventId' | 'no' | 'createdAt' | 'updatedAt' | 'attended' | 'hatDistributed'>) => Promise<Outcome>;
  updateParticipant: (id: string, patch: Partial<Participant>) => Promise<Outcome>;
  toggleParticipantActive: (id: string) => Promise<Outcome>;
  deleteParticipant: (id: string) => Promise<Outcome>;
  bulkToggleActive: (ids: string[], active: boolean) => Promise<Outcome>;
  applyTknoEligible: () => Promise<Outcome>;
  deleteAllParticipants: (category: 'ALL' | ParticipantCategory) => Promise<Outcome>;
  importParticipantsBatch: (
    rows: { name: string; badge: string; unitKerja: string; cardNumber: string; category: ParticipantCategory; eligible?: boolean }[],
    strategy: 'SKIP' | 'UPDATE',
  ) => Promise<Outcome & { inserted: number; updated: number; skipped: number }>;
  // Prizes
  addPrize: (data: PrizeFormData) => Promise<Outcome>;
  updatePrize: (id: string, patch: Partial<PrizeFormData>) => Promise<Outcome>;
  deletePrize: (id: string) => Promise<Outcome>;
  duplicatePrize: (id: string) => Promise<Outcome>;
  reorderPrizes: (orderedIds: string[]) => Promise<Outcome>;
  getPrizeStats: (prizeId: string, mode?: DrawMode) => {
    quota: number;
    confirmed: number;
    pending: number;
    active: number;
    remaining: number;
    disqualified: number;
    cancelled: number;
  };
  // Draw mode & stage control
  setDrawMode: (mode: DrawMode) => Promise<Outcome>;
  updateStageState: (patch: Partial<StageState>, commandLabel?: string) => Promise<Outcome>;
  setStageViewMode: (viewMode: StageViewMode, label?: string) => Promise<Outcome>;
  selectActivePrize: (prizeId: string) => Promise<Outcome>;
  drawSlotWinner: (opts: DrawExecutionOptions) => Promise<{ ok: boolean; result?: DrawResult; error?: string }>;
  revealSlotOnStage: (slotIndex: number) => Promise<Outcome>;
  confirmWinner: (resultId: string) => Promise<Outcome>;
  disqualifyWinner: (resultId: string, reason: string) => Promise<Outcome>;
  cancelWinnerReturnPool: (resultId: string, reason: string) => Promise<Outcome>;
  updateWinnerClaim: (resultId: string, claimStatus: PrizeClaimStatus, claimNote?: string) => Promise<Outcome>;
  resetOfficialDraw: (reason: string) => Promise<Outcome>;
  // Simulation
  generateSimulationPool: (count: number) => Promise<Outcome>;
  resetSimulation: () => Promise<Outcome>;
  // Attendance / RFID
  scanRfidCard: (cardNumber: string, deskName?: string) => Promise<RfidScanResult>;
  /** distributed = false takes the "handed over" mark back */
  confirmHatDistribution: (participantId: string, distributed?: boolean) => Promise<Outcome>;
  deleteAttendance: (recordId: string) => Promise<Outcome>;
  // Users & tokens
  addUser: (user: Omit<UserAccount, 'id' | 'active' | 'lastLoginAt'> & { password?: string }) => Promise<Outcome>;
  updateUserRole: (userId: string, role: UserRole) => Promise<Outcome>;
  updateUser: (userId: string, user: Omit<UserAccount, 'id' | 'active' | 'lastLoginAt'>) => Promise<Outcome>;
  resetUserPassword: (userId: string) => Promise<Outcome>;
  toggleUserActive: (userId: string) => Promise<Outcome>;
  createStageToken: (label: string, daysValid?: number) => Promise<StageDeviceToken | null>;
  revokeStageToken: (id: string) => Promise<Outcome>;
  sendStageHeartbeat: (label: string, eventIdOverride?: string) => void;
}

const PimStoreContext = createContext<PimStoreContextValue | null>(null);

// ---------------------------------------------------------------------------------------------------------------------

const EPOCH = new Date(0).toISOString();

const PLACEHOLDER_EVENT: PimEvent = {
  id: '0',
  name: 'PIM Event',
  subtitle: '',
  luckyDrawTitle: 'LUCKY DRAW',
  description: '',
  date: EPOCH.slice(0, 10),
  startTime: '08:00',
  endTime: '17:00',
  location: '',
  year: new Date().getFullYear(),
  status: 'DRAFT',
  isActive: true,
  configLocked: false,
  settings: DEFAULT_EVENT_SETTINGS,
  createdAt: EPOCH,
  updatedAt: EPOCH,
};

const EMPTY_STAGE: StageState = {
  eventId: '0',
  mode: 'OFFICIAL',
  viewMode: 'CARDS_READY',
  activePrizeId: null,
  phase: 'IDLE',
  activeSlotIndex: null,
  revealedSlotIndices: [],
  pendingWinnerResultId: null,
  countdownValue: null,
  autoRunning: false,
  paused: false,
  blankScreen: false,
  audioUnlocked: false,
  sequence: 0,
  lastCommandId: '',
  lastCommandLabel: '',
  updatedAt: EPOCH,
};

const EMPTY_SNAPSHOT: PimSnapshot = {
  version: 1,
  currentUser: null,
  users: [],
  stageTokens: [],
  events: [PLACEHOLDER_EVENT],
  activeEventId: PLACEHOLDER_EVENT.id,
  participants: [],
  simulationParticipants: [],
  prizes: [],
  drawResults: [],
  simulationResults: [],
  attendanceRecords: [],
  activityLogs: [],
  activeDrawMode: 'OFFICIAL',
  stageState: EMPTY_STAGE,
  lastSyncedAt: EPOCH,
  connectedStages: [],
  permissions: NO_PERMISSIONS,
  dataVersion: 0,
};

function upsert<T extends { id: string }>(list: T[], item: T): T[] {
  return list.some((x) => x.id === item.id) ? list.map((x) => (x.id === item.id ? item : x)) : [...list, item];
}

/** A fresh server snapshot wins, except that the stage never moves backwards (a slow reload must not undo a command). */
function adopt(previous: PimSnapshot, incoming: PimSnapshot): PimSnapshot {
  const sameEvent = previous.activeEventId === incoming.activeEventId;
  if (sameEvent && previous.stageState.sequence > incoming.stageState.sequence) {
    return { ...incoming, stageState: previous.stageState, activeDrawMode: previous.activeDrawMode };
  }
  return incoming;
}

let toastCounter = 0;

export const PimStoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const page = usePage<PageProps>();
  const { pim, flash } = page.props;

  const [state, setState] = useState<PimSnapshot>(pim ?? EMPTY_SNAPSHOT);
  const stateRef = useRef(state);
  stateRef.current = state;

  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const tabId = useRef(`tab_${Math.random().toString(36).slice(2, 10)}`);
  // Writes that must stay in order (stage commands, scans) run one after another.
  const queue = useRef<Promise<unknown>>(Promise.resolve());

  const inOrder = useCallback(<T,>(task: () => Promise<T>): Promise<T> => {
    const run = queue.current.then(task, task);
    queue.current = run.catch((): void => undefined);
    return run;
  }, []);

  // ---- toasts --------------------------------------------------------------------------------------------------
  const notify = useCallback((title: string, message?: string, tone: Tone = 'info') => {
    const id = `toast_${++toastCounter}`;
    setToasts((prev) => [...prev.slice(-4), { id, title, message, tone }]);
    window.setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 4200);
  }, []);

  const fail = useCallback(
    (error: string): Outcome => {
      notify('Gagal', error, 'error');
      return { ok: false, error };
    },
    [notify],
  );

  // Messages the server flashed with a redirect (saved, deleted, ...)
  useEffect(() => {
    const toast = flash?.toast;
    if (toast) notify(toast.title, toast.message ?? undefined, toast.tone);
  }, [flash?.toast, notify]);

  // Which recorded sound files the server has (the rest are synthesized)
  const boxSounds = page.props.boxSounds;
  useEffect(() => sfx.setAvailable(boxSounds ?? []), [boxSounds]);

  // ---- data from the server ---------------------------------------------------------------------------------------
  useEffect(() => {
    if (pim) setState((prev) => adopt(prev, pim));
  }, [pim]);

  const patch = useCallback((change: (s: PimSnapshot) => PimSnapshot) => setState((prev) => change(prev)), []);

  // A command's answer is the newest truth unless something even newer already arrived.
  const applyStage = useCallback(
    (stageState: StageState) =>
      patch((s) =>
        s.stageState.sequence > stageState.sequence ? s : { ...s, stageState, activeDrawMode: stageState.mode },
      ),
    [patch],
  );

  // ---- derived values ---------------------------------------------------------------------------------------------
  const activeEvent = useMemo(
    () => state.events.find((e) => e.id === state.activeEventId) ?? state.events[0] ?? PLACEHOLDER_EVENT,
    [state.events, state.activeEventId],
  );

  const activeParticipants = useMemo(
    () => (state.activeDrawMode === 'SIMULATION' ? state.simulationParticipants : state.participants),
    [state.participants, state.simulationParticipants, state.activeDrawMode],
  );

  const activePrizes = useMemo(
    () => [...state.prizes].sort((a, b) => a.order - b.order),
    [state.prizes],
  );

  const activeResults = useMemo(
    () => (state.activeDrawMode === 'SIMULATION' ? state.simulationResults : state.drawResults),
    [state.drawResults, state.simulationResults, state.activeDrawMode],
  );

  const eligibleParticipants = useMemo(() => {
    const blocked = new Set(
      activeResults
        .filter((r) => r.status === 'PENDING' || r.status === 'CONFIRMED' || r.status === 'DISQUALIFIED')
        .map((r) => r.participantId),
    );
    return activeParticipants.filter((p) => canBeDrawn(p) && !blocked.has(p.id));
  }, [activeParticipants, activeResults]);

  const permissions = state.permissions ?? NO_PERMISSIONS;
  const connectedStages = state.connectedStages ?? [];
  const eventId = state.activeEventId;

  // ---- how a write talks to the server ------------------------------------------------------------------------------

  /** An Inertia form post: the server answers with a redirect + toast, and the page props refresh by themselves. */
  const visit = useCallback(
    (
      method: 'post' | 'put' | 'patch' | 'delete',
      url: string,
      data: Record<string, unknown> = {},
      options: { forceFormData?: boolean } = {},
    ) =>
      new Promise<{ outcome: Outcome; page?: { props: PageProps } }>((resolve) => {
        router.visit(withBase(url), {
          method,
          data: data as never,
          preserveScroll: true,
          preserveState: true,
          forceFormData: options.forceFormData,
          onSuccess: (done) => resolve({ outcome: { ok: true }, page: done as unknown as { props: PageProps } }),
          onError: (errors) => {
            const message = String(Object.values(errors)[0] ?? 'Terjadi kesalahan.');
            notify('Gagal', message, 'error');
            resolve({ outcome: { ok: false, error: message } });
          },
          onCancel: () => resolve({ outcome: { ok: false, error: 'Permintaan dibatalkan.' } }),
        });
      }),
    [notify],
  );

  const form = useCallback(
    async (method: 'post' | 'put' | 'patch' | 'delete', url: string, data?: Record<string, unknown>): Promise<Outcome> =>
      (await inOrder(() => visit(method, url, data))).outcome,
    [inOrder, visit],
  );

  /** A JSON call to a /live endpoint. Shows the server's toast, and a toast when it fails. */
  const live = useCallback(
    async <T,>(method: 'POST' | 'PATCH' | 'DELETE', url: string, body?: unknown) => {
      const result = await inOrder(() => api<T>(method, url, body));
      if (failed(result)) {
        notify('Gagal', result.error, 'error');
        return result;
      }
      const toast = (result.data as { toast?: ToastPayload } | null)?.toast;
      if (toast) notify(toast.title, toast.message ?? undefined, toast.tone);
      return result;
    },
    [inOrder, notify],
  );

  /** Pull a fresh snapshot (used after live calls that change several lists at once). */
  const refresh = useCallback(() => {
    // async: a background refresh must not cancel (or be cancelled by) something the user just clicked, e.g. Logout
    router.reload({ only: ['pim'], headers: authHeaders(), async: true });
  }, []);

  // ---- auth ----------------------------------------------------------------------------------------------------------
  const logout = useCallback(() => {
    router.post(withBase('/logout'));
  }, []);

  // ---- events --------------------------------------------------------------------------------------------------------
  const setActiveEvent = useCallback((id: string) => form('post', `/events/${id}/activate`), [form]);
  const createEvent = useCallback((data: EventFormData) => form('post', '/events', snakeKeys({ ...data })), [form]);
  const updateEvent = useCallback(
    (id: string, change: Partial<Omit<PimEvent, 'id' | 'settings'>>) => form('put', `/events/${id}`, snakeKeys({ ...change })),
    [form],
  );
  const duplicateEvent = useCallback((id: string) => form('post', `/events/${id}/duplicate`), [form]);
  const fillDemoData = useCallback((id: string) => form('post', `/events/${id}/demo-data`), [form]);
  const resetToTownHall = useCallback(() => form('post', '/events/reset-town-hall', { confirm: 'RESET' }), [form]);

  const updateAudioSettings = useCallback(
    (change: Partial<EventSettings['audio']>) => {
      // Applied at once on this screen; staff screens also save it for everyone.
      patch((s) => ({
        ...s,
        events: s.events.map((e) =>
          e.id === s.activeEventId ? { ...e, settings: { ...e.settings, audio: { ...e.settings.audio, ...change } } } : e,
        ),
      }));
      if (stateRef.current.permissions?.runDraw) {
        void api('POST', `/live/events/${stateRef.current.activeEventId}/audio`, snakeKeys({ ...change }));
      }
    },
    [patch],
  );

  // ---- participants --------------------------------------------------------------------------------------------------
  const addParticipant = useCallback(
    (data: Parameters<PimStoreContextValue['addParticipant']>[0]) =>
      form('post', '/participants', snakeKeys({ ...data })),
    [form],
  );
  const updateParticipant = useCallback(
    (id: string, change: Partial<Participant>) => form('put', `/participants/${id}`, snakeKeys({ ...change })),
    [form],
  );
  const toggleParticipantActive = useCallback((id: string) => form('patch', `/participants/${id}/toggle`), [form]);
  const deleteParticipant = useCallback((id: string) => form('delete', `/participants/${id}`), [form]);
  const bulkToggleActive = useCallback(
    (ids: string[], active: boolean) => form('post', '/participants/bulk', { ids: ids.map(Number), active }),
    [form],
  );

  const applyTknoEligible = useCallback(() => form('post', '/participants/eligible-tkno', {}), [form]);

  const deleteAllParticipants = useCallback(
    (category: 'ALL' | ParticipantCategory) =>
      form('post', '/participants/delete-all', { category, confirm: category === 'ALL' ? 'HAPUS SEMUA' : `HAPUS ${category}` }),
    [form],
  );

  const importParticipantsBatch = useCallback<PimStoreContextValue['importParticipantsBatch']>(
    async (rows, strategy) => {
      const result = await inOrder(() =>
        api<{ inserted: number; updated: number; skipped: number }>('POST', '/participants/import', {
          strategy,
          rows: rows.map((r) => snakeKeys({ ...r })),
        }),
      );
      if (failed(result)) {
        notify('Gagal', result.error, 'error');
        return { ok: false, error: result.error, inserted: 0, updated: 0, skipped: 0 };
      }
      refresh();
      const { inserted, updated, skipped } = result.data;
      notify('Import selesai', `${inserted} baru, ${updated} diperbarui, ${skipped} dilewati.`, 'success');
      return { ok: true, inserted, updated, skipped };
    },
    [inOrder, notify, refresh],
  );

  // ---- prizes --------------------------------------------------------------------------------------------------------
  const prizePayload = (data: Partial<PrizeFormData>): Record<string, unknown> => {
    const { imageFile, ...rest } = data;
    const payload: Record<string, unknown> = snakeKeys({ ...rest });
    if (imageFile) payload.image = imageFile;
    return payload;
  };

  const addPrize = useCallback(
    async (data: PrizeFormData) => (await inOrder(() => visit('post', '/prizes', prizePayload(data), { forceFormData: Boolean(data.imageFile) }))).outcome,
    [inOrder, visit],
  );
  const updatePrize = useCallback(
    async (id: string, change: Partial<PrizeFormData>) =>
      (await inOrder(() => visit('put', `/prizes/${id}`, prizePayload(change), { forceFormData: Boolean(change.imageFile) }))).outcome,
    [inOrder, visit],
  );
  const deletePrize = useCallback((id: string) => form('delete', `/prizes/${id}`), [form]);
  const duplicatePrize = useCallback((id: string) => form('post', `/prizes/${id}/duplicate`), [form]);
  const reorderPrizes = useCallback((ids: string[]) => form('post', '/prizes/reorder', { ids: ids.map(Number) }), [form]);

  const getPrizeStats = useCallback(
    (prizeId: string, modeOverride?: DrawMode) => {
      const mode = modeOverride ?? state.activeDrawMode;
      const prize = state.prizes.find((p) => p.id === prizeId);
      const list = mode === 'SIMULATION' ? state.simulationResults : state.drawResults;
      const mine = list.filter((r) => r.prizeId === prizeId);
      const count = (status: DrawResult['status']) => mine.filter((r) => r.status === status).length;
      const confirmed = count('CONFIRMED');
      const pending = count('PENDING');
      const active = confirmed + pending;
      const quota = prize?.quota ?? 0;
      return {
        quota,
        confirmed,
        pending,
        active,
        remaining: Math.max(0, quota - active),
        disqualified: count('DISQUALIFIED'),
        cancelled: count('CANCELLED_RETURNED'),
      };
    },
    [state.activeDrawMode, state.prizes, state.drawResults, state.simulationResults],
  );

  // ---- stage ---------------------------------------------------------------------------------------------------------
  /** Commands the stage. The change is shown here immediately and confirmed by the server's answer. */
  const stageCall = useCallback(
    async (path: string, body: Record<string, unknown>, optimistic?: Partial<StageState>): Promise<Outcome> => {
      // Shown right away; the server's answer (with the real sequence number) replaces it below.
      if (optimistic) patch((s) => ({ ...s, stageState: { ...s.stageState, ...optimistic } }));
      const result = await live<{ stageState: StageState }>('POST', `/live/events/${stateRef.current.activeEventId}/${path}`, body);
      if (failed(result)) return { ok: false, error: result.error };
      applyStage(result.data.stageState);
      return { ok: true };
    },
    [applyStage, live],
  );

  const setDrawMode = useCallback((mode: DrawMode) => stageCall('stage/mode', { mode }), [stageCall]);

  const updateStageState = useCallback(
    (change: Partial<StageState>, commandLabel?: string) =>
      stageCall('stage', { ...snakeKeys({ ...change }), label: commandLabel }, change),
    [stageCall],
  );

  const setStageViewMode = useCallback(
    (viewMode: StageViewMode, label?: string) => stageCall('stage/view-mode', { view_mode: viewMode, label }),
    [stageCall],
  );
  const selectActivePrize = useCallback((prizeId: string) => stageCall('stage/prize', { prize_id: Number(prizeId) }), [stageCall]);
  const revealSlotOnStage = useCallback((slotIndex: number) => stageCall('stage/reveal', { slot_index: slotIndex }), [stageCall]);

  // ---- draw & winners ------------------------------------------------------------------------------------------------
  const drawSlotWinner = useCallback<PimStoreContextValue['drawSlotWinner']>(
    async ({ prizeId, slotIndex, mode }) => {
      const result = await live<{ result: DrawResult; prize: Prize; event: PimEvent }>(
        'POST',
        `/live/events/${stateRef.current.activeEventId}/draws`,
        { prize_id: Number(prizeId), slot_index: slotIndex, mode },
      );
      if (failed(result)) return { ok: false, error: result.error };

      const { result: drawn, prize, event } = result.data;
      patch((s) => ({
        ...s,
        drawResults: drawn.mode === 'OFFICIAL' ? upsert(s.drawResults, drawn) : s.drawResults,
        simulationResults: drawn.mode === 'SIMULATION' ? upsert(s.simulationResults, drawn) : s.simulationResults,
        prizes: upsert(s.prizes, prize),
        events: upsert(s.events, { ...s.events.find((e) => e.id === event.id), ...event }),
        stageState: { ...s.stageState, pendingWinnerResultId: drawn.id },
      }));
      return { ok: true, result: drawn };
    },
    [live, patch],
  );

  const winnerCall = useCallback(
    async (path: string, method: 'POST' | 'PATCH', body?: unknown): Promise<Outcome> => {
      const result = await live<{ result: DrawResult; prize: Prize; stageState: StageState }>(method, `/live/draw-results/${path}`, body);
      if (failed(result)) return { ok: false, error: result.error };

      const { result: updated, prize, stageState } = result.data;
      patch((s) => ({
        ...s,
        drawResults: updated.mode === 'OFFICIAL' ? upsert(s.drawResults, updated) : s.drawResults,
        simulationResults: updated.mode === 'SIMULATION' ? upsert(s.simulationResults, updated) : s.simulationResults,
        prizes: upsert(s.prizes, prize),
      }));
      applyStage(stageState);
      return { ok: true };
    },
    [applyStage, live, patch],
  );

  const confirmWinner = useCallback((id: string) => winnerCall(`${id}/confirm`, 'POST'), [winnerCall]);
  const disqualifyWinner = useCallback((id: string, reason: string) => winnerCall(`${id}/disqualify`, 'POST', { reason }), [winnerCall]);
  const cancelWinnerReturnPool = useCallback((id: string, reason: string) => winnerCall(`${id}/cancel`, 'POST', { reason }), [winnerCall]);
  const updateWinnerClaim = useCallback(
    (id: string, claimStatus: PrizeClaimStatus, claimNote?: string) =>
      winnerCall(`${id}/claim`, 'PATCH', { claim_status: claimStatus, claim_note: claimNote }),
    [winnerCall],
  );

  const resetOfficialDraw = useCallback(
    async (reason: string): Promise<Outcome> => {
      const result = await live('POST', `/live/events/${stateRef.current.activeEventId}/draws/reset`, { reason });
      if (failed(result)) return { ok: false, error: result.error };
      refresh();
      return { ok: true };
    },
    [live, refresh],
  );

  // ---- simulation ----------------------------------------------------------------------------------------------------
  const generateSimulationPool = useCallback(
    async (count: number): Promise<Outcome> => {
      const result = await live('POST', `/live/events/${stateRef.current.activeEventId}/simulation/generate`, { count });
      if (failed(result)) return { ok: false, error: result.error };
      refresh();
      return { ok: true };
    },
    [live, refresh],
  );

  const resetSimulation = useCallback(async (): Promise<Outcome> => {
    const result = await live('POST', `/live/events/${stateRef.current.activeEventId}/simulation/reset`);
    if (failed(result)) return { ok: false, error: result.error };
    refresh();
    return { ok: true };
  }, [live, refresh]);

  // ---- attendance ----------------------------------------------------------------------------------------------------
  const scanRfidCard = useCallback<PimStoreContextValue['scanRfidCard']>(
    async (cardNumber, deskName = 'Pos Absensi') => {
      const result = await inOrder(() =>
        api<RfidScanResult>('POST', `/live/events/${stateRef.current.activeEventId}/attendance/scan`, {
          card_number: cardNumber,
          desk_name: deskName,
        }),
      );

      if (failed(result)) {
        notify('Gagal', result.error, 'error');
        return { outcome: 'NOT_FOUND', message: result.error };
      }

      const { participant, record } = result.data;
      if (participant && record) {
        patch((s) => ({
          ...s,
          participants: upsert(s.participants, participant),
          attendanceRecords: [record, ...s.attendanceRecords.filter((r) => r.id !== record.id)],
        }));
      }
      return result.data;
    },
    [inOrder, notify, patch],
  );

  const confirmHatDistribution = useCallback(
    async (participantId: string, distributed = true): Promise<Outcome> => {
      const result = await live<{ record: AttendanceRecord }>('POST', `/live/participants/${participantId}/hat`, { distributed });
      if (failed(result)) return { ok: false, error: result.error };
      const { record } = result.data;
      patch((s) => ({
        ...s,
        attendanceRecords: upsert(s.attendanceRecords, record),
        participants: s.participants.map((p) =>
          p.id === participantId ? { ...p, hatDistributed: Boolean(record.hatDistributed), hatDistributedAt: record.hatDistributedAt } : p,
        ),
      }));
      return { ok: true };
    },
    [live, patch],
  );

  const deleteAttendance = useCallback(
    async (recordId: string): Promise<Outcome> => {
      const result = await live<{ participant: Participant }>('DELETE', `/live/attendance/${recordId}`);
      if (failed(result)) return { ok: false, error: result.error };
      const { participant } = result.data;
      patch((s) => ({
        ...s,
        attendanceRecords: s.attendanceRecords.filter((r) => r.id !== recordId),
        participants: upsert(s.participants, participant),
      }));
      return { ok: true };
    },
    [live, patch],
  );

  // ---- users & tokens ------------------------------------------------------------------------------------------------
  const addUser = useCallback(
    (user: Parameters<PimStoreContextValue['addUser']>[0]) => form('post', '/users', snakeKeys({ ...user })),
    [form],
  );
  const updateUserRole = useCallback((userId: string, role: UserRole) => form('patch', `/users/${userId}/role`, { role }), [form]);
  const updateUser = useCallback(
    (userId: string, user: Omit<UserAccount, 'id' | 'active' | 'lastLoginAt'>) => form('put', `/users/${userId}`, snakeKeys({ ...user })),
    [form],
  );
  const resetUserPassword = useCallback((userId: string) => form('post', `/users/${userId}/reset-password`), [form]);
  const toggleUserActive = useCallback((userId: string) => form('patch', `/users/${userId}/toggle`), [form]);

  const createStageToken = useCallback(
    async (label: string, daysValid = 7): Promise<StageDeviceToken | null> => {
      const { outcome, page: done } = await inOrder(() => visit('post', '/stage-tokens', { label, days_valid: daysValid }));
      return outcome.ok ? (done?.props.flash.stageToken ?? null) : null;
    },
    [inOrder, visit],
  );
  const revokeStageToken = useCallback((id: string) => form('delete', `/stage-tokens/${id}`), [form]);

  const sendStageHeartbeat = useCallback((label: string, eventIdOverride?: string) => {
    void api('POST', `/live/events/${eventIdOverride ?? stateRef.current.activeEventId}/heartbeat`, {
      tab_id: tabId.current,
      label,
    });
  }, []);

  // ---- keep every screen in step -----------------------------------------------------------------------------------
  useLiveSync(eventId, state, refresh, patch, Boolean(pim));

  const value: PimStoreContextValue = {
    state,
    activeEvent,
    activeParticipants,
    activePrizes,
    activeResults,
    eligibleParticipants,
    permissions,
    connectedStages,
    notify,
    logout,
    setActiveEvent,
    createEvent,
    updateEvent,
    duplicateEvent,
    fillDemoData,
    resetToTownHall,
    updateAudioSettings,
    addParticipant,
    updateParticipant,
    toggleParticipantActive,
    deleteParticipant,
    bulkToggleActive,
    importParticipantsBatch,
    applyTknoEligible,
    deleteAllParticipants,
    addPrize,
    updatePrize,
    deletePrize,
    duplicatePrize,
    reorderPrizes,
    getPrizeStats,
    setDrawMode,
    updateStageState,
    setStageViewMode,
    selectActivePrize,
    drawSlotWinner,
    revealSlotOnStage,
    confirmWinner,
    disqualifyWinner,
    cancelWinnerReturnPool,
    updateWinnerClaim,
    resetOfficialDraw,
    generateSimulationPool,
    resetSimulation,
    scanRfidCard,
    confirmHatDistribution,
    deleteAttendance,
    addUser,
    updateUserRole,
    updateUser,
    resetUserPassword,
    toggleUserActive,
    createStageToken,
    revokeStageToken,
    sendStageHeartbeat,
  };

  return (
    <PimStoreContext.Provider value={value}>
      {children}
      <ToastHost toasts={toasts} onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))} />
    </PimStoreContext.Provider>
  );
};

export function usePimStore(): PimStoreContextValue {
  const ctx = useContext(PimStoreContext);
  if (!ctx) throw new Error('usePimStore must be used inside PimStoreProvider');
  return ctx;
}

/** Device token for big screens: remembered from `?token=` so a reload does not lose access. */
export function useStageToken(): void {
  useEffect(() => {
    const token = new URLSearchParams(window.location.search).get('token');
    if (token) rememberStageToken(token);
  }, []);
}

// ---------------------------------------------------------------------------------------------------------------------
// Realtime. The server rings a "doorbell" over WebSocket (Reverb) with no data in it; the screen then asks for the data.
// A light poll runs as well, so everything keeps working when the WebSocket server is not running.

interface StagePart {
  stageState: StageState;
  drawResults: DrawResult[];
  simulationResults: DrawResult[];
  prizes: Prize[];
}

function useLiveSync(
  eventId: string,
  state: PimSnapshot,
  refresh: () => void,
  patch: (change: (s: PimSnapshot) => PimSnapshot) => void,
  enabled: boolean,
): void {
  const known = useRef({ sequence: state.stageState.sequence, dataVersion: state.dataVersion ?? 0 });
  known.current = { sequence: state.stageState.sequence, dataVersion: state.dataVersion ?? 0 };

  const wsStatus = useConnectionStatus();
  // Without a WebSocket server (meta tag empty) the "null" Echo driver may still report "connected": never trust that, keep polling fast.
  const hasWebSocket = Boolean(document.querySelector('meta[name="realtime"]')?.getAttribute('content'));
  const connected = hasWebSocket && wsStatus === 'connected';

  const applyStage = useCallback(
    ({ stageState, drawResults, simulationResults, prizes }: StagePart) => {
      patch((s) =>
        s.stageState.sequence > stageState.sequence
          ? s
          : { ...s, stageState, drawResults, simulationResults, prizes, activeDrawMode: stageState.mode },
      );
    },
    [patch],
  );

  /** Stage commands only change a small part of the data, so only that part is fetched. */
  const syncStage = useCallback(async () => {
    const result = await api<StagePart>('GET', `/live/events/${eventId}/stage-state`);
    if (!failed(result)) applyStage(result.data);
  }, [eventId, applyStage]);

  const latest = useRef(state);
  latest.current = state;

  // The front-of-house monitor never reloads the whole participant list for a tap: one small request is enough.
  const isAttendanceScreen = usePage().component === 'AttendanceDisplay';
  const syncLastScan = useCallback(async () => {
    const result = await api<{
      lastScan: LastScan | null;
      attendance: { attended: number; total: number };
      recent: AttendanceRecord[];
      dataVersion: number;
    }>('GET', `/live/events/${eventId}/last-scan`);
    if (failed(result)) return;
    const { lastScan, attendance, recent, dataVersion } = result.data;
    patch((s) => ({ ...s, lastScan, attendanceCounts: attendance, attendanceRecords: recent, dataVersion }));
  }, [eventId, patch]);

  // Several rings in a row (a draw sends a few) become one reload.
  const reloadTimer = useRef<number>(0);
  const reloadSoon = useCallback(() => {
    window.clearTimeout(reloadTimer.current);
    reloadTimer.current = window.setTimeout(refresh, 120);
  }, [refresh]);
  useEffect(() => () => window.clearTimeout(reloadTimer.current), []);

  const live = enabled && eventId !== PLACEHOLDER_EVENT.id;
  const channelEvent = live ? eventId : '0';

  // The stage bell carries the stage state itself (no names), so most phases need no extra request at all.
  useEchoPublic<{ sequence: number; stage?: StageState }>(`stage.${channelEvent}`, '.stage.changed', (e) => {
    if (!live || e.sequence <= known.current.sequence) return;
    const stage = e.stage;
    const pending = stage?.pendingWinnerResultId;
    const winnerKnown = !pending || [...latest.current.drawResults, ...latest.current.simulationResults].some((r) => r.id === pending);
    if (!stage || !winnerKnown) {
      void syncStage(); // a new draw whose winner this screen has not got yet: fetched once, the next phases are instant
      return;
    }
    patch((s) => (s.stageState.sequence > stage.sequence ? s : { ...s, stageState: stage, activeDrawMode: stage.mode }));
  });
  useEchoPublic<{ scope?: string }>(`data.${channelEvent}`, '.data.changed', (e) => {
    if (!live) return;
    // The winner is picked before the stage command follows: fetch it right away (small) so the screen is ready in time.
    if (e.scope === 'draw' || e.scope === 'winner' || e.scope === 'simulation') void syncStage();
    // The tap itself never travels over the public channel: ask for it (small), then let the full lists follow.
    if (e.scope === 'attendance') void syncLastScan();
    if (!(e.scope === 'attendance' && isAttendanceScreen)) reloadSoon();
  });

  // Big screens and a draw in progress need the quickest updates; an idle admin page can relax.
  const isScreen = ['LiveStage', 'AttendanceDisplay'].includes(usePage().component);
  const fastRef = useRef(false);
  fastRef.current = isScreen || state.stageState.phase !== 'IDLE';

  useEffect(() => {
    if (!live) return undefined;

    let stopped = false;
    let timer = 0;
    const check = async () => {
      // With ?since the server sends the stage data in the same answer when something changed: one round trip, not two.
      const result = await api<{ sequence: number; dataVersion: number; stage?: StagePart }>(
        'GET',
        `/live/events/${eventId}/sequence?since=${known.current.sequence}`,
      );
      const problem = !failed(result)
        ? null
        : result.status === 403 || result.status === 401
          ? 'Token layar tidak berlaku (dicabut atau dihapus). Buka tautan token yang baru.'
          : result.status === 0
            ? 'Tidak terhubung ke server. Mencoba lagi...'
            : null;
      if (!stopped && latest.current.syncError !== problem) patch((s) => ({ ...s, syncError: problem }));
      if (!stopped && !failed(result)) {
        if (result.data.stage) applyStage(result.data.stage);
        if (result.data.dataVersion !== known.current.dataVersion) {
          if (isAttendanceScreen) void syncLastScan();
          else reloadSoon();
        }
        else if (result.data.sequence !== known.current.sequence && !result.data.stage) void syncStage();
      }
      // A poll never starts before the previous one is answered, so a slow server is not flooded.
      if (!stopped) timer = window.setTimeout(check, connected ? 8000 : fastRef.current ? 500 : 1500);
    };

    timer = window.setTimeout(check, connected ? 8000 : fastRef.current ? 500 : 1500);
    return () => {
      stopped = true;
      window.clearTimeout(timer);
    };
  }, [live, eventId, connected, reloadSoon, syncStage, applyStage, isAttendanceScreen, syncLastScan]);
}

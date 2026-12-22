import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  buildInitialState,
  createDefaultPrizes,
  createDemoParticipants,
  createDoorPrizes,
  DEFAULT_EVENT_SETTINGS,
  generateIndonesianParticipants,
} from '../data/seedData.ts';
import type {
  ActivityLog,
  AttendanceRecord,
  DrawMode,
  DrawResult,
  EventSettings,
  EventStatus,
  Participant,
  ParticipantCategory,
  PimAppState,
  PimEvent,
  Prize,
  PrizeClaimStatus,
  StageDeviceToken,
  StageState,
  StageViewMode,
  UserAccount,
  UserRole,
} from '../types/index.ts';
import { ROLE_PERMISSIONS } from '../types/index.ts';
import { generateId, generatePairingCode, generateToken, pickRandomItem } from '../utils/cryptoRandom.ts';
import type { ToastItem } from '../components/ToastHost.tsx';
import { ToastHost } from '../components/ToastHost.tsx';

const STORAGE_KEY = 'pim_event_system_state_v2';
const CHANNEL_NAME = 'pim_event_sync_v2';

interface SyncEnvelope {
  type: 'STATE_UPDATE' | 'STAGE_HEARTBEAT' | 'STAGE_PING';
  senderId: string;
  timestamp: number;
  payload?: PimAppState;
  stageInfo?: { tabId: string; eventId: string; label: string };
}

interface DrawExecutionOptions {
  prizeId: string;
  slotIndex: number;
  mode?: DrawMode;
}

export interface RfidScanResult {
  outcome: 'SUCCESS_TKO' | 'SUCCESS_TKNO' | 'DUPLICATE' | 'NOT_FOUND';
  message: string;
  participant?: Participant;
  record?: AttendanceRecord;
}

interface PimStoreContextValue {
  state: PimAppState;
  activeEvent: PimEvent;
  activeParticipants: Participant[];
  activePrizes: Prize[];
  activeResults: DrawResult[];
  eligibleParticipants: Participant[];
  permissions: typeof ROLE_PERMISSIONS[UserRole];
  connectedStages: { tabId: string; eventId: string; label: string; lastSeen: number }[];
  notify: (title: string, message?: string, tone?: ToastItem['tone']) => void;
  // Auth
  login: (usernameOrEmail: string, roleOverride?: UserRole) => boolean;
  logout: () => void;
  // Events
  setActiveEvent: (eventId: string) => void;
  createEvent: (data: {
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
  }) => PimEvent;
  updateEvent: (eventId: string, patch: Partial<Omit<PimEvent, 'id' | 'settings'>>) => void;
  duplicateEvent: (eventId: string) => void;
  fillDemoData: (eventId: string) => void;
  updateEventSettings: (patch: Partial<EventSettings>) => void;
  updateAudioSettings: (patch: Partial<EventSettings['audio']>) => void;
  // Participants
  addParticipant: (data: Omit<Participant, 'id' | 'eventId' | 'no' | 'createdAt' | 'updatedAt' | 'attended' | 'hatDistributed'>) => { ok: boolean; error?: string };
  updateParticipant: (id: string, patch: Partial<Participant>) => { ok: boolean; error?: string };
  toggleParticipantActive: (id: string) => void;
  deleteParticipant: (id: string) => { ok: boolean; error?: string };
  bulkToggleActive: (ids: string[], active: boolean) => void;
  importParticipantsBatch: (
    rows: { name: string; badge: string; unitKerja: string; cardNumber: string; category: ParticipantCategory }[],
    strategy: 'SKIP' | 'UPDATE',
  ) => { inserted: number; updated: number; skipped: number };
  // Prizes
  addPrize: (data: Omit<Prize, 'id' | 'eventId' | 'order' | 'status'>) => void;
  updatePrize: (id: string, patch: Partial<Prize>) => { ok: boolean; error?: string };
  deletePrize: (id: string) => { ok: boolean; error?: string };
  duplicatePrize: (id: string) => void;
  reorderPrizes: (orderedIds: string[]) => void;
  getPrizeStats: (prizeId: string, mode?: DrawMode) => {
    quota: number;
    confirmed: number;
    pending: number;
    active: number;
    remaining: number;
    disqualified: number;
    cancelled: number;
  };
  // Draw Mode & Stage Control
  setDrawMode: (mode: DrawMode) => void;
  updateStageState: (patch: Partial<StageState>, commandLabel?: string) => void;
  setStageViewMode: (viewMode: StageViewMode, label?: string) => void;
  selectActivePrize: (prizeId: string) => void;
  drawSlotWinner: (opts: DrawExecutionOptions) => { ok: boolean; result?: DrawResult; error?: string };
  revealSlotOnStage: (slotIndex: number) => void;
  confirmWinner: (resultId: string) => void;
  disqualifyWinner: (resultId: string, reason: string) => void;
  cancelWinnerReturnPool: (resultId: string, reason: string) => void;
  updateWinnerClaim: (resultId: string, claimStatus: PrizeClaimStatus, claimNote?: string) => void;
  // Simulation
  generateSimulationPool: (count: number) => void;
  resetSimulation: () => void;
  // Attendance / RFID
  scanRfidCard: (cardNumber: string, deskName?: string) => RfidScanResult;
  confirmHatDistribution: (participantId: string) => void;
  // Users & Tokens
  addUser: (user: Omit<UserAccount, 'id'>) => void;
  updateUserRole: (userId: string, role: UserRole) => void;
  toggleUserActive: (userId: string) => void;
  createStageToken: (label: string, daysValid?: number) => StageDeviceToken;
  revokeStageToken: (id: string) => void;
  // Backup / Reset
  exportBackupJson: () => string;
  importBackupJson: (raw: string) => { ok: boolean; error?: string };
  resetOfficialDraw: (reason: string) => void;
  sendStageHeartbeat: (label: string, eventIdOverride?: string) => void;
}

const PimStoreContext = createContext<PimStoreContextValue | null>(null);

// A browser with no saved data starts from the demo seed. Date it at epoch so it can never look newer than the
// real data on the server (otherwise a fresh browser profile overwrote everything with the seed).
function seedState(): PimAppState {
  return { ...buildInitialState(), lastSyncedAt: new Date(0).toISOString() };
}

function loadPersistedState(): PimAppState {
  if (typeof window === 'undefined') return seedState();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return seedState();
    const parsed = JSON.parse(raw) as PimAppState;
    if (!parsed || !parsed.events || parsed.events.length === 0) {
      return seedState();
    }
    return parsed;
  } catch {
    return seedState();
  }
}

function isRemoteStateNewer(candidate: PimAppState, current: PimAppState): boolean {
  if (!candidate || !candidate.events || candidate.events.length === 0) return false;
  const candSync = Date.parse(candidate.lastSyncedAt || '') || 0;
  const currSync = Date.parse(current.lastSyncedAt || '') || 0;
  if (candSync !== currSync) return candSync > currSync;
  const candSeq = candidate.stageState?.sequence ?? 0;
  const currSeq = current.stageState?.sequence ?? 0;
  if (candSeq !== currSeq) return candSeq > currSeq;
  return candidate.stageState?.lastCommandId !== current.stageState?.lastCommandId;
}

export const PimStoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<PimAppState>(loadPersistedState);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [stageHeartbeats, setStageHeartbeats] = useState<
    Record<string, { tabId: string; eventId: string; label: string; lastSeen: number }>
  >({});

  const tabIdRef = useRef<string>(generateId('tab'));
  const channelRef = useRef<BroadcastChannel | null>(null);
  const stateRef = useRef<PimAppState>(state);
  const hasMountedRef = useRef(false);
  const lastRemoteMarkerRef = useRef<string>('');
  const sseConnectedRef = useRef(false);
  // No pushes until the first server read is done, so a stale local copy cannot overwrite newer server data
  const serverCheckedRef = useRef(false);
  const drawLockRef = useRef(false);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  const notify = useCallback(
    (title: string, message?: string, tone: ToastItem['tone'] = 'info') => {
      const id = generateId('toast');
      setToasts((prev) => [...prev.slice(-4), { id, title, message, tone }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4200);
    },
    [],
  );

  const pushStateToServer = useCallback((nextState: PimAppState) => {
    if (typeof window === 'undefined') return;
    fetch('/api/sync/state', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ senderId: tabIdRef.current, state: nextState }),
    }).catch(() => {
      // ignore offline / transient network errors
    });
  }, []);

  // Persist + broadcast + push to server relay whenever state updates locally
  useEffect(() => {
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      try {
        if (!window.localStorage.getItem(STORAGE_KEY)) {
          window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
        }
      } catch {
        // storage quota fallback
      }
      return;
    }

    const marker = `${state.lastSyncedAt}|${state.stageState.sequence}|${state.stageState.lastCommandId}`;
    if (lastRemoteMarkerRef.current === marker) {
      return;
    }

    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // storage quota fallback
    }
    if (channelRef.current) {
      const msg: SyncEnvelope = {
        type: 'STATE_UPDATE',
        senderId: tabIdRef.current,
        timestamp: Date.now(),
        payload: state,
      };
      try {
        channelRef.current.postMessage(msg);
      } catch {
        // ignore closed channel
      }
    }
    if (serverCheckedRef.current) pushStateToServer(state);
  }, [state, pushStateToServer]);

  // Listen for cross-tab, cross-iframe, and cross-device realtime updates (SSE + HTTP fallback + BroadcastChannel + storage)
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const isStageRoute = () => window.location.hash.startsWith('#/stage');

    const applyIncomingState = (incoming: PimAppState | undefined | null) => {
      if (!incoming || !isRemoteStateNewer(incoming, stateRef.current)) return;
      const merged: PimAppState =
        !isStageRoute() && stateRef.current.currentUser && !incoming.currentUser
          ? { ...incoming, currentUser: stateRef.current.currentUser }
          : incoming;
      const marker = `${merged.lastSyncedAt}|${merged.stageState.sequence}|${merged.stageState.lastCommandId}`;
      lastRemoteMarkerRef.current = marker;
      stateRef.current = merged;
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
      } catch {
        // ignore
      }
      setState(merged);
    };

    const mergeServerStages = (
      stages: { tabId: string; eventId: string; label: string; lastSeen: number }[] | undefined,
    ) => {
      if (!Array.isArray(stages)) return;
      const next: Record<string, { tabId: string; eventId: string; label: string; lastSeen: number }> = {};
      stages.forEach((s) => {
        if (s && s.tabId) next[s.tabId] = s;
      });
      setStageHeartbeats(next);
    };

    const syncFromLocalStorage = () => {
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (!raw) return;
        applyIncomingState(JSON.parse(raw) as PimAppState);
      } catch {
        // ignore malformed storage
      }
    };

    const syncFromServer = async (allowSeed: boolean) => {
      try {
        await syncFromServerOnce(allowSeed);
      } finally {
        serverCheckedRef.current = true;
      }
    };
    const syncFromServerOnce = async (allowSeed: boolean) => {
      try {
        const res = await fetch('/api/sync/state', { cache: 'no-store' });
        if (!res.ok) return;
        const data = (await res.json()) as {
          state?: PimAppState | null;
          stages?: { tabId: string; eventId: string; label: string; lastSeen: number }[];
        };
        if (data.stages) mergeServerStages(data.stages);
        if (data.state) {
          applyIncomingState(data.state);
        } else if (allowSeed && !isStageRoute()) {
          pushStateToServer(stateRef.current);
        }
      } catch {
        // server unreachable fallback to localStorage/BroadcastChannel
      }
    };

    // Initial server sync immediately on boot
    void syncFromServer(true);

    // Server-Sent Events stream for instant push across iframe / tabs / browsers / devices
    let es: EventSource | null = null;
    if ('EventSource' in window) {
      try {
        es = new EventSource('/api/sync/stream');
        es.onopen = () => {
          sseConnectedRef.current = true;
        };
        es.onerror = () => {
          sseConnectedRef.current = false;
        };
        es.addEventListener('hello', (ev) => {
          try {
            sseConnectedRef.current = true;
            const data = JSON.parse((ev as MessageEvent<string>).data) as {
              state?: PimAppState | null;
              stages?: { tabId: string; eventId: string; label: string; lastSeen: number }[];
            };
            if (data.stages) mergeServerStages(data.stages);
            if (data.state) {
              applyIncomingState(data.state);
            } else if (!isStageRoute()) {
              pushStateToServer(stateRef.current);
            }
          } catch {
            // ignore
          }
        });
        es.addEventListener('state', (ev) => {
          try {
            const data = JSON.parse((ev as MessageEvent<string>).data) as {
              senderId?: string;
              state?: PimAppState;
            };
            if (!data || data.senderId === tabIdRef.current) return;
            applyIncomingState(data.state);
          } catch {
            // ignore
          }
        });
        es.addEventListener('stages', (ev) => {
          try {
            const data = JSON.parse((ev as MessageEvent<string>).data) as {
              stages?: { tabId: string; eventId: string; label: string; lastSeen: number }[];
            };
            mergeServerStages(data.stages);
          } catch {
            // ignore
          }
        });
      } catch {
        sseConnectedRef.current = false;
      }
    }

    let bc: BroadcastChannel | null = null;
    if ('BroadcastChannel' in window) {
      bc = new BroadcastChannel(CHANNEL_NAME);
      channelRef.current = bc;
      bc.onmessage = (ev: MessageEvent<SyncEnvelope>) => {
        const msg = ev.data;
        if (!msg || msg.senderId === tabIdRef.current) return;
        if (msg.type === 'STATE_UPDATE' && msg.payload) {
          applyIncomingState(msg.payload);
        } else if (msg.type === 'STAGE_PING') {
          try {
            bc?.postMessage({
              type: 'STATE_UPDATE',
              senderId: tabIdRef.current,
              timestamp: Date.now(),
              payload: stateRef.current,
            } satisfies SyncEnvelope);
          } catch {
            // ignore
          }
        } else if (msg.type === 'STAGE_HEARTBEAT' && msg.stageInfo) {
          setStageHeartbeats((prev) => ({
            ...prev,
            [msg.stageInfo!.tabId]: {
              ...msg.stageInfo!,
              lastSeen: Date.now(),
            },
          }));
        }
      };

      try {
        bc.postMessage({
          type: 'STAGE_PING',
          senderId: tabIdRef.current,
          timestamp: Date.now(),
        } satisfies SyncEnvelope);
      } catch {
        // ignore
      }
    }

    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY && e.newValue) {
        try {
          applyIncomingState(JSON.parse(e.newValue) as PimAppState);
        } catch {
          // ignore
        }
      }
    };

    const onFocusOrVisible = () => {
      if (document.visibilityState === 'hidden') return;
      syncFromLocalStorage();
      void syncFromServer(false);
      if (channelRef.current) {
        try {
          channelRef.current.postMessage({
            type: 'STAGE_PING',
            senderId: tabIdRef.current,
            timestamp: Date.now(),
          } satisfies SyncEnvelope);
        } catch {
          // ignore
        }
      }
    };

    window.addEventListener('storage', onStorage);
    window.addEventListener('focus', onFocusOrVisible);
    document.addEventListener('visibilitychange', onFocusOrVisible);

    // LocalStorage fast poll for same-partition tabs
    const pollTimer = window.setInterval(syncFromLocalStorage, 350);

    // Lightweight HTTP fallback poll only when SSE stream is not connected
    const serverPollTimer = window.setInterval(() => {
      if (!sseConnectedRef.current) {
        void syncFromServer(false);
      }
    }, 1500);

    const pruneTimer = window.setInterval(() => {
      const cutoff = Date.now() - 12000;
      setStageHeartbeats((prev) => {
        const next: typeof prev = {};
        let changed = false;
        Object.entries(prev).forEach(([k, v]) => {
          if (v.lastSeen >= cutoff) next[k] = v;
          else changed = true;
        });
        return changed ? next : prev;
      });
    }, 4000);

    return () => {
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('focus', onFocusOrVisible);
      document.removeEventListener('visibilitychange', onFocusOrVisible);
      window.clearInterval(pollTimer);
      window.clearInterval(serverPollTimer);
      window.clearInterval(pruneTimer);
      if (es) es.close();
      if (bc) bc.close();
      channelRef.current = null;
    };
  }, [pushStateToServer]);

  const sendStageHeartbeat = useCallback(
    (label: string, eventIdOverride?: string) => {
      const stageInfo = {
        tabId: tabIdRef.current,
        eventId: eventIdOverride || stateRef.current.activeEventId,
        label,
      };
      if (channelRef.current) {
        try {
          channelRef.current.postMessage({
            type: 'STAGE_HEARTBEAT',
            senderId: tabIdRef.current,
            timestamp: Date.now(),
            stageInfo,
          } satisfies SyncEnvelope);
        } catch {
          // ignore
        }
      }
      fetch('/api/sync/heartbeat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(stageInfo),
      }).catch(() => {
        // ignore offline errors
      });
    },
    [],
  );

  const appendLog = useCallback(
    (
      prev: PimAppState,
      category: ActivityLog['category'],
      action: string,
      description: string,
      mode?: DrawMode,
    ): ActivityLog[] => {
      const actor = prev.currentUser;
      const entry: ActivityLog = {
        id: generateId('log'),
        eventId: prev.activeEventId,
        timestamp: new Date().toISOString(),
        actorName: actor ? actor.name : 'Sistem',
        actorRole: actor ? actor.role : 'SUPER_ADMIN',
        action,
        category,
        description,
        mode,
      };
      return [entry, ...prev.activityLogs].slice(0, 600);
    },
    [],
  );

  const activeEvent = useMemo(
    () => state.events.find((e) => e.id === state.activeEventId) || state.events[0],
    [state.events, state.activeEventId],
  );

  const activeParticipants = useMemo(
    () =>
      (state.activeDrawMode === 'SIMULATION'
        ? state.simulationParticipants
        : state.participants
      ).filter((p) => p.eventId === activeEvent.id),
    [state.participants, state.simulationParticipants, state.activeDrawMode, activeEvent.id],
  );

  const activePrizes = useMemo(
    () =>
      state.prizes
        .filter((p) => p.eventId === activeEvent.id)
        .sort((a, b) => a.order - b.order),
    [state.prizes, activeEvent.id],
  );

  const activeResults = useMemo(
    () =>
      (state.activeDrawMode === 'SIMULATION'
        ? state.simulationResults
        : state.drawResults
      ).filter((r) => r.eventId === activeEvent.id),
    [state.drawResults, state.simulationResults, state.activeDrawMode, activeEvent.id],
  );

  const eligibleParticipants = useMemo(() => {
    const blockedIds = new Set(
      activeResults
        .filter(
          (r) =>
            r.status === 'PENDING' ||
            r.status === 'CONFIRMED' ||
            r.status === 'DISQUALIFIED',
        )
        .map((r) => r.participantId),
    );
    return activeParticipants.filter((p) => {
      if (!p.active) return false;
      if (blockedIds.has(p.id)) return false;
      if (!p.attended) return false;
      return true;
    });
  }, [activeParticipants, activeResults]);

  const permissions = useMemo(
    () =>
      ROLE_PERMISSIONS[state.currentUser?.role || 'VIEWER'],
    [state.currentUser],
  );

  const connectedStages = useMemo(
    () => Object.values(stageHeartbeats),
    [stageHeartbeats],
  );

  // --- Auth ---
  const login = useCallback((usernameOrEmail: string, roleOverride?: UserRole) => {
    const q = usernameOrEmail.trim().toLowerCase();
    let user = state.users.find(
      (u) => u.active && (u.username.toLowerCase() === q || u.email.toLowerCase() === q),
    );
    if (!user && roleOverride) {
      user = state.users.find((u) => u.role === roleOverride && u.active);
    }
    if (!user) return false;
    const now = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      currentUser: { ...user!, lastLoginAt: now },
      users: prev.users.map((u) => (u.id === user!.id ? { ...u, lastLoginAt: now } : u)),
      activityLogs: [
        {
          id: generateId('log'),
          eventId: prev.activeEventId,
          timestamp: now,
          actorName: user!.name,
          actorRole: user!.role,
          action: 'Login',
          category: 'AUTH' as const,
          description: `${user!.name} masuk ke sistem sebagai ${user!.role}.`,
        },
        ...prev.activityLogs,
      ].slice(0, 600),
      lastSyncedAt: now,
    }));
    return true;
  }, [state.users]);

  const logout = useCallback(() => {
    setState((prev) => ({
      ...prev,
      currentUser: null,
      activityLogs: appendLog(prev, 'AUTH', 'Logout', `${prev.currentUser?.name || 'Pengguna'} keluar dari sistem.`),
      lastSyncedAt: new Date().toISOString(),
    }));
  }, [appendLog]);

  // --- Events ---
  const setActiveEvent = useCallback((eventId: string) => {
    setState((prev) => {
      const target = prev.events.find((e) => e.id === eventId);
      if (!target) return prev;
      const evPrizes = prev.prizes.filter((p) => p.eventId === eventId).sort((a, b) => a.order - b.order);
      return {
        ...prev,
        activeEventId: eventId,
        events: prev.events.map((e) => ({ ...e, isActive: e.id === eventId })),
        stageState: {
          ...prev.stageState,
          eventId,
          activePrizeId: evPrizes[0]?.id || null,
          revealedSlotIndices: [],
          activeSlotIndex: null,
          phase: 'IDLE',
          sequence: prev.stageState.sequence + 1,
          updatedAt: new Date().toISOString(),
        },
        activityLogs: appendLog(prev, 'EVENT', 'Aktifkan Acara', `Mengaktifkan acara "${target.name}".`),
        lastSyncedAt: new Date().toISOString(),
      };
    });
    notify('Acara aktif diperbarui', undefined, 'success');
  }, [appendLog, notify]);

  const createEvent = useCallback((data: {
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
  }): PimEvent => {
    const now = new Date().toISOString();
    const newEvt: PimEvent = {
      id: generateId('evt'),
      ...data,
      isActive: false,
      configLocked: false,
      settings: structuredClone(DEFAULT_EVENT_SETTINGS),
      createdAt: now,
      updatedAt: now,
    };
    const defaultPrizes = createDefaultPrizes(newEvt.id);
    setState((prev) => ({
      ...prev,
      events: [...prev.events, newEvt],
      prizes: [...prev.prizes, ...defaultPrizes],
      activityLogs: appendLog(prev, 'EVENT', 'Tambah Acara', `Membuat acara baru "${newEvt.name}".`),
      lastSyncedAt: now,
    }));
    notify('Acara berhasil dibuat', newEvt.name, 'success');
    return newEvt;
  }, [appendLog, notify]);

  const updateEvent = useCallback((eventId: string, patch: Partial<Omit<PimEvent, 'id' | 'settings'>>) => {
    setState((prev) => ({
      ...prev,
      events: prev.events.map((e) =>
        e.id === eventId ? { ...e, ...patch, updatedAt: new Date().toISOString() } : e,
      ),
      activityLogs: appendLog(prev, 'EVENT', 'Ubah Acara', `Memperbarui data acara (${patch.name || eventId}).`),
      lastSyncedAt: new Date().toISOString(),
    }));
    notify('Perubahan acara disimpan', undefined, 'success');
  }, [appendLog, notify]);

  const duplicateEvent = useCallback((eventId: string) => {
    setState((prev) => {
      const src = prev.events.find((e) => e.id === eventId);
      if (!src) return prev;
      const now = new Date().toISOString();
      const newId = generateId('evt');
      const copy: PimEvent = {
        ...structuredClone(src),
        id: newId,
        name: `${src.name} (Salinan)`,
        isActive: false,
        status: 'DRAFT',
        createdAt: now,
        updatedAt: now,
      };
      const copiedPrizes = prev.prizes
        .filter((p) => p.eventId === eventId)
        .map((p) => ({ ...p, id: generateId('prz'), eventId: newId, status: 'BELUM_DIMULAI' as const }));
      return {
        ...prev,
        events: [...prev.events, copy],
        prizes: [...prev.prizes, ...copiedPrizes],
        activityLogs: appendLog(prev, 'EVENT', 'Duplikasi Acara', `Menduplikasi konfigurasi "${src.name}".`),
        lastSyncedAt: now,
      };
    });
    notify('Konfigurasi acara berhasil diduplikasi', undefined, 'success');
  }, [appendLog, notify]);

  // Adds dummy participants (+ door prizes when the event has none). Never touches existing data.
  const fillDemoData = useCallback((eventId: string) => {
    setState((prev) => {
      const ev = prev.events.find((e) => e.id === eventId);
      if (!ev || prev.participants.some((p) => p.eventId === eventId)) return prev;
      const hasPrizes = prev.prizes.some((p) => p.eventId === eventId);
      const participants = createDemoParticipants(eventId);
      const now = new Date().toISOString();
      return {
        ...prev,
        participants: [...prev.participants, ...participants],
        prizes: hasPrizes ? prev.prizes : [...prev.prizes, ...createDoorPrizes(eventId)],
        activityLogs: appendLog(
          prev,
          'EVENT',
          'Isi Data Dummy',
          `Menambahkan ${participants.length} peserta dummy${hasPrizes ? '' : ' dan 5 kategori door prize'} ke "${ev.name}".`,
        ),
        lastSyncedAt: now,
      };
    });
    notify('Data dummy ditambahkan', undefined, 'success');
  }, [appendLog, notify]);

  const updateEventSettings = useCallback((patch: Partial<EventSettings>) => {
    setState((prev) => ({
      ...prev,
      events: prev.events.map((e) =>
        e.id === prev.activeEventId
          ? { ...e, settings: { ...e.settings, ...patch }, updatedAt: new Date().toISOString() }
          : e,
      ),
      activityLogs: appendLog(prev, 'SETTINGS', 'Ubah Pengaturan', 'Memperbarui konfigurasi acara aktif.'),
      lastSyncedAt: new Date().toISOString(),
    }));
  }, [appendLog]);

  const updateAudioSettings = useCallback((patch: Partial<EventSettings['audio']>) => {
    setState((prev) => ({
      ...prev,
      events: prev.events.map((e) =>
        e.id === prev.activeEventId
          ? {
              ...e,
              settings: { ...e.settings, audio: { ...e.settings.audio, ...patch } },
              updatedAt: new Date().toISOString(),
            }
          : e,
      ),
      lastSyncedAt: new Date().toISOString(),
    }));
  }, []);

  // --- Participants ---
  const addParticipant: PimStoreContextValue['addParticipant'] = useCallback((data) => {
    const badge = data.badge.trim();
    const cardNumber = data.cardNumber.trim();
    const name = data.name.trim();
    const unitKerja = data.unitKerja.trim();

    if (!name || !badge || !unitKerja) {
      return { ok: false, error: 'Nama, Badge, dan Unit Kerja wajib diisi.' };
    }
    const existing = state.participants.filter((p) => p.eventId === state.activeEventId);
    if (existing.some((p) => p.badge === badge)) {
      return { ok: false, error: `Badge ${badge} sudah terdaftar pada acara ini.` };
    }
    if (cardNumber && existing.some((p) => p.cardNumber === cardNumber)) {
      return { ok: false, error: `Card Number ${cardNumber} sudah digunakan peserta lain.` };
    }

    const now = new Date().toISOString();
    const newItem: Participant = {
      id: generateId('p'),
      eventId: state.activeEventId,
      no: existing.length + 1,
      name,
      badge,
      unitKerja,
      cardNumber,
      category: data.category,
      active: data.active,
      attended: false,
      hatDistributed: false,
      createdAt: now,
      updatedAt: now,
    };
    setState((prev) => ({
      ...prev,
      participants: [newItem, ...prev.participants],
      activityLogs: appendLog(prev, 'PARTICIPANT', 'Tambah Peserta', `Menambahkan peserta ${name} (Badge ${badge}).`),
      lastSyncedAt: now,
    }));
    notify('Peserta ditambahkan', `${name} · ${badge}`, 'success');
    return { ok: true };
  }, [state.participants, state.activeEventId, appendLog, notify]);

  const updateParticipant: PimStoreContextValue['updateParticipant'] = useCallback((id, patch) => {
    const target = state.participants.find((p) => p.id === id);
    if (!target) return { ok: false, error: 'Peserta tidak ditemukan.' };
    const nextBadge = patch.badge !== undefined ? patch.badge.trim() : target.badge;
    const nextCard = patch.cardNumber !== undefined ? patch.cardNumber.trim() : target.cardNumber;
    const siblings = state.participants.filter((p) => p.eventId === target.eventId && p.id !== id);
    if (siblings.some((p) => p.badge === nextBadge)) {
      return { ok: false, error: `Badge ${nextBadge} sudah digunakan peserta lain.` };
    }
    if (nextCard && siblings.some((p) => p.cardNumber === nextCard)) {
      return { ok: false, error: `Card Number ${nextCard} sudah digunakan peserta lain.` };
    }
    const now = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      participants: prev.participants.map((p) =>
        p.id === id
          ? { ...p, ...patch, badge: nextBadge, cardNumber: nextCard, updatedAt: now }
          : p,
      ),
      activityLogs: appendLog(prev, 'PARTICIPANT', 'Edit Peserta', `Memperbarui data peserta ${patch.name || target.name} (${nextBadge}).`),
      lastSyncedAt: now,
    }));
    notify('Data peserta diperbarui', undefined, 'success');
    return { ok: true };
  }, [state.participants, appendLog, notify]);

  const toggleParticipantActive = useCallback((id: string) => {
    setState((prev) => {
      const target = prev.participants.find((p) => p.id === id);
      if (!target) return prev;
      return {
        ...prev,
        participants: prev.participants.map((p) =>
          p.id === id ? { ...p, active: !p.active, updatedAt: new Date().toISOString() } : p,
        ),
        activityLogs: appendLog(
          prev,
          'PARTICIPANT',
          target.active ? 'Nonaktifkan Peserta' : 'Aktifkan Peserta',
          `${target.name} (Badge ${target.badge}) diubah menjadi ${target.active ? 'Nonaktif' : 'Aktif'}.`,
        ),
        lastSyncedAt: new Date().toISOString(),
      };
    });
  }, [appendLog]);

  const deleteParticipant: PimStoreContextValue['deleteParticipant'] = useCallback((id) => {
    const involvedInDraw = state.drawResults.some((r) => r.participantId === id);
    if (involvedInDraw) {
      return {
        ok: false,
        error: 'Peserta sudah tercatat dalam pengundian resmi sehingga tidak boleh dihapus permanen. Gunakan opsi Nonaktifkan.',
      };
    }
    const target = state.participants.find((p) => p.id === id);
    setState((prev) => ({
      ...prev,
      participants: prev.participants.filter((p) => p.id !== id),
      activityLogs: appendLog(prev, 'PARTICIPANT', 'Hapus Peserta', `Menghapus peserta ${target?.name || id}.`),
      lastSyncedAt: new Date().toISOString(),
    }));
    notify('Peserta berhasil dihapus', undefined, 'success');
    return { ok: true };
  }, [state.drawResults, state.participants, appendLog, notify]);

  const bulkToggleActive = useCallback((ids: string[], active: boolean) => {
    const set = new Set(ids);
    setState((prev) => ({
      ...prev,
      participants: prev.participants.map((p) =>
        set.has(p.id) ? { ...p, active, updatedAt: new Date().toISOString() } : p,
      ),
      activityLogs: appendLog(
        prev,
        'PARTICIPANT',
        'Aksi Massal',
        `Mengubah status ${ids.length} peserta menjadi ${active ? 'Aktif' : 'Nonaktif'}.`,
      ),
      lastSyncedAt: new Date().toISOString(),
    }));
    notify(`${ids.length} peserta diperbarui`, undefined, 'success');
  }, [appendLog, notify]);

  const importParticipantsBatch: PimStoreContextValue['importParticipantsBatch'] = useCallback(
    (rows, strategy) => {
      let inserted = 0;
      let updated = 0;
      let skipped = 0;
      const now = new Date().toISOString();

      setState((prev) => {
        const nextList = [...prev.participants];
        const eventId = prev.activeEventId;
        const badgeIndexMap = new Map<string, number>();
        nextList.forEach((p, idx) => {
          if (p.eventId === eventId) badgeIndexMap.set(p.badge, idx);
        });

        rows.forEach((row) => {
          const badge = row.badge.trim();
          const existingIdx = badgeIndexMap.get(badge);
          if (existingIdx !== undefined) {
            if (strategy === 'UPDATE') {
              const prevItem = nextList[existingIdx];
              nextList[existingIdx] = {
                ...prevItem,
                name: row.name.trim(),
                unitKerja: row.unitKerja.trim(),
                cardNumber: row.cardNumber.trim(),
                category: row.category,
                updatedAt: now,
              };
              updated++;
            } else {
              skipped++;
            }
          } else {
            const newItem: Participant = {
              id: generateId('p'),
              eventId,
              no: nextList.length + 1,
              name: row.name.trim(),
              badge,
              unitKerja: row.unitKerja.trim(),
              cardNumber: row.cardNumber.trim(),
              category: row.category,
              active: true,
              attended: false,
              hatDistributed: false,
              createdAt: now,
              updatedAt: now,
            };
            badgeIndexMap.set(badge, nextList.length);
            nextList.push(newItem);
            inserted++;
          }
        });

        return {
          ...prev,
          participants: nextList,
          activityLogs: appendLog(
            prev,
            'PARTICIPANT',
            'Import Excel Peserta',
            `Import selesai: ${inserted} baru, ${updated} diperbarui, ${skipped} dilewati.`,
          ),
          lastSyncedAt: now,
        };
      });

      return { inserted, updated, skipped };
    },
    [appendLog],
  );

  // --- Prizes ---
  const getPrizeStats = useCallback(
    (prizeId: string, modeOverride?: DrawMode) => {
      const mode = modeOverride || state.activeDrawMode;
      const prize = state.prizes.find((p) => p.id === prizeId);
      const list = mode === 'SIMULATION' ? state.simulationResults : state.drawResults;
      const prizeResults = list.filter((r) => r.prizeId === prizeId && r.eventId === activeEvent.id);
      const confirmed = prizeResults.filter((r) => r.status === 'CONFIRMED').length;
      const pending = prizeResults.filter((r) => r.status === 'PENDING').length;
      const disqualified = prizeResults.filter((r) => r.status === 'DISQUALIFIED').length;
      const cancelled = prizeResults.filter((r) => r.status === 'CANCELLED_RETURNED').length;
      const active = confirmed + pending;
      const quota = prize?.quota || 0;
      return {
        quota,
        confirmed,
        pending,
        active,
        remaining: Math.max(0, quota - active),
        disqualified,
        cancelled,
      };
    },
    [state.activeDrawMode, state.prizes, state.drawResults, state.simulationResults, activeEvent.id],
  );

  const addPrize = useCallback((data: Omit<Prize, 'id' | 'eventId' | 'order' | 'status'>) => {
    setState((prev) => {
      const count = prev.prizes.filter((p) => p.eventId === prev.activeEventId).length;
      const item: Prize = {
        ...data,
        id: generateId('prz'),
        eventId: prev.activeEventId,
        order: count + 1,
        status: 'BELUM_DIMULAI',
      };
      return {
        ...prev,
        prizes: [...prev.prizes, item],
        activityLogs: appendLog(prev, 'PRIZE', 'Tambah Hadiah', `Menambahkan hadiah ${item.tierName} — ${item.productName} (${item.quota} pemenang).`),
        lastSyncedAt: new Date().toISOString(),
      };
    });
    notify('Hadiah ditambahkan', `${data.tierName} · ${data.productName}`, 'success');
  }, [appendLog, notify]);

  const updatePrize: PimStoreContextValue['updatePrize'] = useCallback((id, patch) => {
    if (patch.quota !== undefined) {
      const officialActive = state.drawResults.filter(
        (r) => r.prizeId === id && (r.status === 'PENDING' || r.status === 'CONFIRMED'),
      ).length;
      if (patch.quota < officialActive) {
        return {
          ok: false,
          error: `Kuota tidak boleh lebih kecil dari jumlah pemenang aktif (${officialActive}).`,
        };
      }
    }
    setState((prev) => ({
      ...prev,
      prizes: prev.prizes.map((p) => (p.id === id ? { ...p, ...patch } : p)),
      activityLogs: appendLog(prev, 'PRIZE', 'Edit Hadiah', `Memperbarui hadiah ${patch.productName || id}.`),
      lastSyncedAt: new Date().toISOString(),
    }));
    notify('Hadiah diperbarui', undefined, 'success');
    return { ok: true };
  }, [state.drawResults, appendLog, notify]);

  const deletePrize: PimStoreContextValue['deletePrize'] = useCallback((id) => {
    const used = state.drawResults.some((r) => r.prizeId === id);
    if (used) {
      return { ok: false, error: 'Hadiah yang sudah memiliki riwayat pengundian resmi tidak dapat dihapus.' };
    }
    setState((prev) => ({
      ...prev,
      prizes: prev.prizes.filter((p) => p.id !== id),
      activityLogs: appendLog(prev, 'PRIZE', 'Hapus Hadiah', `Menghapus kategori hadiah (${id}).`),
      lastSyncedAt: new Date().toISOString(),
    }));
    notify('Hadiah dihapus', undefined, 'success');
    return { ok: true };
  }, [state.drawResults, appendLog, notify]);

  const duplicatePrize = useCallback((id: string) => {
    setState((prev) => {
      const target = prev.prizes.find((p) => p.id === id);
      if (!target) return prev;
      const count = prev.prizes.filter((p) => p.eventId === target.eventId).length;
      const copy: Prize = {
        ...target,
        id: generateId('prz'),
        tierName: `${target.tierName} (Salinan)`,
        order: count + 1,
        status: 'BELUM_DIMULAI',
      };
      return {
        ...prev,
        prizes: [...prev.prizes, copy],
        activityLogs: appendLog(prev, 'PRIZE', 'Duplikasi Hadiah', `Menduplikasi hadiah ${target.productName}.`),
        lastSyncedAt: new Date().toISOString(),
      };
    });
    notify('Hadiah diduplikasi', undefined, 'success');
  }, [appendLog, notify]);

  const reorderPrizes = useCallback((orderedIds: string[]) => {
    setState((prev) => {
      const orderMap = new Map(orderedIds.map((id, i) => [id, i + 1]));
      return {
        ...prev,
        prizes: prev.prizes.map((p) =>
          orderMap.has(p.id) ? { ...p, order: orderMap.get(p.id)! } : p,
        ),
        activityLogs: appendLog(prev, 'PRIZE', 'Urutkan Hadiah', 'Memperbarui urutan pengundian hadiah.'),
        lastSyncedAt: new Date().toISOString(),
      };
    });
  }, [appendLog]);

  // --- Draw Engine & Stage Sync ---
  const setDrawMode = useCallback((mode: DrawMode) => {
    setState((prev) => {
      const now = new Date().toISOString();
      const activePrizeId = prev.stageState.activePrizeId || prev.prizes.find((p) => p.eventId === prev.activeEventId)?.id || null;
      const pool = mode === 'SIMULATION' ? prev.simulationResults : prev.drawResults;
      const revealed = activePrizeId
        ? pool
            .filter(
              (r) =>
                r.eventId === prev.activeEventId &&
                r.prizeId === activePrizeId &&
                (r.status === 'PENDING' || r.status === 'CONFIRMED'),
            )
            .map((r) => r.slotIndex)
        : [];
      return {
        ...prev,
        activeDrawMode: mode,
        stageState: {
          ...prev.stageState,
          mode,
          revealedSlotIndices: revealed,
          activeSlotIndex: null,
          phase: 'IDLE',
          autoRunning: false,
          paused: false,
          sequence: prev.stageState.sequence + 1,
          lastCommandId: generateId('cmd'),
          lastCommandLabel: mode === 'SIMULATION' ? 'Masuk Mode Simulasi' : 'Kembali ke Mode Resmi',
          updatedAt: now,
        },
        activityLogs: appendLog(
          prev,
          'DRAW',
          mode === 'SIMULATION' ? 'Mode Simulasi' : 'Mode Resmi',
          `Berpindah ke ${mode === 'SIMULATION' ? 'Mode Simulasi / Gladi Bersih' : 'Mode Undian Resmi'}.`,
          mode,
        ),
        lastSyncedAt: now,
      };
    });
  }, [appendLog]);

  const updateStageState = useCallback((patch: Partial<StageState>, commandLabel?: string) => {
    setState((prev) => {
      const now = new Date().toISOString();
      return {
        ...prev,
        stageState: {
          ...prev.stageState,
          ...patch,
          sequence: prev.stageState.sequence + 1,
          lastCommandId: generateId('cmd'),
          lastCommandLabel: commandLabel || prev.stageState.lastCommandLabel,
          updatedAt: now,
        },
        lastSyncedAt: now,
      };
    });
  }, []);

  const setStageViewMode = useCallback((viewMode: StageViewMode, label?: string) => {
    updateStageState(
      {
        viewMode,
        blankScreen: viewMode === 'BLANK',
        phase: viewMode === 'CARDS_READY' ? 'ENTRANCE' : 'IDLE',
      },
      label || viewMode,
    );
  }, [updateStageState]);

  const selectActivePrize = useCallback((prizeId: string) => {
    setState((prev) => {
      const pool = prev.activeDrawMode === 'SIMULATION' ? prev.simulationResults : prev.drawResults;
      const revealed = pool
        .filter(
          (r) =>
            r.eventId === prev.activeEventId &&
            r.prizeId === prizeId &&
            (r.status === 'PENDING' || r.status === 'CONFIRMED'),
        )
        .map((r) => r.slotIndex);
      const now = new Date().toISOString();
      return {
        ...prev,
        stageState: {
          ...prev.stageState,
          activePrizeId: prizeId,
          viewMode: 'CARDS_READY',
          phase: 'IDLE',
          activeSlotIndex: null,
          revealedSlotIndices: revealed,
          countdownValue: null,
          pendingWinnerResultId: null,
          autoRunning: false,
          paused: false,
          blankScreen: false,
          sequence: prev.stageState.sequence + 1,
          lastCommandId: generateId('cmd'),
          lastCommandLabel: 'Pilih Hadiah',
          updatedAt: now,
        },
        lastSyncedAt: now,
      };
    });
  }, []);

  const drawSlotWinner = useCallback(
    ({ prizeId, slotIndex, mode: modeOverride }: DrawExecutionOptions): { ok: boolean; result?: DrawResult; error?: string } => {
      if (drawLockRef.current) {
        return { ok: false, error: 'Pengundian sedang diproses. Mohon tunggu sebentar.' };
      }
      drawLockRef.current = true;

      try {
        const mode = modeOverride || state.activeDrawMode;
        const prize = state.prizes.find((p) => p.id === prizeId);
        if (!prize) return { ok: false, error: 'Kategori hadiah tidak ditemukan.' };

        const poolResults = mode === 'SIMULATION' ? state.simulationResults : state.drawResults;
        const poolParticipants = (mode === 'SIMULATION' ? state.simulationParticipants : state.participants)
          .filter((p) => p.eventId === state.activeEventId);

        const slotTaken = poolResults.some(
          (r) =>
            r.eventId === state.activeEventId &&
            r.prizeId === prizeId &&
            r.slotIndex === slotIndex &&
            (r.status === 'PENDING' || r.status === 'CONFIRMED'),
        );
        if (slotTaken) {
          return { ok: false, error: `Slot kartu #${slotIndex + 1} sudah memiliki pemenang aktif.` };
        }

        const activePrizeWinnersCount = poolResults.filter(
          (r) =>
            r.eventId === state.activeEventId &&
            r.prizeId === prizeId &&
            (r.status === 'PENDING' || r.status === 'CONFIRMED'),
        ).length;
        if (activePrizeWinnersCount >= prize.quota) {
          return { ok: false, error: 'Kuota hadiah telah terpenuhi.' };
        }

        // Strict rule: 1 participant can only win ONCE per event in the given mode
        const blockedIds = new Set(
          poolResults
            .filter(
              (r) =>
                r.eventId === state.activeEventId &&
                (r.status === 'PENDING' || r.status === 'CONFIRMED' || r.status === 'DISQUALIFIED'),
            )
            .map((r) => r.participantId),
        );

        const candidates = poolParticipants.filter((p) => {
          if (!p.active) return false;
          if (blockedIds.has(p.id)) return false;
          if (!p.attended) return false;
          return true;
        });

        if (candidates.length === 0) {
          return { ok: false, error: 'Tidak ada peserta yang memenuhi syarat untuk diundi.' };
        }

        const winner = pickRandomItem(candidates);
        const now = new Date().toISOString();
        const prevReplaced = poolResults.find(
          (r) =>
            r.eventId === state.activeEventId &&
            r.prizeId === prizeId &&
            r.slotIndex === slotIndex &&
            (r.status === 'DISQUALIFIED' || r.status === 'CANCELLED_RETURNED'),
        );

        const newResult: DrawResult = {
          id: generateId('res'),
          eventId: state.activeEventId,
          mode,
          prizeId,
          slotIndex,
          participantId: winner.id,
          participantName: winner.name,
          participantBadge: winner.badge,
          participantUnit: winner.unitKerja,
          participantCategory: winner.category,
          prizeTierName: prize.tierName,
          prizeProductName: prize.productName,
          drawOrder: poolResults.filter((r) => r.eventId === state.activeEventId).length + 1,
          status: 'CONFIRMED',
          confirmedAt: now,
          confirmedBy: 'Terverifikasi Absensi RFID',
          claimStatus: 'BELUM_DIAMBIL',
          drawnAt: now,
          drawnBy: state.currentUser?.name || 'Operator',
          replacesResultId: prevReplaced?.id,
        };

        setState((prev) => {
          const updatedResults = mode === 'SIMULATION'
            ? [...prev.simulationResults, newResult]
            : [...prev.drawResults, newResult];

          // Lock eligibility automatically on first official draw
          const updatedEvents =
            mode === 'OFFICIAL'
              ? prev.events.map((e) =>
                  e.id === prev.activeEventId
                    ? { ...e, settings: { ...e.settings, eligibilityLocked: true } }
                    : e,
                )
              : prev.events;

          const updatedPrizes =
            mode === 'OFFICIAL'
              ? prev.prizes.map((p) =>
                  p.id === prizeId ? { ...p, status: 'MENUNGGU_KONFIRMASI' as const } : p,
                )
              : prev.prizes;

          return {
            ...prev,
            events: updatedEvents,
            prizes: updatedPrizes,
            drawResults: mode === 'OFFICIAL' ? updatedResults : prev.drawResults,
            simulationResults: mode === 'SIMULATION' ? updatedResults : prev.simulationResults,
            activityLogs: appendLog(
              prev,
              'DRAW',
              mode === 'SIMULATION' ? 'Undian Simulasi' : 'Pengundian Resmi',
              `${prize.tierName} (${prize.productName}) Slot #${slotIndex + 1}: terpilih ${winner.name} (${winner.badge}) dari ${candidates.length} peserta eligible.`,
              mode,
            ),
            stageState: {
              ...prev.stageState,
              pendingWinnerResultId: newResult.id,
              updatedAt: now,
            },
            lastSyncedAt: now,
          };
        });

        return { ok: true, result: newResult };
      } finally {
        window.setTimeout(() => {
          drawLockRef.current = false;
        }, 250);
      }
    },
    [state, activeEvent.settings.eligibilityRule, appendLog],
  );

  const revealSlotOnStage = useCallback((slotIndex: number) => {
    setState((prev) => {
      const revealed = prev.stageState.revealedSlotIndices.includes(slotIndex)
        ? prev.stageState.revealedSlotIndices
        : [...prev.stageState.revealedSlotIndices, slotIndex];
      const now = new Date().toISOString();
      return {
        ...prev,
        stageState: {
          ...prev.stageState,
          revealedSlotIndices: revealed,
          phase: 'REVEAL',
          activeSlotIndex: slotIndex,
          pendingWinnerResultId: null,
          sequence: prev.stageState.sequence + 1,
          lastCommandId: generateId('cmd'),
          lastCommandLabel: `Kartu #${slotIndex + 1} Terbuka`,
          updatedAt: now,
        },
        lastSyncedAt: now,
      };
    });
  }, []);

  const confirmWinner = useCallback((resultId: string) => {
    setState((prev) => {
      const isSim = prev.simulationResults.some((r) => r.id === resultId);
      const list = isSim ? prev.simulationResults : prev.drawResults;
      const target = list.find((r) => r.id === resultId);
      if (!target) return prev;
      const now = new Date().toISOString();
      const updated = list.map((r) =>
        r.id === resultId
          ? { ...r, status: 'CONFIRMED' as const, confirmedAt: now, confirmedBy: prev.currentUser?.name || 'Operator' }
          : r,
      );
      const prize = prev.prizes.find((p) => p.id === target.prizeId);
      const activeCount = updated.filter(
        (r) => r.prizeId === target.prizeId && (r.status === 'CONFIRMED' || r.status === 'PENDING'),
      ).length;
      const allConfirmed = updated.filter(
        (r) => r.prizeId === target.prizeId && r.status === 'CONFIRMED',
      ).length;
      const updatedPrizes = !isSim && prize
        ? prev.prizes.map((p) =>
            p.id === prize.id
              ? {
                  ...p,
                  status:
                    allConfirmed >= prize.quota
                      ? ('SELESAI' as const)
                      : activeCount >= prize.quota
                      ? ('MENUNGGU_KONFIRMASI' as const)
                      : ('SEDANG_BERLANGSUNG' as const),
                }
              : p,
          )
        : prev.prizes;

      return {
        ...prev,
        prizes: updatedPrizes,
        drawResults: isSim ? prev.drawResults : updated,
        simulationResults: isSim ? updated : prev.simulationResults,
        activityLogs: appendLog(
          prev,
          'WINNER',
          'Konfirmasi Pemenang',
          `${target.participantName} (${target.participantBadge}) dikonfirmasi memenangkan ${target.prizeTierName} — ${target.prizeProductName}.`,
          isSim ? 'SIMULATION' : 'OFFICIAL',
        ),
        lastSyncedAt: now,
      };
    });
    notify('Pemenang dikonfirmasi', undefined, 'success');
  }, [appendLog, notify]);

  const disqualifyWinner = useCallback((resultId: string, reason: string) => {
    setState((prev) => {
      const isSim = prev.simulationResults.some((r) => r.id === resultId);
      const list = isSim ? prev.simulationResults : prev.drawResults;
      const target = list.find((r) => r.id === resultId);
      if (!target) return prev;
      const now = new Date().toISOString();
      const updated = list.map((r) =>
        r.id === resultId
          ? {
              ...r,
              status: 'DISQUALIFIED' as const,
              cancelledAt: now,
              cancelledBy: prev.currentUser?.name || 'Operator',
              cancelReason: reason,
            }
          : r,
      );
      const nextRevealed =
        prev.stageState.activePrizeId === target.prizeId
          ? prev.stageState.revealedSlotIndices.filter((i) => i !== target.slotIndex)
          : prev.stageState.revealedSlotIndices;

      return {
        ...prev,
        drawResults: isSim ? prev.drawResults : updated,
        simulationResults: isSim ? updated : prev.simulationResults,
        stageState: {
          ...prev.stageState,
          revealedSlotIndices: nextRevealed,
          activeSlotIndex: null,
          phase: 'IDLE',
          sequence: prev.stageState.sequence + 1,
          lastCommandId: generateId('cmd'),
          lastCommandLabel: `Slot #${target.slotIndex + 1} Gugur — Siap Undi Ulang`,
          updatedAt: now,
        },
        activityLogs: appendLog(
          prev,
          'WINNER',
          'Gugurkan Pemenang',
          `${target.participantName} (${target.participantBadge}) digugurkan pada slot #${target.slotIndex + 1} ${target.prizeTierName}. Alasan: ${reason}`,
          isSim ? 'SIMULATION' : 'OFFICIAL',
        ),
        lastSyncedAt: now,
      };
    });
    notify('Pemenang digugurkan', 'Slot kartu kembali tersedia untuk diundi ulang.', 'warning');
  }, [appendLog, notify]);

  const cancelWinnerReturnPool = useCallback((resultId: string, reason: string) => {
    setState((prev) => {
      const isSim = prev.simulationResults.some((r) => r.id === resultId);
      const list = isSim ? prev.simulationResults : prev.drawResults;
      const target = list.find((r) => r.id === resultId);
      if (!target) return prev;
      const now = new Date().toISOString();
      const updated = list.map((r) =>
        r.id === resultId
          ? {
              ...r,
              status: 'CANCELLED_RETURNED' as const,
              cancelledAt: now,
              cancelledBy: prev.currentUser?.name || 'Operator',
              cancelReason: reason,
            }
          : r,
      );
      const nextRevealed =
        prev.stageState.activePrizeId === target.prizeId
          ? prev.stageState.revealedSlotIndices.filter((i) => i !== target.slotIndex)
          : prev.stageState.revealedSlotIndices;

      return {
        ...prev,
        drawResults: isSim ? prev.drawResults : updated,
        simulationResults: isSim ? updated : prev.simulationResults,
        stageState: {
          ...prev.stageState,
          revealedSlotIndices: nextRevealed,
          activeSlotIndex: null,
          phase: 'IDLE',
          sequence: prev.stageState.sequence + 1,
          lastCommandId: generateId('cmd'),
          lastCommandLabel: `Slot #${target.slotIndex + 1} Dibatalkan`,
          updatedAt: now,
        },
        activityLogs: appendLog(
          prev,
          'WINNER',
          'Batalkan & Kembalikan ke Pool',
          `${target.participantName} (${target.participantBadge}) dibatalkan & dikembalikan ke pool undian. Alasan: ${reason}`,
          isSim ? 'SIMULATION' : 'OFFICIAL',
        ),
        lastSyncedAt: now,
      };
    });
    notify('Kemenangan dibatalkan', 'Peserta dikembalikan ke pool undian.', 'info');
  }, [appendLog, notify]);

  const updateWinnerClaim = useCallback((resultId: string, claimStatus: PrizeClaimStatus, claimNote?: string) => {
    setState((prev) => ({
      ...prev,
      drawResults: prev.drawResults.map((r) =>
        r.id === resultId
          ? {
              ...r,
              claimStatus,
              claimNote: claimNote !== undefined ? claimNote : r.claimNote,
              claimedAt: claimStatus === 'SUDAH_DIAMBIL' || claimStatus === 'DIWAKILKAN' ? new Date().toISOString() : r.claimedAt,
            }
          : r,
      ),
      activityLogs: appendLog(prev, 'WINNER', 'Status Pengambilan Hadiah', `Memperbarui status penyerahan hadiah menjadi ${claimStatus}.`),
      lastSyncedAt: new Date().toISOString(),
    }));
    notify('Status pengambilan diperbarui', undefined, 'success');
  }, [appendLog, notify]);

  // --- Simulation ---
  const generateSimulationPool = useCallback((count: number) => {
    const safeCount = Math.max(50, Math.min(1000, count));
    setState((prev) => {
      const dummy = generateIndonesianParticipants(prev.activeEventId, safeCount, 0.7, '901', '00099');
      return {
        ...prev,
        simulationParticipants: dummy,
        simulationResults: [],
        stageState:
          prev.activeDrawMode === 'SIMULATION'
            ? {
                ...prev.stageState,
                revealedSlotIndices: [],
                activeSlotIndex: null,
                phase: 'IDLE',
                sequence: prev.stageState.sequence + 1,
                updatedAt: new Date().toISOString(),
              }
            : prev.stageState,
        activityLogs: appendLog(
          prev,
          'DRAW',
          'Generate Peserta Simulasi',
          `Membuat ${safeCount} peserta fiktif untuk Mode Simulasi.`,
          'SIMULATION',
        ),
        lastSyncedAt: new Date().toISOString(),
      };
    });
    notify('Data simulasi siap', `${safeCount} peserta fiktif berhasil dibuat.`, 'success');
  }, [appendLog, notify]);

  const resetSimulation = useCallback(() => {
    setState((prev) => ({
      ...prev,
      simulationResults: [],
      stageState:
        prev.activeDrawMode === 'SIMULATION'
          ? {
              ...prev.stageState,
              revealedSlotIndices: [],
              activeSlotIndex: null,
              phase: 'IDLE',
              autoRunning: false,
              paused: false,
              countdownValue: null,
              sequence: prev.stageState.sequence + 1,
              lastCommandId: generateId('cmd'),
              lastCommandLabel: 'Reset Simulasi',
              updatedAt: new Date().toISOString(),
            }
          : prev.stageState,
      activityLogs: appendLog(prev, 'DRAW', 'Reset Simulasi', 'Seluruh hasil simulasi direset tanpa memengaruhi undian resmi.', 'SIMULATION'),
      lastSyncedAt: new Date().toISOString(),
    }));
    notify('Mode simulasi direset', 'Data resmi tetap aman.', 'success');
  }, [appendLog, notify]);

  // --- Attendance RFID ---
  const scanRfidCard = useCallback((cardNumber: string, deskName = 'Pos Absensi'): RfidScanResult => {
    const clean = cardNumber.trim();
    const participant = state.participants.find(
      (p) => p.eventId === state.activeEventId && p.cardNumber === clean,
    );
    if (!participant) {
      return {
        outcome: 'NOT_FOUND',
        message: `Kartu ${clean || '(kosong)'} tidak terdaftar pada acara aktif.`,
      };
    }
    const existing = state.attendanceRecords.find(
      (a) => a.eventId === state.activeEventId && a.participantId === participant.id,
    );
    if (participant.attended || existing) {
      return {
        outcome: 'DUPLICATE',
        message: 'SUDAH MELAKUKAN ABSENSI',
        participant,
        record: existing,
      };
    }

    const now = new Date().toISOString();
    const rec: AttendanceRecord = {
      id: generateId('att'),
      eventId: state.activeEventId,
      participantId: participant.id,
      badge: participant.badge,
      name: participant.name,
      unitKerja: participant.unitKerja,
      category: participant.category,
      cardNumber: participant.cardNumber,
      checkedInAt: now,
      deskName,
      operatorName: state.currentUser?.name || 'Super Admin PIM',
      hatEligible: participant.category === 'TKO',
      hatDistributed: false,
    };

    setState((prev) => ({
      ...prev,
      participants: prev.participants.map((p) =>
        p.id === participant.id ? { ...p, attended: true, checkInAt: now, updatedAt: now } : p,
      ),
      attendanceRecords: [rec, ...prev.attendanceRecords],
      activityLogs: appendLog(
        prev,
        'ATTENDANCE',
        'Scan RFID Hadir',
        `${participant.name} (${participant.badge}, ${participant.category}) berhasil check-in RFID.`,
      ),
      lastSyncedAt: now,
    }));

    return {
      outcome: participant.category === 'TKO' ? 'SUCCESS_TKO' : 'SUCCESS_TKNO',
      message: participant.category === 'TKO' ? 'BERHAK MENDAPATKAN TOPI' : 'TIDAK MENDAPATKAN TOPI',
      participant: { ...participant, attended: true, checkInAt: now },
      record: rec,
    };
  }, [state.participants, state.attendanceRecords, state.activeEventId, state.currentUser, appendLog]);

  const confirmHatDistribution = useCallback((participantId: string) => {
    const now = new Date().toISOString();
    setState((prev) => {
      const target = prev.participants.find((p) => p.id === participantId);
      if (!target || target.category !== 'TKO' || target.hatDistributed) return prev;
      return {
        ...prev,
        participants: prev.participants.map((p) =>
          p.id === participantId ? { ...p, hatDistributed: true, hatDistributedAt: now, updatedAt: now } : p,
        ),
        attendanceRecords: prev.attendanceRecords.map((a) =>
          a.participantId === participantId ? { ...a, hatDistributed: true, hatDistributedAt: now } : a,
        ),
        activityLogs: appendLog(
          prev,
          'ATTENDANCE',
          'Penyerahan Topi TKO',
          `Topi diserahkan kepada ${target.name} (Badge ${target.badge}).`,
        ),
        lastSyncedAt: now,
      };
    });
    notify('Topi TKO dikonfirmasi diserahkan', undefined, 'success');
  }, [appendLog, notify]);

  // --- Users & Tokens ---
  const addUser = useCallback((user: Omit<UserAccount, 'id'>) => {
    setState((prev) => ({
      ...prev,
      users: [...prev.users, { ...user, id: generateId('usr') }],
      activityLogs: appendLog(prev, 'SETTINGS', 'Tambah Pengguna', `Menambahkan akun ${user.name} (${user.role}).`),
      lastSyncedAt: new Date().toISOString(),
    }));
    notify('Pengguna ditambahkan', user.name, 'success');
  }, [appendLog, notify]);

  const updateUserRole = useCallback((userId: string, role: UserRole) => {
    setState((prev) => ({
      ...prev,
      users: prev.users.map((u) => (u.id === userId ? { ...u, role } : u)),
      currentUser: prev.currentUser?.id === userId ? { ...prev.currentUser, role } : prev.currentUser,
      activityLogs: appendLog(prev, 'SETTINGS', 'Ubah Peran Pengguna', `Mengubah peran pengguna menjadi ${role}.`),
      lastSyncedAt: new Date().toISOString(),
    }));
    notify('Peran pengguna diperbarui', undefined, 'success');
  }, [appendLog, notify]);

  const toggleUserActive = useCallback((userId: string) => {
    setState((prev) => ({
      ...prev,
      users: prev.users.map((u) => (u.id === userId ? { ...u, active: !u.active } : u)),
      lastSyncedAt: new Date().toISOString(),
    }));
  }, []);

  const createStageToken = useCallback((label: string, daysValid = 7): StageDeviceToken => {
    const tok: StageDeviceToken = {
      id: generateId('stok'),
      label: label.trim() || 'Layar Panggung Baru',
      eventId: state.activeEventId,
      token: generateToken(22),
      pairingCode: generatePairingCode(),
      expiresAt: new Date(Date.now() + daysValid * 24 * 3600 * 1000).toISOString(),
      revoked: false,
    };
    setState((prev) => ({
      ...prev,
      stageTokens: [tok, ...prev.stageTokens],
      activityLogs: appendLog(prev, 'SETTINGS', 'Buat Token Layar Panggung', `Token baru untuk "${tok.label}".`),
      lastSyncedAt: new Date().toISOString(),
    }));
    notify('Token layar panggung dibuat', `Kode pairing: ${tok.pairingCode}`, 'success');
    return tok;
  }, [state.activeEventId, appendLog, notify]);

  const revokeStageToken = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      stageTokens: prev.stageTokens.map((t) => (t.id === id ? { ...t, revoked: true } : t)),
      activityLogs: appendLog(prev, 'SETTINGS', 'Cabut Token Layar Panggung', `Token layar (${id}) dicabut.`),
      lastSyncedAt: new Date().toISOString(),
    }));
    notify('Akses layar dicabut', undefined, 'warning');
  }, [appendLog, notify]);

  // --- Backup & Reset ---
  const exportBackupJson = useCallback(() => JSON.stringify(state, null, 2), [state]);

  const importBackupJson = useCallback((raw: string): { ok: boolean; error?: string } => {
    try {
      const parsed = JSON.parse(raw) as PimAppState;
      if (!parsed.events || !parsed.participants || !parsed.prizes) {
        return { ok: false, error: 'Format file backup tidak valid.' };
      }
      setState({ ...parsed, lastSyncedAt: new Date().toISOString() });
      notify('Backup berhasil dipulihkan', undefined, 'success');
      return { ok: true };
    } catch {
      return { ok: false, error: 'Gagal membaca file JSON backup.' };
    }
  }, [notify]);

  const resetOfficialDraw = useCallback((reason: string) => {
    setState((prev) => {
      const now = new Date().toISOString();
      return {
        ...prev,
        drawResults: prev.drawResults.filter((r) => r.eventId !== prev.activeEventId),
        prizes: prev.prizes.map((p) =>
          p.eventId === prev.activeEventId ? { ...p, status: 'BELUM_DIMULAI' as const } : p,
        ),
        events: prev.events.map((e) =>
          e.id === prev.activeEventId
            ? { ...e, settings: { ...e.settings, eligibilityLocked: false } }
            : e,
        ),
        stageState: {
          ...prev.stageState,
          revealedSlotIndices: [],
          activeSlotIndex: null,
          phase: 'IDLE',
          autoRunning: false,
          paused: false,
          sequence: prev.stageState.sequence + 1,
          lastCommandId: generateId('cmd'),
          lastCommandLabel: 'Reset Undian Resmi',
          updatedAt: now,
        },
        activityLogs: appendLog(
          prev,
          'SYSTEM',
          'Reset Undian Resmi',
          `Reset undian resmi dilakukan oleh Super Admin. Alasan: ${reason}`,
          'OFFICIAL',
        ),
        lastSyncedAt: now,
      };
    });
    notify('Undian resmi telah direset', 'Tindakan dicatat pada audit log.', 'warning');
  }, [appendLog, notify]);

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
    login,
    logout,
    setActiveEvent,
    createEvent,
    updateEvent,
    duplicateEvent,
    fillDemoData,
    updateEventSettings,
    updateAudioSettings,
    addParticipant,
    updateParticipant,
    toggleParticipantActive,
    deleteParticipant,
    bulkToggleActive,
    importParticipantsBatch,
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
    generateSimulationPool,
    resetSimulation,
    scanRfidCard,
    confirmHatDistribution,
    addUser,
    updateUserRole,
    toggleUserActive,
    createStageToken,
    revokeStageToken,
    exportBackupJson,
    importBackupJson,
    resetOfficialDraw,
    sendStageHeartbeat,
  };

  return (
    <PimStoreContext.Provider value={value}>
      {children}
      <ToastHost
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />
    </PimStoreContext.Provider>
  );
};

export function usePimStore() {
  const ctx = useContext(PimStoreContext);
  if (!ctx) throw new Error('usePimStore harus digunakan di dalam PimStoreProvider.');
  return ctx;
}

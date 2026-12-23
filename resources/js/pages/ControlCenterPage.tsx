import { withBase } from '../lib/http.ts';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Copy,
  FlaskConical,
  Link2,
  MonitorPlay,
  Pause,
  Play,
  Send,
  Square,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { PrizeVisual } from '../components/PrizeVisual.tsx';
import { StageCanvas } from '../components/StageCanvas.tsx';
import { usePimStore } from '../store/usePimStore.tsx';
import type { DrawResult, StageViewMode } from '../types/index.ts';
import { BOX_STORY_MS } from '../box3d/storyMs.ts';
import { CARD_SHOW_MS } from '../components/BoxDraw3D.tsx';
import { audioManager } from '../utils/audioManager.ts';

type DraftSceneMode = 'PRIZE_SHOWCASE' | 'CARDS_READY' | 'ALL_WINNERS';

const normalizeSceneMode = (viewMode: StageViewMode): DraftSceneMode => {
  if (viewMode === 'PRIZE_SHOWCASE') return 'PRIZE_SHOWCASE';
  if (viewMode === 'ALL_WINNERS') return 'ALL_WINNERS';
  return 'CARDS_READY';
};

// Mode Auto: popup pemenang tampil 3 detik, lalu langsung mengundi berikutnya
const AUTO_POPUP_MS = 3000;

export const ControlCenterPage: React.FC = () => {
  const {
    state,
    activeEvent,
    activePrizes,
    activeResults,
    eligibleParticipants,
    permissions,
    connectedStages,
    updateStageState,
    updateAudioSettings,
    drawSlotWinner,
    revealSlotOnStage,
    confirmWinner,
    disqualifyWinner,
    getPrizeStats,
    setDrawMode,
    notify,
  } = usePimStore();

  const [busy, setBusy] = useState(false);
  const [autoActive, setAutoActive] = useState(false);
  const [paused, setPaused] = useState(false);
  const [showPairing, setShowPairing] = useState(false);
  const [draftViewMode, setDraftViewMode] = useState<DraftSceneMode>(() =>
    normalizeSceneMode(state.stageState.viewMode),
  );
  const [draftPrizeId, setDraftPrizeId] = useState<string | null>(
    () => state.stageState.activePrizeId || activePrizes[0]?.id || null,
  );

  const timersRef = useRef<number[]>([]);
  const pausedRef = useRef(false);
  const autoRef = useRef(false);
  const busyRef = useRef(false);
  const lastEventIdRef = useRef(activeEvent.id);

  pausedRef.current = paused;
  autoRef.current = autoActive;
  busyRef.current = busy;

  const clearTimers = () => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  };

  useEffect(() => () => clearTimers(), []);

  // Re-sync draft state when active event changes or if selected draft prize no longer exists
  useEffect(() => {
    if (lastEventIdRef.current !== activeEvent.id) {
      lastEventIdRef.current = activeEvent.id;
      setDraftViewMode(normalizeSceneMode(state.stageState.viewMode));
      setDraftPrizeId(state.stageState.activePrizeId || activePrizes[0]?.id || null);
      return;
    }
    if (!draftPrizeId || !activePrizes.some((p) => p.id === draftPrizeId)) {
      setDraftPrizeId(state.stageState.activePrizeId || activePrizes[0]?.id || null);
    }
  }, [activeEvent.id, activePrizes, draftPrizeId, state.stageState.activePrizeId, state.stageState.viewMode]);

  const activePrizeIndex = useMemo(() => {
    const targetId = draftPrizeId || state.stageState.activePrizeId;
    const idx = activePrizes.findIndex((p) => p.id === targetId);
    return idx >= 0 ? idx : 0;
  }, [activePrizes, draftPrizeId, state.stageState.activePrizeId]);

  const activePrize = activePrizes[activePrizeIndex];
  const prizeStats = activePrize ? getPrizeStats(activePrize.id) : null;

  const liveNormalizedScene = normalizeSceneMode(state.stageState.viewMode);
  const hasPendingStageChanges =
    state.stageState.blankScreen ||
    draftViewMode !== liveNormalizedScene ||
    (activePrize?.id || null) !== state.stageState.activePrizeId;

  const previewStageState = useMemo(() => {
    if (busy || !hasPendingStageChanges) return state.stageState;
    return {
      ...state.stageState,
      viewMode: draftViewMode,
      activePrizeId: activePrize?.id || state.stageState.activePrizeId,
      blankScreen: false,
      phase: 'IDLE' as const,
      activeSlotIndex: null,
      countdownValue: null,
      pendingWinnerResultId: null,
    };
  }, [busy, hasPendingStageChanges, state.stageState, draftViewMode, activePrize?.id]);

  const settledResultRef = useRef<string | null>(null);

  const pendingWinnerId = state.stageState.pendingWinnerResultId || null;

  const allRoundResults = useMemo(() => {
    if (!activePrize) return [];
    return activeResults
      .filter((r) => r.prizeId === activePrize.id)
      .sort((a, b) => a.slotIndex - b.slotIndex || new Date(b.drawnAt).getTime() - new Date(a.drawnAt).getTime());
  }, [activeResults, activePrize]);

  // Internal slot lock keeps track of spinning slot so it cannot be double-drawn
  const activeSlotMap = useMemo(() => {
    const m = new Map<number, DrawResult>();
    allRoundResults
      .filter((r) => r.status === 'PENDING' || r.status === 'CONFIRMED')
      .forEach((r) => m.set(r.slotIndex, r));
    return m;
  }, [allRoundResults]);

  const getNextAvailableSlot = useCallback((): number | null => {
    if (!activePrize) return null;
    for (let i = 0; i < activePrize.quota; i++) {
      if (!activeSlotMap.has(i)) return i;
    }
    return null;
  }, [activePrize, activeSlotMap]);

  const settleWinnerReveal = useCallback(
    (result: DrawResult) => {
      if (settledResultRef.current === result.id) return;
      settledResultRef.current = result.id;
      revealSlotOnStage(result.slotIndex);
      notify(
        `Pemenang Sah #${result.slotIndex + 1}`,
        `${result.participantBadge} - ${result.participantName} (Terverifikasi Absensi RFID)`,
        'success',
      );
      const release = () => {
        setBusy(false);
        busyRef.current = false;
      };
      if (autoRef.current) {
        // Box 3D keeps the winner card up for 7 s before the next draw may start
        const holdMs = activePrize?.drawStyle === 'BOX_3D' ? CARD_SHOW_MS : AUTO_POPUP_MS;
        timersRef.current.push(window.setTimeout(release, holdMs + 300));
      } else {
        release();
      }
    },
    [revealSlotOnStage, notify, activePrize?.drawStyle],
  );

  const runSingleCardDraw = useCallback(
    async (slotIndexOverride?: number) => {
      if (!permissions.runDraw) {
        notify('Akses ditolak', 'Peran Anda tidak memiliki izin menjalankan pengundian.', 'error');
        return;
      }
      if (!activePrize) {
        notify('Pilih kategori hadiah terlebih dahulu', undefined, 'warning');
        return;
      }
      if (busyRef.current) return;

      const slotIndex = slotIndexOverride !== undefined ? slotIndexOverride : getNextAvailableSlot();
      if (slotIndex === null) {
        notify('Kuota hadiah telah terpenuhi', `${activePrize.tierName} — ${activePrize.productName}`, 'info');
        setAutoActive(false);
        return;
      }
      if (activeSlotMap.has(slotIndex)) {
        notify(`Kartu #${slotIndex + 1} sudah terbuka`, undefined, 'warning');
        return;
      }
      if (eligibleParticipants.length === 0) {
        notify('Tidak ada peserta eligible', 'Periksa status peserta atau aturan kelayakan.', 'error');
        setAutoActive(false);
        return;
      }

      // Immediately draw fairly on CSPRNG before animation begins so refresh cannot alter result
      // The server picks the winner (secure random, one winner per person) before any animation starts.
      setBusy(true);
      busyRef.current = true;
      const pick = await drawSlotWinner({ prizeId: activePrize.id, slotIndex });
      if (!pick.ok || !pick.result) {
        // the store already showed the reason; free the console again
        setBusy(false);
        busyRef.current = false;
        setAutoActive(false);
        return;
      }

      const drawnResult = pick.result;
      settledResultRef.current = null;
      setBusy(true);
      busyRef.current = true;
      clearTimers();

      const s = activeEvent.settings;
      const selectionMs = s.reducedMotion ? 100 : 420;
      const suspenseMs = s.reducedMotion ? 220 : Math.max(1200, Math.min(2600, s.suspenseSeconds * 1000));
      // The 3D box story is long, so the settle fallback below must wait for it to finish
      const stopDurationMs = activePrize.drawStyle === 'BOX_3D' ? BOX_STORY_MS : s.reducedMotion ? 0 : 2800;

      // Phase 1: Launch spin (sync draft scene to CARDS_READY so preview matches live draw)
      setDraftViewMode('CARDS_READY');
      updateStageState(
        {
          viewMode: 'DRAWING',
          blankScreen: false,
          activePrizeId: activePrize.id,
          activeSlotIndex: slotIndex,
          phase: 'SELECTION',
          countdownValue: null,
          pendingWinnerResultId: drawnResult.id,
          stopDurationMs,
          autoRunning: autoRef.current,
          paused: false,
        },
        `Mengundi Tiket #${slotIndex + 1}`,
      );
      if (connectedStages.length === 0) audioManager.play('cardSelect', s.audio);

      // Phase 2: Full-speed rhythmic reel spin (no 3-2-1 countdown audio)
      const t1 = window.setTimeout(() => {
        updateStageState(
          {
            phase: 'SUSPENSE',
            countdownValue: null,
            pendingWinnerResultId: drawnResult.id,
            stopDurationMs,
          },
          `Mengacak Tiket #${slotIndex + 1}`,
        );
      }, selectionMs);
      timersRef.current.push(t1);

      // Phase 3: Smooth deceleration toward the exact CSPRNG winner (still hidden while sliding)
      const revealDelay = selectionMs + suspenseMs;
      const tr = window.setTimeout(() => {
        updateStageState(
          {
            phase: 'REVEAL',
            countdownValue: null,
            pendingWinnerResultId: drawnResult.id,
            stopDurationMs,
          },
          `Menentukan Tiket #${slotIndex + 1}`,
        );
      }, revealDelay);
      timersRef.current.push(tr);

      // Fallback settle in case tab is backgrounded while external Live Stage is focused
      const landFallbackDelay = revealDelay + stopDurationMs + 350;
      const tl = window.setTimeout(() => {
        settleWinnerReveal(drawnResult);
      }, landFallbackDelay);
      timersRef.current.push(tl);
    },
    [
      permissions.runDraw,
      activePrize,
      activeSlotMap,
      eligibleParticipants.length,
      getNextAvailableSlot,
      drawSlotWinner,
      activeEvent.settings,
      updateStageState,
      settleWinnerReveal,
      connectedStages.length,
      notify,
    ],
  );

  // Automatic sequence loop
  useEffect(() => {
    if (!autoActive || paused || busy || !activePrize) return;
    const nextSlot = getNextAvailableSlot();
    if (nextSlot === null) {
      setAutoActive(false);
      autoRef.current = false;
      updateStageState({ autoRunning: false }, 'Mode Otomatis Selesai');
      notify('Mode otomatis selesai', 'Seluruh kuota hadiah kategori ini telah terbuka.', 'success');
      return;
    }
    const t = window.setTimeout(() => {
      if (autoRef.current && !pausedRef.current && !busyRef.current) {
        runSingleCardDraw(nextSlot);
      }
    }, 400);
    timersRef.current.push(t);
    return () => window.clearTimeout(t);
  }, [autoActive, paused, busy, activePrize, getNextAvailableSlot, runSingleCardDraw, updateStageState, notify]);

  const handleStartAuto = () => {
    if (!permissions.runDraw || !activePrize) return;
    setPaused(false);
    setAutoActive(true);
    // Set sekarang juga, karena undian pertama berjalan sebelum render berikutnya
    autoRef.current = true;
    pausedRef.current = false;
    updateStageState({ autoRunning: true, paused: false }, 'Mode Otomatis Dimulai');
    notify('Mode otomatis dimulai', 'Menjalankan pengundian berurutan hingga kuota terpenuhi.', 'info');
    if (!busyRef.current) {
      runSingleCardDraw();
    }
  };

  const handlePauseToggle = () => {
    const next = !paused;
    setPaused(next);
    updateStageState({ paused: next }, next ? 'Pengundian Dijeda' : 'Pengundian Dilanjutkan');
    notify(next ? 'Pengundian dijeda' : 'Pengundian dilanjutkan', undefined, 'info');
  };

  const handleStop = () => {
    clearTimers();
    autoRef.current = false;
    setAutoActive(false);
    setPaused(false);
    setBusy(false);
    busyRef.current = false;
    updateStageState(
      { autoRunning: false, paused: false, phase: 'IDLE', activeSlotIndex: null, countdownValue: null, pendingWinnerResultId: null },
      'Pengundian Dihentikan',
    );
  };

  const handleSubmitToStage = useCallback(() => {
    if (busyRef.current) {
      notify('Tunggu undian selesai', 'Tidak dapat mengganti tampilan saat tiket sedang berputar.', 'warning');
      return;
    }
    const targetPrizeId = activePrize?.id || state.stageState.activePrizeId;
    const revealed = activeResults
      .filter(
        (r) =>
          r.prizeId === targetPrizeId &&
          (r.status === 'PENDING' || r.status === 'CONFIRMED'),
      )
      .map((r) => r.slotIndex);

    const sceneLabel =
      draftViewMode === 'PRIZE_SHOWCASE'
        ? 'Tampilkan Hadiah'
        : draftViewMode === 'ALL_WINNERS'
        ? 'Semua Pemenang'
        : 'Siapkan Undian';

    updateStageState(
      {
        viewMode: draftViewMode,
        activePrizeId: targetPrizeId,
        blankScreen: false,
        phase: 'IDLE',
        activeSlotIndex: null,
        revealedSlotIndices: revealed,
        countdownValue: null,
        pendingWinnerResultId: null,
        autoRunning: false,
        paused: false,
      },
      `Submit: ${sceneLabel}`,
    );

    notify(
      'Berhasil tayang ke Live Stage',
      `${sceneLabel}${activePrize && draftViewMode !== 'ALL_WINNERS' ? ` · ${activePrize.tierName}` : ''}`,
      'success',
    );
  }, [activePrize, activeResults, draftViewMode, state.stageState.activePrizeId, updateStageState, notify]);

  // Keyboard shortcuts & remote presenter support
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || showPairing) return;

      if (e.code === 'Space' || e.key === 'PageDown') {
        e.preventDefault();
        runSingleCardDraw();
      } else if (e.key === 'a' || e.key === 'A') {
        handleStartAuto();
      } else if (e.key === 'p' || e.key === 'P') {
        handlePauseToggle();
      } else if (e.key === 'Escape') {
        if (autoActive) handlePauseToggle();
      } else if (e.key === 'm' || e.key === 'M') {
        updateAudioSettings({ muted: !activeEvent.settings.audio.muted });
      } else if (e.key === 'b' || e.key === 'B') {
        setDraftViewMode('PRIZE_SHOWCASE');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [runSingleCardDraw, autoActive, showPairing, activeEvent.settings.audio.muted, updateAudioSettings]);

  const stageUrl = `${window.location.origin}${withBase(`/stage/${activeEvent.id}`)}`;
  const stageHref = `/stage/${activeEvent.id}`;

  const isSim = state.activeDrawMode === 'SIMULATION';

  return (
    <div className="w-full space-y-5">
      {/* Header Bar */}
      <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-3 border-b border-slate-200/80 pb-5">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-500">
            <span>{activeEvent.name}</span>
            <span aria-hidden="true">·</span>
            <span className={connectedStages.length > 0 ? 'text-emerald-700 font-semibold' : 'text-slate-600'}>
              {connectedStages.length > 0 ? `${connectedStages.length} Layar Terhubung` : 'Menunggu Layar Panggung'}
            </span>
            <span aria-hidden="true">·</span>
            <span className={isSim ? 'text-amber-700 font-semibold' : 'text-[#004B87] font-semibold'}>
              {isSim ? 'MODE SIMULASI' : 'MODE RESMI'}
            </span>
          </div>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#102A43]">
            Lucky Draw Control Center
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setDrawMode(isSim ? 'OFFICIAL' : 'SIMULATION')}
            className={`flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-semibold whitespace-nowrap transition-colors ${
              isSim
                ? 'border-amber-400 bg-amber-50 text-amber-800 hover:bg-amber-100'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <FlaskConical className="h-3.5 w-3.5" />
            <span>{isSim ? 'Kembali ke Resmi' : 'Mode Simulasi'}</span>
          </button>
          <button
            type="button"
            onClick={() => setShowPairing(true)}
            className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap transition-colors"
          >
            <Link2 className="h-3.5 w-3.5" />
            <span>URL Layar</span>
          </button>
          <a
            href={withBase(stageHref)}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2 rounded-lg bg-[#004B87] px-4 py-2 text-xs font-semibold text-white hover:bg-[#003968] whitespace-nowrap transition-colors"
          >
            <MonitorPlay className="h-4 w-4" />
            <span>Buka Live Stage</span>
          </a>
        </div>
      </div>

      {/* Main Broadcast Split: Full-Width Flex (Left Stage Preview / Right Symmetrical Operator Console) */}
      <div className="flex flex-col xl:flex-row w-full gap-5 items-stretch">
        {/* Left: 16:9 Live Stage Preview + Staged Submit Bar */}
        <div className="flex-1 min-w-0 flex flex-col gap-3">
          <div className="relative overflow-hidden rounded-2xl border-2 border-[#031B3A] bg-[#031B3A] shadow-lg aspect-video w-full">
            <StageCanvas
              event={activeEvent}
              prizes={activePrizes}
              results={activeResults}
              stageState={previewStageState}
              rollingCandidates={eligibleParticipants}
              compact
              enableAudio={connectedStages.length === 0}
              onWinnerLanded={settleWinnerReveal}
              onCardClick={(idx) => {
                if (!activeSlotMap.has(idx)) runSingleCardDraw(idx);
              }}
              onConfirmWinner={(resultId) => {
                confirmWinner(resultId);
                updateStageState(
                  { phase: 'IDLE', activeSlotIndex: null, countdownValue: null, pendingWinnerResultId: null },
                  'Pemenang Dikonfirmasi',
                );
              }}
              onDisqualifyWinner={(resultId) => {
                disqualifyWinner(resultId, 'Tidak hadir saat pemanggilan panggung');
                updateStageState(
                  { phase: 'IDLE', activeSlotIndex: null, countdownValue: null, pendingWinnerResultId: null },
                  'Kandidat Gugur — Siap Undi Ulang',
                );
              }}
            />
          </div>

          {/* Single-Line Scene Selector + Submit ke Live Stage Bar */}
          <div className="flex flex-wrap lg:flex-nowrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-2.5 py-2 shadow-sm w-full">
            <div className="inline-flex flex-nowrap items-center gap-1 rounded-lg bg-slate-100 p-1 overflow-x-auto max-w-full">
              {(
                [
                  ['PRIZE_SHOWCASE', 'Tampilkan Hadiah'],
                  ['CARDS_READY', 'Siapkan Undian'],
                  ['ALL_WINNERS', 'Semua Pemenang'],
                ] as const
              ).map(([mode, label]) => {
                const isSelected = draftViewMode === mode;
                return (
                  <button
                    key={mode}
                    type="button"
                    disabled={busy}
                    onClick={() => setDraftViewMode(mode)}
                    className={`rounded-md px-2.5 2xl:px-3.5 py-1.5 text-xs font-semibold transition-all whitespace-nowrap shrink-0 disabled:opacity-50 ${
                      isSelected
                        ? 'bg-white text-[#004B87] shadow-sm ring-1 ring-slate-200/80'
                        : 'text-slate-600 hover:text-[#102A43]'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2.5 shrink-0 ml-auto">
              <span
                className={`text-[11px] font-semibold whitespace-nowrap ${
                  hasPendingStageChanges ? 'text-amber-700' : 'text-emerald-700'
                }`}
              >
                {hasPendingStageChanges ? '● Belum tayang' : '● Live tersinkron'}
              </span>
              <button
                type="button"
                disabled={busy}
                onClick={handleSubmitToStage}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold text-white shadow-sm whitespace-nowrap shrink-0 transition-all disabled:opacity-50 ${
                  hasPendingStageChanges
                    ? 'bg-emerald-600 hover:bg-emerald-700 ring-2 ring-emerald-500/25'
                    : 'bg-[#004B87] hover:bg-[#003968]'
                }`}
              >
                <Send className="h-3.5 w-3.5" />
                <span>Submit ke Live Stage</span>
              </button>
            </div>
          </div>
        </div>

        {/* Right: Symmetrical Operator Control Console (exact equal height) */}
        <div className="w-full xl:w-[360px] 2xl:w-[410px] shrink-0 rounded-xl border border-slate-200 bg-white p-4 sm:p-5 shadow-sm flex flex-col justify-between gap-3">
          {/* Active Prize Selector */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                Kategori Hadiah
              </label>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={activePrizeIndex <= 0 || busy}
                  onClick={() => setDraftPrizeId(activePrizes[activePrizeIndex - 1].id)}
                  className="rounded-md border border-slate-200 bg-white p-1.5 text-slate-700 hover:bg-slate-50 disabled:opacity-35 transition-colors"
                  title="Hadiah sebelumnya"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  disabled={activePrizeIndex >= activePrizes.length - 1 || busy}
                  onClick={() => setDraftPrizeId(activePrizes[activePrizeIndex + 1].id)}
                  className="rounded-md border border-slate-200 bg-white p-1.5 text-slate-700 hover:bg-slate-50 disabled:opacity-35 transition-colors"
                  title="Hadiah berikutnya"
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
            <select
              disabled={busy}
              value={activePrize?.id || ''}
              onChange={(e) => setDraftPrizeId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-[#F8FAFD] px-3 py-2.5 text-sm font-semibold text-[#102A43] focus:border-[#0068AC] focus:outline-none disabled:opacity-50"
            >
              {activePrizes.map((p) => {
                const st = getPrizeStats(p.id);
                return (
                  <option key={p.id} value={p.id}>
                    #{p.order} · {p.tierName} — {p.productName} ({st.active}/{st.quota})
                  </option>
                );
              })}
            </select>

            {activePrize && prizeStats && (
              <div className="mt-2.5 flex items-center gap-3 rounded-xl border border-slate-200/70 bg-[#F5F8FC] p-2.5">
                <div className="h-14 w-20 overflow-hidden rounded-lg bg-[#031B3A] shrink-0">
                  <PrizeVisual prize={activePrize} className="h-full w-full" darkBg />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold text-[#102A43] truncate">
                    {activePrize.tierName} — {activePrize.productName}
                  </div>
                  <div className="mt-1.5 grid grid-cols-2 gap-1.5 text-[11px]">
                    <div className="rounded-md bg-white px-2 py-1 border border-slate-200/70 tabular-nums">
                      <span className="text-slate-500">Terundi: </span>
                      <strong className="text-[#102A43]">{prizeStats.active}/{prizeStats.quota}</strong>
                    </div>
                    {permissions.manageParticipants && (
                      <div className="rounded-md bg-white px-2 py-1 border border-slate-200/70 tabular-nums">
                        <span className="text-slate-500">Eligible: </span>
                        <strong className="text-[#0068AC]">{eligibleParticipants.length}</strong>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Interactive Slot Matrix */}
          {activePrize && (
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                  Slot Undian
                </span>
                <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                  Sisa {prizeStats?.remaining ?? 0} dari {activePrize.quota}
                </span>
              </div>
              <div className="grid grid-cols-4 sm:grid-cols-5 gap-1.5">
                {Array.from({ length: activePrize.quota }, (_, i) => {
                  const hit = activeSlotMap.get(i);
                  const isHiddenSpin = hit && hit.id === pendingWinnerId;
                  const isBusySlot =
                    state.stageState.activePrizeId === activePrize.id &&
                    state.stageState.activeSlotIndex === i;
                  return (
                    <button
                      key={i}
                      type="button"
                      disabled={busy || Boolean(hit)}
                      onClick={() => runSingleCardDraw(i)}
                      title={
                        hit && !isHiddenSpin
                          ? `${hit.participantBadge} - ${hit.participantName}`
                          : isHiddenSpin
                          ? `Sedang mengundi Slot #${i + 1}...`
                          : `Undi Slot #${i + 1}`
                      }
                      className={`h-8 rounded-lg font-mono text-xs font-bold tabular-nums transition-colors ${
                        isBusySlot
                          ? 'bg-[#FFCC00] text-[#031B3A] ring-2 ring-[#FFCC00]/50'
                          : isHiddenSpin
                          ? 'bg-slate-100 text-slate-400'
                          : hit?.status === 'CONFIRMED'
                          ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                          : hit?.status === 'PENDING'
                          ? 'bg-amber-100 text-amber-800 border border-amber-200'
                          : 'bg-slate-100 text-[#102A43] border border-slate-200/70 hover:bg-[#004B87] hover:text-white hover:border-[#004B87]'
                      }`}
                    >
                      #{String(i + 1).padStart(2, '0')}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Broadcast Draw Console */}
          <div className="rounded-xl border border-slate-200/80 bg-[#F8FAFD] p-3 space-y-2.5">
            <button
              type="button"
              disabled={busy || !permissions.runDraw || (prizeStats?.remaining || 0) <= 0}
              onClick={() => runSingleCardDraw()}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#004B87] py-3 text-sm font-bold text-white shadow-sm transition-colors hover:bg-[#003866] disabled:opacity-45 disabled:cursor-not-allowed"
            >
              <Play className="h-4 w-4" />
              <span>
                {busy
                  ? 'Sedang Mengundi...'
                  : prizeStats && prizeStats.remaining === 0
                  ? 'Kuota Hadiah Terpenuhi'
                  : 'Buka Kartu Berikutnya'}
              </span>
            </button>

            <div className="grid grid-cols-4 gap-1.5">
              <button
                type="button"
                disabled={!permissions.runDraw || (prizeStats?.remaining || 0) <= 0 || autoActive}
                onClick={handleStartAuto}
                className="flex flex-col items-center justify-center gap-1 rounded-lg border border-slate-200 bg-white py-2 text-[11px] font-semibold text-[#004B87] hover:bg-blue-50 disabled:opacity-40 transition-colors"
                title="Mulai Otomatis (A)"
              >
                <Play className="h-3.5 w-3.5" />
                <span>Auto</span>
              </button>
              <button
                type="button"
                disabled={!autoActive && !busy}
                onClick={handlePauseToggle}
                className={`flex flex-col items-center justify-center gap-1 rounded-lg border py-2 text-[11px] font-semibold disabled:opacity-40 transition-colors ${
                  paused
                    ? 'border-amber-400 bg-amber-100 text-amber-900'
                    : 'border-slate-200 bg-white text-amber-700 hover:bg-amber-50'
                }`}
                title="Pause / Resume (P)"
              >
                <Pause className="h-3.5 w-3.5" />
                <span>{paused ? 'Resume' : 'Pause'}</span>
              </button>
              <button
                type="button"
                onClick={handleStop}
                className="flex flex-col items-center justify-center gap-1 rounded-lg border border-slate-200 bg-white py-2 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 transition-colors"
                title="Hentikan Putaran"
              >
                <Square className="h-3.5 w-3.5" />
                <span>Stop</span>
              </button>
              <button
                type="button"
                onClick={() => updateAudioSettings({ muted: !activeEvent.settings.audio.muted })}
                className="flex flex-col items-center justify-center gap-1 rounded-lg border border-slate-200 bg-white py-2 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 transition-colors"
                title="Mute / Unmute (M)"
              >
                {activeEvent.settings.audio.muted ? (
                  <VolumeX className="h-3.5 w-3.5 text-amber-600" />
                ) : (
                  <Volume2 className="h-3.5 w-3.5 text-[#004B87]" />
                )}
                <span>{activeEvent.settings.audio.muted ? 'Muted' : 'Audio'}</span>
              </button>
            </div>
          </div>

          {/* Shortcut Legend (bottom-aligned cleanly) */}
          <div className="mt-auto pt-3 border-t border-slate-100">
            <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-[11px] text-slate-500">
              <div className="flex items-center gap-1.5">
                <kbd className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#102A43]">Space</kbd>
                <span>Undi 1 slot</span>
              </div>
              <div className="flex items-center gap-1.5">
                <kbd className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#102A43]">A</kbd>
                <span>Otomatis</span>
              </div>
              <div className="flex items-center gap-1.5">
                <kbd className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#102A43]">P</kbd>
                <span>Pause / Resume</span>
              </div>
              <div className="flex items-center gap-1.5">
                <kbd className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#102A43]">M</kbd>
                <span>Mute audio</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Stage Pairing URL Modal */}
      {showPairing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-base font-bold text-[#102A43]">Sinkronisasi Layar Panggung</h3>
              <button type="button" onClick={() => setShowPairing(false)} className="rounded p-1 hover:bg-slate-100">
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Buka URL berikut di tab baru atau monitor eksternal (extended display) pada komputer yang sudah login. Kontrol dan animasi tersinkronisasi secara realtime melalui server.
              Untuk komputer layar yang tidak login, buat token perangkat di menu Pengguna lalu tambahkan <span className="font-mono">?token=…</span> pada URL.
            </p>
            <div className="mt-4 flex items-center gap-2 rounded-lg border border-slate-200 bg-[#F8FAFD] p-2.5">
              <input
                type="text"
                readOnly
                value={stageUrl}
                className="flex-1 bg-transparent font-mono text-xs text-[#102A43] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(stageUrl).catch(() => {});
                  notify('URL disalin', undefined, 'success');
                }}
                className="rounded-md bg-[#004B87] px-2.5 py-1.5 text-xs font-medium text-white hover:bg-[#003968]"
              >
                <Copy className="h-3.5 w-3.5" />
              </button>
            </div>
            {state.stageTokens[0] && (
              <div className="mt-4 rounded-lg bg-blue-50 p-3 text-xs text-[#004B87]">
                Kode Pairing Aktif: <strong className="font-mono text-sm">{state.stageTokens[0].pairingCode}</strong>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

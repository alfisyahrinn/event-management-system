import { canBeDrawn } from '../utils/eligibility.ts';
import { withBase } from '../lib/http.ts';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { usePage } from '@inertiajs/react';
import { Maximize2, Minimize2, Volume2, VolumeX } from 'lucide-react';
import { StageCanvas } from '../components/StageCanvas.tsx';
import { SyncProblemBanner } from '../components/SyncProblemBanner.tsx';
import { usePimStore, useStageToken } from '../store/usePimStore.tsx';
import { audioManager } from '../utils/audioManager.ts';
import { sfx } from '../box3d/sound.js';

export const LiveStagePage: React.FC = () => {
  const { eventId } = usePage<{ eventId?: string }>().props;
  useStageToken(); // remembers ?token= so reloads of this big screen keep working
  const {
    state,
    activeEvent,
    permissions,
    sendStageHeartbeat,
    updateStageState,
    updateAudioSettings,
    revealSlotOnStage,
    confirmWinner,
    disqualifyWinner,
  } = usePimStore();

  const stageEvent = useMemo(
    () => (eventId ? state.events.find((e) => e.id === eventId) || activeEvent : activeEvent),
    [eventId, state.events, activeEvent],
  );

  const stagePrizes = useMemo(
    () =>
      state.prizes
        .filter((p) => p.eventId === stageEvent.id)
        .sort((a, b) => a.order - b.order),
    [state.prizes, stageEvent.id],
  );

  const stageResults = useMemo(() => {
    const pool = state.stageState.mode === 'SIMULATION' ? state.simulationResults : state.drawResults;
    return pool.filter((r) => r.eventId === stageEvent.id);
  }, [state.stageState.mode, state.simulationResults, state.drawResults, stageEvent.id]);

  const stageCandidates = useMemo(() => {
    const isSim = state.stageState.mode === 'SIMULATION';
    const poolParticipants = (isSim ? state.simulationParticipants : state.participants).filter(
      (p) => p.eventId === stageEvent.id,
    );
    const blockedIds = new Set(
      stageResults
        .filter(
          (r) =>
            r.status === 'PENDING' || r.status === 'CONFIRMED' || r.status === 'DISQUALIFIED',
        )
        .map((r) => r.participantId),
    );
    return poolParticipants.filter((p) => {
      return canBeDrawn(p) && !blockedIds.has(p.id);
    });
  }, [
    state.stageState.mode,
    state.simulationParticipants,
    state.participants,
    stageEvent.id,
    stageResults,
  ]);

  const [isFullscreen, setIsFullscreen] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(true);
  const lastPlayedSeqRef = useRef<number>(state.stageState.sequence);

  useEffect(() => {
    sendStageHeartbeat('LED Panggung Utama', stageEvent.id);
    const id = window.setInterval(() => {
      sendStageHeartbeat('LED Panggung Utama', stageEvent.id);
    }, 3000);
    return () => window.clearInterval(id);
  }, [sendStageHeartbeat, stageEvent.id]);

  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  useEffect(() => {
    let t: number;
    const poke = () => {
      setControlsVisible(true);
      window.clearTimeout(t);
      t = window.setTimeout(() => setControlsVisible(false), 3500);
    };
    window.addEventListener('mousemove', poke);
    poke();
    return () => {
      window.removeEventListener('mousemove', poke);
      window.clearTimeout(t);
    };
  }, []);

  // Audio playback triggered by synchronized stage commands (no 3-2-1 countdown, no premature reveal)
  useEffect(() => {
    const ss = state.stageState;
    if (ss.sequence === lastPlayedSeqRef.current) return;
    lastPlayedSeqRef.current = ss.sequence;

    const audio = stageEvent.settings.audio;
    if (ss.viewMode === 'OPENING' && ss.lastCommandLabel.toLowerCase().includes('opening')) {
      audioManager.play('opening', audio);
    } else if (ss.phase === 'SELECTION') {
      audioManager.play('cardSelect', audio);
    } else if (ss.viewMode === 'CLOSING') {
      audioManager.play('closing', audio);
    }
  }, [state.stageState, stageEvent.settings.audio]);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  };

  // Audio permission belongs to this window (lost on reload), so track it locally, not in the synced stage state
  const [audioOn, setAudioOn] = useState(false);
  const handleUnlockAudio = () => {
    audioManager.unlock();
    sfx.unlock();
    setAudioOn(true);
    audioManager.play('cardSelect', stageEvent.settings.audio);
  };

  const handleWinnerLanded = (winner: { id: string; slotIndex: number }) => {
    // Only a logged-in operator may command the stage; a token-only screen just plays the reveal locally.
    if (permissions.runDraw && state.stageState.pendingWinnerResultId === winner.id) {
      revealSlotOnStage(winner.slotIndex);
    }
  };

  const handleConfirmYes = (resultId: string) => {
    confirmWinner(resultId);
    updateStageState(
      { phase: 'IDLE', activeSlotIndex: null, countdownValue: null, pendingWinnerResultId: null },
      'Pemenang Dikonfirmasi',
    );
  };

  const handleConfirmNo = (resultId: string) => {
    disqualifyWinner(resultId, 'Tidak hadir saat pemanggilan panggung');
    updateStageState(
      { phase: 'IDLE', activeSlotIndex: null, countdownValue: null, pendingWinnerResultId: null },
      'Kandidat Gugur — Siap Undi Ulang',
    );
  };

  return (
    <div className="fixed inset-0 h-screen w-screen overflow-hidden bg-[#031B3A]">
      <SyncProblemBanner />
      <StageCanvas
        event={stageEvent}
        prizes={stagePrizes}
        results={stageResults}
        stageState={state.stageState}
        rollingCandidates={stageCandidates}
        enableAudio
        onWinnerLanded={handleWinnerLanded}
        onConfirmWinner={handleConfirmYes}
        onDisqualifyWinner={handleConfirmNo}
      />

      <div
        className={`fixed bottom-4 right-4 z-50 flex items-center gap-2 transition-opacity duration-300 ${
          controlsVisible || !audioOn
            ? 'opacity-100'
            : 'opacity-0 pointer-events-none'
        }`}
      >
        {!audioOn && (
          <button
            type="button"
            onClick={handleUnlockAudio}
            className="flex items-center gap-2 rounded-lg bg-[#FFCC00] px-3.5 py-2 text-xs font-bold text-[#031B3A] shadow-lg hover:bg-[#FFE394]"
          >
            <Volume2 className="h-4 w-4" />
            <span>Aktifkan Audio Panggung</span>
          </button>
        )}
        <button
          type="button"
          onClick={() => updateAudioSettings({ muted: !stageEvent.settings.audio.muted })}
          className="rounded-lg bg-[#031B3A]/75 border border-white/20 p-2 text-white backdrop-blur-sm hover:bg-[#031B3A]"
          aria-label="Mute/Unmute Audio"
        >
          {stageEvent.settings.audio.muted ? (
            <VolumeX className="h-4 w-4 text-amber-300" />
          ) : (
            <Volume2 className="h-4 w-4" />
          )}
        </button>
        <button
          type="button"
          onClick={toggleFullscreen}
          className="rounded-lg bg-[#031B3A]/75 border border-white/20 p-2 text-white backdrop-blur-sm hover:bg-[#031B3A]"
          aria-label="Layar penuh"
        >
          {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
        </button>
        <a
          href={withBase('/lucky-draw/control')}
          className="rounded-lg bg-[#031B3A]/75 border border-white/20 px-2.5 py-2 text-[11px] font-medium text-white backdrop-blur-sm hover:bg-[#031B3A]"
        >
          Dashboard
        </a>
      </div>
    </div>
  );
};

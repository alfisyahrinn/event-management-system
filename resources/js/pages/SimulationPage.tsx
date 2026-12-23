import { withBase } from '../lib/http.ts';
import React, { useState } from 'react';
import { router } from '@inertiajs/react';
import { FlaskConical, MonitorPlay, Play, RefreshCw, Trash2 } from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog.tsx';
import { usePimStore } from '../store/usePimStore.tsx';

export const SimulationPage: React.FC = () => {
  const {
    state,
    activeEvent,
    setDrawMode,
    generateSimulationPool,
    resetSimulation,
  } = usePimStore();

  const [count, setCount] = useState(200);
  const [confirmReset, setConfirmReset] = useState(false);

  const isSim = state.activeDrawMode === 'SIMULATION';

  const enterSimulation = async () => {
    const res = await setDrawMode('SIMULATION');
    if (res.ok) router.visit(withBase('/lucky-draw/control'));
  };

  const stageHref = `/stage/${activeEvent.id}`;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#102A43]">Mode Simulasi / Gladi Bersih</h1>
          <p className="mt-0.5 text-sm text-slate-600">
            Uji coba seluruh animasi putaran acak, efek suara, layar kedua, dan Grand Door Prize dengan data terpisah dari undian resmi.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <a
            href={withBase(stageHref)}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => setDrawMode('SIMULATION')}
            className="flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-100 whitespace-nowrap"
          >
            <MonitorPlay className="h-4 w-4" />
            <span>Buka Stage Simulasi</span>
          </a>
          <button
            type="button"
            onClick={enterSimulation}
            className="flex items-center gap-1.5 rounded-lg bg-[#004B87] px-4 py-2 text-xs font-semibold text-white hover:bg-[#003968] whitespace-nowrap"
          >
            <Play className="h-4 w-4" />
            <span>Mulai Gladi Bersih</span>
          </button>
        </div>
      </div>

      {/* Status Card */}
      <div className={`rounded-xl border p-6 ${isSim ? 'border-amber-400 bg-amber-50/70' : 'border-slate-200 bg-white'}`}>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className={`rounded-lg p-2.5 ${isSim ? 'bg-amber-500 text-[#031B3A]' : 'bg-blue-50 text-[#004B87]'}`}>
              <FlaskConical className="h-5 w-5" />
            </div>
            <div>
              <div className="text-sm font-bold text-[#102A43]">
                Status Saat Ini: {isSim ? 'MODE SIMULASI AKTIF' : 'MODE RESMI AKTIF'}
              </div>
              <p className="mt-1 text-xs text-slate-600 max-w-xl">
                Watermark <strong>MODE SIMULASI</strong> akan muncul di Admin dan Live Stage saat simulasi dijalankan. Hasil simulasi tidak pernah memengaruhi daftar pemenang atau kuota hadiah resmi.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setDrawMode(isSim ? 'OFFICIAL' : 'SIMULATION')}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-[#102A43] hover:bg-slate-50 whitespace-nowrap"
          >
            {isSim ? 'Beralih ke Mode Resmi' : 'Aktifkan Mode Simulasi'}
          </button>
        </div>
      </div>

      {/* Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs text-slate-500">Peserta Dummy Simulasi</div>
          <div className="mt-1 font-mono text-3xl font-bold text-[#102A43] tabular-nums">
            {state.simulationParticipants.length}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs text-slate-500">Hasil Undian Simulasi</div>
          <div className="mt-1 font-mono text-3xl font-bold text-amber-700 tabular-nums">
            {state.simulationResults.length}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs text-slate-500">Hasil Undian Resmi (Aman)</div>
          <div className="mt-1 font-mono text-3xl font-bold text-emerald-700 tabular-nums">
            {state.drawResults.length}
          </div>
        </div>
      </div>

      {/* Generate Dummy Pool & Reset */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
          <h2 className="text-sm font-bold text-[#102A43]">Buat Peserta Dummy Fiktif</h2>
          <p className="text-xs text-slate-600">
            Menghasilkan daftar peserta Indonesia fiktif lengkap dengan badge unik berawalan nol, unit kerja, dan proporsi 70% TKO / 30% TKNO.
          </p>
          <div className="flex items-center gap-3">
            <input
              type="number"
              min={50}
              max={1000}
              step={50}
              value={count}
              onChange={(e) => setCount(Number(e.target.value))}
              className="w-28 rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono tabular-nums focus:border-[#0068AC] focus:outline-none"
            />
            <button
              type="button"
              onClick={() => generateSimulationPool(count)}
              className="flex items-center gap-2 rounded-lg bg-[#004B87] px-4 py-2 text-xs font-semibold text-white hover:bg-[#003968]"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Generate Peserta Simulasi</span>
            </button>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
          <h2 className="text-sm font-bold text-[#102A43]">Reset Data Simulasi</h2>
          <p className="text-xs text-slate-600">
            Menghapus seluruh hasil undian simulasi agar gladi bersih dapat diulang dari awal tanpa menyentuh data undian resmi.
          </p>
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-xs font-semibold text-red-700 hover:bg-red-100"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Reset Seluruh Hasil Simulasi</span>
          </button>
        </div>
      </div>

      <ConfirmDialog
        open={confirmReset}
        title="Reset Hasil Simulasi?"
        description="Semua hasil pengundian pada Mode Simulasi akan dihapus. Data peserta, hadiah, dan hasil undian resmi tidak berubah."
        confirmText="Ya, Reset Simulasi"
        variant="warning"
        onCancel={() => setConfirmReset(false)}
        onConfirm={() => {
          resetSimulation();
          setConfirmReset(false);
        }}
      />
    </div>
  );
};

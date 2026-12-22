import React, { useMemo, useState } from 'react';
import { History } from 'lucide-react';
import { usePimStore } from '../store/usePimStore.tsx';
import type { DrawMode } from '../types/index.ts';

export const DrawHistoryPage: React.FC = () => {
  const { state, activeEvent } = usePimStore();
  const [modeFilter, setModeFilter] = useState<'ALL' | DrawMode>('OFFICIAL');

  const rows = useMemo(() => {
    const combined = [
      ...state.drawResults,
      ...state.simulationResults,
    ].filter((r) => r.eventId === activeEvent.id);
    return combined
      .filter((r) => (modeFilter === 'ALL' ? true : r.mode === modeFilter))
      .sort((a, b) => new Date(b.drawnAt).getTime() - new Date(a.drawnAt).getTime());
  }, [state.drawResults, state.simulationResults, activeEvent.id, modeFilter]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#102A43]">Riwayat Undian</h1>
          <p className="mt-0.5 text-sm text-slate-600">
            Jejak kronologis seluruh pengundian termasuk konfirmasi, pembatalan, dan hasil pengganti.
          </p>
        </div>
        <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1">
          {(
            [
              ['OFFICIAL', 'Undian Resmi'],
              ['SIMULATION', 'Simulasi'],
              ['ALL', 'Semua'],
            ] as const
          ).map(([val, label]) => (
            <button
              key={val}
              type="button"
              onClick={() => setModeFilter(val)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                modeFilter === val ? 'bg-[#004B87] text-white' : 'text-slate-600 hover:text-[#102A43]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        {rows.length === 0 ? (
          <div className="py-16 text-center">
            <History className="mx-auto h-9 w-9 text-slate-300" />
            <div className="mt-2 text-sm font-medium text-[#102A43]">Belum ada riwayat undian</div>
            <p className="mt-1 text-xs text-slate-500">Riwayat akan tercatat otomatis setiap kali pengundian dijalankan.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-[#F8FAFD] text-xs font-medium text-slate-600">
                <tr>
                  <th className="px-4 py-3">Urutan</th>
                  <th className="px-3 py-3">Waktu WIB</th>
                  <th className="px-3 py-3">Mode</th>
                  <th className="px-3 py-3">Hadiah</th>
                  <th className="px-3 py-3">Peserta</th>
                  <th className="px-3 py-3">Operator</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-4 py-3">Catatan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-2.5 font-mono text-xs tabular-nums">#{r.drawOrder}</td>
                    <td className="px-3 py-2.5 font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                      {new Date(r.drawnAt).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' })}
                    </td>
                    <td className="px-3 py-2.5 text-xs font-semibold">
                      <span className={r.mode === 'SIMULATION' ? 'text-amber-700' : 'text-[#004B87]'}>
                        {r.mode === 'SIMULATION' ? 'Simulasi' : 'Resmi'}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-xs">
                      <div className="font-medium text-[#102A43]">{r.prizeTierName}</div>
                      <div className="text-slate-500">{r.prizeProductName} · Slot #{r.slotIndex + 1}</div>
                    </td>
                    <td className="px-3 py-2.5 text-xs">
                      <div className="font-semibold text-[#102A43]">{r.participantName}</div>
                      <div className="font-mono text-slate-500">{r.participantBadge} · {r.participantUnit}</div>
                    </td>
                    <td className="px-3 py-2.5 text-xs text-slate-600">{r.drawnBy}</td>
                    <td className="px-3 py-2.5 text-xs font-semibold whitespace-nowrap">
                      <span
                        className={
                          r.status === 'CONFIRMED'
                            ? 'text-emerald-700'
                            : r.status === 'PENDING'
                            ? 'text-orange-600'
                            : r.status === 'DISQUALIFIED'
                            ? 'text-red-600'
                            : 'text-slate-500'
                        }
                      >
                        {r.status}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-xs text-slate-500">{r.cancelReason || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

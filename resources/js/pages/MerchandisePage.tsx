import React, { useMemo, useState } from 'react';
import { CheckCircle2, Search } from 'lucide-react';
import { usePimStore } from '../store/usePimStore.tsx';

export const MerchandisePage: React.FC = () => {
  const { state, activeEvent, confirmHatDistribution, permissions } = usePimStore();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'ALL' | 'PENDING' | 'DONE'>('ALL');

  const tkoParticipants = useMemo(
    () =>
      state.participants.filter(
        (p) => p.eventId === activeEvent.id && p.category === 'TKO' && p.active,
      ),
    [state.participants, activeEvent.id],
  );

  const distributed = tkoParticipants.filter((p) => p.hatDistributed).length;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tkoParticipants.filter((p) => {
      if (q && !p.name.toLowerCase().includes(q) && !p.badge.includes(q)) return false;
      if (filter === 'PENDING' && p.hatDistributed) return false;
      if (filter === 'DONE' && !p.hatDistributed) return false;
      return true;
    });
  }, [tkoParticipants, search, filter]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#102A43]">Distribusi Merchandise (Topi TKO)</h1>
        <p className="mt-0.5 text-sm text-slate-600 tabular-nums">
          Aturan: hanya peserta kategori <strong>TKO</strong> yang berhak menerima Topi. Tercatat diserahkan:{' '}
          <strong>{distributed}</strong> / {tkoParticipants.length}.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs text-slate-500">Total Berhak Topi (TKO)</div>
          <div className="mt-1 font-mono text-3xl font-bold text-[#102A43] tabular-nums">{tkoParticipants.length}</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs text-slate-500">Sudah Diserahkan</div>
          <div className="mt-1 font-mono text-3xl font-bold text-emerald-700 tabular-nums">{distributed}</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs text-slate-500">Belum Diambil</div>
          <div className="mt-1 font-mono text-3xl font-bold text-amber-600 tabular-nums">
            {tkoParticipants.length - distributed}
          </div>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama atau badge TKO..."
            className="w-full rounded-lg border border-slate-200 bg-[#F8FAFD] py-2 pl-9 pr-3 text-sm focus:border-[#0068AC] focus:outline-none"
          />
        </div>
        <div className="inline-flex rounded-lg border border-slate-200 p-1 bg-slate-50">
          {(
            [
              ['ALL', 'Semua'],
              ['PENDING', 'Belum Diambil'],
              ['DONE', 'Sudah Diserahkan'],
            ] as const
          ).map(([k, lbl]) => (
            <button
              key={k}
              type="button"
              onClick={() => setFilter(k)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium ${
                filter === k ? 'bg-white text-[#004B87] shadow-xs' : 'text-slate-600'
              }`}
            >
              {lbl}
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="overflow-x-auto">
          <table className="table-cards w-full text-left text-xs">
            <thead className="bg-[#F8FAFD] border-b border-slate-200 text-slate-600">
              <tr>
                <th className="px-4 py-3">Nama</th>
                <th className="px-3 py-3">Badge</th>
                <th className="px-3 py-3">Unit Kerja</th>
                <th className="px-3 py-3">Kehadiran</th>
                <th className="px-3 py-3">Status Topi</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.slice(0, 30).map((p) => (
                <tr key={p.id}>
                  <td data-label="Nama" className="px-4 py-2.5 font-medium text-[#102A43]">{p.name}</td>
                  <td data-label="Badge" className="px-3 py-2.5 font-mono">{p.badge}</td>
                  <td data-label="Unit Kerja" className="px-3 py-2.5 text-slate-600">{p.unitKerja}</td>
                  <td data-label="Kehadiran" className="px-3 py-2.5">{p.attended ? 'Hadir' : 'Belum Hadir'}</td>
                  <td data-label="Status Topi" className="px-3 py-2.5 font-medium">
                    {p.hatDistributed ? (
                      <span className="text-emerald-700">Sudah Diserahkan</span>
                    ) : (
                      <span className="text-amber-700">Belum Diambil</span>
                    )}
                  </td>
                  <td data-label="Aksi" className="px-4 py-2.5 text-right">
                    {!p.hatDistributed && permissions.manageAttendance && (
                      <button
                        type="button"
                        onClick={() => confirmHatDistribution(p.id)}
                        className="inline-flex items-center gap-1 rounded bg-[#004B87] px-2.5 py-1 text-xs font-medium text-white hover:bg-[#003968]"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Serahkan Topi
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

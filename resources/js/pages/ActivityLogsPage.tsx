import React, { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { usePimStore } from '../store/usePimStore.tsx';
import { ROLE_LABELS, type ActivityLog } from '../types/index.ts';

export const ActivityLogsPage: React.FC = () => {
  const { state } = usePimStore();
  const [search, setSearch] = useState('');
  const [cat, setCat] = useState<'ALL' | ActivityLog['category']>('ALL');

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.activityLogs.filter((l) => {
      if (cat !== 'ALL' && l.category !== cat) return false;
      if (q) {
        return (
          l.action.toLowerCase().includes(q) ||
          l.description.toLowerCase().includes(q) ||
          l.actorName.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [state.activityLogs, search, cat]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#102A43]">Activity Logs (Audit Trail)</h1>
        <p className="mt-0.5 text-sm text-slate-600">
          Catatan seluruh aktivitas penting sistem, operator, dan perubahan data acara.
        </p>
      </div>

      <div className="flex flex-col sm:flex-row gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari tindakan, deskripsi, atau operator..."
            className="w-full rounded-lg border border-slate-200 bg-[#F8FAFD] py-2 pl-9 pr-3 text-sm focus:border-[#0068AC] focus:outline-none"
          />
        </div>
        <select
          value={cat}
          onChange={(e) => setCat(e.target.value as 'ALL' | ActivityLog['category'])}
          className="rounded-lg border border-slate-200 bg-[#F8FAFD] px-3 py-2 text-sm"
        >
          <option value="ALL">Semua Kategori</option>
          <option value="AUTH">Autentikasi</option>
          <option value="EVENT">Acara</option>
          <option value="PARTICIPANT">Peserta</option>
          <option value="PRIZE">Hadiah</option>
          <option value="DRAW">Lucky Draw</option>
          <option value="WINNER">Pemenang</option>
          <option value="ATTENDANCE">Absensi</option>
          <option value="SETTINGS">Pengaturan</option>
          <option value="SYSTEM">Sistem</option>
        </select>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="overflow-x-auto">
          <table className="table-cards w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-[#F8FAFD] text-slate-600">
              <tr>
                <th className="px-4 py-3">Waktu WIB</th>
                <th className="px-3 py-3">Pengguna</th>
                <th className="px-3 py-3">Kategori</th>
                <th className="px-3 py-3">Aksi</th>
                <th className="px-4 py-3">Deskripsi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.slice(0, 120).map((l) => (
                <tr key={l.id} className="hover:bg-slate-50/70">
                  <td data-label="Waktu WIB" className="px-4 py-2.5 font-mono text-slate-500 tabular-nums whitespace-nowrap">
                    {new Date(l.timestamp).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' })}
                  </td>
                  <td data-label="Pengguna" className="px-3 py-2.5 whitespace-nowrap">
                    <div className="font-semibold text-[#102A43]">{l.actorName}</div>
                    <div className="text-[11px] text-slate-500">{ROLE_LABELS[l.actorRole]}</div>
                  </td>
                  <td data-label="Kategori" className="px-3 py-2.5 font-mono text-[11px] text-[#004B87]">{l.category}</td>
                  <td data-label="Aksi" className="px-3 py-2.5 font-semibold text-[#102A43] whitespace-nowrap">{l.action}</td>
                  <td data-label="Deskripsi" className="px-4 py-2.5 text-slate-600">{l.description}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

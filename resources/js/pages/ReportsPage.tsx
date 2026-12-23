import React from 'react';
import { Download, Printer } from 'lucide-react';
import { PIM_LOGO_URL } from '../data/constants.ts';
import { usePimStore } from '../store/usePimStore.tsx';
import { exportFullReportWorkbook } from '../utils/excelHelper.ts';

export const ReportsPage: React.FC = () => {
  const {
    state,
    activeEvent,
    activePrizes,
    permissions,
    notify,
  } = usePimStore();

  const participants = state.participants.filter((p) => p.eventId === activeEvent.id);
  const results = state.drawResults.filter((r) => r.eventId === activeEvent.id);
  const confirmed = results.filter((r) => r.status === 'CONFIRMED');

  const handleFullExport = () => {
    exportFullReportWorkbook({
      eventName: activeEvent.name,
      participants,
      prizes: activePrizes,
      results,
      logs: state.activityLogs,
      includeCardNumber: permissions.exportCardNumber,
    });
    notify('Laporan lengkap Excel diunduh', 'Berisi sheet Rekap Hadiah, Pemenang, Peserta, dan Audit Log.', 'success');
  };

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#102A43]">Laporan Acara</h1>
          <p className="mt-0.5 text-sm text-slate-600">
            Ringkasan resmi siap cetak (PDF) dan ekspor Excel multi-sheet untuk panitia &amp; manajemen PT Pupuk Iskandar Muda.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-[#102A43] hover:bg-slate-50"
          >
            <Printer className="h-4 w-4" />
            <span>Cetak / PDF</span>
          </button>
          <button
            type="button"
            onClick={handleFullExport}
            className="flex items-center gap-1.5 rounded-lg bg-[#004B87] px-4 py-2 text-xs font-semibold text-white hover:bg-[#003968]"
          >
            <Download className="h-4 w-4" />
            <span>Export Workbook Excel</span>
          </button>
        </div>
      </div>

      {/* Formal Printable Corporate Report */}
      <div className="rounded-xl border border-slate-200 bg-white p-8 space-y-8">
        {/* Letterhead */}
        <div className="flex items-center justify-between gap-4 border-b-2 border-[#004B87] pb-5">
          <div className="flex items-center gap-4">
            <img src={PIM_LOGO_URL} alt="Logo PT PIM" className="h-16 w-16 object-contain" />
            <div>
              <div className="text-xs font-bold tracking-widest text-[#004B87] uppercase">
                PT Pupuk Iskandar Muda
              </div>
              <h2 className="text-xl font-bold text-[#102A43]">
                Laporan Pelaksanaan Lucky Draw
              </h2>
              <div className="text-sm text-slate-600">{activeEvent.name} · {activeEvent.date}</div>
            </div>
          </div>
          <div className="text-right text-xs text-slate-500">
            <div>Dicetak pada:</div>
            <div className="font-mono font-medium text-[#102A43]">
              {new Date().toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' })} WIB
            </div>
          </div>
        </div>

        {/* Summary Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 border-b border-slate-200 pb-6">
          <div>
            <div className="text-xs text-slate-500">Total Peserta</div>
            <div className="font-mono text-2xl font-bold text-[#102A43] tabular-nums">{participants.length}</div>
          </div>
          <div>
            <div className="text-xs text-slate-500">TKO / TKNO / Magang</div>
            <div className="font-mono text-2xl font-bold text-[#102A43] tabular-nums">
              {participants.filter((p) => p.category === 'TKO').length} /{' '}
              {participants.filter((p) => p.category === 'TKNO').length} /{' '}
              {participants.filter((p) => p.category === 'MAGANG').length}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Total Hadiah</div>
            <div className="font-mono text-2xl font-bold text-[#102A43] tabular-nums">
              {activePrizes.reduce((a, b) => a + b.quota, 0)}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Pemenang Sah</div>
            <div className="font-mono text-2xl font-bold text-[#004B87] tabular-nums">{confirmed.length}</div>
          </div>
        </div>

        {/* Prize Quota Table */}
        <div>
          <h3 className="text-sm font-bold text-[#102A43] mb-3">Rekapitulasi Kategori Hadiah</h3>
          <table className="table-cards w-full text-left text-xs border border-slate-200">
            <thead className="bg-[#004B87] text-white">
              <tr>
                <th className="px-3 py-2">Urutan</th>
                <th className="px-3 py-2">Tingkatan</th>
                <th className="px-3 py-2">Nama Hadiah</th>
                <th className="px-3 py-2 text-right">Kuota</th>
                <th className="px-3 py-2 text-right">Terkonfirmasi</th>
                <th className="px-3 py-2 text-right">Sisa</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {activePrizes.map((p) => {
                const c = results.filter((r) => r.prizeId === p.id && r.status === 'CONFIRMED').length;
                const pend = results.filter((r) => r.prizeId === p.id && r.status === 'PENDING').length;
                return (
                  <tr key={p.id}>
                    <td data-label="Urutan" className="px-3 py-2 font-mono">{p.order}</td>
                    <td data-label="Tingkatan" className="px-3 py-2 font-medium">{p.tierName}</td>
                    <td data-label="Nama Hadiah" className="px-3 py-2">{p.productName}</td>
                    <td data-label="Kuota" className="px-3 py-2 text-right font-mono tabular-nums">{p.quota}</td>
                    <td data-label="Terkonfirmasi" className="px-3 py-2 text-right font-mono tabular-nums">{c}</td>
                    <td data-label="Sisa" className="px-3 py-2 text-right font-mono tabular-nums">{Math.max(0, p.quota - c - pend)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Confirmed Winners Table */}
        <div>
          <h3 className="text-sm font-bold text-[#102A43] mb-3">Daftar Pemenang Terkonfirmasi</h3>
          {confirmed.length === 0 ? (
            <div className="rounded border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
              Belum ada pemenang terkonfirmasi.
            </div>
          ) : (
            <table className="table-cards w-full text-left text-xs border border-slate-200">
              <thead className="bg-slate-100 text-[#102A43]">
                <tr>
                  <th className="px-3 py-2">No</th>
                  <th className="px-3 py-2">Hadiah</th>
                  <th className="px-3 py-2">Nama</th>
                  <th className="px-3 py-2">Badge</th>
                  <th className="px-3 py-2">Unit Kerja</th>
                  <th className="px-3 py-2">Kategori</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {confirmed.map((r, i) => (
                  <tr key={r.id}>
                    <td data-label="No" className="px-3 py-2 font-mono">{i + 1}</td>
                    <td data-label="Hadiah" className="px-3 py-2">{r.prizeTierName} — {r.prizeProductName}</td>
                    <td data-label="Nama" className="px-3 py-2 font-semibold">{r.participantName}</td>
                    <td data-label="Badge" className="px-3 py-2 font-mono">{r.participantBadge}</td>
                    <td data-label="Unit Kerja" className="px-3 py-2">{r.participantUnit}</td>
                    <td data-label="Kategori" className="px-3 py-2">{r.participantCategory}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* Signature Blocks */}
        <div className="grid grid-cols-2 gap-12 pt-8 text-center text-xs text-slate-600">
          <div>
            <div>Disusun oleh Panitia Pelaksana,</div>
            <div className="mt-16 border-t border-slate-400 pt-1.5 font-semibold text-[#102A43]">
              Ketua Panitia Acara
            </div>
          </div>
          <div>
            <div>Mengetahui &amp; Menyetujui,</div>
            <div className="mt-16 border-t border-slate-400 pt-1.5 font-semibold text-[#102A43]">
              VP SDM &amp; Umum PT PIM
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

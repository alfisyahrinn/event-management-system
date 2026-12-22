import React, { useMemo, useRef, useState } from 'react';
import { Award, ChevronDown, Download, FileSpreadsheet, FileText, Printer, Search } from 'lucide-react';
import { PIM_LOGO_URL } from '../data/constants.ts';
import { usePimStore } from '../store/usePimStore.tsx';
import { exportWinnersByCategoryExcel } from '../utils/excelHelper.ts';
import { exportWinnersByCategoryPdf } from '../utils/pdfHelper.ts';

export const WinnersPage: React.FC = () => {
  const { state, activeEvent, activePrizes, notify } = usePimStore();

  const [search, setSearch] = useState('');
  const [prizeFilter, setPrizeFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'CONFIRMED' | 'PENDING' | 'CANCELLED'>('ALL');
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [exportFormat, setExportFormat] = useState<'PDF' | 'EXCEL'>('PDF');
  const [exportingPdf, setExportingPdf] = useState(false);
  const exportMenuRef = useRef<HTMLDivElement>(null);

  const eventResults = useMemo(() => {
    const pendingId = state.stageState.pendingWinnerResultId;
    return state.drawResults
      .filter((r) => r.eventId === activeEvent.id && r.id !== pendingId)
      .sort((a, b) => a.drawOrder - b.drawOrder);
  }, [state.drawResults, state.stageState.pendingWinnerResultId, activeEvent.id]);

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return eventResults.filter((r) => {
      if (q) {
        const hit =
          r.participantName.toLowerCase().includes(q) ||
          r.participantBadge.toLowerCase().includes(q) ||
          r.participantUnit.toLowerCase().includes(q) ||
          r.prizeProductName.toLowerCase().includes(q);
        if (!hit) return false;
      }
      if (prizeFilter !== 'ALL' && r.prizeId !== prizeFilter) return false;
      if (statusFilter === 'CONFIRMED' && r.status !== 'CONFIRMED') return false;
      if (statusFilter === 'PENDING' && r.status !== 'PENDING') return false;
      if (statusFilter === 'CANCELLED' && r.status !== 'DISQUALIFIED' && r.status !== 'CANCELLED_RETURNED') {
        return false;
      }
      return true;
    });
  }, [eventResults, search, prizeFilter, statusFilter]);

  const sortedPrizes = useMemo(
    () =>
      [...activePrizes].sort((a, b) => {
        if (a.isGrandPrize !== b.isGrandPrize) return a.isGrandPrize ? -1 : 1;
        return a.order - b.order;
      }),
    [activePrizes],
  );

  // Groups used for official print view (kop surat per kategori + blok TTD offline)
  const printGroups = useMemo(() => {
    const targetList = prizeFilter === 'ALL' ? sortedPrizes : sortedPrizes.filter((p) => p.id === prizeFilter);
    return targetList
      .map((prize) => ({
        prize,
        winners: eventResults
          .filter((r) => r.prizeId === prize.id && (r.status === 'CONFIRMED' || r.status === 'PENDING'))
          .sort((a, b) => a.slotIndex - b.slotIndex),
      }))
      .filter((g) => g.winners.length > 0);
  }, [sortedPrizes, prizeFilter, eventResults]);

  const printDateLabel = new Date().toLocaleDateString('id-ID', {
    timeZone: 'Asia/Jakarta',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  const handleExportCategory = async (
    targetPrizeId?: string,
    label?: string,
    format: 'PDF' | 'EXCEL' = exportFormat,
  ) => {
    setExportMenuOpen(false);
    if (format === 'PDF') {
      setExportingPdf(true);
      try {
        const ok = await exportWinnersByCategoryPdf({
          eventName: activeEvent.name,
          eventYear: activeEvent.year,
          prizes: sortedPrizes,
          results: eventResults,
          targetPrizeId,
        });
        if (!ok) {
          notify('Belum ada pemenang untuk diekspor', label || 'Pastikan kategori sudah memiliki pemenang.', 'warning');
          return;
        }
        notify(
          'Export PDF resmi selesai',
          label ? `${label} (berkop surat & siap TTD offline)` : 'Seluruh kategori berkop surat siap cetak & TTD offline.',
          'success',
        );
      } finally {
        setExportingPdf(false);
      }
      return;
    }

    const ok = exportWinnersByCategoryExcel({
      eventName: activeEvent.name,
      eventYear: activeEvent.year,
      prizes: sortedPrizes,
      results: eventResults,
      targetPrizeId,
    });
    if (!ok) {
      notify('Belum ada pemenang untuk diekspor', label || 'Pastikan kategori sudah memiliki pemenang.', 'warning');
      return;
    }
    notify(
      'Export Excel resmi selesai',
      label ? `${label} (siap cetak & TTD offline)` : 'Seluruh kategori berkop surat siap cetak & TTD offline.',
      'success',
    );
  };

  return (
    <div className="space-y-5">
      {/* Screen Header */}
      <div className="no-print flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#102A43]">Daftar Pemenang Resmi</h1>
          <p className="mt-0.5 text-sm text-slate-600 tabular-nums">
            {rows.length} catatan pemenang untuk {activeEvent.name}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
          >
            <Printer className="h-3.5 w-3.5" />
            <span>Cetak Resmi</span>
          </button>

          {/* Export PDF / Excel Per Kategori Dropdown */}
          <div ref={exportMenuRef} className="relative">
            <button
              type="button"
              disabled={exportingPdf}
              onClick={() => setExportMenuOpen((v) => !v)}
              className="flex items-center gap-1.5 rounded-lg bg-[#004B87] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#003968] disabled:opacity-60 transition-colors"
            >
              <Download className="h-3.5 w-3.5" />
              <span>{exportingPdf ? 'Menyiapkan PDF...' : 'Export PDF / Excel'}</span>
              <ChevronDown className="h-3.5 w-3.5 opacity-80" />
            </button>

            {exportMenuOpen && (
              <>
                <div className="fixed inset-0 z-30" onClick={() => setExportMenuOpen(false)} />
                <div className="absolute right-0 z-40 mt-2 w-80 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
                  <div className="border-b border-slate-100 bg-[#F8FAFD] p-2.5 space-y-2">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 px-1">
                      Pilih Format Dokumen (Kop Surat &amp; TTD Offline)
                    </div>
                    <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-200/70 p-1">
                      <button
                        type="button"
                        onClick={() => setExportFormat('PDF')}
                        className={`flex items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-bold transition-all ${
                          exportFormat === 'PDF'
                            ? 'bg-white text-red-700 shadow-sm'
                            : 'text-slate-600 hover:text-[#102A43]'
                        }`}
                      >
                        <FileText className="h-3.5 w-3.5" />
                        <span>PDF</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setExportFormat('EXCEL')}
                        className={`flex items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-bold transition-all ${
                          exportFormat === 'EXCEL'
                            ? 'bg-white text-emerald-700 shadow-sm'
                            : 'text-slate-600 hover:text-[#102A43]'
                        }`}
                      >
                        <FileSpreadsheet className="h-3.5 w-3.5" />
                        <span>Excel</span>
                      </button>
                    </div>
                  </div>
                  <div className="max-h-72 overflow-y-auto py-1">
                    <button
                      type="button"
                      onClick={() => void handleExportCategory(undefined, 'Semua Kategori', exportFormat)}
                      className="flex w-full items-center justify-between px-3.5 py-2.5 text-left text-xs font-semibold text-[#004B87] hover:bg-blue-50 transition-colors"
                    >
                      <span>Semua Kategori ({exportFormat})</span>
                      <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                        {printGroups.length} kat
                      </span>
                    </button>

                    <div className="my-1 border-t border-slate-100" />

                    {sortedPrizes.map((p) => {
                      const count = eventResults.filter(
                        (r) => r.prizeId === p.id && (r.status === 'CONFIRMED' || r.status === 'PENDING'),
                      ).length;
                      return (
                        <button
                          key={p.id}
                          type="button"
                          disabled={count === 0}
                          onClick={() => void handleExportCategory(p.id, `${p.tierName} — ${p.productName}`, exportFormat)}
                          className="flex w-full items-center justify-between gap-2 px-3.5 py-2 text-left text-xs text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                        >
                          <div className="min-w-0">
                            <div className="font-semibold text-[#102A43] truncate">
                              {p.isGrandPrize ? '★ ' : ''}
                              {p.tierName} — {p.productName}
                            </div>
                          </div>
                          <span className="shrink-0 font-mono text-[11px] font-semibold text-slate-500 tabular-nums">
                            {count}/{p.quota}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="no-print grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama, badge, unit, hadiah..."
            className="w-full rounded-lg border border-slate-200 bg-[#F8FAFD] py-2 pl-9 pr-3 text-sm focus:border-[#0068AC] focus:outline-none"
          />
        </div>
        <select
          value={prizeFilter}
          onChange={(e) => setPrizeFilter(e.target.value)}
          className="rounded-lg border border-slate-200 bg-[#F8FAFD] px-3 py-2 text-sm focus:border-[#0068AC] focus:outline-none"
        >
          <option value="ALL">Semua Kategori Hadiah</option>
          {sortedPrizes.map((p) => (
            <option key={p.id} value={p.id}>
              {p.isGrandPrize ? '★ ' : ''}
              {p.tierName} — {p.productName}
            </option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
          className="rounded-lg border border-slate-200 bg-[#F8FAFD] px-3 py-2 text-sm focus:border-[#0068AC] focus:outline-none"
        >
          <option value="ALL">Semua Status</option>
          <option value="CONFIRMED">Terkonfirmasi</option>
          <option value="PENDING">Menunggu Konfirmasi</option>
          <option value="CANCELLED">Dibatalkan / Gugur</option>
        </select>
      </div>

      {/* Screen Table (Tanpa Kolom Pengambilan & Aksi) */}
      <div className="no-print rounded-xl border border-slate-200 bg-white overflow-hidden">
        {rows.length === 0 ? (
          <div className="py-16 text-center">
            <Award className="mx-auto h-9 w-9 text-slate-300" />
            <div className="mt-2 text-sm font-medium text-[#102A43]">Belum ada pemenang resmi</div>
            <p className="mt-1 text-xs text-slate-500">Jalankan pengundian melalui Lucky Draw Control Center.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-[#F8FAFD] text-xs font-medium text-slate-600">
                <tr>
                  <th className="px-4 py-3 w-14">No</th>
                  <th className="px-3 py-3">Pemenang (Badge - Nama)</th>
                  <th className="px-3 py-3">Unit Kerja</th>
                  <th className="px-3 py-3">Hadiah</th>
                  <th className="px-3 py-3">Waktu WIB</th>
                  <th className="px-4 py-3 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((r, i) => (
                  <tr
                    key={r.id}
                    className={`transition-colors hover:bg-[#F3F7FC]/80 ${
                      r.status === 'DISQUALIFIED' || r.status === 'CANCELLED_RETURNED' ? 'opacity-60' : ''
                    }`}
                  >
                    <td className="px-4 py-3 font-mono text-xs font-semibold text-slate-400 tabular-nums">
                      {String(i + 1).padStart(2, '0')}
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex items-center gap-2">
                        <span
                          className={`h-2 w-2 rounded-full shrink-0 ${
                            r.status === 'CONFIRMED'
                              ? 'bg-emerald-500'
                              : r.status === 'PENDING'
                              ? 'bg-amber-400'
                              : 'bg-slate-300'
                          }`}
                        />
                        <div className="text-sm leading-snug">
                          <span className="font-mono font-bold text-[#004B87] tabular-nums">
                            {r.participantBadge}
                          </span>
                          <span className="mx-1.5 text-slate-300 font-normal">-</span>
                          <span className="font-semibold text-[#102A43]">{r.participantName}</span>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3 text-xs text-slate-600">{r.participantUnit}</td>
                    <td className="px-3 py-3 text-xs">
                      <div className="font-semibold text-[#102A43]">{r.prizeTierName}</div>
                      <div className="text-slate-500">{r.prizeProductName}</div>
                    </td>
                    <td className="px-3 py-2.5 font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap">
                      {new Date(r.drawnAt).toLocaleTimeString('id-ID', {
                        timeZone: 'Asia/Jakarta',
                        hour: '2-digit',
                        minute: '2-digit',
                        second: '2-digit',
                      })}
                    </td>
                    <td className="px-4 py-2.5 text-right text-xs font-semibold whitespace-nowrap">
                      {r.status === 'CONFIRMED' ? (
                        <span className="text-emerald-700">Terkonfirmasi</span>
                      ) : r.status === 'PENDING' ? (
                        <span className="text-orange-600">Pending</span>
                      ) : r.status === 'DISQUALIFIED' ? (
                        <span className="text-red-600">Gugur</span>
                      ) : (
                        <span className="text-slate-500">Batal</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Official Letterhead Print View (Kop Surat + Tabel per Kategori + Blok TTD Offline) */}
      <div className="hidden print:block text-[#102A43]">
        {printGroups.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">Belum ada pemenang untuk dicetak.</div>
        ) : (
          printGroups.map(({ prize, winners }, gIdx) => (
            <section
              key={prize.id}
              className={`bg-white ${gIdx < printGroups.length - 1 ? 'break-after-page mb-8' : ''}`}
            >
              {/* Kop Surat */}
              <div className="h-1.5 w-full bg-[#004B87] mb-3" />
              <div className="flex items-center gap-4 border-b-4 border-double border-[#004B87] pb-3">
                <img src={PIM_LOGO_URL} alt="Logo PT PIM" className="h-16 w-16 object-contain shrink-0" />
                <div className="flex-1 text-center pr-16">
                  <div className="text-lg font-extrabold tracking-wide text-[#004B87]">
                    PT PUPUK ISKANDAR MUDA
                  </div>
                  <div className="text-xs font-bold text-[#102A43] uppercase">
                    Panitia Pelaksana {activeEvent.name}
                  </div>
                  <div className="text-[10px] text-slate-600 mt-0.5">
                    Jl. Medan - Banda Aceh, Krueng Geukueh, Dewantara, Aceh Utara 24354 • Tahun {activeEvent.year}
                  </div>
                </div>
              </div>

              {/* Judul Dokumen */}
              <div className="text-center mt-5 mb-4">
                <div className="text-sm font-bold underline tracking-wide uppercase">
                  Daftar Pemenang Lucky Draw
                </div>
                <div className="text-xs text-slate-700 mt-0.5">
                  {prize.isGrandPrize ? '★ GRAND DOOR PRIZE ★ — ' : ''}Kategori:{' '}
                  <strong>
                    {prize.tierName} — {prize.productName}
                  </strong>
                </div>
              </div>

              {/* Info Ringkas */}
              <div className="grid grid-cols-2 gap-x-8 gap-y-1 text-[11px] mb-3">
                <div>
                  <span className="font-semibold">Nama Acara:</span> {activeEvent.name}
                </div>
                <div className="text-right">
                  <span className="font-semibold">Kuota:</span> {winners.length} / {prize.quota} Pemenang
                </div>
                <div>
                  <span className="font-semibold">Kategori Hadiah:</span> {prize.tierName} — {prize.productName}
                </div>
                <div className="text-right">
                  <span className="font-semibold">Tanggal Cetak:</span> {printDateLabel}
                </div>
              </div>

              {/* Tabel Resmi dengan Kolom Tanda Tangan */}
              <table className="w-full border-collapse text-[11px]">
                <thead>
                  <tr className="bg-[#004B87] text-white">
                    <th className="border border-[#003561] px-2 py-2 w-10 text-center">No</th>
                    <th className="border border-[#003561] px-2 py-2 w-24 text-center">No. Badge</th>
                    <th className="border border-[#003561] px-2.5 py-2 text-left">Nama Lengkap</th>
                    <th className="border border-[#003561] px-2 py-2 text-left">Unit Kerja</th>
                    <th className="border border-[#003561] px-2 py-2 w-16 text-center">Kategori</th>
                    <th className="border border-[#003561] px-2 py-2 w-24 text-center">Waktu Undi</th>
                    <th className="border border-[#003561] px-2 py-2 w-28 text-center">Status</th>
                    <th className="border border-[#003561] px-2 py-2 w-36 text-center">Tanda Tangan</th>
                  </tr>
                </thead>
                <tbody>
                  {winners.map((r, idx) => (
                    <tr key={r.id}>
                      <td className="border border-slate-700 px-2 py-2 text-center tabular-nums">{idx + 1}</td>
                      <td className="border border-slate-700 px-2 py-2 text-center font-mono font-bold tabular-nums">
                        {r.participantBadge}
                      </td>
                      <td className="border border-slate-700 px-2.5 py-2 font-semibold">{r.participantName}</td>
                      <td className="border border-slate-700 px-2 py-2">{r.participantUnit}</td>
                      <td className="border border-slate-700 px-2 py-2 text-center">{r.participantCategory}</td>
                      <td className="border border-slate-700 px-2 py-2 text-center font-mono tabular-nums">
                        {new Date(r.drawnAt).toLocaleTimeString('id-ID', {
                          timeZone: 'Asia/Jakarta',
                          hour: '2-digit',
                          minute: '2-digit',
                          second: '2-digit',
                        })}{' '}
                        WIB
                      </td>
                      <td className="border border-slate-700 px-2 py-2 text-center">
                        {r.status === 'CONFIRMED' ? 'Terkonfirmasi' : 'Pending'}
                      </td>
                      <td className="border border-slate-700 px-2 py-4 align-bottom text-[9px] text-slate-400">
                        {idx + 1}. ........................
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <p className="mt-3 text-[10px] italic text-slate-600">
                Demikian daftar pemenang kategori ini dibuat dengan sebenarnya untuk dipergunakan sebagaimana mestinya. Penandatanganan dilakukan secara offline setelah dokumen dicetak.
              </p>

              {/* Blok TTD Offline */}
              <div className="mt-6 text-[11px]">
                <div className="text-right mb-3">Krueng Geukueh, {printDateLabel}</div>
                <div className="grid grid-cols-3 gap-6 text-center">
                  <div>
                    <div className="font-semibold">Mengetahui,</div>
                    <div className="font-semibold">Ketua Panitia</div>
                    <div className="mt-16 border-t border-slate-700 pt-1 mx-4 text-slate-700">
                      (__________________)
                    </div>
                    <div className="text-[9px] text-slate-500 text-left mx-4 mt-0.5">No. Badge:</div>
                  </div>
                  <div>
                    <div className="font-semibold">Saksi,</div>
                    <div className="font-semibold">Perwakilan Manajemen</div>
                    <div className="mt-16 border-t border-slate-700 pt-1 mx-4 text-slate-700">
                      (__________________)
                    </div>
                    <div className="text-[9px] text-slate-500 text-left mx-4 mt-0.5">No. Badge:</div>
                  </div>
                  <div>
                    <div className="font-semibold">Dibuat Oleh,</div>
                    <div className="font-semibold">Sekretaris / Operator</div>
                    <div className="mt-16 border-t border-slate-700 pt-1 mx-4 text-slate-700">
                      (__________________)
                    </div>
                    <div className="text-[9px] text-slate-500 text-left mx-4 mt-0.5">No. Badge:</div>
                  </div>
                </div>
              </div>
            </section>
          ))
        )}
      </div>
    </div>
  );
};

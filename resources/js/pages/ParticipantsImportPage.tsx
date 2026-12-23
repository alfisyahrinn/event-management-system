import { withBase } from '../lib/http.ts';
import React, { useMemo, useRef, useState } from 'react';
import { Link } from '@inertiajs/react';
import { ArrowLeft, CheckCircle2, Download, FileSpreadsheet, Upload } from 'lucide-react';
import { usePimStore } from '../store/usePimStore.tsx';
import type { ParticipantCategory } from '../types/index.ts';
import {
  downloadImportErrorReport,
  downloadParticipantTemplate,
  guessColumnMapping,
  parseParticipantSpreadsheet,
  validateImportRows,
} from '../utils/excelHelper.ts';

export const ParticipantsImportPage: React.FC = () => {
  const { state, activeEvent, importParticipantsBatch, notify } = usePimStore();
  const fileRef = useRef<HTMLInputElement>(null);

  const [dragOver, setDragOver] = useState(false);
  const [fileName, setFileName] = useState('');
  const [headers, setHeaders] = useState<string[]>([]);
  const [rawRows, setRawRows] = useState<Record<string, string>[]>([]);
  const [mapping, setMapping] = useState({
    no: '',
    name: '',
    badge: '',
    unitKerja: '',
    cardNumber: '',
    category: '',
    eligible: '',
  });
  const [strategy, setStrategy] = useState<'SKIP' | 'UPDATE'>('SKIP');
  const [progress, setProgress] = useState<number | null>(null);
  const [summary, setSummary] = useState<{ inserted: number; updated: number; skipped: number } | null>(null);

  const existing = useMemo(
    () => state.participants.filter((p) => p.eventId === activeEvent.id),
    [state.participants, activeEvent.id],
  );

  const validated = useMemo(() => {
    if (rawRows.length === 0) return [];
    return validateImportRows(rawRows, mapping, existing);
  }, [rawRows, mapping, existing]);

  const stats = useMemo(() => {
    return {
      total: validated.length,
      validNew: validated.filter((r) => r.status === 'VALID_NEW').length,
      duplicates: validated.filter((r) => r.status === 'DUPLICATE_EXISTING').length,
      invalid: validated.filter((r) => r.status === 'INVALID').length,
    };
  }, [validated]);

  const handleFile = async (file: File) => {
    setSummary(null);
    setProgress(null);
    const ext = file.name.split('.').pop()?.toLowerCase();
    if (ext !== 'xlsx' && ext !== 'xls' && ext !== 'csv') {
      notify('Format tidak didukung', 'Gunakan file .xlsx atau .csv.', 'error');
      return;
    }
    try {
      const buf = await file.arrayBuffer();
      const { headers: h, rows } = parseParticipantSpreadsheet(buf);
      if (rows.length === 0) {
        notify('File kosong', 'Tidak ditemukan baris data di dalam file.', 'warning');
        return;
      }
      setFileName(file.name);
      setHeaders(h);
      setRawRows(rows);
      setMapping(guessColumnMapping(h));
      notify('File berhasil dibaca', `${rows.length} baris siap divalidasi.`, 'success');
    } catch {
      notify('Gagal membaca file', 'Pastikan file Excel/CSV tidak rusak.', 'error');
    }
  };

  const handleConfirmImport = () => {
    const usable = validated.filter((r) => r.status !== 'INVALID');
    if (usable.length === 0) {
      notify('Tidak ada data valid untuk diimpor', undefined, 'warning');
      return;
    }
    setProgress(25);
    window.setTimeout(() => setProgress(70), 180);
    window.setTimeout(async () => {
      const res = await importParticipantsBatch(
        usable.map((r) => ({
          name: r.name,
          badge: r.badge,
          unitKerja: r.unitKerja,
          cardNumber: r.cardNumber,
          category: r.category as ParticipantCategory,
          eligible: r.eligible,
        })),
        strategy,
      );
      setProgress(res.ok ? 100 : 0);
      // the store already showed the "import selesai" / error toast
      if (res.ok) setSummary(res);
    }, 420);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <Link
            href={withBase('/participants')}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0068AC] hover:text-[#004B87] mb-2"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Kembali ke Data Peserta
          </Link>
          <h1 className="text-2xl font-bold tracking-tight text-[#102A43]">Import Excel Peserta</h1>
          <p className="mt-0.5 text-sm text-slate-600">
            Unggah file XLSX atau CSV. Angka nol di depan pada Badge dan Card Number dipertahankan otomatis sebagai teks.
          </p>
        </div>
        <button
          type="button"
          onClick={downloadParticipantTemplate}
          className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-[#102A43] hover:bg-slate-50 whitespace-nowrap"
        >
          <Download className="h-4 w-4 text-[#0068AC]" />
          Download Template Excel
        </button>
      </div>

      {/* Dropzone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          const f = e.dataTransfer.files?.[0];
          if (f) handleFile(f);
        }}
        onClick={() => fileRef.current?.click()}
        className={`cursor-pointer rounded-xl border-2 border-dashed p-10 text-center transition-colors ${
          dragOver
            ? 'border-[#0068AC] bg-blue-50'
            : 'border-slate-300 bg-white hover:border-[#0068AC]/60 hover:bg-slate-50/70'
        }`}
      >
        <input
          ref={fileRef}
          type="file"
          accept=".xlsx,.xls,.csv"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) handleFile(f);
          }}
        />
        <FileSpreadsheet className="mx-auto h-10 w-10 text-[#0068AC]" />
        <div className="mt-3 text-sm font-semibold text-[#102A43]">
          {fileName ? `File dimuat: ${fileName}` : 'Seret & lepas file Excel (.xlsx / .csv) di sini'}
        </div>
        <p className="mt-1 text-xs text-slate-500">
          Atau klik untuk memilih file dari komputer Anda. Kolom wajib: Nama, Badge, Unit Kerja, Kategori (TKO/TKNO/Magang). Kolom Eligible (Ya/Tidak) opsional; kosong dianggap Ya.
        </p>
      </div>

      {headers.length > 0 && (
        <>
          {/* Column Mapping */}
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="text-sm font-semibold text-[#102A43] mb-3">Pemetaan Kolom Otomatis</h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-3">
              {(
                [
                  ['no', 'No'],
                  ['name', 'Nama *'],
                  ['badge', 'Badge *'],
                  ['unitKerja', 'Unit Kerja *'],
                  ['cardNumber', 'Card Number'],
                  ['category', 'Kategori *'],
                  ['eligible', 'Eligible (Ya/Tidak)'],
                ] as const
              ).map(([key, label]) => (
                <div key={key}>
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">{label}</label>
                  <select
                    value={mapping[key]}
                    onChange={(e) => setMapping((m) => ({ ...m, [key]: e.target.value }))}
                    className="w-full rounded-lg border border-slate-200 bg-[#F8FAFD] px-2.5 py-1.5 text-xs focus:border-[#0068AC] focus:outline-none"
                  >
                    <option value="">— Tidak ada —</option>
                    {headers.map((h) => (
                      <option key={h} value={h}>
                        {h}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
          </div>

          {/* Stats & Strategy */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs text-slate-500">Total Baris</div>
              <div className="mt-1 font-mono text-2xl font-bold text-[#102A43] tabular-nums">{stats.total}</div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs text-slate-500">Data Baru Valid</div>
              <div className="mt-1 font-mono text-2xl font-bold text-emerald-700 tabular-nums">{stats.validNew}</div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs text-slate-500">Badge Sudah Ada</div>
              <div className="mt-1 font-mono text-2xl font-bold text-amber-600 tabular-nums">{stats.duplicates}</div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs text-slate-500">Tidak Valid</div>
              <div className="mt-1 font-mono text-2xl font-bold text-red-600 tabular-nums">{stats.invalid}</div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            <div className="flex flex-wrap items-center gap-4 text-xs">
              <span className="font-semibold text-[#102A43]">Jika ditemukan badge duplikat:</span>
              <label className="flex items-center gap-1.5 text-slate-700">
                <input
                  type="radio"
                  name="dupStrategy"
                  checked={strategy === 'SKIP'}
                  onChange={() => setStrategy('SKIP')}
                />
                Lewati data duplikat
              </label>
              <label className="flex items-center gap-1.5 text-slate-700">
                <input
                  type="radio"
                  name="dupStrategy"
                  checked={strategy === 'UPDATE'}
                  onChange={() => setStrategy('UPDATE')}
                />
                Perbarui data yang ada (tidak mengubah status menang)
              </label>
            </div>

            <div className="flex items-center gap-2">
              {stats.invalid > 0 && (
                <button
                  type="button"
                  onClick={() => downloadImportErrorReport(validated)}
                  className="flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700 hover:bg-red-100 whitespace-nowrap"
                >
                  <Download className="h-3.5 w-3.5" />
                  Laporan Kesalahan
                </button>
              )}
              <button
                type="button"
                onClick={handleConfirmImport}
                disabled={stats.validNew + (strategy === 'UPDATE' ? stats.duplicates : 0) === 0}
                className="flex items-center gap-2 rounded-lg bg-[#004B87] px-4 py-2 text-xs font-semibold text-white hover:bg-[#003968] disabled:opacity-45 whitespace-nowrap"
              >
                <Upload className="h-3.5 w-3.5" />
                Konfirmasi Import
              </button>
            </div>
          </div>

          {progress !== null && (
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="flex items-center justify-between text-xs mb-2">
                <span className="font-medium text-[#102A43]">Progress Import</span>
                <span className="font-mono font-semibold tabular-nums">{progress}%</span>
              </div>
              <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                <div
                  className="h-full bg-[#0068AC] transition-all duration-300"
                  style={{ width: `${progress}%` }}
                />
              </div>
              {summary && (
                <div className="mt-3 flex items-center gap-2 text-xs font-medium text-emerald-700">
                  <CheckCircle2 className="h-4 w-4" />
                  <span>
                    Import berhasil: {summary.inserted} peserta baru, {summary.updated} diperbarui, {summary.skipped} dilewati.
                  </span>
                </div>
              )}
            </div>
          )}

          {/* Preview Table */}
          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="border-b border-slate-200 px-5 py-3 text-xs font-semibold text-[#102A43]">
              Preview Data (maks. 25 baris pertama)
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-[#F8FAFD] text-slate-600">
                  <tr>
                    <th className="px-3 py-2.5">Baris</th>
                    <th className="px-3 py-2.5">Nama</th>
                    <th className="px-3 py-2.5">Badge</th>
                    <th className="px-3 py-2.5">Unit Kerja</th>
                    <th className="px-3 py-2.5">Card Number</th>
                    <th className="px-3 py-2.5">Kategori</th>
                    <th className="px-3 py-2.5">Validasi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {validated.slice(0, 25).map((r) => (
                    <tr key={r.rowNumber} className={r.status === 'INVALID' ? 'bg-red-50/40' : ''}>
                      <td className="px-3 py-2 font-mono text-slate-500 tabular-nums">{r.rowNumber}</td>
                      <td className="px-3 py-2 font-medium text-[#102A43]">{r.name || '—'}</td>
                      <td className="px-3 py-2 font-mono">{r.badge || '—'}</td>
                      <td className="px-3 py-2 text-slate-600">{r.unitKerja || '—'}</td>
                      <td className="px-3 py-2 font-mono text-slate-500">{r.cardNumber || '—'}</td>
                      <td className="px-3 py-2 font-semibold">{r.category || '—'}</td>
                      <td className="px-3 py-2">
                        {r.status === 'VALID_NEW' ? (
                          <span className="text-emerald-700 font-medium">Valid (Baru)</span>
                        ) : r.status === 'DUPLICATE_EXISTING' ? (
                          <span className="text-amber-700 font-medium">Sudah terdaftar</span>
                        ) : (
                          <span className="text-red-700 font-medium">{r.errors.join('; ')}</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

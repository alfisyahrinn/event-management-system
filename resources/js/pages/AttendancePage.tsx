import { withBase } from '../lib/http.ts';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Maximize2,
  Minimize2,
  MonitorPlay,
  ScanLine,
  Search,
  Trash2,
  XCircle,
} from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog.tsx';
import { PIM_LOGO_URL } from '../data/constants.ts';
import { usePimStore, type RfidScanResult } from '../store/usePimStore.tsx';
import { audioManager } from '../utils/audioManager.ts';

type AttendanceTab = 'SCAN' | 'MERCHANDISE';

export const AttendancePage: React.FC = () => {
  const { state, activeEvent, permissions, scanRfidCard, confirmHatDistribution, deleteAttendance } = usePimStore();
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; name: string } | null>(null);
  const [tab, setTab] = useState<AttendanceTab>('SCAN');
  const [cardInput, setCardInput] = useState('');
  const [lastResult, setLastResult] = useState<RfidScanResult | null>(null);
  const [search, setSearch] = useState('');
  const [hatFilter, setHatFilter] = useState<'ALL' | 'PENDING' | 'DONE'>('ALL');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const scanRef = useRef<(card: string) => void>(() => {});
  // Is the desk able to hear the reader? (window active, and nobody typing in another field)
  const [windowActive, setWindowActive] = useState(() => document.hasFocus());
  const [otherFieldFocused, setOtherFieldFocused] = useState(false);

  // A USB reader types the number very fast and ends with Enter. Catch that anywhere on the page, so a missed click on
  // the input costs nothing. Human typing is too slow (gap > 120 ms) and typing inside other fields is left alone.
  useEffect(() => {
    if (tab !== 'SCAN') return undefined;
    let buffer = '';
    let last = 0;

    const isField = (el: EventTarget | null) =>
      el instanceof HTMLElement && (['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName) || el.isContentEditable);

    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || (isField(e.target) && e.target !== inputRef.current)) return;
      if (e.target === inputRef.current) return; // the input and its form handle their own typing

      const now = performance.now();
      if (e.key === 'Enter') {
        if (buffer.length >= 6 && /^\d+$/.test(buffer)) {
          e.preventDefault(); // do not "press" the focused button
          const card = buffer;
          buffer = '';
          scanRef.current(card);
        }
        buffer = '';
        return;
      }
      if (/^\d$/.test(e.key)) {
        if (now - last > 120) buffer = '';
        buffer += e.key;
        last = now;
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [tab]);

  useEffect(() => {
    const onFocus = () => {
      setWindowActive(true);
      if (!document.activeElement || document.activeElement === document.body) inputRef.current?.focus();
    };
    const onBlur = () => setWindowActive(false);
    const onFocusIn = (e: FocusEvent) =>
      setOtherFieldFocused(
        e.target instanceof HTMLElement &&
          e.target !== inputRef.current &&
          ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName),
      );
    window.addEventListener('focus', onFocus);
    window.addEventListener('blur', onBlur);
    document.addEventListener('focusin', onFocusIn);
    return () => {
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('focusin', onFocusIn);
    };
  }, []);

  useEffect(() => {
    const onFsChange = () => {
      if (!document.fullscreenElement) {
        setIsFullscreen((prev) => (prev ? false : prev));
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isFullscreen && !document.fullscreenElement) {
        setIsFullscreen(false);
      }
    };
    document.addEventListener('fullscreenchange', onFsChange);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isFullscreen]);

  const toggleFullscreen = () => {
    if (!isFullscreen) {
      setIsFullscreen(true);
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      setIsFullscreen(false);
      if (document.fullscreenElement) {
        document.exitFullscreen?.().catch(() => {});
      }
    }
    window.setTimeout(() => inputRef.current?.focus(), 60);
  };

  const eventParticipants = useMemo(
    () => state.participants.filter((p) => p.eventId === activeEvent.id),
    [state.participants, activeEvent.id],
  );

  const eventAttendance = useMemo(
    () => state.attendanceRecords.filter((a) => a.eventId === activeEvent.id),
    [state.attendanceRecords, activeEvent.id],
  );

  const tkoParticipants = useMemo(
    () => eventParticipants.filter((p) => p.category === 'TKO' && p.active),
    [eventParticipants],
  );

  const attendedCount = eventParticipants.filter((p) => p.attended).length;
  const hatDoneCount = tkoParticipants.filter((p) => p.hatDistributed).length;
  const demoTkoUnattended = eventParticipants.find((p) => p.category === 'TKO' && !p.attended);
  const demoTknoUnattended = eventParticipants.find((p) => p.category === 'TKNO' && !p.attended);

  const filteredTko = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tkoParticipants.filter((p) => {
      if (q && !p.name.toLowerCase().includes(q) && !p.badge.includes(q)) return false;
      if (hatFilter === 'PENDING' && p.hatDistributed) return false;
      if (hatFilter === 'DONE' && !p.hatDistributed) return false;
      return true;
    });
  }, [tkoParticipants, search, hatFilter]);

  const handleScan = async (rawCard?: string) => {
    const code = (rawCard ?? cardInput).trim();
    if (!code) return;
    // Ready for the next card straight away; the answer shows when the server replies.
    setCardInput('');
    inputRef.current?.focus();
    const res = await scanRfidCard(code);
    setLastResult(res);

    const audio = activeEvent.settings.audio;
    if (res.outcome === 'SUCCESS_TKO') audioManager.play('rfidTko', audio);
    else if (res.outcome === 'SUCCESS_TKNO') audioManager.play('rfidTkno', audio);
    else if (res.outcome === 'DUPLICATE') audioManager.play('rfidDuplicate', audio);
    else audioManager.play('rfidError', audio);

    inputRef.current?.focus();
  };

  scanRef.current = (card: string) => {
    if (deleteTarget === null) void handleScan(card);
  };

  const cardBg =
    lastResult?.outcome === 'SUCCESS_TKO'
      ? 'bg-emerald-600 text-white'
      : lastResult?.outcome === 'SUCCESS_TKNO'
      ? 'bg-[#0068AC] text-white'
      : lastResult?.outcome === 'DUPLICATE'
      ? 'bg-amber-500 text-[#031B3A]'
      : lastResult?.outcome === 'NOT_FOUND'
      ? 'bg-red-600 text-white'
      : 'bg-white border border-slate-200 text-[#102A43]';

  return (
    <div
      className={
        isFullscreen
          ? 'fixed inset-0 z-50 overflow-y-auto bg-[#F3F7FC] p-5 sm:p-8 space-y-5'
          : 'space-y-5'
      }
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-3">
          {isFullscreen && (
            <img
              src={PIM_LOGO_URL}
              alt="PT Pupuk Iskandar Muda"
              className="h-11 w-11 object-contain shrink-0"
            />
          )}
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-[#102A43]">Absensi RFID &amp; Topi TKO</h1>
            <p className="mt-0.5 text-sm text-slate-600 tabular-nums">
              Hadir: <strong>{attendedCount}</strong> / {eventParticipants.length} peserta · Topi TKO diserahkan:{' '}
              <strong>{hatDoneCount}</strong> / {tkoParticipants.length}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1">
            <button
              type="button"
              onClick={() => setTab('SCAN')}
              className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                tab === 'SCAN' ? 'bg-[#004B87] text-white' : 'text-slate-600 hover:text-[#102A43]'
              }`}
            >
              Scan RFID
            </button>
            <button
              type="button"
              onClick={() => setTab('MERCHANDISE')}
              className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                tab === 'MERCHANDISE' ? 'bg-[#004B87] text-white' : 'text-slate-600 hover:text-[#102A43]'
              }`}
            >
              Daftar Topi TKO
            </button>
          </div>

          <a
            href={withBase(`/attendance-display/${activeEvent.id}`)}
            target="_blank"
            rel="noopener"
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#004B87] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#003968] whitespace-nowrap"
          >
            <MonitorPlay className="h-4 w-4" />
            Buka Layar Monitor Depan
          </a>

          <button
            type="button"
            onClick={toggleFullscreen}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
              isFullscreen
                ? 'bg-[#031B3A] text-white hover:bg-[#003968]'
                : 'border border-slate-200 bg-white text-[#004B87] hover:bg-slate-50'
            }`}
          >
            {isFullscreen ? (
              <>
                <Minimize2 className="h-4 w-4" />
                <span>Keluar Fullscreen</span>
              </>
            ) : (
              <>
                <Maximize2 className="h-4 w-4" />
                <span>Fullscreen</span>
              </>
            )}
          </button>
        </div>
      </div>

      {tab === 'SCAN' ? (
        <>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleScan();
            }}
            className="rounded-xl border border-slate-200 bg-white p-5 space-y-3"
          >
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <ScanLine className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-5 w-5 text-[#0068AC]" />
                <input
                  ref={inputRef}
                  type="text"
                  autoFocus
                  value={cardInput}
                  onChange={(e) => setCardInput(e.target.value)}
                  placeholder="Tempelkan kartu RFID (USB Reader) atau ketik Card Number lalu Enter..."
                  className="w-full rounded-lg border border-slate-300 bg-[#F8FAFD] py-3 pl-11 pr-4 font-mono text-sm focus:border-[#0068AC] focus:bg-white focus:outline-none"
                />
              </div>
              <button
                type="submit"
                className="rounded-lg bg-[#004B87] px-5 py-3 text-sm font-semibold text-white hover:bg-[#003968] whitespace-nowrap"
              >
                Scan / Cek
              </button>
            </div>

            {windowActive && !otherFieldFocused ? (
              <div className="flex items-center gap-2 text-xs font-semibold text-emerald-700">
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
                Siap scan: kartu terbaca walaupun kolom di atas tidak diklik
              </div>
            ) : (
              <div className="flex items-center gap-2 rounded-lg bg-red-50 px-3 py-2 text-xs font-bold text-red-700">
                <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-red-500" />
                {windowActive
                  ? 'Sedang mengetik di kolom lain: kartu belum terbaca. Klik kolom scan di atas.'
                  : 'Jendela tidak aktif: kartu TIDAK terbaca. Klik di halaman ini.'}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span>Uji cepat:</span>
              {demoTkoUnattended && (
                <button
                  type="button"
                  onClick={() => handleScan(demoTkoUnattended.cardNumber)}
                  className="rounded border border-emerald-200 bg-emerald-50 px-2.5 py-1 font-medium text-emerald-700 hover:bg-emerald-100"
                >
                  Kartu TKO ({demoTkoUnattended.cardNumber})
                </button>
              )}
              {demoTknoUnattended && (
                <button
                  type="button"
                  onClick={() => handleScan(demoTknoUnattended.cardNumber)}
                  className="rounded border border-blue-200 bg-blue-50 px-2.5 py-1 font-medium text-[#004B87] hover:bg-blue-100"
                >
                  Kartu TKNO ({demoTknoUnattended.cardNumber})
                </button>
              )}
              <button
                type="button"
                onClick={() => handleScan('9999999999')}
                className="rounded border border-red-200 bg-red-50 px-2.5 py-1 font-medium text-red-700 hover:bg-red-100"
              >
                Kartu Tidak Terdaftar
              </button>
            </div>
          </form>

          {/* Big Scan Feedback Screen */}
          <div className={`rounded-2xl p-10 text-center transition-colors ${cardBg}`}>
            {!lastResult ? (
              <div className="py-5">
                <ScanLine className="mx-auto h-12 w-12 text-slate-300" />
                <div className="mt-3 text-lg font-bold text-[#102A43]">Siap Menerima Scan RFID</div>
                <p className="mt-1 text-sm text-slate-500">
                  TKO otomatis ditandai berhak menerima topi (hijau), TKNO tidak mendapatkan topi (biru).
                </p>
              </div>
            ) : (
              <div className="max-w-xl mx-auto">
                {lastResult.outcome === 'SUCCESS_TKO' || lastResult.outcome === 'SUCCESS_TKNO' ? (
                  <CheckCircle2 className="mx-auto h-16 w-16" />
                ) : lastResult.outcome === 'DUPLICATE' ? (
                  <AlertTriangle className="mx-auto h-16 w-16" />
                ) : (
                  <XCircle className="mx-auto h-16 w-16" />
                )}

                <div className="mt-4 text-2xl sm:text-3xl font-extrabold tracking-tight">
                  {lastResult.message}
                </div>

                {lastResult.participant && (
                  <div className="mt-4 space-y-1">
                    <div className="text-xl font-bold">{lastResult.participant.name}</div>
                    <div className="font-mono text-sm opacity-95">
                      Badge {lastResult.participant.badge} · {lastResult.participant.unitKerja} ·{' '}
                      {lastResult.participant.category}
                    </div>
                  </div>
                )}

                {lastResult.outcome === 'SUCCESS_TKO' &&
                  lastResult.participant &&
                  !lastResult.participant.hatDistributed && (
                    <button
                      type="button"
                      onClick={() => {
                        confirmHatDistribution(lastResult.participant!.id);
                        setLastResult((prev) =>
                          prev && prev.participant
                            ? { ...prev, participant: { ...prev.participant, hatDistributed: true } }
                            : prev,
                        );
                      }}
                      className="mt-6 rounded-xl bg-white px-6 py-3 text-sm font-bold text-emerald-700 shadow-lg hover:bg-emerald-50"
                    >
                      Konfirmasi Topi Diserahkan
                    </button>
                  )}
              </div>
            )}
          </div>

          {/* Recent Scans */}
          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="border-b border-slate-200 px-5 py-3 text-sm font-semibold text-[#102A43]">
              Riwayat Scan Terbaru
            </div>
            <div className="overflow-x-auto">
              <table className="table-cards w-full text-left text-xs">
                <thead className="bg-[#F8FAFD] border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="px-4 py-2.5">Jam WIB</th>
                    <th className="px-3 py-2.5">Nama</th>
                    <th className="px-3 py-2.5">Badge</th>
                    <th className="px-3 py-2.5">Kategori</th>
                    <th className="px-4 py-2.5">Topi</th>
                    {permissions.manageAttendance && <th className="px-4 py-2.5 text-right">Aksi</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {eventAttendance.slice(0, 12).map((a) => (
                    <tr key={a.id}>
                      <td data-label="Jam WIB" className="px-4 py-2 font-mono tabular-nums text-slate-500">
                        {new Date(a.checkedInAt).toLocaleTimeString('id-ID', { timeZone: 'Asia/Jakarta' })}
                      </td>
                      <td data-label="Nama" className="px-3 py-2 font-medium text-[#102A43]">{a.name}</td>
                      <td data-label="Badge" className="px-3 py-2 font-mono">{a.badge}</td>
                      <td data-label="Kategori" className="px-3 py-2 font-semibold">{a.category}</td>
                      <td data-label="Topi" className="px-4 py-2">
                        {a.category === 'TKO' ? (
                          a.hatDistributed ? (
                            <span className="text-emerald-700 font-medium">Sudah Diserahkan</span>
                          ) : (
                            <span className="text-amber-700 font-medium">Belum Diambil</span>
                          )
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      {permissions.manageAttendance && (
                        <td data-label="Aksi" className="px-4 py-2 text-right">
                          {a.category === 'TKO' && (
                            <button
                              type="button"
                              onClick={() => void confirmHatDistribution(a.participantId, !a.hatDistributed)}
                              className={`mr-1 inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-semibold ${
                                a.hatDistributed
                                  ? 'border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                                  : 'bg-[#004B87] text-white hover:bg-[#003968]'
                              }`}
                              title={a.hatDistributed ? 'Klik lagi untuk membatalkan (belum diambil)' : 'Konfirmasi topi sudah diambil'}
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              {a.hatDistributed ? 'Topi Diambil' : 'Topi Diambil?'}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setDeleteTarget({ id: a.id, name: a.name })}
                            className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                            title="Hapus riwayat absen"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          <ConfirmDialog
            open={deleteTarget !== null}
            title="Hapus Riwayat Absen?"
            description={`${deleteTarget?.name ?? ''} akan kembali berstatus belum hadir dan harus scan ulang. Tidak bisa dilakukan kalau peserta sudah masuk undian.`}
            confirmText="Ya, Hapus"
            variant="danger"
            onCancel={() => setDeleteTarget(null)}
            onConfirm={() => {
              if (deleteTarget) void deleteAttendance(deleteTarget.id);
              setDeleteTarget(null);
            }}
          />
        </>
      ) : (
        <div className="space-y-4">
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
                  onClick={() => setHatFilter(k)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium ${
                    hatFilter === k ? 'bg-white text-[#004B87] shadow-xs' : 'text-slate-600'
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
                  {filteredTko.slice(0, 40).map((p) => (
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
                        {!p.hatDistributed && (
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
      )}
    </div>
  );
};

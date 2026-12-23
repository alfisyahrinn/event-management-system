import React, { useEffect, useMemo, useRef, useState } from 'react';
import { usePage } from '@inertiajs/react';
import { CheckCircle2, Maximize2, Minimize2, ScanLine, ShieldAlert, XCircle } from 'lucide-react';
import { PIM_LOGO_URL } from '../data/constants.ts';
import { SyncProblemBanner } from '../components/SyncProblemBanner.tsx';
import { usePimStore, useStageToken } from '../store/usePimStore.tsx';
import type { LastScan } from '../types/index.ts';

const SHOW_MS = 7000;

/** Who tapped: name, badge and unit (long department names wrap instead of overflowing). No category on the public screen. */
const Identity: React.FC<{ name: string | null; badge: string | null; unit: string | null }> = ({ name, badge, unit }) => (
  <>
    <div className="mt-[1vh] break-words text-[8vh] font-extrabold leading-[1.05]">{name}</div>
    <div className="mx-auto mt-[2.5vh] h-[0.4vh] w-[12vw] rounded-full bg-white/40" />
    <div className="mt-[2.5vh] font-mono text-[3.4vh] font-semibold tracking-wide text-[#FFE394]">No. Badge {badge}</div>
    {unit && <div className="mx-auto mt-[1vh] max-w-[64vw] text-[3.6vh] font-semibold leading-snug text-white/95">{unit}</div>}
  </>
);

// Public front-of-house monitor: greets each person right after their RFID check-in.
export const AttendanceDisplayPage: React.FC = () => {
  const { eventId } = usePage<{ eventId?: string }>().props;
  useStageToken();
  const { state, activeEvent } = usePimStore();

  const ev = useMemo(
    () => (eventId ? state.events.find((e) => e.id === eventId) || activeEvent : activeEvent),
    [eventId, state.events, activeEvent],
  );

  const records = useMemo(
    () =>
      state.attendanceRecords
        .filter((a) => a.eventId === ev.id)
        .sort((a, b) => b.checkedInAt.localeCompare(a.checkedInAt)),
    [state.attendanceRecords, ev.id],
  );
  const participants = state.participants.filter((p) => p.eventId === ev.id && p.active);
  const attendedCount = state.attendanceCounts?.attended ?? participants.filter((p) => p.attended).length;
  const totalCount = state.attendanceCounts?.total ?? participants.length;

  // Every tap is shown (new check-in, already checked in, unknown card), but only taps that happen after this page opened.
  const seenIdRef = useRef<string | null | undefined>(undefined);
  const [current, setCurrent] = useState<LastScan | null>(null);
  const latest = state.lastScan ?? null;

  useEffect(() => {
    if (seenIdRef.current === undefined) {
      seenIdRef.current = latest?.id ?? null;
      return;
    }
    if (!latest || latest.id === seenIdRef.current) return;
    seenIdRef.current = latest.id;
    setCurrent(latest);
    const t = window.setTimeout(() => setCurrent(null), SHOW_MS);
    return () => window.clearTimeout(t);
  }, [latest]);

  const [isFullscreen, setIsFullscreen] = useState(false);
  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);
  const toggleFullscreen = () => {
    if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
    else document.exitFullscreen?.().catch(() => {});
  };

  const bg = ev.settings.stageBackgroundUrl;
  const outcome = current?.outcome;

  return (
    <div
      className="fixed inset-0 overflow-hidden text-white select-none flex flex-col bg-[#02142E] bg-cover bg-center"
      style={{
        backgroundImage: bg
          ? `linear-gradient(rgba(2,14,34,0.6), rgba(2,14,34,0.8)), url("${bg}")`
          : 'radial-gradient(ellipse 84% 66% at 50% 38%, #0C4B8E 0%, #04244E 46%, #020E22 100%)',
      }}
    >
      <SyncProblemBanner />

      {/* Header */}
      <header className="flex items-center justify-between px-[4vw] pt-[3vh]">
        <div className="flex items-center gap-4">
          <img src={PIM_LOGO_URL} alt="PT Pupuk Iskandar Muda" className="h-[7vh] w-auto object-contain" />
          {ev.settings.eventLogoUrl && (
            <img src={ev.settings.eventLogoUrl} alt={`Logo ${ev.name}`} className="h-[7vh] w-auto object-contain" />
          )}
          <div className="leading-tight">
            <div className="text-[1.6vh] font-semibold uppercase tracking-[0.2em] text-[#FFE394]">
              PT Pupuk Iskandar Muda
            </div>
            <div className="text-[2.8vh] font-bold">{ev.name}</div>
          </div>
        </div>
        <div className="text-right">
          <div className="text-[1.6vh] uppercase tracking-[0.2em] text-blue-100/75">Peserta Hadir</div>
          <div className="font-mono text-[4.5vh] font-extrabold text-[#FFDA55] tabular-nums">
            {attendedCount}
            <span className="text-[2.5vh] text-blue-100/70"> / {totalCount}</span>
          </div>
        </div>
      </header>

      {/* Main */}
      <main className="flex-1 flex items-center justify-center px-[4vw]">
        {current && outcome === 'NOT_FOUND' ? (
          <div
            key={current.id}
            className="animate-pim-ticket-reveal w-full max-w-[80vw] rounded-[3vh] bg-[#C0392B] px-[4vw] py-[8vh] text-center shadow-2xl"
          >
            <XCircle className="mx-auto h-[12vh] w-[12vh]" strokeWidth={2.2} />
            <div className="mt-[3vh] text-[7vh] font-extrabold leading-tight">KARTU TIDAK TERDAFTAR</div>
          </div>
        ) : current && outcome === 'DUPLICATE' ? (
          <div
            key={current.id}
            className="animate-pim-ticket-reveal w-full max-w-[80vw] rounded-[3vh] bg-[#B7791F] px-[4vw] py-[6vh] text-center shadow-2xl"
          >
            <ShieldAlert className="mx-auto h-[11vh] w-[11vh]" strokeWidth={2.2} />
            <div className="mt-[2vh] text-[2.4vh] font-semibold uppercase tracking-[0.3em] text-white/85">Perhatian</div>
            <Identity name={current.name} badge={current.badge} unit={current.unitKerja} />
            <div className="mt-[4vh] inline-block rounded-full bg-white px-[3vw] py-[1.6vh] text-[4vh] font-extrabold tracking-tight text-[#8A5A12]">
              SUDAH MELAKUKAN ABSENSI
            </div>
          </div>
        ) : current ? (
          <div
            key={current.id}
            className="animate-pim-ticket-reveal w-full max-w-[80vw] rounded-[3vh] bg-[#0068AC] px-[4vw] py-[6vh] text-center shadow-2xl"
          >
            <CheckCircle2 className="mx-auto h-[11vh] w-[11vh]" strokeWidth={2.2} />
            <div className="mt-[2vh] text-[2.4vh] font-semibold uppercase tracking-[0.3em] text-white/85">
              Selamat Datang
            </div>
            <Identity name={current.name} badge={current.badge} unit={current.unitKerja} />
            <div className="mt-[4vh] inline-block rounded-full bg-white/15 px-[3vw] py-[1.6vh] text-[4vh] font-extrabold tracking-tight text-white">
              TERIMA KASIH ATAS KEHADIRAN ANDA
            </div>
          </div>
        ) : (
          <div className="text-center">
            <ScanLine className="mx-auto h-[16vh] w-[16vh] text-[#FFDA55] animate-pulse" strokeWidth={1.6} />
            <div className="mt-[3vh] text-[6vh] font-extrabold">Silakan Tap Kartu RFID Anda</div>
            <div className="mt-[1.5vh] text-[2.6vh] text-blue-100/80">
              Tempelkan kartu identitas pada pembaca di meja registrasi
            </div>
          </div>
        )}
      </main>

      {/* Recent check-ins */}
      <footer className="px-[4vw] pb-[3vh]">
        <div className="mb-[1vh] text-[1.6vh] uppercase tracking-[0.2em] text-blue-100/70">Baru Saja Hadir</div>
        <div className="grid grid-cols-5 gap-[1vw]">
          {records.slice(0, 5).map((r) => (
            <div key={r.id} className="rounded-xl border border-white/15 bg-white/5 px-[1vw] py-[1.2vh] min-w-0">
              <div className="truncate text-[2vh] font-bold">{r.name}</div>
              <div className="truncate font-mono text-[1.5vh] text-blue-100/70">
                {r.badge} · {new Date(r.checkedInAt).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}
              </div>
            </div>
          ))}
        </div>
        <div className="mt-[1.5vh] text-[1.5vh] text-blue-100/60 truncate">{ev.settings.tagline}</div>
      </footer>

      <button
        type="button"
        onClick={toggleFullscreen}
        className="fixed bottom-4 right-4 rounded-lg border border-white/20 bg-[#031B3A]/75 p-2 opacity-30 hover:opacity-100 transition-opacity"
        aria-label="Layar penuh"
      >
        {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
      </button>
    </div>
  );
};

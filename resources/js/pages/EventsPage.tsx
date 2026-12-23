import React, { useState } from 'react';
import { Archive, Calendar, CheckCircle2, Copy, Database, Edit3, Lock, MapPin, Plus, RotateCcw, Unlock, X } from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog.tsx';
import { usePimStore } from '../store/usePimStore.tsx';
import type { EventStatus, PimEvent } from '../types/index.ts';

const STATUS_LABEL: Record<EventStatus, string> = {
  DRAFT: 'Draft',
  PERSIAPAN: 'Persiapan',
  BERLANGSUNG: 'Berlangsung',
  DIJEDA: 'Dijeda',
  SELESAI: 'Selesai',
  DIARSIPKAN: 'Diarsipkan',
};

const STATUS_COLOR: Record<EventStatus, string> = {
  DRAFT: 'text-slate-600',
  PERSIAPAN: 'text-blue-700',
  BERLANGSUNG: 'text-emerald-700',
  DIJEDA: 'text-amber-700',
  SELESAI: 'text-[#004B87]',
  DIARSIPKAN: 'text-slate-400',
};

export const EventsPage: React.FC = () => {
  const { state, permissions, setActiveEvent, createEvent, updateEvent, duplicateEvent, fillDemoData, resetToTownHall, notify } =
    usePimStore();
  const [resetOpen, setResetOpen] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<PimEvent | null>(null);
  const [form, setForm] = useState({
    name: '',
    subtitle: '',
    luckyDrawTitle: 'LUCKY DRAW',
    description: '',
    date: '2026-12-28',
    startTime: '08:00',
    endTime: '17:00',
    location: 'Gedung Serba Guna PT PIM, Krueng Geukueh',
    year: 2026,
    status: 'PERSIAPAN' as EventStatus,
  });

  const openCreate = () => {
    setEditing(null);
    setForm({
      name: '',
      subtitle: '',
      luckyDrawTitle: 'LUCKY DRAW',
      description: '',
      date: new Date().toISOString().slice(0, 10),
      startTime: '08:00',
      endTime: '16:00',
      location: 'Gedung Serba Guna PT PIM',
      year: new Date().getFullYear(),
      status: 'PERSIAPAN',
    });
    setModalOpen(true);
  };

  const openEdit = (ev: PimEvent) => {
    setEditing(ev);
    setForm({
      name: ev.name,
      subtitle: ev.subtitle,
      luckyDrawTitle: ev.luckyDrawTitle,
      description: ev.description,
      date: ev.date,
      startTime: ev.startTime,
      endTime: ev.endTime,
      location: ev.location,
      year: ev.year,
      status: ev.status,
    });
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) {
      notify('Nama acara wajib diisi', undefined, 'error');
      return;
    }
    if (editing) {
      updateEvent(editing.id, form);
    } else {
      createEvent(form);
    }
    setModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#102A43]">Manajemen Acara</h1>
          <p className="mt-0.5 text-sm text-slate-600">
            Kelola seluruh kegiatan PT Pupuk Iskandar Muda. Data peserta, hadiah, dan pemenang terpisah per acara.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {permissions.resetOfficial && (
            <button
              type="button"
              onClick={() => setResetOpen(true)}
              className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-100 whitespace-nowrap"
            >
              <RotateCcw className="h-4 w-4" />
              <span>Reset Data (Town Hall)</span>
            </button>
          )}
          {permissions.manageEvents && (
            <button
              type="button"
              onClick={openCreate}
              className="flex items-center gap-2 rounded-lg bg-[#004B87] px-4 py-2 text-sm font-semibold text-white hover:bg-[#003968] whitespace-nowrap"
            >
              <Plus className="h-4 w-4" />
              <span>Tambah Acara</span>
            </button>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={resetOpen}
        title="Reset semua data?"
        description="Semua acara, peserta, hadiah, hasil undian, absensi, token layar, dan log AKAN DIHAPUS PERMANEN. Hanya acara Town Hall Meeting 2027 yang dibuat ulang dengan data asli (12 hadiah, 1.736 peserta). Akun pengguna tidak dihapus. Token layar harus dibuat ulang."
        confirmText="Ya, Reset Semua Data"
        variant="danger"
        requireTypedText="RESET"
        onCancel={() => setResetOpen(false)}
        onConfirm={() => {
          setResetOpen(false);
          void resetToTownHall();
        }}
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {state.events.map((ev) => {
          // counted by the server: the page data only holds the active event's lists
          const pCount = ev.participantsCount ?? 0;
          const przCount = ev.prizesCount ?? 0;
          const wCount = ev.winnersCount ?? 0;
          const isCurrent = ev.id === state.activeEventId;

          return (
            <div
              key={ev.id}
              className={`rounded-xl border bg-white p-6 flex flex-col justify-between transition-colors ${
                isCurrent ? 'border-[#0068AC] ring-1 ring-[#0068AC]/20' : 'border-slate-200'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-xs font-medium">
                      <span className={STATUS_COLOR[ev.status]}>{STATUS_LABEL[ev.status]}</span>
                      <span className="text-slate-300">·</span>
                      <span className="text-slate-500 font-mono tabular-nums">{ev.year}</span>
                      {isCurrent && (
                        <>
                          <span className="text-slate-300">·</span>
                          <span className="text-[#004B87] font-semibold">Acara Aktif</span>
                        </>
                      )}
                    </div>
                    <h2 className="mt-1.5 text-lg font-bold text-[#102A43] truncate">{ev.name}</h2>
                    <p className="mt-0.5 text-sm text-slate-600">{ev.subtitle}</p>
                  </div>
                  {ev.configLocked && (
                    <Lock className="h-4 w-4 shrink-0 text-amber-600" aria-label="Konfigurasi terkunci" />
                  )}
                </div>

                <div className="mt-4 space-y-1.5 text-xs text-slate-600">
                  <div className="flex items-center gap-2">
                    <Calendar className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                    <span className="tabular-nums">
                      {ev.date} · {ev.startTime} – {ev.endTime} WIB
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <MapPin className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                    <span className="truncate">{ev.location}</span>
                  </div>
                </div>

                <div className="mt-5 grid grid-cols-3 gap-4 border-t border-slate-100 pt-4 text-center">
                  <div>
                    <div className="font-mono text-lg font-bold text-[#102A43] tabular-nums">{pCount}</div>
                    <div className="text-[11px] text-slate-500">Peserta</div>
                  </div>
                  <div>
                    <div className="font-mono text-lg font-bold text-[#102A43] tabular-nums">{przCount}</div>
                    <div className="text-[11px] text-slate-500">Kategori Hadiah</div>
                  </div>
                  <div>
                    <div className="font-mono text-lg font-bold text-[#0068AC] tabular-nums">{wCount}</div>
                    <div className="text-[11px] text-slate-500">Pemenang Aktif</div>
                  </div>
                </div>
              </div>

              <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
                {!isCurrent && (
                  <button
                    type="button"
                    onClick={() => setActiveEvent(ev.id)}
                    className="flex items-center gap-1.5 rounded-lg bg-[#004B87] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#003968]"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>Jadikan Aktif</span>
                  </button>
                )}
                {permissions.manageEvents && (
                  <>
                    <button
                      type="button"
                      disabled={ev.configLocked}
                      onClick={() => openEdit(ev)}
                      className="flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-45"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => duplicateEvent(ev.id)}
                      className="flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      <span>Duplikasi</span>
                    </button>
                    {pCount === 0 && (
                      <button
                        type="button"
                        onClick={() => fillDemoData(ev.id)}
                        className="flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-800 hover:bg-amber-100"
                      >
                        <Database className="h-3.5 w-3.5" />
                        <span>Isi Data Dummy</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => updateEvent(ev.id, { configLocked: !ev.configLocked })}
                      className="flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      {ev.configLocked ? <Unlock className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
                      <span>{ev.configLocked ? 'Buka Kunci' : 'Kunci'}</span>
                    </button>
                    {ev.status !== 'DIARSIPKAN' && !isCurrent && (
                      <button
                        type="button"
                        onClick={() => updateEvent(ev.id, { status: 'DIARSIPKAN' })}
                        className="flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-500 hover:bg-slate-50"
                      >
                        <Archive className="h-3.5 w-3.5" />
                        <span>Arsipkan</span>
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Modal Create/Edit Event */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4">
          <div className="w-full max-w-lg rounded-xl bg-white p-6 shadow-2xl border border-slate-200 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-[#102A43]">
                {editing ? 'Edit Data Acara' : 'Tambah Acara Baru'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Nama Acara *</label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0068AC] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Subtitle Acara</label>
                <input
                  type="text"
                  value={form.subtitle}
                  onChange={(e) => setForm({ ...form, subtitle: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0068AC] focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Judul Lucky Draw</label>
                  <input
                    type="text"
                    value={form.luckyDrawTitle}
                    onChange={(e) => setForm({ ...form, luckyDrawTitle: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0068AC] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Status</label>
                  <select
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value as EventStatus })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0068AC] focus:outline-none"
                  >
                    {Object.entries(STATUS_LABEL).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Tanggal</label>
                  <input
                    type="date"
                    value={form.date}
                    onChange={(e) => setForm({ ...form, date: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0068AC] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Jam Mulai</label>
                  <input
                    type="time"
                    value={form.startTime}
                    onChange={(e) => setForm({ ...form, startTime: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0068AC] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Jam Selesai</label>
                  <input
                    type="time"
                    value={form.endTime}
                    onChange={(e) => setForm({ ...form, endTime: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0068AC] focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Lokasi</label>
                <input
                  type="text"
                  value={form.location}
                  onChange={(e) => setForm({ ...form, location: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0068AC] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Deskripsi</label>
                <textarea
                  rows={2}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0068AC] focus:outline-none"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-[#004B87] px-4 py-2 text-sm font-semibold text-white hover:bg-[#003968]"
                >
                  Simpan Acara
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

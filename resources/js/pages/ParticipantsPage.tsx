import { canBeDrawn } from '../utils/eligibility.ts';
import { withBase } from '../lib/http.ts';
import React, { useMemo, useState } from 'react';
import { Link } from '@inertiajs/react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Edit3,
  Power,
  Search,
  Trash2,
  Upload,
  UserPlus,
  X,
} from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog.tsx';
import { UNIT_KERJA_LIST } from '../data/constants.ts';
import { usePimStore } from '../store/usePimStore.tsx';
import type { DrawResult, Participant, ParticipantCategory } from '../types/index.ts';
import { downloadParticipantTemplate, exportParticipantsExcel } from '../utils/excelHelper.ts';

const PAGE_SIZE = 15;

export const ParticipantsPage: React.FC = () => {
  const {
    state,
    activeEvent,
    permissions,
    addParticipant,
    updateParticipant,
    toggleParticipantActive,
    deleteParticipant,
    bulkToggleActive,
    deleteAllParticipants,
    applyTknoEligible,
    notify,
  } = usePimStore();
  const [deleteAllOpen, setDeleteAllOpen] = useState(false);
  const [tknoOpen, setTknoOpen] = useState(false);
  const [deleteScope, setDeleteScope] = useState<'ALL' | ParticipantCategory>('ALL');

  const participants = useMemo(
    () => state.participants.filter((p) => p.eventId === activeEvent.id),
    [state.participants, activeEvent.id],
  );

  const winnersMap = useMemo(() => {
    const map = new Map<string, DrawResult>();
    state.drawResults
      .filter((r) => r.eventId === activeEvent.id)
      .forEach((r) => {
        if (r.status === 'CONFIRMED' || r.status === 'PENDING' || r.status === 'DISQUALIFIED') {
          map.set(r.participantId, r);
        }
      });
    return map;
  }, [state.drawResults, activeEvent.id]);

  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState<'ALL' | ParticipantCategory>('ALL');
  const [unitFilter, setUnitFilter] = useState('ALL');
  const [attendanceFilter, setAttendanceFilter] = useState<'ALL' | 'ATTENDED' | 'NOT_ATTENDED'>('ALL');
  const [winFilter, setWinFilter] = useState<'ALL' | 'ELIGIBLE' | 'WON' | 'DISQUALIFIED'>('ALL');
  const [page, setPage] = useState(1);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Participant | null>(null);
  const [formError, setFormError] = useState('');
  const [form, setForm] = useState({
    name: '',
    badge: '',
    unitKerja: UNIT_KERJA_LIST[0],
    cardNumber: '',
    category: 'TKO' as ParticipantCategory,
    active: true,
  });

  const [confirmDel, setConfirmDel] = useState<Participant | null>(null);

  const unitOptions = useMemo(() => {
    const set = new Set<string>(UNIT_KERJA_LIST);
    participants.forEach((p) => set.add(p.unitKerja));
    return Array.from(set).sort();
  }, [participants]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return participants.filter((p) => {
      if (q) {
        const hit =
          p.name.toLowerCase().includes(q) ||
          p.badge.toLowerCase().includes(q) ||
          p.unitKerja.toLowerCase().includes(q) ||
          p.cardNumber.toLowerCase().includes(q);
        if (!hit) return false;
      }
      if (catFilter !== 'ALL' && p.category !== catFilter) return false;
      if (unitFilter !== 'ALL' && p.unitKerja !== unitFilter) return false;
      if (attendanceFilter === 'ATTENDED' && !p.attended) return false;
      if (attendanceFilter === 'NOT_ATTENDED' && p.attended) return false;
      const win = winnersMap.get(p.id);
      if (winFilter === 'ELIGIBLE') {
        if (!canBeDrawn(p) || win) return false;
      }
      if (winFilter === 'WON' && (!win || win.status === 'DISQUALIFIED')) return false;
      if (winFilter === 'DISQUALIFIED' && win?.status !== 'DISQUALIFIED') return false;
      return true;
    });
  }, [participants, search, catFilter, unitFilter, attendanceFilter, winFilter, winnersMap]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageRows = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const openAdd = () => {
    setEditing(null);
    setFormError('');
    setForm({
      name: '',
      badge: '',
      unitKerja: UNIT_KERJA_LIST[0],
      cardNumber: '',
      category: 'TKO',
      active: true,
    });
    setModalOpen(true);
  };

  const openEdit = (p: Participant) => {
    setEditing(p);
    setFormError('');
    setForm({
      name: p.name,
      badge: p.badge,
      unitKerja: p.unitKerja,
      cardNumber: p.cardNumber,
      category: p.category,
      active: p.active,
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    const res = await (editing ? updateParticipant(editing.id, form) : addParticipant(form));
    if (!res.ok) {
      setFormError(res.error || 'Gagal menyimpan data peserta.');
      return;
    }
    setModalOpen(false);
  };

  const toggleSelectAll = () => {
    const ids = pageRows.map((p) => p.id);
    const allSelected = ids.every((id) => selectedIds.includes(id));
    if (allSelected) {
      setSelectedIds((prev) => prev.filter((id) => !ids.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...ids])));
    }
  };

  const toggleOne = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]));
  };

  return (
    <div className="space-y-5">
      <ConfirmDialog
        open={tknoOpen}
        title="TKNO eligible sesuai daftar Lucky Draw?"
        description="Hanya 44 TKNO di daftar Lucky Draw = YA yang dijadikan eligible dan ikut undian tanpa absen. TKNO lainnya dijadikan tidak eligible. Peserta yang sudah punya hasil undian tidak diubah."
        confirmText="Ya, Terapkan"
        onCancel={() => setTknoOpen(false)}
        onConfirm={() => {
          setTknoOpen(false);
          void applyTknoEligible();
        }}
      />
      <ConfirmDialog
        open={deleteAllOpen}
        title="Hapus peserta?"
        description={`Peserta acara "${activeEvent.name}" yang dipilih di bawah akan dihapus permanen beserta catatan absennya, lalu Anda bisa import ulang. Tidak bisa dilakukan kalau peserta itu sudah masuk undian resmi. Peserta simulasi tidak ikut dihapus.`}
        confirmText="Ya, Hapus"
        variant="danger"
        requireTypedText={deleteScope === 'ALL' ? 'HAPUS SEMUA' : `HAPUS ${deleteScope}`}
        onCancel={() => setDeleteAllOpen(false)}
        onConfirm={() => {
          setDeleteAllOpen(false);
          void deleteAllParticipants(deleteScope);
        }}
      >
        <label className="block text-xs font-medium text-slate-700 mb-1">Yang dihapus</label>
        <select
          aria-label="Kategori yang dihapus"
          value={deleteScope}
          onChange={(e) => setDeleteScope(e.target.value as 'ALL' | ParticipantCategory)}
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-[#102A43] focus:border-[#0068AC] focus:outline-none"
        >
          {(
            [
              ['ALL', 'Semua kategori'],
              ['TKO', 'Hanya TKO'],
              ['TKNO', 'Hanya TKNO'],
              ['MAGANG', 'Hanya Magang'],
            ] as const
          ).map(([value, label]) => {
            const people = participants.filter((p) => value === 'ALL' || p.category === value);
            return (
              <option key={value} value={value} disabled={people.length === 0}>
                {label} ({people.length.toLocaleString('id-ID')} peserta, {people.filter((p) => p.attended).length.toLocaleString('id-ID')} sudah absen)
              </option>
            );
          })}
        </select>
      </ConfirmDialog>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#102A43]">Data Peserta</h1>
          <p className="mt-0.5 text-sm text-slate-600 tabular-nums">
            {participants.length.toLocaleString('id-ID')} peserta terdaftar
            {permissions.viewDrawData && ' · Aturan kelayakan: TKO otomatis eligible; TKNO & Magang setelah absen'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={downloadParticipantTemplate}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            Template Excel
          </button>
          <button
            type="button"
            onClick={() => {
              exportParticipantsExcel(filtered, winnersMap, permissions.exportCardNumber, undefined, permissions.viewDrawData);
              notify('Export Excel selesai', `${filtered.length} baris peserta diunduh.`, 'success');
            }}
            className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export Excel</span>
          </button>
          {permissions.manageParticipants && (
            <>
              <Link
                href={withBase('/participants/import')}
                className="flex items-center gap-1.5 rounded-lg border border-[#004B87]/30 bg-blue-50/70 px-3 py-2 text-xs font-semibold text-[#004B87] hover:bg-blue-100/70 whitespace-nowrap"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>Import Excel</span>
              </Link>
              <button
                type="button"
                onClick={openAdd}
                className="flex items-center gap-1.5 rounded-lg bg-[#004B87] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#003968] whitespace-nowrap"
              >
                <UserPlus className="h-3.5 w-3.5" />
                <span>Tambah Peserta</span>
              </button>
              {participants.some((p) => p.category === 'TKNO') && (
                <button
                  type="button"
                  onClick={() => setTknoOpen(true)}
                  className="flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 whitespace-nowrap"
                >
                  <Power className="h-3.5 w-3.5" />
                  <span>TKNO Eligible (Lucky Draw YA)</span>
                </button>
              )}
              {participants.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setDeleteScope('ALL');
                    setDeleteAllOpen(true);
                  }}
                  className="flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-100 whitespace-nowrap"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Hapus Peserta</span>
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Cari nama, badge, unit kerja, atau card number..."
              className="w-full rounded-lg border border-slate-200 bg-[#F8FAFD] py-2 pl-9 pr-3 text-sm focus:border-[#0068AC] focus:bg-white focus:outline-none"
            />
          </div>

          <select
            aria-label="Filter kategori"
            value={catFilter}
            onChange={(e) => {
              setCatFilter(e.target.value as 'ALL' | ParticipantCategory);
              setPage(1);
            }}
            className="rounded-lg border border-slate-200 bg-[#F8FAFD] px-3 py-2 text-sm text-[#102A43] focus:border-[#0068AC] focus:outline-none"
          >
            <option value="ALL">Semua Kategori</option>
            <option value="TKO">TKO</option>
            <option value="TKNO">TKNO</option>
            <option value="MAGANG">Magang</option>
          </select>

          <select
            aria-label="Filter unit kerja"
            value={unitFilter}
            onChange={(e) => {
              setUnitFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-200 bg-[#F8FAFD] px-3 py-2 text-sm text-[#102A43] focus:border-[#0068AC] focus:outline-none"
          >
            <option value="ALL">Semua Unit Kerja</option>
            {unitOptions.map((u) => (
              <option key={u} value={u}>
                {u}
              </option>
            ))}
          </select>

          <div className="grid grid-cols-2 gap-2">
            <select
              aria-label="Filter kehadiran"
              value={attendanceFilter}
              onChange={(e) => {
                setAttendanceFilter(e.target.value as 'ALL' | 'ATTENDED' | 'NOT_ATTENDED');
                setPage(1);
              }}
              className="rounded-lg border border-slate-200 bg-[#F8FAFD] px-2 py-2 text-xs text-[#102A43] focus:border-[#0068AC] focus:outline-none"
            >
              <option value="ALL">Kehadiran</option>
              <option value="ATTENDED">Hadir</option>
              <option value="NOT_ATTENDED">Belum</option>
            </select>
            {permissions.viewDrawData && (
            <select
              aria-label="Filter undian"
              value={winFilter}
              onChange={(e) => {
                setWinFilter(e.target.value as 'ALL' | 'ELIGIBLE' | 'WON' | 'DISQUALIFIED');
                setPage(1);
              }}
              className="rounded-lg border border-slate-200 bg-[#F8FAFD] px-2 py-2 text-xs text-[#102A43] focus:border-[#0068AC] focus:outline-none"
            >
              <option value="ALL">Status Undian</option>
              <option value="ELIGIBLE">Eligible</option>
              <option value="WON">Sudah Menang</option>
              <option value="DISQUALIFIED">Gugur</option>
            </select>
            )}
          </div>
        </div>

        {selectedIds.length > 0 && permissions.manageParticipants && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs">
            <span className="font-medium text-[#004B87]">{selectedIds.length} peserta dipilih</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  bulkToggleActive(selectedIds, true);
                  setSelectedIds([]);
                }}
                className="rounded border border-emerald-200 bg-emerald-50 px-2.5 py-1 font-medium text-emerald-700 hover:bg-emerald-100"
              >
                Jadikan Eligible
              </button>
              <button
                type="button"
                onClick={() => {
                  bulkToggleActive(selectedIds, false);
                  setSelectedIds([]);
                }}
                className="rounded border border-amber-200 bg-amber-50 px-2.5 py-1 font-medium text-amber-700 hover:bg-amber-100"
              >
                Jadikan Tidak Eligible
              </button>
              <button
                type="button"
                onClick={() => setSelectedIds([])}
                className="text-slate-500 hover:text-slate-800 px-2 py-1"
              >
                Batal Pilih
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Table */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="overflow-x-auto">
          <table className="table-cards w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-[#F8FAFD] text-xs font-medium text-slate-600">
              <tr>
                <th className="w-10 px-4 py-3">
                  <input
                    type="checkbox"
                    aria-label="Pilih semua halaman ini"
                    checked={pageRows.length > 0 && pageRows.every((p) => selectedIds.includes(p.id))}
                    onChange={toggleSelectAll}
                    className="h-4 w-4 rounded border-slate-300"
                  />
                </th>
                <th className="px-3 py-3">No</th>
                <th className="px-3 py-3">Nama</th>
                <th className="px-3 py-3">Badge</th>
                <th className="px-3 py-3">Unit Kerja</th>
                <th className="px-3 py-3">Card Number</th>
                <th className="px-3 py-3">Kategori</th>
                <th className="px-3 py-3">Kehadiran</th>
                {permissions.viewDrawData && <th className="px-3 py-3">Status Undian</th>}
                {permissions.manageParticipants && <th className="px-4 py-3 text-right">Aksi</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {pageRows.length === 0 ? (
                <tr>
                  <td colSpan={10} className="px-6 py-12 text-center text-sm text-slate-500">
                    Tidak ada peserta yang sesuai dengan filter pencarian.
                  </td>
                </tr>
              ) : (
                pageRows.map((p, idx) => {
                  const win = winnersMap.get(p.id);
                  const rowNo = (safePage - 1) * PAGE_SIZE + idx + 1;
                  return (
                    <tr key={p.id} className={`hover:bg-slate-50/80 ${!p.active ? 'opacity-55' : ''}`}>
                      <td data-label="" className="px-4 py-2.5">
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(p.id)}
                          onChange={() => toggleOne(p.id)}
                          className="h-4 w-4 rounded border-slate-300"
                        />
                      </td>
                      <td data-label="No" className="px-3 py-2.5 font-mono text-xs text-slate-500 tabular-nums">{rowNo}</td>
                      <td data-label="Nama" className="px-3 py-2.5 font-medium text-[#102A43] whitespace-nowrap">{p.name}</td>
                      <td data-label="Badge" className="px-3 py-2.5 font-mono text-xs font-medium text-[#102A43] tabular-nums">
                        {p.badge}
                      </td>
                      <td data-label="Unit Kerja" className="px-3 py-2.5 text-xs text-slate-600 whitespace-nowrap">{p.unitKerja}</td>
                      <td data-label="Kartu" className="px-3 py-2.5 font-mono text-xs text-slate-500 tabular-nums">
                        {permissions.exportCardNumber ? p.cardNumber || '—' : '••••••••'}
                      </td>
                      <td data-label="Kategori" className="px-3 py-2.5 text-xs font-semibold">
                        <span className={p.category === 'TKO' ? 'text-[#004B87]' : 'text-amber-700'}>
                          {p.category}
                        </span>
                      </td>
                      <td data-label="Kehadiran" className="px-3 py-2.5 text-xs">
                        <span className={p.attended ? 'text-emerald-700 font-medium' : 'text-slate-400'}>
                          {p.attended ? 'Hadir' : 'Belum hadir'}
                        </span>
                      </td>
                      {permissions.viewDrawData && (
                      <td data-label="Status Undian" className="px-3 py-2.5 text-xs font-medium whitespace-nowrap">
                        {!p.active ? (
                          <span className="text-slate-400">Tidak eligible</span>
                        ) : win ? (
                          win.status === 'CONFIRMED' ? (
                            <span className="text-amber-700">Menang · {win.prizeProductName}</span>
                          ) : win.status === 'PENDING' ? (
                            <span className="text-orange-600">Menunggu Konfirmasi</span>
                          ) : (
                            <span className="text-red-600">Gugur</span>
                          )
                        ) : canBeDrawn(p) ? (
                          <span className="text-[#0068AC]">Eligible</span>
                        ) : (
                          <span className="text-slate-400">{p.active ? 'Belum eligible' : 'Tidak eligible'}</span>
                        )}
                      </td>
                      )}
                      {permissions.manageParticipants && (
                        <td data-label="Aksi" className="px-4 py-2.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEdit(p)}
                              className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-[#004B87]"
                              title="Edit peserta"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => toggleParticipantActive(p.id)}
                              className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-amber-600"
                              title={p.active ? 'Jadikan tidak eligible' : 'Jadikan eligible'}
                            >
                              <Power className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDel(p)}
                              className="rounded p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600"
                              title="Hapus peserta"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-2 border-t border-slate-200 px-4 py-3 text-xs text-slate-600">
          <span className="tabular-nums">
            Menampilkan {pageRows.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1}–
            {(safePage - 1) * PAGE_SIZE + pageRows.length} dari {filtered.length.toLocaleString('id-ID')} peserta
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="rounded-md border border-slate-200 p-1.5 hover:bg-slate-50 disabled:opacity-40"
              aria-label="Halaman sebelumnya"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="px-2 font-mono font-medium tabular-nums">
              {safePage} / {totalPages}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="rounded-md border border-slate-200 p-1.5 hover:bg-slate-50 disabled:opacity-40"
              aria-label="Halaman berikutnya"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Add/Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-[#102A43]">
                {editing ? 'Edit Data Peserta' : 'Tambah Peserta Manual'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSave} className="space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Nama Lengkap *</label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0068AC] focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Badge (Teks) *</label>
                  <input
                    type="text"
                    required
                    placeholder="001234"
                    value={form.badge}
                    onChange={(e) => setForm({ ...form, badge: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono focus:border-[#0068AC] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Kategori *</label>
                  <select
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value as ParticipantCategory })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0068AC] focus:outline-none"
                  >
                    <option value="TKO">TKO (Berhak Topi)</option>
                    <option value="TKNO">TKNO</option>
                    <option value="MAGANG">Magang</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Unit Kerja *</label>
                <input
                  type="text"
                  required
                  list="pim-unit-list"
                  value={form.unitKerja}
                  onChange={(e) => setForm({ ...form, unitKerja: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0068AC] focus:outline-none"
                />
                <datalist id="pim-unit-list">
                  {unitOptions.map((u) => (
                    <option key={u} value={u} />
                  ))}
                </datalist>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Card Number RFID (Opsional)</label>
                <input
                  type="text"
                  placeholder="0009876543"
                  value={form.cardNumber}
                  onChange={(e) => setForm({ ...form, cardNumber: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono focus:border-[#0068AC] focus:outline-none"
                />
                <p className="mt-1 text-[11px] text-slate-500">
                  Disimpan sebagai teks agar angka nol di depan tidak hilang.
                </p>
              </div>
              <label className="flex items-center gap-2 text-xs text-slate-700">
                <input
                  type="checkbox"
                  checked={form.active}
                  onChange={(e) => setForm({ ...form, active: e.target.checked })}
                  className="h-4 w-4 rounded border-slate-300"
                />
                Eligible (ikut undian)
              </label>
              <p className="-mt-2 text-[11px] text-slate-500">
                TKO dan TKNO yang eligible ikut undian tanpa absen. Magang harus absen dulu.
              </p>
              {formError && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                  {formError}
                </div>
              )}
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
                  Simpan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirmDel)}
        title="Hapus Data Peserta?"
        description={`Peserta "${confirmDel?.name}" (Badge ${confirmDel?.badge}) akan dihapus dari acara ini. Peserta yang sudah terlibat pengundian resmi akan dilindungi dan tidak dapat dihapus.`}
        confirmText="Ya, Hapus"
        variant="danger"
        onCancel={() => setConfirmDel(null)}
        onConfirm={() => {
          if (confirmDel) void deleteParticipant(confirmDel.id); // failure is toasted by the store
          setConfirmDel(null);
        }}
      />
    </div>
  );
};

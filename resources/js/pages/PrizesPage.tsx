import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Edit3,
  Plus,
  Trash2,
  Trophy,
  Upload,
  X,
} from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog.tsx';
import { PRIZE_PHOTOS } from '../data/prizePhotos.ts';
import { PrizeVisual } from '../components/PrizeVisual.tsx';
import { usePimStore } from '../store/usePimStore.tsx';
import type { Prize } from '../types/index.ts';

export const PrizesPage: React.FC = () => {
  const {
    activePrizes,
    permissions,
    addPrize,
    updatePrize,
    deletePrize,
    duplicatePrize,
    reorderPrizes,
    getPrizeStats,
    notify,
  } = usePimStore();

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Prize | null>(null);
  const [formErr, setFormErr] = useState('');
  const [confirmDel, setConfirmDel] = useState<Prize | null>(null);

  const [form, setForm] = useState({
    tierName: '',
    productName: '',
    description: '',
    quota: 1,
    imageUrl: '',
    listImageUrl: '',
    imageFile: null as File | null,
    svgKey: 'gift' as Prize['svgKey'],
    cardTheme: 'ROYAL_BLUE' as Prize['cardTheme'],
    animationPreset: 'CINEMATIC' as Prize['animationPreset'],
    drawStyle: 'REEL' as NonNullable<Prize['drawStyle']>,
    boxStyle: '' as Prize['boxStyle'] | '',
    isGrandPrize: false,
    active: true,
  });

  const openCreate = () => {
    setEditing(null);
    setFormErr('');
    setForm({
      tierName: `Hadiah ${activePrizes.length + 1}`,
      productName: '',
      description: '',
      quota: 1,
      imageUrl: '',
      listImageUrl: '',
      imageFile: null,
      svgKey: 'gift',
      cardTheme: 'ROYAL_BLUE',
      animationPreset: 'CINEMATIC',
      drawStyle: 'REEL',
      boxStyle: '',
      isGrandPrize: false,
      active: true,
    });
    setModalOpen(true);
  };

  const openEdit = (p: Prize) => {
    setEditing(p);
    setFormErr('');
    setForm({
      tierName: p.tierName,
      productName: p.productName,
      description: p.description,
      quota: p.quota,
      imageUrl: p.imageUrl || '',
      listImageUrl: p.listImageUrl || '',
      imageFile: null,
      svgKey: p.svgKey || 'gift',
      cardTheme: p.cardTheme,
      animationPreset: p.animationPreset,
      drawStyle: p.drawStyle ?? 'REEL',
      boxStyle: p.boxStyle ?? '',
      isGrandPrize: p.isGrandPrize,
      active: p.active,
    });
    setModalOpen(true);
  };

  const handleImageUpload = (file: File) => {
    if (file.size > 1_500_000) {
      notify('Ukuran gambar terlalu besar', 'Maksimal 1,5 MB untuk penyimpanan lokal.', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setForm((prev) => ({ ...prev, imageUrl: reader.result as string, listImageUrl: '', imageFile: file })); // data URL = preview only
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormErr('');
    if (!form.tierName.trim() || !form.productName.trim()) {
      setFormErr('Nama tingkatan dan nama hadiah wajib diisi.');
      return;
    }
    if (form.quota < 1) {
      setFormErr('Kuota minimal 1 pemenang.');
      return;
    }
    const payload = {
      ...form,
      // a freshly picked file travels as a file; otherwise the stored path is kept (or cleared with null)
      imageUrl: form.imageFile ? undefined : form.imageUrl || null,
      listImageUrl: form.imageFile ? undefined : form.listImageUrl || null,
      boxStyle: form.boxStyle || null,
    };
    const res = await (editing ? updatePrize(editing.id, payload) : addPrize(payload));
    if (!res.ok) {
      setFormErr(res.error || (editing ? 'Gagal memperbarui hadiah.' : 'Gagal menyimpan hadiah.'));
      return;
    }
    setModalOpen(false);
  };

  const movePrize = (index: number, delta: number) => {
    const target = index + delta;
    if (target < 0 || target >= activePrizes.length) return;
    const ids = activePrizes.map((p) => p.id);
    const [item] = ids.splice(index, 1);
    ids.splice(target, 0, item);
    reorderPrizes(ids);
  };

  const totalQuota = activePrizes.reduce((acc, p) => acc + p.quota, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#102A43]">Data Hadiah</h1>
          <p className="mt-0.5 text-sm text-slate-600 tabular-nums">
            {activePrizes.length} kategori hadiah · Total kuota {totalQuota} pemenang · Atur urutan pengundian sesuai susunan acara.
          </p>
        </div>
        {permissions.managePrizes && (
          <button
            type="button"
            onClick={openCreate}
            className="flex items-center gap-2 rounded-lg bg-[#004B87] px-4 py-2 text-sm font-semibold text-white hover:bg-[#003968] whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            <span>Tambah Hadiah</span>
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        {activePrizes.map((prize, idx) => {
          const st = getPrizeStats(prize.id, 'OFFICIAL');
          const pct = st.quota > 0 ? Math.round((st.active / st.quota) * 100) : 0;

          return (
            <div
              key={prize.id}
              className={`rounded-xl border bg-white overflow-hidden flex flex-col ${
                prize.isGrandPrize ? 'border-[#F7B928] ring-1 ring-[#F7B928]/35' : 'border-slate-200'
              }`}
            >
              <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#031B3A]">
                <PrizeVisual
                  prize={{ ...prize, imageUrl: prize.listImageUrl || prize.imageUrl }}
                  className="h-full w-full"
                  darkBg
                />
                <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#031B3A]/90 to-transparent" />
                <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between text-white">
                  <div>
                    <div className="text-[11px] font-medium text-[#FFE394] flex items-center gap-1.5">
                      {prize.isGrandPrize && <Trophy className="h-3.5 w-3.5" />}
                      <span>
                        Urutan #{prize.order} · {prize.tierName}
                        {prize.drawStyle === 'BOX_3D' && ' · Box 3D'}
                      </span>
                    </div>
                    <div className="text-lg font-bold leading-tight">{prize.productName}</div>
                  </div>
                </div>
              </div>

              <div className="p-4 flex-1 flex flex-col justify-between">
                <div>
                  <p className="text-xs text-slate-600 line-clamp-2 min-h-[32px]">
                    {prize.description || 'Kategori hadiah acara PT Pupuk Iskandar Muda.'}
                  </p>
                  <div className="mt-4 grid grid-cols-3 gap-2 border-t border-slate-100 pt-3 text-center">
                    <div>
                      <div className="font-mono text-base font-bold text-[#102A43] tabular-nums">
                        {st.quota}
                      </div>
                      <div className="text-[11px] text-slate-500">Kuota</div>
                    </div>
                    <div>
                      <div className="font-mono text-base font-bold text-emerald-700 tabular-nums">
                        {st.confirmed}
                      </div>
                      <div className="text-[11px] text-slate-500">Sah</div>
                    </div>
                    <div>
                      <div className="font-mono text-base font-bold text-[#0068AC] tabular-nums">
                        {st.remaining}
                      </div>
                      <div className="text-[11px] text-slate-500">Sisa</div>
                    </div>
                  </div>
                  <div className="mt-3 h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className={`h-full transition-all ${
                        prize.isGrandPrize ? 'bg-[#F7B928]' : 'bg-[#0068AC]'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>

                {permissions.managePrizes && (
                  <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => movePrize(idx, -1)}
                        className="rounded border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50 disabled:opacity-35"
                        title="Naikkan urutan"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === activePrizes.length - 1}
                        onClick={() => movePrize(idx, 1)}
                        className="rounded border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50 disabled:opacity-35"
                        title="Turunkan urutan"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEdit(prize)}
                        className="rounded p-1.5 text-slate-600 hover:bg-slate-100 hover:text-[#004B87]"
                        title="Edit hadiah"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => duplicatePrize(prize.id)}
                        className="rounded p-1.5 text-slate-600 hover:bg-slate-100 hover:text-[#004B87]"
                        title="Duplikasi hadiah"
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDel(prize)}
                        className="rounded p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600"
                        title="Hapus hadiah"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Modal Add/Edit Prize */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4">
          <div className="w-full max-w-lg rounded-xl bg-white p-6 shadow-2xl border border-slate-200 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-[#102A43]">
                {editing ? 'Edit Kategori Hadiah' : 'Tambah Kategori Hadiah'}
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
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Tingkatan Hadiah *</label>
                  <input
                    type="text"
                    required
                    placeholder="Hadiah 6"
                    value={form.tierName}
                    onChange={(e) => setForm({ ...form, tierName: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0068AC] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Jumlah Pemenang *</label>
                  <input
                    type="number"
                    min={1}
                    max={50}
                    required
                    value={form.quota}
                    onChange={(e) => setForm({ ...form, quota: Number(e.target.value) })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono focus:border-[#0068AC] focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Nama Produk Hadiah *</label>
                <input
                  type="text"
                  required
                  placeholder="Sepeda Motor / Smart TV 55 Inch"
                  value={form.productName}
                  onChange={(e) => setForm({ ...form, productName: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0068AC] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Deskripsi Singkat</label>
                <textarea
                  rows={2}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0068AC] focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Tema Kartu</label>
                  <select
                    value={form.cardTheme}
                    onChange={(e) => setForm({ ...form, cardTheme: e.target.value as Prize['cardTheme'] })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0068AC] focus:outline-none"
                  >
                    <option value="ROYAL_BLUE">Royal Blue</option>
                    <option value="SAPPHIRE">Sapphire</option>
                    <option value="GOLD_PRESTIGE">Gold Prestige</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Preset Animasi</label>
                  <select
                    value={form.animationPreset}
                    onChange={(e) => setForm({ ...form, animationPreset: e.target.value as Prize['animationPreset'] })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0068AC] focus:outline-none"
                  >
                    <option value="CLASSIC">Classic</option>
                    <option value="CINEMATIC">Cinematic</option>
                    <option value="GOLDEN_MOMENT">The Golden Moment</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Gaya Animasi Undian</label>
                <select
                  value={form.drawStyle}
                  onChange={(e) => setForm({ ...form, drawStyle: e.target.value as NonNullable<Prize['drawStyle']> })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0068AC] focus:outline-none"
                >
                  <option value="REEL">Default — Tiket Reel (cepat, ±6 detik)</option>
                  <option value="BOX_3D">Box 3D — kotak misteri three.js (±17 detik)</option>
                </select>
              </div>
              {form.drawStyle === 'BOX_3D' && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Warna Box</label>
                  <select
                    value={form.boxStyle}
                    onChange={(e) => setForm({ ...form, boxStyle: e.target.value as Prize['boxStyle'] | '' })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0068AC] focus:outline-none"
                  >
                    <option value="">Otomatis (Biru PIM)</option>
                    <option value="BLUE">Biru PIM + lakban emas — hadiah biasa</option>
                    <option value="RED_GOLD">Merah + lakban emas — hadiah besar</option>
                    <option value="BLACK_GOLD">Hitam + lakban emas — Grand Prize</option>
                    <option value="KRAFT">Kardus cokelat + lakban kuning</option>
                  </select>
                </div>
              )}
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Gambar Hadiah (Opsional)</label>
                <select
                  value={PRIZE_PHOTOS.find((ph) => ph.imageUrl === form.imageUrl)?.imageUrl ?? ''}
                  onChange={(e) => {
                    const ph = PRIZE_PHOTOS.find((x) => x.imageUrl === e.target.value);
                    setForm((prev) => ({
                      ...prev,
                      imageUrl: ph?.imageUrl ?? '',
                      listImageUrl: ph?.listImageUrl ?? '',
                      imageFile: null,
                      productName: prev.productName.trim() || ph?.name || '',
                    }));
                  }}
                  className="mb-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0068AC] focus:outline-none"
                >
                  <option value="">— Pilih foto hadiah bawaan —</option>
                  {PRIZE_PHOTOS.map((ph) => (
                    <option key={ph.imageUrl} value={ph.imageUrl}>
                      {ph.name}
                    </option>
                  ))}
                </select>
                <div className="flex items-center gap-3">
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50">
                    <Upload className="h-3.5 w-3.5" />
                    <span>Upload Gambar</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handleImageUpload(f);
                      }}
                    />
                  </label>
                  {form.imageUrl && (
                    <button
                      type="button"
                      onClick={() => setForm((prev) => ({ ...prev, imageUrl: '', listImageUrl: '', imageFile: null }))}
                      className="text-xs text-red-600 hover:underline"
                    >
                      Hapus gambar
                    </button>
                  )}
                </div>
              </div>
              <label className="flex items-center gap-2 text-sm text-[#102A43]">
                <input
                  type="checkbox"
                  checked={form.isGrandPrize}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      isGrandPrize: e.target.checked,
                      cardTheme: e.target.checked ? 'GOLD_PRESTIGE' : form.cardTheme,
                      animationPreset: e.target.checked ? 'GOLDEN_MOMENT' : form.animationPreset,
                    })
                  }
                  className="h-4 w-4 rounded border-slate-300"
                />
                Tandai sebagai Grand Door Prize (Tema The Golden Moment)
              </label>

              {formErr && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                  {formErr}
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
                  Simpan Hadiah
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirmDel)}
        title="Hapus Kategori Hadiah?"
        description={`Hadiah "${confirmDel?.tierName} — ${confirmDel?.productName}" akan dihapus dari daftar. Hadiah yang sudah memiliki riwayat pengundian resmi tidak dapat dihapus.`}
        confirmText="Ya, Hapus"
        variant="danger"
        onCancel={() => setConfirmDel(null)}
        onConfirm={() => {
          if (confirmDel) void deletePrize(confirmDel.id); // failure is toasted by the store
          setConfirmDel(null);
        }}
      />
    </div>
  );
};

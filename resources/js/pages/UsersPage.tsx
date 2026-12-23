import { withBase } from '../lib/http.ts';
import React, { useState } from 'react';
import { Copy, KeyRound, Pencil, Plus, Power, RotateCcw, ShieldOff, X } from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog.tsx';
import { usePimStore } from '../store/usePimStore.tsx';
import { ROLE_LABELS, type UserRole } from '../types/index.ts';

export const UsersPage: React.FC = () => {
  const {
    state,
    permissions,
    addUser,
    updateUserRole,
    updateUser,
    resetUserPassword,
    toggleUserActive,
    createStageToken,
    revokeStageToken,
    activeEvent,
    notify,
  } = usePimStore();

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    name: '',
    username: '',
    email: '',
    role: 'SUPER_ADMIN' as UserRole,
    unit: 'SDM & Umum',
    password: '',
  });
  const [editingId, setEditingId] = useState<string | null>(null);
  const [resetTarget, setResetTarget] = useState<{ id: string; name: string } | null>(null);
  const [tokenLabel, setTokenLabel] = useState('');
  // The plain token exists only in this answer (the server keeps just a hash), so it is shown once.
  const [freshToken, setFreshToken] = useState<string | null>(null);

  const handleAddUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.username.trim()) return;
    const res = editingId ? await updateUser(editingId, form) : await addUser(form);
    if (!res.ok) return; // the store shows why
    closeModal();
  };

  const closeModal = () => {
    setModalOpen(false);
    setEditingId(null);
    setForm({ name: '', username: '', email: '', role: 'SUPER_ADMIN', unit: 'SDM & Umum', password: '' });
  };

  const openEdit = (u: (typeof state.users)[number]) => {
    setEditingId(u.id);
    setForm({ name: u.name, username: u.username, email: u.email, role: u.role, unit: u.unit, password: '' });
    setModalOpen(true);
  };

  const handleAddToken = async () => {
    const created = await createStageToken(tokenLabel || 'Layar Panggung Baru');
    if (created?.token) setFreshToken(created.token);
    setTokenLabel('');
  };

  const copy = (text: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    notify('Tautan disalin', undefined, 'success');
  };
  const stageLink = freshToken ? `${window.location.origin}${withBase(`/stage/${activeEvent.id}`)}?token=${freshToken}` : '';
  const attendanceLink = freshToken ? `${window.location.origin}${withBase(`/attendance-display/${activeEvent.id}`)}?token=${freshToken}` : '';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#102A43]">Akun Pengguna &amp; Token Layar</h1>
          <p className="mt-0.5 text-sm text-slate-600">
            Atur peran akses panitia dan kelola token akses khusus layar LED panggung.
          </p>
        </div>
        {permissions.manageUsers && (
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="flex items-center gap-1.5 rounded-lg bg-[#004B87] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#003968]"
          >
            <Plus className="h-4 w-4" />
            <span>Tambah Akun</span>
          </button>
        )}
      </div>

      {/* Users Table */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="overflow-x-auto">
          <table className="table-cards w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-[#F8FAFD] text-xs font-medium text-slate-600">
              <tr>
                <th className="px-4 py-3">Nama</th>
                <th className="px-3 py-3">Username / Email</th>
                <th className="px-3 py-3">Unit Kerja</th>
                <th className="px-3 py-3">Peran</th>
                <th className="px-3 py-3">Status</th>
                {permissions.manageUsers && <th className="px-4 py-3 text-right">Aksi</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {state.users.map((u) => (
                <tr key={u.id} className={!u.active ? 'opacity-55' : ''}>
                  <td data-label="Nama" className="px-4 py-3 font-medium text-[#102A43]">{u.name}</td>
                  <td data-label="Username / Email" className="px-3 py-3 text-xs">
                    <div className="font-mono text-[#102A43]">{u.username}</div>
                    <div className="text-slate-500">{u.email}</div>
                  </td>
                  <td data-label="Unit Kerja" className="px-3 py-3 text-xs text-slate-600">{u.unit}</td>
                  <td data-label="Peran" className="px-3 py-3 text-xs">
                    {permissions.manageUsers ? (
                      <select
                        value={u.role}
                        onChange={(e) => updateUserRole(u.id, e.target.value as UserRole)}
                        className="rounded border border-slate-200 bg-white px-2 py-1 text-xs font-medium"
                      >
                        {(Object.keys(ROLE_LABELS) as UserRole[])
                          .filter((r) => r !== 'STAGE_DISPLAY')
                          .map((r) => (
                            <option key={r} value={r}>
                              {ROLE_LABELS[r]}
                            </option>
                          ))}
                      </select>
                    ) : (
                      <span className="font-medium text-[#004B87]">{ROLE_LABELS[u.role]}</span>
                    )}
                  </td>
                  <td data-label="Status" className="px-3 py-3 text-xs font-medium">
                    <span className={u.active ? 'text-emerald-700' : 'text-slate-400'}>
                      {u.active ? 'Aktif' : 'Nonaktif'}
                    </span>
                  </td>
                  {permissions.manageUsers && (
                    <td data-label="Aksi" className="px-4 py-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openEdit(u)}
                        className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-[#004B87]"
                        title="Edit akun"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setResetTarget({ id: u.id, name: u.name })}
                        className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-[#004B87]"
                        title="Reset password"
                      >
                        <RotateCcw className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleUserActive(u.id)}
                        className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-amber-600"
                        title={u.active ? 'Nonaktifkan' : 'Aktifkan'}
                      >
                        <Power className="h-4 w-4" />
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Stage Display Tokens */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-[#102A43] flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-[#0068AC]" />
              Token Layar Panggung (Stage Display)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Token memiliki masa berlaku dan dapat dicabut sewaktu-waktu. Layar panggung tidak memiliki akses ke dashboard admin.
            </p>
          </div>
          {permissions.manageUsers && (
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={tokenLabel}
                onChange={(e) => setTokenLabel(e.target.value)}
                placeholder="Nama layar (mis. Proyektor Kiri)"
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs focus:border-[#0068AC] focus:outline-none"
              />
              <button
                type="button"
                onClick={handleAddToken}
                className="rounded-lg bg-[#004B87] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#003968] whitespace-nowrap"
              >
                Buat Token
              </button>
            </div>
          )}
        </div>

        {freshToken && (
          <div className="mb-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900" role="status">
            <div className="font-semibold">Catat tautan ini sekarang. Token tidak akan ditampilkan lagi.</div>
            {[
              ['Live Stage', stageLink],
              ['Monitor Absensi', attendanceLink],
            ].map(([label, link]) => (
              <div key={label} className="mt-2 flex items-center gap-2">
                <span className="w-28 shrink-0 font-medium">{label}</span>
                <input readOnly value={link} className="min-w-0 flex-1 rounded border border-amber-200 bg-white px-2 py-1 font-mono text-[11px]" />
                <button type="button" onClick={() => copy(link)} className="rounded bg-[#004B87] p-1.5 text-white hover:bg-[#003968]" aria-label={`Salin tautan ${label}`}>
                  <Copy className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
            <button type="button" onClick={() => setFreshToken(null)} className="mt-2 text-[11px] font-medium underline">
              Sudah dicatat, sembunyikan
            </button>
          </div>
        )}

        <div className="divide-y divide-slate-100 border-t border-slate-100">
          {state.stageTokens.map((t) => (
            <div key={t.id} className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 py-3 text-xs">
              <div>
                <div className="font-semibold text-[#102A43]">
                  {t.label}{' '}
                  <span className={t.revoked ? 'text-red-600' : 'text-emerald-700'}>
                    · {t.revoked ? 'Dicabut' : 'Aktif'}
                  </span>
                </div>
                <div className="mt-0.5 font-mono text-slate-500">
                  Pairing: <strong className="text-[#102A43]">{t.pairingCode}</strong> · Berlaku s/d{' '}
                  {new Date(t.expiresAt).toLocaleDateString('id-ID')}
                </div>
              </div>
              {permissions.manageUsers && !t.revoked && (
                <button
                  type="button"
                  onClick={() => revokeStageToken(t.id)}
                  className="inline-flex items-center gap-1 rounded border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-100 self-start sm:self-auto"
                >
                  <ShieldOff className="h-3.5 w-3.5" />
                  Cabut Akses
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Add User Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-2xl border border-slate-200">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-[#102A43]">{editingId ? 'Edit Akun Pengguna' : 'Tambah Akun Pengguna'}</h3>
              <button type="button" onClick={closeModal} className="rounded p-1 hover:bg-slate-100">
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleAddUser} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Nama Lengkap *</label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Username *</label>
                  <input
                    type="text"
                    required
                    value={form.username}
                    onChange={(e) => setForm({ ...form, username: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Peran</label>
                  <select
                    value={form.role}
                    onChange={(e) => setForm({ ...form, role: e.target.value as UserRole })}
                    className="w-full rounded-lg border border-slate-300 px-2 py-2 text-xs"
                  >
                    {(Object.keys(ROLE_LABELS) as UserRole[])
                      .filter((r) => r !== 'STAGE_DISPLAY')
                      .map((r) => (
                        <option key={r} value={r}>
                          {ROLE_LABELS[r]}
                        </option>
                      ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Email</label>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Unit Kerja</label>
                <input
                  type="text"
                  value={form.unit}
                  onChange={(e) => setForm({ ...form, unit: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              {!editingId && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Password</label>
                  <input
                    type="password"
                    autoComplete="new-password"
                    minLength={8}
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                    placeholder="Kosongkan untuk dibuatkan password acak"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                  <p className="mt-1 text-[11px] text-slate-500">Minimal 8 karakter.</p>
                </div>
              )}
              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={closeModal}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  onClick={() => {
                    if (!form.name.trim()) notify('Nama wajib diisi', undefined, 'error');
                  }}
                  className="rounded-lg bg-[#004B87] px-4 py-2 text-xs font-semibold text-white"
                >
                  Simpan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={resetTarget !== null}
        title="Reset Password?"
        description={`Password lama ${resetTarget?.name ?? ''} langsung tidak berlaku. Password sementara baru akan ditampilkan satu kali.`}
        confirmText="Ya, Reset Password"
        variant="warning"
        onCancel={() => setResetTarget(null)}
        onConfirm={() => {
          if (resetTarget) void resetUserPassword(resetTarget.id);
          setResetTarget(null);
        }}
      />
    </div>
  );
};

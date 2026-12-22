import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff, Lock, ShieldCheck, User } from 'lucide-react';
import { PIM_LOGO_URL, STAGE_BACKDROP_URL } from '../data/seedData.ts';
import { usePimStore } from '../store/usePimStore.tsx';

export const LoginPage: React.FC = () => {
  const { login, activeEvent, notify } = usePimStore();
  const navigate = useNavigate();

  const [username, setUsername] = useState('superadmin');
  const [password, setPassword] = useState('pim2026');
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!username.trim()) {
      setError('Username wajib diisi.');
      return;
    }
    if (password.trim().length < 4) {
      setError('Kata sandi minimal 4 karakter.');
      return;
    }
    setLoading(true);
    window.setTimeout(() => {
      const ok = login(username.trim(), 'SUPER_ADMIN');
      setLoading(false);
      if (!ok) {
        setError('Username tidak sesuai. Gunakan: superadmin');
        return;
      }
      notify('Selamat datang, Super Admin', undefined, 'success');
      navigate('/dashboard');
    }, 220);
  };

  return (
    <div className="min-h-screen w-full grid lg:grid-cols-12 bg-[#F3F7FC]">
      {/* Left Corporate Showcase */}
      <div className="relative hidden lg:flex lg:col-span-7 flex-col justify-between overflow-hidden bg-[#031B3A] p-12 text-white">
        <img
          src={STAGE_BACKDROP_URL}
          alt=""
          referrerPolicy="no-referrer"
          className="absolute inset-0 h-full w-full object-cover opacity-55"
        />
        <div className="absolute inset-0 bg-gradient-to-br from-[#031B3A]/92 via-[#004B87]/65 to-[#031B3A]/95" />

        <div className="relative z-10 flex items-center gap-4">
          <div className="flex h-16 w-16 items-center justify-center shrink-0">
            <img
              src={PIM_LOGO_URL}
              alt="Logo resmi PT Pupuk Iskandar Muda"
              className="h-full w-full object-contain drop-shadow-[0_6px_18px_rgba(0,0,0,0.45)]"
            />
          </div>
          <div>
            <div className="text-xs font-medium tracking-widest text-[#FFE394] uppercase">
              PT Pupuk Iskandar Muda
            </div>
            <div className="font-[var(--font-stage)] text-xl font-bold tracking-tight text-white">
              PIM Event Management System
            </div>
          </div>
        </div>

        <div className="relative z-10 max-w-xl">
          <div className="text-sm font-medium text-[#FFE394]">
            {activeEvent.name} · {activeEvent.year}
          </div>
          <h1 className="mt-3 font-[var(--font-stage)] text-4xl font-bold leading-tight tracking-tight text-white [text-wrap:balance]">
            Sistem Acara, Absensi RFID &amp; Lucky Draw
          </h1>
          <p className="mt-4 text-base leading-relaxed text-blue-100/90">
            Kelola data peserta, absensi RFID dan distribusi topi TKO, hadiah, hingga pengundian Lucky Draw dengan animasi panggung interaktif PT Pupuk Iskandar Muda.
          </p>
        </div>

        <div className="relative z-10 flex items-center justify-between text-xs text-blue-200/70">
          <span>Krueng Geukueh, Aceh Utara · Indonesia</span>
          <span className="flex items-center gap-1.5">
            <ShieldCheck className="h-4 w-4 text-[#FFCC00]" />
            Satu peserta hanya dapat menang satu kali per acara
          </span>
        </div>
      </div>

      {/* Right Sign-in Panel */}
      <div className="flex lg:col-span-5 flex-col justify-center px-6 py-10 sm:px-12 lg:px-14 bg-white">
        <div className="mx-auto w-full max-w-md">
          <div className="flex items-center gap-3 lg:hidden mb-8">
            <img src={PIM_LOGO_URL} alt="Logo PT Pupuk Iskandar Muda" className="h-12 w-12 object-contain" />
            <div>
              <div className="text-xs font-semibold text-[#004B87]">PT Pupuk Iskandar Muda</div>
              <div className="text-base font-bold text-[#102A43]">PIM Event Management System</div>
            </div>
          </div>

          <h2 className="text-2xl font-bold tracking-tight text-[#102A43]">
            Masuk Super Admin
          </h2>
          <p className="mt-1.5 text-sm text-slate-600">
            Satu akses penuh untuk mengelola peserta, absensi RFID, hadiah, dan Lucky Draw.
          </p>

          <form onSubmit={handleSubmit} className="mt-7 space-y-4">
            <div>
              <label htmlFor="login-username" className="block text-sm font-medium text-[#102A43] mb-1.5">
                Username
              </label>
              <div className="relative">
                <User className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  id="login-username"
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="superadmin"
                  className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-10 pr-3.5 text-sm text-[#102A43] focus:border-[#0068AC] focus:outline-none focus:ring-2 focus:ring-[#0068AC]/15"
                />
              </div>
            </div>

            <div>
              <label htmlFor="login-password" className="block text-sm font-medium text-[#102A43] mb-1.5">
                Kata Sandi
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  id="login-password"
                  type={showPass ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Masukkan kata sandi"
                  className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-10 pr-10 text-sm text-[#102A43] focus:border-[#0068AC] focus:outline-none focus:ring-2 focus:ring-[#0068AC]/15"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  aria-label={showPass ? 'Sembunyikan sandi' : 'Lihat sandi'}
                >
                  {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {error && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#004B87] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#003968] disabled:opacity-60"
            >
              <span>{loading ? 'Memproses...' : 'Masuk ke Dashboard'}</span>
              {!loading && <ArrowRight className="h-4 w-4" />}
            </button>
          </form>

          <div className="mt-6 rounded-lg border border-slate-200 bg-[#F8FAFD] px-4 py-3 text-xs text-slate-600">
            Akun default: <strong className="font-mono text-[#102A43]">superadmin</strong> · sandi minimal 4 karakter.
          </div>

          <div className="mt-6 text-center text-xs text-slate-400">
            Ingin langsung membuka layar panggung LED?{' '}
            <button
              type="button"
              onClick={() => navigate(`/stage/${activeEvent.id}`)}
              className="font-medium text-[#004B87] hover:underline"
            >
              Buka Live Stage
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

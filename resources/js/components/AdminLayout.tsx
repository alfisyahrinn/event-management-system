import React, { useEffect, useState } from 'react';
import { Link, router, usePage } from '@inertiajs/react';
import {
  Award,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Gift,
  LayoutDashboard,
  LogOut,
  Menu,
  MonitorPlay,
  ScanLine,
  SlidersHorizontal,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import { PIM_LOGO_URL } from '../data/constants.ts';
import { usePimStore } from '../store/usePimStore.tsx';
import { ROLE_LABELS } from '../types/index.ts';
import { PageSkeleton } from './PageSkeleton.tsx';
import { stripBase, withBase } from '../lib/http.ts';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, perm: 'viewDrawData' },
  { to: '/participants', label: 'Peserta', icon: Users },
  { to: '/prizes', label: 'Hadiah', icon: Gift, perm: 'viewDrawData' },
  { to: '/attendance', label: 'Absensi RFID', icon: ScanLine },
  { to: '/lucky-draw/control', label: 'Lucky Draw', icon: SlidersHorizontal, perm: 'viewDrawData' },
  { to: '/winners', label: 'Pemenang', icon: Award, perm: 'viewDrawData' },
  { to: '/events', label: 'Acara', icon: CalendarDays, perm: 'manageEvents' },
  { to: '/users', label: 'Akun', icon: UserCog, perm: 'manageUsers' },
] as const;

export const AdminLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    state,
    activeEvent,
    permissions,
    logout,
    connectedStages,
    setDrawMode,
    notify,
  } = usePimStore();
  const { url } = usePage();
  const pathname = stripBase(url.split('?')[0]);

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [clock, setClock] = useState('');

  useEffect(() => {
    const updateClock = () => {
      const now = new Date();
      setClock(
        now.toLocaleTimeString('id-ID', {
          timeZone: 'Asia/Jakarta',
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: false,
        }) + ' WIB',
      );
    };
    updateClock();
    const timer = window.setInterval(updateClock, 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  // Skeleton while the next page loads (menu clicks only, not saves or background refreshes)
  const [navigating, setNavigating] = useState(false);
  useEffect(() => {
    const offStart = router.on('start', (event) => {
      const visit = event.detail.visit;
      setNavigating(visit.method === 'get' && !visit.only?.length);
    });
    const offFinish = router.on('finish', () => setNavigating(false));
    return () => {
      offStart();
      offFinish();
    };
  }, []);

  const stageHref = `/stage/${activeEvent.id}`;
  const isSim = state.activeDrawMode === 'SIMULATION';

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[#031B3A] text-white">
      {/* Brand */}
      <div className={`flex items-center gap-3 border-b border-white/10 px-4 py-4 ${collapsed ? 'justify-center' : ''}`}>
        <div className="flex h-10 w-10 shrink-0 items-center justify-center">
          <img
            src={PIM_LOGO_URL}
            alt="Logo PT Pupuk Iskandar Muda"
            className="h-full w-full object-contain drop-shadow-[0_2px_6px_rgba(0,0,0,0.45)]"
          />
        </div>
        {!collapsed && (
          <div className="min-w-0">
            <div className="truncate text-sm font-bold tracking-tight text-white">PIM Event</div>
            <div className="truncate text-[11px] text-[#FFE394]">PT Pupuk Iskandar Muda</div>
          </div>
        )}
      </div>

      {/* Clean 7-Item Flat Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {NAV_ITEMS.filter((item) => !('perm' in item) || permissions[item.perm]).map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.to}
              href={withBase(item.to)}
              title={collapsed ? item.label : undefined}
              className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                collapsed ? 'justify-center' : ''
              } ${
                pathname === item.to || pathname.startsWith(`${item.to}/`)
                  ? 'bg-[#0068AC] text-white shadow-sm'
                  : 'text-blue-100/80 hover:bg-white/10 hover:text-white'
              }`}
            >
              <Icon className="h-4.5 w-4.5 shrink-0" />
              {!collapsed && <span className="truncate">{item.label}</span>}
            </Link>
          );
        })}
      </nav>

      {/* Bottom Controls */}
      <div className="border-t border-white/10 p-3 space-y-1">
        <button
          type="button"
          onClick={() => setCollapsed((v) => !v)}
          className={`hidden lg:flex w-full items-center gap-3 rounded-lg px-3 py-2 text-xs font-medium text-blue-200/75 hover:bg-white/10 hover:text-white whitespace-nowrap ${
            collapsed ? 'justify-center' : ''
          }`}
        >
          {collapsed ? <ChevronRight className="h-4 w-4 shrink-0" /> : <ChevronLeft className="h-4 w-4 shrink-0" />}
          {!collapsed && <span>Ciutkan Sidebar</span>}
        </button>
        <button
          type="button"
          onClick={logout}
          className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-red-200 hover:bg-red-500/15 hover:text-white whitespace-nowrap ${
            collapsed ? 'justify-center' : ''
          }`}
        >
          <LogOut className="h-4 w-4 shrink-0" />
          {!collapsed && <span>Logout</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen w-full bg-[#F3F7FC] flex">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 transition-[width] duration-200 ease-out sticky top-0 h-screen z-30 ${
          collapsed ? 'w-[72px]' : 'w-[244px]'
        }`}
      >
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-slate-950/50" onClick={() => setMobileOpen(false)} />
          <div className="relative z-10 w-[248px] max-w-[85vw] h-full shadow-2xl">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="absolute right-2 top-3 rounded-lg p-1.5 text-white/75 hover:bg-white/10"
              aria-label="Tutup menu"
            >
              <X className="h-5 w-5" />
            </button>
            {sidebarContent}
          </div>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {isSim && (
          <div className="no-print flex items-center justify-between gap-4 bg-amber-500 px-4 lg:px-8 py-2 text-xs font-semibold text-[#031B3A]">
            <span>MODE SIMULASI AKTIF — Hasil uji coba tidak memengaruhi data resmi.</span>
            <button
              type="button"
              onClick={() => {
                setDrawMode('OFFICIAL');
                notify('Kembali ke Mode Resmi', undefined, 'info');
              }}
              className="rounded bg-[#031B3A] px-3 py-1 text-[11px] font-semibold text-white hover:bg-[#052854] whitespace-nowrap shrink-0"
            >
              Mode Resmi
            </button>
          </div>
        )}

        {/* Clean Top Bar */}
        <header className="no-print sticky top-0 z-20 flex h-16 items-center justify-between gap-6 border-b border-slate-200/90 bg-white/95 backdrop-blur-sm px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Buka navigasi"
            >
              <Menu className="h-5 w-5" />
            </button>

            <div className="min-w-0 flex items-center gap-2.5">
              <span className="truncate text-sm font-bold text-[#102A43]">{activeEvent.name}</span>
              <span className="hidden md:inline text-slate-300" aria-hidden="true">·</span>
              <span className="hidden md:inline text-xs font-medium text-slate-500 whitespace-nowrap">
                {connectedStages.length > 0
                  ? `${connectedStages.length} Layar Panggung Terhubung`
                  : (state.currentUser ? ROLE_LABELS[state.currentUser.role] : '')}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <span className="hidden lg:inline font-mono text-xs font-medium text-slate-500 tabular-nums whitespace-nowrap">
              {clock}
            </span>

            {permissions.viewDrawData && (
              <a
                href={withBase(stageHref)}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2 rounded-lg bg-[#004B87] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#003968] whitespace-nowrap shrink-0"
              >
                <MonitorPlay className="h-4 w-4" />
                <span>Buka Live Stage</span>
              </a>
            )}
          </div>
        </header>

        <main
          className={`flex-1 w-full mx-auto px-4 py-5 sm:px-6 sm:py-6 lg:px-8 lg:py-6 ${
            pathname.startsWith('/lucky-draw/control') ? 'max-w-none' : 'max-w-[1440px]'
          }`}
        >
          {navigating ? <PageSkeleton /> : children}
        </main>
      </div>
    </div>
  );
};

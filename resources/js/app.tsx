import './index.css';
import type { ReactNode } from 'react';
import { createInertiaApp, type ResolvedComponent } from '@inertiajs/react';
import { AdminLayout } from './components/AdminLayout.tsx';
import { PimStoreProvider } from './store/usePimStore.tsx';
import { configureEcho } from '@laravel/echo-react';

configureEcho({
    broadcaster: 'reverb',
});

// Pages export a named component (`export const DashboardPage`), kept as it was before the move to Inertia.
type PageModule = Record<string, ResolvedComponent>;

// Inertia component name "Dashboard" -> ./pages/DashboardPage.tsx
const pages = import.meta.glob<PageModule>('./pages/*Page.tsx');

// Pages without the admin sidebar: the login form and the two big-screen displays.
const BARE_PAGES = new Set(['Login', 'LiveStage', 'AttendanceDisplay']);

createInertiaApp({
  title: (title) => (title ? `${title} · PIM Event` : 'PIM Event Management System — PT Pupuk Iskandar Muda'),
  resolve: async (name) => {
    const load = pages[`./pages/${name}Page.tsx`];
    if (!load) throw new Error(`Halaman "${name}" tidak ditemukan.`);

    const module = await load();
    const component = module[`${name}Page`] ?? module.default;
    if (!component) throw new Error(`Halaman "${name}" tidak mengekspor komponen ${name}Page.`);

    // The layout is set once here, so the sidebar and the data store stay mounted while the user moves between pages.
    component.layout ??= BARE_PAGES.has(name)
      ? (page: ReactNode) => <PimStoreProvider>{page}</PimStoreProvider>
      : (page: ReactNode) => (
          <PimStoreProvider>
            <AdminLayout>{page}</AdminLayout>
          </PimStoreProvider>
        );

    return component;
  },
  progress: { color: '#0068AC', showSpinner: false },
});

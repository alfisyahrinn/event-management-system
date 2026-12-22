/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import React from 'react';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AdminLayout } from './components/AdminLayout.tsx';
import { PimStoreProvider, usePimStore } from './store/usePimStore.tsx';
import { ActivityLogsPage } from './pages/ActivityLogsPage.tsx';
import { AttendanceDisplayPage } from './pages/AttendanceDisplayPage.tsx';
import { AttendancePage } from './pages/AttendancePage.tsx';
import { ControlCenterPage } from './pages/ControlCenterPage.tsx';
import { DashboardPage } from './pages/DashboardPage.tsx';
import { DrawHistoryPage } from './pages/DrawHistoryPage.tsx';
import { EventsPage } from './pages/EventsPage.tsx';
import { LiveStagePage } from './pages/LiveStagePage.tsx';
import { LoginPage } from './pages/LoginPage.tsx';
import { MerchandisePage } from './pages/MerchandisePage.tsx';
import { ParticipantsImportPage } from './pages/ParticipantsImportPage.tsx';
import { ParticipantsPage } from './pages/ParticipantsPage.tsx';
import { PrizesPage } from './pages/PrizesPage.tsx';
import { ReportsPage } from './pages/ReportsPage.tsx';
import { SimulationPage } from './pages/SimulationPage.tsx';
import { UsersPage } from './pages/UsersPage.tsx';
import { WinnersPage } from './pages/WinnersPage.tsx';

const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { state } = usePimStore();
  if (!state.currentUser) {
    return <Navigate to="/login" replace />;
  }
  return <AdminLayout>{children}</AdminLayout>;
};

const AppRoutes: React.FC = () => {
  return (
    <Routes>
      {/* Standalone full-screen Live Stage (separate from admin chrome) */}
      <Route path="/stage/:eventId" element={<LiveStagePage />} />
      <Route path="/attendance-display/:eventId" element={<AttendanceDisplayPage />} />

      {/* Public Login */}
      <Route path="/login" element={<LoginPage />} />

      {/* Admin Dashboard Routes */}
      <Route
        path="/dashboard"
        element={
          <ProtectedRoute>
            <DashboardPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/events"
        element={
          <ProtectedRoute>
            <EventsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/participants"
        element={
          <ProtectedRoute>
            <ParticipantsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/participants/import"
        element={
          <ProtectedRoute>
            <ParticipantsImportPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/prizes"
        element={
          <ProtectedRoute>
            <PrizesPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/lucky-draw/control"
        element={
          <ProtectedRoute>
            <ControlCenterPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/lucky-draw/history"
        element={
          <ProtectedRoute>
            <DrawHistoryPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/lucky-draw/simulation"
        element={
          <ProtectedRoute>
            <SimulationPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/winners"
        element={
          <ProtectedRoute>
            <WinnersPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/reports"
        element={
          <ProtectedRoute>
            <ReportsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/attendance"
        element={
          <ProtectedRoute>
            <AttendancePage />
          </ProtectedRoute>
        }
      />
      <Route path="/attedance" element={<Navigate to="/attendance" replace />} />
      <Route
        path="/merchandise"
        element={
          <ProtectedRoute>
            <MerchandisePage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/users"
        element={
          <ProtectedRoute>
            <UsersPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/activity-logs"
        element={
          <ProtectedRoute>
            <ActivityLogsPage />
          </ProtectedRoute>
        }
      />
      <Route path="/" element={<Navigate to="/login" replace />} />
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
};

export default function App() {
  return (
    <PimStoreProvider>
      <HashRouter>
        <AppRoutes />
      </HashRouter>
    </PimStoreProvider>
  );
}

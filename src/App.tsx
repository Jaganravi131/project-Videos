import type { ReactNode } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { AppShell, Logo } from './components/AppShell';
import { ToastProvider } from './components/Toast';
import { StoreProvider, useStore } from './lib/store';
import { useThemeEffect } from './lib/theme';
import HabitDetail from './pages/HabitDetail';
import Journal from './pages/Journal';
import Onboarding from './pages/Onboarding';
import SettingsPage from './pages/Settings';
import Stats from './pages/Stats';
import Today from './pages/Today';

export function AppProviders({ children }: { children: ReactNode }) {
  return (
    <ToastProvider>
      <StoreProvider>{children}</StoreProvider>
    </ToastProvider>
  );
}

function Loading() {
  return (
    <div className="flex min-h-screen items-center justify-center">
      <div className="flex flex-col items-center gap-3">
        <Logo size={48} />
        <p className="text-sm text-neutral-400">Loading…</p>
      </div>
    </div>
  );
}

function StorageError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="flex min-h-screen items-center justify-center p-6">
      <div className="card max-w-md space-y-3 p-6 text-center">
        <h1 className="text-base font-semibold">Habitly could not open its storage</h1>
        <p className="text-sm text-neutral-500 dark:text-neutral-400">{message}</p>
        <p className="text-xs text-neutral-400">
          Private browsing or a blocked site-data setting can cause this.
        </p>
        <button type="button" className="btn-primary" onClick={onRetry}>
          Try again
        </button>
      </div>
    </div>
  );
}

export default function App() {
  const { ready, error, settings, reload } = useStore();
  useThemeEffect(settings.theme);

  if (!ready) return <Loading />;
  if (error) return <StorageError message={error} onRetry={() => void reload()} />;

  return (
    <AppShell>
      <Routes>
        <Route path="/" element={<Today />} />
        <Route path="/habit/:id" element={<HabitDetail />} />
        <Route path="/journal" element={<Journal />} />
        <Route path="/stats" element={<Stats />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      {!settings.onboardingDone && <Onboarding />}
    </AppShell>
  );
}

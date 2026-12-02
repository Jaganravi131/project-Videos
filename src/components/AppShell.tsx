import { useState, type ReactNode } from 'react';
import { NavLink } from 'react-router-dom';
import { BarChart3, LayoutDashboard, NotebookText, Plus, Settings } from 'lucide-react';
import { HabitForm } from './HabitForm';

const NAV = [
  { to: '/', label: 'Today', icon: LayoutDashboard },
  { to: '/journal', label: 'Journal', icon: NotebookText },
  { to: '/stats', label: 'Stats', icon: BarChart3 },
  { to: '/settings', label: 'Settings', icon: Settings },
];

/** Habitly mark: a yellow tick on a black tile, with three streak squares. */
export function Logo({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" className="shrink-0">
      <rect width="64" height="64" rx="16" fill="#000" />
      <rect x="0.75" y="0.75" width="62.5" height="62.5" rx="15.25" fill="none" stroke="#2A2A2A" strokeWidth="1.5" />
      <path
        d="M17 31 L27.5 41.5 L47 20"
        fill="none"
        stroke="#FFD60A"
        strokeWidth="8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <rect x="17" y="48" width="7" height="7" rx="2" fill="#FFD60A" />
      <rect x="28.5" y="48" width="7" height="7" rx="2" fill="#FFD60A" />
      <rect x="40" y="48" width="7" height="7" rx="2" fill="#FFD60A" opacity="0.3" />
    </svg>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const [formOpen, setFormOpen] = useState(false);

  return (
    <div className="min-h-screen md:flex">
      <aside className="hidden shrink-0 bg-white md:flex md:w-60 md:flex-col dark:bg-ink-800">
        <div className="flex items-center gap-2.5 px-6 py-6">
          <Logo />
          <span className="text-lg font-bold tracking-tight">Habitly</span>
        </div>
        <div className="px-3 pb-3">
          <button type="button" className="btn-primary w-full" onClick={() => setFormOpen(true)}>
            <Plus className="h-4 w-4" strokeWidth={2.6} />
            New habit
          </button>
        </div>
        <nav className="flex-1 space-y-1 px-3" aria-label="Main">
          {NAV.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                [
                  'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition',
                  isActive
                    ? 'bg-brand-400 text-black'
                    : 'text-neutral-600 hover:bg-neutral-100 dark:text-neutral-300 dark:hover:bg-ink-700',
                ].join(' ')
              }
            >
              <Icon className="h-5 w-5" aria-hidden="true" />
              {label}
            </NavLink>
          ))}
        </nav>
        <p className="px-6 py-5 text-xs leading-relaxed text-neutral-400">Everything is stored on this device.</p>
      </aside>

      <div className="flex min-h-screen min-w-0 flex-1 flex-col">
        <main className="mx-auto w-full max-w-5xl flex-1 px-4 pb-28 pt-6 md:px-8 md:pb-12 md:pt-8">{children}</main>
      </div>

      {/* Phone navigation: habits, a big add button, journal. */}
      <nav
        aria-label="Main"
        className="pb-safe fixed inset-x-0 bottom-0 z-30 bg-paper/95 backdrop-blur md:hidden dark:bg-ink-900/95"
      >
        <div className="mx-auto flex h-[68px] max-w-md items-center justify-around">
          <NavLink
            to="/"
            end
            aria-label="Today"
            className={({ isActive }) =>
              ['flex h-12 w-16 items-center justify-center transition', isActive ? 'text-brand-400' : 'text-neutral-400 dark:text-neutral-500'].join(' ')
            }
          >
            <LayoutDashboard className="h-7 w-7" strokeWidth={2.4} aria-hidden="true" />
          </NavLink>
          <button
            type="button"
            onClick={() => setFormOpen(true)}
            aria-label="New habit"
            className="flex h-14 w-[68px] items-center justify-center rounded-2xl bg-neutral-900 text-white shadow-lg transition active:scale-95 dark:bg-white dark:text-black"
          >
            <Plus className="h-7 w-7" strokeWidth={2.6} />
          </button>
          <NavLink
            to="/journal"
            aria-label="Journal"
            className={({ isActive }) =>
              ['flex h-12 w-16 items-center justify-center transition', isActive ? 'text-brand-400' : 'text-neutral-400 dark:text-neutral-500'].join(' ')
            }
          >
            <NotebookText className="h-7 w-7" strokeWidth={2.4} aria-hidden="true" />
          </NavLink>
        </div>
      </nav>

      <HabitForm open={formOpen} onClose={() => setFormOpen(false)} />
    </div>
  );
}

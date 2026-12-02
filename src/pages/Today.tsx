import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Flame, LayoutList, Plus } from 'lucide-react';
import { HabitForm } from '../components/HabitForm';
import { HabitCard, HabitRow, ProgressSummary, WeekStrip } from '../components/HabitViews';
import { formatLong, greeting, relativeDayLabel } from '../lib/date';
import { useStore } from '../lib/store';
import {
  bestStreak,
  currentStreak,
  daySummary,
  logId,
  recentDays,
  streakLabel,
} from '../lib/streaks';
import { useTodayKey } from '../lib/useToday';
import type { Habit, TimeOfDay } from '../types';

const GROUPS: Array<{ key: TimeOfDay; label: string }> = [
  { key: 'morning', label: 'Morning' },
  { key: 'afternoon', label: 'Afternoon' },
  { key: 'evening', label: 'Evening' },
  { key: 'anytime', label: 'Anytime' },
];

export default function Today() {
  const { habits, logs, settings, updateSettings, toggleDone, stepCount, toggleSlip } = useStore();
  const navigate = useNavigate();
  const today = useTodayKey();
  const [selected, setSelected] = useState(today);
  const [formOpen, setFormOpen] = useState(false);

  const active = useMemo(() => habits.filter((h) => !h.archived), [habits]);
  const date = settings.homeView === 'list' ? selected : today;
  const summary = useMemo(() => daySummary(active, logs, date), [active, logs, date]);

  const setView = (homeView: 'streak' | 'list') => {
    void updateSettings({ homeView });
  };

  const renderItem = (habit: Habit, variant: 'card' | 'row') => {
    const props = {
      habit,
      log: logs.get(logId(habit.id, date)),
      streak: currentStreak(habit, logs, today),
      best: bestStreak(habit, logs, today),
      days: recentDays(habit, logs, today, 7),
      onOpen: () => navigate(`/habit/${habit.id}`),
      onToggle: () => void toggleDone(habit.id, date),
      onStep: (delta: number) => void stepCount(habit.id, date, delta),
      onSlip: () => void toggleSlip(habit.id, date),
    };
    return variant === 'card' ? (
      <HabitCard key={habit.id} {...props} />
    ) : (
      <HabitRow key={habit.id} {...props} />
    );
  };

  const longest = useMemo(() => {
    let top: { habit: Habit; streak: number } | null = null;
    for (const h of active) {
      const streak = currentStreak(h, logs, today);
      if (!top || streak > top.streak) top = { habit: h, streak };
    }
    return top && top.streak > 0 ? top : null;
  }, [active, logs, today]);

  return (
    <div className="space-y-5">
      <header className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
            {formatLong(today)}
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight">{greeting()}</h1>
        </div>
        <button
          type="button"
          onClick={() => setFormOpen(true)}
          className="btn-primary hidden md:inline-flex"
        >
          <Plus className="h-4 w-4" />
          New habit
        </button>
      </header>

      <section className="card flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between">
        <ProgressSummary
          done={summary.done}
          total={summary.total}
          label={settings.homeView === 'list' ? relativeDayLabel(date, today) : 'Today'}
        />
        <div className="flex items-center gap-2">
          <div className="flex rounded-xl bg-slate-100 p-1 dark:bg-ink-700" role="group" aria-label="Home view">
            <button
              type="button"
              aria-pressed={settings.homeView === 'streak'}
              onClick={() => setView('streak')}
              className={[
                'flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition',
                settings.homeView === 'streak'
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-ink-800 dark:text-slate-100'
                  : 'text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200',
              ].join(' ')}
            >
              <Flame className="h-3.5 w-3.5" aria-hidden="true" />
              Streak
            </button>
            <button
              type="button"
              aria-pressed={settings.homeView === 'list'}
              onClick={() => setView('list')}
              className={[
                'flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition',
                settings.homeView === 'list'
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-ink-800 dark:text-slate-100'
                  : 'text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200',
              ].join(' ')}
            >
              <LayoutList className="h-3.5 w-3.5" aria-hidden="true" />
              List
            </button>
          </div>
        </div>
      </section>

      {longest && (
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Longest active streak: <span className="font-semibold">{longest.habit.name}</span> ·{' '}
          {streakLabel(longest.habit, longest.streak)}
        </p>
      )}

      {active.length === 0 ? (
        <div className="card flex flex-col items-center gap-3 px-6 py-12 text-center">
          <span className="text-4xl" aria-hidden="true">
            🌱
          </span>
          <h2 className="text-base font-semibold">Start with one habit</h2>
          <p className="max-w-sm text-sm text-slate-500 dark:text-slate-400">
            Add something small you want to do regularly. You can change it later.
          </p>
          <button type="button" className="btn-primary" onClick={() => setFormOpen(true)}>
            <Plus className="h-4 w-4" />
            Add a habit
          </button>
        </div>
      ) : settings.homeView === 'streak' ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {active.map((habit) => renderItem(habit, 'card'))}
        </div>
      ) : (
        <div className="space-y-4">
          <WeekStrip
            selected={date}
            today={today}
            weekStartsOn={settings.weekStartsOn}
            onSelect={setSelected}
            summaryFor={(d) => daySummary(active, logs, d)}
          />
          {GROUPS.map(({ key, label }) => {
            const group = active.filter((h) => h.timeOfDay === key);
            if (group.length === 0) return null;
            return (
              <section key={key} className="card overflow-hidden">
                <h2 className="border-b border-slate-100 px-4 py-2.5 text-xs font-semibold uppercase tracking-wide text-slate-400 dark:border-slate-800">
                  {label}
                </h2>
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {group.map((habit) => renderItem(habit, 'row'))}
                </div>
              </section>
            );
          })}
        </div>
      )}

      <button
        type="button"
        onClick={() => setFormOpen(true)}
        aria-label="New habit"
        className="fixed bottom-20 right-4 z-20 flex h-14 w-14 items-center justify-center rounded-full bg-brand-600 text-white shadow-lg transition hover:bg-brand-700 active:scale-95 md:hidden"
      >
        <Plus className="h-6 w-6" />
      </button>

      <HabitForm open={formOpen} onClose={() => setFormOpen(false)} />
    </div>
  );
}

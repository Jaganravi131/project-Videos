import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Flame } from 'lucide-react';
import { ProgressSummary } from '../components/HabitViews';
import { colorHex } from '../lib/colors';
import { addDays, formatWeekday, rangeKeys } from '../lib/date';
import { useStore } from '../lib/store';
import {
  completionRate,
  currentStreak,
  daySummary,
  streakLabel,
  totalKept,
} from '../lib/streaks';
import { useTodayKey } from '../lib/useToday';
import { HabitIcon } from '../lib/icons';

export default function Stats() {
  const { habits, logs } = useStore();
  const navigate = useNavigate();
  const today = useTodayKey();
  const active = useMemo(() => habits.filter((h) => !h.archived), [habits]);

  const todaySummary = daySummary(active, logs, today);

  const week = useMemo(
    () =>
      Array.from({ length: 7 }, (_, i) => {
        const date = addDays(today, -(6 - i));
        const s = daySummary(active, logs, date);
        return { date, total: s.total, done: s.done, pct: s.total ? s.done / s.total : 0 };
      }),
    [active, logs, today]
  );

  const perfectDays = useMemo(() => {
    let n = 0;
    for (const date of rangeKeys(addDays(today, -29), today)) {
      const s = daySummary(active, logs, date);
      if (s.total > 0 && s.done >= s.total) n++;
    }
    return n;
  }, [active, logs, today]);

  const rows = useMemo(
    () =>
      active
        .map((habit) => ({
          habit,
          streak: currentStreak(habit, logs, today),
          rate: completionRate(habit, logs, today, 30),
          kept: totalKept(habit, logs, today),
        }))
        .sort((a, b) => b.streak - a.streak || b.rate - a.rate),
    [active, logs, today]
  );

  const totalKeptAll = rows.reduce((sum, r) => sum + r.kept, 0);

  return (
    <div className="space-y-5">
      <header>
        <h1 className="text-2xl font-bold tracking-tight">Stats</h1>
        <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
          How consistent you have been.
        </p>
      </header>

      <section className="grid gap-3 sm:grid-cols-3">
        <div className="card p-4 sm:col-span-1">
          <ProgressSummary done={todaySummary.done} total={todaySummary.total} label="Today" />
        </div>
        <div className="card p-4">
          <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400">Perfect days</p>
          <p className="mt-1 text-2xl font-bold tabular-nums">{perfectDays}</p>
          <p className="mt-0.5 text-xs text-neutral-400">in the last 30 days</p>
        </div>
        <div className="card p-4">
          <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400">Total kept</p>
          <p className="mt-1 text-2xl font-bold tabular-nums">{totalKeptAll}</p>
          <p className="mt-0.5 text-xs text-neutral-400">across all habits</p>
        </div>
      </section>

      <section className="card p-5">
        <h2 className="text-sm font-semibold">Last 7 days</h2>
        <div className="mt-4 flex h-36 items-end gap-2">
          {week.map((d) => (
            <div key={d.date} className="flex h-full flex-1 flex-col items-center gap-1.5">
              <span className="text-[10px] font-medium tabular-nums text-neutral-400">
                {d.total ? `${Math.round(d.pct * 100)}%` : ''}
              </span>
              <div className="flex w-full flex-1 items-end">
                <div
                  className="w-full rounded-t-lg bg-brand-400 transition-all"
                  style={{ height: `${Math.max(d.total ? 4 : 0, Math.round(d.pct * 100))}%` }}
                  title={`${d.date}: ${d.done} of ${d.total}`}
                />
              </div>
              <span className="text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
                {formatWeekday(d.date).slice(0, 3)}
              </span>
            </div>
          ))}
        </div>
      </section>

      <section className="card overflow-hidden">
        <h2 className="border-b border-neutral-100 px-5 py-3.5 text-sm font-semibold dark:border-neutral-800">
          By habit
        </h2>
        {rows.length === 0 ? (
          <p className="px-5 py-8 text-center text-sm text-neutral-500 dark:text-neutral-400">
            Add a habit to see its stats.
          </p>
        ) : (
          <ul className="divide-y divide-neutral-100 dark:divide-neutral-800">
            {rows.map(({ habit, streak, rate, kept }) => {
              const color = colorHex(habit.color);
              return (
                <li key={habit.id}>
                  <button
                    type="button"
                    onClick={() => navigate(`/habit/${habit.id}`)}
                    className="flex w-full items-center gap-3 px-5 py-3.5 text-left transition hover:bg-neutral-50 dark:hover:bg-ink-700"
                  >
                    <span
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full"
                      style={{ backgroundColor: color, color: '#fff' }}
                      aria-hidden="true"
                    >
                      <HabitIcon value={habit.emoji} size={18} style={{ color: '#fff' }} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center justify-between gap-2">
                        <span className="truncate text-sm font-semibold">{habit.name}</span>
                        <span className="flex shrink-0 items-center gap-1 text-xs text-neutral-500 dark:text-neutral-400">
                          <Flame className="h-3.5 w-3.5" style={{ color }} aria-hidden="true" />
                          {streakLabel(habit, streak)}
                        </span>
                      </span>
                      <span className="mt-1.5 flex items-center gap-2">
                        <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-neutral-100 dark:bg-ink-700">
                          <span
                            className="block h-full rounded-full"
                            style={{ width: `${Math.round(rate * 100)}%`, backgroundColor: color }}
                          />
                        </span>
                        <span className="w-9 text-right text-xs tabular-nums text-neutral-500 dark:text-neutral-400">
                          {Math.round(rate * 100)}%
                        </span>
                      </span>
                      <span className="mt-1 block text-[11px] text-neutral-400">
                        {kept} {habit.type === 'quit' ? 'clean days' : 'times kept'} in total
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}

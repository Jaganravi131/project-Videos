import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { BarChart3, LayoutList, Plus, Rows2, Settings } from 'lucide-react';
import { EntryComposer } from '../components/EntryComposer';
import { HabitForm } from '../components/HabitForm';
import { HabitCard, HabitGrid, WeekRings } from '../components/HabitViews';
import { formatDayMonth, formatWeekday } from '../lib/date';
import { useStore } from '../lib/store';
import { currentStreak, daySummary, logId } from '../lib/streaks';
import { useTodayKey } from '../lib/useToday';
import type { Habit } from '../types';

export default function Today() {
  const { habits, logs, settings, updateSettings, toggleDone, stepCount, toggleSlip } = useStore();
  const navigate = useNavigate();
  const today = useTodayKey();
  const [selected, setSelected] = useState(today);
  const [gridEnd, setGridEnd] = useState(today);
  const [formOpen, setFormOpen] = useState(false);
  const [noteFor, setNoteFor] = useState<Habit | null>(null);

  // Follow the calendar when the app stays open past midnight.
  useEffect(() => {
    setSelected(today);
    setGridEnd(today);
  }, [today]);

  const active = useMemo(() => habits.filter((h) => !h.archived), [habits]);
  const summaryFor = (d: string) => daySummary(active, logs, d);
  const isList = settings.homeView === 'list';

  const toggleDay = (habit: Habit, date: string) => {
    if (habit.type === 'quit') void toggleSlip(habit.id, date);
    else void toggleDone(habit.id, date);
  };

  return (
    <div className="space-y-6">
      <header className="flex items-center justify-between gap-3">
        <h1 className="text-[26px] font-bold tracking-tight">
          {selected === today || isList ? 'Today' : formatWeekday(selected)},{' '}
          <span className="text-neutral-500 dark:text-neutral-400">
            {formatDayMonth(isList ? today : selected)}
          </span>
        </h1>
        <div className="flex items-center">
          <button
            type="button"
            onClick={() => void updateSettings({ homeView: isList ? 'streak' : 'list' })}
            aria-label={isList ? 'Switch to streak view' : 'Switch to list view'}
            title={isList ? 'Streak view' : 'List view'}
            className="icon-btn"
          >
            {isList ? <Rows2 className="h-6 w-6" strokeWidth={2.4} /> : <LayoutList className="h-6 w-6" strokeWidth={2.4} />}
          </button>
          <Link to="/stats" aria-label="Stats" title="Stats" className="icon-btn md:hidden">
            <BarChart3 className="h-6 w-6" strokeWidth={2.4} />
          </Link>
          <Link to="/settings" aria-label="Settings" title="Settings" className="icon-btn md:hidden">
            <Settings className="h-6 w-6" strokeWidth={2.4} />
          </Link>
        </div>
      </header>

      {active.length === 0 ? (
        <div className="card flex flex-col items-center gap-3 px-6 py-12 text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-brand-400 text-black">
            <Plus className="h-7 w-7" strokeWidth={2.6} />
          </span>
          <h2 className="text-base font-semibold">Start with one habit</h2>
          <p className="max-w-sm text-sm text-neutral-500 dark:text-neutral-400">
            Add something small you want to do regularly. You can change it later.
          </p>
          <button type="button" className="btn-primary" onClick={() => setFormOpen(true)}>
            <Plus className="h-4 w-4" />
            Add a habit
          </button>
        </div>
      ) : isList ? (
        <HabitGrid
          habits={active}
          logs={logs}
          today={today}
          end={gridEnd}
          onEndChange={setGridEnd}
          onOpen={(h) => navigate(`/habit/${h.id}`)}
          onToggleDay={toggleDay}
          summaryFor={summaryFor}
        />
      ) : (
        <>
          <WeekRings
            selected={selected}
            today={today}
            weekStartsOn={settings.weekStartsOn}
            onSelect={setSelected}
            summaryFor={summaryFor}
          />
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {active.map((habit) => (
              <HabitCard
                key={habit.id}
                habit={habit}
                log={logs.get(logId(habit.id, selected))}
                streak={currentStreak(habit, logs, today)}
                logs={logs}
                today={today}
                weekStartsOn={settings.weekStartsOn}
                onOpen={() => navigate(`/habit/${habit.id}`)}
                onNote={() => setNoteFor(habit)}
                onToggle={() => void toggleDone(habit.id, selected)}
                onStep={(delta) => void stepCount(habit.id, selected, delta)}
                onSlip={() => void toggleSlip(habit.id, selected)}
              />
            ))}
          </div>
        </>
      )}

      <HabitForm open={formOpen} onClose={() => setFormOpen(false)} />
      <EntryComposer
        open={noteFor !== null}
        habitId={noteFor?.id ?? null}
        date={selected}
        onClose={() => setNoteFor(null)}
      />
    </div>
  );
}

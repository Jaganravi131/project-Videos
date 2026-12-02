import { useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { Archive, ArchiveRestore, ArrowLeft, Bell, Calendar, Pencil, Trash2 } from 'lucide-react';
import { HabitAction } from '../components/HabitAction';
import { HabitForm } from '../components/HabitForm';
import { Heatmap } from '../components/HabitViews';
import { ConfirmDialog } from '../components/Modal';
import { useToast } from '../components/Toast';
import { colorHex, withAlpha } from '../lib/colors';
import { formatLong } from '../lib/date';
import { useStore } from '../lib/store';
import {
  bestStreak,
  completionRate,
  currentStreak,
  describeFrequency,
  logId,
  streakLabel,
  totalKept,
} from '../lib/streaks';
import { useTodayKey } from '../lib/useToday';

export default function HabitDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { habits, logs, entries, settings, toggleDone, stepCount, toggleSlip, deleteHabit, updateHabit } =
    useStore();
  const { push } = useToast();
  const today = useTodayKey();
  const [editOpen, setEditOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const habit = habits.find((h) => h.id === id);
  if (!habit) return <Navigate to="/" replace />;

  const streak = currentStreak(habit, logs, today);
  const best = bestStreak(habit, logs, today);
  const rate = completionRate(habit, logs, today, 30);
  const total = totalKept(habit, logs, today);
  const color = colorHex(habit.color);
  const log = logs.get(logId(habit.id, today));
  const linked = entries.filter((e) => e.habitId === habit.id).slice(0, 5);

  const stats = [
    { label: habit.type === 'quit' ? 'Days clean' : 'Current streak', value: streakLabel(habit, streak) },
    { label: 'Best', value: streakLabel(habit, best) },
    { label: 'Last 30 days', value: `${Math.round(rate * 100)}%` },
    { label: habit.type === 'quit' ? 'Clean days' : 'Times kept', value: String(total) },
  ];

  const remove = async () => {
    setConfirmDelete(false);
    await deleteHabit(habit.id);
    navigate('/', { replace: true });
  };

  const toggleArchive = async () => {
    const archived = !habit.archived;
    await updateHabit(habit.id, { archived });
    push(archived ? 'Habit archived. Find it in Settings.' : 'Habit restored', 'success');
    if (archived) navigate('/', { replace: true });
  };

  return (
    <div className="space-y-5">
      {habit.archived && (
        <p className="rounded-xl bg-amber-50 px-4 py-2.5 text-sm text-amber-800 dark:bg-amber-900/30 dark:text-amber-200">
          This habit is archived. It is hidden from Today and Stats and its reminder is off.
        </p>
      )}
      <div className="flex items-center justify-between">
        <button type="button" onClick={() => navigate(-1)} className="btn-ghost -ml-2 px-2">
          <ArrowLeft className="h-4 w-4" />
          Back
        </button>
        <div className="flex items-center gap-1">
          <button type="button" onClick={() => setEditOpen(true)} className="btn-ghost px-2.5" aria-label="Edit habit">
            <Pencil className="h-4 w-4" />
            Edit
          </button>
          <button
            type="button"
            onClick={() => void toggleArchive()}
            className="btn-ghost px-2.5"
            aria-label={habit.archived ? 'Restore habit' : 'Archive habit'}
            title={habit.archived ? 'Restore' : 'Archive'}
          >
            {habit.archived ? <ArchiveRestore className="h-4 w-4" /> : <Archive className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            className="btn-ghost px-2.5 text-rose-600 dark:text-rose-400"
            aria-label="Delete habit"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>

      <section className="card p-5">
        <div className="flex items-start gap-4">
          <span
            className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl text-3xl"
            style={{ backgroundColor: withAlpha(color, 0.16) }}
            aria-hidden="true"
          >
            {habit.emoji}
          </span>
          <div className="min-w-0 flex-1">
            <h1 className="text-xl font-bold tracking-tight">{habit.name}</h1>
            <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
              <span className="flex items-center gap-1">
                <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                {describeFrequency(habit.frequency, settings.weekStartsOn)}
              </span>
              {habit.type === 'count' && (
                <span>
                  Target: {habit.target} {habit.unit || 'a day'}
                </span>
              )}
              {habit.type === 'quit' && <span>Quit habit</span>}
              {habit.reminder && (
                <span className="flex items-center gap-1">
                  <Bell className="h-3.5 w-3.5" aria-hidden="true" />
                  {habit.reminder}
                </span>
              )}
            </p>
          </div>
        </div>

        <div className="mt-5 flex items-center justify-between rounded-xl bg-slate-50 px-4 py-3 dark:bg-ink-700">
          <span className="text-sm font-medium">Today · {formatLong(today)}</span>
          <HabitAction
            habit={habit}
            log={log}
            onToggle={() => void toggleDone(habit.id, today)}
            onStep={(delta) => void stepCount(habit.id, today, delta)}
            onSlip={() => void toggleSlip(habit.id, today)}
          />
        </div>

        {habit.notes && (
          <p className="mt-4 whitespace-pre-wrap text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            {habit.notes}
          </p>
        )}
      </section>

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {stats.map((s) => (
          <div key={s.label} className="card p-4">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{s.label}</p>
            <p className="mt-1 text-lg font-bold tabular-nums">{s.value}</p>
          </div>
        ))}
      </section>

      <section className="card p-5">
        <h2 className="mb-3 text-sm font-semibold">Last 16 weeks</h2>
        <Heatmap habit={habit} logs={logs} today={today} weekStartsOn={settings.weekStartsOn} />
      </section>

      {linked.length > 0 && (
        <section className="card p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold">Journal entries</h2>
            <button type="button" className="btn-ghost px-2 text-xs" onClick={() => navigate('/journal')}>
              See all
            </button>
          </div>
          <ul className="space-y-3">
            {linked.map((e) => (
              <li key={e.id} className="border-l-2 pl-3" style={{ borderColor: withAlpha(color, 0.5) }}>
                <p className="text-xs text-slate-400">
                  {formatLong(e.date)} · {e.time}
                </p>
                {e.text && (
                  <p className="mt-0.5 line-clamp-2 text-sm text-slate-700 dark:text-slate-200">
                    {e.text}
                  </p>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      <HabitForm open={editOpen} habit={habit} onClose={() => setEditOpen(false)} />
      <ConfirmDialog
        open={confirmDelete}
        title="Delete this habit?"
        message={`"${habit.name}" and its history will be removed. Journal entries stay, but are no longer linked.`}
        onConfirm={() => void remove()}
        onCancel={() => setConfirmDelete(false)}
      />
    </div>
  );
}

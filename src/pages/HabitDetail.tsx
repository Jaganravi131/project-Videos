import { useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import {
  Archive,
  ArchiveRestore,
  ArrowLeft,
  Bell,
  Calendar,
  CheckCircle2,
  Circle,
  FilePlus2,
  ImagePlus,
  Pencil,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import { EntryComposer } from '../components/EntryComposer';
import { EntryMedia } from '../components/EntryMedia';
import { HabitAction } from '../components/HabitAction';
import { HabitForm } from '../components/HabitForm';
import { HabitTile, Heatmap } from '../components/HabitViews';
import { ConfirmDialog } from '../components/Modal';
import { useToast } from '../components/Toast';
import { colorHex, onColor, withAlpha } from '../lib/colors';
import { formatMonthYear, formatShort } from '../lib/date';
import { HabitIcon } from '../lib/icons';
import { useStore } from '../lib/store';
import {
  bestStreak,
  completionRate,
  currentStreak,
  describeFrequency,
  isDone,
  logId,
  streakLabel,
  totalKept,
} from '../lib/streaks';
import { useTodayKey } from '../lib/useToday';
import { useBackHandler } from '../lib/backStack';

export default function HabitDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { habits, logs, entries, settings, toggleDone, stepCount, toggleSlip, deleteHabit, updateHabit } = useStore();
  const { push } = useToast();
  const today = useTodayKey();
  const [editOpen, setEditOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [composer, setComposer] = useState<null | 'note' | 'photo'>(null);
  const [lightbox, setLightbox] = useState<string | null>(null);
  useBackHandler(lightbox !== null, () => setLightbox(null));

  const habit = habits.find((h) => h.id === id);
  if (!habit) return <Navigate to="/" replace />;

  const streak = currentStreak(habit, logs, today);
  const best = bestStreak(habit, logs, today);
  const rate = completionRate(habit, logs, today, 30);
  const total = totalKept(habit, logs, today);
  const color = colorHex(habit.color);
  const fg = onColor(color);
  const log = logs.get(logId(habit.id, today));
  const doneToday = isDone(habit, log);
  const linked = entries.filter((e) => e.habitId === habit.id);

  const status =
    habit.type === 'quit'
      ? doneToday
        ? 'Clean today'
        : 'Slipped today'
      : habit.type === 'count'
        ? `${log?.value ?? 0} of ${habit.target} ${habit.unit}`.trim()
        : doneToday
          ? 'Completed'
          : 'Not done yet';

  const stats = [
    { label: habit.type === 'quit' ? 'Days Clean' : 'Current Streak', value: String(streak) },
    { label: 'Best Streak', value: String(best) },
    { label: 'Efficiency', value: `${Math.round(rate * 100)}%` },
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

  // Timeline grouped by month, newest first.
  const months: Array<{ key: string; items: typeof linked }> = [];
  for (const e of linked) {
    const key = e.date.slice(0, 7);
    const last = months[months.length - 1];
    if (last && last.key === key) last.items.push(e);
    else months.push({ key, items: [e] });
  }

  const iconBtn = 'flex h-10 w-10 items-center justify-center rounded-full transition hover:bg-black/10 dark:hover:bg-white/10';

  return (
    <div className="space-y-5">
      {habit.archived && (
        <p className="rounded-xl bg-brand-400/20 px-4 py-2.5 text-sm text-neutral-800 dark:text-brand-200">
          This habit is archived. It is hidden from Today and Stats and its reminder is off.
        </p>
      )}

      <section
        className="-mx-4 -mt-6 overflow-hidden px-4 pb-6 pt-4 md:mx-0 md:mt-0 md:rounded-[24px] md:px-6"
        style={{ backgroundColor: withAlpha(color, 0.22) }}
      >
        <div className="flex items-center justify-between">
          <button type="button" onClick={() => navigate(-1)} className={`${iconBtn} -ml-2`} aria-label="Back">
            <ArrowLeft className="h-6 w-6" strokeWidth={2.4} />
          </button>
          <div className="flex items-center gap-0.5">
            <button type="button" onClick={() => setEditOpen(true)} className={iconBtn} aria-label="Edit habit">
              <Pencil className="h-5 w-5" strokeWidth={2.4} />
            </button>
            <button
              type="button"
              onClick={() => void toggleArchive()}
              className={iconBtn}
              aria-label={habit.archived ? 'Restore habit' : 'Archive habit'}
              title={habit.archived ? 'Restore' : 'Archive'}
            >
              {habit.archived ? <ArchiveRestore className="h-5 w-5" strokeWidth={2.4} /> : <Archive className="h-5 w-5" strokeWidth={2.4} />}
            </button>
            <button type="button" onClick={() => setConfirmDelete(true)} className={iconBtn} aria-label="Delete habit">
              <Trash2 className="h-5 w-5" strokeWidth={2.4} />
            </button>
          </div>
        </div>

        <div className="mt-4 flex flex-col items-center text-center">
          <HabitTile habit={habit} size={68} />
          <h1 className="mt-4 text-[26px] font-medium tracking-tight">{habit.name}</h1>
          <span className="mt-3 rounded-full px-3.5 py-1 text-sm" style={{ backgroundColor: withAlpha(color, 0.25) }}>
            {status}
          </span>
        </div>

        <dl className="mt-7 grid grid-cols-3 text-center">
          {stats.map((s) => (
            <div key={s.label}>
              <dd className="text-[28px] font-medium tabular-nums leading-none">{s.value}</dd>
              <dt className="mt-2 text-sm text-neutral-700 dark:text-neutral-300">{s.label}</dt>
            </div>
          ))}
        </dl>

        <div className="mt-7 flex items-center gap-2.5">
          {habit.type === 'simple' ? (
            <button
              type="button"
              onClick={() => void toggleDone(habit.id, today)}
              aria-pressed={doneToday}
              aria-label={doneToday ? `Mark ${habit.name} as not done` : `Mark ${habit.name} as done`}
              className="flex h-14 flex-[1.25] items-center justify-center gap-2 rounded-2xl text-lg font-bold transition active:scale-[0.98]"
              style={doneToday ? { backgroundColor: color, color: fg } : { backgroundColor: withAlpha(color, 0.3) }}
            >
              {doneToday ? <CheckCircle2 className="h-6 w-6" strokeWidth={2.6} /> : <Circle className="h-6 w-6" strokeWidth={2.6} />}
              Done
            </button>
          ) : (
            <div className="flex h-14 flex-[1.25] items-center justify-center rounded-2xl" style={{ backgroundColor: withAlpha(color, 0.3) }}>
              <HabitAction
                habit={habit}
                log={log}
                onToggle={() => void toggleDone(habit.id, today)}
                onStep={(delta) => void stepCount(habit.id, today, delta)}
                onSlip={() => void toggleSlip(habit.id, today)}
              />
            </div>
          )}
          <button
            type="button"
            onClick={() => setComposer('note')}
            className="flex h-14 flex-[1.25] items-center justify-center gap-2 rounded-2xl text-lg font-bold transition active:scale-[0.98]"
            style={{ backgroundColor: withAlpha(color, 0.3) }}
          >
            <FilePlus2 className="h-6 w-6" strokeWidth={2.4} />
            Add Note
          </button>
          <button
            type="button"
            onClick={() => setComposer('photo')}
            aria-label="Add a photo"
            className="flex h-14 flex-[0.6] items-center justify-center rounded-2xl transition active:scale-[0.98]"
            style={{ backgroundColor: withAlpha(color, 0.3) }}
          >
            <ImagePlus className="h-6 w-6" strokeWidth={2.4} />
          </button>
        </div>
      </section>

      <section className="card space-y-3 p-5">
        <p className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-neutral-500 dark:text-neutral-400">
          <span className="flex items-center gap-1.5">
            <Calendar className="h-4 w-4" aria-hidden="true" />
            {describeFrequency(habit.frequency, settings.weekStartsOn)}
          </span>
          {habit.type === 'count' && (
            <span>
              Target: {habit.target} {habit.unit || 'a day'}
            </span>
          )}
          {habit.type === 'quit' && <span>Quit habit</span>}
          {habit.reminder && (
            <span className="flex items-center gap-1.5">
              <Bell className="h-4 w-4" aria-hidden="true" />
              {habit.reminder}
            </span>
          )}
          <span>{habit.type === 'quit' ? 'Clean days' : 'Times kept'}: {total}</span>
        </p>
        {habit.notes && (
          <p className="whitespace-pre-wrap text-sm leading-relaxed text-neutral-700 dark:text-neutral-300">{habit.notes}</p>
        )}
      </section>

      <section className="card p-5">
        <h2 className="mb-3 text-sm font-semibold">Last 16 weeks</h2>
        <Heatmap habit={habit} logs={logs} today={today} weekStartsOn={settings.weekStartsOn} />
      </section>

      <section aria-label="Timeline" className="relative pl-[52px]">
        <span className="absolute bottom-0 left-[21px] top-0 w-[3px] rounded bg-neutral-200 dark:bg-ink-700" aria-hidden="true" />

        {streak > 0 && (
          <div className="relative mb-5">
            <span
              className="absolute -left-[52px] top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full"
              style={{ backgroundColor: color, color: '#fff' }}
              aria-hidden="true"
            >
              <HabitIcon value={habit.emoji} size={20} style={{ color: '#fff' }} />
            </span>
            <div className="flex items-center justify-between rounded-2xl px-4 py-3.5" style={{ backgroundColor: withAlpha(color, 0.16) }}>
              <span className="flex items-center gap-2 font-semibold" style={{ color }}>
                <Zap className="h-5 w-5" strokeWidth={2.4} />
                {streakLabel(habit, streak)} streak ongoing
              </span>
              <span className="text-sm text-neutral-400">{formatShort(today)}</span>
            </div>
          </div>
        )}

        {months.map((m) => (
          <div key={m.key}>
            <h3 className="mb-3 text-center text-[15px] font-bold">{formatMonthYear(`${m.key}-01`)}</h3>
            <ul className="space-y-4">
              {m.items.map((e) => (
                <li key={e.id} className="relative">
                  <span
                    className="absolute -left-[52px] top-2 flex h-11 w-11 items-center justify-center rounded-full"
                    style={{ backgroundColor: color }}
                    aria-hidden="true"
                  >
                    <HabitIcon value={habit.emoji} size={20} style={{ color: '#fff' }} />
                  </span>
                  <div className="card overflow-hidden">
                    <div className="flex items-center justify-between px-4 py-2.5" style={{ backgroundColor: withAlpha(color, 0.12) }}>
                      <span className="font-semibold" style={{ color }}>
                        {habit.name}
                      </span>
                      <span className="text-sm text-neutral-400">
                        {formatShort(e.date)} · {e.time}
                      </span>
                    </div>
                    <div className="px-4 py-3.5">
                      {e.text && <p className="whitespace-pre-wrap text-[15px] leading-relaxed">{e.text}</p>}
                      <EntryMedia ids={e.mediaIds} onOpenImage={setLightbox} />
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        ))}

        {linked.length === 0 && streak === 0 && (
          <p className="py-2 text-sm text-neutral-500 dark:text-neutral-400">
            Notes and photos you add for this habit appear here.
          </p>
        )}
      </section>

      {lightbox && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4" role="dialog" aria-label="Photo" onClick={() => setLightbox(null)}>
          <button type="button" aria-label="Close photo" className="absolute right-4 top-4 rounded-full bg-white/10 p-2 text-white">
            <X className="h-5 w-5" />
          </button>
          <img src={lightbox} alt="" className="max-h-full max-w-full rounded-lg object-contain" />
        </div>
      )}

      <HabitForm open={editOpen} habit={habit} onClose={() => setEditOpen(false)} />
      <EntryComposer
        open={composer !== null}
        habitId={habit.id}
        pickPhoto={composer === 'photo'}
        onClose={() => setComposer(null)}
      />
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

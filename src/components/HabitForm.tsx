import { useEffect, useState, type FormEvent } from 'react';
import { Minus, Plus } from 'lucide-react';
import type {
  ColorKey,
  Frequency,
  Habit,
  HabitType,
  NewHabit,
  TimeOfDay,
  Weekday,
} from '../types';
import { requestNotificationPermission } from '../lib/notifications';
import { useStore } from '../lib/store';
import { useToast } from './Toast';
import { Modal } from './Modal';
import { ColorPicker, IconPicker } from './Pickers';
import { DEFAULT_COLOR, colorHex, onColor } from '../lib/colors';
import { DEFAULT_ICON, HabitIcon } from '../lib/icons';

const DAY_LABELS: Array<{ day: Weekday; label: string }> = [
  { day: 1, label: 'M' },
  { day: 2, label: 'T' },
  { day: 3, label: 'W' },
  { day: 4, label: 'T' },
  { day: 5, label: 'F' },
  { day: 6, label: 'S' },
  { day: 0, label: 'S' },
];

const TYPES: Array<{ value: HabitType; label: string; hint: string }> = [
  { value: 'simple', label: 'Simple', hint: 'Tick it off once a day' },
  { value: 'count', label: 'Count', hint: 'Reach a daily number' },
  { value: 'quit', label: 'Quit', hint: 'Count the days without it' },
];

const TIMES: Array<{ value: TimeOfDay; label: string }> = [
  { value: 'morning', label: 'Morning' },
  { value: 'afternoon', label: 'Afternoon' },
  { value: 'evening', label: 'Evening' },
  { value: 'anytime', label: 'Anytime' },
];

interface HabitFormProps {
  open: boolean;
  habit?: Habit | null;
  onClose: () => void;
}

export function HabitForm({ open, habit, onClose }: HabitFormProps) {
  const { addHabit, updateHabit } = useStore();
  const { push } = useToast();

  const [name, setName] = useState('');
  const [emoji, setEmoji] = useState(DEFAULT_ICON);
  const [color, setColor] = useState<ColorKey>(DEFAULT_COLOR);
  const [type, setType] = useState<HabitType>('simple');
  const [target, setTarget] = useState(8);
  const [unit, setUnit] = useState('');
  const [freqKind, setFreqKind] = useState<Frequency['kind']>('daily');
  const [days, setDays] = useState<Weekday[]>([1, 2, 3, 4, 5]);
  const [times, setTimes] = useState(3);
  const [timeOfDay, setTimeOfDay] = useState<TimeOfDay>('anytime');
  const [reminderOn, setReminderOn] = useState(false);
  const [reminder, setReminder] = useState('08:00');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (habit) {
      setName(habit.name);
      setEmoji(habit.emoji);
      setColor(habit.color);
      setType(habit.type);
      setTarget(habit.target);
      setUnit(habit.unit);
      setFreqKind(habit.frequency.kind);
      setDays(habit.frequency.kind === 'weekdays' ? habit.frequency.days : [1, 2, 3, 4, 5]);
      setTimes(habit.frequency.kind === 'weekly' ? habit.frequency.times : 3);
      setTimeOfDay(habit.timeOfDay);
      setReminderOn(habit.reminder !== null);
      setReminder(habit.reminder ?? '08:00');
      setNotes(habit.notes);
    } else {
      setName('');
      setEmoji(DEFAULT_ICON);
      setColor(DEFAULT_COLOR);
      setType('simple');
      setTarget(8);
      setUnit('');
      setFreqKind('daily');
      setDays([1, 2, 3, 4, 5]);
      setTimes(3);
      setTimeOfDay('anytime');
      setReminderOn(false);
      setReminder('08:00');
      setNotes('');
    }
  }, [open, habit]);

  const toggleDay = (day: Weekday) => {
    setDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day].sort((a, b) => a - b)
    );
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Give the habit a name.');
      return;
    }

    let frequency: Frequency = { kind: 'daily' };
    if (freqKind === 'weekdays' && days.length > 0) {
      frequency = { kind: 'weekdays', days: [...days].sort((a, b) => a - b) };
    } else if (freqKind === 'weekly') {
      frequency = { kind: 'weekly', times };
    }

    const payload: NewHabit = {
      name: trimmed,
      emoji,
      color,
      type,
      target: type === 'count' ? Math.max(1, Math.round(target)) : 1,
      unit: type === 'count' ? unit.trim() : '',
      frequency,
      timeOfDay,
      reminder: reminderOn ? reminder : null,
      notes: notes.trim(),
    };

    setSaving(true);
    try {
      if (habit) {
        await updateHabit(habit.id, payload);
        push('Habit updated', 'success');
      } else {
        await addHabit(payload);
        push('Habit created', 'success');
      }
      if (reminderOn) void requestNotificationPermission();
      onClose();
    } catch {
      setError('Could not save. Device storage may be unavailable.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title={habit ? 'Edit habit' : 'New habit'}>
      <form onSubmit={submit} className="space-y-5">
        <div>
          <label className="label" htmlFor="habit-name">
            Name
          </label>
          <input
            id="habit-name"
            className="input"
            value={name}
            maxLength={60}
            autoFocus
            placeholder="Read 10 pages"
            onChange={(e) => setName(e.target.value)}
          />
        </div>

        <div>
          <span className="label">Type</span>
          <div className="grid grid-cols-3 gap-2">
            {TYPES.map((t) => (
              <button
                key={t.value}
                type="button"
                aria-pressed={type === t.value}
                onClick={() => setType(t.value)}
                className={[
                  'rounded-xl border px-3 py-2.5 text-left transition',
                  type === t.value
                    ? 'border-brand-400 bg-brand-400/15 dark:bg-brand-400/10'
                    : 'border-neutral-200 hover:bg-neutral-50 dark:border-neutral-700 dark:hover:bg-ink-700',
                ].join(' ')}
              >
                <span className="block text-sm font-semibold">{t.label}</span>
                <span className="mt-0.5 block text-[11px] leading-snug text-neutral-500 dark:text-neutral-400">
                  {t.hint}
                </span>
              </button>
            ))}
          </div>
        </div>

        {type === 'count' && (
          <div className="grid grid-cols-2 gap-3">
            <div>
              <span className="label">Daily target</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  aria-label="Decrease target"
                  className="btn-secondary px-2.5"
                  onClick={() => setTarget((t) => Math.max(1, t - 1))}
                >
                  <Minus className="h-4 w-4" />
                </button>
                <span className="min-w-[2.5rem] text-center text-lg font-semibold">{target}</span>
                <button
                  type="button"
                  aria-label="Increase target"
                  className="btn-secondary px-2.5"
                  onClick={() => setTarget((t) => Math.min(999, t + 1))}
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
            </div>
            <div>
              <label className="label" htmlFor="habit-unit">
                Unit
              </label>
              <input
                id="habit-unit"
                className="input"
                value={unit}
                maxLength={20}
                placeholder="glasses"
                onChange={(e) => setUnit(e.target.value)}
              />
            </div>
          </div>
        )}

        {type === 'quit' && (
          <p className="rounded-xl bg-neutral-100 px-3.5 py-2.5 text-xs leading-relaxed text-neutral-600 dark:bg-ink-700 dark:text-neutral-300">
            Your streak counts the days since the last slip. Mark a slip when it happens and the
            count starts again.
          </p>
        )}

        <div>
          <span className="label">How often</span>
          <div className="grid grid-cols-3 gap-2">
            {(['daily', 'weekdays', 'weekly'] as const).map((kind) => (
              <button
                key={kind}
                type="button"
                aria-pressed={freqKind === kind}
                onClick={() => setFreqKind(kind)}
                className={[
                  'rounded-xl border px-3 py-2 text-sm font-medium transition',
                  freqKind === kind
                    ? 'border-brand-400 bg-brand-400/20 text-neutral-900 dark:bg-brand-400/15 dark:text-brand-300'
                    : 'border-neutral-200 hover:bg-neutral-50 dark:border-neutral-700 dark:hover:bg-ink-700',
                ].join(' ')}
              >
                {kind === 'daily' ? 'Every day' : kind === 'weekdays' ? 'Chosen days' : 'Times a week'}
              </button>
            ))}
          </div>

          {freqKind === 'weekdays' && (
            <div className="mt-3 flex justify-between gap-1">
              {DAY_LABELS.map(({ day, label }, i) => {
                const on = days.includes(day);
                return (
                  <button
                    key={`${day}-${i}`}
                    type="button"
                    aria-label={`Day ${day}`}
                    aria-pressed={on}
                    onClick={() => toggleDay(day)}
                    className={[
                      'h-10 w-10 rounded-full text-sm font-semibold transition',
                      on
                        ? 'bg-brand-400 text-black'
                        : 'bg-neutral-100 text-neutral-600 hover:bg-neutral-200 dark:bg-ink-700 dark:text-neutral-300',
                    ].join(' ')}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          )}

          {freqKind === 'weekly' && (
            <div className="mt-3 flex items-center gap-3">
              <button
                type="button"
                aria-label="Decrease times per week"
                className="btn-secondary px-2.5"
                onClick={() => setTimes((t) => Math.max(1, t - 1))}
              >
                <Minus className="h-4 w-4" />
              </button>
              <span className="text-sm font-medium">
                {times} {times === 1 ? 'time' : 'times'} a week
              </span>
              <button
                type="button"
                aria-label="Increase times per week"
                className="btn-secondary px-2.5"
                onClick={() => setTimes((t) => Math.min(7, t + 1))}
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>

        <div>
          <span className="label">Time of day</span>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {TIMES.map((t) => (
              <button
                key={t.value}
                type="button"
                aria-pressed={timeOfDay === t.value}
                onClick={() => setTimeOfDay(t.value)}
                className={[
                  'rounded-xl border px-3 py-2 text-sm font-medium transition',
                  timeOfDay === t.value
                    ? 'border-brand-400 bg-brand-400/20 text-neutral-900 dark:bg-brand-400/15 dark:text-brand-300'
                    : 'border-neutral-200 hover:bg-neutral-50 dark:border-neutral-700 dark:hover:bg-ink-700',
                ].join(' ')}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <span className="label">Reminder</span>
          <div className="flex items-center gap-3">
            <button
              type="button"
              role="switch"
              aria-checked={reminderOn}
              aria-label="Enable reminder"
              onClick={() => setReminderOn((v) => !v)}
              className={[
                'relative h-6 w-11 shrink-0 rounded-full transition',
                reminderOn ? 'bg-brand-400' : 'bg-neutral-300 dark:bg-neutral-600',
              ].join(' ')}
            >
              <span
                className={[
                  'absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all',
                  reminderOn ? 'left-[1.375rem]' : 'left-0.5',
                ].join(' ')}
              />
            </button>
            <input
              type="time"
              aria-label="Reminder time"
              className="input max-w-[9rem]"
              value={reminder}
              disabled={!reminderOn}
              onChange={(e) => setReminder(e.target.value)}
            />
          </div>
        </div>

        <div>
          <span className="label">Colour</span>
          <ColorPicker value={color} onChange={setColor} />
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <span className="label mb-0">Icon</span>
            <span
              className="flex h-9 w-9 items-center justify-center rounded-xl"
              style={{ backgroundColor: colorHex(color), color: onColor(colorHex(color)) }}
              aria-hidden="true"
            >
              <HabitIcon value={emoji} size={18} />
            </span>
          </div>
          <IconPicker value={emoji} onChange={setEmoji} color={colorHex(color)} />
        </div>

        <div>
          <label className="label" htmlFor="habit-notes">
            Notes
          </label>
          <textarea
            id="habit-notes"
            className="input min-h-[5rem] resize-y"
            value={notes}
            maxLength={500}
            placeholder="Why this matters, or how you will do it"
            onChange={(e) => setNotes(e.target.value)}
          />
        </div>

        {error && (
          <p role="alert" className="text-sm font-medium text-rose-600 dark:text-rose-400">
            {error}
          </p>
        )}

        <div className="flex justify-end gap-2 pt-1">
          <button type="button" className="btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn-primary" disabled={saving}>
            {habit ? 'Save changes' : 'Create habit'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

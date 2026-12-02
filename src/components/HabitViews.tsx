import { ChevronLeft, ChevronRight, FilePlus2 } from 'lucide-react';
import type { CSSProperties } from 'react';
import type { Habit, HabitLog } from '../types';
import { colorHex, withAlpha } from '../lib/colors';
import { addDays, formatShort, formatWeekday, startOfWeek } from '../lib/date';
import { HabitIcon } from '../lib/icons';
import { isDone, isScheduled, logId, streakLabel, type LogMap } from '../lib/streaks';
import { HabitAction } from './HabitAction';
import { Ring } from './Ring';

/** Tint used for "not done" squares; reads as a dark shade on black and a pastel on white. */
const DIM = 0.16;

/** Round icon badge used on cards: neutral circle with the habit's glyph. */
export function HabitBadge({ habit, size = 48 }: { habit: Habit; size?: number }) {
  return (
    <span
      className="flex shrink-0 items-center justify-center rounded-full bg-neutral-100 text-neutral-900 dark:bg-ink-600 dark:text-white"
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <HabitIcon value={habit.emoji} size={Math.round(size * 0.46)} />
    </span>
  );
}

/** Coloured rounded-square icon used on the habit page. */
export function HabitTile({ habit, size = 64 }: { habit: Habit; size?: number }) {
  const color = colorHex(habit.color);
  return (
    <span
      className="flex shrink-0 items-center justify-center rounded-[18px]"
      style={{ width: size, height: size, backgroundColor: color, color: '#fff' }}
      aria-hidden="true"
    >
      <HabitIcon value={habit.emoji} size={Math.round(size * 0.5)} style={{ color: '#fff' }} />
    </span>
  );
}

function kept(habit: Habit, logs: LogMap, date: string): boolean {
  return isDone(habit, logs.get(logId(habit.id, date)));
}

interface StreakGridProps {
  habit: Habit;
  logs: LogMap;
  today: string;
  weekStartsOn: 0 | 1;
  /** Weeks rendered; the grid is right-aligned and clipped, so extra weeks just fill wider cards. */
  weeks?: number;
}

/**
 * Year-at-a-glance grid: one column per week, one row per weekday, newest week
 * on the right. Kept days are the habit colour; every other past day is a dim tint.
 */
export function StreakGrid({ habit, logs, today, weekStartsOn, weeks = 40 }: StreakGridProps) {
  const color = colorHex(habit.color);
  const start = startOfWeek(addDays(today, -(weeks - 1) * 7), weekStartsOn);
  const cells: Array<{ date: string; style: CSSProperties | undefined }> = [];
  for (let i = 0; i < weeks * 7; i++) {
    const date = addDays(start, i);
    if (date > today) {
      cells.push({ date, style: { visibility: 'hidden' } });
      continue;
    }
    const before = date < habit.createdAt;
    const on = !before && kept(habit, logs, date);
    cells.push({ date, style: { backgroundColor: on ? color : withAlpha(color, DIM) } });
  }
  return (
    <div className="flex min-w-0 justify-end overflow-hidden" aria-hidden="true">
      <div
        className="grid shrink-0 gap-[3px]"
        style={{
          gridTemplateRows: 'repeat(7, 12px)',
          gridAutoFlow: 'column',
          gridAutoColumns: '12px',
        }}
      >
        {cells.map((c) => (
          <span key={c.date} className="rounded-[3px]" style={c.style} />
        ))}
      </div>
    </div>
  );
}

interface HabitCardProps {
  habit: Habit;
  log: HabitLog | undefined;
  streak: number;
  logs: LogMap;
  today: string;
  weekStartsOn: 0 | 1;
  onOpen: () => void;
  onNote: () => void;
  onToggle: () => void;
  onStep: (delta: number) => void;
  onSlip: () => void;
}

/** Card used by the Streak View: icon, name, streak, note and tick buttons, and the streak grid. */
export function HabitCard({
  habit,
  log,
  streak,
  logs,
  today,
  weekStartsOn,
  onOpen,
  onNote,
  ...actions
}: HabitCardProps) {
  const color = colorHex(habit.color);
  return (
    <div className="card flex min-w-0 flex-col gap-4 overflow-hidden p-4">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onOpen}
          aria-label={`Open ${habit.name}, ${streakLabel(habit, streak)}`}
          className="flex min-w-0 flex-1 items-center gap-3 rounded-xl text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
        >
          <HabitBadge habit={habit} />
          <span className="min-w-0">
            <span className="block truncate text-[17px] font-semibold leading-tight">{habit.name}</span>
            <span className="mt-1 block truncate text-sm text-neutral-500 dark:text-neutral-400">
              {habit.type === 'quit' ? 'Clean' : 'Streak'}: {streakLabel(habit, streak)}
            </span>
          </span>
        </button>
        <button
          type="button"
          onClick={onNote}
          aria-label={`Add a note for ${habit.name}`}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-neutral-900 transition active:scale-90 dark:text-white"
          style={{ backgroundColor: withAlpha(color, DIM) }}
        >
          <FilePlus2 className="h-5 w-5" strokeWidth={2.2} />
        </button>
        <HabitAction habit={habit} log={log} {...actions} />
      </div>
      <StreakGrid habit={habit} logs={logs} today={today} weekStartsOn={weekStartsOn} />
    </div>
  );
}

interface WeekRingsProps {
  selected: string;
  today: string;
  weekStartsOn: 0 | 1;
  onSelect: (date: string) => void;
  summaryFor: (date: string) => { total: number; done: number };
}

/** The week as seven progress rings; tap a past day to log it. */
export function WeekRings({ selected, today, weekStartsOn, onSelect, summaryFor }: WeekRingsProps) {
  const weekStart = startOfWeek(today, weekStartsOn);
  return (
    <div className="grid grid-cols-7 gap-1">
      {Array.from({ length: 7 }, (_, i) => addDays(weekStart, i)).map((date) => {
        const { total, done } = summaryFor(date);
        const future = date > today;
        const isSelected = date === selected;
        return (
          <button
            key={date}
            type="button"
            disabled={future}
            onClick={() => onSelect(date)}
            aria-pressed={isSelected}
            aria-label={`${formatWeekday(date)} ${formatShort(date)}${date === today ? ', today' : ''}: ${done} of ${total} done`}
            className="flex flex-col items-center gap-1.5 rounded-xl py-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
          >
            <span className="text-[13px] text-neutral-500 dark:text-neutral-400">{formatWeekday(date)}</span>
            <Ring value={total ? done / total : 0} size={42} stroke={isSelected ? 4.5 : 3.5} label="">
              <span
                className={[
                  'flex h-[30px] w-[30px] items-center justify-center rounded-full text-[15px] tabular-nums',
                  isSelected ? 'bg-neutral-900 font-bold text-white dark:bg-white dark:text-black' : 'font-semibold',
                  future ? 'opacity-60' : '',
                ].join(' ')}
              >
                {Number(date.slice(8))}
              </span>
            </Ring>
          </button>
        );
      })}
    </div>
  );
}

interface HabitGridProps {
  habits: Habit[];
  logs: LogMap;
  today: string;
  /** Last day shown in the grid. */
  end: string;
  onEndChange: (end: string) => void;
  onOpen: (habit: Habit) => void;
  onToggleDay: (habit: Habit, date: string) => void;
  summaryFor: (date: string) => { total: number; done: number };
}

/** List View: habit names down the side, the last days across, a coloured square per day. */
export function HabitGrid({ habits, logs, today, end, onEndChange, onOpen, onToggleDay, summaryFor }: HabitGridProps) {
  const days = Array.from({ length: 7 }, (_, i) => addDays(end, i - 6));
  const canGoNext = end < today;
  const shift = (n: number) => {
    const next = addDays(end, n * 7);
    onEndChange(next > today ? today : next);
  };
  // On narrow screens only the last five days fit, like a phone in portrait.
  const colClass = (i: number) => (i < 2 ? 'hidden sm:flex' : 'flex');

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <button type="button" aria-label="Previous week" onClick={() => shift(-1)} className="icon-btn h-9 w-9">
          <ChevronLeft className="h-5 w-5" />
        </button>
        <span className="text-sm text-neutral-500 dark:text-neutral-400">
          {formatShort(days[0])} – {formatShort(end)}
        </span>
        <button
          type="button"
          aria-label="Next week"
          disabled={!canGoNext}
          onClick={() => shift(1)}
          className="icon-btn h-9 w-9 disabled:opacity-30"
        >
          <ChevronRight className="h-5 w-5" />
        </button>
      </div>

      <div className="flex gap-2">
        <div className="flex w-[38%] max-w-[14rem] shrink-0 flex-col gap-2">
          <div className="flex h-[74px] items-end">
            <span className="flex h-11 w-full items-center justify-center rounded-t-2xl rounded-bl-md rounded-br-2xl bg-brand-400 text-[15px] font-semibold text-black">
              Habits
            </span>
          </div>
          {habits.map((habit) => (
            <button
              key={habit.id}
              type="button"
              onClick={() => onOpen(habit)}
              aria-label={`Open ${habit.name}`}
              className="flex h-12 items-center justify-center rounded-xl bg-white px-2 text-center text-[15px] shadow-card dark:bg-ink-800"
            >
              <span className="truncate">{habit.name}</span>
            </button>
          ))}
        </div>

        <div className="flex min-w-0 flex-1 justify-between gap-1.5">
          {days.map((date, i) => {
            const { total, done } = summaryFor(date);
            return (
              <div key={date} className={`${colClass(i)} min-w-0 flex-1 flex-col items-center gap-2`}>
                <div className="flex h-[74px] flex-col items-center justify-end gap-1">
                  <span className="text-[13px] text-neutral-500 dark:text-neutral-400">{formatWeekday(date)}</span>
                  <Ring value={total ? done / total : 0} size={44} stroke={4} label={`${done} of ${total} done`}>
                    <span className="text-[15px] font-semibold tabular-nums">{Number(date.slice(8))}</span>
                  </Ring>
                </div>
                {habits.map((habit) => {
                  const color = colorHex(habit.color);
                  const scheduled = isScheduled(habit, date);
                  const before = date < habit.createdAt;
                  const on = !before && kept(habit, logs, date);
                  return (
                    <button
                      key={habit.id}
                      type="button"
                      aria-pressed={on}
                      aria-label={`${habit.name}, ${formatWeekday(date)} ${formatShort(date)}: ${on ? 'done' : 'not done'}`}
                      onClick={() => onToggleDay(habit, date)}
                      className="h-12 w-full max-w-[3.25rem] rounded-xl transition active:scale-90"
                      style={{
                        backgroundColor: on ? color : withAlpha(color, scheduled ? DIM : DIM / 2),
                      }}
                    />
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

interface HeatmapProps {
  habit: Habit;
  logs: LogMap;
  today: string;
  weekStartsOn: 0 | 1;
  weeks?: number;
}

/** Calendar grid of the last few weeks with weekday and month labels, for the habit page. */
export function Heatmap({ habit, logs, today, weekStartsOn, weeks = 16 }: HeatmapProps) {
  const color = colorHex(habit.color);
  const start = startOfWeek(addDays(today, -(weeks - 1) * 7), weekStartsOn);
  const dayNames = Array.from({ length: 7 }, (_, i) => formatWeekday(addDays(start, i)).slice(0, 1));

  let lastMonth = '';
  const columns = Array.from({ length: weeks }, (_, w) => {
    const first = addDays(start, w * 7);
    const month = first.slice(0, 7);
    const label = month !== lastMonth ? first.slice(5, 7) : '';
    lastMonth = month;
    return { first, label, w };
  });

  return (
    <div>
      <div className="flex gap-1.5">
        <div className="flex flex-col gap-1 pt-4" aria-hidden="true">
          {dayNames.map((d, i) => (
            <span key={i} className="flex h-4 w-3 items-center text-[9px] text-neutral-400">
              {d}
            </span>
          ))}
        </div>
        <div className="no-scrollbar flex gap-1 overflow-x-auto pb-1">
          {columns.map(({ first, label, w }) => (
            <div key={w} className="flex flex-col gap-1">
              <span className="h-3 text-[9px] font-medium text-neutral-400">{label}</span>
              {Array.from({ length: 7 }, (_, d) => {
                const date = addDays(first, d);
                if (date > today) return <span key={d} className="h-4 w-4" />;
                const on = date >= habit.createdAt && kept(habit, logs, date);
                return (
                  <span
                    key={d}
                    title={`${date}${on ? ' · kept' : ''}`}
                    className="h-4 w-4 rounded-[4px]"
                    style={{ backgroundColor: on ? color : withAlpha(color, DIM) }}
                  />
                );
              })}
            </div>
          ))}
        </div>
      </div>
      <div className="mt-2 flex items-center gap-3 text-[11px] text-neutral-400">
        <span className="flex items-center gap-1">
          <span className="h-3 w-3 rounded-[3px]" style={{ backgroundColor: color }} /> Kept
        </span>
        <span className="flex items-center gap-1">
          <span className="h-3 w-3 rounded-[3px]" style={{ backgroundColor: withAlpha(color, DIM) }} />{' '}
          {habit.type === 'quit' ? 'Slipped' : 'Not done'}
        </span>
      </div>
    </div>
  );
}

export function ProgressSummary({ done, total, label }: { done: number; total: number; label: string }) {
  const value = total === 0 ? 0 : done / total;
  return (
    <div className="flex items-center gap-4">
      <Ring value={value} size={68} stroke={7} label={`${done} of ${total} done`}>
        <span className="text-sm font-bold tabular-nums">{Math.round(value * 100)}%</span>
      </Ring>
      <div>
        <p className="text-sm font-semibold">{label}</p>
        <p className="text-xs text-neutral-500 dark:text-neutral-400">
          {total === 0 ? 'Nothing scheduled today' : done >= total ? 'All done. Nice work.' : `${total - done} to go`}
        </p>
      </div>
    </div>
  );
}

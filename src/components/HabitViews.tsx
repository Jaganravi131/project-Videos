import { ChevronLeft, ChevronRight, Flame } from 'lucide-react';
import type { Habit, HabitLog } from '../types';
import { colorHex, withAlpha } from '../lib/colors';
import { addDays, formatWeekday, startOfWeek, weekdayOf } from '../lib/date';
import { streakLabel, type DayState, type LogMap } from '../lib/streaks';
import { HabitAction } from './HabitAction';
import { Ring } from './Ring';

export function WeekDots({ days, color }: { days: DayState[]; color: string }) {
  return (
    <div className="flex items-center gap-1.5" aria-hidden="true">
      {days.map((d) => (
        <span
          key={d.date}
          title={d.date}
          className={[
            'h-2.5 w-2.5 rounded-full',
            !d.scheduled && !d.done ? 'bg-slate-200 dark:bg-slate-700' : '',
          ].join(' ')}
          style={
            d.done
              ? { backgroundColor: color }
              : d.scheduled
                ? { backgroundColor: withAlpha(color, 0.22) }
                : undefined
          }
        />
      ))}
    </div>
  );
}

interface HabitItemProps {
  habit: Habit;
  log: HabitLog | undefined;
  streak: number;
  best: number;
  days: DayState[];
  onOpen: () => void;
  onToggle: () => void;
  onStep: (delta: number) => void;
  onSlip: () => void;
}

/** Card used by the Streak View. */
export function HabitCard({ habit, log, streak, best, days, onOpen, ...actions }: HabitItemProps) {
  const color = colorHex(habit.color);
  return (
    <div className="card flex flex-col gap-3.5 p-4">
      <div className="flex items-start gap-3">
        <button
          type="button"
          onClick={onOpen}
          aria-label={`Open ${habit.name}, ${streakLabel(habit, streak)}`}
          className="flex min-w-0 flex-1 items-center gap-3 rounded-xl text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
        >
          <span
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-xl"
            style={{ backgroundColor: withAlpha(color, 0.16) }}
            aria-hidden="true"
          >
            {habit.emoji}
          </span>
          <span className="min-w-0">
            <span className="block truncate text-sm font-semibold">{habit.name}</span>
            <span className="mt-0.5 flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
              <Flame className="h-3.5 w-3.5 shrink-0 text-amber-500" aria-hidden="true" />
              {streakLabel(habit, streak)}
              {best > streak && <span className="truncate text-slate-400">· best {best}</span>}
            </span>
          </span>
        </button>
        <HabitAction habit={habit} log={log} {...actions} />
      </div>
      <WeekDots days={days} color={color} />
    </div>
  );
}

/** Row used by the List View. */
export function HabitRow({ habit, log, streak, onOpen, ...actions }: HabitItemProps) {
  const color = colorHex(habit.color);
  return (
    <div className="flex items-center gap-3 px-4 py-3">
      <HabitAction habit={habit} log={log} {...actions} />
      <button
        type="button"
        onClick={onOpen}
        aria-label={`Open ${habit.name}, ${streakLabel(habit, streak)}`}
        className="flex min-w-0 flex-1 items-center gap-3 rounded-lg text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
      >
        <span
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-lg"
          style={{ backgroundColor: withAlpha(color, 0.16) }}
          aria-hidden="true"
        >
          {habit.emoji}
        </span>
        <span className="min-w-0">
          <span className="block truncate text-sm font-semibold">{habit.name}</span>
          <span className="mt-0.5 flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
            <Flame className="h-3 w-3 shrink-0 text-amber-500" aria-hidden="true" />
            {streakLabel(habit, streak)}
          </span>
        </span>
      </button>
    </div>
  );
}

interface WeekStripProps {
  selected: string;
  today: string;
  weekStartsOn: 0 | 1;
  onSelect: (date: string) => void;
  summaryFor: (date: string) => { total: number; done: number };
}

/** Seven-day date picker for the List View. */
export function WeekStrip({ selected, today, weekStartsOn, onSelect, summaryFor }: WeekStripProps) {
  const weekStart = startOfWeek(selected, weekStartsOn);
  const thisWeek = startOfWeek(today, weekStartsOn);
  const canGoNext = weekStart < thisWeek;

  const shift = (weeks: number) => {
    const target = addDays(weekStart, weeks * 7);
    onSelect(target > today ? today : target);
  };

  return (
    <div className="card flex items-center gap-1 px-2 py-2">
      <button
        type="button"
        aria-label="Previous week"
        onClick={() => shift(-1)}
        className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-ink-700"
      >
        <ChevronLeft className="h-5 w-5" />
      </button>
      <div className="grid flex-1 grid-cols-7 gap-1">
        {Array.from({ length: 7 }, (_, i) => addDays(weekStart, i)).map((date) => {
          const isSelected = date === selected;
          const isToday = date === today;
          const future = date > today;
          const { total, done } = summaryFor(date);
          const complete = total > 0 && done >= total;
          return (
            <button
              key={date}
              type="button"
              disabled={future}
              onClick={() => onSelect(date)}
              aria-pressed={isSelected}
              aria-label={`${formatWeekday(date)} ${date}${isToday ? ', today' : ''}`}
              className={[
                'flex flex-col items-center gap-1 rounded-xl py-1.5 transition disabled:opacity-30',
                isSelected
                  ? 'bg-brand-600 text-white'
                  : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-ink-700',
              ].join(' ')}
            >
              <span className="text-[10px] font-semibold uppercase opacity-70">
                {formatWeekday(date).slice(0, 2)}
              </span>
              <span className="text-sm font-bold">{date.slice(8).replace(/^0/, '')}</span>
              <span
                className="h-1.5 w-1.5 rounded-full"
                style={{
                  backgroundColor: complete
                    ? isSelected
                      ? '#ffffff'
                      : '#10b981'
                    : total > 0 && done > 0
                      ? isSelected
                        ? 'rgba(255,255,255,0.6)'
                        : '#f59e0b'
                      : 'transparent',
                }}
              />
              {isToday && !isSelected && (
                <span className="sr-only">Today</span>
              )}
            </button>
          );
        })}
      </div>
      <button
        type="button"
        aria-label="Next week"
        disabled={!canGoNext}
        onClick={() => shift(1)}
        className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 disabled:opacity-30 dark:hover:bg-ink-700"
      >
        <ChevronRight className="h-5 w-5" />
      </button>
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

/** Calendar grid of the last few weeks, one column per week. */
export function Heatmap({ habit, logs, today, weekStartsOn, weeks = 16 }: HeatmapProps) {
  const color = colorHex(habit.color);
  const start = startOfWeek(addDays(today, -(weeks - 1) * 7), weekStartsOn);
  const dayNames = Array.from({ length: 7 }, (_, i) =>
    formatWeekday(addDays(start, i)).slice(0, 1)
  );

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
            <span key={i} className="flex h-3.5 w-3 items-center text-[9px] text-slate-400">
              {d}
            </span>
          ))}
        </div>
        <div className="flex gap-1 overflow-x-auto pb-1">
          {columns.map(({ first, label, w }) => (
            <div key={w} className="flex flex-col gap-1">
              <span className="h-3 text-[9px] font-medium text-slate-400">{label}</span>
              {Array.from({ length: 7 }, (_, d) => {
                const date = addDays(first, d);
                if (date > today) {
                  return <span key={d} className="h-3.5 w-3.5 rounded-[4px] bg-transparent" />;
                }
                const log = logs.get(`${habit.id}:${date}`);
                const kept = habit.type === 'quit' ? !log || log.value <= 0 : !!log && (habit.type === 'count' ? log.value >= Math.max(1, habit.target) : log.value >= 1);
                const scheduled =
                  habit.frequency.kind !== 'weekdays' ||
                  habit.frequency.days.includes(weekdayOf(date));
                const missed = habit.type !== 'quit' && scheduled && !kept;
                return (
                  <span
                    key={d}
                    title={`${date}${kept ? ' · kept' : missed ? ' · missed' : ''}`}
                    className={[
                      'h-3.5 w-3.5 rounded-[4px]',
                      kept || missed ? '' : 'bg-slate-100 dark:bg-ink-700',
                    ].join(' ')}
                    style={
                      kept
                        ? { backgroundColor: color }
                        : missed
                          ? { backgroundColor: withAlpha(color, 0.16) }
                          : undefined
                    }
                  />
                );
              })}
            </div>
          ))}
        </div>
      </div>
      <div className="mt-2 flex items-center gap-3 text-[11px] text-slate-400">
        <span className="flex items-center gap-1">
          <span className="h-3 w-3 rounded-[3px]" style={{ backgroundColor: color }} /> Kept
        </span>
        {habit.type !== 'quit' && (
          <span className="flex items-center gap-1">
            <span className="h-3 w-3 rounded-[3px]" style={{ backgroundColor: withAlpha(color, 0.16) }} /> Missed
          </span>
        )}
      </div>
    </div>
  );
}

export function ProgressSummary({
  done,
  total,
  label,
}: {
  done: number;
  total: number;
  label: string;
}) {
  const value = total === 0 ? 0 : done / total;
  return (
    <div className="flex items-center gap-4">
      <Ring value={value} size={68} stroke={7} label={`${done} of ${total} done`}>
        <span className="text-sm font-bold tabular-nums">{Math.round(value * 100)}%</span>
      </Ring>
      <div>
        <p className="text-sm font-semibold">{label}</p>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          {total === 0
            ? 'Nothing scheduled today'
            : done >= total
              ? 'All done. Nice work.'
              : `${total - done} to go`}
        </p>
      </div>
    </div>
  );
}

import { useState } from 'react';
import { Check, Minus, Plus, ShieldCheck, ShieldOff } from 'lucide-react';
import type { Habit, HabitLog } from '../types';
import { colorHex, withAlpha } from '../lib/colors';
import { ConfirmDialog } from './Modal';

interface HabitActionProps {
  habit: Habit;
  log: HabitLog | undefined;
  onToggle: () => void;
  onStep: (delta: number) => void;
  onSlip: () => void;
}

/** The control that logs a habit for one date: tick, counter, or slip. */
export function HabitAction({ habit, log, onToggle, onStep, onSlip }: HabitActionProps) {
  const [confirmSlip, setConfirmSlip] = useState(false);
  const color = colorHex(habit.color);

  if (habit.type === 'quit') {
    const slipped = !!log && log.value > 0;
    return (
      <>
        <button
          type="button"
          aria-pressed={slipped}
          aria-label={slipped ? `Undo slip for ${habit.name}` : `Mark a slip for ${habit.name}`}
          onClick={() => (slipped ? onSlip() : setConfirmSlip(true))}
          className={[
            'inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition',
            slipped
              ? 'border-rose-300 bg-rose-50 text-rose-700 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
              : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-ink-700',
          ].join(' ')}
        >
          {slipped ? <ShieldOff className="h-4 w-4" /> : <ShieldCheck className="h-4 w-4" />}
          {slipped ? 'Slipped' : 'Clean'}
        </button>
        <ConfirmDialog
          open={confirmSlip}
          title="Mark a slip?"
          message={`This resets your "${habit.name}" streak to zero. You can undo it straight after.`}
          confirmLabel="Mark slip"
          onConfirm={() => {
            setConfirmSlip(false);
            onSlip();
          }}
          onCancel={() => setConfirmSlip(false)}
        />
      </>
    );
  }

  if (habit.type === 'count') {
    const value = log?.value ?? 0;
    const target = Math.max(1, habit.target);
    const done = value >= target;
    return (
      <div className="flex items-center gap-1">
        <button
          type="button"
          aria-label={`Decrease ${habit.name}`}
          disabled={value === 0}
          onClick={() => onStep(-1)}
          className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-ink-700"
        >
          <Minus className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={onToggle}
          aria-pressed={done}
          aria-label={`${habit.name}: ${value} of ${target}. ${done ? 'Reset' : 'Complete'}`}
          className="min-w-[3.75rem] rounded-lg px-2 py-1.5 text-center text-sm font-bold tabular-nums transition"
          style={{
            backgroundColor: done ? color : withAlpha(color, 0.14),
            color: done ? '#ffffff' : color,
          }}
        >
          {value}/{target}
        </button>
        <button
          type="button"
          aria-label={`Increase ${habit.name}`}
          onClick={() => onStep(1)}
          className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-ink-700"
        >
          <Plus className="h-4 w-4" />
        </button>
      </div>
    );
  }

  const done = !!log && log.value >= 1;
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={done}
      aria-label={done ? `Mark ${habit.name} as not done` : `Mark ${habit.name} as done`}
      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 transition active:scale-95"
      style={{
        borderColor: done ? color : withAlpha(color, 0.45),
        backgroundColor: done ? color : 'transparent',
        color: done ? '#ffffff' : color,
      }}
    >
      <Check className="h-5 w-5" strokeWidth={3} />
    </button>
  );
}

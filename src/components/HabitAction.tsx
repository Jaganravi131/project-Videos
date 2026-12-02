import { useState } from 'react';
import { Check, Minus, Plus, ShieldCheck, ShieldOff } from 'lucide-react';
import type { Habit, HabitLog } from '../types';
import { colorHex, onColor, withAlpha } from '../lib/colors';
import { ConfirmDialog } from './Modal';

interface HabitActionProps {
  habit: Habit;
  log: HabitLog | undefined;
  onToggle: () => void;
  onStep: (delta: number) => void;
  onSlip: () => void;
}

/** The control that logs a habit for one date: round tick, counter, or slip. */
export function HabitAction({ habit, log, onToggle, onStep, onSlip }: HabitActionProps) {
  const [confirmSlip, setConfirmSlip] = useState(false);
  const color = colorHex(habit.color);
  const fg = onColor(color);

  if (habit.type === 'quit') {
    const slipped = !!log && log.value > 0;
    return (
      <>
        <button
          type="button"
          aria-pressed={slipped}
          aria-label={slipped ? `Undo slip for ${habit.name}` : `Mark a slip for ${habit.name}`}
          onClick={() => (slipped ? onSlip() : setConfirmSlip(true))}
          className="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-full px-4 text-xs font-bold transition active:scale-95"
          style={
            slipped
              ? { backgroundColor: withAlpha(color, 0.16), color }
              : { backgroundColor: color, color: fg }
          }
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
    const tint = withAlpha(color, 0.16);
    return (
      <div className="flex shrink-0 items-center gap-1">
        <button
          type="button"
          aria-label={`Decrease ${habit.name}`}
          disabled={value === 0}
          onClick={() => onStep(-1)}
          className="flex h-9 w-9 items-center justify-center rounded-full transition disabled:opacity-40"
          style={{ backgroundColor: tint, color }}
        >
          <Minus className="h-4 w-4" strokeWidth={3} />
        </button>
        <button
          type="button"
          onClick={onToggle}
          aria-pressed={done}
          aria-label={`${habit.name}: ${value} of ${target}. ${done ? 'Reset' : 'Complete'}`}
          className="h-11 min-w-[3.5rem] rounded-full px-2.5 text-center text-sm font-bold tabular-nums transition active:scale-95"
          style={{ backgroundColor: done ? color : tint, color: done ? fg : color }}
        >
          {value}/{target}
        </button>
        <button
          type="button"
          aria-label={`Increase ${habit.name}`}
          onClick={() => onStep(1)}
          className="flex h-9 w-9 items-center justify-center rounded-full transition"
          style={{ backgroundColor: tint, color }}
        >
          <Plus className="h-4 w-4" strokeWidth={3} />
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
      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition active:scale-90"
      style={{
        backgroundColor: done ? color : withAlpha(color, 0.16),
        color: done ? fg : withAlpha(color, 0.9),
      }}
    >
      <Check className="h-6 w-6" strokeWidth={done ? 3 : 2.5} />
    </button>
  );
}

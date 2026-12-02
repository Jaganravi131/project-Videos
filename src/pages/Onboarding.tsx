import { useState } from 'react';
import { Plus } from 'lucide-react';
import { HabitForm } from '../components/HabitForm';
import { Logo } from '../components/AppShell';
import { useStore } from '../lib/store';
import type { NewHabit } from '../types';
import { colorHex } from '../lib/colors';
import { HabitIcon } from '../lib/icons';

const SUGGESTIONS: NewHabit[] = [
  {
    name: 'Go to gym',
    emoji: 'icon:dumbbell',
    color: 'yellow',
    type: 'simple',
    target: 1,
    unit: '',
    frequency: { kind: 'weekdays', days: [1, 2, 3, 4, 5] },
    timeOfDay: 'morning',
    reminder: null,
    notes: '',
  },
  {
    name: 'Skincare',
    emoji: 'icon:sparkles',
    color: 'rose',
    type: 'simple',
    target: 1,
    unit: '',
    frequency: { kind: 'daily' },
    timeOfDay: 'evening',
    reminder: null,
    notes: '',
  },
  {
    name: 'Drink water',
    emoji: 'icon:droplet',
    color: 'cyan',
    type: 'count',
    target: 8,
    unit: 'glasses',
    frequency: { kind: 'daily' },
    timeOfDay: 'anytime',
    reminder: null,
    notes: '',
  },
  {
    name: 'Read 10 pages',
    emoji: 'icon:book',
    color: 'orange',
    type: 'simple',
    target: 1,
    unit: '',
    frequency: { kind: 'daily' },
    timeOfDay: 'evening',
    reminder: null,
    notes: '',
  },
  {
    name: 'Walk 30 minutes',
    emoji: 'icon:footprints',
    color: 'emerald',
    type: 'simple',
    target: 1,
    unit: '',
    frequency: { kind: 'daily' },
    timeOfDay: 'afternoon',
    reminder: null,
    notes: '',
  },
  {
    name: 'Meditate',
    emoji: 'icon:brain',
    color: 'purple',
    type: 'simple',
    target: 1,
    unit: '',
    frequency: { kind: 'daily' },
    timeOfDay: 'morning',
    reminder: null,
    notes: '',
  },
  {
    name: 'No sugar',
    emoji: 'icon:no-sugar',
    color: 'red',
    type: 'quit',
    target: 1,
    unit: '',
    frequency: { kind: 'daily' },
    timeOfDay: 'anytime',
    reminder: null,
    notes: '',
  },
  {
    name: 'Early rise',
    emoji: 'icon:sunrise',
    color: 'green',
    type: 'simple',
    target: 1,
    unit: '',
    frequency: { kind: 'weekdays', days: [1, 2, 3, 4, 5] },
    timeOfDay: 'morning',
    reminder: null,
    notes: '',
  },
];

export default function Onboarding() {
  const { addHabit, updateSettings } = useStore();
  const [picked, setPicked] = useState<string[]>([]);
  const [formOpen, setFormOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const toggle = (name: string) => {
    setPicked((prev) =>
      prev.includes(name) ? prev.filter((n) => n !== name) : [...prev, name]
    );
  };

  const finish = async () => {
    setBusy(true);
    try {
      for (const name of picked) {
        const suggestion = SUGGESTIONS.find((s) => s.name === name);
        if (suggestion) await addHabit(suggestion);
      }
      await updateSettings({ onboardingDone: true });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center overflow-y-auto bg-paper p-4 dark:bg-ink-900">
      <div className="w-full max-w-lg space-y-6 py-6">
        <div className="text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center">
            <Logo size={64} />
          </div>
          <h1 className="mt-4 text-2xl font-bold tracking-tight">Welcome to Habitly</h1>
          <p className="mt-2 text-sm text-neutral-500 dark:text-neutral-400">
            Pick a few habits to start with, or add your own. You can change everything later.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2">
          {SUGGESTIONS.map((s) => {
            const on = picked.includes(s.name);
            return (
              <button
                key={s.name}
                type="button"
                aria-pressed={on}
                onClick={() => toggle(s.name)}
                className={[
                  'flex items-center gap-2.5 rounded-2xl border px-3.5 py-3 text-left transition',
                  on
                    ? 'border-brand-400 bg-brand-400/15 dark:bg-brand-400/10'
                    : 'border-neutral-200 bg-white hover:bg-neutral-50 dark:border-neutral-700 dark:bg-ink-800 dark:hover:bg-ink-700',
                ].join(' ')}
              >
                <span
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full"
                  style={{ backgroundColor: colorHex(s.color), color: '#fff' }}
                  aria-hidden="true"
                >
                  <HabitIcon value={s.emoji} size={17} style={{ color: '#fff' }} />
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold">{s.name}</span>
                  <span className="block text-[11px] text-neutral-400">
                    {s.type === 'count'
                      ? `${s.target} ${s.unit} a day`
                      : s.type === 'quit'
                        ? 'Quit habit'
                        : s.frequency.kind === 'weekdays'
                          ? 'Weekdays'
                          : 'Every day'}
                  </span>
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-col gap-2 sm:flex-row">
          <button type="button" className="btn-secondary flex-1" onClick={() => setFormOpen(true)}>
            <Plus className="h-4 w-4" />
            Add my own
          </button>
          <button
            type="button"
            className="btn-primary flex-1"
            onClick={() => void finish()}
            disabled={busy}
          >
            {picked.length ? `Start with ${picked.length} selected` : 'Start from scratch'}
          </button>
        </div>

        <p className="text-center text-xs text-neutral-400">
          Your data stays on this device. No account, no upload.
        </p>
      </div>

      <HabitForm open={formOpen} onClose={() => setFormOpen(false)} />
    </div>
  );
}

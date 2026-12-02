import { Check } from 'lucide-react';
import type { ColorKey } from '../types';
import { COLORS, COLOR_KEYS, withAlpha } from '../lib/colors';

const EMOJI_GROUPS: Record<string, string[]> = {
  Health: ['🏃', '🏋️', '🧘', '🚴', '🏊', '🥗', '💧', '🍎', '😴', '💊', '🦷', '🧴'],
  Mind: ['📖', '✍️', '🧠', '🎯', '🗣️', '🎸', '🎨', '🧩', '📝', '🎧', '🌱', '☀️'],
  Work: ['💻', '📚', '📈', '💼', '⏰', '📅', '✅', '📧', '🛠️', '🧪', '📊', '🚀'],
  Life: ['🏠', '🧹', '🍳', '💰', '📞', '🐕', '🌳', '🚿', '🧺', '🚗', '🎁', '❤️'],
  Quit: ['🚭', '🍺', '🍬', '📱', '🎮', '☕', '🛍️', '🍕', '🎰', '💤', '🗣️', '🚫'],
};

interface EmojiPickerProps {
  value: string;
  onChange: (emoji: string) => void;
}

export function EmojiPicker({ value, onChange }: EmojiPickerProps) {
  return (
    <div className="space-y-3">
      {Object.entries(EMOJI_GROUPS).map(([group, emojis]) => (
        <div key={group}>
          <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
            {group}
          </p>
          <div className="grid grid-cols-6 gap-1.5 sm:grid-cols-12">
            {emojis.map((emoji) => {
              const selected = emoji === value;
              return (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => onChange(emoji)}
                  aria-label={`${group} ${emoji}`}
                  aria-pressed={selected}
                  className={[
                    'flex h-10 items-center justify-center rounded-xl text-xl transition',
                    selected
                      ? 'bg-brand-100 ring-2 ring-brand-500 dark:bg-brand-900/50'
                      : 'hover:bg-slate-100 dark:hover:bg-ink-700',
                  ].join(' ')}
                >
                  {emoji}
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

interface ColorPickerProps {
  value: ColorKey;
  onChange: (color: ColorKey) => void;
}

export function ColorPicker({ value, onChange }: ColorPickerProps) {
  return (
    <div className="flex flex-wrap gap-2">
      {COLOR_KEYS.map((key) => {
        const selected = key === value;
        return (
          <button
            key={key}
            type="button"
            onClick={() => onChange(key)}
            aria-label={COLORS[key].label}
            aria-pressed={selected}
            className="flex h-9 w-9 items-center justify-center rounded-full transition focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
            style={{
              backgroundColor: COLORS[key].hex,
              boxShadow: selected ? `0 0 0 3px ${withAlpha(COLORS[key].hex, 0.35)}` : undefined,
            }}
          >
            {selected && <Check className="h-4 w-4 text-white" strokeWidth={3} />}
          </button>
        );
      })}
    </div>
  );
}

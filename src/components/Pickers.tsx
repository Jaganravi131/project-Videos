import { useState } from 'react';
import { Check } from 'lucide-react';
import type { ColorKey } from '../types';
import { COLORS, COLOR_KEYS, onColor, withAlpha } from '../lib/colors';
import { ICONS, ICON_PREFIX } from '../lib/icons';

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

const ICON_GROUPS = Object.entries(ICONS).reduce<Record<string, string[]>>((acc, [name, def]) => {
  (acc[def.group] ??= []).push(name);
  return acc;
}, {});

/** Line icons first (the default look), with emoji as an alternative tab. */
export function IconPicker({ value, onChange, color }: EmojiPickerProps & { color: string }) {
  const [tab, setTab] = useState<'icons' | 'emoji'>(value.startsWith(ICON_PREFIX) || !value ? 'icons' : 'emoji');
  return (
    <div className="space-y-3">
      <div className="flex w-fit rounded-xl bg-neutral-100 p-1 dark:bg-ink-700" role="group" aria-label="Icon style">
        {(['icons', 'emoji'] as const).map((t) => (
          <button
            key={t}
            type="button"
            aria-pressed={tab === t}
            onClick={() => setTab(t)}
            className={[
              'rounded-lg px-3 py-1.5 text-xs font-semibold capitalize transition',
              tab === t
                ? 'bg-white text-neutral-900 shadow-sm dark:bg-ink-500 dark:text-white'
                : 'text-neutral-500 dark:text-neutral-400',
            ].join(' ')}
          >
            {t === 'icons' ? 'Icons' : 'Emoji'}
          </button>
        ))}
      </div>
      {tab === 'emoji' ? (
        <EmojiPicker value={value} onChange={onChange} />
      ) : (
        <div className="space-y-3">
          {Object.entries(ICON_GROUPS).map(([group, names]) => (
            <div key={group}>
              <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-neutral-400">{group}</p>
              <div className="grid grid-cols-6 gap-1.5 sm:grid-cols-12">
                {names.map((name) => {
                  const id = `${ICON_PREFIX}${name}`;
                  const selected = id === value;
                  const Icon = ICONS[name].icon;
                  return (
                    <button
                      key={name}
                      type="button"
                      onClick={() => onChange(id)}
                      aria-label={ICONS[name].label}
                      aria-pressed={selected}
                      title={ICONS[name].label}
                      className="flex h-10 items-center justify-center rounded-full transition hover:bg-neutral-100 dark:hover:bg-ink-700"
                      style={selected ? { backgroundColor: color, color: onColor(color) } : undefined}
                    >
                      <Icon className="h-5 w-5" strokeWidth={2.2} aria-hidden="true" />
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function EmojiPicker({ value, onChange }: EmojiPickerProps) {
  return (
    <div className="space-y-3">
      {Object.entries(EMOJI_GROUPS).map(([group, emojis]) => (
        <div key={group}>
          <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-neutral-400">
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
                      ? 'selected-tile'
                      : 'hover:bg-neutral-100 dark:hover:bg-ink-700',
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
            className="flex h-9 w-9 items-center justify-center rounded-full transition focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
            style={{
              backgroundColor: COLORS[key].hex,
              boxShadow: selected ? `0 0 0 3px ${withAlpha(COLORS[key].hex, 0.35)}` : undefined,
            }}
          >
            {selected && <Check className="h-4 w-4" style={{ color: onColor(COLORS[key].hex) }} strokeWidth={3} />}
          </button>
        );
      })}
    </div>
  );
}

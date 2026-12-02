import { useMemo, useState } from 'react';
import { BookOpen, Pencil, Plus, Trash2, X } from 'lucide-react';
import { EntryComposer } from '../components/EntryComposer';
import { EntryMedia } from '../components/EntryMedia';
import { ConfirmDialog } from '../components/Modal';
import { colorHex, withAlpha } from '../lib/colors';
import { relativeDayLabel } from '../lib/date';
import { useStore } from '../lib/store';
import { useTodayKey } from '../lib/useToday';
import type { JournalEntry } from '../types';
import { HabitIcon, textPrefix } from '../lib/icons';
import { useBackHandler } from '../lib/backStack';

export default function Journal() {
  const { entries, habits, deleteEntry } = useStore();
  const today = useTodayKey();
  const [composerOpen, setComposerOpen] = useState(false);
  const [editing, setEditing] = useState<JournalEntry | null>(null);
  const [filter, setFilter] = useState('all');
  const [lightbox, setLightbox] = useState<string | null>(null);
  useBackHandler(lightbox !== null, () => setLightbox(null));
  const [deleting, setDeleting] = useState<JournalEntry | null>(null);

  const habitById = useMemo(() => new Map(habits.map((h) => [h.id, h])), [habits]);

  const groups = useMemo(() => {
    const map = new Map<string, JournalEntry[]>();
    for (const entry of entries) {
      if (filter !== 'all' && entry.habitId !== filter) continue;
      const list = map.get(entry.date);
      if (list) list.push(entry);
      else map.set(entry.date, [entry]);
    }
    return [...map.entries()];
  }, [entries, filter]);

  const openNew = () => {
    setEditing(null);
    setComposerOpen(true);
  };

  const openEdit = (entry: JournalEntry) => {
    setEditing(entry);
    setComposerOpen(true);
  };

  return (
    <div className="space-y-5">
      <header className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Journal</h1>
          <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
            Notes, photos and voice memos from your journey.
          </p>
        </div>
        <button type="button" onClick={openNew} className="btn-primary hidden md:inline-flex">
          <Plus className="h-4 w-4" />
          New entry
        </button>
      </header>

      {habits.length > 0 && (
        <div>
          <label className="sr-only" htmlFor="journal-filter">
            Filter by habit
          </label>
          <select
            id="journal-filter"
            className="input max-w-xs"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          >
            <option value="all">All entries</option>
            {habits.map((h) => (
              <option key={h.id} value={h.id}>
                {textPrefix(h.emoji)}{h.name}
              </option>
            ))}
          </select>
        </div>
      )}

      {groups.length === 0 ? (
        <div className="card flex flex-col items-center gap-3 px-6 py-12 text-center">
          <BookOpen className="h-9 w-9 text-neutral-300 dark:text-neutral-600" aria-hidden="true" />
          <h2 className="text-base font-semibold">Nothing logged yet</h2>
          <p className="max-w-sm text-sm text-neutral-500 dark:text-neutral-400">
            Add a note, a photo or a voice memo. Entries appear here as a timeline.
          </p>
          <button type="button" className="btn-primary" onClick={openNew}>
            <Plus className="h-4 w-4" />
            Write the first entry
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          {groups.map(([date, items]) => (
            <section key={date}>
              <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-neutral-400">
                {relativeDayLabel(date, today)}
              </h2>
              <div className="space-y-3">
                {items.map((entry) => {
                  const habit = entry.habitId ? habitById.get(entry.habitId) : undefined;
                  const color = habit ? colorHex(habit.color) : '#9E9E9E';
                  return (
                    <article key={entry.id} className="card p-4">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex min-w-0 flex-wrap items-center gap-2 text-xs text-neutral-400">
                          <span className="font-medium tabular-nums">{entry.time}</span>
                          {habit && (
                            <span
                              className="chip"
                              style={{ backgroundColor: withAlpha(color, 0.14), color }}
                            >
                              <HabitIcon value={habit.emoji} size={13} />
                              {habit.name}
                            </span>
                          )}
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEdit(entry)}
                            aria-label="Edit entry"
                            className="rounded-lg p-1.5 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-600 dark:hover:bg-ink-700"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleting(entry)}
                            aria-label="Delete entry"
                            className="rounded-lg p-1.5 text-neutral-400 hover:bg-neutral-100 hover:text-rose-600 dark:hover:bg-ink-700"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                      {entry.text && (
                        <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-neutral-700 dark:text-neutral-200">
                          {entry.text}
                        </p>
                      )}
                      <EntryMedia ids={entry.mediaIds} onOpenImage={setLightbox} />
                    </article>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}

      <button
        type="button"
        onClick={openNew}
        aria-label="New entry"
        className="fixed bottom-24 right-4 z-20 flex h-14 w-14 items-center justify-center rounded-full bg-brand-400 text-black shadow-lg transition hover:bg-brand-500 active:scale-95 md:hidden"
      >
        <Plus className="h-6 w-6" />
      </button>

      <EntryComposer
        open={composerOpen}
        entry={editing}
        onClose={() => {
          setComposerOpen(false);
          setEditing(null);
        }}
      />

      <ConfirmDialog
        open={deleting !== null}
        title="Delete this entry?"
        message="The note and its photos or voice memos will be removed."
        onConfirm={() => {
          if (deleting) void deleteEntry(deleting.id);
          setDeleting(null);
        }}
        onCancel={() => setDeleting(null)}
      />

      {lightbox && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4"
          onClick={() => setLightbox(null)}
          role="dialog"
          aria-modal="true"
          aria-label="Photo"
        >
          <button
            type="button"
            onClick={() => setLightbox(null)}
            aria-label="Close photo"
            className="absolute right-4 top-4 rounded-full bg-white/10 p-2 text-white hover:bg-white/20"
          >
            <X className="h-6 w-6" />
          </button>
          <img
            src={lightbox}
            alt=""
            className="max-h-full max-w-full rounded-lg object-contain"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </div>
  );
}

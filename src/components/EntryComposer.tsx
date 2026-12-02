import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { ImagePlus, Mic, X } from 'lucide-react';
import type { JournalEntry } from '../types';
import { currentTime, todayKey } from '../lib/date';
import { compressImage } from '../lib/images';
import { useMedia } from '../lib/useMedia';
import { useStore, type NewMedia } from '../lib/store';
import { AudioRecorder } from './AudioRecorder';
import { Modal } from './Modal';
import { useToast } from './Toast';
import { textPrefix } from '../lib/icons';

interface Pending {
  media: NewMedia;
  url: string;
}

interface EntryComposerProps {
  open: boolean;
  entry?: JournalEntry | null;
  /** Pre-selects the linked habit for a new entry. */
  habitId?: string | null;
  /** Pre-fills the date for a new entry. */
  date?: string;
  /** Opens the photo picker as soon as the composer opens. */
  pickPhoto?: boolean;
  onClose: () => void;
}

export function EntryComposer({
  open,
  entry,
  habitId: presetHabit,
  date: presetDate,
  pickPhoto,
  onClose,
}: EntryComposerProps) {
  const { habits, addEntry, updateEntry } = useStore();
  const { push } = useToast();

  const [text, setText] = useState('');
  const [habitId, setHabitId] = useState('');
  const [date, setDate] = useState(todayKey());
  const [time, setTime] = useState(currentTime());
  const [pending, setPending] = useState<Pending[]>([]);
  const [removed, setRemoved] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement | null>(null);

  const existing = useMedia(open && entry ? entry.mediaIds : []);
  const visibleExisting = existing.filter((m) => !removed.includes(m.id));

  const pendingRef = useRef<Pending[]>([]);
  pendingRef.current = pending;

  useEffect(() => {
    if (!open) return;
    setError(null);
    setRemoved([]);
    pendingRef.current.forEach((p) => URL.revokeObjectURL(p.url));
    setPending([]);
    if (entry) {
      setText(entry.text);
      setHabitId(entry.habitId ?? '');
      setDate(entry.date);
      setTime(entry.time);
    } else {
      setText('');
      setHabitId(presetHabit ?? '');
      setDate(presetDate ?? todayKey());
      setTime(currentTime());
      if (pickPhoto) {
        // Let the dialog mount first so the input exists.
        window.setTimeout(() => fileInput.current?.click(), 50);
      }
    }
  }, [open, entry, presetHabit, presetDate, pickPhoto]);

  useEffect(
    () => () => {
      pendingRef.current.forEach((p) => URL.revokeObjectURL(p.url));
    },
    []
  );

  const onFiles = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (files.length === 0) return;

    setBusy(true);
    for (const file of files) {
      try {
        const image = await compressImage(file);
        const media: NewMedia = { kind: 'photo', mime: image.mime, data: image.data, duration: null };
        const url = URL.createObjectURL(new Blob([image.data], { type: image.mime }));
        setPending((prev) => [...prev, { media, url }]);
      } catch {
        push(`Could not read ${file.name}`, 'error');
      }
    }
    setBusy(false);
  };

  const addAudio = (media: NewMedia) => {
    const url = URL.createObjectURL(new Blob([media.data], { type: media.mime }));
    setPending((prev) => [...prev, { media, url }]);
  };

  const removePending = (url: string) => {
    URL.revokeObjectURL(url);
    setPending((prev) => prev.filter((p) => p.url !== url));
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!text.trim() && pending.length === 0 && visibleExisting.length === 0) {
      setError('Write something, or add a photo or voice note.');
      return;
    }

    setBusy(true);
    try {
      const input = {
        date,
        time,
        habitId: habitId || null,
        text: text.trim(),
        media: pending.map((p) => p.media),
      };
      if (entry) {
        await updateEntry(entry.id, input, visibleExisting.map((m) => m.id));
        push('Entry updated', 'success');
      } else {
        await addEntry(input);
        push('Entry saved', 'success');
      }
      onClose();
    } catch {
      setError('Could not save this entry. Device storage may be full.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title={entry ? 'Edit entry' : 'New journal entry'}>
      <form onSubmit={submit} className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label" htmlFor="entry-date">
              Date
            </label>
            <input
              id="entry-date"
              type="date"
              className="input"
              value={date}
              max={todayKey()}
              onChange={(e) => setDate(e.target.value)}
            />
          </div>
          <div>
            <label className="label" htmlFor="entry-time">
              Time
            </label>
            <input
              id="entry-time"
              type="time"
              className="input"
              value={time}
              onChange={(e) => setTime(e.target.value)}
            />
          </div>
        </div>

        <div>
          <label className="label" htmlFor="entry-habit">
            Habit (optional)
          </label>
          <select
            id="entry-habit"
            className="input"
            value={habitId}
            onChange={(e) => setHabitId(e.target.value)}
          >
            <option value="">No habit</option>
            {habits.map((h) => (
              <option key={h.id} value={h.id}>
                {textPrefix(h.emoji)}{h.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="label" htmlFor="entry-text">
            What happened?
          </label>
          <textarea
            id="entry-text"
            className="input min-h-[7rem] resize-y"
            value={text}
            maxLength={4000}
            autoFocus
            placeholder="A small win, a reflection, a milestone…"
            onChange={(e) => setText(e.target.value)}
          />
        </div>

        {(visibleExisting.length > 0 || pending.length > 0) && (
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
            {visibleExisting.map((m) => (
              <div key={m.id} className="relative aspect-square overflow-hidden rounded-xl bg-neutral-100 dark:bg-ink-700">
                {m.kind === 'photo' ? (
                  <img src={m.url} alt="" className="h-full w-full object-cover" />
                ) : (
                  <div className="flex h-full items-center justify-center">
                    <Mic className="h-6 w-6 text-neutral-400" />
                  </div>
                )}
                <button
                  type="button"
                  aria-label="Remove attachment"
                  onClick={() => setRemoved((prev) => [...prev, m.id])}
                  className="absolute right-1 top-1 rounded-full bg-neutral-900/70 p-1 text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
            {pending.map((p) => (
              <div key={p.url} className="relative aspect-square overflow-hidden rounded-xl bg-neutral-100 dark:bg-ink-700">
                {p.media.kind === 'photo' ? (
                  <img src={p.url} alt="" className="h-full w-full object-cover" />
                ) : (
                  <div className="flex h-full items-center justify-center">
                    <Mic className="h-6 w-6 text-neutral-400" />
                  </div>
                )}
                <button
                  type="button"
                  aria-label="Remove attachment"
                  onClick={() => removePending(p.url)}
                  className="absolute right-1 top-1 rounded-full bg-neutral-900/70 p-1 text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInput}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={(e) => void onFiles(e)}
          />
          <button type="button" className="btn-secondary" onClick={() => fileInput.current?.click()}>
            <ImagePlus className="h-4 w-4" />
            Add photos
          </button>
          <AudioRecorder onRecorded={addAudio} />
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
          <button type="submit" className="btn-primary" disabled={busy}>
            {entry ? 'Save changes' : 'Save entry'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

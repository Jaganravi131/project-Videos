import { Mic } from 'lucide-react';
import { useMedia } from '../lib/useMedia';

interface EntryMediaProps {
  ids: string[];
  onOpenImage: (url: string) => void;
}

/** Photos in a grid and voice notes as players, for one journal entry. */
export function EntryMedia({ ids, onOpenImage }: EntryMediaProps) {
  const media = useMedia(ids);
  if (media.length === 0) return null;

  const photos = media.filter((m) => m.kind === 'photo');
  const audio = media.filter((m) => m.kind === 'audio');

  return (
    <div className="mt-3 space-y-2">
      {photos.length > 0 && (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {photos.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => onOpenImage(m.url)}
              aria-label="Open photo"
              className="group aspect-square overflow-hidden rounded-xl bg-neutral-100 dark:bg-ink-700"
            >
              <img
                src={m.url}
                alt=""
                loading="lazy"
                className="h-full w-full object-cover transition group-hover:scale-105"
              />
            </button>
          ))}
        </div>
      )}
      {audio.map((m) => (
        <div
          key={m.id}
          className="flex items-center gap-2 rounded-xl bg-neutral-100 px-3 py-2 dark:bg-ink-700"
        >
          <Mic className="h-4 w-4 shrink-0 text-neutral-400" aria-hidden="true" />
          <audio controls src={m.url} className="h-8 w-full" preload="metadata" />
        </div>
      ))}
    </div>
  );
}

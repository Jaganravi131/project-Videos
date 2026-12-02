import { useEffect, useState } from 'react';
import type { MediaKind } from '../types';
import { getMedia } from './db';

export interface LoadedMedia {
  id: string;
  kind: MediaKind;
  mime: string;
  duration: number | null;
  url: string;
}

/** Loads media blobs for the given ids and exposes object URLs for them. */
export function useMedia(ids: string[]): LoadedMedia[] {
  const key = ids.join('|');
  const [items, setItems] = useState<LoadedMedia[]>([]);

  useEffect(() => {
    let cancelled = false;
    const urls: string[] = [];

    if (ids.length === 0) {
      setItems([]);
      return;
    }

    getMedia(ids)
      .then((rows) => {
        if (cancelled) return;
        const byId = new Map(rows.map((r) => [r.id, r]));
        const out: LoadedMedia[] = [];
        for (const id of ids) {
          const row = byId.get(id);
          if (!row) continue;
          const url = URL.createObjectURL(new Blob([row.data], { type: row.mime }));
          urls.push(url);
          out.push({ id: row.id, kind: row.kind, mime: row.mime, duration: row.duration, url });
        }
        setItems(out);
      })
      .catch(() => {
        if (!cancelled) setItems([]);
      });

    return () => {
      cancelled = true;
      urls.forEach((u) => URL.revokeObjectURL(u));
    };
    // ids is recreated every render; key captures its contents.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return items;
}

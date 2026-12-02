import { useEffect, useRef, useState } from 'react';
import { Mic, Square } from 'lucide-react';
import { readBlob } from '../lib/images';
import type { NewMedia } from '../lib/store';

interface AudioRecorderProps {
  onRecorded: (media: NewMedia) => void;
}

/** Records a voice note with MediaRecorder. Hidden where recording is unavailable. */
export function AudioRecorder({ onRecorded }: AudioRecorderProps) {
  const [supported, setSupported] = useState(false);
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const chunks = useRef<BlobPart[]>([]);
  const elapsed = useRef(0);

  useEffect(() => {
    setSupported(
      typeof MediaRecorder !== 'undefined' &&
        !!navigator.mediaDevices &&
        typeof navigator.mediaDevices.getUserMedia === 'function'
    );
  }, []);

  useEffect(() => {
    if (!recording) return;
    const timer = window.setInterval(() => {
      elapsed.current += 1;
      setSeconds(elapsed.current);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [recording]);

  useEffect(
    () => () => {
      recorder.current?.stream.getTracks().forEach((t) => t.stop());
    },
    []
  );

  if (!supported) return null;

  const start = async () => {
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      chunks.current = [];
      elapsed.current = 0;
      setSeconds(0);

      rec.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.current.push(e.data);
      };
      rec.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunks.current, { type: rec.mimeType || 'audio/webm' });
        void readBlob(blob).then((data) => {
          onRecorded({
            kind: 'audio',
            mime: blob.type || 'audio/webm',
            data,
            duration: elapsed.current,
          });
        });
      };

      rec.start();
      recorder.current = rec;
      setRecording(true);
    } catch {
      setError('Microphone access was denied.');
    }
  };

  const stop = () => {
    recorder.current?.stop();
    recorder.current = null;
    setRecording(false);
  };

  return (
    <div className="flex items-center gap-3">
      {recording ? (
        <button type="button" onClick={stop} className="btn-secondary text-rose-600 dark:text-rose-400">
          <Square className="h-4 w-4 fill-current" />
          Stop · {seconds}s
        </button>
      ) : (
        <button type="button" onClick={() => void start()} className="btn-secondary">
          <Mic className="h-4 w-4" />
          Record voice note
        </button>
      )}
      {error && <span className="text-xs text-rose-600 dark:text-rose-400">{error}</span>}
    </div>
  );
}

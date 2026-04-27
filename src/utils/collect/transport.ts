import type { CollectedEvent } from './types';

function endpoint(): string {
  const base = import.meta.env.VITE_SUPABASE_URL;
  if (!base) throw new Error('VITE_SUPABASE_URL not set — cannot post analytics');
  return `${base}/functions/v1/ingest-analytics`;
}

export async function sendBatch(events: CollectedEvent[]): Promise<boolean> {
  if (events.length === 0) return true;
  try {
    const res = await fetch(endpoint(), {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ events }),
      keepalive: true,
    });
    return res.ok;
  } catch {
    return false;
  }
}

export function sendBatchBeacon(events: CollectedEvent[]): boolean {
  if (events.length === 0) return true;
  if (typeof navigator === 'undefined' || typeof navigator.sendBeacon !== 'function') {
    return false;
  }
  try {
    const blob = new Blob([JSON.stringify({ events })], { type: 'application/json' });
    return navigator.sendBeacon(endpoint(), blob);
  } catch {
    return false;
  }
}

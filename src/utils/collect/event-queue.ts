// Event batching queue for analytics
// Flushes every 10 events or 30 seconds, uses fetch keepalive on page unload

import { supabase } from '@lib/supabase';

interface QueuedEvent {
  seller_id: string;
  event_type: string;
  product_id: string | null;
  event_data: Record<string, unknown>;
  session_id: string;
  created_at: string;
}

const BATCH_SIZE = 10;
const FLUSH_INTERVAL_MS = 30_000;
const MAX_QUEUE_SIZE = 200;
const MAX_RETRIES = 3;

let queue: QueuedEvent[] = [];
let retryCount = 0;
let flushTimer: ReturnType<typeof setInterval> | null = null;
let cachedAccessToken: string | null = null;
let visibilityHandler: (() => void) | null = null;

// Cache auth token on auth state changes
supabase.auth.onAuthStateChange((_event, session) => {
  cachedAccessToken = session?.access_token ?? null;
});

export function enqueueEvent(event: QueuedEvent): void {
  if (queue.length >= MAX_QUEUE_SIZE) {
    queue.shift(); // drop oldest event if queue is full
  }
  queue.push(event);
  if (queue.length >= BATCH_SIZE) {
    flush();
  }
}

export async function flush(): Promise<void> {
  if (queue.length === 0) return;

  const batch = [...queue];
  queue = [];

  try {
    const { error } = await supabase.from('analytics_events').insert(batch);
    if (error) {
      retryCount++;
      if (retryCount <= MAX_RETRIES) {
        queue.unshift(...batch);
      }
      // After MAX_RETRIES, drop the batch silently
    } else {
      retryCount = 0; // reset on success
    }
  } catch {
    retryCount++;
    if (retryCount <= MAX_RETRIES) {
      queue.unshift(...batch);
    }
  }
}

function handleVisibilityChange(): void {
  if (document.visibilityState === 'hidden' && queue.length > 0 && cachedAccessToken) {
    const url = `${import.meta.env.VITE_SUPABASE_URL}/rest/v1/analytics_events`;
    fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'apikey': import.meta.env.VITE_SUPABASE_ANON_KEY,
        'Authorization': `Bearer ${cachedAccessToken}`,
        'Prefer': 'return=minimal',
      },
      body: JSON.stringify(queue),
      keepalive: true,
    }).catch(() => {});
    queue = [];
  }
}

export function startFlushTimer(): void {
  if (flushTimer) return;
  flushTimer = setInterval(flush, FLUSH_INTERVAL_MS);

  if (typeof window !== 'undefined' && !visibilityHandler) {
    visibilityHandler = handleVisibilityChange;
    window.addEventListener('visibilitychange', visibilityHandler);
  }
}

export function stopFlushTimer(): void {
  if (flushTimer) {
    clearInterval(flushTimer);
    flushTimer = null;
  }
  if (visibilityHandler && typeof window !== 'undefined') {
    window.removeEventListener('visibilitychange', visibilityHandler);
    visibilityHandler = null;
  }
}

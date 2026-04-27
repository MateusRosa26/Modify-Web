// In-memory FIFO event queue with three flush triggers:
//   1) timer (every 5s)
//   2) buffer reaches 10
//   3) visibilitychange→hidden / pagehide → use sendBeacon
// Buffer is hard-capped at 50; oldest events are dropped if the cap is hit
// (only happens if the network is offline AND the user is hammering events).

import type { CollectedEvent } from './types';
import { sendBatch, sendBatchBeacon } from './transport';

const FLUSH_INTERVAL_MS = 5000;
const FLUSH_AT_COUNT = 10;
const HARD_CAP = 50;

let queue: CollectedEvent[] = [];
let timer: ReturnType<typeof setInterval> | null = null;
let listenersAttached = false;
let disabled = false;

function attachUnloadListeners(): void {
  if (listenersAttached || typeof document === 'undefined') return;
  listenersAttached = true;
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flushBeacon();
  });
  window.addEventListener('pagehide', () => flushBeacon());
}

function flushBeacon(): void {
  if (queue.length === 0) return;
  const batch = queue.splice(0, queue.length);
  const ok = sendBatchBeacon(batch);
  if (!ok) {
    // Beacon failed — re-queue (likely we'll never run again, but try).
    queue = batch.concat(queue).slice(-HARD_CAP);
  }
}

async function flushFetch(): Promise<void> {
  if (queue.length === 0) return;
  const batch = queue.splice(0, queue.length);
  const ok = await sendBatch(batch);
  if (!ok) {
    // Fetch failed — put events back at the front so next flush retries them.
    queue = batch.concat(queue).slice(-HARD_CAP);
  }
}

export function enqueueEvent(event: CollectedEvent): void {
  if (disabled) return;
  queue.push(event);
  if (queue.length > HARD_CAP) queue = queue.slice(-HARD_CAP);
  if (queue.length >= FLUSH_AT_COUNT) {
    void flushFetch();
  }
}

export async function flushNow(): Promise<void> {
  await flushFetch();
}

export function startFlushTimer(): void {
  if (timer) return;
  attachUnloadListeners();
  timer = setInterval(() => { void flushFetch(); }, FLUSH_INTERVAL_MS);
}

export function stopFlushTimer(): void {
  if (timer) { clearInterval(timer); timer = null; }
}

// Disable the queue (used on consent rejection). Drops in-flight events.
export function disableQueue(): void {
  disabled = true;
  queue = [];
  stopFlushTimer();
}

export function enableQueue(): void {
  disabled = false;
  startFlushTimer();
}

// Test-only escape hatch.
export function __clearQueueForTests(): void {
  queue = [];
  disabled = false;
}

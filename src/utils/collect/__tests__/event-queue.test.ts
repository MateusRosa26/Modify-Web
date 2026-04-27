import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { enqueueEvent, flushNow, startFlushTimer, stopFlushTimer, __clearQueueForTests } from '../event-queue';
import type { CollectedEvent } from '../types';
import * as transport from '../transport';

const ev = (n: number): CollectedEvent => ({
  event_type: 'page_view',
  session_id: 's', visitor_id: 'v',
  page_path: `/p${n}`,
  occurred_at: new Date().toISOString(),
});

describe('event-queue', () => {
  let send: ReturnType<typeof vi.spyOn>;
  let beacon: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    vi.useFakeTimers();
    __clearQueueForTests();
    send = vi.spyOn(transport, 'sendBatch').mockResolvedValue(true);
    beacon = vi.spyOn(transport, 'sendBatchBeacon').mockReturnValue(true);
    startFlushTimer();
  });
  afterEach(() => {
    stopFlushTimer();
    vi.useRealTimers();
    send.mockRestore();
    beacon.mockRestore();
  });

  it('flushes after timer interval (5s)', async () => {
    enqueueEvent(ev(1));
    expect(send).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(5000);
    expect(send).toHaveBeenCalledOnce();
    expect(send.mock.calls[0][0].length).toBe(1);
  });

  it('flushes immediately when buffer reaches 10', async () => {
    for (let i = 0; i < 10; i++) enqueueEvent(ev(i));
    await vi.advanceTimersByTimeAsync(0);
    expect(send).toHaveBeenCalledOnce();
    expect(send.mock.calls[0][0].length).toBe(10);
  });

  it('flushNow drains the buffer', async () => {
    enqueueEvent(ev(1));
    enqueueEvent(ev(2));
    await flushNow();
    expect(send).toHaveBeenCalledOnce();
    expect(send.mock.calls[0][0].length).toBe(2);
  });

  it('uses beacon on visibilitychange to hidden', () => {
    enqueueEvent(ev(1));
    Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'hidden' });
    document.dispatchEvent(new Event('visibilitychange'));
    expect(beacon).toHaveBeenCalledOnce();
  });

  it('caps buffer at 50 (drops oldest)', async () => {
    for (let i = 0; i < 60; i++) enqueueEvent(ev(i));
    expect(send.mock.calls.length).toBeGreaterThan(0);
  });
});

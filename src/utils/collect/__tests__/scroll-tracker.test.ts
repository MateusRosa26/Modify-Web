import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  installScrollTracker,
  resetScrollTracker,
  __uninstallScrollTrackerForTests,
} from '../scroll-tracker';
import * as queue from '../event-queue';

vi.mock('../init', () => ({
  getAnalyticsEnrichment: vi.fn(() => ({ session_id: 's', visitor_id: 'v' })),
}));

function setMetrics(scrollY: number, innerHeight: number, scrollHeight: number) {
  Object.defineProperty(window, 'scrollY', { value: scrollY, writable: true, configurable: true });
  Object.defineProperty(window, 'innerHeight', { value: innerHeight, writable: true, configurable: true });
  Object.defineProperty(document.documentElement, 'scrollHeight', {
    value: scrollHeight,
    writable: true,
    configurable: true,
  });
}

async function flushRaf() {
  // jsdom's requestAnimationFrame is implemented via setTimeout(16); wait it out.
  await new Promise((r) => setTimeout(r, 30));
}

describe('scroll-tracker', () => {
  let spy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    __uninstallScrollTrackerForTests();
    spy = vi.spyOn(queue, 'enqueueEventWithEnrichment').mockImplementation(() => {});
  });

  afterEach(() => {
    spy.mockRestore();
    __uninstallScrollTrackerForTests();
  });

  it('emits scroll_milestone once for each threshold crossed in order', async () => {
    setMetrics(0, 800, 4000); // depth = 800/4000 = 20% on mount
    installScrollTracker();
    expect(spy).not.toHaveBeenCalled();

    setMetrics(400, 800, 4000); // (400+800)/4000 = 30%
    window.dispatchEvent(new Event('scroll'));
    await flushRaf();

    setMetrics(1700, 800, 4000); // 62%
    window.dispatchEvent(new Event('scroll'));
    await flushRaf();

    setMetrics(2300, 800, 4000); // 77%
    window.dispatchEvent(new Event('scroll'));
    await flushRaf();

    setMetrics(3200, 800, 4000); // 100%
    window.dispatchEvent(new Event('scroll'));
    await flushRaf();

    const depths = spy.mock.calls
      .map((c) => (c[0] as Record<string, unknown>).scroll_depth as number)
      .sort((a, b) => a - b);
    expect(depths).toEqual([25, 50, 75, 100]);
  });

  it('emits 100 immediately when document is shorter than viewport', () => {
    setMetrics(0, 800, 800);
    installScrollTracker();
    expect(spy).toHaveBeenCalledWith(
      expect.objectContaining({ event_type: 'scroll_milestone', scroll_depth: 100 })
    );
  });

  it('resetScrollTracker clears the fired set so milestones can be re-emitted', async () => {
    setMetrics(0, 800, 4000);
    installScrollTracker();
    setMetrics(1000, 800, 4000); // 45%
    window.dispatchEvent(new Event('scroll'));
    await flushRaf();
    expect(spy).toHaveBeenCalledWith(expect.objectContaining({ scroll_depth: 25 }));

    spy.mockClear();
    resetScrollTracker();
    setMetrics(1100, 800, 4000); // 47.5%
    window.dispatchEvent(new Event('scroll'));
    await flushRaf();
    expect(spy).toHaveBeenCalledWith(expect.objectContaining({ scroll_depth: 25 }));
  });

  it('is a singleton — install twice does not double-listen', async () => {
    setMetrics(0, 800, 4000);
    installScrollTracker();
    installScrollTracker();
    setMetrics(1100, 800, 4000); // 47.5%
    window.dispatchEvent(new Event('scroll'));
    await flushRaf();
    const fired25 = spy.mock.calls.filter((c) => (c[0] as Record<string, unknown>).scroll_depth === 25);
    expect(fired25.length).toBe(1);
  });
});

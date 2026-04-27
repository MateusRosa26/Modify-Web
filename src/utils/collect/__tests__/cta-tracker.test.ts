import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { installCtaTracker, __resetCtaTrackerForTests } from '../cta-tracker';
import * as queue from '../event-queue';

vi.mock('../init', () => ({
  getAnalyticsEnrichment: vi.fn(() => ({ session_id: 's', visitor_id: 'v' })),
}));

describe('cta-tracker', () => {
  let spy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    document.body.innerHTML = '';
    __resetCtaTrackerForTests();
    spy = vi.spyOn(queue, 'enqueueEventWithEnrichment').mockImplementation(() => {});
  });

  afterEach(() => {
    spy.mockRestore();
    __resetCtaTrackerForTests();
  });

  it('emits cta_click when clicking inside a [data-cta-id] ancestor', () => {
    document.body.innerHTML = `<div data-cta-id="hero-cta"><button id="b">Comprar</button></div>`;
    installCtaTracker();
    document.getElementById('b')!.click();
    expect(spy).toHaveBeenCalledWith(
      expect.objectContaining({
        event_type: 'cta_click',
        cta_id: 'hero-cta',
        event_data: expect.objectContaining({ text: 'Comprar', tag: 'div' }),
      })
    );
  });

  it('reads cta_id from the element itself when it is the host', () => {
    document.body.innerHTML = `<button data-cta-id="self-cta" id="b">Self</button>`;
    installCtaTracker();
    document.getElementById('b')!.click();
    expect(spy).toHaveBeenCalledWith(
      expect.objectContaining({ event_type: 'cta_click', cta_id: 'self-cta' })
    );
  });

  it('does nothing when clicking outside any [data-cta-id]', () => {
    document.body.innerHTML = `<button id="b">Comprar</button>`;
    installCtaTracker();
    document.getElementById('b')!.click();
    expect(spy).not.toHaveBeenCalled();
  });

  it('truncates very long text to 60 chars', () => {
    const longText = 'a'.repeat(200);
    document.body.innerHTML = `<div data-cta-id="long"><span>${longText}</span></div>`;
    installCtaTracker();
    (document.querySelector('span') as HTMLElement).click();
    const call = spy.mock.calls[0][0] as Record<string, unknown>;
    const data = call.event_data as Record<string, unknown>;
    expect((data.text as string).length).toBeLessThanOrEqual(60);
  });

  it('is a singleton — calling install twice attaches only one listener', () => {
    document.body.innerHTML = `<div data-cta-id="x"><button id="b">x</button></div>`;
    installCtaTracker();
    installCtaTracker();
    document.getElementById('b')!.click();
    expect(spy).toHaveBeenCalledTimes(1);
  });
});

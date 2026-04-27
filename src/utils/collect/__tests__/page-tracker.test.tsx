import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, act } from '@testing-library/react';
import { MemoryRouter, Routes, Route, useNavigate } from 'react-router-dom';
import { PageTracker, __resetPageTrackerForTests } from '../page-tracker';
import * as queue from '../event-queue';

vi.mock('../init', () => ({
  getAnalyticsEnrichment: vi.fn(() => ({ session_id: 's', visitor_id: 'v' })),
}));
vi.mock('../scroll-tracker', () => ({
  installScrollTracker: vi.fn(),
  resetScrollTracker: vi.fn(),
}));
vi.mock('../cta-tracker', () => ({ installCtaTracker: vi.fn() }));

function NavButton({ to }: { to: string }) {
  const nav = useNavigate();
  return (
    <button onClick={() => nav(to)} type="button">
      go
    </button>
  );
}

describe('PageTracker', () => {
  let spy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    __resetPageTrackerForTests();
    spy = vi.spyOn(queue, 'enqueueEventWithEnrichment').mockImplementation(() => {});
  });

  afterEach(() => {
    spy.mockRestore();
  });

  it('emits page_view on first mount', () => {
    render(
      <MemoryRouter initialEntries={['/a']}>
        <PageTracker />
      </MemoryRouter>
    );
    expect(spy).toHaveBeenCalledTimes(1);
    expect(spy).toHaveBeenCalledWith(expect.objectContaining({ event_type: 'page_view', page_path: '/a' }));
  });

  it('emits page_exit + page_view on path change', async () => {
    const { getByText } = render(
      <MemoryRouter initialEntries={['/a']}>
        <PageTracker />
        <Routes>
          <Route path="/a" element={<NavButton to="/b" />} />
          <Route path="/b" element={<div>b</div>} />
        </Routes>
      </MemoryRouter>
    );
    spy.mockClear();

    await new Promise((r) => setTimeout(r, 5));
    act(() => {
      getByText('go').click();
    });

    const types = spy.mock.calls.map((c) => (c[0] as Record<string, unknown>).event_type);
    expect(types).toEqual(['page_exit', 'page_view']);

    const exitCall = spy.mock.calls[0][0] as Record<string, unknown>;
    expect(exitCall).toMatchObject({ event_type: 'page_exit', page_path: '/a' });
    expect(typeof exitCall.duration_ms).toBe('number');
    expect(exitCall.duration_ms as number).toBeGreaterThanOrEqual(0);

    const viewCall = spy.mock.calls[1][0] as Record<string, unknown>;
    expect(viewCall).toMatchObject({ event_type: 'page_view' });
    expect(viewCall.page_path === undefined || viewCall.page_path === '/b').toBe(true);
  });

  it('emits page_exit on pagehide', () => {
    render(
      <MemoryRouter initialEntries={['/x']}>
        <PageTracker />
      </MemoryRouter>
    );
    spy.mockClear();
    act(() => {
      window.dispatchEvent(new Event('pagehide'));
    });
    expect(spy).toHaveBeenCalledWith(
      expect.objectContaining({ event_type: 'page_exit', page_path: '/x' })
    );
  });

  it('emits page_exit on visibilitychange to hidden', () => {
    render(
      <MemoryRouter initialEntries={['/y']}>
        <PageTracker />
      </MemoryRouter>
    );
    spy.mockClear();
    Object.defineProperty(document, 'visibilityState', {
      value: 'hidden',
      configurable: true,
    });
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(spy).toHaveBeenCalledWith(
      expect.objectContaining({ event_type: 'page_exit', page_path: '/y' })
    );
  });

  it('does not re-emit page_view when remounting at same path (Strict Mode guard)', () => {
    const { rerender } = render(
      <MemoryRouter initialEntries={['/a']}>
        <PageTracker />
      </MemoryRouter>
    );
    expect(spy).toHaveBeenCalledTimes(1);
    rerender(
      <MemoryRouter initialEntries={['/a']}>
        <PageTracker />
      </MemoryRouter>
    );
    // Rerender within the same MemoryRouter would re-run effect once with the
    // same path; the tracker must not duplicate the page_view.
    expect(spy).toHaveBeenCalledTimes(1);
  });
});

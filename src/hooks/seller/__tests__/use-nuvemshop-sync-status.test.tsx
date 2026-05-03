import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';

// Mocks indexados por (tabela, status). Cada query do hook (Promise.all)
// é despachada para o slot correto independente de ordem de resolução.
type CountResp = { count: number; error: null };
type DataResp = { data: { completed_at: string } | null; error: null };

interface MockState {
  pendingCount: number;
  failedCount: number;
  unmappableCount: number;
  lastSync: DataResp['data'];
}

const state: MockState = {
  pendingCount: 0,
  failedCount: 0,
  unmappableCount: 0,
  lastSync: null,
};

vi.mock('@lib/supabase', () => {
  function buildQuery(table: string): unknown {
    const filters: Record<string, string> = {};
    let isCount = false;
    let isMaybeSingle = false;

    const chain = {
      select(_cols: string, opts?: { count?: string; head?: boolean }) {
        if (opts?.count === 'exact' && opts.head) isCount = true;
        return chain;
      },
      eq(col: string, val: string) {
        filters[col] = val;
        return chain;
      },
      order() {
        return chain;
      },
      limit() {
        return chain;
      },
      maybeSingle() {
        isMaybeSingle = true;
        return resolveResponse();
      },
      then(onFulfilled: (v: CountResp | DataResp) => unknown) {
        return Promise.resolve(resolveResponse()).then(onFulfilled);
      },
    };

    function resolveResponse(): CountResp | DataResp {
      if (isMaybeSingle) {
        return { data: state.lastSync, error: null };
      }
      if (isCount) {
        if (table === 'nuvemshop_sync_queue') {
          if (filters.status === 'pending') return { count: state.pendingCount, error: null };
          if (filters.status === 'failed') return { count: state.failedCount, error: null };
        }
        if (table === 'nuvemshop_product_map') {
          if (filters.sync_status === 'unmappable') return { count: state.unmappableCount, error: null };
        }
      }
      return { count: 0, error: null };
    }

    return chain;
  }
  return {
    supabase: {
      from: (table: string) => buildQuery(table),
    },
  };
});

import { useNuvemshopSyncStatus } from '../use-nuvemshop-sync-status';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
};

beforeEach(() => {
  state.pendingCount = 0;
  state.failedCount = 0;
  state.unmappableCount = 0;
  state.lastSync = null;
});

describe('useNuvemshopSyncStatus', () => {
  it('returns aggregated counts and lastSyncAt', async () => {
    state.pendingCount = 3;
    state.failedCount = 2;
    state.unmappableCount = 1;
    state.lastSync = { completed_at: '2026-05-03T12:00:00Z' };

    const { result } = renderHook(() => useNuvemshopSyncStatus('integ-1'), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toEqual({
      pending: 3,
      failed: 2,
      unmappableCount: 1,
      lastSyncAt: '2026-05-03T12:00:00Z',
    });
  });

  it('handles null counts and missing lastSync gracefully', async () => {
    const { result } = renderHook(() => useNuvemshopSyncStatus('integ-2'), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toEqual({
      pending: 0,
      failed: 0,
      unmappableCount: 0,
      lastSyncAt: null,
    });
  });

  it('does not fire when integrationId is null', () => {
    const { result } = renderHook(() => useNuvemshopSyncStatus(null), { wrapper });
    expect(result.current.fetchStatus).toBe('idle');
  });
});

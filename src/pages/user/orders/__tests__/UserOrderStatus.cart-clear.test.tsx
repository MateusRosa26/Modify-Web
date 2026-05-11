import { render } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { UserOrderStatus } from '@pages/user/orders/UserOrderStatus';

const mockClearCheckoutItems = vi.fn();
vi.mock('@contexts/CartContext', () => ({
  useCart: () => ({ clearCheckoutItems: mockClearCheckoutItems }),
}));

vi.mock('@lib/supabase', () => ({
  supabase: {
    from: () => ({
      select: () => ({ eq: () => ({ maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }) }) }),
    }),
  },
}));

vi.mock('@hooks/analytics/use-can-track-meta-pixel', () => ({ useCanTrackMetaPixel: () => false }));
vi.mock('@utils/meta-pixel', () => ({ trackMetaPixelEvent: vi.fn() }));
vi.mock('@components/recommendations/PostPurchaseRecommendations/PostPurchaseRecommendations', () => ({
  PostPurchaseRecommendations: () => null,
}));

function renderWithRoute(initialEntry: { pathname: string; search: string; state?: unknown }) {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <Routes>
        <Route path="/minha-conta/pedidos/:id/status" element={<UserOrderStatus />} />
      </Routes>
    </MemoryRouter>
  );
}

describe('UserOrderStatus — cart clear behavior', () => {
  beforeEach(() => {
    mockClearCheckoutItems.mockClear();
    vi.useFakeTimers();
  });

  it('clears checkout items when fromCheckout=true and status=approved', () => {
    renderWithRoute({
      pathname: '/minha-conta/pedidos/abc/status',
      search: '?status=approved',
      state: { fromCheckout: true },
    });
    expect(mockClearCheckoutItems).toHaveBeenCalledTimes(1);
  });

  it('clears checkout items when fromCheckout=true and status=pending', () => {
    renderWithRoute({
      pathname: '/minha-conta/pedidos/abc/status',
      search: '?status=pending',
      state: { fromCheckout: true },
    });
    expect(mockClearCheckoutItems).toHaveBeenCalledTimes(1);
  });

  it('does NOT clear checkout items when fromCheckout=true and status=rejected', () => {
    renderWithRoute({
      pathname: '/minha-conta/pedidos/abc/status',
      search: '?status=rejected',
      state: { fromCheckout: true },
    });
    expect(mockClearCheckoutItems).not.toHaveBeenCalled();
  });

  it('does NOT clear checkout items without fromCheckout flag (deep link)', () => {
    renderWithRoute({
      pathname: '/minha-conta/pedidos/abc/status',
      search: '?status=approved',
    });
    expect(mockClearCheckoutItems).not.toHaveBeenCalled();
  });
});

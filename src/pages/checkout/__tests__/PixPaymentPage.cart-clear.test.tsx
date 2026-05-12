import { render, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { HelmetProvider } from 'react-helmet-async';
import { PixPaymentPage } from '@pages/checkout/PixPaymentPage';

const { mockClearCheckoutItems, mockInvoke } = vi.hoisted(() => ({
  mockClearCheckoutItems: vi.fn(),
  mockInvoke: vi.fn(),
}));

vi.mock('@contexts/CartContext', () => ({
  useCart: () => ({ clearCheckoutItems: mockClearCheckoutItems }),
}));

vi.mock('@lib/supabase', () => ({
  supabase: { functions: { invoke: mockInvoke } },
}));

function renderWithRoute(state?: unknown) {
  return render(
    <HelmetProvider>
      <MemoryRouter initialEntries={[{
        pathname: '/pedido/abc/pix',
        search: '?token=TOKEN',
        state,
      }]}>
        <Routes>
          <Route path="/pedido/:orderId/pix" element={<PixPaymentPage />} />
        </Routes>
      </MemoryRouter>
    </HelmetProvider>
  );
}

describe('PixPaymentPage — cart clear behavior', () => {
  beforeEach(() => {
    mockClearCheckoutItems.mockClear();
    mockInvoke.mockResolvedValue({
      data: {
        order: {
          order_number: 'ABC123',
          total_amount: 100,
          pix_qr_code: 'PIX',
          pix_qr_code_base64: null,
          pix_ticket_url: null,
          pix_expires_at: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
          payment_status: 'PENDING',
          pix_regeneration_count: 0,
        },
      },
      error: null,
    });
  });

  it('clears checkout items when fromCheckout=true and payment is PENDING', async () => {
    renderWithRoute({ fromCheckout: true });
    await waitFor(() => expect(mockClearCheckoutItems).toHaveBeenCalledTimes(1));
  });

  it('does NOT clear checkout items without fromCheckout flag', async () => {
    renderWithRoute();
    await waitFor(() => expect(mockInvoke).toHaveBeenCalled());
    expect(mockClearCheckoutItems).not.toHaveBeenCalled();
  });

  it('does NOT clear checkout items when payment is already PAID', async () => {
    mockInvoke.mockResolvedValue({
      data: {
        order: {
          order_number: 'ABC123',
          total_amount: 100,
          pix_qr_code: 'PIX',
          pix_qr_code_base64: null,
          pix_ticket_url: null,
          pix_expires_at: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
          payment_status: 'PAID',
          pix_regeneration_count: 0,
        },
      },
      error: null,
    });
    renderWithRoute({ fromCheckout: true });
    await waitFor(() => expect(mockInvoke).toHaveBeenCalled());
    expect(mockClearCheckoutItems).not.toHaveBeenCalled();
  });
});

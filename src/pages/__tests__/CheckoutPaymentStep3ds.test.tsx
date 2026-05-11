import { render, screen, waitFor, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { CheckoutPaymentStepV2 } from '@components/checkout/CheckoutPaymentStepV2';

const mockNavigate = vi.fn();
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

// Mock contexts and hooks so we can control payment results
vi.mock('@contexts/CartContext', () => ({
  useCart: () => ({
    checkoutItems: [{ id: '1', productId: 'p1', quantity: 1, price: 100 }],
    checkoutTotalPrice: 100,
    removeFromCart: vi.fn(),
    setCheckoutScope: vi.fn(),
  }),
}));

vi.mock('@contexts/CheckoutContext', () => ({
  useCheckoutContext: () => ({
    state: { selectedAddressId: 'addr1', selectedShippingId: 'ship1', shippingCost: 10, discountAmount: 0, couponCode: null },
  }),
}));

vi.mock('@hooks/checkout', () => ({ useCheckout: () => ({ previousStep: vi.fn() }) }));
vi.mock('@hooks/analytics/use-can-track-meta-pixel', () => ({ useCanTrackMetaPixel: () => false }));
vi.mock('@hooks/auth/use-auth-supabase', () => ({ useAuthSupabase: () => ({ user: { email: 'test@test.com' } }) }));
vi.mock('@utils/meta-pixel', () => ({ trackMetaPixelEvent: vi.fn() }));

const mockCreateOrder = vi.fn();
vi.mock('@hooks/checkout/useCreateOrder', () => ({
  useCreateOrder: () => ({ createOrder: mockCreateOrder, isLoading: false, error: null }),
}));

const mockProcessCardPayment = vi.fn();
const mockProcessPixPayment = vi.fn();
vi.mock('@hooks/checkout/useTransparentPayment', () => ({
  useTransparentPayment: () => ({
    isSdkLoaded: true,
    processCardPayment: mockProcessCardPayment,
    processPixPayment: mockProcessPixPayment,
    processBoletoPayment: vi.fn(),
    getCardBrand: vi.fn().mockResolvedValue(null),
    getInstallmentOptions: vi.fn().mockResolvedValue([]),
    isProcessing: false,
    error: null,
  }),
  translateMpError: (raw: string) => raw || 'Erro ao processar pagamento.',
}));

// Mock supabase for polling + user data
const mockSingle = vi.fn();
const mockOrderSingle = vi.fn();
const mockUserSingle = vi.fn().mockResolvedValue({ data: { cpf: '12345678909', first_name: 'João', last_name: 'Silva' }, error: null });
vi.mock('@lib/supabase', () => ({
  supabase: {
    from: (table: string) => ({
      select: () => ({
        eq: () => ({
          single: table === 'users' ? mockUserSingle : table === 'orders' ? mockOrderSingle : mockSingle,
          maybeSingle: table === 'users' ? mockUserSingle : mockSingle,
        }),
      }),
    }),
    functions: { invoke: vi.fn() },
  },
}));

function renderComponent() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <CheckoutPaymentStepV2 />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

async function fillCardFormAndSubmit() {
  await userEvent.type(screen.getByLabelText(/número do cartão/i), '4111 1111 1111 1111');
  await userEvent.type(screen.getByLabelText(/validade/i), '12/28');
  await userEvent.type(screen.getByLabelText(/cvv/i), '123');
  await userEvent.type(screen.getByLabelText(/nome no cartão/i), 'JOAO SILVA');
  await userEvent.type(screen.getByLabelText(/cpf do titular/i), '12345678909');
  await userEvent.click(screen.getByRole('button', { name: /finalizar compra/i }));
}

describe('CheckoutPaymentStepV2 — 3DS flow', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useRealTimers();
    mockNavigate.mockClear();
    mockProcessPixPayment.mockClear();
    mockOrderSingle.mockClear();
    mockCreateOrder.mockResolvedValue({ id: 'order-123' });
  });

  it('navigates to status page when card payment is approved (no 3DS)', async () => {
    mockProcessCardPayment.mockResolvedValue({
      payment_id: 999,
      status: 'approved',
      status_detail: 'accredited',
      order_id: 'order-123',
    });

    renderComponent();
    await fillCardFormAndSubmit();

    await waitFor(() => {
      expect(mockNavigate).toHaveBeenCalledWith(
        '/minha-conta/pedidos/order-123/status?status=approved',
        { state: { fromCheckout: true } }
      );
    });
  });

  it('shows ThreeDsChallengeModal when payment returns pending_challenge', async () => {
    mockProcessCardPayment.mockResolvedValue({
      payment_id: 999,
      status: 'pending',
      status_detail: 'pending_challenge',
      order_id: 'order-123',
      three_ds_info: { external_resource_url: 'https://bank.example.com/3ds' },
    });

    renderComponent();
    await fillCardFormAndSubmit();

    await waitFor(() => {
      expect(screen.getByTitle('Autenticação 3DS')).toBeInTheDocument();
    });
    expect(screen.getByTitle('Autenticação 3DS')).toHaveAttribute('src', 'https://bank.example.com/3ds');
  });

  it('navigates to approved status after challenge completes with PAID order', async () => {
    mockProcessCardPayment.mockResolvedValue({
      payment_id: 999,
      status: 'pending',
      status_detail: 'pending_challenge',
      order_id: 'order-123',
      three_ds_info: { external_resource_url: 'https://bank.example.com/3ds' },
    });
    mockSingle.mockResolvedValue({ data: { payment_status: 'PAID' }, error: null });

    renderComponent();
    await fillCardFormAndSubmit();

    await waitFor(() => screen.getByTitle('Autenticação 3DS'));

    act(() => {
      window.dispatchEvent(new MessageEvent('message', { data: { status: 'COMPLETE' } }));
    });

    await waitFor(() => {
      expect(mockNavigate).toHaveBeenCalledWith(
        '/minha-conta/pedidos/order-123/status?status=approved',
        { state: { fromCheckout: true } }
      );
    });
  });

  it('navigates to rejected status after challenge completes with FAILED order', async () => {
    mockProcessCardPayment.mockResolvedValue({
      payment_id: 999,
      status: 'pending',
      status_detail: 'pending_challenge',
      order_id: 'order-123',
      three_ds_info: { external_resource_url: 'https://bank.example.com/3ds' },
    });
    mockSingle.mockResolvedValue({ data: { payment_status: 'FAILED' }, error: null });

    renderComponent();
    await fillCardFormAndSubmit();

    await waitFor(() => screen.getByTitle('Autenticação 3DS'));

    act(() => {
      window.dispatchEvent(new MessageEvent('message', { data: { status: 'COMPLETE' } }));
    });

    await waitFor(() => {
      expect(mockNavigate).toHaveBeenCalledWith(
        '/minha-conta/pedidos/order-123/status?status=rejected',
        { state: { fromCheckout: true } }
      );
    });
  });

  it('navigates to status page when card payment is rejected', async () => {
    mockProcessCardPayment.mockResolvedValue({
      payment_id: 999,
      status: 'rejected',
      status_detail: 'cc_rejected_insufficient_amount',
      order_id: 'order-123',
    });

    renderComponent();
    await fillCardFormAndSubmit();

    await waitFor(() => {
      expect(mockNavigate).toHaveBeenCalledWith(
        '/minha-conta/pedidos/order-123/status?status=rejected',
        { state: { fromCheckout: true } }
      );
    });
  });

  it('navigates to status page when card payment is in analysis (pending)', async () => {
    mockProcessCardPayment.mockResolvedValue({
      payment_id: 999,
      status: 'in_process',
      status_detail: 'pending_review_manual',
      order_id: 'order-123',
    });

    renderComponent();
    await fillCardFormAndSubmit();

    await waitFor(() => {
      expect(mockNavigate).toHaveBeenCalledWith(
        '/minha-conta/pedidos/order-123/status?status=pending',
        { state: { fromCheckout: true } }
      );
    });
  });

  it('navigates to pending status when poll does not resolve in time', async () => {
    mockProcessCardPayment.mockResolvedValue({
      payment_id: 999,
      status: 'pending',
      status_detail: 'pending_challenge',
      order_id: 'order-123',
      three_ds_info: { external_resource_url: 'https://bank.example.com/3ds' },
    });
    // Simulate slow webhook — order stays PENDING through all poll attempts
    mockSingle.mockResolvedValue({ data: { payment_status: 'PENDING' }, error: null });
    // Phase 2 edge function also returns PENDING (avoids TypeError from undefined destructuring)
    const { supabase: mockSupabase } = await import('@lib/supabase');
    vi.mocked(mockSupabase.functions.invoke).mockResolvedValue({ data: { payment_status: 'PENDING' }, error: null } as never);

    renderComponent();
    await fillCardFormAndSubmit();

    await waitFor(() => screen.getByTitle('Autenticação 3DS'));

    // Switch to fake timers AFTER userEvent interactions are done so they
    // aren't affected, but BEFORE dispatching COMPLETE so the sleep(2000ms)
    // calls inside handleChallengeComplete use fake timers and resolve instantly.
    vi.useFakeTimers();

    act(() => {
      window.dispatchEvent(new MessageEvent('message', { data: { status: 'COMPLETE' } }));
    });

    // Run all pending fake timers to completion (Phase 1: 2×2000ms, Phase 2: 2×3000ms)
    await act(async () => {
      await vi.runAllTimersAsync();
    });

    expect(mockNavigate).toHaveBeenCalledWith(
      '/minha-conta/pedidos/order-123/status?status=pending',
      { state: { fromCheckout: true } }
    );
  }, 30000);
});

describe('CheckoutPaymentStepV2 — Pix flow', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useRealTimers();
    mockNavigate.mockClear();
    mockProcessPixPayment.mockClear();
    mockOrderSingle.mockClear();
    mockCreateOrder.mockResolvedValue({ id: 'order-123', order_number: 'ABC123' });
  });

  it('navigates to PixPaymentPage with token after Pix is generated', async () => {
    mockProcessPixPayment.mockResolvedValue({
      payment_id: 999,
      status: 'pending',
      status_detail: 'pending_waiting_payment',
      order_id: 'order-123',
      qr_code: 'PIX-CODE',
      qr_code_base64: 'base64',
    });
    mockOrderSingle.mockResolvedValue({ data: { pix_access_token: 'TOKEN-XYZ' }, error: null });

    renderComponent();
    // Trocar para tab Pix
    await userEvent.click(screen.getByRole('button', { name: /^pix$/i }));
    await userEvent.type(screen.getByLabelText(/cpf/i), '12345678909');
    await userEvent.click(screen.getByRole('button', { name: /finalizar compra|gerar pix/i }));

    await waitFor(() => {
      expect(mockNavigate).toHaveBeenCalledWith(
        '/pedido/order-123/pix?token=TOKEN-XYZ',
        { state: { fromCheckout: true } }
      );
    });
  });
});

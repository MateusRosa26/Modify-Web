# Post-Payment Confirmation Flow Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Eliminar o card de resultado in-checkout em `CheckoutPaymentStepV2` e canalizar todos os estados terminais de pagamento para as páginas dedicadas já existentes (`UserOrderStatus` para cartão, `PixPaymentPage` para Pix). Corrige o bug "Ver Meu Pedido" (race condition de redirect) e fornece UX full-width para a confirmação.

**Architecture:** A limpeza do carrinho — causa-raiz do bug — passa a acontecer na página de destino (após desmount do `CheckoutPageV2`), nunca antes do `navigate`. Guard via `location.state.fromCheckout` impede limpeza em deep links de e-mail. Reutilizamos `UserOrderStatus` (`/minha-conta/pedidos/:id/status?status=...`) e `PixPaymentPage` (`/pedido/:orderId/pix?token=...`).

**Tech Stack:** React 19, react-router-dom v6, TanStack Query, Supabase, Vitest, React Testing Library.

**Spec:** `docs/superpowers/specs/2026-05-11-post-payment-confirmation-flow-design.md`

---

## File Structure

| File | Responsibility | Operation |
|---|---|---|
| `src/contexts/CartContext.tsx` | Adicionar `clearCheckoutItems` (limpa apenas itens do escopo) ao tipo e ao provider | Modify |
| `src/contexts/__tests__/cart-clear-checkout-items.test.tsx` | Cobrir `clearCheckoutItems` (escopo definido / null / vazio) | Create |
| `src/components/checkout/CheckoutPaymentStepV2.tsx` | Remover render inline de resultado + state `paymentResult`; navegar em todos os handlers | Modify |
| `src/components/checkout/CheckoutPaymentStepV2.css` | Remover regras `.ct-result__*` | Modify |
| `src/components/checkout/PixResultInline.tsx` | Componente sem consumidores após mudança — deletar | Delete |
| `src/pages/user/orders/UserOrderStatus.tsx` | `useEffect` de limpeza do carrinho com guard `fromCheckout` + ref idempotente; botão "Tentar de novo" no estado `rejected`; `PageHelmet` `noIndex` | Modify |
| `src/pages/checkout/PixPaymentPage.tsx` | `useEffect` de limpeza do carrinho com guard `fromCheckout` (só quando `payment_status === 'PENDING'`) | Modify |
| `src/pages/__tests__/CheckoutPaymentStep3ds.test.tsx` | Atualizar testes para assertir `navigate(...)` em vez de texto na tela | Modify |

`ROUTES.CHECKOUT` = `/finalizar-compra` (definido em `src/constants/routes.ts:92`).

---

## Task 1: Adicionar `clearCheckoutItems` ao CartContext

**Files:**
- Create: `src/contexts/__tests__/cart-clear-checkout-items.test.tsx`
- Modify: `src/contexts/CartContext.tsx:25-41` (interface), `src/contexts/CartContext.tsx:387-389` (após `setCheckoutScope`), `src/contexts/CartContext.tsx:418-434` (value object)

- [ ] **Step 1: Escrever o teste**

Criar `src/contexts/__tests__/cart-clear-checkout-items.test.tsx`:

```tsx
import { renderHook, act } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ReactNode } from 'react';
import { CartProvider, useCart } from '@contexts/CartContext';

vi.mock('@lib/supabase', () => ({
  supabase: {
    from: () => ({
      select: () => ({ eq: () => ({ maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }) }) }),
    }),
    auth: { getSession: vi.fn().mockResolvedValue({ data: { session: null }, error: null }) },
  },
}));

vi.mock('@hooks/auth/use-auth-supabase', () => ({
  useAuthSupabase: () => ({ user: null, loading: false }),
}));

vi.mock('@hooks/analytics/use-analytics-unified', () => ({
  useAnalyticsUnified: () => ({ trackEvent: vi.fn() }),
}));

const wrapper = ({ children }: { children: ReactNode }) => <CartProvider>{children}</CartProvider>;

describe('CartContext.clearCheckoutItems', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('removes only items in checkoutScope and clears the scope', () => {
    const { result } = renderHook(() => useCart(), { wrapper });

    act(() => {
      result.current.addToCart({ productId: 'p1', price: 10, quantity: 1, sellerName: 'A', sellerId: 's1' } as never);
      result.current.addToCart({ productId: 'p2', price: 20, quantity: 1, sellerName: 'B', sellerId: 's2' } as never);
    });

    const idP1 = result.current.cartItems.find(i => i.productId === 'p1')!.id;
    act(() => {
      result.current.setCheckoutScope([idP1]);
    });

    expect(result.current.cartItems).toHaveLength(2);

    act(() => {
      result.current.clearCheckoutItems();
    });

    expect(result.current.cartItems).toHaveLength(1);
    expect(result.current.cartItems[0].productId).toBe('p2');
    expect(result.current.checkoutItems).toHaveLength(1); // scope null → all items
  });

  it('is a no-op when checkoutScope is null', () => {
    const { result } = renderHook(() => useCart(), { wrapper });

    act(() => {
      result.current.addToCart({ productId: 'p1', price: 10, quantity: 1, sellerName: 'A', sellerId: 's1' } as never);
    });

    expect(result.current.cartItems).toHaveLength(1);

    act(() => {
      result.current.clearCheckoutItems();
    });

    expect(result.current.cartItems).toHaveLength(1);
  });

  it('is a no-op when checkoutScope is empty array', () => {
    const { result } = renderHook(() => useCart(), { wrapper });

    act(() => {
      result.current.addToCart({ productId: 'p1', price: 10, quantity: 1, sellerName: 'A', sellerId: 's1' } as never);
      result.current.setCheckoutScope([]);
    });

    expect(result.current.cartItems).toHaveLength(1);

    act(() => {
      result.current.clearCheckoutItems();
    });

    expect(result.current.cartItems).toHaveLength(1);
  });
});
```

- [ ] **Step 2: Rodar teste — falha esperada**

Comando: `npx vitest run src/contexts/__tests__/cart-clear-checkout-items.test.tsx`

Esperado: FAIL — `clearCheckoutItems is not a function`.

- [ ] **Step 3: Adicionar à interface `CartContextType`**

Em `src/contexts/CartContext.tsx`, dentro de `interface CartContextType` (linhas 25-41), adicionar a linha `clearCheckoutItems: () => void;` logo após `setCheckoutScope`:

```ts
  setCheckoutScope: (itemIds: string[] | null) => void;
  clearCheckoutItems: () => void;
```

- [ ] **Step 4: Implementar `clearCheckoutItems` no provider**

Em `src/contexts/CartContext.tsx`, após `setCheckoutScope` (logo após linha 389), adicionar:

```ts
  const clearCheckoutItems = useCallback(() => {
    if (checkoutScope === null || checkoutScope.length === 0) {
      setCheckoutScopeState(null);
      return;
    }
    checkoutScope.forEach(id => removeFromCart(id));
    setCheckoutScopeState(null);
  }, [checkoutScope, removeFromCart]);
```

- [ ] **Step 5: Expor `clearCheckoutItems` no `value`**

Em `src/contexts/CartContext.tsx`, no `<CartContext.Provider value={{ ... }}>` (linhas 419-433), adicionar `clearCheckoutItems` após `setCheckoutScope`:

```tsx
    <CartContext.Provider value={{
      cartItems,
      addToCart,
      removeFromCart,
      updateQuantity,
      clearCart,
      setCheckoutScope,
      clearCheckoutItems,
      checkoutItems,
      ...
```

- [ ] **Step 6: Rodar teste — passa**

Comando: `npx vitest run src/contexts/__tests__/cart-clear-checkout-items.test.tsx`

Esperado: PASS (3 testes).

- [ ] **Step 7: Commit**

```bash
git add src/contexts/CartContext.tsx src/contexts/__tests__/cart-clear-checkout-items.test.tsx
git commit -m "feat(cart): add clearCheckoutItems for post-checkout cleanup"
```

---

## Task 2: Rewire `CheckoutPaymentStepV2` para navegar (cartão aprovado)

**Files:**
- Modify: `src/components/checkout/CheckoutPaymentStepV2.tsx:268-293` (handleCardPayment)
- Modify: `src/pages/__tests__/CheckoutPaymentStep3ds.test.tsx` (adicionar mock do `useNavigate` no topo se ainda não existir)

- [ ] **Step 1: Adicionar mock do `useNavigate` no test file existente**

Em `src/pages/__tests__/CheckoutPaymentStep3ds.test.tsx`, no topo (após linha 7), adicionar:

```ts
const mockNavigate = vi.fn();
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});
```

E em cada `beforeEach` (linha 86 e quaisquer outros blocos describe), adicionar `mockNavigate.mockClear();`.

- [ ] **Step 2: Escrever novo teste — "approved navigates to /status?status=approved"**

Adicionar dentro do `describe('CheckoutPaymentStepV2 — 3DS flow', ...)`:

```ts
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
```

- [ ] **Step 3: Rodar teste — falha esperada**

Comando: `npx vitest run src/pages/__tests__/CheckoutPaymentStep3ds.test.tsx -t "navigates to status page when card payment is approved"`

Esperado: FAIL — `mockNavigate` não foi chamado.

- [ ] **Step 4: Implementar navegação no `handleCardPayment`**

Em `src/components/checkout/CheckoutPaymentStepV2.tsx`, substituir o bloco `if (result.status === 'approved') { handleSuccess(result); }` (linha 278-279) por:

```ts
      if (result.status === 'approved') {
        navigate(`/minha-conta/pedidos/${result.order_id}/status?status=approved`, {
          state: { fromCheckout: true },
        });
      }
```

- [ ] **Step 5: Rodar teste — passa**

Comando: `npx vitest run src/pages/__tests__/CheckoutPaymentStep3ds.test.tsx -t "navigates to status page when card payment is approved"`

Esperado: PASS.

- [ ] **Step 6: Commit**

```bash
git add src/components/checkout/CheckoutPaymentStepV2.tsx src/pages/__tests__/CheckoutPaymentStep3ds.test.tsx
git commit -m "feat(checkout): navigate approved card payments to status page"
```

---

## Task 3: Rewire `CheckoutPaymentStepV2` — cartão rejeitado

**Files:**
- Modify: `src/components/checkout/CheckoutPaymentStepV2.tsx:280-281` (else if rejected)
- Modify: `src/pages/__tests__/CheckoutPaymentStep3ds.test.tsx`

- [ ] **Step 1: Escrever novo teste — "rejected navigates to /status?status=rejected"**

Adicionar dentro do `describe`:

```ts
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
```

- [ ] **Step 2: Rodar teste — falha esperada**

Comando: `npx vitest run src/pages/__tests__/CheckoutPaymentStep3ds.test.tsx -t "rejected"`

Esperado: FAIL (no navigate call, ou navigate com path diferente).

- [ ] **Step 3: Implementar navegação para rejeitado**

Em `src/components/checkout/CheckoutPaymentStepV2.tsx`, substituir o `else if (result.status === 'rejected') { setPaymentResult({ type: 'rejected', data: result }); }` (linhas 280-281) por:

```ts
      } else if (result.status === 'rejected') {
        navigate(`/minha-conta/pedidos/${result.order_id}/status?status=rejected`, {
          state: { fromCheckout: true },
        });
      }
```

- [ ] **Step 4: Rodar teste — passa**

Comando: `npx vitest run src/pages/__tests__/CheckoutPaymentStep3ds.test.tsx -t "rejected"`

Esperado: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/components/checkout/CheckoutPaymentStepV2.tsx src/pages/__tests__/CheckoutPaymentStep3ds.test.tsx
git commit -m "feat(checkout): navigate rejected card payments to status page"
```

---

## Task 4: Rewire `CheckoutPaymentStepV2` — cartão em análise (pending)

**Files:**
- Modify: `src/components/checkout/CheckoutPaymentStepV2.tsx:284-286` (else pending_card)
- Modify: `src/pages/__tests__/CheckoutPaymentStep3ds.test.tsx`

- [ ] **Step 1: Escrever novo teste — "pending navigates to /status?status=pending"**

Adicionar dentro do `describe`:

```ts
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
```

- [ ] **Step 2: Rodar teste — falha esperada**

Comando: `npx vitest run src/pages/__tests__/CheckoutPaymentStep3ds.test.tsx -t "pending"`

Esperado: FAIL.

- [ ] **Step 3: Implementar navegação para pending**

Em `src/components/checkout/CheckoutPaymentStepV2.tsx`, substituir o último `else { setPaymentResult({ type: 'pending_card', data: result }); }` (linhas 284-286) por:

```ts
      } else {
        navigate(`/minha-conta/pedidos/${result.order_id}/status?status=pending`, {
          state: { fromCheckout: true },
        });
      }
```

- [ ] **Step 4: Rodar teste — passa**

Comando: `npx vitest run src/pages/__tests__/CheckoutPaymentStep3ds.test.tsx -t "pending"`

Esperado: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/components/checkout/CheckoutPaymentStepV2.tsx src/pages/__tests__/CheckoutPaymentStep3ds.test.tsx
git commit -m "feat(checkout): navigate pending card payments to status page"
```

---

## Task 5: Rewire `CheckoutPaymentStepV2` — Pix gera redirect para PixPaymentPage

**Files:**
- Modify: `src/components/checkout/CheckoutPaymentStepV2.tsx:296-317` (handlePixPayment)
- Modify: `src/pages/__tests__/CheckoutPaymentStep3ds.test.tsx` (mock processPixPayment + supabase pix_access_token fetch)

- [ ] **Step 1: Atualizar mock do `useTransparentPayment` para receber `processPixPayment` controlável**

Em `src/pages/__tests__/CheckoutPaymentStep3ds.test.tsx`, próximo à linha 34, mudar para:

```ts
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
```

- [ ] **Step 2: Adicionar `mockProcessPixPayment.mockClear()` aos `beforeEach`**

- [ ] **Step 3: Estender o mock do supabase para retornar `pix_access_token`**

Em `src/pages/__tests__/CheckoutPaymentStep3ds.test.tsx`, atualizar o mock de `@lib/supabase` (linhas 52-63):

```ts
const mockOrderSingle = vi.fn();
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
```

E adicionar `mockOrderSingle.mockClear()` aos `beforeEach`.

- [ ] **Step 4: Escrever teste — "Pix navigates to /pedido/:id/pix?token=..."**

Adicionar novo `describe` no fim do arquivo:

```ts
describe('CheckoutPaymentStepV2 — Pix flow', () => {
  beforeEach(() => {
    vi.clearAllMocks();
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
```

- [ ] **Step 5: Rodar teste — falha esperada**

Comando: `npx vitest run src/pages/__tests__/CheckoutPaymentStep3ds.test.tsx -t "Pix flow"`

Esperado: FAIL.

- [ ] **Step 6: Implementar navegação no `handlePixPayment`**

Em `src/components/checkout/CheckoutPaymentStepV2.tsx`, substituir o `handlePixPayment` (linhas 296-317) pelo seguinte:

```ts
  // Handler: Pix
  const handlePixPayment = async () => {
    if (!user?.email) {
      setFormError('Sua sessão expirou. Faça login novamente.');
      return;
    }
    if (!payerCpf || payerCpf.replace(/\D/g, '').length !== 11) {
      setFormError('CPF inválido. Digite os 11 dígitos.');
      return;
    }
    setFormError(null);
    try {
      startLoadingMessages();
      const orderId = await prepareOrder();
      const result = await processPixPayment({ orderId, payerEmail: user.email, payerCpf });

      const { data: orderRow } = await supabase
        .from('orders')
        .select('pix_access_token')
        .eq('id', result.order_id)
        .single();
      const token = (orderRow as { pix_access_token?: string } | null)?.pix_access_token ?? '';

      navigate(`/pedido/${result.order_id}/pix?token=${token}`, {
        state: { fromCheckout: true },
      });
    } catch (err) {
      setCreatedOrderId(null);
      setFormError(err instanceof Error ? err.message : 'Erro ao gerar Pix');
    } finally {
      stopLoadingMessages();
    }
  };
```

- [ ] **Step 7: Rodar teste — passa**

Comando: `npx vitest run src/pages/__tests__/CheckoutPaymentStep3ds.test.tsx -t "Pix flow"`

Esperado: PASS.

- [ ] **Step 8: Commit**

```bash
git add src/components/checkout/CheckoutPaymentStepV2.tsx src/pages/__tests__/CheckoutPaymentStep3ds.test.tsx
git commit -m "feat(checkout): navigate Pix payments to PixPaymentPage with token"
```

---

## Task 6: Rewire `handleChallengeComplete` e `handleChallengeTimeout` (3DS)

**Files:**
- Modify: `src/components/checkout/CheckoutPaymentStepV2.tsx:319-369` (handleChallengeComplete + handleChallengeTimeout)
- Modify: `src/pages/__tests__/CheckoutPaymentStep3ds.test.tsx` — atualizar os 3 testes existentes

- [ ] **Step 1: Atualizar teste "shows success screen after challenge completes with PAID"**

Em `src/pages/__tests__/CheckoutPaymentStep3ds.test.tsx`, substituir o `await waitFor(() => { expect(screen.getByText(/pedido confirmado/i))...` (linhas 129-131) por:

```ts
    await waitFor(() => {
      expect(mockNavigate).toHaveBeenCalledWith(
        '/minha-conta/pedidos/order-123/status?status=approved',
        { state: { fromCheckout: true } }
      );
    });
```

E renomear o `it(...)` para `it('navigates to approved status after challenge completes with PAID order', ...)`.

- [ ] **Step 2: Atualizar teste "shows rejected screen after challenge completes with FAILED"**

Substituir o `expect(screen.getByText(/pagamento recusado/i))...` (linhas 153-155) por:

```ts
    await waitFor(() => {
      expect(mockNavigate).toHaveBeenCalledWith(
        '/minha-conta/pedidos/order-123/status?status=rejected',
        { state: { fromCheckout: true } }
      );
    });
```

E renomear para `it('navigates to rejected status after challenge completes with FAILED order', ...)`.

- [ ] **Step 3: Atualizar teste "shows pending_card screen when poll does not resolve"**

Localizar esse teste no arquivo e substituir o `screen.getByText(/em análise/i)` (ou similar) por:

```ts
    await waitFor(() => {
      expect(mockNavigate).toHaveBeenCalledWith(
        '/minha-conta/pedidos/order-123/status?status=pending',
        { state: { fromCheckout: true } }
      );
    });
```

E renomear para `it('navigates to pending status when poll does not resolve in time', ...)`.

- [ ] **Step 4: Rodar testes — falham esperado**

Comando: `npx vitest run src/pages/__tests__/CheckoutPaymentStep3ds.test.tsx`

Esperado: 3 testes em FAIL (challenge tests), porque `handleChallengeComplete` ainda chama `handleSuccess` / `setPaymentResult`.

- [ ] **Step 5: Implementar navegação em `handleChallengeComplete`**

Em `src/components/checkout/CheckoutPaymentStepV2.tsx`, substituir o `handleChallengeComplete` (linhas 319-365) pelo seguinte:

```ts
  const handleChallengeComplete = async () => {
    setThreeDsInfo(null);
    if (!createdOrderId) return;

    const navigateToStatus = (status: 'approved' | 'rejected' | 'pending') => {
      navigate(`/minha-conta/pedidos/${createdOrderId}/status?status=${status}`, {
        state: { fromCheckout: true },
      });
    };

    // Phase 1: Quick DB polls (webhook may have already updated)
    for (let i = 0; i < 3; i++) {
      const { data } = await supabase
        .from('orders')
        .select('payment_status')
        .eq('id', createdOrderId)
        .maybeSingle();

      if (data?.payment_status === 'PAID') {
        navigateToStatus('approved');
        return;
      }
      if (data?.payment_status === 'FAILED') {
        navigateToStatus('rejected');
        return;
      }
      if (i < 2) await sleep(2000);
    }

    // Phase 2: Webhook didn't update in time — query MP API directly via edge function
    for (let i = 0; i < 3; i++) {
      try {
        const { data, error } = await supabase.functions.invoke('get-payment-status', {
          body: { order_id: createdOrderId },
        });

        if (!error && data?.payment_status === 'PAID') {
          navigateToStatus('approved');
          return;
        }
        if (!error && data?.payment_status === 'FAILED') {
          navigateToStatus('rejected');
          return;
        }
      } catch (err) {
        console.error('Erro ao verificar status do pagamento:', err);
      }
      if (i < 2) await sleep(3000);
    }

    // Final fallback: still pending after all attempts
    navigateToStatus('pending');
  };
```

- [ ] **Step 6: Implementar navegação em `handleChallengeTimeout`**

Em `src/components/checkout/CheckoutPaymentStepV2.tsx`, substituir o `handleChallengeTimeout` (linhas 367-370) por:

```ts
  const handleChallengeTimeout = () => {
    setThreeDsInfo(null);
    if (!createdOrderId) return;
    navigate(`/minha-conta/pedidos/${createdOrderId}/status?status=pending`, {
      state: { fromCheckout: true },
    });
  };
```

- [ ] **Step 7: Rodar testes — todos passam**

Comando: `npx vitest run src/pages/__tests__/CheckoutPaymentStep3ds.test.tsx`

Esperado: PASS em todos.

- [ ] **Step 8: Commit**

```bash
git add src/components/checkout/CheckoutPaymentStepV2.tsx src/pages/__tests__/CheckoutPaymentStep3ds.test.tsx
git commit -m "feat(checkout): navigate 3DS challenge results to status page"
```

---

## Task 7: Remover render inline de resultado e state mortos do `CheckoutPaymentStepV2`

**Files:**
- Modify: `src/components/checkout/CheckoutPaymentStepV2.tsx` (vários blocos)

- [ ] **Step 1: Remover state `paymentResult` e tipo `PaymentResult`**

Em `src/components/checkout/CheckoutPaymentStepV2.tsx`:

- Remover linhas 26-29 (interface `PaymentResult`).
- Remover linha 81: `const [paymentResult, setPaymentResult] = useState<PaymentResult | null>(null);`

- [ ] **Step 2: Remover `handleSuccess` e `handleSuccessNavigate`**

Remover linhas 220-236 (ambas funções) — não há mais consumidores.

- [ ] **Step 3: Remover state `cardFailCount`**

Remover a declaração `const [cardFailCount, setCardFailCount] = useState(0);` (linha 165).

Procurar usos restantes de `cardFailCount` / `setCardFailCount` no arquivo e remover (ficavam nas linhas 441-463 da render de rejected, que sairá no próximo passo).

- [ ] **Step 4: Remover bloco de render `if (paymentResult) { ... }`**

Remover o bloco `// ── Tela de resultado ───────────────...` até o `}` correspondente (linhas 375-477 aproximadamente). Confirmar visualmente: a remoção deixa o `return ( <div className="ct-payment">...` (linha 479) como primeiro `return` do componente.

- [ ] **Step 5: Remover import de `PixResultInline`**

Em `src/components/checkout/CheckoutPaymentStepV2.tsx`, remover a linha 17: `import { PixResultInline } from './PixResultInline';`.

- [ ] **Step 6: Remover imports e variáveis órfãs**

Verificar se `formatCurrency` ainda é usado no arquivo após a remoção. Se não for, remover o import (linha 13). Verificar `translateMpError`: pode continuar sendo necessário em outros lugares — se não, remover.

- [ ] **Step 7: Remover `removeFromCart` e `setCheckoutScope` do destructure de `useCart` (se não usados)**

A linha 32 atual desestrutura:
```ts
const { checkoutItems: cartItems, checkoutTotalPrice: totalPrice, removeFromCart, setCheckoutScope } = useCart();
```

Após remoção de `handleSuccessNavigate`, `removeFromCart` e `setCheckoutScope` não são mais usados. Substituir por:

```ts
const { checkoutItems: cartItems, checkoutTotalPrice: totalPrice } = useCart();
```

Também remover `clearShippingSelections` se não usado: verificar usos de `clearShippingSelections` no arquivo. Como foi usado apenas em `handleSuccessNavigate`, pode sair junto com o destructure:

```ts
// remover:
const { clearAll: clearShippingSelections } = useShippingSelection();
```

E remover o import `useShippingSelection` se ele só era usado para isso.

- [ ] **Step 8: Remover tracking duplicado de Meta Pixel**

`handleSuccess` já foi removido no Step 2. Confirmar que `trackMetaPixelEvent` não tem mais consumidores no arquivo; se não tiver, remover seu import (linha 12) e o import de `useCanTrackMetaPixel` (linha 10). Também `canTrackMetaPixel` (linha 36) sai se não usado.

- [ ] **Step 9: Rodar lint + typecheck**

Comando: `npm run lint && npx tsc --noEmit`

Esperado: 0 erros. Se houver `unused import`, remover.

- [ ] **Step 10: Rodar suite de testes do checkout**

Comando: `npx vitest run src/pages/__tests__/CheckoutPaymentStep3ds.test.tsx src/contexts/__tests__/cart-clear-checkout-items.test.tsx`

Esperado: PASS em todos.

- [ ] **Step 11: Commit**

```bash
git add src/components/checkout/CheckoutPaymentStepV2.tsx
git commit -m "refactor(checkout): remove inline result rendering and dead state"
```

---

## Task 8: Remover CSS morto `.ct-result__*`

**Files:**
- Modify: `src/components/checkout/CheckoutPaymentStepV2.css`

- [ ] **Step 1: Localizar regras `.ct-result__*`**

Comando: `grep -n "\.ct-result" src/components/checkout/CheckoutPaymentStepV2.css`

Esperado: lista de regras a partir da linha 310.

- [ ] **Step 2: Remover todas as regras `.ct-result__*`**

Em `src/components/checkout/CheckoutPaymentStepV2.css`, deletar do início da regra `.ct-result__card {` (linha 310) até o fim da última regra `.ct-result__*` ou `.ct-pix-suggestion` (rolar até o fim do bloco). Manter regras não relacionadas que vierem depois.

Validação: rodar `grep -n "ct-result" src/components/checkout/CheckoutPaymentStepV2.css` — não deve retornar nada.

- [ ] **Step 3: Rodar build pra confirmar que CSS continua válido**

Comando: `npm run build`

Esperado: build concluído sem erros.

- [ ] **Step 4: Commit**

```bash
git add src/components/checkout/CheckoutPaymentStepV2.css
git commit -m "refactor(checkout): remove dead .ct-result__* CSS"
```

---

## Task 9: Deletar `PixResultInline.tsx`

**Files:**
- Delete: `src/components/checkout/PixResultInline.tsx`

- [ ] **Step 1: Confirmar zero consumidores**

Comando: `grep -rn "PixResultInline" src --include="*.tsx" --include="*.ts"`

Esperado: zero matches (após Task 7 ter removido o import).

- [ ] **Step 2: Deletar arquivo**

Comando: `rm src/components/checkout/PixResultInline.tsx`

- [ ] **Step 3: Build + lint**

Comando: `npm run lint && npx tsc --noEmit`

Esperado: 0 erros.

- [ ] **Step 4: Commit**

```bash
git add src/components/checkout/PixResultInline.tsx
git commit -m "refactor(checkout): delete unused PixResultInline component"
```

---

## Task 10: `UserOrderStatus` — limpar carrinho ao chegar do checkout

**Files:**
- Modify: `src/pages/user/orders/UserOrderStatus.tsx`
- Create: `src/pages/user/orders/__tests__/UserOrderStatus.cart-clear.test.tsx`

- [ ] **Step 1: Escrever teste**

Criar `src/pages/user/orders/__tests__/UserOrderStatus.cart-clear.test.tsx`:

```tsx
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
```

- [ ] **Step 2: Rodar teste — falha esperada**

Comando: `npx vitest run src/pages/user/orders/__tests__/UserOrderStatus.cart-clear.test.tsx`

Esperado: FAIL — `mockClearCheckoutItems` não chamado.

- [ ] **Step 3: Adicionar imports e ref em `UserOrderStatus.tsx`**

No topo de `src/pages/user/orders/UserOrderStatus.tsx`, garantir os imports (manter os existentes):

```tsx
import React, { useEffect, useRef, useState } from 'react';
import { useParams, useNavigate, useSearchParams, useLocation } from 'react-router-dom';
import { useCart } from '@contexts/CartContext';
```

(Adicionar `useRef` ao import existente de `react`, adicionar `useLocation` ao import de `react-router-dom`, adicionar `useCart`.)

- [ ] **Step 4: Implementar `useEffect` de limpeza dentro do componente**

Dentro do componente `UserOrderStatus`, após a leitura de `statusValue` (linha 24), adicionar:

```tsx
  const location = useLocation();
  const { clearCheckoutItems } = useCart();
  const fromCheckout = (location.state as { fromCheckout?: boolean } | null)?.fromCheckout === true;
  const hasClearedCart = useRef(false);

  useEffect(() => {
    if (!fromCheckout) return;
    if (hasClearedCart.current) return;
    if (statusValue !== 'approved' && statusValue !== 'pending' && statusValue !== 'in_process') return;
    hasClearedCart.current = true;
    clearCheckoutItems();
  }, [fromCheckout, statusValue, clearCheckoutItems]);
```

- [ ] **Step 5: Rodar teste — passa**

Comando: `npx vitest run src/pages/user/orders/__tests__/UserOrderStatus.cart-clear.test.tsx`

Esperado: PASS (4 testes).

- [ ] **Step 6: Commit**

```bash
git add src/pages/user/orders/UserOrderStatus.tsx src/pages/user/orders/__tests__/UserOrderStatus.cart-clear.test.tsx
git commit -m "feat(orders): clear checkout cart when reaching status page from checkout"
```

---

## Task 11: `UserOrderStatus` — botão "Tentar de novo" para rejected + PageHelmet noIndex

**Files:**
- Modify: `src/pages/user/orders/UserOrderStatus.tsx`

- [ ] **Step 1: Adicionar imports de SEO e ROUTES**

No topo de `src/pages/user/orders/UserOrderStatus.tsx`, adicionar:

```tsx
import { PageHelmet } from '@components/seo';
import { usePageSEO } from '@hooks/seo';
import { ROUTES } from '@constants/routes';
```

- [ ] **Step 2: Adicionar `PageHelmet` no JSX**

Dentro de `return (`, logo após o `<div className={s['order-status-page']}>`, adicionar:

```tsx
<PageHelmet seoData={usePageSEO({
  title: 'Status do Pedido',
  description: 'Status do seu pedido na Modify.',
  noIndex: true,
})} />
```

(Nota: `usePageSEO` é hook — chamar no topo do componente, não no JSX. Refatorar para o topo:)

No topo do componente, junto com outros hooks:

```tsx
const seoData = usePageSEO({
  title: 'Status do Pedido',
  description: 'Status do seu pedido na Modify.',
  noIndex: true,
});
```

E no JSX:

```tsx
<PageHelmet seoData={seoData} />
```

- [ ] **Step 3: Reorganizar ações para incluir "Tentar de novo" quando rejected**

Em `src/pages/user/orders/UserOrderStatus.tsx`, substituir o bloco `<div className={s['status-actions']}>` (linhas 219-238) por:

```tsx
        <div className={s['status-actions']}>
          {statusValue === 'rejected' && (
            <button
              onClick={() => navigate(ROUTES.CHECKOUT)}
              className="btn-primary"
            >
              Tentar de novo
            </button>
          )}
          <button
            onClick={() => navigate(`/minha-conta/pedidos/${id}`)}
            className={statusValue === 'rejected' ? 'btn-secondary' : 'btn-primary'}
          >
            Ver Detalhes do Pedido
          </button>
          <button
            onClick={() => navigate('/minha-conta/pedidos')}
            className={statusValue === 'rejected' ? s['btn-text'] : 'btn-secondary'}
          >
            Meus Pedidos
          </button>
          {statusValue !== 'rejected' && (
            <button
              onClick={() => navigate('/')}
              className={s['btn-text']}
            >
              Voltar para a loja
            </button>
          )}
        </div>
```

- [ ] **Step 4: Rodar lint + typecheck**

Comando: `npm run lint && npx tsc --noEmit`

Esperado: 0 erros.

- [ ] **Step 5: Commit**

```bash
git add src/pages/user/orders/UserOrderStatus.tsx
git commit -m "feat(orders): add 'Tentar de novo' CTA for rejected status + noIndex"
```

---

## Task 12: `PixPaymentPage` — limpar carrinho ao chegar do checkout

**Files:**
- Modify: `src/pages/checkout/PixPaymentPage.tsx`
- Create: `src/pages/checkout/__tests__/PixPaymentPage.cart-clear.test.tsx`

- [ ] **Step 1: Escrever teste**

Criar `src/pages/checkout/__tests__/PixPaymentPage.cart-clear.test.tsx`:

```tsx
import { render, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { PixPaymentPage } from '@pages/checkout/PixPaymentPage';

const mockClearCheckoutItems = vi.fn();
vi.mock('@contexts/CartContext', () => ({
  useCart: () => ({ clearCheckoutItems: mockClearCheckoutItems }),
}));

const mockInvoke = vi.fn();
vi.mock('@lib/supabase', () => ({
  supabase: { functions: { invoke: mockInvoke } },
}));

function renderWithRoute(state?: unknown) {
  return render(
    <MemoryRouter initialEntries={[{
      pathname: '/pedido/abc/pix',
      search: '?token=TOKEN',
      state,
    }]}>
      <Routes>
        <Route path="/pedido/:orderId/pix" element={<PixPaymentPage />} />
      </Routes>
    </MemoryRouter>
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
```

- [ ] **Step 2: Rodar teste — falha esperada**

Comando: `npx vitest run src/pages/checkout/__tests__/PixPaymentPage.cart-clear.test.tsx`

Esperado: FAIL.

- [ ] **Step 3: Adicionar imports e ref em `PixPaymentPage.tsx`**

No topo de `src/pages/checkout/PixPaymentPage.tsx`, atualizar imports:

```tsx
import { useEffect, useState, useCallback, useRef } from 'react'
import { useParams, useSearchParams, Link, useLocation } from 'react-router-dom'
import { useCart } from '@contexts/CartContext'
```

- [ ] **Step 4: Adicionar `useEffect` de limpeza**

Dentro do componente `PixPaymentPage`, após o `useState` de `orderData` (linha 44), adicionar:

```tsx
  const location = useLocation()
  const { clearCheckoutItems } = useCart()
  const fromCheckout = (location.state as { fromCheckout?: boolean } | null)?.fromCheckout === true
  const hasClearedCart = useRef(false)
```

E logo após o `useEffect` de `fetchOrder` (linha 86), adicionar:

```tsx
  useEffect(() => {
    if (!fromCheckout) return
    if (hasClearedCart.current) return
    if (!orderData) return
    if (orderData.payment_status !== 'PENDING') return
    hasClearedCart.current = true
    clearCheckoutItems()
  }, [fromCheckout, orderData?.payment_status, clearCheckoutItems])
```

- [ ] **Step 5: Rodar teste — passa**

Comando: `npx vitest run src/pages/checkout/__tests__/PixPaymentPage.cart-clear.test.tsx`

Esperado: PASS (3 testes).

- [ ] **Step 6: Commit**

```bash
git add src/pages/checkout/PixPaymentPage.tsx src/pages/checkout/__tests__/PixPaymentPage.cart-clear.test.tsx
git commit -m "feat(checkout): clear checkout cart when reaching Pix page from checkout"
```

---

## Task 13: Smoke test manual end-to-end

**Files:** N/A (validação manual)

- [ ] **Step 1: Subir o dev server**

Comando: `npm run dev`

Esperado: server em `http://localhost:8080`.

- [ ] **Step 2: Cartão aprovado**

1. Login com conta de teste comprador (ver `reference_test_credentials`).
2. Adicionar 1 produto ao carrinho, ir ao checkout, preencher endereço, frete.
3. Pagar com cartão de teste APROVADO do Mercado Pago (`5031 4332 1540 6351`, CVV 123, validade futura, nome `APRO` para forçar approved).
4. **Validar**: redirecionado para `/minha-conta/pedidos/{id}/status?status=approved`, página full-width, "Pedido Confirmado!" visível, "Próximos Passos" visível, recomendações pós-compra visíveis.
5. **Validar**: ícone do carrinho mostra 0 itens.
6. **Validar**: clicar "Ver Detalhes do Pedido" navega para `/minha-conta/pedidos/{id}` e exibe os itens.

- [ ] **Step 3: Cartão recusado**

1. Voltar ao home, adicionar produto, checkout, etc.
2. Pagar com cartão de teste com nome `OTHE` (forces other reason rejected).
3. **Validar**: redirecionado para `?status=rejected`, botão "Tentar de novo" visível e como CTA primário.
4. **Validar**: carrinho mantém o item.
5. **Validar**: clicar "Tentar de novo" volta para `/finalizar-compra` com itens preservados.

- [ ] **Step 4: Pix**

1. Carrinho + checkout, escolher tab Pix, gerar Pix.
2. **Validar**: redirecionado para `/pedido/{id}/pix?token=...`, QR code visível, countdown rodando.
3. **Validar**: carrinho mostra 0 itens (limpo).
4. **Validar**: refresh da página: QR code permanece visível, sem novo `clearCheckoutItems`.

- [ ] **Step 5: Deep link (sem fromCheckout)**

1. Pegar a URL de status de um pedido aprovado e abrir em nova aba: `/minha-conta/pedidos/{id}/status?status=approved`.
2. **Validar**: página renderiza normal, MAS o carrinho atual (se tiver itens em outra aba) NÃO é limpo.

- [ ] **Step 6: Meta Pixel deduplicação**

1. Com Meta Pixel Helper aberto, fazer compra aprovada.
2. **Validar**: evento `Purchase` dispara uma única vez (pode aparecer enquanto a UserOrderStatus está montando, em até ~1.5s).
3. Refresh da `/status` aprovada.
4. **Validar**: NÃO dispara Purchase de novo (sessionStorage dedup).

---

## Self-review

**Cobertura da spec:**
- ✅ Approved → /status?status=approved (Task 2)
- ✅ Pending_card → /status?status=pending (Task 4)
- ✅ Pending_pix → /pedido/:id/pix?token=... (Task 5)
- ✅ Rejected → /status?status=rejected (Task 3)
- ✅ 3DS handleChallengeComplete (Task 6)
- ✅ 3DS handleChallengeTimeout (Task 6)
- ✅ Remover paymentResult state + cardFailCount + Meta Pixel duplicado (Task 7)
- ✅ Remover .ct-result__* CSS (Task 8)
- ✅ Deletar PixResultInline.tsx (Task 9)
- ✅ clearCheckoutItems no CartContext (Task 1)
- ✅ UserOrderStatus: clear cart + Tentar de novo + Helmet (Tasks 10, 11)
- ✅ PixPaymentPage: clear cart (Task 12)
- ✅ Smoke test manual (Task 13)

**Consistência:**
- Path `/minha-conta/pedidos/:id/status` consistente em todas as tarefas.
- Path `/pedido/:orderId/pix?token=...` consistente.
- `state: { fromCheckout: true }` consistente.
- `clearCheckoutItems` mesma assinatura em todos os consumidores.

**Sem placeholders:** todos os steps têm código real ou comando concreto.

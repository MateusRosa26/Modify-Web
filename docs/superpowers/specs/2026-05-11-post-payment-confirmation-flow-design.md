# Pós-pagamento: confirmação em página dedicada

**Data:** 2026-05-11
**Status:** Em revisão
**Branch sugerida:** `feat/post-payment-confirmation`

## Problema

Após um pagamento no checkout (`/checkout`), o resultado é renderizado como um card pequeno dentro do accordion estreito de "Pagamento" no `CheckoutPaymentStepV2`. Dois problemas:

1. **Bug "Ver Meu Pedido" não funciona.** O handler `handleSuccessNavigate` em `src/components/checkout/CheckoutPaymentStepV2.tsx:231-236` limpa o carrinho ANTES de navegar. O `useEffect` em `src/pages/checkout/CheckoutPageV2.tsx:108-118` detecta `cartItems.length === 0` e dispara `navigate(ROUTES.HOME, { replace: true })`, sobrescrevendo a navegação para `/minha-conta/pedidos/:id`. Resultado: usuário acaba na home em vez do pedido.
2. **UX espremida.** O card de sucesso é renderizado dentro da seção "Pagamento" do accordion, que divide largura com a sidebar de resumo. Fica visualmente cramped e não comunica bem a confirmação.

## Solução

Canalizar todos os estados terminais de pagamento para páginas dedicadas que já existem no projeto, removendo a renderização inline de resultado do `CheckoutPaymentStepV2`.

### Mapeamento de destinos

| Resultado do pagamento | Destino | Página |
|---|---|---|
| `approved` | `/minha-conta/pedidos/:id/status?status=approved` | `UserOrderStatus.tsx` |
| `pending_card` (em análise) | `/minha-conta/pedidos/:id/status?status=pending` | `UserOrderStatus.tsx` |
| `pending_pix` (QR gerado) | `/pedido/:orderId/pix?token={pix_access_token}` | `PixPaymentPage.tsx` |
| `rejected` | `/minha-conta/pedidos/:id/status?status=rejected` | `UserOrderStatus.tsx` |
| `pending_challenge` (3DS) | Mantém o `ThreeDsChallengeModal` atual; depois cai em um dos casos acima. | (sem mudança) |

Ambas as páginas já existem e são full-width.

## Mudanças

### 1. `src/components/checkout/CheckoutPaymentStepV2.tsx`

**Remover toda a renderização inline de resultado** (linhas ~360-477 — o bloco `if (paymentResult) { return (...) }` e suas variações `ct-result__card`). Após pagamento, sempre navegar.

**Remover** o state `paymentResult` (`useState<PaymentResult | null>(null)`) e o tipo `PaymentResult` — não precisa mais.

**Remover** `cardFailCount` e a UI condicional "Pague com Pix para aprovação imediata". V1 descarta essa heurística (poderá ser reintroduzida em `UserOrderStatus` consultando contador em sessionStorage).

**Remover** o tracking de `Purchase` do Meta Pixel em `handleSuccess` (linhas 220-228). O `UserOrderStatus.tsx:45-86` já dispara `Purchase` com dedup via `sessionStorage[META_PURCHASE_SENT_KEY + id]`, evitando duplicação.

**Remover** o método `handleSuccessNavigate` (não é mais necessário; navegação acontece direto nos handlers de pagamento).

**Atualizar handlers para navegar diretamente:**

```ts
// Cartão aprovado
if (result.status === 'approved') {
  navigate(`/minha-conta/pedidos/${result.order_id}/status?status=approved`, {
    state: { fromCheckout: true },
  });
}
// Cartão rejeitado
else if (result.status === 'rejected') {
  navigate(`/minha-conta/pedidos/${result.order_id}/status?status=rejected`, {
    state: { fromCheckout: true },
  });
}
// 3DS challenge
else if (result.status_detail === 'pending_challenge' && result.three_ds_info?.external_resource_url) {
  setThreeDsInfo(result.three_ds_info);
}
// Cartão em análise / pending
else {
  navigate(`/minha-conta/pedidos/${result.order_id}/status?status=pending`, {
    state: { fromCheckout: true },
  });
}
```

**Pix**: após `processPixPayment`, buscar o `pix_access_token` do pedido e navegar:

```ts
const result = await processPixPayment({ orderId, payerEmail: user.email, payerCpf });
const { data: orderRow } = await supabase
  .from('orders')
  .select('pix_access_token')
  .eq('id', result.order_id)
  .single();
const token = orderRow?.pix_access_token ?? '';
navigate(`/pedido/${result.order_id}/pix?token=${token}`, {
  state: { fromCheckout: true },
});
```

**`handleChallengeComplete`** (3DS pós-callback) também deve navegar em vez de chamar `handleSuccess`/`setPaymentResult`:

- `PAID` → `navigate('/minha-conta/pedidos/${createdOrderId}/status?status=approved', { state: { fromCheckout: true } })`
- `FAILED` → `navigate('/minha-conta/pedidos/${createdOrderId}/status?status=rejected', { state: { fromCheckout: true } })`
- Timeout → `navigate('/minha-conta/pedidos/${createdOrderId}/status?status=pending', { state: { fromCheckout: true } })`

### 2. `src/components/checkout/PixResultInline.tsx`

**Deletar** o arquivo. Único consumidor é `CheckoutPaymentStepV2.tsx`, que não vai mais usar.

### 3. `src/contexts/CartContext.tsx`

**Adicionar** método `clearCheckoutItems()`:

```ts
const clearCheckoutItems = useCallback(() => {
  if (checkoutScope === null || checkoutScope.length === 0) {
    // sem escopo: no-op (não queremos limpar o cart inteiro acidentalmente)
    setCheckoutScopeState(null);
    return;
  }
  checkoutScope.forEach(id => removeFromCart(id));
  setCheckoutScopeState(null);
}, [checkoutScope, removeFromCart]);
```

Expor no `value` do `CartProvider` e no tipo do contexto.

**Por quê centralizar:** UserOrderStatus e PixPaymentPage precisarão chamar a mesma lógica. Mantém a remoção atômica (só itens do escopo, não o cart inteiro) e evita duplicação.

**Por quê o no-op quando scope é null:** durante o fluxo normal de checkout, `setCheckoutScope(itemIds)` é chamado antes do usuário chegar em `/checkout` (ver `MarketplaceProductCard`/`CartPage`). Por isso o escopo SEMPRE está definido quando o pagamento é completado. O guard é defensivo: se algum caminho futuro chamar `clearCheckoutItems` sem escopo, é melhor não-fazer-nada do que limpar o cart inteiro.

### 4. `src/pages/user/orders/UserOrderStatus.tsx`

**Limpar carrinho ao chegar do checkout:**

```ts
const location = useLocation();
const fromCheckout = location.state?.fromCheckout === true;
const { clearCheckoutItems } = useCart();
const hasCleared = useRef(false);

useEffect(() => {
  if (!fromCheckout) return;
  if (hasCleared.current) return;
  if (statusValue !== 'approved' && statusValue !== 'pending' && statusValue !== 'in_process') return;
  hasCleared.current = true;
  clearCheckoutItems();
}, [fromCheckout, statusValue, clearCheckoutItems]);
```

**Adicionar botão "Tentar de novo" no estado `rejected`.** Atualmente as ações são "Ver Detalhes / Meus Pedidos / Voltar para a loja". No caso `rejected`, adicionar como ação primária (antes de "Ver Detalhes"):

```tsx
{statusValue === 'rejected' && (
  <button onClick={() => navigate(ROUTES.CHECKOUT)} className="btn-primary">
    Tentar de novo
  </button>
)}
```

Reordenar as ações existentes para que "Tentar de novo" seja o CTA primário quando `rejected`, e os outros fiquem secundários.

**SEO/Helmet**: a página ainda não tem `noIndex`. Adicionar `<PageHelmet seoData={usePageSEO({ title: 'Status do Pedido', noIndex: true })} />` no topo. É rota de usuário logado — não deve indexar.

### 5. `src/pages/checkout/PixPaymentPage.tsx`

**Limpar carrinho ao chegar do checkout** quando o status do Pix for `PENDING`:

```ts
const location = useLocation();
const fromCheckout = location.state?.fromCheckout === true;
const { clearCheckoutItems } = useCart();
const hasCleared = useRef(false);

useEffect(() => {
  if (!fromCheckout) return;
  if (hasCleared.current) return;
  if (!orderData) return;
  if (orderData.payment_status !== 'PENDING') return;
  hasCleared.current = true;
  clearCheckoutItems();
}, [fromCheckout, orderData?.payment_status, clearCheckoutItems]);
```

**Nenhuma outra mudança na lógica** — countdown, regenerate, polling continuam funcionando. Esta página é pública (usa token), então `useCart` deve funcionar (o `CartProvider` está no nível de `App`).

### 6. `src/pages/checkout/CheckoutPageV2.tsx`

**Sem mudança no comportamento de redirect.** Como o `CheckoutPaymentStepV2` não limpa mais o carrinho antes de navegar, o `useEffect` que redireciona para HOME quando `cartItems.length === 0` continua existindo mas não dispara mais durante o sucesso (porque a navegação acontece antes de qualquer remoção de item).

**Após o fluxo de pagamento aprovado**, o usuário está em `UserOrderStatus`, que limpa o carrinho. Se o usuário voltar para `/checkout` depois (improvável, mas seguro), o cart estará vazio → redirect para HOME. Comportamento esperado.

## Race condition resolvida

A causa-raiz do bug "Ver Meu Pedido" era: limpar carrinho → re-render do `CheckoutPageV2Content` → `useEffect` detecta cart vazio → `navigate(HOME, replace: true)` por cima do `navigate(/minha-conta/pedidos/:id)` chamado logo antes.

Solução: a limpeza do carrinho passa a acontecer na página DE DESTINO (`UserOrderStatus`/`PixPaymentPage`), depois que `CheckoutPageV2Content` já foi desmontado. O `useEffect` de cleanup-redirect do checkout não dispara porque ele não existe mais quando o cart fica vazio.

## Trade-offs

- **Reutilizar `/status` existente** em vez de criar `/pedido-confirmado/:id` novo: menos código, uma fonte de verdade para status do pedido, mesma URL serve para deep link de e-mail. Custo: o nome "status" é menos celebratório que "pedido confirmado", mas o conteúdo da página já é apropriado para o momento.
- **Roteamento de `rejected` para `/status`**: usuário sai do checkout para retry. Mitigamos com botão "Tentar de novo" óbvio que volta para `/checkout` com cart preservado. Trade-off é um round-trip de navegação vs. ficar no checkout. O ganho: layout consistente entre todos os estados terminais.
- **Drop do "Pague com Pix" após 2 falhas** (cardFailCount): cair fora do checkout perde o estado em memória. V1 simplifica. Pode ser reintroduzido depois persistindo contador em sessionStorage e mostrando o CTA em `/status?status=rejected`.

## Testes

### Manuais
1. **Pagamento aprovado (cartão)**: ir até checkout, pagar com cartão de teste aprovado, validar redirect para `/minha-conta/pedidos/:id/status?status=approved`, validar que carrinho ficou vazio, validar que botão "Ver Detalhes do Pedido" navega para `/minha-conta/pedidos/:id`.
2. **Pagamento recusado**: pagar com cartão de teste rejeitado, validar redirect para `?status=rejected`, validar que carrinho permanece preservado, validar que botão "Tentar de novo" volta para `/checkout` com itens ainda lá.
3. **Pix**: gerar Pix, validar redirect para `/pedido/:orderId/pix?token=...`, validar QR code visível, validar countdown, validar que carrinho foi limpo.
4. **3DS challenge**: passar pelo modal de 3DS, validar que conclusão redireciona corretamente conforme status final.
5. **Refresh da página /status**: validar que carrinho NÃO é re-limpo (idempotência via `hasCleared` ref + `fromCheckout` state).
6. **Deep link `/minha-conta/pedidos/:id/status?status=approved`** (sem `state.fromCheckout`): validar que carrinho NÃO é limpo.
7. **Meta Pixel `Purchase`**: validar via Meta Pixel Helper que evento dispara UMA vez por pedido aprovado.

### Automatizados
- `src/pages/__tests__/CheckoutPaymentStep3ds.test.tsx` — atualizar. Os testes "shows success screen after challenge completes with PAID order", "shows rejected screen after challenge completes with FAILED order" e "shows pending_card screen when poll does not resolve in time" hoje fazem `screen.getByText(/pedido confirmado/i)`/`/pagamento recusado/i`. Como esses textos saem do DOM (renderizados em outra página), mockar `useNavigate` com `vi.fn()` e assertir que `navigate` foi chamado com o path/state corretos. Exemplo:
  ```ts
  const mockNavigate = vi.fn();
  vi.mock('react-router-dom', async () => ({
    ...(await vi.importActual('react-router-dom')),
    useNavigate: () => mockNavigate,
  }));
  // ... após challenge complete com PAID:
  expect(mockNavigate).toHaveBeenCalledWith(
    '/minha-conta/pedidos/order-123/status?status=approved',
    { state: { fromCheckout: true } }
  );
  ```
- `src/pages/__tests__/payment/payment-system.test.ts` — atualizar se quebrar com mudanças no `CheckoutPaymentStepV2`.
- Adicionar teste para `clearCheckoutItems` no `CartContext`: caso com escopo definido remove só os itens do escopo; caso sem escopo é no-op.
- Adicionar teste para `UserOrderStatus`: navegação com `state.fromCheckout=true` + `status=approved` dispara `clearCheckoutItems`. Navegação sem `fromCheckout` não dispara.

## Riscos

- **Carrinho não limpo se o usuário fecha a aba antes de carregar `/status`**: improvável (navigate é instantâneo e UserOrderStatus tem `setTimeout(1500ms)` de loading antes de mostrar conteúdo, mas o `useEffect` de clear não depende do loading). Aceitável: o usuário pode limpar manualmente ou na próxima sessão.
- **PostPurchaseRecommendations já consulta o pedido**: já funciona; nada muda.
- **Email `pix_page_url`**: já aponta para `/pedido/:orderId/pix?token=...` (`mp-process-payment/index.ts:371`). Continuamos consistentes com o e-mail.

## Não-objetivos (V1)

- Não vamos criar uma rota nova `/pedido-confirmado/:id` (reutilizamos `/status`).
- Não vamos reformular completamente a UI de `UserOrderStatus` — apenas adicionar botão de retry e Helmet noIndex. Se a estética não satisfizer depois, é uma iteração separada.
- Não vamos persistir cardFailCount entre navegações (V1 dropa o CTA "Pague com Pix após 2 falhas").
- Não vamos alterar `mp-process-payment` para retornar `pix_access_token` no response (fetch client-side é suficiente; evita redeploy de edge function).

## Arquivos afetados (resumo)

- `src/components/checkout/CheckoutPaymentStepV2.tsx` — remover render de resultado (estado `paymentResult`, tipo `PaymentResult`, blocos JSX `ct-result__*`, `handleSuccess`, `handleSuccessNavigate`, `cardFailCount`, tracking Meta Pixel `Purchase`), adicionar navegações nos handlers
- `src/components/checkout/CheckoutPaymentStepV2.css` — remover regras `.ct-result__*` (CSS dead após remoção dos blocos)
- `src/components/checkout/PixResultInline.tsx` — deletar arquivo
- `src/contexts/CartContext.tsx` — adicionar `clearCheckoutItems`, expor no tipo `CartContextType` e no `value` do provider
- `src/pages/user/orders/UserOrderStatus.tsx` — `useEffect` de clear cart com guard `fromCheckout` + `hasCleared` ref, botão "Tentar de novo" para `rejected` (CTA primário, reposicionar Ver Detalhes/Meus Pedidos/Voltar como secundários só nesse caso), `PageHelmet` com `noIndex`
- `src/pages/checkout/PixPaymentPage.tsx` — `useEffect` de clear cart com guard `fromCheckout` + `hasCleared` ref (só quando `orderData.payment_status === 'PENDING'`)
- `src/pages/__tests__/CheckoutPaymentStep3ds.test.tsx` — atualizar para mockar `useNavigate` e assertir navegação em vez de texto na tela
- `src/pages/__tests__/payment/payment-system.test.ts` — atualizar se necessário

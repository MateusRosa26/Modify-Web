# Design: Checkout Transparente MercadoPago

**Data:** 2026-03-04
**Branch:** `checkouttransparente`
**Status:** Aprovado

---

## Contexto

O projeto usa **Checkout Pro** do MercadoPago (redirecionamento externo). Queremos migrar para o **Checkout Transparente** (formulário de pagamento embutido no site), mantendo o Checkout Pro funcionando em paralelo até a validação completa.

### Infraestrutura existente reutilizada

| Recurso | Localização | Uso |
|---|---|---|
| `seller_payment_credentials` | DB | Tokens OAuth dos vendedores |
| `get_decrypted_mp_credentials` | RPC Supabase | Descriptografa token do vendedor |
| Cron de renovação de tokens | Supabase | Mantém tokens ativos (não alterado) |
| `mp-webhook-2-0` | Edge Function | Processa webhook MP → atualiza pedido |
| `mp-refund-payment` | Edge Function | Estorno de pagamento |
| `useCreateOrder` | `src/hooks/checkout/useCreateOrder.ts` | Cria pedido + itens + frete no DB |
| `orders` (campos mp_*) | DB | `mp_payment_id`, `mp_marketplace_fee`, etc. |
| `UserOrderStatus.tsx` | `src/pages/user/orders/` | Página de status pós-pagamento |

---

## Princípio: implementação 100% paralela

- **Nenhum arquivo existente é modificado** até a substituição final aprovada
- Checkout Pro continua ativo em `/checkout`
- Checkout Transparente disponível em `/checkout-v2` para testes
- Substituição = trocar 1 linha nas routes

---

## Cálculo de Split Payment

```
cliente_paga        = subtotal_produtos + frete - desconto_cupom
marketplace_fee     = frete + (platform_fee_rate × subtotal_produtos_com_desconto)
taxa_MP             = ~4,99% cartão / ~0,99% Pix (deducida do vendedor pelo MP automaticamente)
vendedor_recebe_liq = cliente_paga - marketplace_fee - taxa_MP
```

**Exemplo (produto R$100, frete R$10, fee 10%, sem cupom, cartão):**

| Quem | Valor |
|---|---|
| Cliente paga | R$110,00 |
| `marketplace_fee` (MP API) | R$20,00 (R$10 frete + R$10 fee) |
| Taxa MP ~4,99% | R$5,49 (descontada do vendedor) |
| Vendedor recebe líquido | R$84,51 |

`platform_fee_rate` buscado da tabela `seller_profiles` ou configuração central (fallback: 10%).

---

## Arquitetura

```
/checkout      → CheckoutPage (Checkout Pro)  ← INTACTO
/checkout-v2   → CheckoutPageV2 (Transparente) ← NOVO
```

### Fluxo do Checkout Transparente

```
1. Usuário em /checkout-v2 (Step 2 — Pagamento)
2. SDK MP JS carregado via CDN (CardForm nativo)
3. Usuário preenche dados do cartão / escolhe Pix / Boleto
4. handlePayment():
   a. createOrder()          ← hook existente, sem modificação
   b. mp-sdk.createToken()   ← token do cartão (client-side, nunca chega no backend)
   c. invoke('mp-process-payment', { order_id, token, payment_type, ... })
5. Edge function mp-process-payment:
   a. Valida JWT comprador
   b. Busca pedido (valida ownership)
   c. get_decrypted_mp_credentials(seller_id)
   d. Calcula marketplace_fee
   e. POST /v1/payments (API MP) com seller token + marketplace_fee
   f. Salva mp_payment_id + mp_marketplace_fee no pedido
   g. Retorna { status, payment_id, qr_code?, barcode?, ticket_url? }
6. Frontend renderiza resultado inline:
   - approved  → "Pedido confirmado!" + próximos passos
   - pending   → QR Code Pix ou código de barras do boleto
   - rejected  → mensagem de erro + retry
7. Webhook mp-webhook-2-0 (existente) confirma/atualiza status assincronamente
```

---

## Novos arquivos

| Arquivo | Descrição |
|---|---|
| `supabase/functions/mp-process-payment/index.ts` | Edge function principal do CT |
| `src/hooks/checkout/useTransparentPayment.ts` | Lógica SDK MP JS (carrega, tokeniza) |
| `src/components/checkout/CheckoutPaymentStepV2.tsx` | Formulário transparente (cartão/Pix/boleto) |
| `src/components/checkout/CheckoutPaymentStepV2.css` | Estilos do formulário |
| `src/pages/checkout/CheckoutPageV2.tsx` | Wrapper da rota `/checkout-v2` |

**1 linha modificada** (apenas adição, não quebra nada):
- `src/app/routes/public.routes.tsx` → adiciona rota `/checkout-v2`

---

## Métodos de pagamento suportados

| Método | Token/ID no payload | Retorno extra |
|---|---|---|
| Cartão de crédito | `token` (gerado pelo SDK) | `installments`, `issuer_id` |
| Pix | `payment_method_id: "pix"` | `qr_code`, `qr_code_base64` |
| Boleto | `payment_method_id: "bolbradesco"` | `ticket_url`, `barcode` |

---

## Substituição final (fase futura)

Quando o Checkout Transparente estiver 100% testado e aprovado:

1. Em `src/app/routes/public.routes.tsx`:
   - Trocar `CheckoutPage` → `CheckoutPageV2` na rota `/checkout`
   - Remover rota `/checkout-v2`
2. Deletar `CheckoutPaymentStep.tsx` (v1) e `CheckoutPage.tsx` (v1) — opcional
3. Arquivar/deletar edge function `mp-create-preference` — opcional

---

## Segurança

- Token do cartão criado 100% client-side pelo SDK MP (PCI compliant) — nunca transita pelo backend Modify
- `mp_access_token` do vendedor descriptografado apenas na edge function (service role)
- JWT do comprador validado em todas as chamadas à edge function
- Webhook validado por HMAC (não alterado)

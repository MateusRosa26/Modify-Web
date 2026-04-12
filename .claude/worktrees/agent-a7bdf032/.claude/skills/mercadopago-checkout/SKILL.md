---
name: mercadopago-checkout
description: >
  Referência completa do Mercado Pago Checkout Transparente para o marketplace Modify.
  Cobre: API de pagamentos (/v1/payments), ciclo de vida dos status, webhooks,
  split payment (marketplace fee), PIX, 3DS, boleto, cartões de crédito/débito,
  troubleshooting de status não atualizando, e mapeamento com o código do projeto.
  Triggers: "mercado pago", "checkout transparente", "pagamento", "payment",
  "webhook", "pix", "status de pagamento", "mp-process-payment", "mp-webhook".
allowed-tools:
  - Read
  - Grep
  - Glob
  - Bash
---

# Mercado Pago — Checkout Transparente Reference

Referência completa para trabalhar no sistema de pagamentos do Modify marketplace.
Use esta skill sempre que for investigar, debugar ou modificar o fluxo de pagamentos.

---

## 1. Visão Geral do Fluxo

```
Buyer (Frontend)                    Edge Functions                     Mercado Pago API
─────────────────                   ──────────────                     ────────────────
1. MP SDK v2 carrega
2. Tokeniza cartão (createCardToken)
3. Detecta bandeira + parcelas
4. Chama mp-process-payment ──────► 5. Valida ordem + ownership
                                    6. Busca credenciais do seller
                                    7. Calcula split (marketplace fee)
                                    8. POST /v1/payments ─────────────► 9. Processa pagamento
                                    10. Salva mp_payment_id ◄───────── 11. Retorna status
                                    12. Retorna resposta ao frontend
◄─────────────────────────────────── 13. Exibe resultado

                                    [Assíncrono]
                                    mp-webhook ◄──────────────────────── Notificação de status
                                    14. Valida assinatura HMAC
                                    15. GET /v1/payments/{id}
                                    16. Atualiza ordem no DB
                                    17. Envia emails
```

---

## 2. Arquivos do Projeto

### Frontend
| Arquivo | Função |
|---------|--------|
| `src/hooks/checkout/useTransparentPayment.ts` | Hook principal: SDK, tokenização, parcelas, tradução de erros |
| `src/components/checkout/CheckoutPaymentStepV2.tsx` | UI de pagamento: cartão, PIX, boleto, 3DS |
| `src/components/checkout/ThreeDsChallengeModal.tsx` | Modal iframe para desafio 3DS |
| `src/components/checkout/PixResultInline.tsx` | Exibição do QR code PIX |
| `src/components/checkout/InstallmentSelector.tsx` | Seletor de parcelas |
| `src/components/checkout/CardBrandIcon.tsx` | Detecção e ícone da bandeira |

### Edge Functions (Supabase)
| Arquivo | Função |
|---------|--------|
| `supabase/functions/mp-process-payment/index.ts` | Criação do pagamento (POST /v1/payments) |
| `supabase/functions/mp-webhook/index.ts` | Recebe webhooks, atualiza status |
| `supabase/functions/get-payment-status/index.ts` | Polling fallback (pós-3DS) |
| `supabase/functions/get-pix-status/index.ts` | Status público do PIX |
| `supabase/functions/mp-regenerate-pix/index.ts` | Regenera PIX expirado (max 5x) |
| `supabase/functions/mp-refund-payment/index.ts` | Estornos parciais/totais |

### Testes
| Arquivo | Função |
|---------|--------|
| `src/pages/__tests__/payment/payment-system.test.ts` | Testes de lógica de negócio |
| `src/components/checkout/__tests__/CheckoutPaymentStepV3ds.test.tsx` | Testes de 3DS |

### Docs/Plans
| Arquivo | Função |
|---------|--------|
| `docs/plans/2026-03-04-checkout-transparente-mp.md` | Plano de implementação original |
| `docs/plans/2026-03-04-checkout-transparente-mp-design.md` | Design specs |

---

## 3. API de Pagamentos — POST /v1/payments

### Endpoint
```
POST https://api.mercadopago.com/v1/payments
Authorization: Bearer {ACCESS_TOKEN}
Content-Type: application/json
X-Idempotency-Key: {unique-key}  ← OBRIGATÓRIO
```

### Campos Obrigatórios
| Campo | Tipo | Descrição |
|-------|------|-----------|
| `transaction_amount` | number | Valor do pagamento |
| `payment_method_id` | string | "visa", "master", "pix", "bolbradesco" |
| `payer.email` | string | Email do comprador |

### Campos Obrigatórios para Cartão
| Campo | Tipo | Descrição |
|-------|------|-----------|
| `token` | string | Token do cartão (frontend) |
| `installments` | integer | Número de parcelas |

### Campos que Melhoram Aprovação
| Campo | Descrição |
|-------|-----------|
| `description` | Descrição do pagamento |
| `issuer_id` | ID do emissor do cartão |
| `payer.first_name/last_name` | Nome do comprador |
| `payer.identification` | CPF/CNPJ |
| `payer.address` | Endereço completo |
| `additional_info.items` | Itens do pedido (anti-fraude) |

### Campos Opcionais Importantes
| Campo | Descrição |
|-------|-----------|
| `notification_url` | URL do webhook para ESTE pagamento (sobrepõe dashboard) |
| `external_reference` | Referência interna (order_id) |
| `statement_descriptor` | Texto na fatura do cartão (max ~22 chars) |
| `binary_mode` | `true` = só approved/rejected (sem pending). Default: `false` |
| `application_fee` | Comissão do marketplace |
| `three_d_secure_mode` | `"optional"` para habilitar 3DS quando banco exige |

### Exemplo PIX
```json
{
  "transaction_amount": 100.00,
  "payment_method_id": "pix",
  "payer": {
    "email": "buyer@email.com",
    "identification": { "type": "CPF", "number": "12345678909" }
  },
  "notification_url": "https://your-domain/functions/v1/mp-webhook"
}
```
Resposta inclui `point_of_interaction.transaction_data.qr_code_base64` e `qr_code`.

---

## 4. Ciclo de Vida dos Status

### Status Possíveis
| Status | Descrição |
|--------|-----------|
| `pending` | Aguardando pagamento (PIX, boleto) ou em processamento |
| `approved` | Pagamento aprovado e creditado |
| `authorized` | Autorizado mas não capturado (capture: false) |
| `in_process` | Em revisão manual do MP |
| `in_mediation` | Disputa/reclamação iniciada |
| `rejected` | Rejeitado (cartão recusado, fraude, etc.) |
| `cancelled` | Cancelado ou expirado |
| `refunded` | Estorno total |
| `partially_refunded` | Estorno parcial |
| `charged_back` | Chargeback |

### status_detail Comuns
| status_detail | Significado |
|---------------|-------------|
| `accredited` | Aprovado e creditado |
| `pending_contingency` | Processando, resultado em ~1h |
| `pending_review_manual` | Revisão manual, até 2 dias úteis |
| `pending_waiting_transfer` | Aguardando transferência PIX |
| `pending_waiting_payment` | Aguardando pagamento boleto |
| `cc_rejected_insufficient_amount` | Saldo insuficiente |
| `cc_rejected_high_risk` | Alto risco (anti-fraude) |
| `cc_rejected_bad_filled_security_code` | CVV incorreto |
| `cc_rejected_call_for_authorize` | Banco pede que comprador ligue |
| `cc_rejected_card_disabled` | Cartão desativado |
| `cc_rejected_duplicated_payment` | Pagamento duplicado |
| `cc_rejected_max_attempts` | Tentativas excedidas |
| `cc_rejected_other_reason` | Rejeição genérica |

### Transições de Status
```
pending ──► approved | rejected | cancelled
in_process ──► approved | rejected | cancelled
authorized ──► approved (captura) | cancelled
approved ──► refunded | partially_refunded | charged_back
```

### binary_mode
- `false` (default): Permite estados intermediários (pending, in_process). **Maior taxa de aprovação.**
- `true`: Só approved ou rejected. Mais simples, mas **menor aprovação** (pendentes viram rejected).

### No Projeto
O Modify usa `binary_mode = false` para cartões de crédito (permite 3DS) e `installments = 1` para débito.

---

## 5. Webhooks

### Configuração
Duas formas (podem coexistir):
1. **Dashboard MP** → Suas Integrações → Webhooks → URL + secret
2. **Por pagamento** → campo `notification_url` no POST /v1/payments (sobrepõe dashboard)

### Payload do Webhook
```json
{
  "id": 12345,
  "live_mode": true,
  "type": "payment",
  "action": "payment.updated",
  "data": { "id": "999999999" },
  "date_created": "2026-03-25T10:04:58.396-04:00",
  "user_id": 44444,
  "api_version": "v1"
}
```

**IMPORTANTE: O payload só contém o ID. Você DEVE buscar os detalhes via GET /v1/payments/{data.id}.**

### Validação de Assinatura (x-signature)
Header format: `ts={timestamp},v1={hmac}`
```typescript
const manifest = `id:${dataId};request-id:${xRequestId};ts:${ts};`;
const hmac = crypto.createHmac('sha256', webhookSecret).update(manifest).digest('hex');
// Comparar hmac com v1 do header
```

### Requisitos de Resposta
- Retornar HTTP **200 ou 201** em até **22 segundos**
- Se falhar, MP faz retry: imediato → 15min → 30min → 6h → 48h → 96h → 96h → 96h

### No Projeto (mp-webhook)
1. Valida assinatura HMAC-SHA256
2. Suporta formato Webhook v2 (`action: payment.updated`) e IPN legacy
3. Busca order por `mp_payment_id` com retry (3 tentativas, 2s delay — race condition)
4. Faz GET /v1/payments/{id} como fonte autoritativa
5. Atualiza status: approved → PAID, rejected/cancelled → FAILED
6. Guarda contra atualizações em estados terminais (PAID, FAILED, REFUNDED)
7. Envia emails de confirmação/falha

---

## 6. Split Payment (Marketplace Fee)

### Como Funciona no Modify
O Modify é um marketplace — o pagamento vai para o seller, e a plataforma cobra uma taxa (application_fee).

```typescript
// Lógica em mp-process-payment:
// 1. marketplace_fee = shipping_cost + platform_fee
// 2. platform_fee depende do tipo de cupom:
//    - Cupom do seller (sellerSubsidy > 0, platformSubsidy = 0):
//      Taxa sobre subtotal ORIGINAL (antes do desconto)
//    - Cupom da plataforma / 50-50 / sem cupom:
//      Taxa sobre (total - shipping) - platformSubsidy
// 3. Clamped: [0, total_amount - 0.01]
```

### Credenciais
- Cada seller tem suas próprias credenciais MP (access_token + public_key)
- Armazenadas criptografadas no banco
- Decriptadas via RPC `get_decrypted_mp_credentials(p_seller_id, p_key)`
- Validação de expiração do token antes do uso

---

## 7. PIX — Detalhes Específicos

| Aspecto | Detalhe |
|---------|---------|
| Expiração | 1 hora após criação |
| Regeneração | Até 5 vezes por ordem (`pix_regeneration_count`) |
| Acesso público | Via `pix_access_token` (UUID) — não requer auth |
| Campos retornados | `pix_qr_code`, `pix_qr_code_base64`, `pix_ticket_url`, `pix_expires_at` |
| Status polling | `get-pix-status` faz fallback pro MP API se webhook atrasou |
| Cancelamento | PIX expirado → webhook com `cancelled` → ordem FAILED + email |

---

## 8. 3D Secure (3DS)

| Aspecto | Detalhe |
|---------|---------|
| Modo | `three_d_secure_mode: "optional"` (banco decide se exige) |
| binary_mode | `false` (necessário para 3DS funcionar) |
| Resposta | Se 3DS necessário: `status: "pending"`, `status_detail: "pending_challenge"` |
| Frontend | Modal iframe com URL do banco (`ThreeDsChallengeModal`) |
| Timeout | 40 minutos (limite do MP) |
| Fallback | Após desafio, polling via `get-payment-status` se webhook atrasou |

---

## 9. Troubleshooting — Status Não Atualiza

### Checklist de Diagnóstico
1. **Webhook URL acessível?** Deve ser HTTPS, público, sem firewall/CDN bloqueando
2. **notification_url no pagamento?** Se usa per-payment URL e esqueceu, não recebe notificação
3. **Retornando 200?** MP espera 200/201 em 22s. Erro/timeout = retry
4. **Assinatura válida?** Se validação HMAC falha, webhook é ignorado
5. **Race condition?** Order pode não existir no DB quando webhook chega (retry 3x com 2s delay)
6. **Estado terminal?** Se order já é PAID/FAILED/REFUNDED, webhook é ignorado (idempotência)
7. **Sandbox?** Webhooks em sandbox podem ser menos confiáveis/atrasados
8. **Logs?** Verificar `supabase functions logs mp-webhook` para erros

### Fallbacks Implementados
- **Polling pós-3DS**: Frontend chama `get-payment-status` após desafio 3DS
- **Polling PIX**: `get-pix-status` consulta MP API diretamente se PENDING
- **Retry no webhook**: 3 tentativas com 2s delay para encontrar order no DB

### Problemas Conhecidos
- Webhook do MP pode atrasar (especialmente em sandbox)
- Notificações duplicadas são comuns — sistema é idempotente
- `in_process` (revisão manual) pode demorar até 2 dias úteis
- Cartões multi-função brasileiros (crédito+débito) precisam de mapeamento de payment_method_id

---

## 10. Checkout Pro vs Checkout Transparente

| Aspecto | Checkout Pro | Checkout Transparente |
|---------|-------------|----------------------|
| UX | Redireciona para MP | Fica no site (white-label) |
| API | POST /checkout/preferences → URL | POST /v1/payments → status |
| Branding | MP visível | Só sua marca |
| Métodos | Todos (incluindo saldo MP) | Cartão, PIX, boleto |
| Fraude | MP gerencia | Você coleta dados p/ anti-fraude |
| Aprovação | Geralmente maior | Depende dos dados enviados |
| Webhooks | **Idênticos** | **Idênticos** |
| Status | **Idênticos** | **Idênticos** |

**No Modify**: Checkout Pro era usado antes (via `mp-create-preference`) e ainda funciona. Checkout Transparente (V2) é a versão atual, implementada em `CheckoutPaymentStepV2.tsx`.

---

## 11. Credenciais

| Credencial | Onde usar | Formato |
|------------|----------|---------|
| **Public Key** | Frontend (SDK) | `APP_USR-xxxx` (prod) / `TEST-xxxx` (sandbox) |
| **Access Token** | Backend (API) | `APP_USR-xxxx` (prod) / `TEST-xxxx` (sandbox) |

**NUNCA** expor Access Token no frontend. Public Key é segura para client-side.

---

## 12. Cartões de Teste (Sandbox)

| Nome do titular | Resultado |
|----------------|-----------|
| `APRO` | Aprovado |
| `CONT` | Pending (contingency) |
| `CALL` | Call for authorize |
| `FUND` | Insufficient amount |
| `SECU` | Bad security code |
| `EXPI` | Bad expiration date |
| `FORM` | Bad filled other |
| `OTHE` | Rejected other reason |

---

## Quando Usar Esta Skill

- Investigar por que status de pagamento não atualiza
- Debugar erro em criação de pagamento
- Modificar lógica de split payment / marketplace fee
- Adicionar novo método de pagamento
- Trabalhar com webhooks do MP
- Entender fluxo de 3DS ou PIX
- Comparar comportamento entre Checkout Pro e Transparente

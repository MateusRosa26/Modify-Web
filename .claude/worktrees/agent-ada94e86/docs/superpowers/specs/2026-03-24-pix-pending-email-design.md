# PIX Pendente — Email + Página de Regeneração + Webhook

**Data:** 2026-03-24
**Status:** Aprovado

## Resumo

Implementar fluxo completo de email para pagamentos PIX pendentes: salvar dados PIX no banco, enviar email com QR code como fallback, página dedicada para regeneração de PIX expirado, e webhook do Mercado Pago para detecção automática de pagamento/expiração.

## Motivação

Hoje o comprador recebe o QR code PIX apenas na tela do checkout. Se fechar o navegador antes de pagar, não tem como recuperar o código. Além disso, o sistema não detecta quando um PIX é pago de forma assíncrona nem quando expira.

## Decisões de Design

| Decisão | Escolha | Motivo |
|---------|---------|--------|
| Expiração do PIX | 1 hora | Mais tempo que o padrão (30min), menos pressão no comprador |
| Segurança da página | Token temporário (UUID) | Sem fricção de login, link funciona direto do email |
| Página na área logada | Não implementar | Rota dedicada já resolve, fallback não justifica o trabalho |
| Armazenamento PIX | Colunas na tabela `orders` | Simples, sem tabela auxiliar |
| `pix_access_token` default | `gen_random_uuid()` para todos os pedidos | Custo insignificante, simplifica código |
| Validação webhook | HMAC `x-signature` + verificação via API | Dupla camada: assinatura + fetch autoritativo do status |
| Rate limit regeneração | Máx 5 regenerações por pedido | Previne abuso sem limitar uso legítimo |

---

## 1. Banco de Dados

### Migration: adicionar colunas PIX em `orders`

| Coluna | Tipo | Default | Propósito |
|--------|------|---------|-----------|
| `pix_qr_code` | `text` | `null` | Código PIX copia-e-cola |
| `pix_qr_code_base64` | `text` | `null` | QR code em base64 para exibir como imagem |
| `pix_ticket_url` | `text` | `null` | URL da página de pagamento do MP |
| `pix_expires_at` | `timestamptz` | `null` | Data/hora de expiração do PIX |
| `pix_access_token` | `uuid` | `gen_random_uuid()` | Token único para link do email |
| `pix_regeneration_count` | `integer` | `0` | Contador de regenerações (máx 5) |

- Todas nullable (exceto `pix_access_token` e `pix_regeneration_count`) — só preenchidas para pagamentos PIX
- `pix_access_token` gerado automaticamente em todos os pedidos (custo desprezível)
- Índice único em `pix_access_token` para lookup eficiente

### Função RPC: `get_pix_order_by_token`

Função `SECURITY DEFINER` para acesso público sem autenticação:

```sql
CREATE FUNCTION get_pix_order_by_token(p_order_id uuid, p_token uuid)
RETURNS TABLE (
  order_number text,
  total_amount numeric,
  pix_qr_code text,
  pix_qr_code_base64 text,
  pix_ticket_url text,
  pix_expires_at timestamptz,
  payment_status text,
  pix_regeneration_count integer
)
SECURITY DEFINER
```

- Valida `order_id` + `pix_access_token` juntos
- Retorna apenas campos necessários para a página PIX (sem dados sensíveis)
- Usado pelo frontend na página `/pedido/:orderId/pix`

---

## 2. Edge Functions

### 2.1 Alteração: `mp-process-payment`

**Mudanças no fluxo PIX:**

1. Adicionar `date_of_expiration` no payload do MP:
   ```typescript
   paymentPayload.date_of_expiration = new Date(Date.now() + 60 * 60 * 1000).toISOString();
   ```

2. Após criar o pagamento, salvar dados PIX no banco:
   ```
   pix_qr_code = txData.qr_code
   pix_qr_code_base64 = txData.qr_code_base64
   pix_ticket_url = txData.ticket_url
   pix_expires_at = paymentPayload.date_of_expiration
   ```

3. Buscar dados do pedido (order_number, total_amount, pix_access_token) e disparar email `buyer_pix_pending` via Edge Function `send-email`

4. Atualizar texto de expiração no frontend: alterar "O Pix expira em 30 minutos" para "O Pix expira em 1 hora" em `CheckoutPaymentStepV2.tsx`

### 2.2 Nova: `mp-webhook`

Recebe notificações POST do Mercado Pago.

**Fluxo:**
1. Validar header `x-signature` do MP (HMAC) — rejeitar com 401 se inválido
2. Aceitar só `action: "payment.updated"` (retornar 200 para outros)
3. Localizar pedido pelo `mp_payment_id` — **se o `mp_payment_id` da notificação não corresponder ao `mp_payment_id` atual do pedido (ex: pagamento stale após regeneração), ignorar e retornar 200**
4. Buscar credenciais do vendedor via `get_decrypted_mp_credentials` usando o `seller_id` do pedido
5. Buscar pagamento na API do MP: `GET /v1/payments/{data.id}` com access token do vendedor (fonte autoritativa do status)
6. **Guard contra duplicatas:** se `payment_status` já é `PAID`, retornar 200 sem ação (evita emails duplicados para pagamentos síncronos como cartão)
7. Reagir ao status:
   - **`approved`** → `payment_status: PAID`, `status: PAYMENT_CONFIRMED`, invocar Edge Function `notify-seller-new-sale` (existente) + disparar `buyer_order_confirmation` via `send-email`
   - **`cancelled` com expiração** → `payment_status: FAILED`, disparar email `buyer_pix_expired`
8. Retornar 200 sempre (evitar retries infinitos do MP)

**Segurança:**
- Validar HMAC `x-signature` do MP como primeira barreira
- Fetch do pagamento via API do MP como fonte autoritativa (nunca confiar apenas no payload do webhook)
- Env var `MP_WEBHOOK_SECRET` para a chave HMAC

### 2.3 Nova: `mp-regenerate-pix`

Chamada pela página dedicada de PIX.

**Input:** `{ order_id: string, pix_access_token: string }`

**Autenticação:** Aceita chamadas sem login (anon key). O `pix_access_token` é o único mecanismo de autorização — similar ao `get-pix-status`.

**Fluxo:**
1. Validar `pix_access_token` contra o banco
2. Verificar que pedido está `PENDING_PAYMENT` ou `FAILED` (PIX expirado pelo webhook) — rejeitar se já `PAID`
3. Verificar `pix_regeneration_count < 5` — retornar erro 429 se excedeu
4. Cancelar pagamento anterior via API do MP: `PUT /v1/payments/{mp_payment_id}` com `status: "cancelled"` (limpar dashboard do vendedor)
5. Criar novo pagamento PIX na API do MP com:
   - `date_of_expiration` de 1h
   - Idempotency key única: `${order_id}-pix-${pix_regeneration_count + 1}` (evita cache do MP retornar pagamento antigo)
6. Atualizar no banco: `pix_qr_code`, `pix_qr_code_base64`, `pix_ticket_url`, `pix_expires_at`, `mp_payment_id`, incrementar `pix_regeneration_count`
7. Retornar novos dados PIX para o frontend

**Output:** `{ qr_code, qr_code_base64, ticket_url, expires_at, regenerations_remaining }`

### 2.4 Nova: `get-pix-status`

Edge Function leve para a página frontend consultar dados PIX sem autenticação.

**Input:** `{ order_id: string, token: string }`
**Fluxo:** Chama a RPC `get_pix_order_by_token` e retorna o resultado
**Output:** Dados do pedido PIX ou erro 404

> Nota: essa Edge Function é um wrapper fino sobre a RPC. Alternativa é chamar a RPC diretamente via supabase client anon — depende de se a RPC aceita chamadas anon. Se sim, a Edge Function é desnecessária.

---

## 3. Email Templates

### 3.1 `buyer_pix_pending`

**Disparado por:** `mp-process-payment` (após criação do pagamento PIX)

**Dados necessários:**
- `order_number`, `total_amount`
- `pix_qr_code` (código copia-e-cola como texto — CTA principal)
- `pix_ticket_url` (link para página de pagamento do MP com QR code visual)
- `pix_expires_at` (formatado: "Pague até HH:MM de DD/MM")
- `pix_page_url` (link com token para página dedicada)

**Conteúdo:**
- Número do pedido e valor total
- Código PIX copia-e-cola como texto (CTA principal — funciona em todos os email clients)
- Link para `pix_ticket_url` do MP (contém QR code visual renderizado pelo MP)
- Prazo de expiração formatado com data completa (ex: "Pague até 15:30 de 24/03")
- Botão "Ver detalhes do pagamento" → `/pedido/{order_id}/pix?token={pix_access_token}`

> **Nota:** QR code base64 inline não é incluído no email porque Gmail/Outlook bloqueiam imagens `data:`. O código copia-e-cola é o fallback universal; o link do MP e a página dedicada oferecem o QR visual.

### 3.2 `buyer_pix_expired`

**Disparado por:** `mp-webhook` (quando PIX expira)

**Dados necessários:**
- `order_number`, `total_amount`
- `pix_page_url` (link com token)

**Conteúdo:**
- Número do pedido e valor
- Mensagem "Seu PIX expirou"
- Botão "Gerar novo PIX" → mesma URL com token

---

## 4. Frontend

### Rota: `/pedido/:orderId/pix`

**Query param:** `token` (validado contra `pix_access_token`)

**Acesso a dados:** via RPC `get_pix_order_by_token` (ou Edge Function `get-pix-status`)

**Estados da página:**

| Estado | Condição | UI |
|--------|----------|-----|
| PIX ativo | `pix_expires_at > now()` | QR code (base64), código copia-e-cola, countdown |
| PIX expirado | `pix_expires_at <= now()` | Botão "Gerar novo PIX" (se regenerações < 5) |
| Limite atingido | `pix_regeneration_count >= 5` | Mensagem para contatar suporte |
| Pedido pago | `payment_status = PAID` | Mensagem de sucesso + link pro pedido |
| Token inválido | Token não bate | Erro 404 genérico |

**Características:**
- Página pública (sem login), protegida pelo token UUID
- Layout simples e limpo, sem header/sidebar do marketplace
- Botão de copiar código PIX com feedback visual
- Countdown em tempo real até expiração
- Ao gerar novo PIX, chama `mp-regenerate-pix` e atualiza a tela
- Mostra regenerações restantes quando PIX expirado

### Rota no router

Adicionar em `public.routes.tsx`:
```
/pedido/:orderId/pix → PixPaymentPage
```

> Nota: o catch-all do `vercel.json` (`"src": "/(.*)", "dest": "/index.html"`) já cobre rotas SPA novas — não precisa de rewrite adicional.

---

## 5. Configuração

- Setar `MP_WEBHOOK_URL` no ambiente (Supabase Edge Functions URL + `/mp-webhook`)
- Setar `MP_WEBHOOK_SECRET` no ambiente (chave HMAC para validação de assinatura)
- Documentar ambos em `.env.example`

---

## Fora de Escopo

- Email de PIX confirmado (buyer-order-confirmation existente já cobre)
- Botão "Pagar com PIX" na área logada do comprador
- Extensão de prazo do PIX (MP não suporta, regeneração resolve)

---

## Sequência de Implementação Sugerida

1. Migration (banco de dados + RPC)
2. Template `buyer_pix_pending`
3. Alterar `mp-process-payment` (salvar dados + expiração 1h + email + idempotency key)
4. Atualizar texto "30 minutos" → "1 hora" no `CheckoutPaymentStepV2.tsx`
5. Edge Function `get-pix-status` (ou configurar RPC para acesso anon)
6. Página frontend `/pedido/:orderId/pix`
7. Edge Function `mp-regenerate-pix`
8. Edge Function `mp-webhook`
9. Template `buyer_pix_expired`
10. Configuração `MP_WEBHOOK_URL` + `MP_WEBHOOK_SECRET`

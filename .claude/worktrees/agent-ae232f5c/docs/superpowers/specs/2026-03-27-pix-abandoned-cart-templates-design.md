# Design: Templates Padronizados — PIX + Carrinho Abandonado

**Data:** 2026-03-27
**Branch:** mensageria2
**Status:** Aprovado

## Contexto

Os emails de PIX (pendente/expirado) e carrinho abandonado existem na main com HTML inline hardcoded nas edge functions. Todos os outros emails do projeto usam o sistema padronizado (`wrapEmailLayout`, `buildCtaButton`, `escapeHtml`). Este trabalho migra esses 3 emails para o padrão e aplica melhorias.

## Escopo

### 1. Templates a criar/migrar

#### 1.1 `buyer-pix-pending` (migração + melhoria)

**Base:** template existente em `src/utils/email/templates/buyer-pix-pending.ts`

**Dados de entrada:**
```ts
interface BuyerPixPendingEmailData {
  nome_cliente: string;
  numero_pedido: string;
  valor_total: string;
  pix_qr_code: string;
  pix_ticket_url: string;
  pix_expires_at: string;    // ISO date
  pix_page_url: string;      // /pedido/:id/pix?token=xxx
}
```

**Conteudo do email:**
- Saudacao com nome do cliente
- Numero do pedido + valor total
- Box destacado com prazo de expiracao (formatado pt-BR, timezone Sao Paulo)
- Bloco do codigo PIX copia-e-cola (monospace, word-break)
- CTA primario: "Ver QR Code no Mercado Pago" (link `pix_ticket_url`)
- CTA secundario/link: "Acompanhar pagamento PIX" (link `pix_page_url`) — este esta no inline mas falta no template atual
- Nota: "Se voce ja realizou o pagamento, aguarde a confirmacao automatica"
- Layout: `wrapEmailLayout` com `categoryTag: 'Pagamento'`, badge PIX PENDENTE (laranja)
- Footer context: `buyer`, `isMarketing: false`

#### 1.2 `buyer-pix-expired` (migracao + melhoria)

**Base:** template existente em `src/utils/email/templates/buyer-pix-expired.ts`

**Dados de entrada:**
```ts
interface BuyerPixExpiredEmailData {
  nome_cliente: string;
  numero_pedido: string;
  valor_total: string;
  pix_page_url: string;       // /pedido/:id/pix?token=xxx
}
```

**Conteudo do email:**
- Saudacao com nome do cliente
- Aviso de que o PIX expirou (pedido + valor)
- Mensagem tranquilizadora: "Voce pode gerar um novo codigo"
- CTA: "Gerar novo PIX" (link `pix_page_url`)
- Nota: "Se voce ja realizou o pagamento por outro meio, desconsidere"
- Layout: `wrapEmailLayout` com `categoryTag: 'Pagamento'`, badge PIX EXPIRADO (vermelho)
- Footer context: `buyer`, `isMarketing: false`

#### 1.3 `buyer-abandoned-cart` (novo template)

**Dados de entrada:**
```ts
interface AbandonedCartItem {
  product_name: string;
  product_image: string;
  price: number;
  color_name?: string;
  size?: string;
  quantity: number;
}

interface AbandonedCartCoupon {
  seller_name: string;
  code: string;
  discount_type: 'percentage' | 'fixed';
  discount_value: number;
  valid_until?: string;
  min_purchase_amount?: number;
}

interface BuyerAbandonedCartEmailData {
  nome_cliente: string;
  items: AbandonedCartItem[];
  coupons: AbandonedCartCoupon[];
  recovery_url: string;
}
```

**Conteudo do email:**
- Saudacao com nome do cliente
- Mensagem: "Voce deixou alguns itens no seu carrinho"
- Tabela de itens: imagem (60x60), nome, cor/tamanho, quantidade, preco
- Secao de cupons (condicional — so aparece se `coupons.length > 0`):
  - Para cada cupom: box destacado com nome da loja, codigo, desconto, regras
- CTA: "Voltar ao meu carrinho" (link `recovery_url`)
- Layout: `wrapEmailLayout` com `categoryTag: 'Carrinho'`, sem badge
- Footer context: `buyer`, `isMarketing: true` (tem link de descadastro pois e marketing)

### 2. Copias para edge functions (`_shared`)

Cada template precisa existir em dois lugares:
- `src/utils/email/templates/` — usado pelo frontend (preview, testes)
- `supabase/functions/_shared/email/templates/` — usado pelas edge functions (Deno)

A diferenca entre as versoes: imports relativos em vez de path aliases (`@utils/...`).

Templates a criar em `_shared`:
- `buyer-pix-pending.ts`
- `buyer-pix-expired.ts`
- `buyer-abandoned-cart.ts`

### 3. Refatoracao das edge functions

#### 3.1 `mp-process-payment/index.ts`
- Remover ~50 linhas de HTML inline do bloco "7c. Enviar e-mail de PIX pendente"
- Importar `buyerPixPendingTemplate` de `_shared/email/templates/`
- Chamar o template com os dados, pegar `{ subject, html, text }`
- Passar para `send-email` como ja faz

#### 3.2 `mp-webhook/index.ts`
- Remover HTML inline do bloco "Send PIX expired email"
- Importar `buyerPixExpiredTemplate` de `_shared/email/templates/`
- Mesma abordagem

#### 3.3 `check-abandoned-carts/index.ts`
- Remover todas as funcoes de HTML inline (`buildItemsHtml`, `buildCouponsHtml`, `buildEmailHtml`, `buildEmailText`, `esc`, `formatPrice`)
- Importar `buyerAbandonedCartTemplate` de `_shared/email/templates/`
- Passar items, coupons e recovery_url para o template

### 4. Melhoria no gatilho de carrinho abandonado

#### 4.1 Tempo de abandono: 24h -> 6h
Alterar a RPC `find_abandoned_carts()` de `interval '24 hours'` para `interval '6 hours'`.

#### 4.2 Cooldown de 7 dias por usuario
Adicionar condicao na RPC `find_abandoned_carts()`:
```sql
AND NOT EXISTS (
  SELECT 1 FROM abandoned_cart_emails ace
  WHERE ace.user_id = sc.user_id
    AND ace.sent_at > now() - interval '7 days'
)
```

Isso garante no maximo 1 email de carrinho abandonado por usuario a cada 7 dias, independente de ciclo.

### 5. Registro no `templates.ts`

Adicionar `buyer_abandoned_cart: buyerAbandonedCartTemplate` ao mapa de templates em `src/utils/email/templates.ts`.

Os templates de PIX ja estao registrados.

## Fora de escopo

- Limite total de emails por usuario (cap de 3 sem conversao) — fase futura
- Cupons situacionais (validacao de primeira compra no email) — a validacao real acontece no checkout
- Sincronizacao do carrinho frontend com `shopping_carts` no banco (ja existe, nao muda)
- Pagina `PixPaymentPage.tsx` e funcoes `get-pix-status`/`mp-regenerate-pix` (ja existem, nao mudam)

## Riscos e mitigacoes

| Risco | Mitigacao |
|-------|-----------|
| Templates `_shared` ficam dessincronizados dos `src/` | Mesma estrutura e interface, diff facil de revisar |
| Edge function quebra ao importar template | Import path relativo simples (`../_shared/email/templates/`), mesmo padrao dos outros templates ja usados |
| Email de carrinho sem cupom fica "vazio" | Template renderiza normalmente sem a secao de cupons |
| Cooldown bloqueia email legitimo | 7 dias e conservador; se necessario ajustar depois |

## Arquivos afetados

**Novos:**
- `src/utils/email/templates/buyer-abandoned-cart.ts`
- `supabase/functions/_shared/email/templates/buyer-pix-pending.ts`
- `supabase/functions/_shared/email/templates/buyer-pix-expired.ts`
- `supabase/functions/_shared/email/templates/buyer-abandoned-cart.ts`

**Modificados:**
- `src/utils/email/templates/buyer-pix-pending.ts` — adicionar CTA secundario
- `src/utils/email/templates/buyer-pix-expired.ts` — revisar/alinhar com layout
- `src/utils/email/templates.ts` — registrar abandoned cart
- `supabase/functions/mp-process-payment/index.ts` — remover HTML inline, usar template
- `supabase/functions/mp-webhook/index.ts` — remover HTML inline, usar template
- `supabase/functions/check-abandoned-carts/index.ts` — remover HTML inline, usar template
- Migration nova para alterar RPC `find_abandoned_carts` (6h + cooldown 7 dias)

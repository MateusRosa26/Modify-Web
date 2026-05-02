# Design — Sincronização de Estoque Modify ↔ Nuvemshop

**Data:** 2026-04-30
**Última revisão:** 2026-05-02 — Self-review crítica + 4 queries empíricas no DB de produção via Management API confirmaram: (a) 0 rows com `quantity < 0` (P2 não falha), (b) todas as 4 triggers críticas ativas (`tgenabled='O'`), (c) drift entre `quantity` e `available_quantity` é zero em 378 rows ativas (R1 rebaixado para teórico), (d) decremento server-side observado funcionando em amostra pequena (2 pedidos PAID com size+color). Spec ajustado com SLOs explícitos, volume mínimo no piloto, rollback granular.
**Status:** Pronto para review final do user. Se aprovado, segue para `writing-plans`.
**Branch a criar:** `feat/nuvemshop-stock-sync` (a partir de `main`)

---

## Sumário Executivo

Hoje a integração Nuvemshop é **1-way one-shot**: produtos são importados da NS para o Modify uma única vez no momento do import. Depois disso não há sincronização. Estoque, preço, descrição: nada se atualiza. Resultado: oversell em ambas as plataformas.

Este design propõe **sincronização bidirecional de estoque** (somente `quantity` por variante), com **Modify como fonte da verdade** e Nuvemshop como espelho. Vendas em qualquer plataforma decrementam o estoque das duas; arquitetura baseada em eventos com fila de retry e prevenção de loops.

**Princípio fundamental adotado nesta revisão:** *Não tocar no fluxo de pagamento que está funcionando.* A auditoria do DB remoto revelou que o decremento de estoque **já é server-side** via trigger em `order_items` (verificado: `tgenabled='O'` em produção). Toda a arquitetura de sync se ancora nessa trigger existente — basta adicionar uma trigger nossa em `product_inventory AFTER UPDATE OF quantity` que enfileira o push pra NS. **O `mp-webhook` e o checkout não são modificados.**

**Resumo das validações empíricas (2026-05-02, queries no DB de produção):**
- `quantity < 0`: 0 rows → `CHECK (quantity >= 0)` aplicável sem refactor de dados.
- 4 triggers críticas com `tgenabled='O'` (ativas).
- 378 rows ativas com `quantity = available_quantity` em sincronia (drift teórico R1 não observado em prod).
- 2 pedidos PAID em 90d com size+color → 100% match em `product_inventory` (sem inventory órfão).
- 104 entries `adjustment` em `inventory_transactions` em 90d → trigger `audit_inventory_changes` está executando, decremento server-side está rodando (evidência indireta forte).
- EXPLAIN ANALYZE do JOIN da RLS: **1.298ms execution / 13.689ms planning** com index scan em `seller_profiles.user_id` (index `idx_seller_profiles_user_id` já existe).
- Tamanho atual do marketplace: 9 sellers, 2 integrações NS, 3 produtos mapeados, 392 inventory rows, 40 orders. Volume baixo — RLS sob carga real só validável quando crescer.
- Metadata completo das 10 funções de inventário capturado via `pg_get_functiondef` (cobre SECURITY DEFINER/INVOKER, search_path, comments). Owner = `postgres` em todas. Apenas a sobrecarga BUGADA antiga de `process_inventory_sale` tem `search_path=public` setado — irrelevante (será dropada no P4).

**Limitação importante de observabilidade (achado da auditoria):**
A tabela `stock_ledger` registra apenas movimentos via RPC `process_inventory_sale` (chamada manual em `use-inventory-management.ts`). O decremento automático via trigger `fn_decrement_stock_on_order_item` **não escreve em `stock_ledger`** — entra em `inventory_transactions` (legacy) como `transaction_type='adjustment'` via `audit_inventory_changes`. **Implicação:** dizer "audit já existe" é meia-verdade; para o sync NS, o `set_inventory_quantity` que escrevemos insere em `stock_ledger` explicitamente. Granularidade venda-vs-edição-manual no audit existente é limitada — não é problema do sync, é estado pré-existente.

---

## Decisões Consolidadas (aprovadas pelo user em 2026-05-01)

| # | Decisão | Detalhe |
|---|---------|---------|
| 1 | Push reflete só `quantity` | Não considera `reserved_quantity`. Aceita oversell residual durante janela de 15min de reserva (raro). |
| 2 | **Não modificar `mp-webhook`** | Decremento já é server-side via trigger `tg_decrement_stock_on_order_item` em `order_items AFTER INSERT`. Zero risco no fluxo de pagamento. |
| 3 | Direção: 2-way completo | Modify → NS (push) e NS → Modify (pull/reconcile). |
| 4 | Audit log fora de escopo | A tabela `stock_ledger` já existe e é populada pelas RPCs atuais. Nada a fazer. |
| 5 | Drift monitor: cron diário | Cron compara Modify vs NS para sellers com `sync_enabled=true` e gera alerta se discrepância > 5%. |
| 6 | UI "Reconectar variante" | Faz parte deste projeto (mínima viável: lista produtos `unmappable` + form de matching manual). |
| 7 | Modify é fonte da verdade | NS é espelho de saída. Edição manual no NS é ignorada (próximo sync sobrescreve). |
| 8 | Escopo: somente estoque | `quantity` por variante. Preço, descrição, status, imagens fora de escopo. |
| 9 | Refund: estado autoritativo via GET | Worker faz `GET /products/{prod_id}/variants/{var_id}` e seta no Modify (não calcula delta). |
| 10 | Branch dedicada + rollback files | Para cada migration há `.rollback.sql` pareado. Feature flag `seller_integrations.sync_enabled`. |

---

## Estado Real do Sistema (Verificado em 2026-05-01 via DB remoto + código)

### Fluxo de inventário no Modify (ponta-a-ponta)

```
1. CARRINHO (frontend)
   useProductInventory.reserveStock() → RPC reserve_inventory
     → INSERT stock_ledger (transaction_type='reservation', expires_at=now+15min)
     → UPDATE product_inventory SET reserved_quantity = reserved_quantity + N

2. CRON (a cada 1min)
   pg_cron job 'auto-cleanup-reservations' → expire_reservations()
     → encontra reservations com expires_at < now() sem 'expiration' pareado
     → UPDATE product_inventory SET reserved_quantity = GREATEST(0, reserved - N)
     → INSERT stock_ledger (transaction_type='expiration')

3. CHECKOUT → CRIAÇÃO DO PEDIDO (mp-process-payment edge function)
   INSERT INTO orders (status='PENDING_PAYMENT')
   INSERT INTO order_items (...)
     ↓
     TRIGGER tg_decrement_stock_on_order_item (AFTER INSERT em order_items)
       → fn_decrement_stock_on_order_item
         → UPDATE product_inventory
           SET quantity = GREATEST(0, quantity - NEW.quantity)
           WHERE product_id = NEW.product_id
             AND size_name = NEW.selected_size
             AND color_name = NEW.selected_color
             AND is_active = true
         ↓
         TRIGGER trigger_audit_inventory_changes (AFTER UPDATE em product_inventory)
           → audit_inventory_changes → log em stock_ledger
         TRIGGER trigger_sync_product_stock (AFTER UPDATE em product_inventory)
           → sync_product_stock → atualiza products.stock_quantity, is_in_stock

4. PAGAMENTO CONFIRMADO (mp-webhook)
   UPDATE orders SET payment_status='PAID', status='PAYMENT_CONFIRMED'
     ↓
     TRIGGERS em orders disparam:
       - notify-seller-payment-approved (HTTP) → notify-seller-new-sale edge function
       - orders_create_sale_events_trigger → cria analytics_events
       - trg_referral_commission_on_paid → comissão referral via pg_net
       - trg_order_sale_analytics → cria sale events
   *** Nenhuma toca em product_inventory.quantity ***
   *** Estoque já foi decrementado lá atrás na criação do pedido ***

5. CANCEL/REFUND
   UPDATE orders SET status='CANCELLED' (ou 'REFUNDED')
     ↓
     TRIGGER tg_restore_stock_on_order_cancel (AFTER UPDATE em orders)
       → fn_restore_stock_on_order_cancel
         → UPDATE product_inventory SET quantity = quantity + oi.quantity
           FROM order_items oi WHERE oi.order_id = NEW.id ...

6. EXPIRAÇÃO DE PEDIDOS PENDING (cron diário)
   pg_cron job 'delete-pending-orders-daily' → delete_pending_orders_older_than_2_days()
     → DELETE FROM orders WHERE status='PENDING_PAYMENT' AND created_at < now()-2 days
     → CASCADE deleta order_items
     *** ATENÇÃO: NÃO HÁ TRIGGER que repõe estoque quando order_items é DELETED via CASCADE ***
     *** Possível bug pré-existente (ver § Riscos Identificados) ***
```

### Triggers existentes em produção

| Tabela | Trigger | Função | Quando dispara |
|--------|---------|--------|----------------|
| `order_items` | `tg_decrement_stock_on_order_item` | `fn_decrement_stock_on_order_item` | AFTER INSERT — decrementa `product_inventory.quantity` |
| `orders` | `tg_restore_stock_on_order_cancel` | `fn_restore_stock_on_order_cancel` | AFTER UPDATE — repõe estoque em CANCELLED/REFUNDED |
| `orders` | `notify-seller-payment-approved` | HTTP request | AFTER UPDATE — notifica seller via edge function |
| `orders` | `orders_create_sale_events_trigger` | `trigger_create_sale_events` | AFTER UPDATE — cria sale events em PAID+CONFIRMED |
| `orders` | `set_order_number` | `generate_order_number` | BEFORE INSERT — gera order_number |
| `orders` | `trg_order_sale_analytics` | `create_sale_analytics_event` | AFTER UPDATE WHEN status changes — analytics |
| `orders` | `trg_referral_commission_on_paid` | `trigger_referral_commission` | AFTER UPDATE — pg_net call para edge function de comissão |
| `product_inventory` | `trigger_audit_inventory_changes` | `audit_inventory_changes` | AFTER INSERT/UPDATE — log em `stock_ledger` |
| `product_inventory` | `trigger_sync_product_stock` | `sync_product_stock` | AFTER INSERT/UPDATE/DELETE — atualiza `products.stock_quantity` |

### RPCs e funções de inventário existentes

| Função | Versão | Descrição |
|--------|--------|-----------|
| `process_inventory_sale(product_id, size_id, color_id, quantity, order_id, user_id, client_request_id)` | Atual | Versão usada por `use-inventory-management.ts:225`. Retorna JSON. Idempotência via client_request_id. Audit em `stock_ledger`. |
| `process_inventory_sale(p_product_id, p_variant_id, p_quantity)` | **Antiga (BUG)** | Referencia `sold_quantity` que não existe no schema atual. Provavelmente quebra se chamada. Sobrecarga não usada. |
| `reserve_inventory(client_request_id, color_id, expires_in_minutes, product_id, quantity, size_id, user_id)` | Atual | Reserva 15min, idempotência, log em `stock_ledger`. |
| `check_availability(p_product_id, p_size_id, p_color_id, p_quantity)` | Atual | Retorna JSON `{isAvailable, availableQuantity, reason}`. Usa `available_quantity` real. |
| `check_and_disable_inventory(product_id, size_id, color_id)` | Atual | Desabilita inventory rows quando `available_quantity <= 0`. Cascateia: combinação → tamanho → cor → produto inteiro. |
| `log_inventory_transaction(...)` | Duas sobrecargas | Loga em `inventory_transactions` (legacy). |
| `expire_reservations()` | Atual | Chamada por cron a cada 1min. Libera reservas expiradas. |
| `fn_decrement_stock_on_order_item()` | Atual | Trigger function — decremento server-side em criação de pedido. |
| `fn_restore_stock_on_order_cancel()` | Atual | Trigger function — repõe estoque em cancel/refund. |
| `audit_inventory_changes()` | Atual | Trigger function — audit em `stock_ledger`. |
| `sync_product_stock()` | Atual | Trigger function — sincroniza `products.stock_quantity`. |

### Schema real de `product_inventory`

```
id                          uuid     NOT NULL  default gen_random_uuid()
product_id                  uuid     NOT NULL
size_table_id               uuid     NULL
subcategory_size_table_id   uuid     NULL
size_name                   varchar  NULL
standard_color_id           uuid     NULL
seller_custom_color_id      uuid     NULL
color_name                  varchar  NULL
quantity                    int      NOT NULL  default 0
reserved_quantity           int      NULL      default 0
available_quantity          int      NULL                                ← coluna REAL, não computed
is_active                   boolean  NULL      default true
created_at                  timestamptz NULL   default now()
updated_at                  timestamptz NULL   default now()
```

### Schema real de `stock_ledger` (audit log existente)

```
id                       uuid
product_id               uuid
inventory_id             uuid
transaction_type         varchar    -- 'sale', 'reservation', 'expiration', etc
quantity_change          int
previous_quantity        int
new_quantity             int
client_request_id        uuid       -- idempotência
reservation_expires_at   timestamp
order_id                 uuid
user_id                  uuid
reason                   varchar
created_at               timestamptz
updated_at               timestamptz
```

### Cron jobs existentes (relevantes ao escopo)

- `auto-cleanup-reservations` — `* * * * *` — chama `expire_reservations()`. Libera reservas expiradas a cada 1min.
- `delete-pending-orders-daily` — `0 3 * * *` — chama `delete_pending_orders_older_than_2_days()`. Deleta orders pending há +2 dias com CASCADE em order_items. **Não repõe estoque** (ver § Riscos Identificados).
- `auto-cleanup-expiration-records` — `*/30 * * * *` — limpa registros antigos.

### Integração Nuvemshop existente

**Edge functions** (`supabase/functions/`):
- `nuvemshop-oauth-start` — inicia OAuth.
- `nuvemshop-oauth-callback` — recebe code, troca por token, criptografa, salva.
- `nuvemshop-fetch-products` — `GET /v1/{store_id}/products`. **Captura `variant.id`** em `index.ts:152` ✓.
- `nuvemshop-import-products` — importa em batch. **Descarta `variant.id`** na interface `ImportProduct` em `index.ts:86-105` (oportunidade).

**Tabelas** (em `supabase/migrations/20260325100000_nuvemshop_integration.sql`):
- `seller_integrations` — token criptografado, único por `(seller_id, platform)`.
- `nuvemshop_product_map` — mapeia `nuvemshop_product_id` → `modify_product_id`.
- `pending_oauth_states` — TTL 10min.

**RPC versionada:**
- `import_nuvemshop_product` (em `20260330000000_fix_import_nuvemshop_status_cast.sql`).

**UI seller**: `src/components/nuvemshop/NuvemshopImportFlow.tsx` (6 steps confirmados em `:61` — `loading | select | enrich | review | quality | importing`).

### O que o seller preenche manualmente no import
- `colorMappings`: `Record<string, { modify_color_id: uuid; hex: string }>`. **Aplicado em-memória e descartado.**
- `sizeMappings`: `Record<string, string>` (raw → mapped). **Aplicado em-memória e descartado.**
- `enrichment`: gender, category_id, subcategory_id.
- `quality` (opcional): fabric, finishing, performance, construction, grammage.

**Importante para backfill:** `product_inventory.color_name` armazena raw NS sempre. `size_name` armazena mapeado quando há mapping. Para 100% de cobertura no backfill, persistir raw values em `nuvemshop_variant_map` no momento do import (pré-requisito P3 abaixo).

---

## API Nuvemshop — Fatos Oficiais (verificados em docs 2026-05-01)

Fontes: `tiendanube.github.io/api-documentation/*`.

### Webhooks
- **Registro:** `POST /v1/{store_id}/webhooks` body `{ "event": "order/paid", "url": "..." }`. URL deve ser HTTPS, sem localhost.
- **Eventos relevantes (nomes EXATOS):**
  - `order/created`, `order/paid`, `order/updated`, `order/cancelled` (2 L's), `order/voided`
  - `app/uninstalled` ← invalida token
  - **`order/refunded` NÃO existe.** Refund detectado via `order/updated` + `payment_status = refunded` ou `partially_refunded`.
- **Payload mínimo:** `{ store_id, event, id }`. Para detalhes, fazer `GET /orders/{id}`.
- **HMAC:** header `x-linkedstore-hmac-sha256`, algoritmo SHA256, chave = `client_secret` da app, sobre o **raw body**.
- **Timeout de resposta:** **3 segundos** para 2XX.
- **Retry NS:** até 18 tentativas em 48h, backoff exponencial multiplicador 1.4.
- **Idempotência:** "responsabilidade da app" — duplicatas e fora de ordem são possíveis.

### API de produtos / variantes
- **`variant.stock` está deprecado** em favor de `inventory_levels[]` (multi-location). Backward compat existe.
- **Endpoint update individual:** `PUT /v1/{store_id}/products/{prod_id}/variants/{var_id}` body `{ inventory_levels: [{ location_id, stock }] }`.
- **Bulk:** `PATCH /v1/{store_id}/products/stock-price` aceita até **50 variants cross-product** numa chamada.
- **Estoque infinito:** `stock = ""` (string vazia). Tratar como ilimitado (não decrementar Modify se NS está infinito; não fazer push se Modify quer setar valor).
- **Produtos sem variantes:** NS cria "virtual variant" automaticamente.

### Rate-limit
- **Algoritmo:** Leaky Bucket. Bucket: 40. Leak: **2 req/s sustentado**.
- **Plano Next/Evolution:** multiplicador **10x** (bucket 400, leak 20/s).
- **Escopo:** por loja + app combinados.
- **Headers:** `x-rate-limit-limit`, `x-rate-limit-remaining`, `x-rate-limit-reset` (em **milissegundos** até esvaziar).
- **Estouro:** 429 sem `Retry-After`. Usar `x-rate-limit-reset`.
- **402 Payment Required:** se loja não pagou recurring price da app, todas as chamadas e webhooks param.

### OAuth
- **Access token sem expiração.** Só invalida se: (a) novo token gerado pra mesma loja, ou (b) `app/uninstalled`.
- **Sem refresh token.**
- **Authorization code:** validade 5min.
- **`client_secret`:** mesma chave usada para HMAC dos webhooks.

### Decremento na NS
- Pedidos da storefront pública usam `inventory_behaviour: claim` por default → **NS decrementa em `order/created`**.
- `POST /orders/{id}/cancel` body `{ restock: true }` (default) → NS **repõe estoque automaticamente**.
- Refunds: doc é silenciosa sobre reposição. **Reconciliar via GET na variant após o evento.**

---

## Pré-requisitos de Versionamento (BLOQUEIA implementação do sync)

Estas tarefas precisam concluir **antes** das migrations de sync.

### P1. Versionar funções e triggers de inventário existentes
- Criar migration `XXXX01_inventory_functions_snapshot.sql` com `CREATE OR REPLACE FUNCTION` para todas as funções abaixo, refletindo a definição **exata** atual no DB remoto:
  - `process_inventory_sale` (versão atual com 7 args — a outra sobrecarga BUG é tratada em P4)
  - `reserve_inventory`
  - `expire_reservations`
  - `check_availability`
  - `check_and_disable_inventory`
  - `log_inventory_transaction` (ambas sobrecargas)
  - `fn_decrement_stock_on_order_item`
  - `fn_restore_stock_on_order_cancel`
  - `audit_inventory_changes`
  - `sync_product_stock`
- Migration separada `XXXX02_inventory_triggers_snapshot.sql` para os triggers em `order_items`, `orders`, `product_inventory`.
- **Não muda comportamento.** Apenas versiona pra que o sync de NS possa modificar/referenciar com segurança.
- Estratégia: `pg_dump --schema-only --section=post-data --include-schema=public` filtrando só os objetos relevantes; revisar manualmente; commitar.

### P2. Adicionar `CHECK (quantity >= 0)` em `product_inventory`
- `fn_decrement_stock_on_order_item` já usa `GREATEST(0, ...)` (defesa local). Esta CHECK é defesa em profundidade caso algum código futuro tente UPDATE direto.
- Migration `XXXX03_inventory_quantity_check.sql`.

### P3. Persistir raw values NS no momento do import
- Modificar interface `ImportProduct.variants` em `nuvemshop-import-products` para incluir `id`, `raw_color_value`, `raw_size_value`.
- Modificar RPC `import_nuvemshop_product` para aceitar e propagar.
- Adicionar essas colunas em `nuvemshop_variant_map` (tabela nova — ver § Modelo de Dados).
- **Custo:** zero. Os dados já existem no fluxo, só não são propagados.

### P4. Remover sobrecarga antiga BUGADA de `process_inventory_sale` (opcional mas recomendado)
- A versão antiga `(p_product_id, p_variant_id, p_quantity)` referencia coluna `sold_quantity` que **não existe** no schema atual. Está morta. Mas como Postgres permite chamar por argname, é teoricamente possível alguém invocar e quebrar.
- Migration `XXXX04_drop_dead_process_inventory_sale.sql`: `DROP FUNCTION process_inventory_sale(uuid, uuid, integer);`
- Antes de aplicar, grep no código + edge functions confirma que ninguém usa essa assinatura. (Já confirmado: ambos call sites usam a versão de 7 args.)

---

## Arquitetura

### Princípio central
Modify é fonte da verdade. NS é espelho de saída. Quatro tipos de evento mexem em `product_inventory.quantity`:

1. **Venda no Modify** (`order_items AFTER INSERT`) → `fn_decrement_stock_on_order_item` decrementa (já existe). **Nossa nova trigger em `product_inventory AFTER UPDATE OF quantity` enfileira push pra NS.**
2. **Cancel/Refund no Modify** (`orders AFTER UPDATE` para CANCELLED/REFUNDED) → `fn_restore_stock_on_order_cancel` repõe (já existe). **Nossa trigger enfileira push (incremento).**
3. **Edição manual no Modify** (UI seller, RPC `process_inventory_sale` ou UPDATE direto) → mesmo trigger nosso → push.
4. **Venda na NS** (webhook `order/paid`) → worker faz `process_inventory_sale` no Modify com `SET LOCAL nuvemshop.suppress_trigger = true` para evitar loop.

### Diagrama — venda no Modify (sem mexer no fluxo de pagamento)
```
[FLUXO EXISTENTE — não tocar]
mp-process-payment edge function
  └─ INSERT orders(status='PENDING_PAYMENT')
  └─ INSERT order_items
        └─ TRIGGER tg_decrement_stock_on_order_item (já existe)
              └─ fn_decrement_stock_on_order_item
                    └─ UPDATE product_inventory SET quantity = GREATEST(0, quantity - N)

[NOVO — adição não-invasiva]
                          └─ TRIGGER trg_enqueue_ns_push (NOVA, AFTER UPDATE OF quantity)
                                └─ enqueue_ns_push_job
                                      └─ INSERT nuvemshop_sync_queue (push_stock_to_ns)

[BACKGROUND — worker]
nuvemshop-sync-worker (cron 1min)
  └─ SELECT FOR UPDATE SKIP LOCKED 50 jobs
  └─ batch jobs do mesmo seller via PATCH /products/stock-price
  └─ UPDATE nuvemshop_variant_map.last_synced_quantity
  └─ marca jobs completed
```

### Diagrama — venda na NS
```
NS dispara order/paid webhook
  └─ nuvemshop-webhook
        ├─ valida HMAC (header x-linkedstore-hmac-sha256, raw body, client_secret)
        ├─ INSERT nuvemshop_processed_events ON CONFLICT DO NOTHING
        ├─ se duplicate → return 200
        ├─ resolve integration_id pelo store_id
        ├─ enfileira pull_stock_from_ns
        └─ retorna 200 (< 3s, exigência da NS)
nuvemshop-sync-worker
  ├─ GET /orders/{id} (lê items vendidos)
  ├─ FOR EACH item:
  │     └─ SET LOCAL nuvemshop.suppress_trigger = true
  │     └─ process_inventory_sale RPC (decrementa Modify)
  │     └─ trigger NÃO dispara (suppress_trigger ativa)
  └─ marca job completed
```

### Diagrama — cancel/refund na NS
```
NS dispara order/cancelled OU order/updated (payment_status=refunded/partially_refunded)
  └─ nuvemshop-webhook (idempotência, enfileira reconcile)
nuvemshop-sync-worker
  ├─ GET /orders/{id} (compara com snapshot anterior em nuvemshop_order_snapshots)
  ├─ identifica items afetados
  ├─ FOR EACH item:
  │     └─ GET /products/{prod_id}/variants/{var_id} (estado autoritativo)
  │     └─ SET LOCAL nuvemshop.suppress_trigger = true
  │     └─ set_inventory_quantity RPC (NOVA — set, não delta)
  └─ marca job completed
```

### Prevenção de loop infinito (defesa em profundidade)
1. **Coluna `last_synced_quantity` em `nuvemshop_variant_map`** — trigger só enfileira push se `NEW.quantity != last_synced_quantity` (verificação via JOIN no trigger).
2. **Session flag `nuvemshop.suppress_trigger`** — worker do pull/reconcile seta `SET LOCAL nuvemshop.suppress_trigger = true` antes do UPDATE.
3. **Feature flag `seller_integrations.sync_enabled`** — gating por integração para rollout gradual.

---

## Modelo de Dados

### Tabelas novas

```sql
-- 1. Mapping NS variant ↔ Modify inventory row + raw values + estado de sync
CREATE TABLE nuvemshop_variant_map (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_map_id uuid NOT NULL REFERENCES nuvemshop_product_map(id) ON DELETE CASCADE,
  modify_inventory_id uuid NOT NULL REFERENCES product_inventory(id) ON DELETE CASCADE,
  nuvemshop_variant_id bigint NOT NULL,
  -- Raw values capturados no momento do import — backfill heurístico
  raw_color_value text,
  raw_size_value text,
  -- Estoque infinito NS (stock="") → não sincronizar
  is_unlimited_stock boolean NOT NULL DEFAULT false,
  -- Última quantidade vista em sync bem-sucedido (anti-loop)
  last_synced_quantity int,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_product_map_ns_variant UNIQUE (product_map_id, nuvemshop_variant_id),
  CONSTRAINT uq_modify_inventory UNIQUE (modify_inventory_id)
);
CREATE INDEX idx_ns_variant_map_inventory ON nuvemshop_variant_map(modify_inventory_id);

-- 2. Fila de sincronização
CREATE TABLE nuvemshop_sync_queue (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  integration_id uuid NOT NULL REFERENCES seller_integrations(id) ON DELETE CASCADE,
  job_type text NOT NULL CHECK (job_type IN (
    'push_stock_to_ns',
    'pull_stock_from_ns',
    'reconcile_stock_from_ns',
    'backfill_then_push'
  )),
  payload jsonb NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','processing','completed','failed')),
  attempts int NOT NULL DEFAULT 0,
  max_attempts int NOT NULL DEFAULT 5,
  next_attempt_at timestamptz NOT NULL DEFAULT now(),
  last_error text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz
);
CREATE INDEX idx_ns_queue_pending ON nuvemshop_sync_queue(status, next_attempt_at) WHERE status = 'pending';
CREATE INDEX idx_ns_queue_integration ON nuvemshop_sync_queue(integration_id, status);

-- 3. Ledger de eventos NS processados (idempotência)
CREATE TABLE nuvemshop_processed_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  integration_id uuid NOT NULL REFERENCES seller_integrations(id) ON DELETE CASCADE,
  event_type text NOT NULL,
  resource_id bigint NOT NULL,
  occurred_at timestamptz,
  processed_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_integration_event_resource UNIQUE (integration_id, event_type, resource_id, occurred_at)
);
CREATE INDEX idx_ns_processed_events_integration ON nuvemshop_processed_events(integration_id, processed_at DESC);

-- 4. Snapshot de pedidos NS (diff em order/updated → detectar refund parcial)
CREATE TABLE nuvemshop_order_snapshots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  integration_id uuid NOT NULL REFERENCES seller_integrations(id) ON DELETE CASCADE,
  nuvemshop_order_id bigint NOT NULL,
  payment_status text,
  items_snapshot jsonb,    -- array com {variant_id, quantity, refunded_quantity}
  last_synced_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_integration_order UNIQUE (integration_id, nuvemshop_order_id)
);

-- 5. Estado de rate-limit por integração (cache server-side)
CREATE TABLE nuvemshop_rate_limit_state (
  integration_id uuid PRIMARY KEY REFERENCES seller_integrations(id) ON DELETE CASCADE,
  remaining int,
  reset_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now()
);
```

### Colunas novas

```sql
-- Feature flag para rollout gradual (granularidade por integração)
ALTER TABLE seller_integrations ADD COLUMN sync_enabled boolean NOT NULL DEFAULT false;

-- Status de sync por produto (marca produtos que falharam backfill)
ALTER TABLE nuvemshop_product_map ADD COLUMN sync_status text NOT NULL DEFAULT 'ok'
  CHECK (sync_status IN ('ok','unmappable','disabled'));

-- ATENÇÃO: NÃO adicionar last_synced_quantity em product_inventory
-- O spec original sugeria isso. Mas product_inventory já tem 4 triggers e schema crítico
-- compartilhado com fluxos de pagamento. Manter o estado em nuvemshop_variant_map
-- (1:1 com inventory row para produtos NS) é menos invasivo e melhor escopado.
```

### CHECK constraint pré-requisito P2
```sql
ALTER TABLE product_inventory ADD CONSTRAINT chk_quantity_non_negative CHECK (quantity >= 0);
```

### RPC nova `set_inventory_quantity` (para reconcile)
```sql
CREATE OR REPLACE FUNCTION set_inventory_quantity(
  p_inventory_id uuid,
  p_new_quantity int,
  p_reason text DEFAULT 'ns_reconcile'
) RETURNS void AS $$
DECLARE
  v_previous int;
BEGIN
  SELECT quantity INTO v_previous FROM product_inventory WHERE id = p_inventory_id FOR UPDATE;
  IF v_previous IS NULL THEN
    RAISE EXCEPTION 'Inventory % not found', p_inventory_id;
  END IF;

  -- Set sem calcular delta. Trigger trg_enqueue_ns_push é suprimida na sessão do worker.
  UPDATE product_inventory
  SET quantity = p_new_quantity,
      updated_at = now()
  WHERE id = p_inventory_id;

  -- Audit em stock_ledger
  INSERT INTO stock_ledger (
    product_id, inventory_id, transaction_type,
    quantity_change, previous_quantity, new_quantity,
    reason
  )
  SELECT
    pi.product_id, pi.id, 'reconcile',
    p_new_quantity - v_previous, v_previous, p_new_quantity,
    p_reason
  FROM product_inventory pi
  WHERE pi.id = p_inventory_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
```

### Modificação no RPC `import_nuvemshop_product`
- Aceitar campos novos em cada item de `p_inventory`: `nuvemshop_variant_id`, `raw_color_value`, `raw_size_value`.
- Após `INSERT INTO product_inventory ... RETURNING id`, fazer `INSERT INTO nuvemshop_variant_map`.
- Backwards compat: se campo ausente, `NULL` — variant_map fica sem mapping (cai no backfill heurístico depois).

### RLS Policies das tabelas novas

```sql
-- Princípio: cada seller acessa só os dados da sua integração. service_role bypassa (edge functions).

ALTER TABLE nuvemshop_variant_map ENABLE ROW LEVEL SECURITY;
ALTER TABLE nuvemshop_sync_queue ENABLE ROW LEVEL SECURITY;
ALTER TABLE nuvemshop_processed_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE nuvemshop_order_snapshots ENABLE ROW LEVEL SECURITY;
ALTER TABLE nuvemshop_rate_limit_state ENABLE ROW LEVEL SECURITY;

CREATE POLICY "seller reads own variant_map"
ON nuvemshop_variant_map FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM nuvemshop_product_map pm
    JOIN seller_integrations si ON si.id = pm.integration_id
    JOIN seller_profiles sp ON sp.id = si.seller_id
    WHERE pm.id = nuvemshop_variant_map.product_map_id
      AND sp.user_id = auth.uid()
  )
);

CREATE POLICY "seller reads own sync_queue"
ON nuvemshop_sync_queue FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM seller_integrations si
    JOIN seller_profiles sp ON sp.id = si.seller_id
    WHERE si.id = nuvemshop_sync_queue.integration_id
      AND sp.user_id = auth.uid()
  )
);

-- Mesmo padrão para nuvemshop_processed_events, nuvemshop_order_snapshots,
-- nuvemshop_rate_limit_state.
-- INSERT/UPDATE/DELETE: nenhuma policy para authenticated. service_role bypassa para edge functions.
-- "Tentar de novo" no painel: edge function dedicada com service_role que valida ownership e UPDATE.
```

---

## Edge Functions (Detalhamento)

### Modificações em existentes

**`nuvemshop-import-products`** (modificar — pré-requisito P3)
- Adicionar `id: number` na interface `ImportProduct.variants` (já vem do fetch, só não é propagado).
- Capturar `raw_color_value` e `raw_size_value` ANTES de aplicar mappings.
- Capturar `is_unlimited_stock = (variant.stock === "")`.
- Passar tudo no payload da RPC `import_nuvemshop_product`.

**`import_nuvemshop_product` RPC** (modificar — pré-requisito P3)
- Aceitar e gravar os novos campos em `nuvemshop_variant_map`.

**`nuvemshop-oauth-callback`** (modificar — após pré-requisitos)
- Após salvar token com sucesso, registrar webhooks na NS via `POST /v1/{store_id}/webhooks` para os eventos:
  - `order/paid`
  - `order/updated`
  - `order/cancelled`
  - `order/voided`
  - `app/uninstalled`
- URL = `${SUPABASE_URL}/functions/v1/nuvemshop-webhook`.
- Idempotente: antes de POST, faz `GET /webhooks` e cria só os ausentes.
- **Failure handling:** se algum webhook falhar registro, marca `seller_integrations.sync_enabled=false` e propaga erro pro user (UI mostra reconnect).

### Novas

**`nuvemshop-webhook`**
- Endpoint público sem auth.
- Lê **raw body** (`await req.text()`) ANTES de JSON.parse — necessário para HMAC válido.
- Valida `x-linkedstore-hmac-sha256` com `client_secret` da app (env `NUVEMSHOP_CLIENT_SECRET`).
- Aceita: `order/paid`, `order/updated`, `order/cancelled`, `order/voided`, `app/uninstalled`.
- **Resposta < 3s** (NS timeout). Toda lógica pesada vai para fila.
- Idempotência: `INSERT INTO nuvemshop_processed_events ... ON CONFLICT DO NOTHING`. Zero rows = duplicado, retorna 200.
- Resolve `integration_id` pelo `store_id` do payload.
- **`app/uninstalled`** → `UPDATE seller_integrations SET is_active=false, sync_enabled=false`.
- **`order/paid`** → enfileira `pull_stock_from_ns`.
- **`order/cancelled`** → enfileira `reconcile_stock_from_ns`.
- **`order/updated`** → enfileira `reconcile_stock_from_ns`.
- **`order/voided`** → enfileira `reconcile_stock_from_ns`.
- Retorna 200.

**`nuvemshop-sync-worker`**
- Invocada por `pg_cron` a cada 1 min (consistência com cron jobs existentes — todos usam pg_cron).
- **Concurrency-safe:** usar `SELECT ... FOR UPDATE SKIP LOCKED LIMIT N` para pegar jobs:
  ```sql
  WITH next_jobs AS (
    SELECT id FROM nuvemshop_sync_queue
    WHERE status = 'pending' AND next_attempt_at <= now()
    ORDER BY next_attempt_at
    LIMIT 50
    FOR UPDATE SKIP LOCKED
  )
  UPDATE nuvemshop_sync_queue
  SET status='processing', updated_at=now()
  WHERE id IN (SELECT id FROM next_jobs)
  RETURNING *;
  ```
- **Batching para `push_stock_to_ns`:** agrupa jobs do mesmo `integration_id` e usa `PATCH /products/stock-price` (até 50 variants/chamada — economiza muito do bucket de 40).
- **Rate-limit por integration_id:** consulta `nuvemshop_rate_limit_state` antes de cada call. Se `remaining < 5` e `reset_at > now()`, devolve job para `pending` com `next_attempt_at = reset_at`.
- **Backoff em erro:** 1m, 5m, 15m, 1h, 6h.
- **Tratamento de `is_unlimited_stock=true`:** pula push (NS infinito não-aplicável).
- Atualiza `last_synced_quantity` em `nuvemshop_variant_map` após push bem-sucedido.

**`nuvemshop-backfill-variants`**
- Lazy via worker (job_type `backfill_then_push`), ou via UI "Reconectar produto".
- `GET /v1/{store_id}/products/{ns_product_id}`.
- Match heurístico (em ordem):
  1. Match exato `nsColor + nsSize` contra `(color_name, size_name)` em `product_inventory`.
  2. Match exato só `color_name` (size pode ter sido mapeado).
  3. Match case-insensitive de ambos.
- Insere em `nuvemshop_variant_map` com raw values do NS.
- Mismatch → `nuvemshop_product_map.sync_status = 'unmappable'`.

**`nuvemshop-stale-job-recovery`**
- Cron a cada 10 min.
- `UPDATE nuvemshop_sync_queue SET status='pending' WHERE status='processing' AND updated_at < now() - interval '5 minutes'`.

**`nuvemshop-drift-monitor`** (NOVO — decisão #5)
- Cron diário (`0 4 * * *`).
- Para cada integração com `sync_enabled=true`:
  1. Pega N variantes aleatórias (até 20) de `nuvemshop_variant_map`.
  2. `GET /products/{prod_id}/variants/{var_id}` para cada.
  3. Compara `inventory_levels.stock` (NS) vs `product_inventory.quantity` (Modify).
  4. Se discrepância > 5% das variantes amostradas → INSERT em `nuvemshop_drift_alerts` (tabela nova) e email admin.

**`nuvemshop-retry-job`** (NOVO — para botão "Tentar de novo" no painel)
- Edge function service_role.
- Valida ownership do seller (`auth.uid() = sp.user_id`).
- `UPDATE nuvemshop_sync_queue SET status='pending', attempts=0, next_attempt_at=now() WHERE id = $1`.

### Trigger DB nova

```sql
CREATE OR REPLACE FUNCTION enqueue_ns_push_job() RETURNS TRIGGER AS $$
DECLARE
  v_integration_id uuid;
  v_existing_job_id uuid;
  v_sync_enabled boolean;
  v_variant_map_id uuid;
  v_last_synced int;
  v_is_unlimited boolean;
BEGIN
  -- Resolve via variant_map (caso comum: produto NS importado pós-deploy)
  SELECT vm.id, pm.integration_id, vm.last_synced_quantity, vm.is_unlimited_stock
  INTO v_variant_map_id, v_integration_id, v_last_synced, v_is_unlimited
  FROM nuvemshop_variant_map vm
  JOIN nuvemshop_product_map pm ON pm.id = vm.product_map_id
  WHERE vm.modify_inventory_id = NEW.id;

  IF v_integration_id IS NULL THEN
    -- Tenta achar por product_map (produto NS antigo, sem variant_map)
    SELECT pm.integration_id INTO v_integration_id
    FROM nuvemshop_product_map pm
    JOIN product_inventory pi ON pi.product_id = pm.modify_product_id
    WHERE pi.id = NEW.id
    LIMIT 1;

    IF v_integration_id IS NULL THEN
      RETURN NEW;  -- Não é produto NS, ignora
    END IF;

    -- Verifica feature flag
    SELECT sync_enabled INTO v_sync_enabled FROM seller_integrations WHERE id = v_integration_id;
    IF NOT COALESCE(v_sync_enabled, false) THEN
      RETURN NEW;
    END IF;

    -- É produto NS antigo: enfileira backfill_then_push
    INSERT INTO nuvemshop_sync_queue (integration_id, job_type, payload)
    VALUES (v_integration_id, 'backfill_then_push',
            jsonb_build_object('inventory_id', NEW.id, 'product_id', NEW.product_id));
    RETURN NEW;
  END IF;

  -- Verifica feature flag
  SELECT sync_enabled INTO v_sync_enabled FROM seller_integrations WHERE id = v_integration_id;
  IF NOT COALESCE(v_sync_enabled, false) THEN
    RETURN NEW;
  END IF;

  -- Estoque infinito NS → skip push
  IF v_is_unlimited THEN
    RETURN NEW;
  END IF;

  -- Anti-loop: se quantity == last_synced_quantity, não enfileirar (worker já foi)
  IF NEW.quantity IS NOT DISTINCT FROM v_last_synced THEN
    RETURN NEW;
  END IF;

  -- Deduplicação: já existe job pending?
  SELECT id INTO v_existing_job_id
  FROM nuvemshop_sync_queue
  WHERE integration_id = v_integration_id
    AND job_type = 'push_stock_to_ns'
    AND status = 'pending'
    AND payload->>'variant_map_id' = v_variant_map_id::text
  LIMIT 1;

  IF v_existing_job_id IS NOT NULL THEN
    UPDATE nuvemshop_sync_queue
    SET next_attempt_at = now(), updated_at = now()
    WHERE id = v_existing_job_id;
  ELSE
    INSERT INTO nuvemshop_sync_queue (integration_id, job_type, payload)
    VALUES (v_integration_id, 'push_stock_to_ns',
            jsonb_build_object('variant_map_id', v_variant_map_id, 'inventory_id', NEW.id));
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER trg_enqueue_ns_push
AFTER UPDATE OF quantity ON product_inventory
FOR EACH ROW
WHEN (
  current_setting('nuvemshop.suppress_trigger', true) IS DISTINCT FROM 'true'
  AND OLD.quantity IS DISTINCT FROM NEW.quantity
)
EXECUTE FUNCTION enqueue_ns_push_job();
```

**Crítico:** o WHEN clause **NÃO** pode incluir `NEW.quantity != last_synced_quantity` (é coluna em outra tabela, requer query). Por isso a checagem de loop fica dentro da função. WHEN clause só evita disparos quando suppress está ativo ou quantity não mudou.

---

## Tratamento de Erros e Edge Cases

| Cenário | Tratamento |
|---|---|
| Token NS expirou (401) | `seller_integrations.is_active = false`. Jobs pending → `failed` com `last_error = 'token_expired'`. Painel mostra CTA "Reconectar Nuvemshop". |
| `app/uninstalled` recebido | `UPDATE seller_integrations SET is_active=false, sync_enabled=false`. Cancela jobs pending. |
| Rate limit 429 | Worker lê `x-rate-limit-reset` (ms), aborta processamento dessa integração até reset. Outras integrações continuam (rate limit é por loja). |
| 402 Payment Required | App não pago. `is_active=false`, alerta admin, jobs pending → `failed`. |
| NS API 5xx ou rede | Backoff 1m, 5m, 15m, 1h, 6h. Após 5 tentativas → `failed`. |
| Produto deletado na NS (404) | Job → `failed` com `last_error = 'ns_product_not_found'`. UI sugere remapear ou desconectar. |
| Variante deletada na NS | `last_error = 'ns_variant_not_found'`. |
| HMAC inválido no webhook | Retorna 401, log para audit. |
| Backfill: variante não casa | `nuvemshop_product_map.sync_status = 'unmappable'`. UI lista produto em "Precisam reconexão manual". |
| Estoque tentando ir negativo | `chk_quantity_non_negative` impede no DB. `fn_decrement_stock_on_order_item` já usa `GREATEST(0, ...)`. Worker detecta erro → `failed`. |
| Worker crasha mid-flight | `nuvemshop-stale-job-recovery` (10min) reseta processing antigos para `pending`. Worker é idempotente (lê estado atual do DB). |
| Webhook NS duplicado | `ON CONFLICT DO NOTHING` no ledger filtra. |
| Pedido NS com `inventory_behaviour=bypass` | Não decrementa NS. Worker decrementa Modify. NS continua "alta" — push subsequente reconcilia. |
| Estoque infinito NS (`stock=""`) | `is_unlimited_stock=true` na variant_map. Push: skip. Pull: skip. |
| Refund parcial | `order/updated` → reconcile via GET. Worker compara snapshot, identifica items afetados, set autoritativo. |
| Webhook fora de ordem | Reconcile sempre lê estado atual da NS. Não importa ordem. Idempotente. |
| Cron `delete_pending_orders_older_than_2_days` deleta order_items via CASCADE | **Bug pré-existente — ver § Riscos Identificados.** Estoque NÃO é reposto neste caminho. Não introduzimos esse bug; apenas observamos e propomos fix opcional. |

### Fora de escopo desta versão
- Sync de produtos novos criados direto na NS (Modify é fonte da verdade).
- Reconciliação periódica completa (drift monitor amostral cobre).
- Audit log granular de movimentos (já existe em `stock_ledger`).
- Suporte a múltiplas integrações NS por seller.
- Sync de preço, descrição, imagens, status.

---

## Observabilidade

### Painel do seller — `src/pages/seller/integrations/nuvemshop-sync.tsx` (NOVO)
- Toggle `sync_enabled` (ativar/desativar sync para esta integração).
- Badge: "X jobs pendentes", "Y jobs falhados", último sync.
- Lista de jobs `failed` com botão "Tentar de novo" (chama `nuvemshop-retry-job` edge function).
- Lista de produtos `unmappable` com botão "Reconectar variante" (modal de matching manual).
- Status do drift monitor (última verificação).

### UI "Reconectar variante" (decisão #6)
- Modal/página com:
  - Esquerda: variantes da NS (cor + tamanho raw + stock atual). Buscadas via `GET /products/{id}` em tempo real.
  - Direita: rows de `product_inventory` do produto (cor + tamanho + quantity).
  - Drag-and-drop ou select linha-a-linha.
  - Botão "Salvar mapeamento" → edge function `nuvemshop-save-variant-mapping`:
    - Valida ownership.
    - INSERT em `nuvemshop_variant_map` com `raw_color_value`/`raw_size_value` da NS.
    - UPDATE `nuvemshop_product_map.sync_status = 'ok'`.

### Logs estruturados em todas as edge functions
```ts
console.log(JSON.stringify({ event, integration_id, job_id, ts: Date.now(), ...detalhes }));
```

### Alertas admin
- **Drift monitor diário** (`nuvemshop-drift-monitor` cron 04:00):
  - Amostragem 20 variantes por integração.
  - Se discrepância > 5% → INSERT em `nuvemshop_drift_alerts` (tabela nova) + email para `contato@modifybr.com` via `send-email`.
- **Stale jobs** (estender `nuvemshop-stale-job-recovery`):
  - Sellers com >10 `failed` em 24h.
  - Job pending mais antigo > 1h.
  - Email diário consolidado.

---

## Estratégia de Testes

### Unitários (Vitest)
- `src/utils/nuvemshop/sync/match-variants.test.ts` — match heurístico (exato/case-insensitive/sem-match).
- `src/utils/nuvemshop/sync/backoff.test.ts` — `calculateBackoff(attempts)` retorna intervalo correto.
- `src/utils/nuvemshop/sync/rate-limit.test.ts` — parser dos headers + decisão de pausar.
- `src/utils/nuvemshop/sync/hmac.test.ts` — HMAC contra fixtures conhecidos.
- `src/utils/nuvemshop/sync/snapshot-diff.test.ts` — detecta refund parcial diff snapshot antes/depois.
- `src/hooks/seller/use-nuvemshop-sync-status.test.tsx` — render com mock de jobs.

### Integração (lógica pura extraída das edge functions)
- `nuvemshop-webhook/validation.test.ts` — HMAC válido/inválido, evento duplicado, raw body.
- `nuvemshop-sync-worker/process-job.test.ts` — push success, push 401, push 429, pull success, pull com `is_unlimited_stock`, reconcile.
- `nuvemshop-oauth-callback/register-webhooks.test.ts` — idempotência (já registrados).

### DB (SQL via Supabase local com Docker — apenas para teste, deploy é remoto)
- `supabase/tests/nuvemshop_sync_trigger.sql` — trigger comportamento (com suppress, sem suppress, com last_synced igual, com sync_enabled=false, com is_unlimited_stock=true).
- `supabase/tests/nuvemshop_idempotency.sql` — duplicate event insert retorna 0 rows.
- `supabase/tests/nuvemshop_concurrency.sql` — duas conexões simultâneas, FOR UPDATE SKIP LOCKED garante exclusividade.
- `supabase/tests/nuvemshop_quantity_check.sql` — UPDATE quantity = -1 falha.

### Manual (golden path em staging com loja de teste NS)
1. Importar produto novo → `nuvemshop_variant_map` populado com `raw_color_value`/`raw_size_value`.
2. Vender no Modify (PIX rápido) → `fn_decrement_stock_on_order_item` decrementa + nossa trigger enfileira push + PUT na NS + `last_synced_quantity` atualizado.
3. Vender na NS → webhook → Modify decrementado em <1min com `suppress_trigger`.
4. Cancelar pedido NS → reconcile + Modify ajustado.
5. Refund parcial NS → reconcile via diff snapshot + Modify ajustado.
6. Bloquear API NS → job vai para retry e eventualmente `failed`.
7. Backfill: produto antigo → primeira venda dispara backfill + push (sucesso ou unmappable).
8. Loop test: vender na NS → contagem de jobs `push_stock_to_ns` permanece zero.
9. Estoque infinito NS (`stock=""`): venda Modify NÃO dispara push.
10. Burst test: 50 vendas Modify em 10s → batched em 1-2 chamadas `PATCH /stock-price`.
11. App uninstall NS → `is_active=false` + `sync_enabled=false`.
12. Cancel/refund Modify (admin cancela) → `fn_restore_stock_on_order_cancel` repõe + nossa trigger enfileira push reposição.
13. Drift monitor: setar manualmente `nuvemshop_variant_map.last_synced_quantity` errado → drift monitor detecta + alerta.

### Cobertura mínima
- 80%+ nas funções novas.
- 13 testes manuais staging verde.
- Lint + typecheck zerados.
- Carga: 100 jobs concorrentes não duplicam (FOR UPDATE SKIP LOCKED).

### Testes que NÃO precisamos fazer (porque não tocamos):
- ❌ Testar fluxo `mp-webhook` PAID — não modificado.
- ❌ Testar criação de pedido com decremento de estoque — comportamento existente preservado.
- ❌ Testar `fn_restore_stock_on_order_cancel` — função pré-existente.
- ❌ Testar `process_inventory_sale` (versão atual) — função pré-existente.

---

## Seção 6 — Migrações e Rollback

### Ordem das migrations

| # | Migration | Descrição | Reversível |
|---|-----------|-----------|------------|
| **PRÉ-REQUISITOS** | | | |
| 01 | `XXXX01_inventory_functions_snapshot.sql` | CREATE OR REPLACE de todas as funções de inventário existentes (versionar o que vive só no DB remoto). Sem mudança de comportamento. | Sim — `DROP FUNCTION` reverte. |
| 02 | `XXXX02_inventory_triggers_snapshot.sql` | CREATE TRIGGER para todos os triggers em order_items, orders, product_inventory (snapshot). | Sim — `DROP TRIGGER`. |
| 03 | `XXXX03_inventory_quantity_check.sql` | `CHECK (quantity >= 0)`. | Sim — `DROP CONSTRAINT`. |
| 04 | `XXXX04_drop_dead_process_inventory_sale.sql` | `DROP FUNCTION` da sobrecarga antiga BUGADA. | Sim — recriar. |
| **CORE** | | | |
| 05 | `XXXX05_nuvemshop_variant_map.sql` | Tabela `nuvemshop_variant_map` com `raw_*`, `is_unlimited_stock`, `last_synced_quantity`. | Sim. |
| 06 | `XXXX06_nuvemshop_sync_queue.sql` | Tabela `nuvemshop_sync_queue`. | Sim. |
| 07 | `XXXX07_nuvemshop_processed_events.sql` | Tabela `nuvemshop_processed_events`. | Sim. |
| 08 | `XXXX08_nuvemshop_order_snapshots.sql` | Tabela `nuvemshop_order_snapshots`. | Sim. |
| 09 | `XXXX09_nuvemshop_rate_limit_state.sql` | Tabela `nuvemshop_rate_limit_state`. | Sim. |
| 10 | `XXXX10_nuvemshop_drift_alerts.sql` | Tabela `nuvemshop_drift_alerts`. | Sim. |
| 11 | `XXXX11_seller_integrations_sync_enabled.sql` | `ALTER TABLE seller_integrations ADD COLUMN sync_enabled`. | Sim. |
| 12 | `XXXX12_product_map_sync_status.sql` | `ALTER TABLE nuvemshop_product_map ADD COLUMN sync_status`. | Sim. |
| 13 | `XXXX13_set_inventory_quantity_rpc.sql` | RPC `set_inventory_quantity`. | Sim. |
| 14 | `XXXX14_import_rpc_variants.sql` | Modifica `import_nuvemshop_product` para aceitar raw values. Backwards compat (se ausente → NULL). | Reaplicar versão anterior. |
| 15 | `XXXX15_rls_policies.sql` | RLS para 5 tabelas novas. | Sim — `DROP POLICY`. |
| 16 | `XXXX16_enqueue_ns_push_trigger.sql` | Function + Trigger `trg_enqueue_ns_push` (gateado por `sync_enabled`, default false → não-invasivo). | Sim. |
| 17 | `XXXX17_pg_cron_jobs.sql` | `cron.schedule` para `nuvemshop-sync-worker`, `nuvemshop-stale-job-recovery`, `nuvemshop-drift-monitor`. | Sim — `cron.unschedule`. |

### Rollback files
Cada `XXXXNN_xyz.sql` tem um `XXXXNN_xyz.rollback.sql` pareado em `supabase/migrations/`. Convenção: rollback files **não rodam automaticamente** — são scripts manuais executados via Management API em emergência. Pelo menos um teste de "apply + rollback + apply" em ambiente local antes de subir.

### Edge functions — estratégia de deploy
1. **Functions novas** (`nuvemshop-webhook`, `nuvemshop-sync-worker`, `nuvemshop-backfill-variants`, `nuvemshop-stale-job-recovery`, `nuvemshop-drift-monitor`, `nuvemshop-retry-job`, `nuvemshop-save-variant-mapping`).
2. **`nuvemshop-import-products` modificado** — passa raw values + variant.id. Backwards compat: imports antigos continuam funcionando.
3. **`nuvemshop-oauth-callback` modificado** — registra webhooks NS. Só impacta connects novos. Connects antigos continuam funcionando, mas precisam reconectar para ativar sync (esperado).

**ATENÇÃO:** o `mp-webhook` **NÃO é modificado.** Decremento server-side já existe via trigger em `order_items`.

### Rollout gradual
1. **Dev local:** golden path verde, 13 testes manuais ok, todos os testes unitários verdes.
2. **Staging:** loja NS de teste, 24h de soak. Verificar:
   - Trigger `trg_enqueue_ns_push` não dispara para integrações com `sync_enabled=false`.
   - Sem mudança de comportamento em vendas Modify (decremento + audit + sync_product_stock funcionando).
   - Sem mudança de comportamento em cancel/refund Modify.
   - **Validação empírica de `PATCH /products/stock-price`** — testar bulk com 50 variants, verificar comportamento em erro parcial (NS rollback total ou parcial?). Validar schema `inventory_levels` vs `stock` legacy.
3. **Piloto:** 1 seller real. `sync_enabled=true` apenas para essa integração. Critérios de promoção (volume + tempo, não apenas tempo):
   - **Mínimo 50 jobs `push_stock_to_ns` completed** com sucesso.
   - **Mínimo 5 jobs `pull_stock_from_ns` completed** com sucesso (vendas reais na NS).
   - **Mínimo 1 ciclo de cancel/refund** observado em qualquer direção, sem drift.
   - Jobs `failed/total` < 5% rolling 24h.
   - Latência P95 de sync (Modify → NS) < 5min; P50 < 2min.
   - Drift monitor: nenhum alerta de discrepância > 5%.
   - **P95 do `nuvemshop-webhook` < 2.5s** (margem para limite NS de 3s).
   - **Crucial:** vendas Modify desse seller continuam funcionando normalmente (pagamento, decremento, notificações). Smoke test manual antes do go-live.
4. **10% sellers:** habilitar para 10% das integrações ativas. Mínimo 7 dias com SLOs verdes.
5. **100%:** se métricas continuam saudáveis.

### SLOs (Service Level Objectives) explícitos
Definidos para evitar "deu certo" virar opinião:

| SLO | Alvo | Severidade se quebrado |
|---|---|---|
| Jobs `push_stock_to_ns` completed em < 5min | 99% rolling 24h | Page se < 95% por 3 dias seguidos |
| Jobs `pull_stock_from_ns` completed em < 2min | 99% rolling 24h | Page se < 95% por 3 dias seguidos |
| Drift amostral (drift_monitor) | < 1% das variantes amostradas | Page imediato se > 5% |
| `nuvemshop-webhook` P95 latência | < 2.5s | Warn se > 2s; page se > 3s sustentado |
| Taxa de jobs `failed` | < 5% rolling 24h | Page se > 20% em 1h |
| `app/uninstalled` events não processados | 0 (todos UPDATE is_active=false) | Page imediato |

### Rollback granular por seller (não só global)
- **Por seller:** `UPDATE seller_integrations SET sync_enabled=false WHERE id = $1`. Trigger nova para de enfileirar para esse seller. Worker descarta jobs `pending` desse `integration_id` (UPDATE para `failed` com `last_error='rollback_initiated'`) ou mantém para retry quando reativar (decisão por flag adicional `cancel_pending_on_disable` na edge function de admin).
- **Global:** `UPDATE seller_integrations SET sync_enabled=false`. Mesmo efeito, todos os sellers.
- **Sem `sync_enabled` setado:** sistema volta ao comportamento atual idêntico (trigger não age).

### Critérios de rollback
Acionar rollback (granular ou global, conforme escopo do problema) se:
- Taxa de jobs `failed` > 20% em janela de 1h.
- Detecção de loop infinito (mesma variant com >10 push jobs em 1h).
- Drift > 10% em piloto.
- Bug crítico em produção (estoque a negativo apesar de defesas, decremento duplicado em vendas Modify).

### Critérios de rollback
Acionar rollback (zerar `sync_enabled` para todos via `UPDATE seller_integrations SET sync_enabled=false`) se:
- Taxa de jobs `failed` > 20% em janela de 1h.
- Detecção de loop infinito (mesma variant com >10 push jobs em 1h).
- Drift > 10% em piloto.
- Bug crítico em produção (estoque a negativo apesar de defesas, decremento duplicado em vendas Modify).

**Rollback não desfaz migrations** — apenas desliga sync via flag. O sistema volta ao estado pré-deploy (sync_enabled=false default = trigger não age = comportamento idêntico ao atual).

### Validações empíricas — status final (2026-05-02)

| # | Item | Status | Notas |
|---|------|--------|-------|
| 1 | Auditoria estendida do decremento (90d) | ✅ Fechado | 2 pedidos PAID em 90d, 100% match em inventory. 104 adjustments confirmam trigger executando. **Volume baixo é a limitação, não bug.** |
| 2 | Metadata completo das funções P1 | ✅ Fechado | `pg_get_functiondef` cobre SECURITY/search_path/comments. Owner=postgres uniforme. Snapshot é seguro. |
| 3 | RLS sob carga | ✅ Fechado | 1.3ms execution. Index scan em `seller_profiles.user_id`. Indexes pra crescimento futuro já cobertos por unique constraints existentes. |
| 4 | `PATCH /products/stock-price` schema NS | ⏳ Validar em piloto | Decisão: usar payload com `inventory_levels` (recomendado pela NS); fallback legacy `stock` se 422. Erro parcial: testar com 50 variants + 1 inválida e medir comportamento. Não-bloqueante. |
| 5 | Latência cold-start `nuvemshop-webhook` | ⏳ Só em produção | Edge function precisa estar deployed. Mitigação documentada: pré-warm via cron 1x/min se P95 > 2.5s. |

### Telemetria pós-deploy
- Painel admin com:
  - Total integrações com `sync_enabled=true`.
  - Jobs por status (pending/processing/completed/failed) última hora/dia.
  - Latência média push e pull.
  - Taxa de erro por tipo (`token_expired`, `rate_limit`, `5xx`, `unmappable`).
  - `app/uninstalled` events por dia.
  - Drift alerts ativos.

---

## Riscos Identificados (bugs pré-existentes — fora de escopo, mas documentados)

Esses são bugs que **descobri durante a auditoria** e **NÃO vou corrigir** neste projeto (escopo é sync, não cleanup geral). Fica documentado para o user decidir se quer tratar separadamente.

### R1. `available_quantity` pode dessincronizar de `quantity` (severidade: baixa — teórico)
- `product_inventory.available_quantity` é coluna real, não computed.
- `fn_decrement_stock_on_order_item` decrementa `quantity` mas não atualiza `available_quantity`.
- `fn_restore_stock_on_order_cancel` repõe `quantity` mas não atualiza `available_quantity`.
- **Validação empírica 2026-05-02:** Query no DB de produção mostrou `0 drift` em 378 rows ativas. Hipótese da review crítica não se confirmou — ou existe sincronização que não vi (ex: `available_quantity` é mantido por outro caminho), ou volume baixo não exercitou. **Não bloqueia o projeto.**
- **Recomendação fora de escopo:** investigar formalmente em projeto separado se a coluna é redundante (pode ser dropada) ou tem fonte de verdade clara.

### R2. Sobrecarga antiga de `process_inventory_sale` referencia coluna inexistente (severidade: baixa)
- A versão `process_inventory_sale(p_product_id, p_variant_id, p_quantity)` faz `UPDATE product_inventory SET sold_quantity = sold_quantity + p_quantity`.
- Coluna `sold_quantity` **não existe** no schema atual.
- Função quebra se chamada (erro `column "sold_quantity" of relation "product_inventory" does not exist`).
- **Confirmado:** ninguém chama essa sobrecarga (ambos call sites usam a de 7 args).
- **Tratamento:** pré-requisito P4 do nosso projeto faz `DROP` desta sobrecarga.

### R3. `delete_pending_orders_older_than_2_days` não repõe estoque (severidade: alta)
- Cron diário deleta orders `PENDING_PAYMENT` com `created_at < now() - 2 days`.
- CASCADE deleta `order_items`.
- **Trigger `tg_decrement_stock_on_order_item` é AFTER INSERT, não AFTER DELETE.** Portanto não dispara reposição.
- **`fn_restore_stock_on_order_cancel` é em `orders AFTER UPDATE` para CANCELLED/REFUNDED.** Como a operação é DELETE, não UPDATE, também não dispara.
- **Impacto:** estoque vaza para sempre quando pedidos pending são deletados pelo cron.
- **Recomendação fora de escopo:** ou (a) mudar cron para `UPDATE status='CANCELLED'` em vez de DELETE, ou (b) adicionar trigger AFTER DELETE em order_items que repõe.
- **Para o nosso projeto:** quando esse caminho é exercido em produtos NS, o vazamento de estoque do Modify cria descompasso com NS — drift monitor vai detectar e alertar.

### R4. `sellStock()` no frontend é código morto (severidade: trivial)
- `use-product-inventory.ts:194-211` define e exporta `sellStock` que chama `process_inventory_sale`.
- Nenhuma página de checkout/order finalizing chama essa função.
- O decremento real é via trigger no DB.
- **Impacto:** nenhum (código morto). Mas é confuso para devs futuros.
- **Recomendação fora de escopo:** remover.

### R5. `mp-webhook` sem teste automatizado (severidade: média — relevante porque "não tocamos")
- Não encontrei teste de integração para `mp-webhook` no projeto.
- Como nossa estratégia depende de NÃO quebrar esse fluxo, vale rodar smoke test manual em staging antes do rollout.
- **Mitigação no nosso projeto:** golden path manual #2 e #12 cobrem caminhos críticos. Drift monitor diário pega divergências.

---

## Pendências Decididas (todas resolvidas em 2026-05-01)

| # | Pendência original | Decisão final |
|---|---|---|
| 1 | `reserved_quantity` no push | **Ignorar** (push só `quantity`). |
| 2 | mp-webhook fix (separado/junto/flag) | **Não fazer.** Decremento já server-side via trigger. |
| 3 | UI Reconectar variante | **Sim, parte deste projeto.** Mínima viável: lista unmappable + form de matching manual. |
| 4 | Audit log fora de escopo | **Sim, fora.** `stock_ledger` já existe. |
| 5 | Drift monitor: cron diário | **Sim, cron diário** (`0 4 * * *`) com amostragem 20 variantes/integração. |

---

## Status do Brainstorming

✅ Seção 1 — Princípios e fluxos (aprovado, atualizado em 2026-05-01 com fluxo real)
✅ Seção 2 — Modelo de dados (aprovado, expandido)
✅ Seção 3 — Edge functions e trigger (aprovado, atualizado)
✅ Seção 4 — Erros, observabilidade, edge cases (aprovado, expandido)
✅ Seção 5 — Testes (aprovado, expandido)
✅ Seção 6 — Plano de migração e rollback (escrita em 2026-05-01)
✅ Riscos identificados (NOVO — pré-existentes documentados)
✅ Pendências decididas (NOVO — todas resolvidas)
⏳ User review final desta revisão
⏳ Spec self-review (placeholders, contradições, ambiguidade)
⏳ Transição para `writing-plans` skill

---

## Próximos Passos

1. **User review desta revisão** — validar mudanças (especialmente: não tocar mp-webhook, snapshot de funções existentes em P1).
2. **Spec self-review** — placeholders, contradições, ambiguidade, escopo.
3. **Invocar `writing-plans` skill** para criar plano de implementação detalhado.
4. **Criar branch `feat/nuvemshop-stock-sync`** e iniciar execução.

---

## Arquivos-Chave Existentes (Referência Rápida — verificados 2026-05-01)

### Migrations versionadas
- `supabase/migrations/20260325100000_nuvemshop_integration.sql` — tabelas e RPCs base.
- `supabase/migrations/20260329000000_import_nuvemshop_product_rpc.sql` — RPC de import.
- `supabase/migrations/20260330000000_fix_import_nuvemshop_status_cast.sql` — versão atual do RPC.

### Funções/triggers no DB remoto (NÃO versionadas — pré-requisito P1 + P2 versiona)
- `process_inventory_sale` (7 args — atual; 3 args — bugada, P4 dropa).
- `reserve_inventory`, `expire_reservations`.
- `check_availability`, `check_and_disable_inventory`.
- `log_inventory_transaction` (2 sobrecargas).
- `fn_decrement_stock_on_order_item` ← decremento server-side de venda.
- `fn_restore_stock_on_order_cancel` ← reposição em cancel/refund.
- `audit_inventory_changes`, `sync_product_stock`.
- Triggers correspondentes em `order_items`, `orders`, `product_inventory`.

### Edge functions
- `supabase/functions/nuvemshop-fetch-products/index.ts:152` — captura `variant.id` ✓.
- `supabase/functions/nuvemshop-import-products/index.ts:86-105` — descarta `variant.id` (P3 corrige).
- `supabase/functions/mp-webhook/index.ts` — **NÃO TOCAR.** Apenas atualiza `orders.payment_status`. Decremento já é via trigger.
- `supabase/functions/nuvemshop-oauth-callback/index.ts` — modificar para registrar webhooks NS após OAuth.

### Frontend
- `src/components/nuvemshop/NuvemshopImportFlow.tsx:61` — 6 steps confirmados.
- `src/hooks/inventory/use-product-inventory.ts:144,197` — `reserve_inventory` e `process_inventory_sale` (RPCs versionadas em P1).
- `src/hooks/inventory/use-product-inventory.ts:194-211` — `sellStock()` é código morto (R4).
- `src/hooks/seller/use-nuvemshop-import.ts:44-47` — interface `ColorMapping`.

### Cron jobs existentes (pg_cron)
- `auto-cleanup-reservations` (1min) — `expire_reservations()`.
- `delete-pending-orders-daily` (3am) — `delete_pending_orders_older_than_2_days()` (R3).

---

## Glossário Rápido

- **NS** — Nuvemshop / Tiendanube
- **push** — Modify → NS (nossa trigger enfileira, worker propaga)
- **pull** — NS → Modify (webhook NS dispara, worker decrementa Modify com `suppress_trigger`)
- **reconcile** — NS → Modify (após cancel/refund, lê estado autoritativo NS via GET e seta no Modify)
- **variant_map** — `nuvemshop_variant_map`, mapeia inventory row Modify ↔ variant id NS, guarda raw values e last_synced
- **last_synced_quantity** — coluna em `nuvemshop_variant_map` (não em `product_inventory`) que evita loops e sync redundante
- **suppress_trigger** — flag de sessão Postgres usada pelo worker do pull/reconcile para nossa trigger não disparar push
- **sync_enabled** — feature flag por integração para rollout gradual
- **inventory_levels** — schema novo NS para multi-location stock (substitui `variant.stock`)
- **drift monitor** — cron diário que amostra variantes e compara Modify vs NS
- **stock_ledger** — audit log existente de movimentos de inventário (não criamos, já está lá)

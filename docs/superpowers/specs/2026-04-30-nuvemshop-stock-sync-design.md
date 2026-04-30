# Design — Sincronização de Estoque Modify ↔ Nuvemshop

**Data:** 2026-04-30
**Status:** Brainstorming concluído (5/6 seções aprovadas), pendente seção 6 (migration + rollback) e plano de implementação
**Branch a criar:** `feat/nuvemshop-stock-sync` (a partir de `main`)
**Autor:** brainstorming colaborativo

---

## Sumário Executivo

Hoje a integração Nuvemshop é **1-way one-shot**: produtos são importados da NS para o Modify uma única vez no momento do import. Depois disso não há sincronização. Estoque, preço, descrição: nada se atualiza. Resultado: oversell em ambas as plataformas (cliente compra no Modify algo que já esgotou na NS, ou vice-versa).

Este design propõe **sincronização bidirecional de estoque** (somente quantity por variante), com **Modify como fonte da verdade** e Nuvemshop como espelho. Vendas em qualquer plataforma decrementam o estoque das duas; arquitetura baseada em eventos com fila de retry e prevenção de loops.

---

## Decisões Tomadas (todas aprovadas)

### 1. Quando decrementar a NS após uma venda no Modify
**Decisão:** No instante do pagamento confirmado (`mp-webhook` → status `PAID` / `PAYMENT_CONFIRMED`).
**Motivo:** Já temos o hook, é o momento mais natural, baixo risco de cancelamento pós-pagamento. Estornos são tratados via fluxo de refund (`mp-refund-payment` já existe).

### 2. Direção da sincronização
**Decisão:** **2-way completo** — Modify → NS e NS → Modify.
**Motivo:** Sellers vendem em ambas as plataformas; só 1-way não impede oversell na direção reversa.

### 3. Escopo dos campos
**Decisão:** **Somente estoque** (`quantity` por variante). Preço, descrição, status, imagens: cada lado dono do seu, sem sync.
**Motivo:** Estoque é o que causa oversell (problema concreto). Outros campos podem entrar numa fase 2.

### 4. Comportamento em falha
**Decisão:** **Fila + retry com backoff exponencial** (1min, 5min, 15min, 1h, 6h). Após 5 tentativas → `failed` + alerta no painel do seller.
**Motivo:** Desacopla a confirmação de pagamento da disponibilidade da NS. Não bloqueia o checkout. Visibilidade ao seller quando algo trava.

### 5. Resolução de conflitos / fonte da verdade
**Decisão:** **Modify é a fonte da verdade.** NS é espelho de saída. Vendas em ambas decrementam Modify, que então sincroniza para NS. Edições manuais devem ser feitas no Modify; edições manuais na NS são ignoradas (próximo sync sobrescreve).
**Motivo:** Elimina toda a classe de conflitos de 2-way puro. Mantém os benefícios anti-oversell. Simplifica drasticamente a implementação.

### 6. Backfill de produtos já importados antes deste deploy
**Decisão:** **Re-fetch automático lazy.** Primeira vez que houver evento para um produto antigo (sem `nuvemshop_variant_map`), worker faz `GET /v1/{store_id}/products/{id}` na NS, faz match heurístico (NS variant.values vs `product_inventory.size_name + color_name`), popula o map, processa o job.
**Motivo:** A NS já retorna `variant.id` no fetch; o `product_inventory` já guarda strings de size/color que casam com NS. Sem necessidade de o seller refazer mapping.

### 7. Idempotência de webhooks NS
**Decisão:** Chave composta `(integration_id, event_type, resource_id)` em `nuvemshop_processed_events`. INSERT com `ON CONFLICT DO NOTHING`.
**Motivo:** Não depende de header proprietário da NS; cobre re-deliveries do mesmo evento.

### 8. Estratégia de processo
**Decisão:** Branch dedicada `feat/nuvemshop-stock-sync`. Para cada migration/edge function nova no backend, arquivo `.rollback.sql` (ou função de rollback) pareado. Frontend não precisa de rollback explícito.

---

## Estado Atual do Sistema (Verificado em Código)

### Integração Nuvemshop existente
- **Edge functions:** `nuvemshop-oauth-start`, `nuvemshop-oauth-callback`, `nuvemshop-fetch-products`, `nuvemshop-import-products`
- **Tabelas:** `seller_integrations` (token criptografado via pgp_sym), `nuvemshop_product_map` (mapeia `nuvemshop_product_id` → `modify_product_id`), `pending_oauth_states` (TTL 10min)
- **RPCs:** `get_seller_integration` (descripta token), `upsert_seller_integration`, `import_nuvemshop_product`
- **UI seller:** `src/components/nuvemshop/NuvemshopImportFlow.tsx` (5 steps: Loading → Select → Enrich → Review → Import; com decisão pendente de adicionar Quality como 6º step em outro feature)

### O que o seller preenche manualmente no import
- `colorMappings`: cor da NS → standard_color do Modify (auto-match + override manual)
- `sizeMappings`: tamanho da NS → tamanho Modify
- `enrichment`: gênero, categoria, subcategoria
- `quality` (opcional): tecido, acabamento, performance, construção

Nenhum desses campos conflita com sync de estoque.

### Estoque e venda no Modify
- Tabela `product_inventory` por `(size, color)` com colunas `quantity`, `reserved_quantity`
- RPC `reserve_inventory` (15min TTL no carrinho)
- RPC `process_inventory_sale` (decrementa quantity ao vender, chamado a partir de `mp-webhook`)
- `mp-webhook` confirma `PAID` e dispara `process_inventory_sale` quando MP retorna `approved`

### O que é descartado hoje (oportunidade)
- `nuvemshop-fetch-products` (linha 152) **JÁ captura `variant.id`** da NS.
- `nuvemshop-import-products` (linha ~92, interface `ImportProduct`) **descarta esse campo**.
- Para imports novos: basta passar `variant.id` adiante. Custo zero.

### Custo da API NS
- **Sem cobrança financeira.** Custo é em rate-limit: **40 req / 5 min por loja**.
- Worker da fila precisa respeitar header `X-Rate-Limit-Remaining` e pausar se < 5.
- Cenário Black Friday (200 vendas/h) = ~17 req/5min. Confortável.
- Backfill de 200 produtos = ~25 min distribuído. Aceitável.

---

## Arquitetura

### Princípio central
Modify é fonte da verdade. NS é espelho de saída. Três tipos de evento mexem em estoque:
1. Venda no Modify (`mp-webhook`) → decrementa Modify → push para NS
2. Venda na NS (webhook NS) → decrementa Modify (NÃO faz push de volta — NS já tem o valor correto)
3. Edição manual no Modify (UI inventory) → decrementa Modify → push para NS

Webhook NS escuta `order/paid`, `order/cancelled`, `order/refunded`. **Não escuta** `product/updated` — edição manual na NS é ignorada por design.

### Diagrama de fluxo — venda no Modify
```
mp-webhook (PAID)
  → process_inventory_sale RPC
    → UPDATE product_inventory.quantity (decremento)
      → trg_enqueue_ns_push dispara
        → INSERT INTO nuvemshop_sync_queue (push_stock_to_ns)
nuvemshop-sync-worker (próximo tick)
  → PUT NS API com nova quantity
  → UPDATE product_inventory.last_synced_quantity = quantity
  → marca job completed
```

### Diagrama de fluxo — venda na NS
```
NS dispara order/paid webhook
  → nuvemshop-webhook valida HMAC + idempotência (ON CONFLICT DO NOTHING)
  → enfileira pull_stock_from_ns para cada item
  → retorna 200 (< 10s, exigência da NS)
nuvemshop-sync-worker (próximo tick)
  → SET LOCAL nuvemshop.suppress_trigger = true
  → process_inventory_sale RPC (decrementa Modify)
  → trigger NÃO dispara (suppress_trigger ativa)
  → marca job completed
```

### Prevenção de loop infinito
Solução com **dois mecanismos defensivos** combinados:

1. **Coluna `last_synced_quantity` em `product_inventory`** — trigger só enfileira push se `NEW.quantity != NEW.last_synced_quantity`. Worker do push atualiza a coluna após sucesso.
2. **Session flag `nuvemshop.suppress_trigger`** — worker do pull seta `SET LOCAL nuvemshop.suppress_trigger = true` antes do UPDATE.

Ambos juntos. Defesa em profundidade.

---

## Modelo de Dados

### Tabelas novas

```sql
-- 1. Mapping NS variant ↔ Modify inventory row
CREATE TABLE nuvemshop_variant_map (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_map_id uuid NOT NULL REFERENCES nuvemshop_product_map(id) ON DELETE CASCADE,
  modify_inventory_id uuid NOT NULL REFERENCES product_inventory(id) ON DELETE CASCADE,
  nuvemshop_variant_id bigint NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_product_map_ns_variant UNIQUE (product_map_id, nuvemshop_variant_id),
  CONSTRAINT uq_modify_inventory UNIQUE (modify_inventory_id)
);
CREATE INDEX idx_ns_variant_map_inventory ON nuvemshop_variant_map(modify_inventory_id);

-- 2. Fila de sincronização
CREATE TABLE nuvemshop_sync_queue (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  integration_id uuid NOT NULL REFERENCES seller_integrations(id) ON DELETE CASCADE,
  job_type text NOT NULL CHECK (job_type IN ('push_stock_to_ns','pull_stock_from_ns','backfill_then_push')),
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
  nuvemshop_event_id text NOT NULL,
  processed_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_integration_event UNIQUE (integration_id, nuvemshop_event_id)
);
```

### Coluna nova em `product_inventory`
```sql
ALTER TABLE product_inventory ADD COLUMN last_synced_quantity int;
-- nullable — NULL significa "nunca sincronizado", trigger trata como "sempre enfileirar"
```

### Coluna nova em `nuvemshop_product_map`
```sql
ALTER TABLE nuvemshop_product_map ADD COLUMN sync_status text DEFAULT 'ok'
  CHECK (sync_status IN ('ok','unmappable','disabled'));
-- 'unmappable' = backfill falhou em casar variantes
-- 'disabled' = seller desativou sync deste produto manualmente
```

### Constraint conhecida (limitação aceita)
`uq_modify_inventory` força 1:1 entre inventory row e NS variant. Funciona porque `seller_integrations` é único por `(seller_id, platform)`. Se um dia suportarmos múltiplas integrações NS por seller, redesenhar.

### Modificação no RPC `import_nuvemshop_product`
Aceitar campo `nuvemshop_variant_id` em cada item de `p_inventory`. Após `INSERT INTO product_inventory ... RETURNING id`, fazer `INSERT INTO nuvemshop_variant_map`.

### RLS policies (a especificar antes da migration)
Todas as três tabelas novas acessíveis apenas pelo seller dono da integração via `integration_id → seller_id → user_id`. `service_role` bypassa RLS para edge functions.

---

## Edge Functions (Detalhamento)

### Modificações

**`nuvemshop-import-products`** (existente, modificar)
- Adicionar `id: number` na interface `ImportProduct.variants`.
- Passar `variant.id` adiante para o RPC.

**`import_nuvemshop_product` RPC** (existente, modificar)
- Aceitar `nuvemshop_variant_id` em cada item de `p_inventory`.
- Inserir em `nuvemshop_variant_map` em paralelo ao `product_inventory`.

### Novas

**`nuvemshop-webhook`**
- Endpoint público sem auth (NS chama direto).
- Valida HMAC via header `Webhook-Verification` com `client_secret` da app NS.
- Aceita: `order/paid`, `order/cancelled`, `order/refunded`.
- Idempotência: `INSERT INTO nuvemshop_processed_events ... ON CONFLICT DO NOTHING`. Zero rows = duplicado, retorna 200.
- Resolve `integration_id` pelo `store_id` do payload.
- Para cada item do pedido, enfileira `pull_stock_from_ns`.
- Retorna 200 < 10s.

**`nuvemshop-sync-worker`**
- Invocada por `pg_cron` a cada 1 min (ou cron Supabase).
- Pega N jobs `pending` ordenados por `next_attempt_at`, marca `processing` com lease 5min.
- Para `push_stock_to_ns`: lê quantity atual do DB (não do payload), `PUT /v1/{store_id}/products/{prod_id}/variants/{var_id}` com `{ stock: quantity }`. Em sucesso, atualiza `last_synced_quantity` e marca `completed`.
- Para `pull_stock_from_ns`: `SET LOCAL nuvemshop.suppress_trigger = true` + `process_inventory_sale` RPC.
- Para `backfill_then_push`: chama `nuvemshop-backfill-variants` para o produto, depois processa o push.
- Backoff em erro: 1m, 5m, 15m, 1h, 6h.
- Rate-limit: lê `X-Rate-Limit-Remaining`, pausa ciclo se < 5.

**`nuvemshop-backfill-variants`**
- Lazy via worker, ou via UI "Reconectar produto".
- `GET /v1/{store_id}/products/{ns_product_id}`.
- Match heurístico: NS variant.values → `product_inventory` rows com size_name + color_name correspondentes.
- Insere em `nuvemshop_variant_map`.
- Mismatch → marca `nuvemshop_product_map.sync_status = 'unmappable'`.

**`nuvemshop-stale-job-recovery`**
- Cron a cada 10 min.
- `UPDATE nuvemshop_sync_queue SET status='pending' WHERE status='processing' AND updated_at < now() - interval '5 minutes'`.

### Trigger de DB

```sql
CREATE OR REPLACE FUNCTION enqueue_ns_push_job() RETURNS TRIGGER AS $$
DECLARE
  v_integration_id uuid;
  v_existing_job_id uuid;
BEGIN
  -- Resolve integration_id via variant_map → product_map → integration
  SELECT pm.integration_id INTO v_integration_id
  FROM nuvemshop_variant_map vm
  JOIN nuvemshop_product_map pm ON pm.id = vm.product_map_id
  WHERE vm.modify_inventory_id = NEW.id;

  -- Sem mapping = produto antigo OU não-Nuvemshop. Tenta achar por product_map.
  IF v_integration_id IS NULL THEN
    SELECT pm.integration_id INTO v_integration_id
    FROM nuvemshop_product_map pm
    JOIN product_inventory pi ON pi.product_id = pm.modify_product_id
    WHERE pi.id = NEW.id
    LIMIT 1;

    IF v_integration_id IS NULL THEN
      RETURN NEW;  -- Não é produto Nuvemshop, ignora
    END IF;

    -- É produto NS antigo: enfileira backfill_then_push
    INSERT INTO nuvemshop_sync_queue (integration_id, job_type, payload)
    VALUES (v_integration_id, 'backfill_then_push',
            jsonb_build_object('inventory_id', NEW.id, 'product_id', NEW.product_id));
    RETURN NEW;
  END IF;

  -- Deduplicação: já existe job pending para este inventory_id?
  SELECT id INTO v_existing_job_id
  FROM nuvemshop_sync_queue
  WHERE integration_id = v_integration_id
    AND job_type = 'push_stock_to_ns'
    AND status = 'pending'
    AND payload->>'inventory_id' = NEW.id::text
  LIMIT 1;

  IF v_existing_job_id IS NOT NULL THEN
    UPDATE nuvemshop_sync_queue
    SET next_attempt_at = now(), updated_at = now()
    WHERE id = v_existing_job_id;
  ELSE
    INSERT INTO nuvemshop_sync_queue (integration_id, job_type, payload)
    VALUES (v_integration_id, 'push_stock_to_ns',
            jsonb_build_object('inventory_id', NEW.id));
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
  AND NEW.quantity IS DISTINCT FROM NEW.last_synced_quantity
)
EXECUTE FUNCTION enqueue_ns_push_job();
```

---

## Tratamento de Erros e Edge Cases

| Cenário | Tratamento |
|---|---|
| Token NS expirou (401) | `seller_integrations.is_active = false`. Jobs pending → `failed` com `last_error = 'token_expired'`. Painel mostra CTA "Reconectar Nuvemshop". |
| Rate limit estourado (429) | Worker lê `X-Rate-Limit-Reset`, aborta ciclo, jobs ficam `pending`. Próximo tick (1min) retoma. |
| NS API 5xx ou rede caiu | Backoff 1m, 5m, 15m, 1h, 6h. Após 5 tentativas → `failed`. |
| Produto deletado na NS (404) | Job → `failed` com `last_error = 'ns_product_not_found'`. UI sugere remapear ou desconectar. |
| Variante deletada na NS | `last_error = 'ns_variant_not_found'`. |
| HMAC inválido no webhook | Retorna 401, loga para audit. |
| Backfill: variante não casa | `nuvemshop_product_map.sync_status = 'unmappable'`. UI lista produto em "Precisam reconexão manual". |
| Estoque negativo após pull | Clamp em 0, loga warning. CHECK constraint impede negativo no DB. |
| Worker crasha mid-flight | `nuvemshop-stale-job-recovery` (10min) reseta `processing` antigos para `pending`. |
| Webhook NS duplicado | `ON CONFLICT DO NOTHING` no ledger filtra. |
| Pedido NS cancelado/refundado | `order/cancelled` ou `order/refunded` enfileira `pull_stock_from_ns` com sinal positivo (incremento). RPC dedicada `process_inventory_return` ou `process_inventory_sale` com quantity negativa (a decidir na implementação). |

### Fora de escopo desta versão
- Sync de produtos novos criados direto na NS (Modify é fonte da verdade — produtos nascem aqui).
- Reconciliação periódica completa via cron diário.
- Audit log de mudanças de estoque.
- Suporte a múltiplas integrações NS por seller.

---

## Observabilidade

**Painel do seller** (UI nova em `src/pages/seller/`)
- Badge: "X jobs pendentes", "Y jobs falhados", último sync
- Lista de jobs `failed` com botão "Tentar de novo"
- Lista de produtos `unmappable` com botão "Reconectar variante"

**Logs estruturados** em todas as edge functions: `console.log(JSON.stringify({ event, integration_id, job_id, ... }))`.

**Alerta admin diário:** se algum seller tem >10 jobs `failed` ou job `pending` mais antigo > 1h, email para `contato@modifybr.com`.

---

## Estratégia de Testes

### Unitários (Vitest)
- `src/utils/nuvemshop/sync/match-variants.test.ts` — match heurístico exato/case-insensitive/sem-match
- `src/utils/nuvemshop/sync/backoff.test.ts` — `calculateBackoff(attempts)` retorna intervalo correto
- `src/utils/nuvemshop/sync/rate-limit.test.ts` — parser do header + decisão de pausar
- `src/hooks/seller/use-nuvemshop-sync-status.test.tsx` — rendering com mock de jobs

### Integração (lógica pura extraída das edge functions)
- `nuvemshop-webhook/validation.test.ts` — HMAC válido/inválido, evento duplicado
- `nuvemshop-sync-worker/process-job.test.ts` — push success, push 401, push 429, pull success, pull com produto sem variant_map → backfill

### DB (SQL via Supabase local)
- `supabase/tests/nuvemshop_sync_trigger.sql` — trigger comportamento (com suppress, sem suppress, com last_synced_quantity igual)
- `supabase/tests/nuvemshop_idempotency.sql` — duplicate event insert retorna 0 rows

### Manual (golden path em staging)
1. Importar produto novo → `nuvemshop_variant_map` populado
2. Vender no Modify → PUT na NS + `last_synced_quantity` atualizado
3. Vender na NS → webhook recebido + Modify decrementado
4. Bloquear API NS → job vai para retry e eventualmente `failed`
5. Backfill: produto antigo → primeira venda dispara backfill + push
6. Loop test: vender na NS → contagem de jobs push permanece igual

### Cobertura mínima
- 80%+ nas funções novas
- 6 testes manuais staging verde
- Lint + typecheck zerados

---

## Status do Brainstorming

✅ Seção 1 — Princípios e fluxos (aprovado)
✅ Seção 2 — Modelo de dados (aprovado, com review crítico aplicado)
✅ Seção 3 — Edge functions e trigger (aprovado)
✅ Seção 4 — Erros, observabilidade, edge cases (aprovado)
✅ Seção 5 — Testes (aprovado)
⏳ **Seção 6 — Plano de migração e rollback** (PENDENTE — retomar amanhã)
⏳ User review do spec completo
⏳ Transição para `writing-plans` skill

---

## Próximos Passos (retomar nesta ordem)

1. **Apresentar Seção 6:** Plano de migração e rollback. Conteúdo a cobrir:
   - Ordem das migrations SQL (variant_map → queue → events → ALTER products → trigger → RPC modificado)
   - Para cada migration, escrever arquivo `.rollback.sql` pareado
   - Rollback de edge functions (manter as antigas até confirmar saúde da nova; deploy gradual)
   - Feature flag em `seller_integrations` (`sync_enabled` boolean) para rollout gradual seller-a-seller
   - Plano de deploy: dev → staging → 1 seller piloto → 10% sellers → 100%
   - Critérios de rollback (taxa de jobs `failed` > X%, alerta crítico, etc.)

2. **User review do spec final** (após seção 6 escrita)

3. **Spec self-review:** placeholders, contradições, ambiguidade, escopo

4. **Invocar `writing-plans` skill** para criar plano de implementação detalhado

5. **Criar branch `feat/nuvemshop-stock-sync`** e iniciar execução do plano

---

## Arquivos-Chave Existentes (Referência Rápida)

- `supabase/migrations/20260325100000_nuvemshop_integration.sql` — tabelas e RPCs base
- `supabase/migrations/20260329000000_import_nuvemshop_product_rpc.sql` — RPC de import (a modificar)
- `supabase/migrations/20260330000000_fix_import_nuvemshop_status_cast.sql` — fix de cast no RPC
- `supabase/functions/nuvemshop-fetch-products/index.ts` — JÁ captura `variant.id` (linha 152)
- `supabase/functions/nuvemshop-import-products/index.ts` — descarta `variant.id` (interface linha ~92)
- `supabase/functions/mp-webhook/index.ts` — confirma PAID, dispara `process_inventory_sale`
- `src/components/nuvemshop/NuvemshopImportFlow.tsx` — UI de import com mappings manuais
- `src/hooks/inventory/use-product-inventory.ts` — `process_inventory_sale` chamado pelo cliente

---

## Glossário Rápido

- **NS** — Nuvemshop
- **push** — Modify → NS (Modify atualizou, propaga para NS)
- **pull** — NS → Modify (NS notificou via webhook, Modify aplica)
- **variant_map** — `nuvemshop_variant_map`, mapeia inventory row Modify ↔ variant id NS
- **last_synced_quantity** — coluna em `product_inventory` que evita loops e sync redundante
- **suppress_trigger** — flag de sessão Postgres usada pelo worker do pull para a trigger não disparar push

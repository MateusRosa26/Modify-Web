# Nuvemshop Stock Sync (2-way) — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Sincronização bidirecional de estoque (`quantity` por variante) entre Modify (fonte da verdade) e Nuvemshop (espelho), com fila + retry + idempotência + feature flag por seller.

**Architecture:** Trigger nova `trg_enqueue_ns_push` em `product_inventory AFTER UPDATE OF quantity` (gateada por `seller_integrations.sync_enabled`) enfileira jobs em `nuvemshop_sync_queue`. Worker (cron 1min) processa via `PUT /products/{id}/variants/{vid}` por variante (single-call inicial); migração para `PATCH /products/stock-price` em batch fica condicionada à validação empírica da Task 35 (comportamento NS em erro parcial + schema `inventory_levels` vs `stock` legacy). Webhook NS recebe `order/paid|updated|cancelled|voided|app/uninstalled`, valida HMAC, enfileira pull/reconcile. Anti-loop via `last_synced_quantity` (em variant_map) + `nuvemshop.suppress_trigger` session flag. **Não toca no `mp-webhook` ou no fluxo de pagamento** — decremento server-side já existe via trigger `tg_decrement_stock_on_order_item`.

**Tech Stack:** Postgres 17 (Supabase), Deno (Edge Functions), TypeScript, React 19 + Vite, Vitest, pg_cron, NS API v1 (HMAC SHA256, `x-linkedstore-hmac-sha256`).

**Spec de referência:** `docs/superpowers/specs/2026-04-30-nuvemshop-stock-sync-design.md`

---

## File Structure

### Migrations (em ordem)
```
supabase/migrations/
  20260503000001_inventory_functions_snapshot.sql           — P1: snapshot CREATE OR REPLACE das funções existentes
  20260503000001_inventory_functions_snapshot.rollback.sql
  20260503000002_inventory_triggers_snapshot.sql            — P1: snapshot CREATE TRIGGER existentes
  20260503000002_inventory_triggers_snapshot.rollback.sql
  20260503000003_inventory_quantity_check.sql               — P2: CHECK quantity >= 0
  20260503000003_inventory_quantity_check.rollback.sql
  20260503000004_drop_dead_process_inventory_sale.sql       — P4: DROP sobrecarga BUGADA
  20260503000004_drop_dead_process_inventory_sale.rollback.sql
  20260503000005_nuvemshop_variant_map.sql
  20260503000005_nuvemshop_variant_map.rollback.sql
  20260503000006_nuvemshop_sync_queue.sql
  20260503000006_nuvemshop_sync_queue.rollback.sql
  20260503000007_nuvemshop_processed_events.sql
  20260503000007_nuvemshop_processed_events.rollback.sql
  20260503000008_nuvemshop_order_snapshots.sql
  20260503000008_nuvemshop_order_snapshots.rollback.sql
  20260503000009_nuvemshop_rate_limit_state.sql
  20260503000009_nuvemshop_rate_limit_state.rollback.sql
  20260503000010_nuvemshop_drift_alerts.sql
  20260503000010_nuvemshop_drift_alerts.rollback.sql
  20260503000011_seller_integrations_sync_enabled.sql
  20260503000011_seller_integrations_sync_enabled.rollback.sql
  20260503000012_product_map_sync_status.sql
  20260503000012_product_map_sync_status.rollback.sql
  20260503000013_set_inventory_quantity_rpc.sql
  20260503000013_set_inventory_quantity_rpc.rollback.sql
  20260503000014_import_rpc_variants.sql                    — modifica import_nuvemshop_product
  20260503000014_import_rpc_variants.rollback.sql
  20260503000015_rls_policies.sql
  20260503000015_rls_policies.rollback.sql
  20260503000016_enqueue_ns_push_trigger.sql
  20260503000016_enqueue_ns_push_trigger.rollback.sql
  20260503000016b_claim_ns_sync_jobs_rpc.sql                — RPC do worker (FOR UPDATE SKIP LOCKED)
  20260503000016b_claim_ns_sync_jobs_rpc.rollback.sql
  20260503000016c_decrement_with_suppress_rpc.sql           — RPC pull com suppress flag
  20260503000016c_decrement_with_suppress_rpc.rollback.sql
  20260503000016d_set_with_suppress_rpc.sql                 — RPC reconcile com suppress flag
  20260503000016d_set_with_suppress_rpc.rollback.sql
  20260503000017_pg_cron_jobs.sql
  20260503000017_pg_cron_jobs.rollback.sql
```

### Edge functions
```
supabase/functions/
  nuvemshop-webhook/                    — NOVO: recebe webhooks NS
    index.ts
    hmac.ts                             — utilitário HMAC isolado para teste
  nuvemshop-sync-worker/                — NOVO: processa fila
    index.ts
    process-job.ts                      — lógica pura por job_type
    rate-limit.ts                       — parser de headers NS
  nuvemshop-backfill-variants/          — NOVO: backfill heurístico
    index.ts
    match-variants.ts                   — matching exato/case-insensitive
  nuvemshop-stale-job-recovery/         — NOVO: cron 10min
    index.ts
  nuvemshop-drift-monitor/              — NOVO: cron diário 04:00
    index.ts
  nuvemshop-retry-job/                  — NOVO: chamada do painel admin/seller
    index.ts
  nuvemshop-save-variant-mapping/       — NOVO: chamada do form "Reconectar variante"
    index.ts
  nuvemshop-import-products/index.ts    — MODIFICAR: passa raw values + variant.id
  nuvemshop-oauth-callback/index.ts     — MODIFICAR: registra webhooks NS pós-OAuth
```

### Frontend
```
src/pages/seller/integrations/
  nuvemshop-sync.tsx                    — NOVO: painel de sync (toggle + jobs + unmappable)
  nuvemshop-sync.module.css

src/components/seller/integrations/
  SyncStatusBadge.tsx                   — NOVO
  SyncStatusBadge.module.css
  FailedJobsList.tsx                    — NOVO
  UnmappableProductsList.tsx            — NOVO
  ReconnectVariantModal.tsx             — NOVO: form de matching manual
  ReconnectVariantModal.module.css

src/hooks/seller/
  use-nuvemshop-sync-status.ts          — NOVO: query React Query

src/utils/nuvemshop/sync/
  match-variants.ts                     — NOVO: heurística (também usado em edge function)
  backoff.ts                            — NOVO: calculateBackoff(attempts)
  rate-limit.ts                         — NOVO: parser de headers
  hmac.ts                               — NOVO: validação HMAC
  snapshot-diff.ts                      — NOVO: detecta refund parcial
  index.ts                              — barrel export

src/utils/nuvemshop/sync/__tests__/     — NOVO: Vitest
  match-variants.test.ts
  backoff.test.ts
  rate-limit.test.ts
  hmac.test.ts
  snapshot-diff.test.ts

src/hooks/seller/__tests__/
  use-nuvemshop-sync-status.test.tsx
```

### Imports do componente NuvemshopImportFlow
```
src/components/nuvemshop/NuvemshopImportFlow.tsx           — MODIFICAR: passa raw values pra edge function
src/hooks/seller/use-nuvemshop-import.ts                   — MODIFICAR: payload com raw values
```

---

## Pre-flight Checklist

- [ ] **Step 0.1: Confirmar acesso ao DB remoto**

Run: `curl -sS -X GET "https://api.supabase.com/v1/projects/ubbihsxoyvkprmtaqile" -H "Authorization: Bearer $SUPABASE_ACCESS_TOKEN" | head -3`
Expected: JSON com `"status":"ACTIVE_HEALTHY"`.

- [ ] **Step 0.2: Confirmar ambiente local**

Run: `npm install && npm run lint && npm run test -- --run`

**Baseline de lint (verificado 2026-05-02):** 3995 problemas (3784 errors, 211 warnings) pré-existentes — majoritariamente `@typescript-eslint/no-explicit-any` e `no-unused-vars` distribuídos pelo codebase. **Cleanup é fora de escopo deste projeto.** Critério revisado: novos arquivos não devem aumentar a contagem; novos warnings/errors introduzidos por arquivos modificados devem ser corrigidos pontualmente.

**Baseline de testes (verificado 2026-05-02):** 1169 testes em 57 arquivos. **29 falhas pré-existentes em 6 arquivos** — todas de UI/CSS desatualizadas após refactors anteriores, nenhuma toca em `product_inventory`, `stock_ledger`, `seller_integrations`, `nuvemshop_*` ou `process_inventory_sale`:
- `src/components/ui/__tests__/Breadcrumb.test.tsx` (2 falhas) — busca `getAllByText('>')` mas componente usa SVG chevron
- `src/pages/__tests__/ProductDetailsPage.quickwins.test.tsx` (16 falhas) — `Unable to find element` em botões/placeholders que mudaram
- `src/pages/__tests__/SellerDashboard.badge.test.tsx` (1 falha) — badge removido na refatoração
- `src/pages/__tests__/admin/AdminLayout.cssmodules.test.tsx` (1 falha) — assert sobre className hash CSS Modules
- `src/pages/__tests__/css-modules-global-selectors.test.ts` (4 falhas) — checa `:global()` em arquivos que evoluíram
- `src/pages/__tests__/security/db-security.test.ts` (5 falhas) — REST API health checks (401 onde teste espera 200)

**Critério revisado:** as migrations e código novo deste projeto não podem aumentar o número de falhas (manter ≤29). Cleanup desses 6 arquivos é fora de escopo.

Expected: contagem de testes failing ≤ 29 e lint não regride além do baseline.

- [ ] **Step 0.3: Criar branch dedicada**

Run: `git checkout main && git pull && git checkout -b feat/nuvemshop-stock-sync`
Expected: nova branch baseada em main atualizada.

- [ ] **Step 0.4: Pegar `pg_dump --schema-only` das funções de inventário existentes (referência)**

Run:
```bash
PROJECT_ID="ubbihsxoyvkprmtaqile"
TOKEN="$SUPABASE_ACCESS_TOKEN"
mkdir -p /tmp/inventory-snapshot
for fn in process_inventory_sale reserve_inventory expire_reservations check_availability check_and_disable_inventory log_inventory_transaction fn_decrement_stock_on_order_item fn_restore_stock_on_order_cancel audit_inventory_changes sync_product_stock; do
  curl -sS -X POST "https://api.supabase.com/v1/projects/$PROJECT_ID/database/query" \
    -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
    -d "{\"query\":\"SELECT pg_get_functiondef(oid) FROM pg_proc WHERE proname = '$fn';\"}" \
    > /tmp/inventory-snapshot/$fn.json
done
ls -la /tmp/inventory-snapshot/
```
Expected: 10 arquivos JSON com as definições atuais. Esses arquivos viram a base do P1.

- [ ] **Step 0.5: Validar pré-requisitos de cron (BLOQUEANTE para Phase 9)**

Esta validação determina se a Task 34 (`pg_cron` jobs) vai funcionar como escrita ou precisa de fallback. Sem cron, o worker não roda → fila acumula → feature não funciona.

Run:
```bash
PROJECT_ID="ubbihsxoyvkprmtaqile"
TOKEN="$SUPABASE_ACCESS_TOKEN"

# 5a. Verificar extensão pg_cron habilitada
curl -sS -X POST "https://api.supabase.com/v1/projects/$PROJECT_ID/database/query" \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"query":"SELECT extname, extversion FROM pg_extension WHERE extname IN ('"'"'pg_cron'"'"','"'"'pg_net'"'"');"}'

# 5b. Verificar se a GUC supabase.service_role_key retorna valor (usada pelo Task 34)
curl -sS -X POST "https://api.supabase.com/v1/projects/$PROJECT_ID/database/query" \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"query":"SELECT (current_setting('"'"'supabase.service_role_key'"'"', true) IS NOT NULL) AS has_key, (current_setting('"'"'supabase.url'"'"', true) IS NOT NULL) AS has_url;"}'
```

**Expected (caso A — happy path):**
- 5a: 2 rows (`pg_cron`, `pg_net`).
- 5b: `[{"has_key": true, "has_url": true}]`.

Se 5a retornar 0 ou 1 row: rodar `CREATE EXTENSION IF NOT EXISTS pg_cron;` e `CREATE EXTENSION IF NOT EXISTS pg_net;` via Management API. Se a feature não estiver disponível no plano Supabase, **PARAR** e escalar com user.

**Expected (caso B — GUC ausente):**
- 5b retorna `{"has_key": false}` ou `{"has_url": false}`.
- **Ação:** ajustar Task 34 antes de aplicar — em vez de `current_setting('supabase.service_role_key', true)`, fazer um dos fallbacks abaixo:
  1. **Vault (preferido se disponível):** `SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'service_role_key'`. Pré-requisito: criar o secret via `vault.create_secret(...)`.
  2. **Hardcode no DO block:** colar o JWT do service role direto no SQL da migration. Funciona, mas o secret fica no git → só usar com a migration sendo rodada uma única vez e depois o DO block apagado/substituído.
  3. **Cron via webhook externo:** desabilitar cron interno e usar Supabase Scheduled Edge Functions (UI Dashboard), que injeta o token automaticamente.

Documentar a escolha aqui antes de prosseguir para Phase 9. Padrão recomendado: opção 1 (Vault) se disponível, senão opção 3.

- [ ] **Step 0.6: Documentar resultado de 0.5 no plano**

### Resultado Step 0.5 (preenchido em 2026-05-02)

| Item | Resultado |
|------|-----------|
| `pg_cron` versão | 1.6 ✅ |
| `pg_net` versão | 0.19.5 ✅ |
| `supabase_vault` extensão | 0.3.1 ✅ |
| GUC `supabase.url` em runtime | ❌ `unrecognized configuration parameter` (cron `referral-quarantine-release` falha consistentemente com este erro) |
| GUC `supabase.service_role_key` em runtime | ❌ Mesmo erro |
| Vault `supabase_service_role_key` decrypted | ✅ Funcional — cron `check-abandoned-carts-daily` executa com status `succeeded` usando `(SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'supabase_service_role_key' LIMIT 1)` |

**Caminho escolhido para Task 34: B1 (Vault) + URL hardcoded.**

Padrão a usar em `20260503000017_pg_cron_jobs.sql` (igual `check-abandoned-carts-daily`):

```sql
SELECT cron.schedule(
  'nuvemshop-sync-worker',
  '* * * * *',
  $cron$
    SELECT net.http_post(
      url := 'https://ubbihsxoyvkprmtaqile.supabase.co/functions/v1/nuvemshop-sync-worker',
      headers := jsonb_build_object(
        'Authorization', 'Bearer ' || (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'supabase_service_role_key' LIMIT 1),
        'Content-Type', 'application/json'
      ),
      body := '{}'::jsonb,
      timeout_milliseconds := 30000
    );
  $cron$
);
```

**Ajustes em Task 34:** substituir o uso de `current_setting('supabase.service_role_key')` e `current_setting('supabase.url')` pelo padrão acima nos três `cron.schedule` (worker 1min, stale-recovery 10min, drift-monitor 04:00). URL é hardcoded (`https://ubbihsxoyvkprmtaqile.supabase.co`); secret vem da vault.

**Bug pré-existente flagado (fora do escopo):** o cron `referral-quarantine-release` está quebrado em produção desde antes deste projeto. Documentar no riscos (já é R6 efetivo) — não corrigir aqui.

---

## Phase 0 — Pré-requisitos (Não-Invasivos)

### Task 1: Migration P1 — Snapshot das funções de inventário existentes

**Files:**
- Create: `supabase/migrations/20260503000001_inventory_functions_snapshot.sql`
- Create: `supabase/migrations/20260503000001_inventory_functions_snapshot.rollback.sql`

- [ ] **Step 1.1: Construir o conteúdo da migration a partir do snapshot do DB**

Para cada função em `/tmp/inventory-snapshot/<fn>.json`, extrair `pg_get_functiondef` e concatenar dentro do arquivo SQL. Adicionar header.

Run:
```bash
python3 <<'EOF'
import json, glob, os
out = []
out.append("-- 20260503000001_inventory_functions_snapshot.sql\n")
out.append("-- Versionar funções de inventário que vivem no DB remoto.\n")
out.append("-- NÃO MUDA COMPORTAMENTO. Só captura o estado atual em código.\n")
out.append("-- Spec: docs/superpowers/specs/2026-04-30-nuvemshop-stock-sync-design.md (P1).\n\n")
for f in sorted(glob.glob("/tmp/inventory-snapshot/*.json")):
    name = os.path.basename(f).replace(".json", "")
    with open(f) as fh:
        rows = json.load(fh)
    out.append(f"-- =========================================\n-- {name}\n-- =========================================\n")
    for row in rows:
        # rstrip + ';' é obrigatório: pg_get_functiondef NÃO termina com ';',
        # então concatenar várias funções sem isso quebra a Management API
        # com "syntax error at or near CREATE" no segundo bloco.
        out.append(row[list(row.keys())[0]].rstrip() + ";\n")
        out.append("\n")
with open("supabase/migrations/20260503000001_inventory_functions_snapshot.sql","w") as fh:
    fh.write("".join(out))
print("Wrote migration with", len([f for f in glob.glob('/tmp/inventory-snapshot/*.json')]), "function snapshots")
EOF
```
Expected: arquivo criado em `supabase/migrations/`.

- [ ] **Step 1.2: Revisar o arquivo gerado**

Run: `wc -l supabase/migrations/20260503000001_inventory_functions_snapshot.sql && head -40 supabase/migrations/20260503000001_inventory_functions_snapshot.sql`
Expected: arquivo com >300 linhas, headers de cada função visíveis.

- [ ] **Step 1.3: Criar rollback file**

Write `supabase/migrations/20260503000001_inventory_functions_snapshot.rollback.sql`:
```sql
-- Rollback: restaurar versões anteriores via pg_dump backup.
-- Como o snapshot apenas registra o estado atual, rollback significa:
-- (a) NÃO aplicar este migration, OU
-- (b) reverter manualmente cada função se houver alteração posterior.
-- Em emergência, baixar pg_dump pré-deploy e re-aplicar. Não automatizado.
```

- [ ] **Step 1.4: Aplicar via Management API**

Run:
```bash
PROJECT_ID="ubbihsxoyvkprmtaqile"
TOKEN="$SUPABASE_ACCESS_TOKEN"
SQL=$(cat supabase/migrations/20260503000001_inventory_functions_snapshot.sql)
curl -sS -X POST "https://api.supabase.com/v1/projects/$PROJECT_ID/database/query" \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d "$(python3 -c "import json,sys; print(json.dumps({'query': sys.stdin.read()}))" <<<"$SQL")"
```
Expected: resposta `[]` (nenhum erro).

- [ ] **Step 1.5: Verificar idempotência (rodar 2x não quebra)**

Repetir Step 1.4. Expected: `[]` novamente.

- [ ] **Step 1.6: Commit**

```bash
git add supabase/migrations/20260503000001_inventory_functions_snapshot.sql \
        supabase/migrations/20260503000001_inventory_functions_snapshot.rollback.sql
git commit -m "feat(inventory): version inventory function snapshots from remote DB

Captures state of process_inventory_sale, reserve_inventory, expire_reservations,
check_availability, check_and_disable_inventory, log_inventory_transaction,
fn_decrement_stock_on_order_item, fn_restore_stock_on_order_cancel,
audit_inventory_changes, sync_product_stock.

No behavior change. Pre-requisite P1 for Nuvemshop stock sync."
```

---

### Task 2: Migration P1b — Snapshot das triggers

**Files:**
- Create: `supabase/migrations/20260503000002_inventory_triggers_snapshot.sql`
- Create: `supabase/migrations/20260503000002_inventory_triggers_snapshot.rollback.sql`

- [ ] **Step 2.1: Capturar definições de triggers do DB remoto**

Run:
```bash
PROJECT_ID="ubbihsxoyvkprmtaqile"
TOKEN="$SUPABASE_ACCESS_TOKEN"
curl -sS -X POST "https://api.supabase.com/v1/projects/$PROJECT_ID/database/query" \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"query":"SELECT tgname, pg_get_triggerdef(oid) || '\'';\'\'' AS def FROM pg_trigger WHERE tgname IN ('\''tg_decrement_stock_on_order_item'\'','\''tg_restore_stock_on_order_cancel'\'','\''trigger_audit_inventory_changes'\'','\''trigger_sync_product_stock'\'') ORDER BY tgname;"}' \
  > /tmp/triggers-snapshot.json
cat /tmp/triggers-snapshot.json
```
Expected: 4 triggers retornadas.

- [ ] **Step 2.2: Construir migration**

Write `supabase/migrations/20260503000002_inventory_triggers_snapshot.sql`:
```sql
-- 20260503000002_inventory_triggers_snapshot.sql
-- Versionar triggers de inventário existentes no DB remoto.
-- NÃO MUDA COMPORTAMENTO.

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'tg_decrement_stock_on_order_item') THEN
    -- (Comando criado dinamicamente do snapshot — colar aqui o resultado de pg_get_triggerdef do step anterior)
    -- Exemplo:
    -- CREATE TRIGGER tg_decrement_stock_on_order_item AFTER INSERT ON public.order_items FOR EACH ROW EXECUTE FUNCTION fn_decrement_stock_on_order_item();
    NULL;
  END IF;
END $$;

-- Repetir bloco IF NOT EXISTS para cada trigger:
-- - tg_restore_stock_on_order_cancel
-- - trigger_audit_inventory_changes
-- - trigger_sync_product_stock
```

(Substituir cada `NULL;` pelo CREATE TRIGGER real lido de `/tmp/triggers-snapshot.json`. Idempotente via `IF NOT EXISTS`.)

- [ ] **Step 2.3: Rollback file**

Write `supabase/migrations/20260503000002_inventory_triggers_snapshot.rollback.sql`:
```sql
-- Rollback: como o snapshot só captura o estado atual e usa IF NOT EXISTS,
-- reverter significa: NÃO aplicar este migration. Triggers já existem em produção.
```

- [ ] **Step 2.4: Aplicar e verificar idempotência**

Run:
```bash
PROJECT_ID="ubbihsxoyvkprmtaqile"
TOKEN="$SUPABASE_ACCESS_TOKEN"
SQL=$(cat supabase/migrations/20260503000002_inventory_triggers_snapshot.sql)
curl -sS -X POST "https://api.supabase.com/v1/projects/$PROJECT_ID/database/query" \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d "$(python3 -c "import json,sys; print(json.dumps({'query': sys.stdin.read()}))" <<<"$SQL")"
```
Expected: `[]`.

- [ ] **Step 2.5: Commit**

```bash
git add supabase/migrations/20260503000002_inventory_triggers_snapshot.sql \
        supabase/migrations/20260503000002_inventory_triggers_snapshot.rollback.sql
git commit -m "feat(inventory): version inventory trigger snapshots"
```

---

### Task 3: Migration P2 — CHECK constraint quantity >= 0

**Files:**
- Create: `supabase/migrations/20260503000003_inventory_quantity_check.sql`
- Create: `supabase/migrations/20260503000003_inventory_quantity_check.rollback.sql`

- [ ] **Step 3.1: Pré-validação — confirmar 0 rows com quantity < 0**

Run:
```bash
PROJECT_ID="ubbihsxoyvkprmtaqile"
TOKEN="$SUPABASE_ACCESS_TOKEN"
curl -sS -X POST "https://api.supabase.com/v1/projects/$PROJECT_ID/database/query" \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"query":"SELECT count(*) AS negative FROM product_inventory WHERE quantity < 0;"}'
```
Expected: `[{"negative":0}]`. Se > 0, **PARAR** e investigar antes de aplicar.

- [ ] **Step 3.2: Escrever migration**

Write `supabase/migrations/20260503000003_inventory_quantity_check.sql`:
```sql
-- 20260503000003_inventory_quantity_check.sql
-- Adiciona CHECK constraint que impede quantity < 0.
-- fn_decrement_stock_on_order_item já usa GREATEST(0, ...) (defesa local);
-- esta CHECK é defesa em profundidade.

ALTER TABLE product_inventory
  ADD CONSTRAINT chk_quantity_non_negative CHECK (quantity >= 0) NOT VALID;

-- VALIDATE em statement separado (não bloqueia leituras durante validação)
ALTER TABLE product_inventory VALIDATE CONSTRAINT chk_quantity_non_negative;
```

- [ ] **Step 3.3: Rollback file**

Write `supabase/migrations/20260503000003_inventory_quantity_check.rollback.sql`:
```sql
ALTER TABLE product_inventory DROP CONSTRAINT IF EXISTS chk_quantity_non_negative;
```

- [ ] **Step 3.4: Aplicar**

Run:
```bash
PROJECT_ID="ubbihsxoyvkprmtaqile"
TOKEN="$SUPABASE_ACCESS_TOKEN"
SQL=$(cat supabase/migrations/20260503000003_inventory_quantity_check.sql)
curl -sS -X POST "https://api.supabase.com/v1/projects/$PROJECT_ID/database/query" \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d "$(python3 -c "import json,sys; print(json.dumps({'query': sys.stdin.read()}))" <<<"$SQL")"
```
Expected: `[]`.

- [ ] **Step 3.5: Smoke test — UPDATE quantity = -1 deve falhar**

Run:
```bash
curl -sS -X POST "https://api.supabase.com/v1/projects/$PROJECT_ID/database/query" \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"query":"BEGIN; UPDATE product_inventory SET quantity = -1 WHERE id = (SELECT id FROM product_inventory LIMIT 1); ROLLBACK;"}'
```
Expected: erro `new row for relation "product_inventory" violates check constraint "chk_quantity_non_negative"`.

- [ ] **Step 3.6: Commit**

```bash
git add supabase/migrations/20260503000003_inventory_quantity_check.sql \
        supabase/migrations/20260503000003_inventory_quantity_check.rollback.sql
git commit -m "feat(inventory): add CHECK quantity >= 0 constraint"
```

---

### Task 4: Migration P4 — DROP sobrecarga BUGADA de process_inventory_sale

**Files:**
- Create: `supabase/migrations/20260503000004_drop_dead_process_inventory_sale.sql`
- Create: `supabase/migrations/20260503000004_drop_dead_process_inventory_sale.rollback.sql`

- [ ] **Step 4.1: Pré-validação — grep no código + edge functions**

Run:
```bash
grep -rn "process_inventory_sale" /mnt/c/Users/mateu/OneDrive/Desktop/ModifyWeb/Modify-Web/src/ /mnt/c/Users/mateu/OneDrive/Desktop/ModifyWeb/Modify-Web/supabase/functions/ | grep -v "p_variant_id"
```
Expected: nenhuma linha. (Sobrecarga `(p_product_id, p_variant_id, p_quantity)` não tem call site.)

- [ ] **Step 4.2: Escrever migration**

Write `supabase/migrations/20260503000004_drop_dead_process_inventory_sale.sql`:
```sql
-- 20260503000004_drop_dead_process_inventory_sale.sql
-- Remove a sobrecarga BUGADA de process_inventory_sale que referencia coluna inexistente sold_quantity.
-- A versão atual (com 7 args) permanece intacta.

DROP FUNCTION IF EXISTS process_inventory_sale(uuid, uuid, integer);
```

- [ ] **Step 4.3: Rollback file (recriar a sobrecarga BUGADA — só se rollback for absolutamente necessário)**

Write `supabase/migrations/20260503000004_drop_dead_process_inventory_sale.rollback.sql`:
```sql
-- Rollback: recria a sobrecarga BUGADA. Note: ela permanece bugada (referencia sold_quantity).
-- Só usar em emergência se algum código deployed que não conhecemos chamar essa assinatura.
CREATE OR REPLACE FUNCTION public.process_inventory_sale(p_product_id uuid, p_variant_id uuid, p_quantity integer)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  UPDATE public.product_inventory
  SET available_quantity = available_quantity - p_quantity,
      sold_quantity = sold_quantity + p_quantity,
      updated_at = NOW()
  WHERE product_id = p_product_id AND variant_id = p_variant_id;
  RETURN FOUND;
END;
$$;
```

- [ ] **Step 4.4: Aplicar e verificar**

Run:
```bash
PROJECT_ID="ubbihsxoyvkprmtaqile"
TOKEN="$SUPABASE_ACCESS_TOKEN"
SQL=$(cat supabase/migrations/20260503000004_drop_dead_process_inventory_sale.sql)
curl -sS -X POST "https://api.supabase.com/v1/projects/$PROJECT_ID/database/query" \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d "$(python3 -c "import json,sys; print(json.dumps({'query': sys.stdin.read()}))" <<<"$SQL")"
curl -sS -X POST "https://api.supabase.com/v1/projects/$PROJECT_ID/database/query" \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"query":"SELECT count(*) FROM pg_proc WHERE proname = '"'"'process_inventory_sale'"'"';"}'
```
Expected: 1 (só sobrou a versão com 7 args).

- [ ] **Step 4.5: Commit**

```bash
git add supabase/migrations/20260503000004_drop_dead_process_inventory_sale.sql \
        supabase/migrations/20260503000004_drop_dead_process_inventory_sale.rollback.sql
git commit -m "fix(inventory): drop bugged process_inventory_sale overload referencing non-existent column"
```

---

## Phase 1 — Modelo de Dados

### Task 5: Migration — Tabela `nuvemshop_variant_map`

**Files:**
- Create: `supabase/migrations/20260503000005_nuvemshop_variant_map.sql`
- Create: `supabase/migrations/20260503000005_nuvemshop_variant_map.rollback.sql`

- [ ] **Step 5.1: Escrever migration**

Write `supabase/migrations/20260503000005_nuvemshop_variant_map.sql`:
```sql
-- 20260503000005_nuvemshop_variant_map.sql
-- Mapping NS variant ↔ Modify inventory row + raw values + estado de sync.

CREATE TABLE nuvemshop_variant_map (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_map_id uuid NOT NULL REFERENCES nuvemshop_product_map(id) ON DELETE CASCADE,
  modify_inventory_id uuid NOT NULL REFERENCES product_inventory(id) ON DELETE CASCADE,
  nuvemshop_variant_id bigint NOT NULL,
  raw_color_value text,
  raw_size_value text,
  is_unlimited_stock boolean NOT NULL DEFAULT false,
  last_synced_quantity int,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_product_map_ns_variant UNIQUE (product_map_id, nuvemshop_variant_id),
  CONSTRAINT uq_modify_inventory UNIQUE (modify_inventory_id)
);

CREATE INDEX idx_ns_variant_map_inventory ON nuvemshop_variant_map(modify_inventory_id);
CREATE INDEX idx_ns_variant_map_product_map ON nuvemshop_variant_map(product_map_id);

COMMENT ON TABLE nuvemshop_variant_map IS
  'Mapeia variantes Nuvemshop a inventory rows do Modify. raw_* preservam valores originais NS para backfill heurístico. last_synced_quantity é usado pela trigger trg_enqueue_ns_push para evitar loops.';
```

- [ ] **Step 5.2: Rollback**

Write `supabase/migrations/20260503000005_nuvemshop_variant_map.rollback.sql`:
```sql
DROP TABLE IF EXISTS nuvemshop_variant_map CASCADE;
```

- [ ] **Step 5.3: Aplicar e verificar**

Run:
```bash
PROJECT_ID="ubbihsxoyvkprmtaqile"
TOKEN="$SUPABASE_ACCESS_TOKEN"
SQL=$(cat supabase/migrations/20260503000005_nuvemshop_variant_map.sql)
curl -sS -X POST "https://api.supabase.com/v1/projects/$PROJECT_ID/database/query" \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d "$(python3 -c "import json,sys; print(json.dumps({'query': sys.stdin.read()}))" <<<"$SQL")"
curl -sS -X POST "https://api.supabase.com/v1/projects/$PROJECT_ID/database/query" \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"query":"SELECT count(*) FROM information_schema.tables WHERE table_name = '"'"'nuvemshop_variant_map'"'"';"}'
```
Expected: `[{"count":1}]`.

- [ ] **Step 5.4: Commit**

```bash
git add supabase/migrations/20260503000005_nuvemshop_variant_map.sql \
        supabase/migrations/20260503000005_nuvemshop_variant_map.rollback.sql
git commit -m "feat(ns-sync): create nuvemshop_variant_map table"
```

---

### Task 6: Migration — Tabela `nuvemshop_sync_queue`

**Files:**
- Create: `supabase/migrations/20260503000006_nuvemshop_sync_queue.sql`
- Create: `supabase/migrations/20260503000006_nuvemshop_sync_queue.rollback.sql`

- [ ] **Step 6.1: Escrever migration**

Write `supabase/migrations/20260503000006_nuvemshop_sync_queue.sql`:
```sql
-- 20260503000006_nuvemshop_sync_queue.sql
-- Fila de sincronização Modify ↔ Nuvemshop.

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

CREATE INDEX idx_ns_queue_pending ON nuvemshop_sync_queue(status, next_attempt_at)
  WHERE status = 'pending';
CREATE INDEX idx_ns_queue_integration ON nuvemshop_sync_queue(integration_id, status);
CREATE INDEX idx_ns_queue_processing ON nuvemshop_sync_queue(updated_at)
  WHERE status = 'processing';
```

- [ ] **Step 6.2: Rollback**

Write `supabase/migrations/20260503000006_nuvemshop_sync_queue.rollback.sql`:
```sql
DROP TABLE IF EXISTS nuvemshop_sync_queue CASCADE;
```

- [ ] **Step 6.3: Aplicar e verificar**

Run mesma estrutura do Step 5.3, apontando para a migration 6 e verificando a tabela.
Expected: tabela criada com 3 índices.

- [ ] **Step 6.4: Commit**

```bash
git add supabase/migrations/20260503000006_nuvemshop_sync_queue.sql \
        supabase/migrations/20260503000006_nuvemshop_sync_queue.rollback.sql
git commit -m "feat(ns-sync): create nuvemshop_sync_queue table"
```

---

### Task 7: Migrations 7-10 — Tabelas auxiliares (processed_events, order_snapshots, rate_limit_state, drift_alerts)

**Files:**
- Create: `supabase/migrations/20260503000007_nuvemshop_processed_events.sql` + rollback
- Create: `supabase/migrations/20260503000008_nuvemshop_order_snapshots.sql` + rollback
- Create: `supabase/migrations/20260503000009_nuvemshop_rate_limit_state.sql` + rollback
- Create: `supabase/migrations/20260503000010_nuvemshop_drift_alerts.sql` + rollback

- [ ] **Step 7.1: Escrever migration `nuvemshop_processed_events`**

Write `supabase/migrations/20260503000007_nuvemshop_processed_events.sql`:
```sql
-- 20260503000007_nuvemshop_processed_events.sql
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
```

Rollback: `DROP TABLE IF EXISTS nuvemshop_processed_events CASCADE;`

- [ ] **Step 7.2: Escrever migration `nuvemshop_order_snapshots`**

Write `supabase/migrations/20260503000008_nuvemshop_order_snapshots.sql`:
```sql
-- 20260503000008_nuvemshop_order_snapshots.sql
CREATE TABLE nuvemshop_order_snapshots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  integration_id uuid NOT NULL REFERENCES seller_integrations(id) ON DELETE CASCADE,
  nuvemshop_order_id bigint NOT NULL,
  payment_status text,
  items_snapshot jsonb,
  last_synced_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_integration_order UNIQUE (integration_id, nuvemshop_order_id)
);
CREATE INDEX idx_ns_order_snapshots_integration ON nuvemshop_order_snapshots(integration_id);
```

Rollback: `DROP TABLE IF EXISTS nuvemshop_order_snapshots CASCADE;`

- [ ] **Step 7.3: Escrever migration `nuvemshop_rate_limit_state`**

Write `supabase/migrations/20260503000009_nuvemshop_rate_limit_state.sql`:
```sql
-- 20260503000009_nuvemshop_rate_limit_state.sql
CREATE TABLE nuvemshop_rate_limit_state (
  integration_id uuid PRIMARY KEY REFERENCES seller_integrations(id) ON DELETE CASCADE,
  remaining int,
  reset_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now()
);
```

Rollback: `DROP TABLE IF EXISTS nuvemshop_rate_limit_state CASCADE;`

- [ ] **Step 7.4: Escrever migration `nuvemshop_drift_alerts`**

Write `supabase/migrations/20260503000010_nuvemshop_drift_alerts.sql`:
```sql
-- 20260503000010_nuvemshop_drift_alerts.sql
CREATE TABLE nuvemshop_drift_alerts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  integration_id uuid NOT NULL REFERENCES seller_integrations(id) ON DELETE CASCADE,
  detected_at timestamptz NOT NULL DEFAULT now(),
  variants_sampled int NOT NULL,
  variants_with_drift int NOT NULL,
  drift_percentage numeric(5,2) NOT NULL,
  details jsonb,
  resolved_at timestamptz
);
CREATE INDEX idx_ns_drift_alerts_unresolved ON nuvemshop_drift_alerts(integration_id, detected_at DESC)
  WHERE resolved_at IS NULL;
```

Rollback: `DROP TABLE IF EXISTS nuvemshop_drift_alerts CASCADE;`

- [ ] **Step 7.5: Aplicar todas as 4 e verificar**

Run loop similar ao Step 5.3 para cada migration. Expected: 4 tabelas criadas.

- [ ] **Step 7.6: Commit**

```bash
git add supabase/migrations/20260503000007_nuvemshop_processed_events.sql \
        supabase/migrations/20260503000007_nuvemshop_processed_events.rollback.sql \
        supabase/migrations/20260503000008_nuvemshop_order_snapshots.sql \
        supabase/migrations/20260503000008_nuvemshop_order_snapshots.rollback.sql \
        supabase/migrations/20260503000009_nuvemshop_rate_limit_state.sql \
        supabase/migrations/20260503000009_nuvemshop_rate_limit_state.rollback.sql \
        supabase/migrations/20260503000010_nuvemshop_drift_alerts.sql \
        supabase/migrations/20260503000010_nuvemshop_drift_alerts.rollback.sql
git commit -m "feat(ns-sync): create auxiliary tables (processed_events, order_snapshots, rate_limit_state, drift_alerts)"
```

---

### Task 8: Migrations 11-12 — Colunas em `seller_integrations` e `nuvemshop_product_map`

**Files:**
- Create: `supabase/migrations/20260503000011_seller_integrations_sync_enabled.sql` + rollback
- Create: `supabase/migrations/20260503000012_product_map_sync_status.sql` + rollback

- [ ] **Step 8.1: Migration sync_enabled**

Write `supabase/migrations/20260503000011_seller_integrations_sync_enabled.sql`:
```sql
ALTER TABLE seller_integrations
  ADD COLUMN IF NOT EXISTS sync_enabled boolean NOT NULL DEFAULT false;
COMMENT ON COLUMN seller_integrations.sync_enabled IS
  'Feature flag para rollout gradual do stock sync 2-way. Default false → comportamento legacy.';
```

Rollback: `ALTER TABLE seller_integrations DROP COLUMN IF EXISTS sync_enabled;`

- [ ] **Step 8.2: Migration sync_status**

Write `supabase/migrations/20260503000012_product_map_sync_status.sql`:
```sql
ALTER TABLE nuvemshop_product_map
  ADD COLUMN IF NOT EXISTS sync_status text NOT NULL DEFAULT 'ok'
    CHECK (sync_status IN ('ok','unmappable','disabled'));
COMMENT ON COLUMN nuvemshop_product_map.sync_status IS
  'Estado do sync para este produto. unmappable = backfill heurístico falhou. disabled = seller desativou manualmente.';
```

Rollback:
```sql
ALTER TABLE nuvemshop_product_map DROP COLUMN IF EXISTS sync_status;
```

- [ ] **Step 8.3: Aplicar e verificar via Management API**

Run conforme Step 5.3, verificar colunas via `information_schema.columns`. Expected: colunas presentes.

- [ ] **Step 8.4: Commit**

```bash
git add supabase/migrations/20260503000011_seller_integrations_sync_enabled.sql \
        supabase/migrations/20260503000011_seller_integrations_sync_enabled.rollback.sql \
        supabase/migrations/20260503000012_product_map_sync_status.sql \
        supabase/migrations/20260503000012_product_map_sync_status.rollback.sql
git commit -m "feat(ns-sync): add sync_enabled flag and sync_status column"
```

---

### Task 9: Migration 13 — RPC `set_inventory_quantity`

**Files:**
- Create: `supabase/migrations/20260503000013_set_inventory_quantity_rpc.sql` + rollback

- [ ] **Step 9.1: Escrever migration**

Write `supabase/migrations/20260503000013_set_inventory_quantity_rpc.sql`:
```sql
-- 20260503000013_set_inventory_quantity_rpc.sql
-- RPC para reconcile (set absoluto, não delta).
-- Usada pelo worker do nuvemshop-sync-worker em job_type='reconcile_stock_from_ns'.

CREATE OR REPLACE FUNCTION set_inventory_quantity(
  p_inventory_id uuid,
  p_new_quantity int,
  p_reason text DEFAULT 'ns_reconcile'
) RETURNS void LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
  v_previous int;
  v_product_id uuid;
BEGIN
  SELECT quantity, product_id INTO v_previous, v_product_id
  FROM product_inventory WHERE id = p_inventory_id FOR UPDATE;

  IF v_previous IS NULL THEN
    RAISE EXCEPTION 'Inventory % not found', p_inventory_id;
  END IF;

  UPDATE product_inventory
  SET quantity = p_new_quantity, updated_at = now()
  WHERE id = p_inventory_id;

  INSERT INTO stock_ledger (
    product_id, inventory_id, transaction_type,
    quantity_change, previous_quantity, new_quantity, reason
  ) VALUES (
    v_product_id, p_inventory_id, 'reconcile',
    p_new_quantity - v_previous, v_previous, p_new_quantity, p_reason
  );
END;
$$;

COMMENT ON FUNCTION set_inventory_quantity IS
  'Set absoluto de quantity para reconcile pós-cancel/refund NS. Audita em stock_ledger.';
```

Rollback: `DROP FUNCTION IF EXISTS set_inventory_quantity(uuid, int, text);`

- [ ] **Step 9.2: Aplicar e smoke test**

Run via Management API. Smoke test:
```bash
curl -sS -X POST "https://api.supabase.com/v1/projects/$PROJECT_ID/database/query" \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"query":"BEGIN; SELECT set_inventory_quantity((SELECT id FROM product_inventory LIMIT 1), 999, '"'"'test'"'"'); ROLLBACK;"}'
```
Expected: `[]` (sem erro). ROLLBACK garante que não persiste.

- [ ] **Step 9.3: Commit**

```bash
git add supabase/migrations/20260503000013_set_inventory_quantity_rpc.sql \
        supabase/migrations/20260503000013_set_inventory_quantity_rpc.rollback.sql
git commit -m "feat(ns-sync): add set_inventory_quantity RPC for reconcile"
```

---

### Task 10: Migration 14 — Modificar `import_nuvemshop_product` RPC

**Files:**
- Create: `supabase/migrations/20260503000014_import_rpc_variants.sql` + rollback

- [ ] **Step 10.1: Capturar definição atual do RPC**

Run:
```bash
curl -sS -X POST "https://api.supabase.com/v1/projects/$PROJECT_ID/database/query" \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"query":"SELECT pg_get_functiondef(oid) FROM pg_proc WHERE proname = '"'"'import_nuvemshop_product'"'"';"}' \
  > /tmp/import-rpc.json
cat /tmp/import-rpc.json | python3 -c "import json,sys; print(json.load(sys.stdin)[0][list(json.load(open('/tmp/import-rpc.json'))[0].keys())[0]])"
```
Salvar a definição em `/tmp/import-rpc.txt` para referência.

- [ ] **Step 10.2: Escrever migration que estende o RPC**

Write `supabase/migrations/20260503000014_import_rpc_variants.sql`:
```sql
-- 20260503000014_import_rpc_variants.sql
-- Modifica import_nuvemshop_product para:
-- 1. Aceitar nuvemshop_variant_id, raw_color_value, raw_size_value, is_unlimited_stock em cada item de p_inventory.
-- 2. Após INSERT em product_inventory, INSERT em nuvemshop_variant_map.
-- Backwards compat: campos ausentes ⇒ NULL ⇒ variant_map fica sem mapping (cai no backfill heurístico).

CREATE OR REPLACE FUNCTION import_nuvemshop_product(
  -- (mantém todos os args atuais — copiar exatamente da definição existente em /tmp/import-rpc.txt)
  -- + adicionar/manter:
  -- p_inventory jsonb agora pode incluir: { ..., nuvemshop_variant_id, raw_color_value, raw_size_value, is_unlimited_stock }
  -- (assinatura externa não muda — todos os campos novos viajam dentro de p_inventory jsonb)
  ...
) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
  v_product_id uuid;
  v_inv jsonb;
  v_inventory_id uuid;
  v_product_map_id uuid;
  v_ns_variant_id bigint;
BEGIN
  -- (TODO: copiar o corpo atual da função aqui, na seção que faz INSERT INTO product_inventory)

  -- Após o loop existente que insere em product_inventory, capturar v_inventory_id RETURNING id;
  -- Obter v_product_map_id da inserção em nuvemshop_product_map (provavelmente já feita anteriormente neste corpo).

  FOR v_inv IN SELECT * FROM jsonb_array_elements(p_inventory) LOOP
    -- ... INSERT existente em product_inventory RETURNING id INTO v_inventory_id ...

    v_ns_variant_id := (v_inv->>'nuvemshop_variant_id')::bigint;

    IF v_ns_variant_id IS NOT NULL THEN
      INSERT INTO nuvemshop_variant_map (
        product_map_id,
        modify_inventory_id,
        nuvemshop_variant_id,
        raw_color_value,
        raw_size_value,
        is_unlimited_stock
      ) VALUES (
        v_product_map_id,
        v_inventory_id,
        v_ns_variant_id,
        v_inv->>'raw_color_value',
        v_inv->>'raw_size_value',
        COALESCE((v_inv->>'is_unlimited_stock')::boolean, false)
      )
      ON CONFLICT (product_map_id, nuvemshop_variant_id) DO NOTHING;
    END IF;
  END LOOP;

  RETURN v_product_id;
END;
$$;
```

**ATENÇÃO:** este step exige copiar o corpo COMPLETO da função existente (de `/tmp/import-rpc.txt`) e injetar a parte nova no lugar certo. Não é um delta. É um `CREATE OR REPLACE` com o corpo total.

Rollback: re-aplicar `supabase/migrations/20260330000000_fix_import_nuvemshop_status_cast.sql` (versão anterior do RPC).

- [ ] **Step 10.3: Aplicar e smoke test**

Run via Management API. Smoke test: chamar com payload mínimo (sem variant_id) e verificar que continua funcionando.
Expected: retorna UUID de produto criado, sem erro.

- [ ] **Step 10.4: Commit**

```bash
git add supabase/migrations/20260503000014_import_rpc_variants.sql \
        supabase/migrations/20260503000014_import_rpc_variants.rollback.sql
git commit -m "feat(ns-sync): extend import_nuvemshop_product to populate nuvemshop_variant_map"
```

---

### Task 11: Migration 15 — RLS policies das tabelas novas

**Files:**
- Create: `supabase/migrations/20260503000015_rls_policies.sql` + rollback

- [ ] **Step 11.1: Escrever migration**

Write `supabase/migrations/20260503000015_rls_policies.sql`:
```sql
-- 20260503000015_rls_policies.sql
-- RLS para tabelas novas. Princípio: seller acessa só sua integração.
-- INSERT/UPDATE/DELETE: nenhuma policy para authenticated. service_role bypassa.

ALTER TABLE nuvemshop_variant_map ENABLE ROW LEVEL SECURITY;
ALTER TABLE nuvemshop_sync_queue ENABLE ROW LEVEL SECURITY;
ALTER TABLE nuvemshop_processed_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE nuvemshop_order_snapshots ENABLE ROW LEVEL SECURITY;
ALTER TABLE nuvemshop_rate_limit_state ENABLE ROW LEVEL SECURITY;
ALTER TABLE nuvemshop_drift_alerts ENABLE ROW LEVEL SECURITY;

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

CREATE POLICY "seller reads own processed_events"
ON nuvemshop_processed_events FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM seller_integrations si
    JOIN seller_profiles sp ON sp.id = si.seller_id
    WHERE si.id = nuvemshop_processed_events.integration_id
      AND sp.user_id = auth.uid()
  )
);

CREATE POLICY "seller reads own order_snapshots"
ON nuvemshop_order_snapshots FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM seller_integrations si
    JOIN seller_profiles sp ON sp.id = si.seller_id
    WHERE si.id = nuvemshop_order_snapshots.integration_id
      AND sp.user_id = auth.uid()
  )
);

CREATE POLICY "seller reads own rate_limit_state"
ON nuvemshop_rate_limit_state FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM seller_integrations si
    JOIN seller_profiles sp ON sp.id = si.seller_id
    WHERE si.id = nuvemshop_rate_limit_state.integration_id
      AND sp.user_id = auth.uid()
  )
);

CREATE POLICY "seller reads own drift_alerts"
ON nuvemshop_drift_alerts FOR SELECT TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM seller_integrations si
    JOIN seller_profiles sp ON sp.id = si.seller_id
    WHERE si.id = nuvemshop_drift_alerts.integration_id
      AND sp.user_id = auth.uid()
  )
);
```

Rollback:
```sql
DROP POLICY IF EXISTS "seller reads own variant_map" ON nuvemshop_variant_map;
DROP POLICY IF EXISTS "seller reads own sync_queue" ON nuvemshop_sync_queue;
DROP POLICY IF EXISTS "seller reads own processed_events" ON nuvemshop_processed_events;
DROP POLICY IF EXISTS "seller reads own order_snapshots" ON nuvemshop_order_snapshots;
DROP POLICY IF EXISTS "seller reads own rate_limit_state" ON nuvemshop_rate_limit_state;
DROP POLICY IF EXISTS "seller reads own drift_alerts" ON nuvemshop_drift_alerts;
ALTER TABLE nuvemshop_variant_map DISABLE ROW LEVEL SECURITY;
ALTER TABLE nuvemshop_sync_queue DISABLE ROW LEVEL SECURITY;
ALTER TABLE nuvemshop_processed_events DISABLE ROW LEVEL SECURITY;
ALTER TABLE nuvemshop_order_snapshots DISABLE ROW LEVEL SECURITY;
ALTER TABLE nuvemshop_rate_limit_state DISABLE ROW LEVEL SECURITY;
ALTER TABLE nuvemshop_drift_alerts DISABLE ROW LEVEL SECURITY;
```

- [ ] **Step 11.2: Aplicar e verificar via EXPLAIN ANALYZE em uma das policies**

Run via Management API. Em seguida:
```bash
curl -sS -X POST "https://api.supabase.com/v1/projects/$PROJECT_ID/database/query" \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"query":"EXPLAIN ANALYZE SELECT * FROM nuvemshop_sync_queue LIMIT 10;"}'
```
Expected: execution time < 50ms.

- [ ] **Step 11.3: Commit**

```bash
git add supabase/migrations/20260503000015_rls_policies.sql \
        supabase/migrations/20260503000015_rls_policies.rollback.sql
git commit -m "feat(ns-sync): add RLS policies for sync tables"
```

---

## Phase 2 — Trigger de Push (Anti-Loop)

### Task 12: Migration 16 — Function + Trigger `trg_enqueue_ns_push`

**Files:**
- Create: `supabase/migrations/20260503000016_enqueue_ns_push_trigger.sql` + rollback

- [ ] **Step 12.1: Escrever migration**

Write `supabase/migrations/20260503000016_enqueue_ns_push_trigger.sql`:
```sql
-- 20260503000016_enqueue_ns_push_trigger.sql
-- Trigger AFTER UPDATE OF quantity em product_inventory que enfileira push pra NS.
-- Gateada por seller_integrations.sync_enabled (default false → trigger é no-op).
-- Anti-loop via:
--   1. WHEN suppress flag de sessão (worker do pull seta antes do UPDATE).
--   2. Comparação NEW.quantity vs nuvemshop_variant_map.last_synced_quantity.

CREATE OR REPLACE FUNCTION enqueue_ns_push_job() RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
  v_integration_id uuid;
  v_existing_job_id uuid;
  v_sync_enabled boolean;
  v_variant_map_id uuid;
  v_last_synced int;
  v_is_unlimited boolean;
BEGIN
  SELECT vm.id, pm.integration_id, vm.last_synced_quantity, vm.is_unlimited_stock
  INTO v_variant_map_id, v_integration_id, v_last_synced, v_is_unlimited
  FROM nuvemshop_variant_map vm
  JOIN nuvemshop_product_map pm ON pm.id = vm.product_map_id
  WHERE vm.modify_inventory_id = NEW.id;

  IF v_integration_id IS NULL THEN
    SELECT pm.integration_id INTO v_integration_id
    FROM nuvemshop_product_map pm
    JOIN product_inventory pi ON pi.product_id = pm.modify_product_id
    WHERE pi.id = NEW.id
    LIMIT 1;

    IF v_integration_id IS NULL THEN
      RETURN NEW;
    END IF;

    SELECT sync_enabled INTO v_sync_enabled FROM seller_integrations WHERE id = v_integration_id;
    IF NOT COALESCE(v_sync_enabled, false) THEN
      RETURN NEW;
    END IF;

    INSERT INTO nuvemshop_sync_queue (integration_id, job_type, payload)
    VALUES (v_integration_id, 'backfill_then_push',
            jsonb_build_object('inventory_id', NEW.id, 'product_id', NEW.product_id));
    RETURN NEW;
  END IF;

  SELECT sync_enabled INTO v_sync_enabled FROM seller_integrations WHERE id = v_integration_id;
  IF NOT COALESCE(v_sync_enabled, false) THEN
    RETURN NEW;
  END IF;

  IF v_is_unlimited THEN
    RETURN NEW;
  END IF;

  IF NEW.quantity IS NOT DISTINCT FROM v_last_synced THEN
    RETURN NEW;
  END IF;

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
$$;

CREATE TRIGGER trg_enqueue_ns_push
AFTER UPDATE OF quantity ON product_inventory
FOR EACH ROW
WHEN (
  current_setting('nuvemshop.suppress_trigger', true) IS DISTINCT FROM 'true'
  AND OLD.quantity IS DISTINCT FROM NEW.quantity
)
EXECUTE FUNCTION enqueue_ns_push_job();

COMMENT ON FUNCTION enqueue_ns_push_job IS
  'Enfileira push pra NS quando quantity muda. Gateada por seller_integrations.sync_enabled (default false).';
```

Rollback:
```sql
DROP TRIGGER IF EXISTS trg_enqueue_ns_push ON product_inventory;
DROP FUNCTION IF EXISTS enqueue_ns_push_job();
```

- [ ] **Step 12.2: Aplicar e verificar trigger no-op com sync_enabled=false**

Run:
```bash
PROJECT_ID="ubbihsxoyvkprmtaqile"
TOKEN="$SUPABASE_ACCESS_TOKEN"
SQL=$(cat supabase/migrations/20260503000016_enqueue_ns_push_trigger.sql)
curl -sS -X POST "https://api.supabase.com/v1/projects/$PROJECT_ID/database/query" \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d "$(python3 -c "import json,sys; print(json.dumps({'query': sys.stdin.read()}))" <<<"$SQL")"

# Smoke test: UPDATE quantity num produto não-NS deve deixar nuvemshop_sync_queue vazia.
curl -sS -X POST "https://api.supabase.com/v1/projects/$PROJECT_ID/database/query" \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"query":"BEGIN; UPDATE product_inventory SET quantity = quantity WHERE id = (SELECT id FROM product_inventory LIMIT 1); SELECT count(*) AS jobs FROM nuvemshop_sync_queue; ROLLBACK;"}'
```
Expected: `[{"jobs":0}]` (não enfileirou nada).

- [ ] **Step 12.3: Commit**

```bash
git add supabase/migrations/20260503000016_enqueue_ns_push_trigger.sql \
        supabase/migrations/20260503000016_enqueue_ns_push_trigger.rollback.sql
git commit -m "feat(ns-sync): add trg_enqueue_ns_push trigger gated by sync_enabled flag"
```

---

## Phase 3 — Utilitários compartilhados (TDD)

### Task 13: Utilitário `match-variants.ts`

**Files:**
- Create: `src/utils/nuvemshop/sync/match-variants.ts`
- Create: `src/utils/nuvemshop/sync/__tests__/match-variants.test.ts`

- [ ] **Step 13.1: Escrever testes primeiro**

Write `src/utils/nuvemshop/sync/__tests__/match-variants.test.ts`:
```typescript
import { describe, it, expect } from 'vitest';
import { matchVariants } from '../match-variants';

interface Inv { id: string; size_name: string | null; color_name: string | null }
interface NSVar { id: number; values: string[] }

describe('matchVariants', () => {
  const inventory: Inv[] = [
    { id: 'a', size_name: 'P', color_name: 'Azul Marinho' },
    { id: 'b', size_name: 'M', color_name: 'Vermelho' },
    { id: 'c', size_name: 'P', color_name: 'Vermelho' },
  ];

  it('exact match by color+size', () => {
    const ns: NSVar = { id: 1, values: ['Azul Marinho', 'P'] };
    const res = matchVariants(ns, inventory, 0, 1);
    expect(res?.id).toBe('a');
  });

  it('matches case-insensitive when exact fails', () => {
    const ns: NSVar = { id: 2, values: ['azul marinho', 'p'] };
    const res = matchVariants(ns, inventory, 0, 1);
    expect(res?.id).toBe('a');
  });

  it('returns null when no match', () => {
    const ns: NSVar = { id: 3, values: ['Verde', 'XXG'] };
    const res = matchVariants(ns, inventory, 0, 1);
    expect(res).toBeNull();
  });

  it('matches by color only when size cannot be matched (sizeMappings preserved scenario)', () => {
    const ns: NSVar = { id: 4, values: ['Vermelho', 'pequeno'] };
    const res = matchVariants(ns, inventory, 0, 1);
    // 'pequeno' não casa com 'P' nem com 'M'. Match só por cor.
    // Como há 2 rows com Vermelho (M e P), retorna o primeiro encontrado.
    expect(res?.color_name).toBe('Vermelho');
  });
});
```

- [ ] **Step 13.2: Rodar e ver falhar**

Run: `npx vitest run src/utils/nuvemshop/sync/__tests__/match-variants.test.ts`
Expected: FAIL com "Cannot find module '../match-variants'".

- [ ] **Step 13.3: Implementar**

Write `src/utils/nuvemshop/sync/match-variants.ts`:
```typescript
export interface InventoryRow {
  id: string;
  size_name: string | null;
  color_name: string | null;
}

export interface NSVariant {
  id: number;
  values: string[];
}

export function matchVariants(
  nsVariant: NSVariant,
  inventory: InventoryRow[],
  colorIndex: number,
  sizeIndex: number,
): InventoryRow | null {
  const nsColor = nsVariant.values[colorIndex] ?? null;
  const nsSize = nsVariant.values[sizeIndex] ?? null;

  // 1. Exact match
  const exact = inventory.find(
    (r) => r.color_name === nsColor && r.size_name === nsSize,
  );
  if (exact) return exact;

  // 2. Case-insensitive both
  const ci = inventory.find(
    (r) =>
      r.color_name?.toLowerCase() === nsColor?.toLowerCase() &&
      r.size_name?.toLowerCase() === nsSize?.toLowerCase(),
  );
  if (ci) return ci;

  // 3. Color-only match (size pode ter sido mapeado no import)
  const colorOnly = inventory.find(
    (r) => r.color_name?.toLowerCase() === nsColor?.toLowerCase(),
  );
  if (colorOnly) return colorOnly;

  return null;
}
```

- [ ] **Step 13.4: Rodar e ver passar**

Run: `npx vitest run src/utils/nuvemshop/sync/__tests__/match-variants.test.ts`
Expected: PASS, 4 testes verdes.

- [ ] **Step 13.5: Commit**

```bash
git add src/utils/nuvemshop/sync/match-variants.ts \
        src/utils/nuvemshop/sync/__tests__/match-variants.test.ts
git commit -m "feat(ns-sync): add matchVariants util with TDD"
```

---

### Task 14: Utilitário `backoff.ts`

**Files:**
- Create: `src/utils/nuvemshop/sync/backoff.ts`
- Create: `src/utils/nuvemshop/sync/__tests__/backoff.test.ts`

- [ ] **Step 14.1: Testes**

Write `src/utils/nuvemshop/sync/__tests__/backoff.test.ts`:
```typescript
import { describe, it, expect } from 'vitest';
import { calculateBackoffMs } from '../backoff';

describe('calculateBackoffMs', () => {
  it('returns 1min for attempt 0', () => {
    expect(calculateBackoffMs(0)).toBe(60_000);
  });
  it('returns 5min for attempt 1', () => {
    expect(calculateBackoffMs(1)).toBe(5 * 60_000);
  });
  it('returns 15min for attempt 2', () => {
    expect(calculateBackoffMs(2)).toBe(15 * 60_000);
  });
  it('returns 1h for attempt 3', () => {
    expect(calculateBackoffMs(3)).toBe(60 * 60_000);
  });
  it('returns 6h for attempt 4', () => {
    expect(calculateBackoffMs(4)).toBe(6 * 60 * 60_000);
  });
  it('caps at 6h for attempts beyond', () => {
    expect(calculateBackoffMs(10)).toBe(6 * 60 * 60_000);
  });
});
```

- [ ] **Step 14.2: Rodar — FAIL**

Run: `npx vitest run src/utils/nuvemshop/sync/__tests__/backoff.test.ts`
Expected: FAIL.

- [ ] **Step 14.3: Implementar**

Write `src/utils/nuvemshop/sync/backoff.ts`:
```typescript
const SCHEDULE_MS = [
  60_000,           // 1min
  5 * 60_000,       // 5min
  15 * 60_000,      // 15min
  60 * 60_000,      // 1h
  6 * 60 * 60_000,  // 6h
];

export function calculateBackoffMs(attempts: number): number {
  if (attempts < 0) return SCHEDULE_MS[0];
  if (attempts >= SCHEDULE_MS.length) return SCHEDULE_MS[SCHEDULE_MS.length - 1];
  return SCHEDULE_MS[attempts];
}
```

- [ ] **Step 14.4: Rodar — PASS**

Run: `npx vitest run src/utils/nuvemshop/sync/__tests__/backoff.test.ts`
Expected: PASS.

- [ ] **Step 14.5: Commit**

```bash
git add src/utils/nuvemshop/sync/backoff.ts \
        src/utils/nuvemshop/sync/__tests__/backoff.test.ts
git commit -m "feat(ns-sync): add calculateBackoffMs util"
```

---

### Task 15: Utilitário `rate-limit.ts`

**Files:**
- Create: `src/utils/nuvemshop/sync/rate-limit.ts`
- Create: `src/utils/nuvemshop/sync/__tests__/rate-limit.test.ts`

- [ ] **Step 15.1: Testes**

Write `src/utils/nuvemshop/sync/__tests__/rate-limit.test.ts`:
```typescript
import { describe, it, expect } from 'vitest';
import { parseRateLimitHeaders, shouldPause } from '../rate-limit';

describe('parseRateLimitHeaders', () => {
  it('parses standard headers', () => {
    const h = new Headers({
      'x-rate-limit-limit': '40',
      'x-rate-limit-remaining': '10',
      'x-rate-limit-reset': '5000',
    });
    const r = parseRateLimitHeaders(h);
    expect(r).toEqual({ limit: 40, remaining: 10, resetMs: 5000 });
  });

  it('returns null when headers missing', () => {
    const h = new Headers();
    expect(parseRateLimitHeaders(h)).toBeNull();
  });
});

describe('shouldPause', () => {
  it('pauses when remaining below threshold', () => {
    expect(shouldPause({ limit: 40, remaining: 4, resetMs: 1000 }, 5)).toBe(true);
  });
  it('does not pause when remaining at/above threshold', () => {
    expect(shouldPause({ limit: 40, remaining: 5, resetMs: 1000 }, 5)).toBe(false);
    expect(shouldPause({ limit: 40, remaining: 30, resetMs: 1000 }, 5)).toBe(false);
  });
});
```

- [ ] **Step 15.2: FAIL**

Run: `npx vitest run src/utils/nuvemshop/sync/__tests__/rate-limit.test.ts`
Expected: FAIL.

- [ ] **Step 15.3: Implementar**

Write `src/utils/nuvemshop/sync/rate-limit.ts`:
```typescript
export interface RateLimitInfo {
  limit: number;
  remaining: number;
  resetMs: number;
}

export function parseRateLimitHeaders(headers: Headers): RateLimitInfo | null {
  const limit = headers.get('x-rate-limit-limit');
  const remaining = headers.get('x-rate-limit-remaining');
  const reset = headers.get('x-rate-limit-reset');
  if (!limit || !remaining || !reset) return null;
  return {
    limit: Number(limit),
    remaining: Number(remaining),
    resetMs: Number(reset),
  };
}

export function shouldPause(info: RateLimitInfo, threshold = 5): boolean {
  return info.remaining < threshold;
}
```

- [ ] **Step 15.4: PASS + commit**

Run tests + commit:
```bash
npx vitest run src/utils/nuvemshop/sync/__tests__/rate-limit.test.ts
git add src/utils/nuvemshop/sync/rate-limit.ts \
        src/utils/nuvemshop/sync/__tests__/rate-limit.test.ts
git commit -m "feat(ns-sync): add rate-limit parser util"
```

---

### Task 16: Utilitário `hmac.ts` (validação HMAC-SHA256 do webhook NS)

**Files:**
- Create: `src/utils/nuvemshop/sync/hmac.ts`
- Create: `src/utils/nuvemshop/sync/__tests__/hmac.test.ts`

- [ ] **Step 16.1: Testes**

Write `src/utils/nuvemshop/sync/__tests__/hmac.test.ts`:
```typescript
import { describe, it, expect } from 'vitest';
import { computeHmac, validateHmac } from '../hmac';

const SECRET = 'test-secret-123';
const BODY = '{"event":"order/paid","store_id":1,"id":42}';
// HMAC-SHA256 esperado calculado offline com:
//   echo -n '{"event":"order/paid","store_id":1,"id":42}' | openssl dgst -sha256 -hmac 'test-secret-123' -hex
// Verificado em 2026-05-02 — não regerar a menos que BODY ou SECRET mudem.
const EXPECTED_HEX = '743e14ec00cb7ccc86acd9811e5cad5f364d590e663e072101ff346acb5a28d1';

describe('computeHmac', () => {
  it('computes SHA256 HMAC of body with secret', async () => {
    const hex = await computeHmac(BODY, SECRET);
    expect(hex).toBe(EXPECTED_HEX);
  });
});

describe('validateHmac', () => {
  it('returns true for valid signature', async () => {
    expect(await validateHmac(BODY, EXPECTED_HEX, SECRET)).toBe(true);
  });
  it('returns false for invalid signature', async () => {
    expect(await validateHmac(BODY, 'invalid', SECRET)).toBe(false);
  });
  it('uses constant-time comparison (length mismatch returns false fast)', async () => {
    expect(await validateHmac(BODY, 'short', SECRET)).toBe(false);
  });
});
```

**Verificação:** o valor `743e14ec00cb7ccc86acd9811e5cad5f364d590e663e072101ff346acb5a28d1` foi computado e validado em 2026-05-02. Se mudar BODY ou SECRET, recomputar com:
```bash
echo -n '{"event":"order/paid","store_id":1,"id":42}' | openssl dgst -sha256 -hmac 'test-secret-123' -hex | awk '{print $2}'
```

- [ ] **Step 16.2: FAIL**

Run: `npx vitest run src/utils/nuvemshop/sync/__tests__/hmac.test.ts`
Expected: FAIL (módulo não existe).

- [ ] **Step 16.3: Implementar (browser-compatible WebCrypto)**

Write `src/utils/nuvemshop/sync/hmac.ts`:
```typescript
export async function computeHmac(body: string, secret: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(body));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function validateHmac(
  body: string,
  signatureHex: string,
  secret: string,
): Promise<boolean> {
  const expected = await computeHmac(body, secret);
  if (expected.length !== signatureHex.length) return false;
  // Constant-time compare
  let mismatch = 0;
  for (let i = 0; i < expected.length; i++) {
    mismatch |= expected.charCodeAt(i) ^ signatureHex.charCodeAt(i);
  }
  return mismatch === 0;
}
```

- [ ] **Step 16.4: PASS + commit**

```bash
npx vitest run src/utils/nuvemshop/sync/__tests__/hmac.test.ts
git add src/utils/nuvemshop/sync/hmac.ts \
        src/utils/nuvemshop/sync/__tests__/hmac.test.ts
git commit -m "feat(ns-sync): add HMAC-SHA256 validator (WebCrypto)"
```

---

### Task 17: Utilitário `snapshot-diff.ts` + barrel export

**Files:**
- Create: `src/utils/nuvemshop/sync/snapshot-diff.ts`
- Create: `src/utils/nuvemshop/sync/__tests__/snapshot-diff.test.ts`
- Create: `src/utils/nuvemshop/sync/index.ts`

- [ ] **Step 17.1: Testes**

Write `src/utils/nuvemshop/sync/__tests__/snapshot-diff.test.ts`:
```typescript
import { describe, it, expect } from 'vitest';
import { diffOrderItems, OrderItemSnapshot } from '../snapshot-diff';

describe('diffOrderItems', () => {
  it('returns empty when nothing changed', () => {
    const before: OrderItemSnapshot[] = [{ variant_id: 1, quantity: 2, refunded_quantity: 0 }];
    const after = [{ variant_id: 1, quantity: 2, refunded_quantity: 0 }];
    expect(diffOrderItems(before, after)).toEqual([]);
  });

  it('detects partial refund', () => {
    const before = [{ variant_id: 1, quantity: 2, refunded_quantity: 0 }];
    const after = [{ variant_id: 1, quantity: 2, refunded_quantity: 1 }];
    expect(diffOrderItems(before, after)).toEqual([
      { variant_id: 1, refunded_delta: 1 },
    ]);
  });

  it('detects new item (initial sync)', () => {
    const before: OrderItemSnapshot[] = [];
    const after = [{ variant_id: 1, quantity: 2, refunded_quantity: 0 }];
    expect(diffOrderItems(before, after)).toEqual([
      { variant_id: 1, refunded_delta: 0 },
    ]);
  });
});
```

- [ ] **Step 17.2: FAIL**

Run vitest. Expected FAIL.

- [ ] **Step 17.3: Implementar**

Write `src/utils/nuvemshop/sync/snapshot-diff.ts`:
```typescript
export interface OrderItemSnapshot {
  variant_id: number;
  quantity: number;
  refunded_quantity: number;
}

export interface ItemDiff {
  variant_id: number;
  refunded_delta: number;
}

export function diffOrderItems(
  before: OrderItemSnapshot[],
  after: OrderItemSnapshot[],
): ItemDiff[] {
  const beforeMap = new Map(before.map((i) => [i.variant_id, i]));
  const diffs: ItemDiff[] = [];
  for (const a of after) {
    const b = beforeMap.get(a.variant_id);
    if (!b) {
      diffs.push({ variant_id: a.variant_id, refunded_delta: a.refunded_quantity });
      continue;
    }
    if (a.refunded_quantity !== b.refunded_quantity) {
      diffs.push({
        variant_id: a.variant_id,
        refunded_delta: a.refunded_quantity - b.refunded_quantity,
      });
    }
  }
  return diffs;
}
```

- [ ] **Step 17.4: Barrel export**

Write `src/utils/nuvemshop/sync/index.ts`:
```typescript
export * from './match-variants';
export * from './backoff';
export * from './rate-limit';
export * from './hmac';
export * from './snapshot-diff';
```

- [ ] **Step 17.5: PASS + commit**

```bash
npx vitest run src/utils/nuvemshop/sync/
git add src/utils/nuvemshop/sync/snapshot-diff.ts \
        src/utils/nuvemshop/sync/__tests__/snapshot-diff.test.ts \
        src/utils/nuvemshop/sync/index.ts
git commit -m "feat(ns-sync): add snapshot-diff util + barrel export"
```

---

## Phase 4 — Edge Function: `nuvemshop-webhook`

### Task 18: Edge function que recebe webhooks NS

**Files:**
- Create: `supabase/functions/nuvemshop-webhook/index.ts`
- Create: `supabase/functions/nuvemshop-webhook/hmac.ts` (mirror do `src/utils/nuvemshop/sync/hmac.ts` — Deno não compartilha node_modules)

- [ ] **Step 18.1: Copiar hmac.ts para o contexto Deno**

Write `supabase/functions/nuvemshop-webhook/hmac.ts`:
```typescript
// Deno-compatible HMAC validator. Mesma lógica de src/utils/nuvemshop/sync/hmac.ts
export async function computeHmac(body: string, secret: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(body));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function validateHmac(body: string, signatureHex: string, secret: string): Promise<boolean> {
  const expected = await computeHmac(body, secret);
  if (expected.length !== signatureHex.length) return false;
  let mismatch = 0;
  for (let i = 0; i < expected.length; i++) {
    mismatch |= expected.charCodeAt(i) ^ signatureHex.charCodeAt(i);
  }
  return mismatch === 0;
}
```

- [ ] **Step 18.2: Escrever index.ts**

Write `supabase/functions/nuvemshop-webhook/index.ts`:
```typescript
import { createClient } from 'npm:@supabase/supabase-js@2';
import { validateHmac } from './hmac.ts';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const NUVEMSHOP_CLIENT_SECRET = Deno.env.get('NUVEMSHOP_CLIENT_SECRET')!;

const supabaseAdmin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

const SUPPORTED_EVENTS = new Set([
  'order/paid',
  'order/updated',
  'order/cancelled',
  'order/voided',
  'app/uninstalled',
]);

const JOB_TYPE_BY_EVENT: Record<string, string> = {
  'order/paid': 'pull_stock_from_ns',
  'order/updated': 'reconcile_stock_from_ns',
  'order/cancelled': 'reconcile_stock_from_ns',
  'order/voided': 'reconcile_stock_from_ns',
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return jsonResponse({ error: 'method_not_allowed' }, 405);

  const rawBody = await req.text();
  const signature = req.headers.get('x-linkedstore-hmac-sha256');

  if (!signature) return jsonResponse({ error: 'missing_signature' }, 401);
  const valid = await validateHmac(rawBody, signature, NUVEMSHOP_CLIENT_SECRET);
  if (!valid) return jsonResponse({ error: 'invalid_signature' }, 401);

  let payload: { event?: string; store_id?: number; id?: number };
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return jsonResponse({ error: 'invalid_json' }, 400);
  }

  const { event, store_id, id: resourceId } = payload;
  if (!event || !store_id || !resourceId) {
    return jsonResponse({ error: 'missing_fields' }, 400);
  }
  if (!SUPPORTED_EVENTS.has(event)) {
    return jsonResponse({ ignored: true }, 200);
  }

  const { data: integration, error: intErr } = await supabaseAdmin
    .from('seller_integrations')
    .select('id, is_active, sync_enabled')
    .eq('platform', 'nuvemshop')
    .eq('platform_store_id', String(store_id))
    .maybeSingle();

  if (intErr || !integration) {
    console.log(JSON.stringify({ event: 'unknown_store', store_id }));
    return jsonResponse({ ignored: true }, 200);
  }

  // Idempotência
  const { error: idemErr } = await supabaseAdmin
    .from('nuvemshop_processed_events')
    .insert({
      integration_id: integration.id,
      event_type: event,
      resource_id: resourceId,
      occurred_at: new Date().toISOString(),
    });

  if (idemErr && idemErr.code === '23505') {
    return jsonResponse({ duplicate: true }, 200);
  }
  if (idemErr) {
    console.error(JSON.stringify({ event: 'idempotency_insert_failed', error: idemErr.message }));
    return jsonResponse({ error: 'internal' }, 500);
  }

  // app/uninstalled: desativa integração
  if (event === 'app/uninstalled') {
    await supabaseAdmin
      .from('seller_integrations')
      .update({ is_active: false, sync_enabled: false })
      .eq('id', integration.id);
    return jsonResponse({ uninstalled: true }, 200);
  }

  if (!integration.sync_enabled) {
    return jsonResponse({ sync_disabled: true }, 200);
  }

  const jobType = JOB_TYPE_BY_EVENT[event];
  if (!jobType) {
    return jsonResponse({ ignored: true }, 200);
  }

  await supabaseAdmin.from('nuvemshop_sync_queue').insert({
    integration_id: integration.id,
    job_type: jobType,
    payload: { ns_order_id: resourceId, event },
  });

  return jsonResponse({ enqueued: true }, 200);
});
```

- [ ] **Step 18.3: Deploy via Management API**

Run:
```bash
PROJECT_ID="ubbihsxoyvkprmtaqile"
TOKEN="$SUPABASE_ACCESS_TOKEN"
cd supabase/functions/nuvemshop-webhook
zip -r /tmp/nuvemshop-webhook.zip .
# Deploy via Management API:
# (verificar endpoint exato em https://api.supabase.com/api/v1/spec)
curl -sS -X POST "https://api.supabase.com/v1/projects/$PROJECT_ID/functions" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"slug":"nuvemshop-webhook","name":"Nuvemshop Webhook Handler","verify_jwt":false}' || true
# (Deploy do bundle: ver reference_supabase_edge_function_deploy do memory)
```

(Memory: ver `reference_supabase_edge_function_deploy.md` para fluxo POST `/functions/deploy` multipart.)

- [ ] **Step 18.4: Configurar env var NUVEMSHOP_CLIENT_SECRET**

Run:
```bash
curl -sS -X POST "https://api.supabase.com/v1/projects/$PROJECT_ID/secrets" \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '[{"name":"NUVEMSHOP_CLIENT_SECRET","value":"<client_secret_real_da_app>"}]'
```

- [ ] **Step 18.5: Smoke test — POST com HMAC válido**

Run:
```bash
SECRET="<client_secret>"
BODY='{"event":"order/paid","store_id":12345,"id":99999}'
SIG=$(echo -n "$BODY" | openssl dgst -sha256 -hmac "$SECRET" -hex | awk '{print $2}')
curl -sS -X POST "https://ubbihsxoyvkprmtaqile.supabase.co/functions/v1/nuvemshop-webhook" \
  -H "Content-Type: application/json" \
  -H "x-linkedstore-hmac-sha256: $SIG" \
  -d "$BODY"
```
Expected: `{"ignored":true}` (store_id desconhecido) — confirma que HMAC validou.

- [ ] **Step 18.6: Smoke test — HMAC inválido**

Run mesma curl com signature errada. Expected: `{"error":"invalid_signature"}` HTTP 401.

- [ ] **Step 18.7: Commit**

```bash
git add supabase/functions/nuvemshop-webhook/
git commit -m "feat(ns-sync): add nuvemshop-webhook edge function with HMAC validation + idempotency"
```

---

## Phase 5 — Edge Function: `nuvemshop-sync-worker`

### Task 19: Worker — esqueleto e seleção concorrente de jobs

**Files:**
- Create: `supabase/functions/nuvemshop-sync-worker/index.ts`
- Create: `supabase/functions/nuvemshop-sync-worker/process-job.ts`
- Create: `supabase/functions/nuvemshop-sync-worker/rate-limit.ts` (mirror)
- Create: `supabase/functions/nuvemshop-sync-worker/backoff.ts` (mirror)

- [ ] **Step 19.1: Copiar utilitários para contexto Deno**

Run: copiar `src/utils/nuvemshop/sync/rate-limit.ts` e `backoff.ts` para `supabase/functions/nuvemshop-sync-worker/` mantendo lógica idêntica (sem imports React).

- [ ] **Step 19.2: Esqueleto do worker (fetch + claim)**

Write `supabase/functions/nuvemshop-sync-worker/index.ts`:
```typescript
import { createClient } from 'npm:@supabase/supabase-js@2';
import { processJob } from './process-job.ts';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const supabaseAdmin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

const BATCH_SIZE = 50;

Deno.serve(async () => {
  const { data: jobs, error } = await supabaseAdmin.rpc('claim_ns_sync_jobs', {
    p_limit: BATCH_SIZE,
  });

  if (error) {
    console.error(JSON.stringify({ event: 'claim_failed', error: error.message }));
    return new Response('error', { status: 500 });
  }

  const results = await Promise.allSettled((jobs ?? []).map(processJob));
  const summary = {
    claimed: jobs?.length ?? 0,
    fulfilled: results.filter((r) => r.status === 'fulfilled').length,
    rejected: results.filter((r) => r.status === 'rejected').length,
  };
  console.log(JSON.stringify({ event: 'tick_complete', ...summary }));
  return new Response(JSON.stringify(summary), {
    headers: { 'Content-Type': 'application/json' },
  });
});
```

- [ ] **Step 19.3: RPC `claim_ns_sync_jobs` (FOR UPDATE SKIP LOCKED)**

Write inline migration `supabase/migrations/20260503000016b_claim_ns_sync_jobs_rpc.sql` (parte da Phase 2 lógica, deploy aqui):
```sql
CREATE OR REPLACE FUNCTION claim_ns_sync_jobs(p_limit int)
RETURNS SETOF nuvemshop_sync_queue
LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  RETURN QUERY
  WITH next_jobs AS (
    SELECT id FROM nuvemshop_sync_queue
    WHERE status = 'pending' AND next_attempt_at <= now()
    ORDER BY next_attempt_at
    LIMIT p_limit
    FOR UPDATE SKIP LOCKED
  )
  UPDATE nuvemshop_sync_queue q
  SET status = 'processing', updated_at = now(), attempts = attempts + 1
  FROM next_jobs nj
  WHERE q.id = nj.id
  RETURNING q.*;
END;
$$;
```

Aplicar via Management API + commit.

- [ ] **Step 19.4: Implementar `process-job.ts` — switch por job_type**

Write `supabase/functions/nuvemshop-sync-worker/process-job.ts`:
```typescript
import { createClient } from 'npm:@supabase/supabase-js@2';

const supabaseAdmin = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
);

interface Job {
  id: string;
  integration_id: string;
  job_type: 'push_stock_to_ns' | 'pull_stock_from_ns' | 'reconcile_stock_from_ns' | 'backfill_then_push';
  payload: Record<string, unknown>;
  attempts: number;
  max_attempts: number;
}

export async function processJob(job: Job): Promise<void> {
  try {
    switch (job.job_type) {
      case 'push_stock_to_ns':
        await processPush(job);
        break;
      case 'pull_stock_from_ns':
        await processPull(job);
        break;
      case 'reconcile_stock_from_ns':
        await processReconcile(job);
        break;
      case 'backfill_then_push':
        await processBackfillThenPush(job);
        break;
    }
    await supabaseAdmin
      .from('nuvemshop_sync_queue')
      .update({ status: 'completed', completed_at: new Date().toISOString(), updated_at: new Date().toISOString() })
      .eq('id', job.id);
  } catch (e) {
    await markFailed(job, (e as Error).message);
  }
}

async function markFailed(job: Job, errorMsg: string) {
  const isLastAttempt = job.attempts >= job.max_attempts;
  const backoffMs = calculateBackoffMs(job.attempts);
  const nextAttempt = new Date(Date.now() + backoffMs).toISOString();
  await supabaseAdmin
    .from('nuvemshop_sync_queue')
    .update({
      status: isLastAttempt ? 'failed' : 'pending',
      next_attempt_at: nextAttempt,
      last_error: errorMsg,
      updated_at: new Date().toISOString(),
    })
    .eq('id', job.id);
}

function calculateBackoffMs(attempts: number): number {
  const schedule = [60_000, 5*60_000, 15*60_000, 60*60_000, 6*60*60_000];
  return schedule[Math.min(attempts, schedule.length-1)];
}

async function processPush(job: Job): Promise<void> {
  // (implementar em Task 20)
  throw new Error('not_implemented_yet');
}
async function processPull(job: Job): Promise<void> {
  // (implementar em Task 21)
  throw new Error('not_implemented_yet');
}
async function processReconcile(job: Job): Promise<void> {
  // (implementar em Task 22)
  throw new Error('not_implemented_yet');
}
async function processBackfillThenPush(job: Job): Promise<void> {
  // (implementar em Task 23)
  throw new Error('not_implemented_yet');
}
```

- [ ] **Step 19.5: Deploy + smoke test (worker tick com queue vazia)**

Deploy via Management API. Smoke:
```bash
curl -sS -X POST "https://ubbihsxoyvkprmtaqile.supabase.co/functions/v1/nuvemshop-sync-worker" \
  -H "Authorization: Bearer $SERVICE_ROLE_KEY"
```
Expected: `{"claimed":0,"fulfilled":0,"rejected":0}`.

- [ ] **Step 19.6: Commit**

```bash
git add supabase/functions/nuvemshop-sync-worker/ \
        supabase/migrations/20260503000016b_claim_ns_sync_jobs_rpc.sql
git commit -m "feat(ns-sync): worker skeleton with FOR UPDATE SKIP LOCKED claim"
```

---

### Task 20: Worker — implementar `processPush`

**Files:**
- Modify: `supabase/functions/nuvemshop-sync-worker/process-job.ts`

- [ ] **Step 20.1: Implementar `processPush` (PATCH /products/stock-price em batch)**

Modify `processPush` em `process-job.ts`:
```typescript
async function processPush(job: Job): Promise<void> {
  // Carrega variant_map + inventory + integration token
  const { variant_map_id, inventory_id } = job.payload as {
    variant_map_id: string;
    inventory_id: string;
  };

  const { data: vmRow } = await supabaseAdmin
    .from('nuvemshop_variant_map')
    .select(`
      id, nuvemshop_variant_id, last_synced_quantity, is_unlimited_stock,
      product_map:nuvemshop_product_map!inner(nuvemshop_product_id),
      inventory:product_inventory!inner(quantity)
    `)
    .eq('id', variant_map_id)
    .single();

  if (!vmRow) throw new Error('variant_map_not_found');
  if (vmRow.is_unlimited_stock) {
    return; // skip — NS infinito, não atualizar
  }

  const newQty = (vmRow.inventory as any).quantity;
  if (newQty === vmRow.last_synced_quantity) return; // já sincronizado

  // Carrega token NS via RPC get_seller_integration
  const { data: tok, error: tokErr } = await supabaseAdmin.rpc('get_seller_integration', {
    p_integration_id: job.integration_id,
  });
  if (tokErr || !tok?.access_token) throw new Error('token_unavailable');

  const storeId = tok.platform_store_id;
  const accessToken = tok.access_token;
  const productId = (vmRow.product_map as any).nuvemshop_product_id;
  const variantId = vmRow.nuvemshop_variant_id;

  // PATCH inventory_levels via NS API (single variant per call inicialmente; bulk em fase 2)
  const url = `https://api.nuvemshop.com.br/v1/${storeId}/products/${productId}/variants/${variantId}`;
  const body = JSON.stringify({ stock: newQty }); // legacy field, NS aceita backwards compat

  const res = await fetch(url, {
    method: 'PUT',
    headers: {
      'Authentication': `bearer ${accessToken}`,
      'Content-Type': 'application/json',
      'User-Agent': 'Modify (contato@modifybr.com.br)',
    },
    body,
  });

  if (res.status === 401) throw new Error('token_expired');
  if (res.status === 404) throw new Error('ns_variant_not_found');
  if (res.status === 429) {
    // rate limited — guardar reset e re-enfileirar
    await persistRateLimit(job.integration_id, res.headers);
    throw new Error('rate_limited');
  }
  if (!res.ok) throw new Error(`ns_api_error_${res.status}`);

  await persistRateLimit(job.integration_id, res.headers);

  await supabaseAdmin
    .from('nuvemshop_variant_map')
    .update({ last_synced_quantity: newQty, updated_at: new Date().toISOString() })
    .eq('id', variant_map_id);
}

async function persistRateLimit(integrationId: string, headers: Headers) {
  const limit = headers.get('x-rate-limit-limit');
  const remaining = headers.get('x-rate-limit-remaining');
  const reset = headers.get('x-rate-limit-reset');
  if (!limit || !remaining || !reset) return;
  await supabaseAdmin.from('nuvemshop_rate_limit_state').upsert({
    integration_id: integrationId,
    remaining: Number(remaining),
    reset_at: new Date(Date.now() + Number(reset)).toISOString(),
    updated_at: new Date().toISOString(),
  });
}
```

- [ ] **Step 20.2: Deploy + smoke test em loja de teste NS**

(Para piloto.) Habilitar `sync_enabled=true` para 1 integração de teste. UPDATE manual em `product_inventory.quantity` deve disparar trigger → enfileirar job → worker processa → PUT na NS.

- [ ] **Step 20.3: Commit**

```bash
git add supabase/functions/nuvemshop-sync-worker/process-job.ts
git commit -m "feat(ns-sync): implement processPush job handler"
```

---

### Task 21: Worker — implementar `processPull`

**Files:**
- Modify: `supabase/functions/nuvemshop-sync-worker/process-job.ts`

- [ ] **Step 21.1: Implementar `processPull`**

Modify `processPull`:
```typescript
async function processPull(job: Job): Promise<void> {
  const { ns_order_id } = job.payload as { ns_order_id: number };

  const { data: tok, error: tokErr } = await supabaseAdmin.rpc('get_seller_integration', {
    p_integration_id: job.integration_id,
  });
  if (tokErr || !tok?.access_token) throw new Error('token_unavailable');

  const storeId = tok.platform_store_id;
  const accessToken = tok.access_token;

  // GET /orders/{id}
  const res = await fetch(`https://api.nuvemshop.com.br/v1/${storeId}/orders/${ns_order_id}`, {
    headers: {
      'Authentication': `bearer ${accessToken}`,
      'User-Agent': 'Modify (contato@modifybr.com.br)',
    },
  });
  if (!res.ok) throw new Error(`ns_order_fetch_${res.status}`);
  const order = await res.json();

  // Para cada line item, buscar variant_map e decrementar Modify
  for (const item of order.products ?? []) {
    const { data: vm } = await supabaseAdmin
      .from('nuvemshop_variant_map')
      .select('id, modify_inventory_id, product_map_id')
      .eq('nuvemshop_variant_id', item.variant_id)
      .maybeSingle();

    if (!vm) {
      console.log(JSON.stringify({ event: 'pull_skip_no_variant_map', ns_variant: item.variant_id }));
      continue;
    }

    // SET LOCAL para suprimir trigger nossa
    await supabaseAdmin.rpc('decrement_inventory_with_suppress', {
      p_inventory_id: vm.modify_inventory_id,
      p_quantity: item.quantity,
    });
  }

  // Salva snapshot para diff de refund parcial
  await supabaseAdmin.from('nuvemshop_order_snapshots').upsert({
    integration_id: job.integration_id,
    nuvemshop_order_id: ns_order_id,
    payment_status: order.payment_status,
    items_snapshot: (order.products ?? []).map((p: any) => ({
      variant_id: p.variant_id,
      quantity: p.quantity,
      refunded_quantity: 0,
    })),
  });
}
```

- [ ] **Step 21.2: Criar RPC `decrement_inventory_with_suppress`**

Add migration `supabase/migrations/20260503000016c_decrement_with_suppress_rpc.sql`:
```sql
CREATE OR REPLACE FUNCTION decrement_inventory_with_suppress(
  p_inventory_id uuid,
  p_quantity int
) RETURNS void LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_new_qty int;
  v_variant_map_id uuid;
BEGIN
  PERFORM set_config('nuvemshop.suppress_trigger', 'true', true);

  UPDATE product_inventory
  SET quantity = GREATEST(0, quantity - p_quantity), updated_at = now()
  WHERE id = p_inventory_id
  RETURNING quantity INTO v_new_qty;

  -- IMPORTANTE (code-review Important #1, 2026-05-02): atualizar
  -- last_synced_quantity em variant_map para que, mesmo que o suppress
  -- não tenha pegado por algum motivo, o trigger trg_enqueue_ns_push
  -- veja "já sincronizado" e não enfileire push echo.
  UPDATE nuvemshop_variant_map
  SET last_synced_quantity = v_new_qty, updated_at = now()
  WHERE modify_inventory_id = p_inventory_id;
END;
$$;
```

Aplicar via Management API.

- [ ] **Step 21.3: Commit**

```bash
git add supabase/functions/nuvemshop-sync-worker/process-job.ts \
        supabase/migrations/20260503000016c_decrement_with_suppress_rpc.sql
git commit -m "feat(ns-sync): implement processPull + decrement_with_suppress RPC"
```

---

### Task 22: Worker — implementar `processReconcile` (cancel/refund NS)

**Files:**
- Modify: `supabase/functions/nuvemshop-sync-worker/process-job.ts`

- [ ] **Step 22.1: Implementar `processReconcile`**

Modify `processReconcile`:
```typescript
async function processReconcile(job: Job): Promise<void> {
  const { ns_order_id } = job.payload as { ns_order_id: number };

  const { data: tok } = await supabaseAdmin.rpc('get_seller_integration', {
    p_integration_id: job.integration_id,
  });
  if (!tok?.access_token) throw new Error('token_unavailable');

  // GET order para entender items afetados
  const orderRes = await fetch(
    `https://api.nuvemshop.com.br/v1/${tok.platform_store_id}/orders/${ns_order_id}`,
    { headers: { 'Authentication': `bearer ${tok.access_token}` } },
  );
  if (!orderRes.ok) throw new Error(`ns_order_fetch_${orderRes.status}`);
  const order = await orderRes.json();

  // Para cada item, GET na variant para estado autoritativo
  for (const item of order.products ?? []) {
    const { data: vm } = await supabaseAdmin
      .from('nuvemshop_variant_map')
      .select('id, modify_inventory_id')
      .eq('nuvemshop_variant_id', item.variant_id)
      .maybeSingle();
    if (!vm) continue;

    const productId = item.product_id;
    const varRes = await fetch(
      `https://api.nuvemshop.com.br/v1/${tok.platform_store_id}/products/${productId}/variants/${item.variant_id}`,
      { headers: { 'Authentication': `bearer ${tok.access_token}` } },
    );
    if (!varRes.ok) continue;
    const variant = await varRes.json();
    const nsStock = variant.stock === '' ? null : Number(variant.stock);
    if (nsStock === null) continue; // estoque infinito

    // Set absoluto via RPC com suppress
    await supabaseAdmin.rpc('set_inventory_with_suppress', {
      p_inventory_id: vm.modify_inventory_id,
      p_new_quantity: nsStock,
      p_reason: 'ns_reconcile',
    });
  }

  // Atualizar snapshot
  await supabaseAdmin.from('nuvemshop_order_snapshots').upsert({
    integration_id: job.integration_id,
    nuvemshop_order_id: ns_order_id,
    payment_status: order.payment_status,
    items_snapshot: (order.products ?? []).map((p: any) => ({
      variant_id: p.variant_id,
      quantity: p.quantity,
      refunded_quantity: p.quantity_refunded ?? 0,
    })),
    last_synced_at: new Date().toISOString(),
  });
}
```

- [ ] **Step 22.2: RPC `set_inventory_with_suppress`**

Add migration `supabase/migrations/20260503000016d_set_with_suppress_rpc.sql`:
```sql
CREATE OR REPLACE FUNCTION set_inventory_with_suppress(
  p_inventory_id uuid,
  p_new_quantity int,
  p_reason text DEFAULT 'ns_reconcile'
) RETURNS void LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM set_config('nuvemshop.suppress_trigger', 'true', true);
  PERFORM set_inventory_quantity(p_inventory_id, p_new_quantity, p_reason);

  -- IMPORTANTE (code-review Important #1, 2026-05-02): atualizar
  -- last_synced_quantity em variant_map junto, para defesa em camadas.
  UPDATE nuvemshop_variant_map
  SET last_synced_quantity = p_new_quantity, updated_at = now()
  WHERE modify_inventory_id = p_inventory_id;
END;
$$;
```

Aplicar.

- [ ] **Step 22.3: Commit**

```bash
git add supabase/functions/nuvemshop-sync-worker/process-job.ts \
        supabase/migrations/20260503000016d_set_with_suppress_rpc.sql
git commit -m "feat(ns-sync): implement processReconcile via authoritative GET"
```

---

### Task 23: Worker — implementar `processBackfillThenPush`

**Files:**
- Modify: `supabase/functions/nuvemshop-sync-worker/process-job.ts`

- [ ] **Step 23.1: Implementar `processBackfillThenPush`**

Modify:
```typescript
async function processBackfillThenPush(job: Job): Promise<void> {
  const { inventory_id, product_id } = job.payload as { inventory_id: string; product_id: string };

  // Encontra product_map
  const { data: pm } = await supabaseAdmin
    .from('nuvemshop_product_map')
    .select('id, nuvemshop_product_id')
    .eq('modify_product_id', product_id)
    .eq('integration_id', job.integration_id)
    .maybeSingle();
  if (!pm) throw new Error('product_map_not_found');

  // GET produto na NS
  const { data: tok } = await supabaseAdmin.rpc('get_seller_integration', {
    p_integration_id: job.integration_id,
  });
  if (!tok?.access_token) throw new Error('token_unavailable');

  const prodRes = await fetch(
    `https://api.nuvemshop.com.br/v1/${tok.platform_store_id}/products/${pm.nuvemshop_product_id}`,
    { headers: { 'Authentication': `bearer ${tok.access_token}` } },
  );
  if (!prodRes.ok) throw new Error(`ns_product_fetch_${prodRes.status}`);
  const product = await prodRes.json();

  // Busca rows de product_inventory deste produto
  const { data: invRows } = await supabaseAdmin
    .from('product_inventory')
    .select('id, size_name, color_name')
    .eq('product_id', product_id);
  if (!invRows) throw new Error('inventory_not_found');

  // Tenta match para cada NS variant
  const colorIdx = (product.attributes ?? []).findIndex((a: any) =>
    String(a).toLowerCase().includes('cor') || String(a).toLowerCase().includes('color'));
  const sizeIdx = (product.attributes ?? []).findIndex((a: any) =>
    String(a).toLowerCase().includes('tamanho') || String(a).toLowerCase().includes('size'));

  let matched = 0;
  for (const v of product.variants ?? []) {
    const inv = matchInventoryVariant(v, invRows, colorIdx, sizeIdx);
    if (inv) {
      await supabaseAdmin.from('nuvemshop_variant_map').insert({
        product_map_id: pm.id,
        modify_inventory_id: inv.id,
        nuvemshop_variant_id: v.id,
        raw_color_value: v.values?.[colorIdx] ?? null,
        raw_size_value: v.values?.[sizeIdx] ?? null,
        is_unlimited_stock: v.stock === '',
      });
      matched++;
    }
  }

  if (matched === 0) {
    await supabaseAdmin
      .from('nuvemshop_product_map')
      .update({ sync_status: 'unmappable' })
      .eq('id', pm.id);
    return;
  }

  // Re-enfileira push agora que variant_map existe
  await supabaseAdmin.from('nuvemshop_sync_queue').insert({
    integration_id: job.integration_id,
    job_type: 'push_stock_to_ns',
    payload: { inventory_id },
  });
}

function matchInventoryVariant(nsVariant: any, inventory: any[], colorIdx: number, sizeIdx: number) {
  const nsColor = nsVariant.values?.[colorIdx] ?? null;
  const nsSize = nsVariant.values?.[sizeIdx] ?? null;

  // 1. exact
  let m = inventory.find((r) => r.color_name === nsColor && r.size_name === nsSize);
  if (m) return m;
  // 2. case-insensitive
  m = inventory.find(
    (r) =>
      r.color_name?.toLowerCase() === nsColor?.toLowerCase() &&
      r.size_name?.toLowerCase() === nsSize?.toLowerCase(),
  );
  if (m) return m;
  // 3. color-only
  m = inventory.find((r) => r.color_name?.toLowerCase() === nsColor?.toLowerCase());
  return m ?? null;
}
```

- [ ] **Step 23.2: Commit**

```bash
git add supabase/functions/nuvemshop-sync-worker/process-job.ts
git commit -m "feat(ns-sync): implement processBackfillThenPush"
```

---

## Phase 6 — Edge Functions Auxiliares

### Task 24: `nuvemshop-stale-job-recovery`

**Files:**
- Create: `supabase/functions/nuvemshop-stale-job-recovery/index.ts`

- [ ] **Step 24.1: Implementar**

Write `supabase/functions/nuvemshop-stale-job-recovery/index.ts`:
```typescript
import { createClient } from 'npm:@supabase/supabase-js@2';

const supabase = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
);

Deno.serve(async () => {
  const cutoff = new Date(Date.now() - 5 * 60_000).toISOString();
  const { data, error } = await supabase
    .from('nuvemshop_sync_queue')
    .update({ status: 'pending', updated_at: new Date().toISOString() })
    .eq('status', 'processing')
    .lt('updated_at', cutoff)
    .select('id');
  if (error) {
    console.error(JSON.stringify({ event: 'stale_recovery_failed', error: error.message }));
    return new Response('error', { status: 500 });
  }
  console.log(JSON.stringify({ event: 'stale_recovered', count: data?.length ?? 0 }));
  return new Response(JSON.stringify({ recovered: data?.length ?? 0 }), {
    headers: { 'Content-Type': 'application/json' },
  });
});
```

- [ ] **Step 24.2: Deploy + commit**

```bash
git add supabase/functions/nuvemshop-stale-job-recovery/
git commit -m "feat(ns-sync): add stale job recovery edge function"
```

---

### Task 25: `nuvemshop-drift-monitor` (cron diário)

**Files:**
- Create: `supabase/functions/nuvemshop-drift-monitor/index.ts`

- [ ] **Step 25.1: Implementar**

Write `supabase/functions/nuvemshop-drift-monitor/index.ts`:
```typescript
import { createClient } from 'npm:@supabase/supabase-js@2';

const supabase = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
);

const SAMPLE_SIZE = 20;
const DRIFT_THRESHOLD_PCT = 5;

Deno.serve(async () => {
  const { data: integrations } = await supabase
    .from('seller_integrations')
    .select('id, platform_store_id')
    .eq('platform', 'nuvemshop')
    .eq('is_active', true)
    .eq('sync_enabled', true);

  for (const integ of integrations ?? []) {
    const { data: tok } = await supabase.rpc('get_seller_integration', { p_integration_id: integ.id });
    if (!tok?.access_token) continue;

    const { data: variants } = await supabase
      .from('nuvemshop_variant_map')
      .select(`
        id, nuvemshop_variant_id, last_synced_quantity, is_unlimited_stock,
        product_map:nuvemshop_product_map!inner(nuvemshop_product_id),
        inventory:product_inventory!inner(quantity)
      `)
      .eq('product_map.integration_id', integ.id)
      .order('updated_at', { ascending: false })
      .limit(SAMPLE_SIZE);

    let drifts = 0;
    const details: any[] = [];
    for (const v of variants ?? []) {
      if (v.is_unlimited_stock) continue;
      const productId = (v.product_map as any).nuvemshop_product_id;
      const res = await fetch(
        `https://api.nuvemshop.com.br/v1/${tok.platform_store_id}/products/${productId}/variants/${v.nuvemshop_variant_id}`,
        { headers: { 'Authentication': `bearer ${tok.access_token}` } },
      );
      if (!res.ok) continue;
      const variant = await res.json();
      const nsStock = variant.stock === '' ? null : Number(variant.stock);
      if (nsStock === null) continue;
      const modifyQty = (v.inventory as any).quantity;
      if (Math.abs(nsStock - modifyQty) > 0) {
        drifts++;
        details.push({ variant_map_id: v.id, ns_stock: nsStock, modify_quantity: modifyQty });
      }
    }

    const sampled = (variants ?? []).length;
    const pct = sampled > 0 ? (drifts / sampled) * 100 : 0;
    if (pct >= DRIFT_THRESHOLD_PCT) {
      await supabase.from('nuvemshop_drift_alerts').insert({
        integration_id: integ.id,
        variants_sampled: sampled,
        variants_with_drift: drifts,
        drift_percentage: pct,
        details,
      });
    }
  }

  return new Response('ok', { status: 200 });
});
```

- [ ] **Step 25.2: Deploy + commit**

```bash
git add supabase/functions/nuvemshop-drift-monitor/
git commit -m "feat(ns-sync): add drift monitor edge function"
```

---

### Task 26: `nuvemshop-retry-job` (admin/seller chamada do painel)

**Files:**
- Create: `supabase/functions/nuvemshop-retry-job/index.ts`

- [ ] **Step 26.1: Implementar com validação de ownership**

Write:
```typescript
import { createClient } from 'npm:@supabase/supabase-js@2';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SERVICE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const supabaseAdmin = createClient(SUPABASE_URL, SERVICE);

Deno.serve(async (req) => {
  const auth = req.headers.get('authorization');
  if (!auth) return new Response('Unauthorized', { status: 401 });

  const userClient = createClient(SUPABASE_URL, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: auth } },
  });
  const { data: { user } } = await userClient.auth.getUser();
  if (!user) return new Response('Unauthorized', { status: 401 });

  const { jobId } = await req.json();
  if (!jobId) return new Response('Bad Request', { status: 400 });

  // Validar ownership: jobId → integration_id → seller_id → user_id
  const { data: ownership } = await supabaseAdmin
    .from('nuvemshop_sync_queue')
    .select(`
      id,
      integration:seller_integrations!inner(
        seller:seller_profiles!inner(user_id)
      )
    `)
    .eq('id', jobId)
    .single();

  if (!ownership || (ownership.integration as any).seller.user_id !== user.id) {
    return new Response('Forbidden', { status: 403 });
  }

  await supabaseAdmin
    .from('nuvemshop_sync_queue')
    .update({
      status: 'pending',
      attempts: 0,
      next_attempt_at: new Date().toISOString(),
      last_error: null,
    })
    .eq('id', jobId);

  return new Response(JSON.stringify({ success: true }), {
    headers: { 'Content-Type': 'application/json' },
  });
});
```

- [ ] **Step 26.2: Deploy + commit**

```bash
git add supabase/functions/nuvemshop-retry-job/
git commit -m "feat(ns-sync): add nuvemshop-retry-job edge function"
```

---

### Task 27: `nuvemshop-save-variant-mapping` (form de Reconectar Variante)

**Files:**
- Create: `supabase/functions/nuvemshop-save-variant-mapping/index.ts`

- [ ] **Step 27.1: Implementar**

Write:
```typescript
import { createClient } from 'npm:@supabase/supabase-js@2';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SERVICE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const supabaseAdmin = createClient(SUPABASE_URL, SERVICE);

interface MappingItem {
  ns_variant_id: number;
  modify_inventory_id: string;
  raw_color_value: string;
  raw_size_value: string;
}

Deno.serve(async (req) => {
  const auth = req.headers.get('authorization');
  if (!auth) return new Response('Unauthorized', { status: 401 });
  const userClient = createClient(SUPABASE_URL, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: auth } },
  });
  const { data: { user } } = await userClient.auth.getUser();
  if (!user) return new Response('Unauthorized', { status: 401 });

  const { product_map_id, mappings } = await req.json() as {
    product_map_id: string;
    mappings: MappingItem[];
  };

  // Validar ownership do product_map
  const { data: pm } = await supabaseAdmin
    .from('nuvemshop_product_map')
    .select(`
      id, integration_id,
      integration:seller_integrations!inner(
        seller:seller_profiles!inner(user_id)
      )
    `)
    .eq('id', product_map_id)
    .single();
  if (!pm || (pm.integration as any).seller.user_id !== user.id) {
    return new Response('Forbidden', { status: 403 });
  }

  for (const m of mappings) {
    await supabaseAdmin.from('nuvemshop_variant_map').upsert({
      product_map_id,
      modify_inventory_id: m.modify_inventory_id,
      nuvemshop_variant_id: m.ns_variant_id,
      raw_color_value: m.raw_color_value,
      raw_size_value: m.raw_size_value,
    });
  }
  await supabaseAdmin
    .from('nuvemshop_product_map')
    .update({ sync_status: 'ok' })
    .eq('id', product_map_id);

  return new Response(JSON.stringify({ saved: mappings.length }), {
    headers: { 'Content-Type': 'application/json' },
  });
});
```

- [ ] **Step 27.2: Deploy + commit**

```bash
git add supabase/functions/nuvemshop-save-variant-mapping/
git commit -m "feat(ns-sync): add save-variant-mapping endpoint"
```

---

## Phase 7 — Modificações nas Edge Functions Existentes

### Task 28: Modificar `nuvemshop-import-products` (passar raw values)

**Files:**
- Modify: `supabase/functions/nuvemshop-import-products/index.ts` (3 trechos identificados por âncora de texto, não por número de linha — ver steps abaixo)

**Âncoras de busca verificadas em 2026-05-02 (arquivo tinha 616 linhas, mtime Apr 14 17:49):**
- Bloco 1: `interface ImportProduct {`
- Bloco 2: o primeiro `inventory.push({` (dentro do loop sobre `variants`, após o cálculo de `nsColor`/`nsSize`/`stock`)
- Bloco 3: `const { data: productId, error: rpcError } = await admin.rpc("import_nuvemshop_product", {`

- [ ] **Step 28.1: Modificar interface `ImportProduct`**

Localizar via `grep -n "interface ImportProduct" supabase/functions/nuvemshop-import-products/index.ts` e aplicar Edit usando o bloco abaixo:

old_string:
```typescript
  variants: Array<{
    values: string[];
    stock: number;
    sku: string | null;
    price: string;
    weight: string | null;
    depth: string | null;
    width: string | null;
    height: string | null;
  }>;
```

new_string:
```typescript
  variants: Array<{
    id: number;
    values: string[];
    stock: number | string;
    sku: string | null;
    price: string;
    weight: string | null;
    depth: string | null;
    width: string | null;
    height: string | null;
  }>;
```

- [ ] **Step 28.2: Modificar loop que monta inventory para passar raw values**

Localizar o **primeiro** `inventory.push({` (o que está dentro do loop sobre `variants`, logo após o cálculo de `nsColor`/`nsSize`/`stock` — não confundir com o segundo `inventory.push` do branch fallback "no variants at all"). Adicionar campos no objeto `inventory.push`:
```typescript
inventory.push({
  size_name: sizeName,
  color_name: colorName,
  standard_color_id: colorId,
  quantity: typeof stock === 'string' ? 0 : (Number(stock) || 0),
  // NOVOS:
  nuvemshop_variant_id: v.id,
  raw_color_value: nsColor,
  raw_size_value: nsSize,
  is_unlimited_stock: stock === '',
});
```

- [ ] **Step 28.3: Smoke test (importar produto novo de teste)**

Run import flow no admin UI ou via curl direto. Verificar:
```sql
SELECT count(*) FROM nuvemshop_variant_map WHERE created_at > now() - interval '1 hour';
```
Expected: rows criadas para cada variante do produto importado.

- [ ] **Step 28.4: Commit**

```bash
git add supabase/functions/nuvemshop-import-products/index.ts
git commit -m "feat(ns-sync): propagate variant.id + raw values to import RPC"
```

---

### Task 29: Modificar `nuvemshop-oauth-callback` (registrar webhooks NS)

**Files:**
- Modify: `supabase/functions/nuvemshop-oauth-callback/index.ts` (após salvar token)

- [ ] **Step 29.1: Adicionar registro de webhooks**

Após o INSERT/UPDATE bem-sucedido em `seller_integrations`, adicionar:
```typescript
const WEBHOOK_EVENTS = ['order/paid', 'order/updated', 'order/cancelled', 'order/voided', 'app/uninstalled'];
const WEBHOOK_URL = `${SUPABASE_URL}/functions/v1/nuvemshop-webhook`;

// Listar webhooks existentes
const existingRes = await fetch(`https://api.nuvemshop.com.br/v1/${storeId}/webhooks`, {
  headers: { 'Authentication': `bearer ${accessToken}` },
});
const existing: Array<{ event: string; url: string }> = existingRes.ok ? await existingRes.json() : [];
const existingSet = new Set(existing.filter((w) => w.url === WEBHOOK_URL).map((w) => w.event));

for (const event of WEBHOOK_EVENTS) {
  if (existingSet.has(event)) continue;
  const res = await fetch(`https://api.nuvemshop.com.br/v1/${storeId}/webhooks`, {
    method: 'POST',
    headers: {
      'Authentication': `bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ event, url: WEBHOOK_URL }),
  });
  if (!res.ok) {
    console.error(JSON.stringify({ event: 'webhook_register_failed', target: event, status: res.status }));
  }
}
```

- [ ] **Step 29.2: Deploy + smoke test (re-conectar uma integração de teste)**

- [ ] **Step 29.3: Commit**

```bash
git add supabase/functions/nuvemshop-oauth-callback/index.ts
git commit -m "feat(ns-sync): register NS webhooks on OAuth callback"
```

---

## Phase 8 — Frontend (Painel Seller)

### Task 30: Hook `use-nuvemshop-sync-status`

**Files:**
- Create: `src/hooks/seller/use-nuvemshop-sync-status.ts`
- Create: `src/hooks/seller/__tests__/use-nuvemshop-sync-status.test.tsx`

- [ ] **Step 30.1: Teste**

Write `src/hooks/seller/__tests__/use-nuvemshop-sync-status.test.tsx`:
```typescript
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useNuvemshopSyncStatus } from '../use-nuvemshop-sync-status';

vi.mock('@lib/supabase', () => ({
  supabase: {
    from: vi.fn().mockReturnValue({
      select: vi.fn().mockReturnValue({
        eq: vi.fn().mockResolvedValue({ data: { pending: 3, failed: 1 }, error: null }),
      }),
    }),
  },
}));

describe('useNuvemshopSyncStatus', () => {
  it('returns counts from supabase', async () => {
    const qc = new QueryClient();
    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <QueryClientProvider client={qc}>{children}</QueryClientProvider>
    );
    const { result } = renderHook(() => useNuvemshopSyncStatus('integration-id'), { wrapper });
    await waitFor(() => expect(result.current.data).toEqual({ pending: 3, failed: 1 }));
  });
});
```

- [ ] **Step 30.2: Implementar**

Write `src/hooks/seller/use-nuvemshop-sync-status.ts`:
```typescript
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';

interface SyncStatus {
  pending: number;
  failed: number;
  lastSyncAt: string | null;
  unmappableCount: number;
}

export function useNuvemshopSyncStatus(integrationId: string | null) {
  return useQuery<SyncStatus>({
    queryKey: ['nuvemshop-sync-status', integrationId],
    enabled: !!integrationId,
    refetchInterval: 30_000,
    queryFn: async () => {
      if (!integrationId) throw new Error('no_integration');
      const [pendingRes, failedRes, unmappableRes] = await Promise.all([
        supabase.from('nuvemshop_sync_queue').select('id', { count: 'exact', head: true })
          .eq('integration_id', integrationId).eq('status', 'pending'),
        supabase.from('nuvemshop_sync_queue').select('id', { count: 'exact', head: true })
          .eq('integration_id', integrationId).eq('status', 'failed'),
        supabase.from('nuvemshop_product_map').select('id', { count: 'exact', head: true })
          .eq('integration_id', integrationId).eq('sync_status', 'unmappable'),
      ]);
      const { data: lastSync } = await supabase
        .from('nuvemshop_sync_queue')
        .select('completed_at')
        .eq('integration_id', integrationId)
        .eq('status', 'completed')
        .order('completed_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      return {
        pending: pendingRes.count ?? 0,
        failed: failedRes.count ?? 0,
        unmappableCount: unmappableRes.count ?? 0,
        lastSyncAt: lastSync?.completed_at ?? null,
      };
    },
  });
}
```

- [ ] **Step 30.3: Test PASS + commit**

```bash
npx vitest run src/hooks/seller/__tests__/use-nuvemshop-sync-status.test.tsx
git add src/hooks/seller/use-nuvemshop-sync-status.ts \
        src/hooks/seller/__tests__/use-nuvemshop-sync-status.test.tsx
git commit -m "feat(ns-sync): add useNuvemshopSyncStatus hook"
```

---

### Task 31: Página `nuvemshop-sync.tsx` (toggle + status)

**Files:**
- Create: `src/pages/seller/integrations/nuvemshop-sync.tsx`
- Create: `src/pages/seller/integrations/nuvemshop-sync.module.css`
- Modify: `src/app/routes/seller-routes.tsx` (adicionar rota)

- [ ] **Step 31.1: Localizar arquivo de routes seller**

Run: `find /mnt/c/Users/mateu/OneDrive/Desktop/ModifyWeb/Modify-Web/src/app/routes -name "*seller*"`

- [ ] **Step 31.2: Criar página esqueleto**

Write `src/pages/seller/integrations/nuvemshop-sync.tsx`:
```tsx
import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import { useAuth } from '@hooks/auth';
import { useNuvemshopSyncStatus } from '@hooks/seller/use-nuvemshop-sync-status';
import s from './nuvemshop-sync.module.css';

export const NuvemshopSyncPage: React.FC = () => {
  const { user } = useAuth();
  const qc = useQueryClient();

  const { data: integration } = useQuery({
    queryKey: ['ns-integration', user?.id],
    enabled: !!user?.id,
    queryFn: async () => {
      const { data: profile } = await supabase
        .from('seller_profiles').select('id').eq('user_id', user!.id).single();
      if (!profile) return null;
      const { data } = await supabase
        .from('seller_integrations')
        .select('id, sync_enabled, is_active, platform_store_name')
        .eq('seller_id', profile.id)
        .eq('platform', 'nuvemshop')
        .maybeSingle();
      return data;
    },
  });

  const status = useNuvemshopSyncStatus(integration?.id ?? null);

  const toggleSync = useMutation({
    mutationFn: async (enabled: boolean) => {
      await supabase
        .from('seller_integrations')
        .update({ sync_enabled: enabled })
        .eq('id', integration!.id);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['ns-integration'] }),
  });

  if (!integration) {
    return <div className={s.empty}>Conecte sua conta Nuvemshop primeiro.</div>;
  }

  return (
    <div className={s.page}>
      <h1>Sincronização Nuvemshop</h1>
      <div className={s.toggle}>
        <label>
          <input
            type="checkbox"
            checked={integration.sync_enabled}
            onChange={(e) => toggleSync.mutate(e.target.checked)}
            disabled={!integration.is_active}
          />
          {integration.sync_enabled ? 'Sincronização ATIVA' : 'Sincronização DESATIVADA'}
        </label>
      </div>

      {status.data && (
        <div className={s.status}>
          <div>Pendentes: <strong>{status.data.pending}</strong></div>
          <div>Falhados: <strong className={s.failed}>{status.data.failed}</strong></div>
          <div>Produtos para reconectar: <strong>{status.data.unmappableCount}</strong></div>
          <div>Última sincronização: {status.data.lastSyncAt ?? 'nunca'}</div>
        </div>
      )}
    </div>
  );
};
```

- [ ] **Step 31.3: CSS module mínimo**

Write `src/pages/seller/integrations/nuvemshop-sync.module.css`:
```css
.page { padding: 2rem; max-width: 900px; margin: 0 auto; }
.empty { padding: 2rem; text-align: center; color: #6b7280; }
.toggle { margin: 1.5rem 0; padding: 1rem; background: #f9fafb; border-radius: 8px; }
.toggle label { display: flex; align-items: center; gap: 0.75rem; cursor: pointer; }
.status { display: grid; grid-template-columns: repeat(2, 1fr); gap: 1rem; margin-top: 1.5rem; }
.failed { color: #dc2626; }
```

- [ ] **Step 31.4: Adicionar rota**

Read `src/app/routes/seller-routes.tsx` e adicionar:
```tsx
import { NuvemshopSyncPage } from '@pages/seller/integrations/nuvemshop-sync';
// ... dentro do array de rotas:
<Route path="/vendedor/integracoes/nuvemshop" element={<NuvemshopSyncPage />} />
```

- [ ] **Step 31.5: Verificar visualmente em dev**

Run: `npm run dev` e navegar para `http://localhost:8080/vendedor/integracoes/nuvemshop`. Verificar página renderiza.

- [ ] **Step 31.6: Commit**

```bash
git add src/pages/seller/integrations/ src/app/routes/seller-routes.tsx
git commit -m "feat(ns-sync): add seller sync dashboard page with toggle"
```

---

### Task 32: Componentes `FailedJobsList` e `UnmappableProductsList`

**Files:**
- Create: `src/components/seller/integrations/FailedJobsList.tsx`
- Create: `src/components/seller/integrations/UnmappableProductsList.tsx`

- [ ] **Step 32.1: FailedJobsList — lista jobs falhados + botão retry**

Write `src/components/seller/integrations/FailedJobsList.tsx`:
```tsx
import React from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';

interface Props { integrationId: string; }

export const FailedJobsList: React.FC<Props> = ({ integrationId }) => {
  const qc = useQueryClient();
  const { data: jobs } = useQuery({
    queryKey: ['ns-failed-jobs', integrationId],
    queryFn: async () => {
      const { data } = await supabase
        .from('nuvemshop_sync_queue')
        .select('id, job_type, payload, last_error, updated_at')
        .eq('integration_id', integrationId)
        .eq('status', 'failed')
        .order('updated_at', { ascending: false })
        .limit(50);
      return data ?? [];
    },
  });

  const retry = useMutation({
    mutationFn: async (jobId: string) => {
      const session = await supabase.auth.getSession();
      const res = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/nuvemshop-retry-job`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${session.data.session?.access_token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ jobId }),
        },
      );
      if (!res.ok) throw new Error('retry_failed');
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['ns-failed-jobs'] }),
  });

  if (!jobs?.length) return <p>Nenhum job falhado.</p>;

  return (
    <table>
      <thead><tr><th>Tipo</th><th>Erro</th><th>Quando</th><th></th></tr></thead>
      <tbody>
        {jobs.map((j) => (
          <tr key={j.id}>
            <td>{j.job_type}</td>
            <td>{j.last_error}</td>
            <td>{j.updated_at}</td>
            <td><button onClick={() => retry.mutate(j.id)}>Tentar de novo</button></td>
          </tr>
        ))}
      </tbody>
    </table>
  );
};
```

- [ ] **Step 32.2: UnmappableProductsList — lista produtos com botão "Reconectar"**

Write `src/components/seller/integrations/UnmappableProductsList.tsx`:
```tsx
import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import { ReconnectVariantModal } from './ReconnectVariantModal';

interface Props { integrationId: string; }

export const UnmappableProductsList: React.FC<Props> = ({ integrationId }) => {
  const [activeProductMapId, setActiveProductMapId] = useState<string | null>(null);

  const { data: products } = useQuery({
    queryKey: ['ns-unmappable', integrationId],
    queryFn: async () => {
      const { data } = await supabase
        .from('nuvemshop_product_map')
        .select(`
          id, nuvemshop_product_id,
          product:products(name)
        `)
        .eq('integration_id', integrationId)
        .eq('sync_status', 'unmappable');
      return data ?? [];
    },
  });

  if (!products?.length) return <p>Nenhum produto precisa reconexão.</p>;

  return (
    <>
      <ul>
        {products.map((p) => (
          <li key={p.id}>
            {(p.product as any)?.name ?? 'Produto'} (NS: {p.nuvemshop_product_id})
            <button onClick={() => setActiveProductMapId(p.id)}>Reconectar variantes</button>
          </li>
        ))}
      </ul>
      {activeProductMapId && (
        <ReconnectVariantModal
          productMapId={activeProductMapId}
          onClose={() => setActiveProductMapId(null)}
        />
      )}
    </>
  );
};
```

- [ ] **Step 32.3: Commit**

```bash
git add src/components/seller/integrations/FailedJobsList.tsx \
        src/components/seller/integrations/UnmappableProductsList.tsx
git commit -m "feat(ns-sync): add FailedJobsList and UnmappableProductsList components"
```

---

### Task 33: `ReconnectVariantModal`

**Files:**
- Create: `src/components/seller/integrations/ReconnectVariantModal.tsx`
- Create: `src/components/seller/integrations/ReconnectVariantModal.module.css`

- [ ] **Step 33.1: Implementar modal**

Write `src/components/seller/integrations/ReconnectVariantModal.tsx`:
```tsx
import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import s from './ReconnectVariantModal.module.css';

interface Props {
  productMapId: string;
  onClose: () => void;
}

export const ReconnectVariantModal: React.FC<Props> = ({ productMapId, onClose }) => {
  const qc = useQueryClient();
  const [mappings, setMappings] = useState<Record<number, string>>({});

  // Carrega NS variants e Modify inventory
  const { data } = useQuery({
    queryKey: ['ns-reconnect-data', productMapId],
    queryFn: async () => {
      const { data: pm } = await supabase
        .from('nuvemshop_product_map')
        .select(`
          id, nuvemshop_product_id, integration_id, modify_product_id,
          inventory:product_inventory(id, size_name, color_name, quantity)
        `)
        .eq('id', productMapId)
        .single();

      if (!pm) throw new Error('not_found');

      // Buscar NS variants via edge function dedicada (ou inline fetch)
      const session = await supabase.auth.getSession();
      const res = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/nuvemshop-fetch-product-variants?product_map_id=${productMapId}`,
        { headers: { 'Authorization': `Bearer ${session.data.session?.access_token}` } },
      );
      const nsVariants = res.ok ? await res.json() : [];

      return { pm, nsVariants };
    },
  });

  const save = useMutation({
    mutationFn: async () => {
      const session = await supabase.auth.getSession();
      const items = Object.entries(mappings).map(([nsId, invId]) => {
        const nsVar = data!.nsVariants.find((v: any) => String(v.id) === nsId);
        return {
          ns_variant_id: Number(nsId),
          modify_inventory_id: invId,
          raw_color_value: nsVar.values?.[0] ?? null,
          raw_size_value: nsVar.values?.[1] ?? null,
        };
      });
      const res = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/nuvemshop-save-variant-mapping`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${session.data.session?.access_token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ product_map_id: productMapId, mappings: items }),
        },
      );
      if (!res.ok) throw new Error('save_failed');
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['ns-unmappable'] });
      onClose();
    },
  });

  if (!data) return null;

  return (
    <div className={s.overlay} onClick={onClose}>
      <div className={s.modal} onClick={(e) => e.stopPropagation()}>
        <h2>Reconectar variantes</h2>
        <table className={s.table}>
          <thead>
            <tr><th>NS variant</th><th>Modify inventory</th></tr>
          </thead>
          <tbody>
            {data.nsVariants.map((v: any) => (
              <tr key={v.id}>
                <td>{v.values?.join(' / ')} (stock: {v.stock})</td>
                <td>
                  <select
                    value={mappings[v.id] ?? ''}
                    onChange={(e) => setMappings({ ...mappings, [v.id]: e.target.value })}
                  >
                    <option value="">— escolher —</option>
                    {(data.pm.inventory as any[]).map((inv) => (
                      <option key={inv.id} value={inv.id}>
                        {inv.color_name} / {inv.size_name} (qty {inv.quantity})
                      </option>
                    ))}
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className={s.actions}>
          <button onClick={onClose}>Cancelar</button>
          <button
            onClick={() => save.mutate()}
            disabled={save.isPending || Object.keys(mappings).length === 0}
          >
            Salvar
          </button>
        </div>
      </div>
    </div>
  );
};
```

- [ ] **Step 33.2: CSS module**

Write `src/components/seller/integrations/ReconnectVariantModal.module.css`:
```css
.overlay {
  position: fixed; inset: 0; background: rgba(0,0,0,0.5);
  display: flex; align-items: center; justify-content: center; z-index: 50;
}
.modal {
  background: #fff; border-radius: 12px; padding: 1.5rem;
  max-width: 700px; width: 90%; max-height: 80vh; overflow-y: auto;
}
.table { width: 100%; border-collapse: collapse; margin: 1rem 0; }
.table th, .table td { padding: 0.5rem; border-bottom: 1px solid #e5e7eb; text-align: left; }
.actions { display: flex; gap: 0.75rem; justify-content: flex-end; }
```

- [ ] **Step 33.3: Edge function auxiliar `nuvemshop-fetch-product-variants`** (faz GET na NS)

Write `supabase/functions/nuvemshop-fetch-product-variants/index.ts`:
```typescript
import { createClient } from 'npm:@supabase/supabase-js@2';

const supabaseAdmin = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
);

Deno.serve(async (req) => {
  const auth = req.headers.get('authorization');
  if (!auth) return new Response('Unauthorized', { status: 401 });

  const userClient = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: auth } },
  });
  const { data: { user } } = await userClient.auth.getUser();
  if (!user) return new Response('Unauthorized', { status: 401 });

  const url = new URL(req.url);
  const productMapId = url.searchParams.get('product_map_id');
  if (!productMapId) return new Response('Bad Request', { status: 400 });

  // Validar ownership
  const { data: pm } = await supabaseAdmin
    .from('nuvemshop_product_map')
    .select(`
      nuvemshop_product_id, integration_id,
      integration:seller_integrations!inner(
        platform_store_id,
        seller:seller_profiles!inner(user_id)
      )
    `)
    .eq('id', productMapId)
    .single();
  if (!pm || (pm.integration as any).seller.user_id !== user.id) {
    return new Response('Forbidden', { status: 403 });
  }

  const { data: tok } = await supabaseAdmin.rpc('get_seller_integration', {
    p_integration_id: pm.integration_id,
  });
  if (!tok?.access_token) return new Response('Token unavailable', { status: 500 });

  const res = await fetch(
    `https://api.nuvemshop.com.br/v1/${(pm.integration as any).platform_store_id}/products/${pm.nuvemshop_product_id}`,
    { headers: { 'Authentication': `bearer ${tok.access_token}` } },
  );
  if (!res.ok) return new Response('NS API error', { status: 500 });
  const product = await res.json();
  return new Response(JSON.stringify(product.variants ?? []), {
    headers: { 'Content-Type': 'application/json' },
  });
});
```

- [ ] **Step 33.4: Integrar componentes na página**

Edit `src/pages/seller/integrations/nuvemshop-sync.tsx`, adicionar após o bloco `status`:
```tsx
{integration.id && (
  <>
    <h2>Jobs falhados</h2>
    <FailedJobsList integrationId={integration.id} />
    <h2>Produtos que precisam reconexão</h2>
    <UnmappableProductsList integrationId={integration.id} />
  </>
)}
```

E adicionar imports.

- [ ] **Step 33.5: Commit**

```bash
git add src/components/seller/integrations/ReconnectVariantModal* \
        supabase/functions/nuvemshop-fetch-product-variants/ \
        src/pages/seller/integrations/nuvemshop-sync.tsx
git commit -m "feat(ns-sync): add reconnect variant modal + fetch-product-variants endpoint"
```

---

## Phase 9 — pg_cron Jobs

### Task 34: Migration 17 — Cron jobs

**Files:**
- Create: `supabase/migrations/20260503000017_pg_cron_jobs.sql` + rollback

- [ ] **Step 34.1: Escrever migration**

Write `supabase/migrations/20260503000017_pg_cron_jobs.sql`:
```sql
-- 20260503000017_pg_cron_jobs.sql
-- Cron jobs para o sync NS.
-- Idempotente via try-catch (cron.schedule retorna erro se nome já existe).

DO $$
DECLARE
  v_service_key text := current_setting('supabase.service_role_key', true);
  v_url text := current_setting('supabase.url', true);
BEGIN
  -- nuvemshop-sync-worker: a cada 1 min
  PERFORM cron.schedule(
    'nuvemshop-sync-worker',
    '* * * * *',
    format($q$
      SELECT net.http_post(
        url := %L,
        headers := jsonb_build_object('Authorization', 'Bearer %s', 'Content-Type', 'application/json'),
        body := '{}'::jsonb,
        timeout_milliseconds := 30000
      );
    $q$, v_url || '/functions/v1/nuvemshop-sync-worker', v_service_key)
  );

  -- stale-job-recovery: a cada 10 min
  PERFORM cron.schedule(
    'nuvemshop-stale-job-recovery',
    '*/10 * * * *',
    format($q$
      SELECT net.http_post(
        url := %L,
        headers := jsonb_build_object('Authorization', 'Bearer %s'),
        body := '{}'::jsonb,
        timeout_milliseconds := 15000
      );
    $q$, v_url || '/functions/v1/nuvemshop-stale-job-recovery', v_service_key)
  );

  -- drift-monitor: diário 04:00
  PERFORM cron.schedule(
    'nuvemshop-drift-monitor',
    '0 4 * * *',
    format($q$
      SELECT net.http_post(
        url := %L,
        headers := jsonb_build_object('Authorization', 'Bearer %s'),
        body := '{}'::jsonb,
        timeout_milliseconds := 60000
      );
    $q$, v_url || '/functions/v1/nuvemshop-drift-monitor', v_service_key)
  );
EXCEPTION WHEN OTHERS THEN
  RAISE NOTICE 'cron.schedule já existe ou settings indisponíveis: %', SQLERRM;
END $$;
```

Rollback:
```sql
SELECT cron.unschedule('nuvemshop-sync-worker');
SELECT cron.unschedule('nuvemshop-stale-job-recovery');
SELECT cron.unschedule('nuvemshop-drift-monitor');
```

- [ ] **Step 34.2: Aplicar e verificar**

Run via Management API. Verificar:
```bash
curl -sS -X POST "https://api.supabase.com/v1/projects/$PROJECT_ID/database/query" \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"query":"SELECT jobname, schedule, active FROM cron.job WHERE jobname LIKE '"'"'nuvemshop-%'"'"';"}'
```
Expected: 3 cron jobs ativos.

- [ ] **Step 34.3: Commit**

```bash
git add supabase/migrations/20260503000017_pg_cron_jobs.sql \
        supabase/migrations/20260503000017_pg_cron_jobs.rollback.sql
git commit -m "feat(ns-sync): schedule pg_cron jobs (worker, stale-recovery, drift-monitor)"
```

---

## Phase 10 — Validação Pré-Piloto

> **Estado em 2026-05-03:** Phases 0–9 completas e operacionais em produção.
> 43 commits na branch `feat/nuvemshop-stock-sync`. Sistema gateado por
> `seller_integrations.sync_enabled = false` em todos sellers — zero
> impacto em produção até alguém ativar.
>
> **Validações já feitas no DB remoto:**
> - 13 migrations aplicadas + idempotência confirmada (re-apply = `[]`)
> - 9 edge functions deployed e respondendo (smoke tests por código HTTP)
> - 32/32 vitest tests dos utilitários passando + 3/3 do hook
> - Cron `nuvemshop-sync-worker` rodou 9× consecutivas com `status=succeeded`
> - Cron `nuvemshop-stale-job-recovery` rodou e retornou 0 stale jobs
> - Trigger `trg_enqueue_ns_push`: smoke-tested com `sync_enabled=false` →
>   0 jobs enfileirados (gate funciona)
> - RPCs `decrement_inventory_with_suppress` e `set_inventory_with_suppress`:
>   smoke-tested com ROLLBACK → 0 jobs enfileirados (suppress funciona) +
>   1 ledger insert confirmado
> - TypeScript `tsc --noEmit` exit 0
> - ESLint = 3784 errors (= baseline pré-projeto, zero regressão)
> - Vitest = 1187 passed / 29 failed (mesmo baseline pré-projeto)
>
> **Tasks 35-38 abaixo dependem de uma loja NS real** (sandbox ou seller
> piloto que aceite ser cobaia) — não há mais código a escrever, são
> validações operacionais e rollout gradual.

### Task 35: Validação empírica `PATCH /products/stock-price`

**Files:** nenhum, é validação manual.

- [ ] **Step 35.1: Criar loja sandbox NS ou usar integração de teste**

User ação: criar/identificar loja de teste com `seller_integrations.platform = 'nuvemshop'` válida.

- [ ] **Step 35.2: Testar bulk endpoint com 50 variants**

Run script com curl: PATCH `/products/stock-price` com array de 50 itens (49 válidos + 1 inválido). Capturar response.
Expected: descobrir se NS faz rollback total ou per-item.

- [ ] **Step 35.3: Documentar resultado no spec**

Edit `docs/superpowers/specs/2026-04-30-nuvemshop-stock-sync-design.md` com resultado da validação. Atualizar "Validações empíricas — status final" item #4.

- [ ] **Step 35.4: Ajustar `processPush` se necessário**

Se NS faz rollback total em erro parcial, manter PUT individual. Se per-item, refatorar `processPush` para usar bulk.

- [ ] **Step 35.5: Commit**

```bash
git add docs/superpowers/specs/2026-04-30-nuvemshop-stock-sync-design.md \
        supabase/functions/nuvemshop-sync-worker/process-job.ts
git commit -m "feat(ns-sync): document and apply PATCH /stock-price empirical results"
```

---

### Task 36: Smoke test E2E em staging

**Files:** nenhum, é validação manual seguindo o golden path do spec.

- [ ] **Step 36.1: Habilitar `sync_enabled=true` para 1 integração de teste**

```sql
UPDATE seller_integrations SET sync_enabled = true WHERE id = '<test_integration_id>';
```

- [ ] **Step 36.2: Rodar 13 testes manuais do spec (§ Estratégia de Testes — Manual)**

Para cada um, anotar resultado em `docs/superpowers/specs/2026-04-30-nuvemshop-stock-sync-design.md` § Status Pós-Piloto (criar nova seção).

Cobertura mínima: testes #1-#5 + #11 + #12. (Os outros podem ficar para 10% rollout.)

- [ ] **Step 36.3: Commit relatório**

```bash
git add docs/superpowers/specs/2026-04-30-nuvemshop-stock-sync-design.md
git commit -m "docs(ns-sync): document staging smoke test results"
```

---

### Task 37: Pre-warm do `nuvemshop-webhook` (se P95 latência > 2.5s)

**Files:**
- Modify: `supabase/migrations/20260503000017_pg_cron_jobs.sql` (ou nova migration 18)

- [ ] **Step 37.1: Medir P95 latência via Supabase logs**

Run query no painel admin para últimos 100 invokes do `nuvemshop-webhook`. Calcular P95.

- [ ] **Step 37.2: Se > 2.5s, adicionar cron de pre-warm**

Add migration `supabase/migrations/20260503000018_webhook_prewarm_cron.sql`:
```sql
DO $$
DECLARE v_url text := current_setting('supabase.url');
BEGIN
  PERFORM cron.schedule(
    'nuvemshop-webhook-prewarm',
    '* * * * *',
    format($q$ SELECT net.http_get(url := %L, timeout_milliseconds := 5000); $q$, v_url || '/functions/v1/nuvemshop-webhook')
  );
END $$;
```

(Webhook ignora GET — só serve para manter quente.)

- [ ] **Step 37.3: Commit**

---

## Phase 11 — Rollout

### Task 38: Rollout piloto

**Files:** nenhum.

- [ ] **Step 38.1: Selecionar seller piloto**

User ação. Critério: seller com integração NS ativa + volume baixo/médio.

- [ ] **Step 38.2: Habilitar `sync_enabled=true` apenas para o piloto**

```sql
UPDATE seller_integrations SET sync_enabled = true WHERE id = '<piloto_id>';
```

- [ ] **Step 38.3: Monitorar SLOs por 1 semana**

Conferir diariamente:
- `SELECT count(*), status FROM nuvemshop_sync_queue WHERE integration_id = '<piloto>' GROUP BY status;`
- Drift alerts em `nuvemshop_drift_alerts`.
- Latência do `nuvemshop-webhook` via logs.

Critério de promoção: 50 push completed, 5 pull completed, 1 cancel observado, jobs failed < 5%.

- [ ] **Step 38.4: Rollout 10%**

Habilitar para 10% das integrações:
```sql
UPDATE seller_integrations
SET sync_enabled = true
WHERE platform = 'nuvemshop'
  AND is_active = true
  AND id IN (
    SELECT id FROM seller_integrations
    WHERE platform = 'nuvemshop' AND is_active = true AND sync_enabled = false
    ORDER BY random()
    LIMIT (SELECT count(*) * 0.1 FROM seller_integrations WHERE platform = 'nuvemshop' AND is_active = true)
  );
```

- [ ] **Step 38.5: Rollout 100%**

Se métricas verdes por 7 dias:
```sql
UPDATE seller_integrations SET sync_enabled = true WHERE platform = 'nuvemshop' AND is_active = true;
```

- [ ] **Step 38.6: Commit/PR final**

```bash
git push -u origin feat/nuvemshop-stock-sync
gh pr create --title "feat(ns-sync): Nuvemshop 2-way stock sync" --body "$(cat <<'EOF'
## Summary
- Sincronização bidirecional de estoque Modify ↔ Nuvemshop, gateada por feature flag por seller.
- Não modifica fluxo de pagamento (decremento já server-side via trigger existente).
- Drift monitor diário + 5 SLOs explícitos.

## Test plan
- [ ] 13 testes manuais documentados no spec
- [ ] 50 push, 5 pull, 1 cancel observados em piloto
- [ ] Drift < 5% em piloto

🤖 Generated with [Claude Code](https://claude.com/claude-code)
EOF
)"
```

---

## Self-Review

**1. Spec coverage:** Todas as decisões 1-10 do spec têm task correspondente:
- D1 (push só quantity): coberto pelo trigger Task 12 + worker Task 20.
- D2 (não tocar mp-webhook): respeitado (não há task tocando mp-webhook).
- D3 (2-way): Tasks 18-23 cobrem ambas direções.
- D4 (audit fora): nenhuma migration nova de audit; usa `stock_ledger` existente em `set_inventory_quantity`.
- D5 (drift monitor diário): Task 25 + cron Task 34.
- D6 (UI Reconectar): Tasks 32, 33.
- D7 (Modify source of truth): princípio adotado em toda arquitetura.
- D8 (somente quantity): nenhuma task toca preço/descrição/imagens.
- D9 (refund via GET): Task 22.
- D10 (branch + rollback files): Task 0.3 + cada migration tem `.rollback.sql`.

Pré-requisitos P1-P4: Tasks 1-4. RLS: Task 11. Cron: Task 34.

**2. Placeholder scan:** Reviewed:
- Task 2 Step 2.2 contém `NULL;` placeholder — explicitamente marcado para substituição com snapshot real.
- Task 10 Step 10.2 contém `(TODO: copiar o corpo atual da função aqui...)` — também explicitamente marcado, com comando do step 10.1 que extrai a definição.
- Task 16 Step 16.1 `EXPECTED_HEX` — pré-computado e verificado em 2026-05-02 (`743e14ec00cb7ccc86acd9811e5cad5f364d590e663e072101ff346acb5a28d1`). Sem ação adicional.
- Task 21 Step 21.1 referencia `decrement_inventory_with_suppress` — implementada no Step 21.2.
- Task 22 Step 22.1 referencia `set_inventory_with_suppress` — implementada no Step 22.2.

**3. Type consistency:**
- `Job.job_type` em process-job.ts (4 valores) bate com CHECK constraint na migration 6.
- `nuvemshop_variant_map` campos: `last_synced_quantity` (int) usado em trigger, processPush e drift-monitor — consistente.
- `MappingItem` em save-variant-mapping bate com payload do ReconnectVariantModal.
- `OrderItemSnapshot` em snapshot-diff bate com `items_snapshot` jsonb na migration 8.

Sem inconsistências encontradas.

---

## Code Review (2026-05-02, pós-Phase 2)

**superpowers:code-reviewer auditou os 16 commits das Phases 0–2 e classificou: "Safe to merge as-is. No critical risk."**

### Issues Critical: 0

### Issues Important — todas tratadas:
- **#1 — `set_inventory_quantity` não seta suppress nem atualiza last_synced_quantity.** Tratado nos wrappers `decrement_inventory_with_suppress` (Step 21.2) e `set_inventory_with_suppress` (Step 22.2): ambos agora têm `UPDATE nuvemshop_variant_map SET last_synced_quantity = ...` para defesa em camadas.
- **#2 — Snapshot da migration 1 reintroduzia a sobrecarga bugada se re-aplicada após migration 4.** Removida do snapshot em commit fix.
- **#3 — Rollback de migration 14 era só doc, não executável.** Substituído pelo CREATE OR REPLACE FUNCTION com o corpo prévio capturado do DB.

### Issues Nice-to-have — TODOs registrados:
- **NTH-1 — WHEN clause do trigger é case-sensitive em `'true'`.** Documentar requisito lowercase no comentário; alternativa: trocar para `lower(coalesce(...,'')) IS DISTINCT FROM 'true'`. **Aplicar em Phase 7** quando for óbvio que worker está respeitando convenção lowercase.
- **NTH-2 — Reconcile cria 1 row em `stock_ledger` + 1 em `inventory_transactions` (via trigger `audit_inventory_changes`).** Não é bug, só observabilidade. Documentar no comment do `set_inventory_quantity`.
- **NTH-3 — Trigger `enqueue_ns_push_job` não checa `seller_integrations.is_active=false`.** Se token expirou (is_active=false) mas sync_enabled=true, jobs vão pra fila e falham no worker. Considerar adicionar `AND COALESCE(is_active, false)` no gate ou aceitar como fail-loud. **Decidir em Phase 7** após observar comportamento real.
- **NTH-4 — Migration 2 (snapshot triggers) usa `IF NOT EXISTS` em vez de `CREATE OR REPLACE TRIGGER` (Postgres 17 suporta).** Não bloqueante. Aplicar se houver outra mudança de trigger no projeto.
- **NTH-5 — Rollback da migration 4 reintroduz a função bugada propositalmente.** Comportamento intencional + documentado. Sem ação.

---

**Plan complete and saved to `docs/superpowers/plans/2026-05-02-nuvemshop-stock-sync.md`.**

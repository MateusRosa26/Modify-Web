# Spec: Remoção do Sistema de Planos de Vendedores

**Data:** 2026-03-12
**Status:** Aprovado
**Decisão:** Operar com um único modelo gratuito — taxa fixa de 15% por venda, todos os recursos incluídos.

---

## Contexto

A Modify possui hoje 3 planos de vendedor (Free, Plus, Premium) com mensalidades e taxas distintas. A decisão de negócio é eliminar os planos pagos e unificar em um único modelo gratuito com taxa de 15% e acesso irrestrito a todos os recursos da plataforma.

### Estado atual do banco

| Tabela | Tipo | Situação |
|---|---|---|
| `subscription_plans` | BASE TABLE | 3 planos ativos: Free (R$0, 15%, 20 prod), Plus (R$49,90, 12%, 50 prod), Premium (R$149,90, 10%, ilimitado) |
| `user_subscriptions` | BASE TABLE | 7 assinaturas ativas (1 Plus + 6 Premium) |
| `subscription_payments` | BASE TABLE | Histórico de pagamentos |
| `subscription_sync_log` / `subscription_sync_errors` | BASE TABLE | Logs de sincronização |
| `public_seller_subscriptions` | **BASE TABLE** (não view) | Plano atual do seller — confirmado via `information_schema.tables` |
| `users.subscription_plan` | coluna varchar | 10 FREE, 5 PREMIUM, 1 PRO, 1 PLUS |

**Funções DB:** `get_user_current_plan`, `sync_public_seller_subscriptions`, `sync_user_subscription_plan`
**Triggers:** `sync_subscription_plan_trigger` em `user_subscriptions` (AFTER INSERT/UPDATE/DELETE)

**Nota:** O campo `max_products` em `subscription_plans` nunca foi enforced no banco (sem trigger ou função de validação). O limite de produtos era apenas informativo.

---

## Abordagem: Remoção em 3 Fases

Execução incremental com ponto de verificação entre cada fase. Cada fase é independente e reversível antes da próxima começar.

---

## Fase 0 — Pré-condição (já concluída)

**Garantir que `npm run test` está 100% verde antes de iniciar.**

- ✅ Corrigido: `CheckoutPaymentStep3ds.test.tsx` — teste de timeout no polling 3DS (`vi.useFakeTimers` + `vi.advanceTimersByTimeAsync`)
- ✅ Suite completa: 31/31 testes passando

---

## Fase 1 — Liberar Acesso

**Objetivo:** Nenhum vendedor perde acesso a nada. Todos ganham Insights e produtos ilimitados. Zero mudança no banco.

### Arquivos a modificar

| Arquivo | Mudança |
|---|---|
| `src/hooks/analytics/use-analytics-access.ts` | Simplificar: sempre retorna `canAccessAnalyticsPro: true` e acesso total para qualquer seller autenticado. Remove lógica de `subscription_plan`. |
| `src/pages/seller/analytics/SellerAnalyticsPro.tsx` | Remover o `useEffect` de redirect e o guard `if (!canAccessAnalyticsPro) return null` |
| `src/components/layout/SellerSidebar/SellerSidebar.tsx` | Remover a propriedade `requiresAnalytics` e a checagem `if (item.requiresAnalytics && !canAccessAnalyticsPro)` — Insights aparece sempre |
| `src/pages/seller/dashboard/SellerDashboard.tsx` | Remover `useSellerSubscription()`, a função `getCurrentPlanBadge()` e o badge no header |

### Critério de conclusão

- `npm run test` — todos passando
- Verificação manual: `/seller/analytics-pro` abre sem redirect para vendedores com `subscription_plan = 'FREE'`

---

## Fase 2 — Limpar Código Morto

**Objetivo:** Remover toda infraestrutura de código que existia exclusivamente para suportar o sistema de planos.

### Arquivos a deletar completamente

| Arquivo | Motivo |
|---|---|
| `src/pages/pricing/PricingPage.tsx` + `PricingPage.css` | Página de planos removida |
| `src/hooks/subscription/use-subscription-plans.ts` | Sem planos, sem necessidade |
| `src/hooks/subscription/use-subscription-management.ts` | Upgrade/downgrade/cancel não existem mais |
| `src/hooks/subscription/index.ts` | Barrel export sem conteúdo |
| `src/hooks/seller/use-seller-subscription.ts` | Leitura de plano do seller não necessária |
| `src/hooks/analytics/use-analytics-access.ts` | Consumidores: apenas `SellerSidebar.tsx` e `SellerAnalyticsPro.tsx` — ambos migrados na Fase 1. Seguro deletar. |
| `src/utils/email/templates/seller-plan-change.ts` | Email de troca de plano não existe mais |

### Arquivos a modificar

| Arquivo | Mudança |
|---|---|
| `src/constants/routes.ts` | Remover `PRICING: '/pricing'` |
| `src/app/routes/seller.routes.tsx` | **Remover 3 referências**: lazy import de `PricingPage` (linhas 42–44) + `sellerRoute('/pricing', PricingPage)` que aparece duas vezes (linhas 91 e 114, dentro do componente `SellerRoutes` e do export `sellerRoutes`) |
| `src/components/layout/SellerSidebar/SellerSidebar.tsx` | Remover item `{ id: 'pricing', label: 'Planos', path: '/pricing' }` do array do menu Suporte |
| `src/hooks/seller/index.ts` | Remover export de `useSellerSubscription` |
| `src/utils/email/templates.ts` | Remover export do template `seller_plan_change` |
| `src/pages/dev/EmailPreviewPage.tsx` | Remover `'seller_plan_change'` de `TEMPLATE_KEYS` (linha 30), seus dados mock (linha 177) e seu label (linha 233) — caso contrário o build quebra com TypeScript error após a deleção do template |
| `src/pages/seller/dashboard/SellerDashboard.css` | Remover blocos `.subscription-badge*` e `.subscription-badges-container` (código morto após Fase 1) |
| `src/data/seller-faq-data.ts` | Atualizar resposta sobre planos (`id: 'plans'`): único modelo gratuito, 15% de taxa, todos os recursos incluídos |
| `src/data/seller-guide-data.ts` | Substituir seção `id: 'planos-disponiveis'` com o novo modelo único; atualizar seção `id: 'pagamento-mensalidade'` |

### Critério de conclusão

- `npm run build` sem erros de TypeScript ou imports quebrados
- `npm run test` — todos passando
- `/pricing` não existe mais na aplicação (rota removida)
- Item "Planos" não aparece mais no sidebar do vendedor

---

## Fase 3 — Migration do Banco (executar por último)

**Pré-requisito:** Fases 1 e 2 em produção, estáveis, com testes passando.
**Atenção:** Os passos 3 e 4 são irreversíveis. Manter tabelas por ao menos 30 dias antes de dropar para preservar histórico de pagamentos.

### Passo 1 — Migrar os 7 vendedores pagantes para FREE

> **`public_seller_subscriptions` é uma BASE TABLE** (confirmado via `information_schema.tables`), não uma view. Os UPDATEs abaixo são SQL válido.

> **Antes de executar:** criar tabelas de backup para rollback:
> ```sql
> -- Backup reversível (executar ANTES dos UPDATEs)
> CREATE TABLE _backup_user_subscriptions_20260312 AS
>   SELECT * FROM user_subscriptions WHERE status = 'active';
>
> CREATE TABLE _backup_users_plan_20260312 AS
>   SELECT id, email, subscription_plan FROM users WHERE subscription_plan != 'FREE';
> ```
> Rollback caso necessário:
> ```sql
> -- Restaurar assinaturas (se precisar reverter)
> UPDATE user_subscriptions us
> SET status = b.status, auto_renew = b.auto_renew
> FROM _backup_user_subscriptions_20260312 b
> WHERE us.id = b.id;
>
> -- Restaurar planos dos users
> UPDATE users u
> SET subscription_plan = b.subscription_plan
> FROM _backup_users_plan_20260312 b
> WHERE u.id = b.id;
> ```
>
> **Nota sobre `'PRO'` vs `'PREMIUM'`:** há 1 user com `subscription_plan = 'PRO'` e 5 com `'PREMIUM'` na tabela `users`. São valores distintos causados por inconsistência histórica de sincronização (o frontend normalizava PREMIUM→PRO em runtime). O UPDATE cobre ambos pois usa `!= 'FREE'`.

```sql
-- Cancelar todas as assinaturas ativas
UPDATE user_subscriptions
SET status = 'cancelled', auto_renew = false
WHERE status = 'active';

-- Unificar todos os users no plano FREE
UPDATE users
SET subscription_plan = 'FREE'
WHERE subscription_plan != 'FREE';

-- Atualizar tabela pública de subscriptions
UPDATE public_seller_subscriptions
SET subscription_plan = 'FREE'
WHERE subscription_plan != 'FREE';
```

> **Nota sobre billing:** a plataforma não possui integração com processador de pagamentos recorrentes (sem webhooks externos de cancelamento). Os vendedores afetados foram informados previamente. Não há efeitos colaterais de billing ao cancelar as assinaturas no banco.

### Passo 2 — Remover triggers e funções

```sql
DROP TRIGGER IF EXISTS sync_subscription_plan_trigger ON user_subscriptions;
DROP FUNCTION IF EXISTS sync_user_subscription_plan();
DROP FUNCTION IF EXISTS sync_public_seller_subscriptions();
DROP FUNCTION IF EXISTS get_user_current_plan(uuid);
```

### Passo 3 — Deprecar tabelas (após 30 dias de estabilidade)

```sql
DROP TABLE IF EXISTS subscription_plans;
DROP TABLE IF EXISTS user_subscriptions;
DROP TABLE IF EXISTS subscription_payments;
DROP TABLE IF EXISTS subscription_sync_log;
DROP TABLE IF EXISTS subscription_sync_errors;
DROP TABLE IF EXISTS public_seller_subscriptions;
```

### Passo 4 — Remover campo `subscription_plan` de `users`

```sql
ALTER TABLE users DROP COLUMN subscription_plan;
```

Executar apenas após confirmar que nenhum código o referencia.

### Critério de conclusão da Fase 3

- `SELECT COUNT(*) FROM user_subscriptions WHERE status = 'active'` → retorna `0`
- `SELECT DISTINCT subscription_plan FROM users` → retorna apenas `'FREE'`
- `SELECT DISTINCT subscription_plan FROM public_seller_subscriptions` → retorna apenas `'FREE'`
- Nenhum erro nos logs do Supabase após executar os UPDATEs
- Triggers e funções removidos sem erros

---

## Decisões Registradas

| Decisão | Motivo |
|---|---|
| Limite de 20 produtos removido (ilimitado para todos) | Nunca foi enforced no banco; limite era apenas informativo |
| `/pricing` removida completamente (sem redirect) | Decisão deliberada. Tradeoff SEO aceito: links externos e bookmarks resultarão em 404. `/pricing` nunca foi incluída em `generate-sitemap.js` — nenhuma ação necessária no sitemap. |
| Insights (Analytics PRO) aberto para todos | "Todos os benefícios dos outros planos ficam grátis" |
| Migration de dados no final | Garantir que todos os testes passam antes de tocar em dados de vendedores reais |
| Tabelas de subscription mantidas por 30 dias antes de dropar | Preservar histórico de pagamentos para auditoria |

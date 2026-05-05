# Analytics Collection & Dashboard — Design

**Data:** 2026-05-05
**Owner:** Mateus
**Status:** Spec aprovada, aguardando plano de implementação

## Contexto e problema

O Modify possui hoje um sistema de coleta de analytics (`src/utils/collect/`) que envia eventos via edge function `ingest-analytics` para tabelas `analytics_events`, `analytics_session` e `visitor_profile`. Existe também um dashboard administrativo em `/admin/analytics` com 5 sub-páginas (Overview, Acquisition, Behavior, Realtime, Visitors/Sessions explorers).

Três problemas concretos motivam este redesign:

1. **Atribuição de fonte quebrada.** A captura de UTM (`src/utils/collect/utm.ts`) só lê parâmetros da URL. Não usa `document.referrer` para inferir a origem do tráfego. Resultado: praticamente toda sessão aparece como `(direct)`, mesmo quando o owner sabe que houve tráfego vindo do Google, Instagram, Linktree etc.

2. **Usuários logados não identificados.** O `AnalyticsConsentContext.trackEvent` força `user_id: null` em todos os eventos, mesmo quando há consent + sessão autenticada. O dashboard mostra apenas UUIDs truncados (`a3f2b9c1…`) sem nome ou email, tornando praticamente impossível associar comportamento a pessoas reais.

3. **Dashboard ilegível.** As 4 telas principais (Overview, Visitors, Sessions, Visitor Detail) priorizam densidade técnica sobre narrativa. UUIDs, paths crus, KPIs sem comparação, jornadas como código, "primeira fonte / última fonte" como duas colunas separadas. O proprietário do negócio não consegue tirar conclusões em segundos.

## Objetivos

1. **Atribuição correta de fonte** — eventos novos chegam com `utm_source/utm_medium` preenchidos a partir do referrer quando UTMs explícitas faltam; histórico já gravado é reclassificado retroativamente uma única vez.
2. **Identidade real de usuários logados** — quando há consent e sessão autenticada, o dashboard mostra avatar, nome, email e role do usuário.
3. **Reformulação completa das 4 telas** com narrativa, comparações, badges de canal, agrupamento visual e jornadas escaneáveis.
4. **Cobertura de testes alta** para evitar regressão (classifier, hooks, componentes, contexto de auth, edge function).

## Não-objetivos (escopo declarado fora)

- Gerador de UTMs no painel admin.
- Migração total do hook legado `useAnalytics` (mantido deprecated mas vivo).
- Mudanças nas páginas `RealtimePage` e `BehaviorPage` além da nova paleta de canais.
- Funil de conversão multi-passo (já existe `useFunnel`).
- Deduplicação retroativa de `visitor_id` por `user_id` (cross-device stitching) para dados antigos.

## Abordagem escolhida — B (classificação no servidor)

Avaliamos três abordagens para a classificação de fonte:

- **A** — Cliente classifica antes de enfileirar.
- **B** — Edge function classifica antes de gravar; histórico reclassificado por `UPDATE` one-shot.
- **C** — Cliente classifica + view SQL aplica regra equivalente em tempo de leitura sobre o histórico.

**Decisão: B.** Justificativa: dado fica auto-contido (qualquer query SQL ou ferramenta externa lê a coluna pronta), regras de classificação ficam em código TypeScript com testes unitários, sem duplicação cliente/SQL. Custo extra hoje (~1-2 dias) é absorvido pelo benefício de não acumular dívida técnica de divergência de regras.

## Arquitetura

```
CLIENTE
  init.ts → captureUtmParams()
  enrichment injeta visitor_id, session_id, user_id (NOVO), utm_*, referrer cru
       │
       ▼
EDGE FUNCTION (ingest-analytics)
  source-classifier.ts: classifySource(referrer, utm) → preenche
    utm_source, utm_medium, channel_group quando ausentes no payload
  grava classificado em analytics_events / analytics_session / visitor_profile
       │
       ▼
DB
  ALTER TABLE: +channel_group em analytics_session, +first/last_channel_group em visitor_profile
  Migration one-shot: UPDATE retroativo aplica mesma lógica em SQL para histórico
  v_visitor_with_user: view de join com profiles (email/nome/role/avatar)
       │
       ▼
DASHBOARD (4 telas reformuladas)
  hooks lêem channel_group direto da coluna
  identidade vem de v_visitor_with_user
```

### Princípios

1. **Servidor é fonte de verdade da classificação.** Cliente não classifica.
2. **`referrer` cru sempre preservado** (já é hoje, em `analytics_session.referrer`, `visitor_profile.first_referrer/last_referrer`, `analytics_events.referrer`). Permite reclassificar no futuro sem perda de dado.
3. **Sem materialized view.** Volume atual não justifica.
4. **Migrations idempotentes.** `WHERE channel_group IS NULL` no backfill permite re-execução segura.
5. **Consent gate intacto.** `disableQueue()` na rejeição continua barrando tudo.

## Captação

### Cliente

**Novo arquivo: `src/utils/collect/user-context.ts`**

Singleton com:

```ts
export function setCurrentUserId(id: string | null): void
export function getCurrentUserId(): string | null
```

**Mudança em `src/contexts/AuthContext.tsx`** — chama `setCurrentUserId(session.user.id)` quando autentica e `setCurrentUserId(null)` no logout / expiração de sessão.

**Mudança em `src/utils/collect/init.ts`** — `getAnalyticsEnrichment()` passa a incluir:

```ts
user_id: getCurrentUserId(),
```

**Mudança em `src/hooks/analytics/use-analytics-unified.ts`** — remove o roteamento dual (logado → `useAnalytics` antigo). Tudo passa pelo pipeline novo (`useAnalyticsConsent.trackEvent`). O `useAnalytics` legado permanece para os trackers ainda não migrados (`trackProductView`, `trackStoreView`, `trackCartAdd`, `trackOrderReview`, `trackSale`), marcado como `@deprecated`.

**Flag de rollback:** env var `VITE_ANALYTICS_LEGACY_DUAL_WRITE` (boolean) permite manter o caminho antigo em paralelo durante 2 semanas pós-deploy. Removida em PR de cleanup depois de validação.

**`AnalyticsConsentContext.trackEvent`** — para de forçar `user_id: null`. Passa o `user_id` que veio do enrichment.

### Edge function

**Novo arquivo: `supabase/functions/ingest-analytics/source-classifier.ts`**

Função pura:

```ts
export interface ClassifiedSource {
  source: string;
  medium: string;
  channel_group: 'Direct' | 'Organic' | 'Social' | 'Paid' | 'Referral' | 'Email';
}

export function classifySource(
  referrer: string | null | undefined,
  utm: { source?: string; medium?: string; gclid?: string; fbclid?: string }
): ClassifiedSource
```

**Regras de classificação (em ordem):**

1. Se `gclid` ou `fbclid` presente → `Paid` (mesmo sem outros sinais).
2. Se `utm.source` preenchido → usa `utm.source`/`utm.medium`. Channel:
   - `medium ∈ {cpc, ppc, paid, paid-social}` → `Paid`
   - `medium ∈ {social}` ou `source ∈ {instagram, facebook, tiktok, twitter, x, youtube, whatsapp}` → `Social`
   - `medium = organic` → `Organic`
   - `medium ∈ {email, newsletter}` → `Email`
   - default → `Referral`
3. Se sem UTM mas `referrer` presente, deriva por hostname:
   - `google.*`, `bing.*`, `duckduckgo.*`, `yahoo.*` → `(source)/organic/Organic`
   - `(l.|m.)?instagram.com` → `instagram/social/Social`
   - `(l.|m.)?facebook.com` → `facebook/social/Social`
   - `(vm.)?tiktok.com` → `tiktok/social/Social`
   - `twitter.com|x.com|t.co` → `twitter/social/Social`
   - `youtube.com|youtu.be` → `youtube/social/Social`
   - `linktr.ee` → `linktree/referral/Referral`
   - `wa.me|api.whatsapp.com|whatsapp.com` → `whatsapp/social/Social`
   - hostname do próprio site → `(direct)/(none)/Direct` (navegação interna não conta como referral)
   - qualquer outro hostname → `(hostname)/referral/Referral`
4. Sem UTM e sem referrer → `(direct)/(none)/Direct`.

**Mudança em `supabase/functions/ingest-analytics/upsert.ts`** — `buildVisitorUpsert` e `buildSessionUpsert` chamam `classifySource()` antes e preenchem:

- `analytics_session.utm_source`, `utm_medium`, `channel_group`
- `visitor_profile.first_utm_source`, `first_utm_medium`, `first_channel_group` (preservando first-touch via `upsert_visitor_profile` RPC)
- `visitor_profile.last_utm_source`, `last_utm_medium`, `last_channel_group`

**Mudança em `supabase/functions/ingest-analytics/types.ts`** — adiciona `channel_group?: string` no shape persistido.

## Schema (migrations)

Cinco arquivos SQL em `supabase/migrations/`, em ordem:

### 1. `add_channel_group_columns.sql`

```sql
ALTER TABLE analytics_session
  ADD COLUMN IF NOT EXISTS channel_group TEXT;

ALTER TABLE visitor_profile
  ADD COLUMN IF NOT EXISTS first_channel_group TEXT,
  ADD COLUMN IF NOT EXISTS last_channel_group TEXT;
```

### 2. `backfill_channel_group.sql`

Reclassifica histórico via `UPDATE` filtrado, idempotente:

```sql
UPDATE analytics_session SET
  utm_source = COALESCE(NULLIF(utm_source,''),
    CASE
      WHEN gclid IS NOT NULL OR fbclid IS NOT NULL THEN COALESCE(NULLIF(utm_source,''), 'paid')
      WHEN referrer ~* '(^https?://)?(www\.)?google\.' THEN 'google'
      WHEN referrer ~* '(^https?://)?(www\.)?bing\.'   THEN 'bing'
      WHEN referrer ~* '(^https?://)?(www\.)?duckduckgo\.' THEN 'duckduckgo'
      WHEN referrer ~* '(^https?://)?(www\.)?yahoo\.'  THEN 'yahoo'
      WHEN referrer ~* '(l\.|m\.)?instagram\.com' THEN 'instagram'
      WHEN referrer ~* '(l\.|m\.)?facebook\.com'  THEN 'facebook'
      WHEN referrer ~* '(vm\.)?tiktok\.com'       THEN 'tiktok'
      WHEN referrer ~* '(twitter\.com|x\.com|t\.co)' THEN 'twitter'
      WHEN referrer ~* '(youtube\.com|youtu\.be)' THEN 'youtube'
      WHEN referrer ~* 'linktr\.ee'               THEN 'linktree'
      WHEN referrer ~* '(wa\.me|api\.whatsapp\.com|whatsapp\.com)' THEN 'whatsapp'
      WHEN referrer IS NULL OR referrer = ''      THEN '(direct)'
      ELSE regexp_replace(referrer, '^https?://(www\.)?([^/]+).*$', '\2')
    END),
  utm_medium = COALESCE(NULLIF(utm_medium,''),
    CASE
      WHEN gclid IS NOT NULL OR fbclid IS NOT NULL THEN 'cpc'
      WHEN referrer ~* '(google|bing|duckduckgo|yahoo)\.' THEN 'organic'
      WHEN referrer ~* '(instagram|facebook|tiktok|twitter|x\.com|t\.co|youtube|youtu\.be|whatsapp|wa\.me)' THEN 'social'
      WHEN referrer ~* 'linktr\.ee' THEN 'referral'
      WHEN referrer IS NULL OR referrer = '' THEN '(none)'
      ELSE 'referral'
    END),
  channel_group = CASE
    WHEN gclid IS NOT NULL OR fbclid IS NOT NULL OR utm_medium IN ('cpc','ppc','paid','paid-social') THEN 'Paid'
    WHEN utm_medium = 'organic' THEN 'Organic'
    WHEN utm_medium = 'social'  THEN 'Social'
    WHEN utm_medium = 'email'   THEN 'Email'
    WHEN utm_source = '(direct)' OR (referrer IS NULL OR referrer = '') THEN 'Direct'
    ELSE 'Referral'
  END
WHERE channel_group IS NULL AND is_bot = FALSE;
```

Mesma lógica replicada para `visitor_profile.first_*` (usando `first_referrer`, `first_utm_*`, `first_gclid`, `first_fbclid`) e `last_*`. Filtro `is_bot = FALSE` evita inflar canais com tráfego automatizado.

**Plano para tabelas grandes:** se `analytics_session` exceder ~1M linhas no momento da migration, a fase de plano vai converter o `UPDATE` para batch via função PL/pgSQL com `LIMIT 50000` e loop, para evitar lock longo. Decisão tomada na fase de plano após `SELECT count(*)`.

### 3. `index_session_channel_group.sql`

```sql
CREATE INDEX IF NOT EXISTS idx_session_channel_group ON analytics_session(channel_group);
CREATE INDEX IF NOT EXISTS idx_session_started_channel ON analytics_session(started_at DESC, channel_group);
```

### 4. `view_visitor_with_user.sql`

```sql
CREATE OR REPLACE VIEW v_visitor_with_user AS
SELECT
  vp.*,
  p.email      AS user_email,
  p.full_name  AS user_name,
  p.role       AS user_role,
  p.avatar_url AS user_avatar
FROM visitor_profile vp
LEFT JOIN profiles p ON p.id = vp.user_id;
```

Nomes exatos das colunas em `profiles` (pode ser `name`/`role`/`user_role` etc.) confirmados na fase de plano via `\d profiles`.

### 5. `grants_v_visitor_with_user.sql` (condicional)

Só se a RLS de `profiles` for mais restrita que a de `visitor_profile`. Alternativas:

- Marcar a view como `SECURITY DEFINER` via função RPC dedicada `get_visitor_with_user()`.
- Ajustar policy de `profiles` para permitir leitura de `email/full_name/role/avatar_url` por admins.

Decisão tomada na fase de plano após inspeção das policies.

## UI — 4 telas reformuladas

### Tela 1 — Visão Geral (`/admin/analytics`)

**Antes:** 5 KPIs, gráfico linha único de sessões/dia, top 5 páginas.

**Depois:**

```
┌─ KPIs com delta vs. período anterior ────────────────────────────────┐
│  Sessões 1.247 ▲12%   Visitantes 893 ▲8%   Duração 3min12 ▼4%        │
│  Conversões 23 (1.8%) ▲21%  [sparkline em cada]                       │
└───────────────────────────────────────────────────────────────────────┘

┌─ De onde vem o tráfego (NOVO) ───────────────────────────────────────┐
│  Direct        ████████████████░░░░  580 sessões (46.5%)             │
│  Organic       ████████████░░░░░░░░  340 (27.3%)                     │
│  Social        ██████░░░░░░░░░░░░░░  185 (14.8%) ▼                   │
│   ↳ instagram  120                                                   │
│   ↳ tiktok      45                                                   │
│   ↳ whatsapp    20                                                   │
│  Referral      ███░░░░░░░░░░░░░░░░░   90 (7.2%)                      │
│  Paid          ██░░░░░░░░░░░░░░░░░░   52 (4.2%)                      │
└───────────────────────────────────────────────────────────────────────┘

┌─ Sessões por dia (stacked area por canal) ─┐ ┌─ Top páginas (legível) ┐
│ AreaChart empilhado, cores dos canais      │ │ ★ /                    │
└────────────────────────────────────────────┘ │   /loja/maria-modas    │
                                                │   /produto/...         │
                                                └────────────────────────┘
```

**Mudanças:**

- KPI cards ganham `delta?: { value, direction }` — comparação automática com período anterior (mesma duração imediatamente antes).
- Substitui "Páginas/sessão" por **"Conversões"** (sessões com `event_type = 'sale'`) + taxa.
- Bloco novo `AcquisitionBars` — barras horizontais expansíveis por `channel_group`, expansão mostra top sources do canal.
- `TimelineChart` substituído por `StackedTimelineChart` (Recharts AreaChart empilhado).
- Top páginas ganha 2ª coluna fina com nome legível resolvido via cache local (`Loja: Maria Modas` quando o path é `/loja/maria-modas`).

### Tela 2 — Visitantes (`/admin/analytics/visitors`)

**Antes:** 9 colunas técnicas (UUID truncado, 2 fontes separadas, eventos, etc.).

**Depois:**

```
Filtros: período · device · bots · ☐ só logados · 🔍 buscar email

┌─ Visitante ─────────────────────────────────────────────────────────┐
│ 👤 Maria Silva           há 12 min   8 ses.   🟣 Social/instagram   │
│    maria@exemplo.com                                  SP, Brasil    │
│    [cliente]                                                        │
├─────────────────────────────────────────────────────────────────────┤
│ 👤 João Costa            ontem 14:22 3 ses.   🔵 Organic/google     │
│    joao@loja.com.br                                   RJ, Brasil    │
│    [vendedor → Mari Modas] (link)                                   │
├─────────────────────────────────────────────────────────────────────┤
│ 🕶 anônimo · a3f2b9c1    há 2 horas  2 ses.   ⚫ Direct            │
│                                                       MG, Brasil    │
└─────────────────────────────────────────────────────────────────────┘
```

**Mudanças:**

- Componente `VisitorIdentity` (variante compacta) renderiza avatar + nome + email + role badge quando `userId` presente. Anônimos viram cinza neutro.
- Coluna "Canal" substitui "primeira fonte" + "última fonte" (mostra só última visita; primeira fica no detalhe).
- Localidade combina país + região.
- Filtros novos: `onlyLoggedIn` (checkbox) e `emailQuery` (input com debounce). Aplicados via `WHERE user_id IS NOT NULL` e `LIKE '%query%'` em `user_email`.
- "Eventos" sai da lista (vai pro detalhe). "Sessões" fica.
- Tempo relativo (`RelativeTime`) substitui timestamps absolutos.

### Tela 3 — Sessões (`/admin/analytics/sessions`)

**Antes:** 9 colunas. "Entrada → Saída" em path cru. "Resultado" como badge isolado.

**Depois:**

```
Filtros: período · device · bots · Canal ▾ · Resultado ▾ · 🔍 visitante

┌─ Quando · Quem · Veio de · Jornada · Duração ──────────────────────┐
│ há 12 min                                                          │
│ 👤 Maria Silva (maria@exemplo.com)                                 │
│ 🟣 instagram (social)                                              │
│ /loja/maria → /produto/calca → /carrinho → /checkout  ✅ Compra    │
│ 4min                                                               │
└────────────────────────────────────────────────────────────────────┘
```

**Mudanças:**

- 9 colunas → 5 grupos legíveis ("Quando", "Quem", "Veio de", "Jornada", "Duração").
- `JourneyBreadcrumb` (componente novo) substitui o "landing → exit" cru por breadcrumb horizontal dos 3 primeiros paths + outcome badge no final.
- 5 outcomes (`OutcomeBadge` expandido): ✅ Compra, 🛒 Carrinho, 🔍 Explorou, ⚪ Saiu, ❌ Bounce.
- Filtros novos: `Canal` (dropdown) e `Resultado` (dropdown).
- Device vira ícone pequeno ao lado do timestamp (📱/💻/📋); filtro mantido.
- Click → `SessionDrawer` (sem mudança).

### Tela 4 — Detalhe do Visitante (`/admin/analytics/visitors/:visitorId`)

**Antes:** header "Visitante a3f2b9c1…", 4 KPIs (Sessões/Eventos/Pedidos/Receita), painel "Atribuição" com 11 campos em `<dl>`, lista de pedidos rasa, sessões expansíveis com `<ol>`.

**Depois:**

```
┌─ Header com identidade ────────────────────────────────────────────┐
│ ┌────┐ Maria Silva                                  [⧉ copiar UUID]│
│ │ 👤 │ maria@exemplo.com · [cliente] · 🇧🇷 SP, Brasil              │
│ │    │ Cliente desde 12/03/2026 · última visita há 12 min          │
│ └────┘                                                             │
└────────────────────────────────────────────────────────────────────┘

KPIs: Sessões 8 · Páginas 47 · Pedidos 2 · Receita R$ 327,50

┌─ Como nos encontrou ──────────────────────────────────────────────┐
│ Primeira visita     🟣 Instagram → /loja/maria-modas              │
│ 12/03/2026          (social) — sem campanha                       │
│                                                                   │
│ Última visita       🔵 Google → /produto/calca-jeans              │
│ hoje há 12 min      (organic) — sem campanha                      │
│                                                                   │
│ Dispositivo         📱 Mobile · Chrome · Android                  │
│                                                                   │
│ ▸ Detalhes técnicos (UTMs, gclid, fbclid, IPs hashed)             │
└───────────────────────────────────────────────────────────────────┘

┌─ Pedidos (2) ────────────────────────────────────────────────────┐
│ ▶ 18/04/2026 14:22  pago        R$ 189,00                         │
│ ▶ 02/03/2026 09:15  entregue    R$ 138,50                         │
└──────────────────────────────────────────────────────────────────┘

┌─ Sessões (8) ────────────────────────────────────────────────────┐
│ Hoje há 12 min · 🔵 google · 4min · ✅ Compra                    │
│  /loja/maria-modas → /produto/calca-jeans → /carrinho → /checkout │
│ ────────────────────────────────────────────────────────────────  │
│ Ontem 22:18 · 🟣 instagram · 1min30s · 🔍 Explorou                │
│  /loja/maria-modas → /produto/blusa → /produto/saia               │
│ ...                                                               │
└──────────────────────────────────────────────────────────────────┘
```

**Mudanças:**

- Header com `VisitorIdentity` (variante expandida) substitui o "Visitante a3f2b9c1…".
- "Atribuição" vira "Como nos encontrou" — 3 blocos visuais (primeira visita / última visita / dispositivo). Campos técnicos (UTMs term/content, gclid, fbclid, referrer cru) em collapse `▸ Detalhes técnicos`.
- KPIs trocam "Eventos" por "Páginas" (mais útil para engajamento).
- Pedidos viram clicáveis (▶ expand) — items + status detalhado.
- Cada sessão vira card com mesmo padrão da Tela 3 (canal/duração/outcome/breadcrumb).
- Click no card → `SessionDrawer` (sem mudança).

## Hooks novos / alterados

| Hook | Mudança |
|---|---|
| `useAnalyticsKpis` | Busca paralela do período anterior + cálculo de delta. Inclui `conversions` e `conversionRate`. |
| `useAnalyticsTimeseries` | Retorna `{ date, sessions, byChannel: { Direct, Organic, Social, Paid, Referral, Email } }`. |
| `useAcquisitionBreakdown` | Lê `analytics_session.channel_group` direto. Retorna 2 níveis: `{ channel, count, sources: [{ source, count }] }`. |
| `useVisitorList` | Lê de `v_visitor_with_user`. Adiciona `onlyLoggedIn` e `emailQuery`. Retorna `userEmail/userName/userAvatar/userRole`. |
| `useVisitorDetail` | Idem — usa view e enriquece profile. |
| `useSessionList` | Adiciona filtros `channelGroup` e `outcome`. Inclui `pageJourney` truncada (3 paths). |
| `useConversionKpi` *(novo)* | Conta sessões com `event_type = 'sale'` no período. |

`staleTime: 60_000` mantido em todas. Sem websocket — `RealtimePage` é separada.

## Componentes novos / alterados

| Componente | Mudança |
|---|---|
| `KpiCard` | Prop `delta?: { value, direction }` exibe `▲/▼` colorido. |
| `ChannelBadge` *(novo)* | Badge colorido por canal, paleta consistente nas 4 telas. |
| `OutcomeBadge` | Expande para 5 outcomes (Compra/Carrinho/Explorou/Saiu/Bounce). |
| `VisitorIdentity` *(novo)* | Avatar + nome + email + role badge. Variante "compacta" e "expandida". Fallback anônimo. |
| `JourneyBreadcrumb` *(novo)* | Breadcrumb horizontal de paths formatados. Trunca o que não couber. |
| `AcquisitionBars` *(novo)* | Barras horizontais expansíveis por canal. |
| `StackedTimelineChart` *(novo)* | Recharts AreaChart empilhado por canal. `TimelineChart` antigo permanece para usos lineares. |
| `RelativeTime` *(novo)* | "há 12 min", "ontem 14:22", "há 3 dias". |

### Paleta de canais

Cores definidas em `src/styles/variables.css`, respeitando brand `#e6a57e`:

- Direct → cinza neutro
- Organic → azul
- Social → roxo
- Paid → verde
- Referral → âmbar
- Email → teal

## Testes

### Edge function (Deno)

`supabase/functions/ingest-analytics/tests/source-classifier.test.ts` — pelo menos um caso por regra:

- `google.com` → `google/organic/Organic`
- `www.google.com.br` → `google/organic/Organic`
- `l.instagram.com` → `instagram/social/Social`
- `m.facebook.com` → `facebook/social/Social`
- `vm.tiktok.com` → `tiktok/social/Social`
- `t.co/abc` → `twitter/social/Social`
- `youtu.be/xyz` → `youtube/social/Social`
- `linktr.ee/maria` → `linktree/referral/Referral`
- `wa.me/5511999...` → `whatsapp/social/Social`
- `example.com` → `example.com/referral/Referral`
- `""` / `null` → `(direct)/(none)/Direct`
- `utm_source=newsletter, utm_medium=email` → `newsletter/email/Email`
- `gclid` presente → `Paid` (mesmo sem utm)
- `fbclid` presente → `Paid`
- `utm_medium=cpc` → `Paid`
- mesmo hostname do site → `(direct)/(none)/Direct`

`tests/upsert.test.ts` — testes de integração: `buildSessionUpsert` e `buildVisitorUpsert` com payloads contendo só `referrer` retornam `channel_group` correto.

### Cliente

| Teste | Localização |
|---|---|
| `user-context.ts` set/get/null | `src/utils/collect/__tests__/user-context.test.ts` |
| Enrichment inclui `user_id` quando setado | `src/utils/collect/__tests__/event-queue.test.ts` (caso novo) |
| `AuthContext` chama `setCurrentUserId` no login/logout | `src/contexts/__tests__/AuthContext.test.tsx` |
| `useAnalyticsConsent.trackEvent` não força `user_id: null` | `src/hooks/analytics/__tests__/use-analytics-consent.test.ts` |
| `useAnalyticsUnified` usa pipeline novo para logados | `src/hooks/analytics/__tests__/use-analytics-unified.test.ts` |
| Hooks de admin retornam shape novo (`channel_group`, `userEmail`) | `src/hooks/admin/analytics/__tests__/` |
| `VisitorIdentity` (compacto e expandido, com e sem userId) | `src/components/admin/analytics/__tests__/VisitorIdentity.test.tsx` |
| `ChannelBadge` (todos os 6 canais) | `src/components/admin/analytics/__tests__/ChannelBadge.test.tsx` |
| `JourneyBreadcrumb` (truncamento, vazio) | `src/components/admin/analytics/__tests__/JourneyBreadcrumb.test.tsx` |
| `AcquisitionBars` (expand/collapse) | `src/components/admin/analytics/__tests__/AcquisitionBars.test.tsx` |
| `OutcomeBadge` (5 outcomes + função `deriveOutcome`) | `src/components/admin/analytics/__tests__/OutcomeBadge.test.tsx` |
| `KpiCard` com `delta` (positivo, negativo, zero, ausente) | `src/components/admin/analytics/__tests__/KpiCard.test.tsx` |
| `StackedTimelineChart` (renderiza séries por canal) | `src/components/admin/analytics/__tests__/StackedTimelineChart.test.tsx` |
| `RelativeTime` (todos os ranges: <1min, <1h, hoje, ontem, dias, semanas) | `src/utils/__tests__/analytics-format.test.ts` (caso novo) |
| `useConversionKpi` | `src/hooks/admin/analytics/__tests__/useConversionKpi.test.tsx` |

### Smoke (manual ou Playwright)

- Overview: cards mostram delta; bloco de aquisição renderiza; stacked area aparece.
- Visitors: filtro `só logados` reduz lista; busca por email funciona; click em vendedor leva para loja.
- Sessions: filtro `Canal=Social` reduz lista; outcome badge aparece em cada linha.
- Visitor Detail: header mostra email do usuário logado; "Como nos encontrou" mostra os 3 blocos.

## Riscos e mitigações

| Risco | Mitigação |
|---|---|
| RLS de `profiles` mais restrita que `visitor_profile` | Fase de plano lê schema/policies antes da migration. Se conflito, view vira `SECURITY DEFINER` via função RPC ou ajusta policy. |
| Backfill em tabela com muitos milhões de linhas trava deploy | Verificar `count(*)` na fase de plano. Se >1M, converter `UPDATE` em loop batch via PL/pgSQL com `LIMIT 50000`. |
| `useAnalyticsUnified` quebra fluxos legados | Flag `VITE_ANALYTICS_LEGACY_DUAL_WRITE` permite fallback paralelo. Removida em PR de cleanup após 2 semanas estáveis. |
| Backfill captura referrers de bots e infla canais | `WHERE is_bot = false` no `UPDATE`. |
| Paleta de canais conflita com brand | Cores definidas em `variables.css`, todas neutras vs. `#e6a57e`. Revisão visual antes do merge. |
| Edge function de ingestão lentifica com classifier | Classifier é puro, sem I/O. Latência adicional <1ms. Sem risco real. |
| Cliente envia `user_id` mas consent rejeitado | `disableQueue()` continua barrando antes de qualquer envio. Fluxo já testado em `event-queue.test.ts`. |
| Divergência entre regex SQL do backfill e classifier TypeScript | Backfill é one-shot. A partir do deploy, só o classifier importa. Documentar que a migration `backfill_channel_group.sql` não deve ser editada após aplicada. |

## Plano de migração e ordem de PR

PR #1 — **Captação:**
- `user-context.ts` + `AuthContext` integration.
- Enrichment passa `user_id`.
- `AnalyticsConsentContext.trackEvent` para de forçar `null`.
- `useAnalyticsUnified` migra para pipeline único (com flag).
- Testes do cliente.

PR #2 — **Edge function:**
- `source-classifier.ts` + testes Deno.
- `upsert.ts` chama classifier.
- Deploy via Management API (sem mexer no Docker local).

PR #3 — **Schema + backfill:**
- 5 migrations na ordem documentada.
- Validação manual: `SELECT channel_group, count(*) FROM analytics_session GROUP BY 1` antes/depois.
- View `v_visitor_with_user` criada e testada via SQL.

PR #4 — **Hooks + componentes base:**
- `useConversionKpi`, mudanças em `useAnalyticsKpis`/`useAnalyticsTimeseries`/`useVisitorList`/`useVisitorDetail`/`useSessionList`/`useAcquisitionBreakdown`.
- Componentes novos (`VisitorIdentity`, `ChannelBadge`, `JourneyBreadcrumb`, `AcquisitionBars`, `StackedTimelineChart`, `RelativeTime`) com testes.
- `KpiCard` ganha `delta`. `OutcomeBadge` expande.

PR #5 — **UI das 4 telas:**
- `AnalyticsOverviewPage`, `VisitorsExplorerPage`, `SessionsExplorerPage`, `VisitorDetailPage` reformuladas.
- Smoke manual + Playwright.
- Paleta nos design tokens.

PR #6 — **Cleanup (2 semanas depois):**
- Remove flag `VITE_ANALYTICS_LEGACY_DUAL_WRITE`.
- Marca `useAnalytics` como `@deprecated` com comentário sobre rota futura.

## Critérios de aceitação

1. Eventos novos chegam no DB com `channel_group` populado.
2. Eventos novos com sessão autenticada chegam com `user_id` populado e consent respeitado.
3. Histórico anterior reclassificado: `SELECT count(*) FROM analytics_session WHERE channel_group IS NULL AND is_bot = FALSE` retorna 0.
4. Dashboard `/admin/analytics` mostra deltas vs. período anterior nos 4 KPIs.
5. Bloco de aquisição mostra os 6 canais com expansão por source.
6. Lista de visitantes mostra email/nome/avatar para visitantes logados.
7. Lista de sessões filtra por `channelGroup` e `outcome`.
8. Detalhe do visitante mostra "Como nos encontrou" com 3 blocos.
9. Todos os testes passam (`npm run test` + Deno test da edge function).
10. Smoke manual passa nas 4 telas (logado e anônimo, mobile e desktop).

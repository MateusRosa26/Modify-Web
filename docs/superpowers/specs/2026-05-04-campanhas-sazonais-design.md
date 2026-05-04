# Campanhas Sazonais — Design Spec

**Data:** 2026-05-04
**Branch:** `feat/dia-das-maes`
**Trigger imediato:** Dia das Mães 2026-05-10 (faltam 6 dias)
**Escopo de longo prazo:** sistema genérico de campanhas reutilizável (Dia das Mães, Black Friday, Natal, Namorados, etc.)

---

## 1. Objetivo

Permitir que admins criem campanhas sazonais com produtos curados, expostas em duas superfícies:

- **Seção na home (`MarketplacePage`)** com preview compacto de produtos.
- **Página dedicada (`/campanha/:slug`)** com hero customizável, grid completo e filtros.

A composição de produtos pode misturar livremente:
- Marcas (lojas) selecionadas — auto puxa produtos delas.
- Filtros opcionais (categoria, gênero, faixa de preço).
- Produtos pinados manualmente — aparecem em posição fixa, antes dos auto.

Banners do site existentes ganham capacidade de linkar diretamente a uma campanha pelo `campaign_id`.

---

## 2. Schema de banco

### 2.1. Tabela `campaigns`

```sql
CREATE TABLE campaigns (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name            text NOT NULL,
  slug            text NOT NULL UNIQUE,
  subtitle        text,
  description     text,
  hero_image_url  text,
  starts_at       timestamptz NOT NULL,
  ends_at         timestamptz NOT NULL,
  priority        int NOT NULL DEFAULT 0,           -- maior = aparece primeiro na home
  is_active       boolean NOT NULL DEFAULT false,   -- kill switch manual; default FALSE (admin ativa explicitamente)
  show_on_home    boolean NOT NULL DEFAULT true,    -- exibir como seção na MarketplacePage
  product_limit   int NOT NULL DEFAULT 30 CHECK (product_limit > 0), -- cap total de produtos
  -- filtros opcionais (qualquer combinação)
  filter_categories  text[],
  filter_gender      text,                          -- 'FEMININO' | 'MASCULINO' | null
  filter_min_price   numeric,
  filter_max_price   numeric,
  -- ordenação multi-critério (lista ordenada de chaves de ORDER BY)
  auto_sort       text[] NOT NULL DEFAULT ARRAY['rating','best_sellers','recent'],
  -- tema visual (null = padrão do site)
  theme_color       text,
  background_color  text,
  cta_label         text NOT NULL DEFAULT 'Ver tudo',
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now(),
  CHECK (ends_at > starts_at)
);

CREATE INDEX idx_campaigns_active_window
  ON campaigns(is_active, show_on_home, starts_at, ends_at, priority DESC)
  WHERE is_active = true;

CREATE INDEX idx_campaigns_slug ON campaigns(slug);

-- Trigger pra manter updated_at correto em UPDATEs
CREATE OR REPLACE FUNCTION set_updated_at() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_campaigns_updated_at
  BEFORE UPDATE ON campaigns
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
```

Sem esse trigger, `updated_at` ficaria eternamente igual a `created_at` — quebraria `<lastmod>` no sitemap (seção 9).

**Valores válidos em `auto_sort`:** `'rating'`, `'best_sellers'`, `'recent'`, `'random'`. Validado via constraints **adicionados ao CREATE TABLE acima** (ou via ALTER TABLE separado):

```sql
ALTER TABLE campaigns
  ADD CONSTRAINT auto_sort_values CHECK (auto_sort <@ ARRAY['rating','best_sellers','recent','random']::text[]),
  ADD CONSTRAINT auto_sort_not_empty CHECK (cardinality(auto_sort) > 0);
```

**Slug:** auto-gerado a partir de `name` (NFD normalize → strip accents → lowercase → spaces para `-` → strip non-alphanum). Editável pelo admin. Validação `^[a-z0-9-]+$`. Blacklist de slugs reservados: `admin`, `api`, `auth`, `dev`, `index`.

**Tratamento de colisão de slug (UX):** ao salvar, se o slug colide com outro existente, form auto-sufixa com `-2`, `-3`, ... e exibe aviso "Slug ajustado para evitar conflito: `dia-das-maes-2`. Quer manter ou editar?". Admin pode aceitar ou alterar manualmente.

### 2.2. Tabela `campaign_stores` (marcas selecionadas)

```sql
CREATE TABLE campaign_stores (
  campaign_id  uuid REFERENCES campaigns(id) ON DELETE CASCADE,
  store_id     uuid REFERENCES stores(id)    ON DELETE CASCADE,
  is_featured  boolean NOT NULL DEFAULT false,
  sort_order   int,                              -- só usado quando is_featured = true
  PRIMARY KEY (campaign_id, store_id)
);

CREATE INDEX idx_campaign_stores_featured
  ON campaign_stores(campaign_id, is_featured, sort_order);
```

- `is_featured = true` → loja em destaque, posição definida por `sort_order` (1, 2, 3...).
- `is_featured = false` → loja regular, embaralhada com outras regulares no momento da resolução.
- Lojas em destaque com `sort_order IS NULL` são tratadas como tendo `sort_order = INFINITY` (vão depois das que têm valor explícito). Na UI admin, ao marcar `is_featured`, o sort_order é auto-atribuído como `MAX(sort_order)+1` entre as outras featured.

### 2.3. Tabela `campaign_products` (pinados manuais)

```sql
CREATE TABLE campaign_products (
  campaign_id  uuid REFERENCES campaigns(id) ON DELETE CASCADE,
  product_id   uuid REFERENCES products(id)  ON DELETE CASCADE,
  sort_order   int NOT NULL DEFAULT 0,
  PRIMARY KEY (campaign_id, product_id)
);
```

### 2.4. Alteração em `seller_banners` (ou tabela equivalente de banners)

```sql
ALTER TABLE seller_banners
  ADD COLUMN campaign_id uuid REFERENCES campaigns(id) ON DELETE SET NULL;
```

`ON DELETE SET NULL` (não cascade): se a campanha for excluída, o banner sobrevive, perdendo só o link. Admin pode reapontar.

> Nome final da tabela de banners será confirmado durante o plano de implementação (pode ser `seller_banners`, `marketplace_banners` ou outra).

---

## 3. Algoritmo de resolução de produtos

Implementado como RPC PostgreSQL `get_campaign_products(p_campaign_id uuid, p_extra_filters jsonb DEFAULT '{}'::jsonb, p_preview boolean DEFAULT false)`.

### 3.0. Semântica do merge de filtros

**Filtros da campanha (admin) e filtros da UI (usuário) se combinam por interseção dura.** Filtros da UI **só podem restringir mais** o universo da campanha; nunca expandi-lo.

| Filtro | Campanha define | UI envia | Resultado |
|---|---|---|---|
| `category` | `['Vestidos','Saias']` | `'Vestidos'` | `'Vestidos'` (válido) |
| `category` | `['Vestidos','Saias']` | `'Calças'` | Filtro UI **silenciosamente ignorado** (fora do universo); resultado = ['Vestidos','Saias'] |
| `min_price` | `100` | `50` | `100` (campanha prevalece, UI ignorada) |
| `min_price` | `100` | `150` | `150` (UI restringe mais) |
| `max_price` | `300` | `400` | `300` (campanha prevalece) |
| `gender` | `'FEMININO'` | `'MASCULINO'` | `'FEMININO'` (UI ignorada) |
| `store_id` | campaign_stores = [A,B,C] | `[A]` | `[A]` (válido) |
| `store_id` | campaign_stores = [A,B,C] | `[D]` | Ignorado; resultado = [A,B,C] |

Esta lógica fica encapsulada na RPC.

### 3.1. Passos da resolução

1. Carrega `campaign_products` ordenado por `sort_order` → bloco "pinados".
2. Calcula filtros efetivos via merge (regras 3.0).
3. Filtra produtos inválidos: `WHERE products.is_active = true AND products.has_stock = true AND stores.is_active = true`. Pinados também passam por esse filtro — produtos cujo seller foi desativado somem mesmo se pinados.
4. Carrega `campaign_stores`.
5. Calcula slots: `slots = product_limit - len(pinados_validos)`. Se `slots <= 0`, pula passos 6-12.
6. **Bifurcação por presença de marcas:**
   - **6a) Sem marcas selecionadas (`campaign_stores` vazio = "todas as lojas"):** sem alocação per-store. Pool global de produtos: aplica filtros, ordena por `auto_sort`, pega os primeiros `slots`. Single SELECT, sem iteração por loja. Vai pro passo 11.
   - **6b) Com marcas selecionadas:** continua passos 7-10 (alocação per-store).
7. Distribui slots entre `F` lojas em destaque + `R` lojas regulares: cada loja recebe quota `ceil(slots / (F + R))`.
8. Lojas destaque processadas em `sort_order` ascendente (NULLs no fim).
9. Lojas regulares processadas em ordem aleatória (shuffle por request — não por seed diário, decisão fechada).
10. Dentro de cada loja, produtos ordenados via `ORDER BY` construído a partir do array `auto_sort` (ex.: `ORDER BY ps.avg_rating DESC NULLS LAST, ps.total_sold DESC NULLS LAST, p.created_at DESC`). Cada loja contribui até sua quota.

    **Underfill aceito sem redistribuição**: se uma loja tem menos produtos que sua quota (após filtros), o resultado fica abaixo de `product_limit`. Não há re-balanceamento. Admin pode aumentar `product_limit` ou ajustar filtros se quiser mais produtos.
11. Deduplica contra os pinados.
12. Concatena: `[pinados] + [resultado de 6a OU 6b]` e corta em `product_limit`.

A bifurcação no passo 6 é crítica: sem ela, "todas as lojas" itera por *todas* as lojas ativas do site (potencialmente centenas), alocando ~1 produto por loja — query degrada e resultado fica subótimo.

### 3.2. Validação de visibilidade na RPC

`get_campaign_products` é `SECURITY DEFINER` (executa com privilégios elevados, **bypassa RLS**). Por isso, **valida visibilidade explicitamente no corpo da função** — RLS sozinha não basta.

```sql
-- No início da RPC:
IF p_preview AND is_admin() THEN
  -- ADMIN em modo preview: ignora janela, qualquer campanha é visível
  NULL;
ELSIF EXISTS (
  SELECT 1 FROM campaigns
  WHERE id = p_campaign_id
    AND is_active = true
    AND now() BETWEEN starts_at AND ends_at
) THEN
  -- Campanha publicamente visível: ok
  NULL;
ELSE
  RAISE EXCEPTION 'Campaign not visible' USING ERRCODE = '42501';
END IF;
```

Onde `is_admin()` é a função helper definida em 11.0. Sem essa checagem, qualquer usuário autenticado conseguiria chamar a RPC com qualquer `campaign_id` e receber produtos de campanhas inativas/expiradas.

Sem ADMIN ou sem auth, flag `p_preview` é ignorada (efetivamente cai no segundo branch). **Validação 100% server-side** — frontend não pode forjar.

### 3.3. RPC batch para a home

`get_active_campaigns_with_products(p_section_limit int DEFAULT 10, p_max_campaigns int DEFAULT 2)` retorna em **uma chamada**:

- Lista de campanhas com `is_active=true`, `show_on_home=true`, `now() BETWEEN starts_at AND ends_at`, ordenadas por `priority DESC, starts_at DESC`, **limitadas a `p_max_campaigns`** (default 2 — evita poluir home com 3+ campanhas concorrentes empurrando Trending pra baixo).
- Para cada campanha, executa o algoritmo 3.1 com `product_limit = p_section_limit` (default 10) — não cortando dos 30 do `product_limit` da campanha. A home pede 10, a página dedicada pede `product_limit`.

Evita N+1 quando há múltiplas campanhas concorrentes na home.

### 3.4. Materialização de stats

`avg_rating` e `total_sold` precisam estar materializados em `products` (ou em uma view materializada `product_stats`) pra `auto_sort = 'rating' | 'best_sellers'` escalar. O plano de implementação:

1. Audita o schema atual de `products`.
2. Se as colunas não existem materializadas, cria view materializada `product_stats(product_id, avg_rating, total_sold)` com refresh por `pg_cron` a cada 1h (Supabase já tem `pg_cron` ativo — ver memory).
3. **Refresh com `REFRESH MATERIALIZED VIEW CONCURRENTLY product_stats`** — exige `UNIQUE INDEX` em `product_id` (criar junto). Sem CONCURRENTLY, refresh trava SELECTs concorrentes.
4. RPC consulta `product_stats` no LEFT JOIN com `NULLS LAST` no ORDER BY pra produtos sem reviews/vendas não desaparecerem.

### 3.5. ORDER BY dinâmico no plpgsql

O array `auto_sort` resolve em `ORDER BY` SQL — mas SQL não aceita ORDER BY parametrizado. RPC constrói via `EXECUTE format(...)`:

```sql
v_order_by := array_to_string(
  ARRAY(SELECT CASE k
    WHEN 'rating' THEN 'ps.avg_rating DESC NULLS LAST'
    WHEN 'best_sellers' THEN 'ps.total_sold DESC NULLS LAST'
    WHEN 'recent' THEN 'p.created_at DESC'
    WHEN 'random' THEN 'RANDOM()'
  END FROM unnest(p_auto_sort) k),
  ', '
);
EXECUTE format('SELECT ... ORDER BY %s LIMIT %L', v_order_by, p_quota) ...;
```

CHECK constraint na coluna garante valores known-safe — sem risco de SQL injection mesmo com format/EXECUTE.

---

## 4. Rotas

### 4.1. Pública

```
/campanha/:slug → CampaignPage
```

Adicionada em `src/app/routes/public.routes.tsx`, dentro do `<Route element={<MarketplaceLayout />}>`, antes da rota dinâmica `/:gender`.

### 4.2. Admin

```
/admin/campanhas              → AdminCampaignsPage (lista)
/admin/campanhas/nova         → AdminCampaignFormPage (criar)
/admin/campanhas/:id          → AdminCampaignFormPage (editar)
```

Lazy load no chunk `seller-admin` (segue padrão dos demais admins).

---

## 5. Componentes públicos

### 5.1. `<CampaignSection campaign={Campaign} />`

Renderiza uma campanha como seção da home, no mesmo padrão visual de Trending/Novidades.

- Header: título (`name`) + subtitle (opcional) + botão CTA (`cta_label`) linkando pra `/campanha/{slug}`.
- Grid: usa `<ProductCard>` existente, idêntico ao resto do site.
- Aplica `theme_color` em acentos via CSS custom properties; `null` → padrão do site.
- Aplica `background_color` no wrapper; `null` → herda fundo da página.
- Skeleton loading idêntico ao das outras seções.
- Se zero produtos → seção não renderiza (oculta silenciosamente).
- IntersectionObserver dispara `campaign_section_view`.

### 5.2. `<CampaignPage />` — `/campanha/:slug`

- **Hero opcional:** se `hero_image_url` ou `subtitle` ou `description` existirem → bloco hero no topo com imagem/cores do tema.
- **Sidebar de filtros:** mesmo componente do `ExploreProductsPage` (todos os filtros: categoria, gênero, tamanho, cor, preço, loja, ordenação, etc.).
  - Filtros restritos ao **universo** da campanha: se admin definiu `filter_categories = ['Vestidos','Saias']`, sidebar só mostra essas duas como opções.
  - `filter_min_price` da campanha vira piso do range no slider de preço; `filter_max_price` vira teto.
  - Se há `campaign_stores`, o filtro "Loja" mostra só essas marcas. Se `campaign_stores` vazio, mostra todas as lojas ativas (comportamento original do `ExploreProductsPage`).
  - Implementação: `<ExploreFilters>` (nome confirmado no plano) ganha props opcionais `availableCategories?: string[]`, `availableStores?: string[]`, `priceFloor?: number`, `priceCeil?: number`, `availableGenders?: string[]`. Se prop `undefined`, comportamento atual (todos disponíveis). Se array, restringe.
- **Grid:** `<ProductCard>` idêntico ao do resto do site. **Sem paginação/scroll infinito**: a página renderiza `product_limit` produtos (default 30) numa carga só. Razão: `auto_sort` pode incluir `random`, que re-embaralha a cada request; paginar com cursor não é estável. Como campanhas têm cap pequeno por design (curadoria), 30 produtos cabem em uma tela com scroll natural. Filtros UI re-disparam a RPC e re-renderizam o grid completo.
- **SEO:** `<PageHelmet>` com `title = "{name} | Modify"`, canonical `/campanha/{slug}`, JSON-LD `CollectionPage` + `BreadcrumbList`.
- **Estados:**
  - Slug inexistente, `is_active=false`, fora da janela → 404.
  - Zero produtos → estado vazio amigável: título "Em breve novidades por aqui ✨" + texto curto + botão CTA "Ver tendências" linkando pra `/tendencias` (evita dead-end de UX).
  - `?preview=true` para usuário ADMIN (validado server-side via RPC, ver 3.2) → bypass das checks de janela/ativo. Não-ADMIN tem flag silenciosamente ignorada.
- Dispara `campaign_view` em pageview (custom event com metadata; não duplica com pageview automático do `useAnalyticsUnified` porque traz `campaign_id`).

### 5.3. Reuso obrigatório

- `<ProductCard>` — sem alteração.
- Grid CSS — mesmas classes/módulo das seções existentes (`Products.css`/`Sections.css`).
- Filtros — mesmo componente do `ExploreProductsPage` (`<ExploreFilters>` ou similar; nome confirmado no plano), recebendo prop opcional para limitar opções ao universo da campanha.

---

## 6. Hooks

Convenção: arquivos camelCase, prefixo `use`, hooks de admin em subpasta `admin/` (alinha com convenção do CLAUDE.md, sem sufixo `.admin.ts`).

```
src/hooks/campaigns/
├── index.ts
├── useCampaign.ts                       — fetch por slug; aceita { preview?: boolean }
├── useActiveCampaigns.ts                — lista pra home (RPC get_active_campaigns_with_products)
├── useCampaignProducts.ts               — resolve produtos da página dedicada
└── admin/
    ├── useAdminCampaigns.ts             — lista admin (todas, staleTime: 0)
    ├── useCampaignForm.ts               — create/update mutations
    ├── useCampaignStoresAdmin.ts        — add/remove/featured/sort de marcas
    ├── useCampaignPinnedProductsAdmin.ts — add/remove/sort de pinados
    └── useCampaignPreview.ts            — RPC preview_campaign_products(p_config jsonb)
```

**Cache:** queries públicas com `staleTime: 5min`. Queries admin com `staleTime: 0` (admin precisa ver mudança imediatamente). Admin mutations invalidam keys públicas e admin via `queryClient.invalidateQueries({ queryKey: ['campaigns'] })`.

---

## 7. Admin UI

### 7.1. Lista (`AdminCampaignsPage`)

- Tabela: nome, slug, status, datas, prioridade, # marcas, # produtos manuais, ações.
- Status calculado: `Agendada` (`now() < starts_at`) | `Ativa` (na janela + `is_active`) | `Expirada` (`now() > ends_at`) | `Desligada` (`is_active = false`).
- Filtro por status.
- Botão "Nova campanha" → form.
- Botão "Pré-visualizar" em cada linha → abre `/campanha/{slug}?preview=true` em nova aba.
- Botão "Duplicar" → cria cópia com nome "{nome} (cópia)" e `is_active=false`.

### 7.2. Form (`AdminCampaignFormPage`)

Estrutura em **4 abas** + painel de **Preview** ao lado:

**Aba 1 — Básico**
- `name`, `slug` (auto-derivado, editável; valida formato + blacklist)
- `subtitle`, `description`, `hero_image_url`
- `starts_at`, `ends_at` (datepicker com hora; rótulo claro "Horário de Brasília — BRT"; default fim 23:59)
- `priority` (numérico, com tooltip explicando)
- `is_active`, `show_on_home` (toggles)
- `product_limit` (numérico, default 30)
- `cta_label` (texto, default "Ver tudo")
- `theme_color`, `background_color` (color picker com botão "Limpar" pra null)

**Aba 2 — Marcas**
- Multi-select de lojas com busca por nome.
- Lista das selecionadas com:
  - Toggle "⭐ Destaque" por loja.
  - Drag-to-reorder pras destaque (sort_order) via `@dnd-kit/core` + `@dnd-kit/sortable`.
  - Lojas regulares ficam abaixo, sem ordem visual.
- Vazio = "todas as marcas" (notificar admin via texto).

**Aba 3 — Filtros e ordenação**
- Multi-select de `filter_categories` (a partir das categorias existentes em `products`).
- Dropdown de `filter_gender`.
- Range slider de `filter_min_price` / `filter_max_price`.
- Lista drag-to-reorder de `auto_sort` (`rating`, `best_sellers`, `recent`, `random`); botão "+ critério" mostra os ainda não adicionados.

> Drag-and-drop nas abas Marcas, Filtros e Pinados implementado com `@dnd-kit/core` + `@dnd-kit/sortable` (mesma lib em todas as 3).

**Aba 4 — Produtos pinados**
- Busca de produtos por nome ou loja.
- Lista dos pinados com drag-to-reorder e botão "remover".

**Painel de Preview** (lateral, sticky):
- Reusa `<CampaignSection>` em modo "draft": ao invés de chamar a RPC com `campaign_id`, chama RPC nova `preview_campaign_products(p_config jsonb, p_extra_filters jsonb)` que aceita a config inteira do form como JSON e roda o algoritmo 3.1 sem persistir nada. RPC `SECURITY DEFINER` com guard `IF NOT is_admin() THEN RAISE EXCEPTION` no início.
- Atualiza em tempo real (debounce 500ms) via `useCampaignPreview` (admin/).
- **MVP cut**: se a RPC `preview_campaign_products` ficar fora do MVP (custo de implementação ~1 dia), o preview cai pro fluxo "salve primeiro, depois pré-visualize" via botão "Pré-visualizar" (seção 7.1) que abre `/campanha/{slug}?preview=true`.

**Schema do `p_config jsonb`** (espelha estrutura de uma campanha + relacionamentos):
```json
{
  "filter_categories": ["Vestidos","Saias"],
  "filter_gender": "FEMININO",
  "filter_min_price": 100,
  "filter_max_price": null,
  "auto_sort": ["rating","best_sellers","recent"],
  "product_limit": 30,
  "stores": [
    {"store_id": "uuid-A", "is_featured": true,  "sort_order": 1},
    {"store_id": "uuid-B", "is_featured": true,  "sort_order": 2},
    {"store_id": "uuid-C", "is_featured": false, "sort_order": null}
  ],
  "pinned_products": [
    {"product_id": "uuid-X", "sort_order": 0},
    {"product_id": "uuid-Y", "sort_order": 1}
  ]
}
```
Campos ausentes/null usam defaults da tabela `campaigns`. Validação no início da RPC valida tipos e arrays vs `auto_sort` permitido.

### 7.3. Edição de banner

Form de banner (tabela confirmada no plano) ganha campo "Campanha vinculada":
- **Quem edita**: depende do contexto.
  - **Admin** (via página admin de banners, se existir, ou nova): autocomplete mostra **todas** as campanhas (ativas, agendadas, inativas, expiradas). Pode vincular/desvincular qualquer uma.
  - **Seller** (via dashboard de seller, se for o caso): autocomplete mostra apenas campanhas **publicamente visíveis** via RLS (ativas + dentro da janela). Limitação natural — seller não vê inativas, então não pode vinculá-las. Aceitável pro MVP.
- Grava `campaign_id`.
- Vazio = banner usa o link manual existente (não regride o comportamento atual).
- Aviso visual quando a campanha vinculada está expirada/inativa: badge "⚠️ Inativa" ao lado do nome (só visível pra admin, já que seller não consegue ver inativas).
- **Decisão pro plano**: confirmar se a edição de banner é seller-only, admin-only, ou misto, consultando o componente de banner existente.

---

## 8. Edge cases (resumo)

| Situação | Comportamento |
|---|---|
| Campanha ativa, dentro da janela, com produtos | Renderiza normal |
| `is_active = false` | 404 na página dedicada; ausente da home |
| `now() < starts_at` (agendada) | 404 |
| `now() > ends_at` (expirada) | 404 |
| `show_on_home = false` | Página existe; home não exibe |
| Sem produtos resolvidos | Home: seção oculta. Página dedicada: estado vazio "Em breve…" |
| Produto pinado virou inativo/sem estoque | Removido silenciosamente do resultado |
| Marca selecionada virou inativa | Produtos dela somem; outras marcas continuam |
| Slug inexistente | 404 |
| `?preview=true` + user ADMIN | Bypass das checks de janela/ativo |
| `?preview=true` + user não-ADMIN | Ignorado, comportamento padrão |

---

## 9. SEO

- `<title>` `<meta description>` `<meta og:*>` via `<PageHelmet>`.
- Canonical: `https://www.modifybr.com.br/campanha/{slug}`.
- JSON-LD `CollectionPage` (com `mainEntity: ItemList` listando `Product` resolvidos) + `BreadcrumbList` (Home → Campanhas → {nome}).
- `scripts/generate-sitemap.js` consulta `campaigns` ativas (`is_active=true AND now() BETWEEN starts_at AND ends_at`) e adiciona URLs `/campanha/{slug}` ao sitemap com `<lastmod>=updated_at`, `<priority>=0.8`.
- **Sitemap dinâmico vs build-time**: MVP aceita staleness — sitemap gerado no `npm run build` (que roda a cada deploy Vercel). Admin que cria campanha entre deploys pode esperar staleness até próximo deploy. Pós-MVP, considerar sitemap dinâmico via edge function `/sitemap.xml` ou trigger de re-deploy via webhook Vercel ao salvar campanha. Documentado como dívida técnica conhecida.
- Campanha expirada → 404 (sem redirect). `campaign_slug_redirects` fica fora do MVP.

---

## 10. Analytics

Eventos novos via `useAnalyticsUnified`:

| Evento | Quando dispara | Props |
|---|---|---|
| `campaign_view` | Pageview de `/campanha/:slug` | `campaign_id`, `slug`, `name` |
| `campaign_section_view` | `<CampaignSection>` entra no viewport (IntersectionObserver, threshold 0.5) | `campaign_id`, `slug`, `position` (índice na home) |
| `campaign_section_click` | Clique em `<ProductCard>` dentro de `<CampaignSection>` | `campaign_id`, `product_id` |
| `campaign_cta_click` | Clique no botão CTA da seção | `campaign_id`, `cta_label` |
| `campaign_banner_click` | Clique em banner com `campaign_id` preenchido | `campaign_id`, `banner_id` |

Atribuição de pedido (`orders.source_campaign_id`) **fora do MVP**.

---

## 11. Permissões e RLS

`AdminProtectedRoute` no front + policies RLS abaixo no banco.

### 11.0. Helper `is_admin()`

Função reusável pra evitar a "RLS recursion gotcha" do Supabase (policies que leem `users` falham se `users` tem RLS restritiva):

```sql
CREATE OR REPLACE FUNCTION is_admin() RETURNS boolean
LANGUAGE sql SECURITY DEFINER STABLE
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1 FROM users
    WHERE id = auth.uid() AND user_type = 'ADMIN'
  );
$$;

GRANT EXECUTE ON FUNCTION is_admin() TO authenticated;
```

(Não concedido a `anon`: anon sempre cairia no `EXISTS=false` por `auth.uid()=NULL`, grant é desnecessário e amplia superfície sem ganho.)

`SECURITY DEFINER` faz a função executar com privilégios elevados, bypassando RLS de `users` e retornando o resultado correto sempre.

**`SET search_path = public, pg_temp` é obrigatório em toda função `SECURITY DEFINER`** pra prevenir search_path injection (atacante com permissão de criar objetos não consegue hijackar a função). Aplica-se a `is_admin`, `get_campaign_products`, `get_active_campaigns_with_products` e `preview_campaign_products`. Triggers como `set_updated_at` não precisam (rodam como o user invocador, sem privilégio elevado).

### 11.1. RLS — `campaigns`

```sql
ALTER TABLE campaigns ENABLE ROW LEVEL SECURITY;

-- Leitura pública: só campanhas ativas dentro da janela
CREATE POLICY "campaigns_select_public_active" ON campaigns
  FOR SELECT TO anon, authenticated
  USING (
    is_active = true
    AND now() BETWEEN starts_at AND ends_at
  );

-- ADMIN: leitura/escrita total
CREATE POLICY "campaigns_admin_all" ON campaigns
  FOR ALL TO authenticated
  USING (is_admin())
  WITH CHECK (is_admin());
```

### 11.2. RLS — `campaign_stores` e `campaign_products`

```sql
ALTER TABLE campaign_stores ENABLE ROW LEVEL SECURITY;

-- Leitura pública: amarrada à visibilidade da campanha
CREATE POLICY "campaign_stores_select_public" ON campaign_stores
  FOR SELECT TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1 FROM campaigns c
      WHERE c.id = campaign_stores.campaign_id
        AND c.is_active = true
        AND now() BETWEEN c.starts_at AND c.ends_at
    )
  );

-- ADMIN: full access
CREATE POLICY "campaign_stores_admin_all" ON campaign_stores
  FOR ALL TO authenticated
  USING (is_admin())
  WITH CHECK (is_admin());
```

(Mesma estrutura pra `campaign_products`.)

### 11.3. RPCs e validação dentro do corpo

Todas as RPCs são `SECURITY DEFINER` com `SET search_path = public, pg_temp` (bypassam RLS, executam com privilégios elevados, blindadas contra search_path injection). Por isso, **cada RPC valida visibilidade explicitamente** dentro do corpo — RLS sozinha não protege quando a função é SECURITY DEFINER.

#### Assinaturas e tipos de retorno

```sql
-- Retorna lista ordenada de produtos (rows completos, com JOIN nos dados necessários pro card)
get_campaign_products(
  p_campaign_id   uuid,
  p_extra_filters jsonb DEFAULT '{}'::jsonb,
  p_preview       boolean DEFAULT false
) RETURNS TABLE (
  product_id   uuid,
  position     int,            -- ordem final no resultado (1..product_limit)
  source       text            -- 'pinned' | 'featured' | 'regular' | 'global' (debug)
)

-- Retorna campanhas + seus produtos resolvidos como JSON aninhado
get_active_campaigns_with_products(
  p_section_limit int DEFAULT 10,
  p_max_campaigns int DEFAULT 2
) RETURNS jsonb
-- shape: [{ "campaign": {...}, "products": [{...}, ...] }, ...]

-- Retorna mesma estrutura de get_campaign_products, mas a partir de config draft
preview_campaign_products(
  p_config        jsonb,
  p_extra_filters jsonb DEFAULT '{}'::jsonb
) RETURNS TABLE (
  product_id   uuid,
  position     int,
  source       text
)
```

Cliente faz fetch dos dados completos do produto via query existente em `useProductsByIds` (ou similar — confirmar nome no plano), passando `product_id[]` retornado pela RPC. Esse split (RPC retorna ordem + IDs; client busca dados) mantém a RPC enxuta e reusa cache de produtos.

#### Validações específicas de cada RPC

- `get_campaign_products` — checa: ADMIN+preview OU campanha pública visível (regra completa em 3.2). Levanta exception se nenhum dos dois.
- `get_active_campaigns_with_products` — query interna já filtra `is_active AND show_on_home AND now() BETWEEN starts_at AND ends_at`, sem necessidade de checagem extra (entrada não tem campaign_id).
- `preview_campaign_products` — guard no início:
  ```sql
  IF NOT is_admin() THEN
    RAISE EXCEPTION 'Admin access required' USING ERRCODE = '42501';
  END IF;
  ```

---

## 12. Performance

- Index `idx_campaigns_active_window` cobre query da home.
- Index `idx_campaigns_slug` cobre fetch da página dedicada.
- RPC batch `get_active_campaigns_with_products` evita N+1.
- View materializada `product_stats` (se necessária) refresh periódico via cron.
- React Query `staleTime: 5min` em queries públicas.
- Imagens da campanha (hero, ProductCard) já passam pelo pipeline WebP do site.

---

## 13. Estrutura de arquivos esperada

```
src/
├── app/routes/
│   ├── public.routes.tsx          (+ rota /campanha/:slug)
│   └── admin.routes.tsx           (+ rotas /admin/campanhas/*)
├── pages/
│   ├── campaign/
│   │   ├── CampaignPage.tsx
│   │   ├── CampaignPage.module.css
│   │   └── __tests__/CampaignPage.test.tsx
│   └── admin/
│       ├── AdminCampaignsPage.tsx
│       ├── AdminCampaignsPage.module.css
│       ├── AdminCampaignFormPage.tsx
│       ├── AdminCampaignFormPage.module.css
│       └── __tests__/AdminCampaignFormPage.test.tsx
├── components/
│   ├── campaigns/
│   │   ├── CampaignSection.tsx
│   │   ├── CampaignSection.module.css
│   │   ├── CampaignHero.tsx
│   │   └── __tests__/CampaignSection.test.tsx
│   └── admin/campaigns/
│       ├── CampaignBasicTab.tsx
│       ├── CampaignStoresTab.tsx
│       ├── CampaignFiltersTab.tsx
│       ├── CampaignPinnedProductsTab.tsx
│       └── CampaignPreviewPanel.tsx
├── hooks/campaigns/
│   ├── index.ts
│   ├── useCampaign.ts
│   ├── useActiveCampaigns.ts
│   ├── useCampaignProducts.ts
│   ├── __tests__/useCampaignProducts.test.ts
│   └── admin/
│       ├── useAdminCampaigns.ts
│       ├── useCampaignForm.ts
│       ├── useCampaignStoresAdmin.ts
│       ├── useCampaignPinnedProductsAdmin.ts
│       └── useCampaignPreview.ts
├── types/
│   └── campaign.ts
└── utils/
    ├── campaign-slug.ts             (slugify + validação + blacklist)
    └── __tests__/campaign-slug.test.ts

supabase/migrations/
└── YYYYMMDD_campaigns.sql            (data definida no momento da execução do plano)

scripts/
└── generate-sitemap.js              (alteração: incluir campanhas ativas)
```

**RPCs criadas (na migration):**
- `is_admin()` — helper de role check
- `get_campaign_products(p_campaign_id, p_extra_filters, p_preview)`
- `get_active_campaigns_with_products(p_section_limit, p_max_campaigns)`
- `preview_campaign_products(p_config, p_extra_filters)`

---

## 14. Timeline pro Dia das Mães 2026-05-10

| Dia | Entrega |
|---|---|
| 2026-05-04 (hoje) | Spec aprovado + plano de implementação escrito |
| 2026-05-05 / 05-06 | Migration + RPCs + types + hooks + admin CRUD básico |
| 2026-05-07 | Componentes públicos (`CampaignSection`, `CampaignPage`), banner FK, integração home |
| 2026-05-08 | Sitemap, analytics, testes, polish, theme colors, preview admin |
| 2026-05-09 (sex) | Admin cria a campanha "Dia das Mães" com marcas reais. QA em staging. Deploy produção. |
| 2026-05-10 (dom) | Dia das Mães |

### MVP cuts (se apertar o cronograma)

Cortáveis sem virar dívida estrutural:

- `featured stores` + `auto_sort` multi-key → simplificar pra `auto_sort` único.
- `theme_color`/`background_color` → enviar null e usar padrão; admin edita pós-lançamento.
- View materializada de stats → usar `LEFT JOIN` direto em `product_reviews`/`order_items`; otimizar pós-lançamento.
- Painel de preview no admin → form sem preview (admin usa botão "Pré-visualizar" pra abrir nova aba).

**Não cortáveis:** schema base, página dedicada, seção na home, banner FK, admin CRUD funcional, sitemap, filtros constraint do universo da campanha.

---

## 15. Estratégia de testes

- **Vitest unit:** `slugify` + blacklist de slugs reservados (`utils/campaign-slug.ts`). Testes co-localizados em `__tests__/`.
- **Vitest + RTL:** `<CampaignSection>` rendering com mocks; estados (loading, vazio, erro). Form admin: validação de campos, transição de abas, drag-to-reorder.
- **RPC tests:** fixtures Supabase locais (ou `pgtap` se já adotado) cobrindo:
  - Algoritmo 3.1 com cada combinação (só pinados; só marcas; pinados + marcas + filtros; underfill; preview ADMIN; preview não-ADMIN).
  - RLS: verifica que SELECT público só retorna ativas; INSERT/UPDATE só funciona pra ADMIN.
  - Merge de filtros UI: campanha + UI compatível, UI fora do universo (ignorado).
- **E2E (Playwright se houver no projeto):** smoke test de `/campanha/dia-das-maes` em produção/staging.

## 16. Reality check — auditoria do schema (2026-05-04)

Auditoria do banco real ajustou várias premissas do spec. Resumo:

### Schema real (confirmado via Supabase MCP)

| Spec dizia | Realidade |
|---|---|
| `stores(id)` | `seller_profiles(id)` |
| `stores.is_active` | `seller_profiles.is_active` ✓ |
| `products.is_active` | `products.status` (enum) — `status = 'ACTIVE'` é o equivalente |
| `products.has_stock` | `products.is_in_stock` (boolean materializado) |
| `avg_rating` materializar via view | `products.average_rating` **já materializado** ✓ |
| `total_sold` materializar via view | `products.sales_count` **já materializado** ✓ |
| `seller_banners` table | **Não existe.** Banners são colunas em `seller_profiles` (`cover_image`, `vertical_banner`, `banner_2`, `banner_3`) — específicos por seller |

### Implicações no plano

1. **`product_stats` view materializada NÃO é necessária.** Colunas `average_rating`, `sales_count`, `total_reviews` já existem em `products`. Auto_sort consulta colunas diretas, sem JOIN extra.
2. **`auto_sort = 'best_sellers'` ordena por `sales_count`** (não `total_sold`).
3. **FK em `campaign_stores.store_id` aponta para `seller_profiles(id)`.** Mantém o nome `store_id` (semântica frontend ≠ schema).
4. **Filtro de produtos válidos: `products.status = 'ACTIVE' AND products.is_in_stock = true AND seller_profiles.is_active = true`.**
5. **Banner integration sai do MVP.** Não há tabela de banners marketplace-wide. Vira dívida pós-MVP — implementação do banner é separada e estática.
6. **`users.user_type = 'ADMIN'` confirmado** — pattern já em uso.
7. **`@dnd-kit/core@^6.3.1`, `@dnd-kit/sortable@^10.0.0` já em `package.json`.** Sem nova dep.
8. **Componente de filtros: `<ProductFilters>`** em `src/components/product/ProductFilters.tsx:74`. Já tem props extensíveis (`categoryIds`, `minPrice`, `maxPrice`, `sellerId`).
9. **Datepicker = `<input type="date">` nativo.** Sem lib.
10. **Form admin usa `useState` manual + função `setForm()`**, não React Hook Form. Pattern em `AdminCouponsPage.tsx`.
11. **Sem Playwright E2E** — só Vitest + RTL. Smoke test E2E sai do MVP, vira manual QA.

### Decisões pós-audit ainda em aberto pro plano

1. Posicionamento exato da nova seção na home (`MarketplacePage.tsx:188-267` mostra: Banners → Lojas → Trending → Novidades → Promoções). Sugestão pro Dia das Mães: acima de "Lojas" (visibilidade máxima).
2. `useProductsByIds` hook não existe. Plano cria.
3. RLS de `users.user_type` — verificar se permite `auth.uid()` ler própria row. `is_admin()` `SECURITY DEFINER` resolve independente.

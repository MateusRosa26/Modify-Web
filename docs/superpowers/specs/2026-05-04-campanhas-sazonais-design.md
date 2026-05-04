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
  is_active       boolean NOT NULL DEFAULT true,    -- kill switch manual independente das datas
  show_on_home    boolean NOT NULL DEFAULT true,    -- exibir como seção na MarketplacePage
  product_limit   int NOT NULL DEFAULT 30,          -- cap total de produtos resolvidos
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
```

**Valores válidos em `auto_sort`:** `'rating'`, `'best_sellers'`, `'recent'`, `'random'`. Validado por CHECK constraint na coluna garantindo que todo elemento do array está nesse conjunto.

**Slug:** auto-gerado a partir de `name` (kebab-case ASCII), editável pelo admin. Validação `^[a-z0-9-]+$`. Blacklist de slugs reservados: `admin`, `api`, `auth`, `dev`, `index`.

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

Implementado como RPC PostgreSQL `get_campaign_products(p_campaign_id uuid, p_extra_filters jsonb)`.

**Passos:**

1. Carrega `campaign_products` ordenado por `sort_order` → bloco "pinados".
2. Aplica filtros globais da campanha (`filter_categories`, `filter_gender`, `filter_min_price`, `filter_max_price`) **+** filtros extras vindos da UI (`p_extra_filters` da página dedicada).
3. Filtra produtos inativos: `WHERE products.is_active = true AND products.has_stock = true`. Mesmo pinados são removidos se inativos.
4. Carrega `campaign_stores`. Se vazio → "todas as lojas".
5. Calcula slots: `slots = product_limit - len(pinados_validos)`.
6. Distribui slots entre `F` lojas em destaque + `R` lojas regulares: cada loja recebe `ceil(slots / (F + R))`.
7. Lojas destaque processadas em `sort_order` ascendente.
8. Lojas regulares processadas em ordem aleatória (shuffle por request, ou seed por dia — decidido na implementação; default: por request).
9. Dentro de cada loja, produtos ordenados via `ORDER BY` construído a partir do array `auto_sort` (ex.: `ORDER BY avg_rating DESC NULLS LAST, total_sold DESC NULLS LAST, created_at DESC`).
10. Deduplica contra os pinados.
11. Concatena: `[pinados] + [destaque1, destaque1, ..., destaque2, destaque2, ..., regular_X, regular_X, ..., regular_Y, regular_Y, ...]` e corta em `product_limit`.

### 3.1. RPC batch para a home

`get_active_campaigns_with_products()` retorna em **uma chamada**:

- Lista de campanhas com `is_active=true`, `show_on_home=true`, `now() BETWEEN starts_at AND ends_at`, ordenadas por `priority DESC, starts_at DESC`.
- Para cada campanha, os primeiros 10 produtos resolvidos (preview da home).

Evita N+1 quando há múltiplas campanhas concorrentes na home.

### 3.2. Materialização de stats

`avg_rating` e `total_sold` precisam estar materializados em `products` (ou em uma view materializada `product_stats`) pra `auto_sort = 'rating' | 'best_sellers'` escalar. O plano de implementação:

1. Audita o schema atual de `products`.
2. Se as colunas não existem materializadas, cria view materializada `product_stats(product_id, avg_rating, total_sold, ...)` com refresh por cron (ex.: a cada 1h) ou trigger em `order_items`/`product_reviews`.
3. RPC consulta `product_stats` no JOIN.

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
  - `filter_min_price` da campanha vira piso do range no slider de preço.
  - Se há `campaign_stores`, o filtro "Loja" mostra só essas marcas.
- **Grid:** `<ProductCard>` idêntico, paginação/scroll infinito como `ExploreProductsPage`.
- **SEO:** `<PageHelmet>` com `title = "{name} | Modify"`, canonical `/campanha/{slug}`, JSON-LD `CollectionPage` + `BreadcrumbList`.
- **Estados:**
  - Slug inexistente, `is_active=false`, fora da janela → 404.
  - Zero produtos → estado vazio amigável ("Em breve…").
  - `?preview=true` para usuário ADMIN → bypass das checks de janela/ativo.
- Dispara `campaign_view` em pageview.

### 5.3. Reuso obrigatório

- `<ProductCard>` — sem alteração.
- Grid CSS — mesmas classes/módulo das seções existentes (`Products.css`/`Sections.css`).
- Filtros — mesmo componente do `ExploreProductsPage` (`<ExploreFilters>` ou similar; nome confirmado no plano), recebendo prop opcional para limitar opções ao universo da campanha.

---

## 6. Hooks

```
src/hooks/campaigns/
├── useCampaign.ts                  — fetch por slug com validação de janela
├── useActiveCampaigns.ts           — lista campanhas pra home (RPC batch)
├── useCampaignProducts.ts          — resolve produtos da página dedicada (com filtros UI extras)
├── useCampaigns.admin.ts           — lista admin (todas, inclusive inativas)
├── useCampaignForm.admin.ts        — create/update mutations
├── useCampaignStores.admin.ts      — gerenciar marcas (add/remove/featured/sort)
└── useCampaignPinnedProducts.admin.ts — gerenciar pinados (add/remove/sort)
```

**Cache:** queries públicas com `staleTime: 5min`. Admin mutations invalidam queries relevantes via `queryClient.invalidateQueries`.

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
  - Drag-to-reorder pras destaque (sort_order).
  - Lojas regulares ficam abaixo, sem ordem visual.
- Vazio = "todas as marcas" (notificar admin via texto).

**Aba 3 — Filtros**
- Multi-select de `filter_categories` (a partir das categorias existentes em `products`).
- Dropdown de `filter_gender`.
- Range slider de `filter_min_price` / `filter_max_price`.
- Lista drag-to-reorder de `auto_sort` (`rating`, `best_sellers`, `recent`, `random`); botão "+ critério" mostra os ainda não adicionados.

**Aba 4 — Produtos pinados**
- Busca de produtos por nome ou loja.
- Lista dos pinados com drag-to-reorder e botão "remover".

**Painel de Preview** (lateral, sticky):
- Reusa `<CampaignSection>` com a configuração atual (sem persistir).
- Atualiza em tempo real (debounce 300ms) conforme admin mexe.

### 7.3. Edição de banner

Form de `seller_banners` ganha campo "Campanha vinculada":
- Autocomplete por nome.
- Grava `campaign_id`.
- Vazio = banner usa o link manual existente (não regride o comportamento atual).
- Aviso visual quando a campanha vinculada está expirada/inativa.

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
- JSON-LD `CollectionPage` + `BreadcrumbList` (Home → Campanhas → {nome}).
- `scripts/generate-sitemap.js` consulta `campaigns` ativas (`is_active=true AND now() BETWEEN starts_at AND ends_at`) e adiciona URLs `/campanha/{slug}` ao sitemap com `<lastmod>=updated_at`, `<priority>=0.8`.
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

## 11. Permissões

- Endpoints admin (criar/editar/excluir campanhas, gerenciar stores/products) protegidos via `AdminProtectedRoute` + RLS Supabase exigindo `auth.user.user_type = 'ADMIN'`.
- RPC `get_campaign_products` e `get_active_campaigns_with_products` `SECURITY DEFINER`, públicas (qualquer um pode ler campanhas ativas).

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
│   │   └── CampaignPage.module.css
│   └── admin/
│       ├── AdminCampaignsPage.tsx
│       ├── AdminCampaignsPage.module.css
│       ├── AdminCampaignFormPage.tsx
│       └── AdminCampaignFormPage.module.css
├── components/
│   ├── campaigns/
│   │   ├── CampaignSection.tsx
│   │   ├── CampaignSection.module.css
│   │   └── CampaignHero.tsx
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
│   ├── useCampaigns.admin.ts
│   ├── useCampaignForm.admin.ts
│   ├── useCampaignStores.admin.ts
│   └── useCampaignPinnedProducts.admin.ts
├── types/
│   └── campaign.ts
└── utils/
    └── campaign-slug.ts             (slugify + validação + blacklist)

supabase/migrations/
└── 20260505_campaigns.sql            (data ajustada quando plano executar)

scripts/
└── generate-sitemap.js              (alteração: incluir campanhas ativas)
```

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

## 15. Decisões em aberto pro plano de implementação

1. Nome da tabela de banners (confirmar `seller_banners` ou outra).
2. Se `products` já tem `avg_rating`/`total_sold` materializados ou se cria view.
3. Nome exato do componente de filtros do `ExploreProductsPage` e se ele aceita a customização proposta.
4. Posicionamento exato da seção na home: acima de Trending? Em slot específico? (sugestão: acima de Trending pro Dia das Mães; configurar pós-lançamento se necessário).
5. Se a query de listagem de campanhas no admin usa pagination ou carrega tudo (provável: tudo, volume baixo).

Estas decisões ficam pro `writing-plans` resolver com leitura do código.

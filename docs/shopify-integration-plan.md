# Shopify Integration Plan — Modify Marketplace

> **Data:** 2026-03-31
> **Status:** Planejado (não iniciado)
> **Branch:** `shopify`
> **Referência:** Espelha a integração Nuvemshop existente (OAuth only implementado)

---

## Resumo

Permitir que sellers importem produtos de suas lojas Shopify para a Modify, seguindo o mesmo padrão da integração Nuvemshop. O seller conecta a loja via OAuth, seleciona produtos, preenche campos exclusivos da Modify em massa, e importa.

## Motivação

Sellers de moda independente que já vendem na Shopify têm catálogos de 50-500 produtos. Cadastrar cada um manualmente no wizard de 10 etapas da Modify é inviável. A tabela `seller_integrations` já é genérica e suporta `platform = 'shopify'`.

---

## 1. Pré-requisitos (one-time setup)

1. Criar conta no [Shopify Partners](https://partners.shopify.com)
2. Criar um **App público** (ou custom app com OAuth) no Dashboard
3. Configurar:
   - **App URL**: `https://www.modifybr.com.br/seller/integrations`
   - **Allowed redirection URL(s)**: `https://ubbihsxoyvkprmtaqile.supabase.co/functions/v1/shopify-oauth-callback`
4. Selecionar scopes: `read_products,read_inventory`
5. Anotar **Client ID** (API Key) e **Client Secret**
6. Salvar como secrets no Supabase:
   - `SHOPIFY_CLIENT_ID`
   - `SHOPIFY_CLIENT_SECRET`
   - `TOKENS_ENCRYPTION_KEY` (já existe, compartilhado com NS e MP)

---

## 2. OAuth Flow — Comparação com Nuvemshop

### Tabela comparativa

| Etapa | Nuvemshop | Shopify |
|-------|-----------|---------|
| **Auth URL** | `https://www.tiendanube.com/apps/{APP_ID}/authorize` | `https://{shop}.myshopify.com/admin/oauth/authorize` |
| **Params** | `response_type=code&scope=read_products&state={state}&redirect_uri={url}` | `client_id={key}&scope=read_products,read_inventory&redirect_uri={url}&state={state}` |
| **Diferença chave** | App ID na URL path | `client_id` como query param + precisa do `{shop}` domain |
| **Callback params** | `?code={code}&state={state}` | `?code={code}&hmac={hmac}&shop={shop}&state={state}&timestamp={ts}` |
| **Validação extra** | Apenas `state` | **HMAC-SHA256** obrigatório + validar shop termina em `.myshopify.com` |
| **Token endpoint** | `POST https://www.tiendanube.com/apps/authorize/token` | `POST https://{shop}.myshopify.com/admin/oauth/access_token` |
| **Token body** | `{ client_id, client_secret, grant_type: "authorization_code", code }` | `{ client_id, client_secret, code }` (sem grant_type) |
| **Token response** | `{ access_token, user_id (store_id), scope }` | `{ access_token, scope }` (shop vem do callback, não da response) |
| **Token expira?** | Não | **Não** (offline token — permanente até uninstall) |
| **Header de auth na API** | `Authentication: bearer {token}` (quirk da NS) | `X-Shopify-Access-Token: {token}` |

### Diferença crítica: precisa do `shop` domain

Na Nuvemshop, o seller não precisa informar nada — o OAuth já sabe qual loja é pelo app. Na Shopify, o seller precisa informar o **domínio da loja** (ex: `minhaloja.myshopify.com`) ANTES de iniciar o OAuth. O `oauth-start` precisa receber esse campo no body.

---

## 3. Fase 1 — OAuth + Card na IntegrationsPage

### Arquivos novos

| Arquivo | Responsabilidade |
|---------|-----------------|
| `supabase/functions/shopify-oauth-start/index.ts` | Edge Function: gerar auth URL (recebe `{ shop }` do seller) |
| `supabase/functions/shopify-oauth-callback/index.ts` | Edge Function: validar HMAC + trocar code por token + salvar |
| `src/hooks/seller/use-shopify-integration.ts` | Hook React (espelha `use-nuvemshop-integration.ts`, muda platform para `'shopify'`) |
| `supabase/migrations/YYYYMMDD_shopify_integration.sql` | Tabela `shopify_product_map` |

### Arquivos a modificar

| Arquivo | Mudança |
|---------|---------|
| `src/pages/seller/settings/IntegrationsPage.tsx` | Adicionar card Shopify (com input pro shop domain `.myshopify.com`) |
| `.env.example` | Adicionar `SHOPIFY_CLIENT_ID` e `SHOPIFY_CLIENT_SECRET` |

### 3.1 Edge Function: `shopify-oauth-start`

Espelha `nuvemshop-oauth-start` com estas diferenças:
- Recebe `{ shop: "minhaloja.myshopify.com" }` no body
- Valida que `shop` termina em `.myshopify.com`
- Salva `shop` na `pending_oauth_states` (precisa adicionar coluna `platform_data jsonb` ou salvar no campo existente)
- Monta URL:

```
https://{shop}/admin/oauth/authorize?client_id={SHOPIFY_CLIENT_ID}&scope=read_products,read_inventory&redirect_uri={callback_url}&state={state}
```

### 3.2 Edge Function: `shopify-oauth-callback`

Espelha `nuvemshop-oauth-callback` com estas diferenças adicionais:

**a) HMAC Validation (OBRIGATÓRIO — não existe na NS)**

```typescript
async function verifyShopifyHmac(query: URLSearchParams, secret: string): Promise<boolean> {
  const hmac = query.get("hmac");
  if (!hmac) return false;

  // 1. Remover hmac dos params
  const params = new URLSearchParams(query);
  params.delete("hmac");

  // 2. Ordenar alfabeticamente e montar query string
  const entries = [...params.entries()].sort(([a], [b]) => a.localeCompare(b));
  const message = new URLSearchParams(entries).toString();

  // 3. Computar HMAC-SHA256
  const key = new TextEncoder().encode(secret);
  const msgBuf = new TextEncoder().encode(message);
  const cryptoKey = await crypto.subtle.importKey(
    "raw", key, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", cryptoKey, msgBuf);
  const computed = [...new Uint8Array(sig)]
    .map(b => b.toString(16).padStart(2, "0")).join("");

  // 4. Timing-safe compare
  if (computed.length !== hmac.length) return false;
  const a = new TextEncoder().encode(computed);
  const b = new TextEncoder().encode(hmac);
  let result = 0;
  for (let i = 0; i < a.length; i++) result |= a[i] ^ b[i];
  return result === 0;
}
```

**b) Validação do shop domain**

```typescript
const shop = url.searchParams.get("shop");
if (!shop || !shop.match(/^[a-zA-Z0-9][a-zA-Z0-9\-]*\.myshopify\.com$/)) {
  return redirectError("Domínio da loja inválido");
}
```

**c) Token exchange**

```typescript
const tokenRes = await fetch(`https://${shop}/admin/oauth/access_token`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    client_id: Deno.env.get("SHOPIFY_CLIENT_ID"),
    client_secret: Deno.env.get("SHOPIFY_CLIENT_SECRET"),
    code,
  }),
});

// Response: { access_token: "shpua_xxx", scope: "read_products,read_inventory" }
const tokenData = await tokenRes.json();
```

**d) Fetch store name**

```typescript
let storeName = "Loja Shopify";
try {
  const storeRes = await fetch(`https://${shop}/admin/api/2025-01/shop.json`, {
    headers: { "X-Shopify-Access-Token": tokenData.access_token },
  });
  if (storeRes.ok) {
    const { shop: shopData } = await storeRes.json();
    storeName = shopData.name || storeName;
  }
} catch (e) {
  console.error("Failed to fetch store name (non-blocking):", e);
}
```

**e) Salvar integração**

Usa o mesmo RPC `upsert_seller_integration` com `p_platform: "shopify"`.

### 3.3 Hook: `use-shopify-integration.ts`

Cópia do `use-nuvemshop-integration.ts` com:
- `platform: 'shopify'` nas queries
- `startOAuth` recebe `shop: string` como parâmetro
- Invoca `shopify-oauth-start` com `{ shop }`
- Query key: `['shopify-integration', user?.id]`

### 3.4 Card na IntegrationsPage

Adicionar segundo card abaixo do Nuvemshop:
- **Desconectado**: Input text `"minhaloja.myshopify.com"` + botão "Conectar Shopify"
- **Conectado**: Nome da loja + badge "Conectada" + botão "Importar Produtos" (disabled) + "Desconectar"
- Logo: ícone/texto "Shopify" com cor verde `#96bf48`

### 3.5 Migration

```sql
-- shopify_product_map — maps Shopify product GIDs to Modify product IDs
CREATE TABLE IF NOT EXISTS shopify_product_map (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_id uuid NOT NULL REFERENCES seller_profiles(id) ON DELETE CASCADE,
  integration_id uuid NOT NULL REFERENCES seller_integrations(id) ON DELETE CASCADE,
  shopify_product_gid text NOT NULL, -- formato: "gid://shopify/Product/123456"
  modify_product_id uuid NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  imported_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_integration_shopify_product UNIQUE (integration_id, shopify_product_gid)
);

ALTER TABLE shopify_product_map ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Sellers can view own shopify product map"
  ON shopify_product_map FOR SELECT
  USING (seller_id IN (
    SELECT id FROM seller_profiles WHERE user_id = auth.uid()
  ));

CREATE INDEX IF NOT EXISTS idx_shopify_product_map_integration
  ON shopify_product_map (integration_id);
```

**Nota:** A `pending_oauth_states` precisa de uma coluna extra para armazenar o `shop` domain (necessário no callback para trocar o code):

```sql
ALTER TABLE pending_oauth_states ADD COLUMN IF NOT EXISTS platform_data jsonb DEFAULT '{}';
```

Isso permite salvar `{ "shop": "minhaloja.myshopify.com" }` no `oauth-start` e recuperar no `oauth-callback`.

---

## 4. Fase 2 — Import de Produtos (GraphQL)

### 4.1 Edge Function: `shopify-fetch-products`

Proxy entre frontend e Shopify GraphQL Admin API.

**Endpoint Shopify:** `POST https://{shop}/admin/api/2025-01/graphql.json`

**Headers:**
```
Content-Type: application/json
X-Shopify-Access-Token: {access_token}
```

**Query GraphQL:**

```graphql
query FetchProducts($first: Int!, $after: String) {
  products(first: $first, after: $after, query: "status:active") {
    pageInfo {
      hasNextPage
      endCursor
    }
    nodes {
      id                    # GID: "gid://shopify/Product/123456"
      title
      descriptionHtml
      handle
      status
      totalInventory
      images(first: 20) {
        nodes {
          url
          altText
        }
      }
      variants(first: 100) {
        nodes {
          id
          title
          price
          compareAtPrice     # preço "de" (original) — inverso do promotional_price da NS
          sku
          barcode
          weight
          weightUnit         # KILOGRAMS, GRAMS, POUNDS, OUNCES
          selectedOptions {
            name             # "Color", "Size", "Cor", "Tamanho"
            value            # "Blue", "M", etc.
          }
          inventoryQuantity
          inventoryItem {
            id
          }
        }
      }
      options {
        name                 # "Color", "Size"
        values               # ["Blue", "Red", "Green"]
      }
    }
  }
}
```

**Fluxo:**
1. Busca credenciais do seller em `seller_integrations` (decripta token)
2. Executa query GraphQL paginada (cursor-based, não page number como NS)
3. Consulta `shopify_product_map` para marcar "já importado"
4. Normaliza dados para formato unificado do frontend
5. Retorna lista com flag `already_imported`

**Paginação:** Cursor-based. Frontend envia `{ after: "cursor_string" }`. Usar `first: 50` por chamada (Shopify rate limit: 1000 points/segundo, query de produtos custa ~10-20 points).

**Rate limiting:** Shopify usa cost-based throttling. Incluir `extensions { cost { requestedQueryCost, actualQueryCost, throttleStatus { maximumAvailable, currentlyAvailable, restoreRate } } }` na query para monitorar.

### 4.2 Edge Function: `shopify-import-products`

Batch de até 5 produtos (mesmo padrão NS).

**Input:** Mesmo formato que `nuvemshop-import-products` com enrichment + color_mappings + size_mappings.

**Diferenças no processamento:**

| Aspecto | Nuvemshop | Shopify |
|---------|-----------|---------|
| Atributos | `product.attributes` array posicional | `product.options[].name` nomeado |
| Valores/variante | `variant.values[index]` | `variant.selectedOptions[{name, value}]` |
| Estoque | `variant.stock` ou `inventory_levels[]` | `variant.inventoryQuantity` |
| Imagens | `product.images[].src` | `product.images.nodes[].url` |
| Preço | `variant.price` string | `variant.price` string |
| Preço promocional | `variant.promotional_price` | `variant.compareAtPrice` (preço "de", INVERSO) |
| Peso | `variant.weight` (gramas) | `variant.weight` + `variant.weightUnit` (converter!) |
| IDs | `bigint` numérico | GID string `"gid://shopify/Product/123456"` |
| Descrição | `product.description` multilíngue `{pt: "..."}` | `product.descriptionHtml` string direta |
| Nome | `product.name` multilíngue | `product.title` string direta |
| Stock ilimitado | `variant.stock === ""` → 999 | `variant.inventoryQuantity === null` se não tracked → 999 |

**Conversão de peso:**

```typescript
function toGrams(weight: number, unit: string): number {
  switch (unit) {
    case "KILOGRAMS": return Math.round(weight * 1000);
    case "GRAMS": return Math.round(weight);
    case "POUNDS": return Math.round(weight * 453.592);
    case "OUNCES": return Math.round(weight * 28.3495);
    default: return Math.round(weight);
  }
}
```

**Preço compareAtPrice (inverso da NS):**

Na Nuvemshop: `price` = preço normal, `promotional_price` = preço com desconto.
Na Shopify: `price` = preço de venda atual, `compareAtPrice` = preço "de" (riscado, original).

Mapeamento para Modify:
- Se `compareAtPrice` existe e > `price`: `products.price = compareAtPrice`, `products.sale_price = price`
- Se não: `products.price = price`, `products.sale_price = null`

**Idioma dos atributos:**

Shopify usa nomes em inglês por padrão ("Color", "Size"), mas sellers brasileiros podem ter em PT. Auto-match:

```typescript
const COLOR_NAMES = ["Color", "Colour", "Cor", "Cores"];
const SIZE_NAMES = ["Size", "Tamanho", "Tamanhos"];

function isColorOption(name: string): boolean {
  return COLOR_NAMES.some(n => n.toLowerCase() === name.toLowerCase());
}

function isSizeOption(name: string): boolean {
  return SIZE_NAMES.some(n => n.toLowerCase() === name.toLowerCase());
}
```

### 4.3 Frontend: NuvemshopImportFlow → ShopifyImportFlow

Mesmo design de 5 etapas do spec original (`docs/superpowers/specs/2026-03-25-nuvemshop-product-import-design.md`), adaptando:

1. **Etapa 1 — Carregando catálogo**: Paginação cursor-based (não page number)
2. **Etapa 2 — Selecionar produtos**: Mesmo layout
3. **Etapa 3 — Preencher dados obrigatórios**: Mesmo layout
4. **Etapa 4 — Revisar mapeamento**: Adaptações no auto-match (nomes EN→PT)
5. **Etapa 5 — Importando**: Mesmo batch de 5

---

## 5. Banco de Dados — Resumo

### Tabelas existentes que já suportam Shopify
- `seller_integrations` — `platform = 'shopify'`, constraint `UNIQUE(seller_id, platform)` permite
- `pending_oauth_states` — `platform = 'shopify'` (precisa adicionar coluna `platform_data jsonb`)

### Tabelas novas
- `shopify_product_map` — mapeamento GID ↔ UUID do produto Modify

### RPCs existentes que já funcionam
- `upsert_seller_integration(p_seller_id, p_platform, p_store_id, p_store_name, p_token, p_key)` — genérico
- `get_seller_integration(p_seller_id, p_platform, p_key)` — genérico

---

## 6. Webhooks (v3 — sync futuro)

| Evento | Topic Shopify | Uso |
|--------|---------------|-----|
| Produto criado | `products/create` | Adicionar no catálogo Modify |
| Produto atualizado | `products/update` | Atualizar nome, preço, imagens |
| Produto deletado | `products/delete` | Marcar como inativo na Modify |
| Estoque atualizado | `inventory_levels/update` | Sync quantidade |
| App desinstalada | `app/uninstalled` | Marcar `is_active = false` |

---

## 7. Sequência de Implementação

### Fase 1 (OAuth + Card)
1. Migration: `shopify_product_map` + `ALTER pending_oauth_states ADD platform_data`
2. Edge Function: `shopify-oauth-start`
3. Edge Function: `shopify-oauth-callback`
4. Hook: `use-shopify-integration.ts`
5. Modificar: `IntegrationsPage.tsx` (adicionar card Shopify)
6. Configuração: secrets no Supabase
7. `.env.example` update
8. Testes manuais

### Fase 2 (Import de produtos)
1. Edge Function: `shopify-fetch-products` (GraphQL)
2. Edge Function: `shopify-import-products` (batch de 5)
3. Frontend: `ShopifyImportFlow` (modal 5 etapas)
4. Ativar botão "Importar Produtos" no card

---

## 8. Referências

- [Shopify OAuth Authorization Code Grant](https://shopify.dev/docs/apps/build/authentication-authorization/access-tokens/authorization-code-grant)
- [Shopify Authentication Overview](https://shopify.dev/docs/apps/build/authentication-authorization)
- [Shopify Products GraphQL Query](https://shopify.dev/docs/api/admin-graphql/latest/queries/products)
- [Shopify Product Object (GraphQL)](https://shopify.dev/docs/api/admin-graphql/latest/objects/Product)
- [Shopify ProductVariant Object](https://shopify.dev/docs/api/admin-graphql/latest/objects/ProductVariant)
- [Shopify Webhooks Reference](https://shopify.dev/docs/apps/build/webhooks)
- [Shopify OAuth Access Tokens Guide](https://ezapps.io/blogs/shopify-oauth-access-tokens-guide)
- [Shopify Inventory Management GraphQL](https://www.shopify.com/partners/blog/multi-location_and_graphql)
- [Nuvemshop Integration Spec (referência)](docs/superpowers/specs/2026-03-25-nuvemshop-product-import-design.md)
- [Nuvemshop OAuth Plan (referência)](docs/superpowers/plans/2026-03-25-nuvemshop-oauth-integrations.md)

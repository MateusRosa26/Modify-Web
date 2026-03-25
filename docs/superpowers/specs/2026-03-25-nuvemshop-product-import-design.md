# Nuvemshop Product Import — Design Spec

**Data:** 2026-03-25
**Status:** Em revisão

## Resumo

Permitir que sellers importem produtos de suas lojas Nuvemshop para a Modify, eliminando o maior atrito do onboarding. O seller conecta a loja via OAuth, seleciona produtos, preenche campos exclusivos da Modify em massa, e importa. Versão 1 é import one-shot (sem sync contínuo), com arquitetura preparada para evolução futura.

## Motivação

Sellers de moda independente que já vendem na Nuvemshop têm catálogos de 50-500 produtos. Cadastrar cada um manualmente no wizard de 10 etapas da Modify é inviável. Com a importação, o seller conecta a loja em 2 minutos e traz seus produtos com esforço mínimo.

## Decisões de Design

| Decisão | Escolha | Motivo |
|---------|---------|--------|
| Scope v1 | Import one-shot (sem sync) | Validar fluxo com sellers reais antes de investir em sync |
| Localização | Área do vendedor → Configurações → Integrações | Funciona pra sellers novos e existentes |
| Processamento de imagens | Download + reupload sem compressão | Edge Functions têm CPU limit 2s, Sharp não roda em Deno. Supabase Storage Image Transformations serve WebP no CDN |
| Batch size | 5 produtos por chamada de Edge Function | Conservador pra respeitar CPU limit e timeouts |
| Preenchimento de campos Modify | Em massa com agrupamento | Seller seleciona N produtos, aplica gênero/categoria/subcategoria de uma vez |
| Auto-match cores/tamanhos | Fuzzy match + relatório + resolução inline | Automático onde possível, seller resolve edge cases |
| Status dos produtos importados | ACTIVE se completo, DRAFT se faltando dados | Sem curadoria manual — se tudo preenchido, publica direto |
| Preço por variante | Menor preço como `price`, avisar seller | Modify tem preço único por produto |
| Peso/dimensões por variante | Maior peso + maiores dimensões | Conservador pra não subestimar frete (seller paga Melhor Envio) |
| Token NS | Não expira, criptografado com pgcrypto | Mesmo padrão do MP. Handle 401 → marcar inativo |
| Produtos com 3+ atributos | Flag pra revisão manual | Modify suporta max 2 (cor + tamanho) |
| Produtos sem variantes | Import normal, "tamanho único" | NS sempre tem ≥1 variante virtual |
| Quality attributes | Opcional — não bloqueia ACTIVE | Seller preenche depois se quiser |
| Re-sync | Fora do scope v1 | Seller edita manualmente na Modify |

---

## 1. Banco de Dados

### Tabela: `seller_integrations`

Armazena conexões com plataformas externas (extensível pra futuras integrações).

| Coluna | Tipo | Default | Propósito |
|--------|------|---------|-----------|
| `id` | uuid PK | `gen_random_uuid()` | |
| `seller_id` | uuid FK → seller_profiles | | Vendedor |
| `platform` | text NOT NULL | | `'nuvemshop'` (extensível) |
| `platform_store_id` | text | | ID da loja na plataforma |
| `platform_store_name` | text | | Nome da loja |
| `access_token_encrypted` | text | | Token criptografado via pgcrypto |
| `is_active` | boolean | `true` | Conexão ativa |
| `import_status` | text | `'idle'` | `idle` / `in_progress` / `completed` / `failed` |
| `last_import_at` | timestamptz | | Última importação |
| `created_at` | timestamptz | `now()` | |
| `updated_at` | timestamptz | `now()` | |

Constraints:
- `UNIQUE(seller_id, platform)` — uma conexão por plataforma por seller
- RLS: seller só vê/edita suas próprias integrações

### Tabela: `nuvemshop_product_map`

Mapeamento entre produto NS e produto Modify. Impede reimportação.

| Coluna | Tipo | Default | Propósito |
|--------|------|---------|-----------|
| `id` | uuid PK | `gen_random_uuid()` | |
| `seller_id` | uuid FK → seller_profiles | | |
| `integration_id` | uuid FK → seller_integrations | | |
| `nuvemshop_product_id` | bigint NOT NULL | | ID do produto na NS |
| `modify_product_id` | uuid FK → products | | ID do produto criado na Modify |
| `imported_at` | timestamptz | `now()` | |

Constraints:
- `UNIQUE(integration_id, nuvemshop_product_id)` — impede duplicatas
- RLS: seller só vê seus próprios mapeamentos

### Tabela: `pending_oauth_states`

Mapeia `state` param do OAuth ao seller que iniciou o fluxo. TTL 10 minutos.

| Coluna | Tipo | Default | Propósito |
|--------|------|---------|-----------|
| `state` | text PK | | Random state gerado no oauth-start |
| `seller_id` | uuid FK | | Seller que iniciou |
| `created_at` | timestamptz | `now()` | Para TTL cleanup |

Cleanup: cron job ou `WHERE created_at < now() - interval '10 minutes'` no callback.

### RPC: `import_nuvemshop_product`

Função `SECURITY DEFINER` que insere um produto completo em transação:

```
BEGIN
  INSERT INTO products (
    name, description, price, sale_price, seller_id, gender,
    category_id, subcategory_id, weight, package_length, package_width, package_height,
    sku, slug, status, total_stock, is_in_stock,
    color_data,        -- JSON array de IDs de cores selecionadas
    size_data,         -- JSON array de nomes de tamanhos selecionados
    color_variants,    -- JSON com info de variantes por cor
    color_images       -- JSON com imagens associadas por cor (null pra import)
  )
  INSERT INTO product_images (product_id, image, position, is_primary, alt_text)
  INSERT INTO product_inventory (
    product_id, size_name,
    color_name,                -- nome legível da cor (ex: "Azul Marinho")
    standard_color_id,         -- UUID da cor padrão da Modify (não string)
    seller_custom_color_id,    -- null pra import (usa cores padrão)
    quantity,
    size_table_id,             -- FK da size table associada à subcategoria
    is_active                  -- true
  )
  INSERT INTO nuvemshop_product_map (seller_id, integration_id, nuvemshop_product_id, modify_product_id)
COMMIT
```

**Campos importantes:**
- `color_data`: array de `standard_color_id` UUIDs (ex: `["uuid-azul", "uuid-preto"]`)
- `size_data`: array de nomes de tamanhos (ex: `["P", "M", "G"]`)
- `total_stock`: soma de todas as quantidades do inventário
- `is_in_stock`: `total_stock > 0`
- `standard_color_id` no inventory: UUID da cor da Modify, vem do `color_mappings`
- `size_table_id`: derivado da subcategoria selecionada pelo seller no enrichment

Se qualquer etapa falhar → ROLLBACK completo, nenhum dado órfão.

### Criptografia do token

Usar `pgcrypto` com `TOKENS_ENCRYPTION_KEY` (mesmo padrão do Mercado Pago):
- Encrypt: `pgp_sym_encrypt(token, key)`
- Decrypt: `pgp_sym_decrypt(access_token_encrypted::bytea, key)`

---

## 2. OAuth Flow

### Pré-requisitos (one-time setup)

1. Criar app no Portal de Parceiros Nuvemshop
2. Configurar redirect URL: `https://ubbihsxoyvkprmtaqile.supabase.co/functions/v1/nuvemshop-oauth-callback`
3. Selecionar scope: `read_products`
4. Salvar `NUVEMSHOP_APP_ID` e `NUVEMSHOP_CLIENT_SECRET` como secrets no Supabase

### Edge Function: `nuvemshop-oauth-start`

1. Recebe request autenticado (seller logado via JWT)
2. Gera `state` random (UUID)
3. Salva em `pending_oauth_states`: `{ state, seller_id, created_at }`
4. Monta URL: `https://www.tiendanube.com/apps/{APP_ID}/authorize?response_type=code&scope=read_products&state={state}&redirect_uri={callback_url}`
5. Retorna `{ auth_url }`

### Edge Function: `nuvemshop-oauth-callback`

1. Recebe `code` + `state` da Nuvemshop (redirect no browser, SEM auth header)
2. Busca `seller_id` em `pending_oauth_states` WHERE `state = {state}` AND `created_at > now() - interval '10 minutes'`
3. Se não encontrar ou expirado → redireciona com erro
4. Deleta o state usado (one-time use)
5. POST `https://www.tiendanube.com/apps/authorize/token` com:
   ```json
   { "client_id": APP_ID, "client_secret": SECRET, "grant_type": "authorization_code", "code": "..." }
   ```
   > **Nota:** O authorization code expira em 5 minutos (limite da NS). O TTL de 10 min do state é pro fluxo completo do seller.
6. Recebe `{ access_token, user_id (store_id), token_type, scope }`
7. Busca nome da loja: `GET https://api.nuvemshop.com.br/2025-03/{store_id}/store` com header `Authentication: bearer {token}`
8. Criptografa token e salva em `seller_integrations`
9. Redireciona pra `/area-do-vendedor/configuracoes/integracoes?connected=true`

### Tratamento de token revogado

Quando qualquer Edge Function recebe HTTP 401 da API NS:
- Marca `seller_integrations.is_active = false`
- Retorna erro específico pro frontend
- Frontend mostra banner "Reconecte sua Nuvemshop"
- Erros de rede (timeout, 500) NÃO marcam como inativo

### Env vars necessárias

- `NUVEMSHOP_APP_ID` — ID do app da Modify na Nuvemshop
- `NUVEMSHOP_CLIENT_SECRET` — Secret do app

---

## 3. Importação de Produtos

### Edge Function: `nuvemshop-fetch-products`

Proxy paginado entre frontend e API da NS.

**Input:** `{ page, per_page }` (default: page=1, per_page=200)

**Fluxo:**
1. Busca credenciais do seller em `seller_integrations`
2. Decripta token
3. GET `https://api.nuvemshop.com.br/2025-03/{store_id}/products?page={page}&per_page={per_page}&published=true`
4. Header: `Authentication: bearer {token}` (**ATENÇÃO**: é `Authentication`, NÃO `Authorization`. E `bearer` lowercase. Isso é específico da API da Nuvemshop.)
5. Header: `User-Agent: Modify (https://www.modifybr.com.br)`
6. Lê `x-total-count` e `x-rate-limit-remaining` dos headers de resposta
7. Consulta `nuvemshop_product_map` pra marcar produtos já importados
8. Retorna lista com flag `already_imported` por produto

**Output:**
```json
{
  "products": [
    {
      "id": 12345,
      "name": "Camiseta Básica",
      "description": "<p>Camiseta de algodão...</p>",
      "price": "89.90",
      "promotional_price": "69.90",
      "images": [{ "src": "https://...", "position": 1 }],
      "variants": [...],
      "attributes": [{"pt": "Cor"}, {"pt": "Tamanho"}],
      "brand": "Marca X",
      "tags": "algodão, básico",
      "weight": "200",
      "already_imported": false
    }
  ],
  "total": 87,
  "page": 1,
  "per_page": 200,
  "rate_limit_remaining": 38
}
```

**Rate limiting:** Se `x-rate-limit-remaining < 5`, aguardar 1s antes de próxima chamada. Frontend controla paginação.

**Normalização de dados multilíngues:** A API da NS retorna campos como objetos multilíngues. O `nuvemshop-fetch-products` deve normalizar antes de enviar pro frontend:
- `product.name` → `product.name.pt || Object.values(product.name)[0]`
- `product.description` → `product.description.pt || Object.values(product.description)[0]`
- `product.attributes` → `product.attributes.map(a => a.pt || Object.values(a)[0])`
- `variant.values` → `variant.values.map(v => v.pt || Object.values(v)[0])`

**Estoque multi-inventário:** A NS está migrando de `variant.stock` para `variant.inventory_levels[]`. O fetch deve:
1. Se `variant.inventory_levels` existir → somar `stock` de todas as localizações
2. Senão → usar `variant.stock`
3. Se `stock === ""` → tratar como 999 (ilimitado)

### Edge Function: `nuvemshop-import-products`

Processa batch de até 5 produtos.

**Input:**
```json
{
  "products": [
    {
      "nuvemshop_id": 12345,
      "name": "Camiseta Básica",
      "description": "<p>...</p>",
      "price": "89.90",
      "promotional_price": "69.90",
      "images": [{ "src": "https://...", "position": 1 }],
      "variants": [{ "values": ["Azul", "M"], "stock": 5, "sku": "CAM-AZ-M", "price": "89.90", "weight": "200" }],
      "attributes": ["Cor", "Tamanho"],
      "brand": "Marca X"
    }
  ],
  "enrichment": {
    "gender": "FEMININO",
    "category_id": "uuid-...",
    "subcategory_id": "uuid-...",
    "quality_level": null
  },
  "color_mappings": {
    "Azul": { "modify_color_id": "uuid-...", "hex": "#0000FF" },
    "Vermelho": { "modify_color_id": "uuid-...", "hex": "#FF0000" }
  },
  "size_mappings": {
    "P": "P",
    "M": "M",
    "G": "G"
  }
}
```

**Antes de iniciar o batch:**
- Verificar `import_status` do seller: `UPDATE seller_integrations SET import_status = 'in_progress' WHERE seller_id = X AND import_status != 'in_progress' RETURNING id`. Se não retornar row → import já em andamento, retornar erro.
- Ao final (sucesso ou erro): setar `import_status = 'idle'` ou `'failed'`

**Fluxo por produto:**
1. Validar campos obrigatórios (nome ≥3 chars, descrição ≥10, price > 0, categoryId, subcategoryId, gender, peso > 0)
2. Sanitizar descrição HTML (whitelist: `b, i, ul, ol, li, p, br, h2, h3`. Remove `img, iframe, style`. Em Deno, usar `deno-dom` + sanitização manual ou `ammonia` WASM, já que DOMPurify requer DOM do browser)
3. Extrair nome: `product.name.pt || Object.values(product.name)[0]`
4. Calcular preço: menor preço entre variantes → `price`. Se `promotional_price > 0` → `sale_price`
5. Calcular peso/dimensões: maior peso + maiores dimensões entre variantes
6. Gerar slug único a partir do nome
7. Gerar SKU (do primeiro variante que tiver, ou auto-generate)
8. **Imagens:** para cada imagem:
   - Download da URL NS via fetch (no Edge Function, sem CORS issues)
   - Upload direto pro Supabase Storage bucket `product-images` (sem compressão — Image Transformations serve WebP)
   - Path: `seller/{seller_id}/products/{product_id}/{position}_{timestamp}.jpg`
   - Preservar `position` como ordenação
   - Primeira imagem → `is_primary = true`
   - Se download falhar pra 1 imagem → continuar com as outras, marcar produto como DRAFT
   - Se TODAS as imagens falharem → não importar o produto (erro)
9. **Variantes → Inventário:**
   - Ler `product.attributes` pra saber qual index é cor, qual é tamanho
   - Para cada variante: extrair cor + tamanho via `values[colorIndex]` e `values[sizeIndex]`
   - Mapear cor NS → cor Modify via `color_mappings`
   - Mapear tamanho NS → tamanho Modify via `size_mappings`
   - Inserir em `product_inventory`: `{ size_name, color_name, quantity: variant.stock }`
   - Se `variant.stock === ""` (ilimitado na NS) → usar 999
10. **Status:** ACTIVE se tudo OK, DRAFT se alguma validação falhou ou imagem quebrou
11. Inserir tudo via RPC `import_nuvemshop_product` (transacional)
12. NÃO chamar `ensureAutoSectionsFromProductCategories` por produto

**Após todos os produtos do batch:**
- Chamar `ensureAutoSectionsFromProductCategories` uma única vez
- Atualizar `seller_integrations.last_import_at`
- Retornar resultado

**Output:**
```json
{
  "imported": [
    { "nuvemshop_id": 12345, "modify_id": "uuid-...", "status": "ACTIVE" }
  ],
  "drafts": [
    { "nuvemshop_id": 12346, "modify_id": "uuid-...", "status": "DRAFT", "reason": "Imagem 3 falhou no download" }
  ],
  "errors": [
    { "nuvemshop_id": 12347, "error": "Nome muito curto (2 chars)" }
  ]
}
```

### Tratamento de variantes — edge cases

| Cenário | Comportamento |
|---------|--------------|
| 0 atributos + 1 variante | Produto "tamanho único", sem cor. `size_name = "Tamanho Único"`, sem cor. Importar com stock da variante única |
| 1 atributo (Cor) | Importar com cores, sem tamanhos. `size_name = "Tamanho Único"`. Inventário por cor. |
| 1 atributo (Tamanho) | Importar com tamanhos, sem cores. Inventário por tamanho. |
| 1 atributo (outro, ex: Material) | Flag: "atributo não suportado". Importar sem variantes, stock total somado. Aviso no relatório. |
| 2 atributos (Cor + Tamanho) | Happy path. Auto-match + inventário matrix. |
| 2 atributos (1 não é cor/tamanho) | Flag: "atributo X não suportado". Tratar como se fosse 1 atributo. Aviso. |
| 3 atributos | Flag: "requer revisão manual". Não importar automaticamente. |
| Preços diferentes por variante | Usar menor preço. Aviso: "Preços variam de R$ X a R$ Y. Usando R$ X." |
| Stock vazio ("") | Tratar como 999 (ilimitado) |
| Peso diferente por variante | Usar maior peso |

### Auto-match de cores

1. **Match exato** (case-insensitive): "Preto" → "Preto" na `standard_colors`
2. **Match por sinônimos**: tabela de sinônimos comuns:
   ```
   "Off White" → "Branco"
   "Vinho" → "Bordô"
   "Cru" → "Bege"
   "Nude" → "Bege"
   "Marinho" → "Azul Marinho"
   ```
3. **Sem match** → seller escolhe manualmente (dropdown com swatch de hex)

### Auto-match de tamanhos

1. **Match exato**: "P", "M", "G", "GG", "XG" → direto
2. **Match numérico**: "36", "38", "40", "42" → direto
3. **Match normalizado**: "Pequeno" → "P", "Grande" → "G", "Extra Grande" → "XG"
4. **Sem match** → seller escolhe manualmente

---

## 4. Frontend

### Nova rota

`/area-do-vendedor/configuracoes/integracoes` → `IntegrationsPage`

Adicionar no seller sidebar (abaixo de "Configurações de envio").

### IntegrationsPage

Card Nuvemshop com 2 estados:

**Desconectado:**
- Logo Nuvemshop + "Conecte sua loja Nuvemshop e importe seus produtos em minutos"
- Botão "Conectar Nuvemshop" → chama `nuvemshop-oauth-start` → redireciona

**Conectado:**
- Logo + nome da loja + badge "Conectado"
- Info: "Última importação: DD/MM às HH:MM — N produtos"
- Botão "Importar Produtos" → abre NuvemshopImportFlow
- Botão "Desconectar" (com modal de confirmação: "Seus produtos importados continuarão na Modify")

**Token inativo (401 detectado):**
- Banner amarelo: "Conexão com Nuvemshop expirou. Reconecte para continuar importando."
- Botão "Reconectar"

### NuvemshopImportFlow (modal fullscreen, 5 etapas)

**Etapa 1 — Carregando catálogo**
- Spinner + "Buscando produtos da sua loja Nuvemshop..."
- Fetch paginado via `nuvemshop-fetch-products` (200/página)
- Se rate limit próximo → delay automático com mensagem

**Etapa 2 — Selecionar produtos**
- Lista: checkbox + foto + nome + preço + variantes (ex: "3 cores, 4 tamanhos") + estoque total
- Produtos já importados: desabilitados com badge "Já importado"
- "Selecionar todos" / "Deselecionar todos"
- Contador: "12 de 87 produtos selecionados"
- Busca/filtro por nome

**Etapa 3 — Preencher dados obrigatórios**
- Seleção em massa:
  - Gênero (FEMININO / MASCULINO / UNISEX) — botões de rádio
  - Categoria (dropdown) — carrega categorias da Modify
  - Subcategoria (dropdown, depende da categoria)
- Botão "Aplicar a todos os selecionados"
- Permite subgrupos: selecionar 5 produtos, aplicar "FEMININO" + "Blusas", depois selecionar 3 outros e aplicar "MASCULINO" + "Camisetas"
- Campos opcionais: qualidade, cuidados de conservação
- Indicador visual: produto com todos os obrigatórios preenchidos = check verde, faltando = aviso amarelo

**Etapa 4 — Revisar mapeamento**
- Relatório de auto-match:
  ```
  ✅ 10 produtos prontos para importação

  ⚠️ 2 produtos precisam de atenção:
    • "Vestido Floral" → cor "Terracota" sem match na Modify
      [Dropdown: selecione uma cor] [Swatch preview]
    • "Calça Slim" → tamanho "XPP" sem match
      [Dropdown: selecione um tamanho]

  ⚠️ 1 produto com preço por variante:
    • "Jaqueta Premium" → preços variam R$ 189-249. Será importado com R$ 189.

  ❌ 1 produto não pode ser importado automaticamente:
    • "Kit Customizado" → 3 atributos (Cor, Tamanho, Material). Importe manualmente pelo wizard.
  ```
- Seller resolve pendências inline (dropdowns)
- Só avança quando todas as pendências ⚠️ resolvidas
- Produtos ❌ são removidos da importação (com explicação)

**Etapa 5 — Importando**
- Barra de progresso: "Importando produto 3 de 12..."
- Frontend chama `nuvemshop-import-products` em batches de 5
- Cada batch retorna resultado parcial → atualiza progresso
- Se batch falhar, continua com o próximo (produtos individuais podem falhar)
- Resumo final:
  ```
  ✅ 10 produtos publicados
  📝 1 produto como rascunho (imagem falhou no download)
  ❌ 1 produto não importado (nome muito curto)
  ```
- Botão "Ver meus produtos" → redireciona pra lista de produtos

---

## 5. Configuração

### Secrets no Supabase

| Secret | Valor |
|--------|-------|
| `NUVEMSHOP_APP_ID` | ID do app da Modify no portal NS |
| `NUVEMSHOP_CLIENT_SECRET` | Secret do app |
| `TOKENS_ENCRYPTION_KEY` | Já existe (usado pelo MP). Necessário para criptografia do token NS |

### .env.example

```
# Nuvemshop Integration
# NUVEMSHOP_APP_ID=your_app_id
# NUVEMSHOP_CLIENT_SECRET=your_client_secret
```

---

## 6. Fora de Escopo (v1)

| Item | Quando |
|------|--------|
| Sync de estoque via webhook | v2 — arquitetura preparada (tabelas + token salvos) |
| Sync bidirecional (Modify → NS) | v3 |
| Notificação de novos produtos na NS | v2 |
| Re-sync de produtos já importados | v2 — `nuvemshop_product_map` tem `imported_at` pra suportar |
| Import de categorias/coleções da NS | Mapeamento manual por design (curadoria) |
| Suporte a Shopify/outras plataformas | `seller_integrations.platform` já suporta |
| Compressão WebP server-side | Desnecessário — Storage Image Transformations |

---

## 7. Sequência de Implementação Sugerida

1. Migration (tabelas + RPC)
2. Edge Functions OAuth (`nuvemshop-oauth-start`, `nuvemshop-oauth-callback`)
3. Edge Function `nuvemshop-fetch-products`
4. Edge Function `nuvemshop-import-products`
5. Frontend: IntegrationsPage (conectar/desconectar)
6. Frontend: NuvemshopImportFlow (5 etapas)
7. Seller sidebar: link "Integrações"
8. Configuração: secrets no Supabase
9. .env.example update

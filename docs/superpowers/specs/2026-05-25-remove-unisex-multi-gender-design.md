# Remoção de Unisex + Multi-Gender

**Data:** 2026-05-25  
**Status:** Aprovado  
**Escopo:** Refactor de código. Migração de dados (produtos e categorias UNISEX) será manual pelo admin via dashboard existente.

## Contexto

O marketplace Modify usa três valores de gênero para produtos: `FEMININO`, `MASCULINO`, `UNISEX`. O valor `UNISEX` é semanticamente impreciso — na prática, significa "serve para ambos os gêneros". Queremos removê-lo e permitir que vendedores selecionem M e/ou F simultaneamente.

## Decisões de Design

| Decisão | Escolha |
|---------|---------|
| Estrutura de dados | Array `text[]` no banco (`genders`) + campo `primary_gender` |
| Visibilidade de produto M+F | Aparece em `/moda-feminina` E `/moda-masculina` |
| URL canônica de produto M+F | Usa `primary_gender` (primeiro gênero selecionado pelo vendedor) |
| Migração de produtos UNISEX existentes | Manual pelo admin via dashboard existente |
| Migração automática no deploy | UNISEX → `['FEMININO', 'MASCULINO']` com `primary_gender = 'FEMININO'` |
| Categorias (`product_categories.gender`) | Não muda neste escopo — ficam como estão |
| Size tables | Não muda neste escopo |

## 1. Schema (Banco de Dados)

### Migration: `remove_unisex_add_multi_gender`

```sql
-- Step 1: Adicionar novas colunas
ALTER TABLE products ADD COLUMN genders text[] DEFAULT '{}';
ALTER TABLE products ADD COLUMN primary_gender text;

-- Step 2: Migrar dados existentes (scalar → array)
UPDATE products
SET genders = CASE
    WHEN gender = 'UNISEX' THEN ARRAY['FEMININO', 'MASCULINO']
    WHEN gender IS NOT NULL THEN ARRAY[gender]
    ELSE '{}'
  END,
  primary_gender = CASE
    WHEN gender = 'UNISEX' THEN 'FEMININO'
    WHEN gender IS NOT NULL THEN gender
    ELSE NULL
  END
WHERE gender IS NOT NULL;

-- Step 3: Constraints
ALTER TABLE products ADD CONSTRAINT chk_genders
  CHECK (genders <@ ARRAY['FEMININO', 'MASCULINO']::text[]);
ALTER TABLE products ADD CONSTRAINT chk_primary_gender
  CHECK (primary_gender IN ('FEMININO', 'MASCULINO'));
ALTER TABLE products ADD CONSTRAINT chk_primary_in_genders
  CHECK (primary_gender = ANY(genders));

-- Step 4: Drop coluna antiga
ALTER TABLE products DROP COLUMN gender;
```

### Campos finais

| Campo | Tipo | Exemplo |
|-------|------|---------|
| `genders` | `text[]` | `['FEMININO']`, `['MASCULINO']`, `['FEMININO','MASCULINO']` |
| `primary_gender` | `text` | `'FEMININO'` ou `'MASCULINO'` |

### RLS

Verificar e atualizar qualquer policy que filtre por `gender`. Substituir por filtro em `genders` usando operador `@>` ou `&&`.

## 2. Types (TypeScript)

### Antes

```typescript
export type Gender = 'FEMININO' | 'MASCULINO' | 'UNISEX';
```

### Depois

```typescript
export type Gender = 'FEMININO' | 'MASCULINO';
export type Genders = Gender[];
```

**Arquivos a atualizar:**
- `src/types/product/product-wizard.types.ts` — tipo `Gender` e campo `gender` no wizard data → `genders: Gender[]` + `primaryGender: Gender | null`
- `src/lib/size-tables/types.ts` — tipo `Gender`
- `src/utils/url.ts` — tipo `Gender` local

**Interfaces de produto** que referenciam `gender: string` devem migrar para `genders: string[]` + `primary_gender: string`.

## 3. Wizard do Vendedor (GenderStep)

**Arquivo:** `src/pages/seller/products/wizard/steps/GenderStep.tsx`

### Antes
3 opções mutuamente exclusivas (radio-like cards): UNISEX, FEMININO, MASCULINO.

### Depois
2 checkboxes (toggle cards):
- [ ] Feminino
- [ ] Masculino

**Regras:**
- Pelo menos 1 deve estar selecionado para avançar
- O primeiro selecionado vira `primaryGender`
- Se desmarcar o primary, o outro vira primary automaticamente
- Visual: card selecionado fica com borda/fundo ativo (mesmo estilo atual)

**Dados enviados:**
```typescript
onUpdate({ genders: ['FEMININO', 'MASCULINO'], primaryGender: 'FEMININO' })
```

## 4. Queries de Produto

### Filtragem por gênero (comprador)

**Arquivo:** `src/hooks/product/use-products-explore.ts`

```typescript
// Antes
if (filters.gender) {
  query = query.eq('gender', filters.gender);
}

// Depois
if (filters.gender) {
  query = query.contains('genders', [filters.gender]);
}
```

Quando comprador acessa `/moda-feminina`, filtra `genders @> ['FEMININO']` — retorna produtos F e produtos F+M.

### Hook `useProductCategories`

**Arquivo:** `src/hooks/product/use-product-categories.ts`

Não muda neste escopo. Categorias continuam com o campo `gender` antigo. A lógica que faz `or(gender.eq.FEMININO,gender.eq.UNISEX)` para FEMININO continua funcionando até migrarmos categorias.

## 5. URLs e Rotas

### Arquivo: `src/utils/url.ts`

```typescript
// Remover
const GENDER_TO_SLUG = {
  FEMININO: 'moda-feminina',
  MASCULINO: 'moda-masculina',
  UNISEX: 'moda',  // REMOVER
};

// Depois
const GENDER_TO_SLUG: Record<Gender, string> = {
  FEMININO: 'moda-feminina',
  MASCULINO: 'moda-masculina',
};
```

```typescript
// Remover do SLUG_TO_GENDER
'moda-unisex': 'UNISEX',  // REMOVER
```

**Resolução de URL de produto:**
- Usar `primary_gender` para gerar o slug de gênero na URL canônica
- Produto M+F com `primary_gender = 'FEMININO'` → URL `/moda-feminina/...`

### Backward compat
- `/moda-unisex` continua no RESERVED_SLUGS
- `/moda-unisex/*` redireciona 301 para `/moda/*` (ou resolve para o produto correto)

## 6. Filtros do Comprador

**Arquivo:** `src/components/product/ProductFilters.tsx`

Remover "Unissex" dos radio buttons de gênero. Ficam apenas:
- Feminino
- Masculino

Tipo do filtro continua single-select (comprador escolhe ver feminino OU masculino, não ambos).

## 7. Sitemap

**Arquivo:** `scripts/generate-sitemap.js`

- Remover `'moda-unisex'` de `GENDER_SLUGS`
- Remover `UNISEX: 'moda-unisex'` de `GENDER_TO_SLUG`
- Para produtos com múltiplos genders, usar `primary_gender` para o slug
- Remover URL estática `/moda-unisex`

## 8. Middleware / OG

**Arquivo:** `middleware.ts` e `src/middleware/og-helpers.ts`

- Remover `UNISEX` dos mappings
- Remover `/moda-unisex/:path*` do matcher (ou manter para redirect 301)
- Usar `primary_gender` para resolução de slug em `og-helpers.ts`

## 9. Nuvemshop Import

**Arquivo:** `src/components/nuvemshop/NuvemshopImportFlow.tsx`

- Trocar radio buttons de gênero por checkboxes
- Remover opção "UNISEX"
- Permitir seleção de FEMININO e/ou MASCULINO
- Primeiro selecionado = primary gender

## 10. Breadcrumbs

**Arquivo:** `src/hooks/use-breadcrumbs.ts`

Remover mapeamento `'moda-unisex': 'Moda Unisex'`.

## 11. Navigation

**Arquivo:** `src/components/marketplace/MarketplaceNavigation.tsx`

Sem mudança necessária — já não mostra link para unisex.

## Fora de Escopo

- Migração de `product_categories.gender` — será feita manualmente depois
- Migração de `size_tables.gender` — será feita manualmente depois
- Criação de tela de migração batch — admin usa dashboard existente
- Mudanças em RLS policies de categorias
- Testes E2E automatizados da migração

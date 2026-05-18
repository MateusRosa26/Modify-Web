# Seller SKU — preenchimento opcional no cadastro de produto

**Data:** 2026-05-18
**Status:** Spec revisado, aguardando implementation plan

> **Revisões pós-aprovação:**
>
> **1ª revisão (manual):** 2ª leitura contra o código revelou que o pipeline de persistência de produto **omite o campo `sku` em 3 lugares** (mapper do form, INSERT no hook de criação, UPDATE no hook de edição), apesar do tipo existir. O comentário `// sku - Gerado automaticamente pelo sistema` em `product-creation.ts:98` é enganoso — não há trigger de auto-geração.
>
> **2ª revisão (agente independente em worktree):** identificou dois bloqueadores:
> - A migration original usava `DROP INDEX` mas **12 das 13** entradas são na verdade **UNIQUE constraints** (suportadas por índices). Postgres rejeita `DROP INDEX` nesse caso. A migration foi reescrita usando `ALTER TABLE ... DROP CONSTRAINT` para as 12 constraints + `DROP INDEX` apenas para `products_sku` (único índice nu).
> - O util `deriveVariantSku` filtrava partes **antes** de normalizar — base como `'###'` passava no filter (não-vazia) mas normalizava pra `''`, produzindo SKU corrompido como `'-P-AZUL'`. Reescrito para normalizar antes e abortar se a base normalizada virar vazia.
>
> Ambos correções incorporadas nas seções "Migration" e "Derivação de SKU de variante".

## Objetivo

Permitir que o vendedor preencha um SKU (código do estoque/ERP dele) ao cadastrar um produto, mantendo o identificador único interno (`products.id` uuid) intocado e sem impor restrições de unicidade artificiais entre vendedores.

## Contexto

A tabela `products` tem três identificadores hoje:

- `id` (uuid, PK, `gen_random_uuid()`) — identificador técnico interno, imutável, **garante unicidade real** de cada linha.
- `short_id` (varchar UNIQUE) — código curto hex pra URLs/refs públicas (ex: `1b43fa90`).
- `sku` (varchar, nullable, UNIQUE) — campo legível, atualmente **auto-gerado** com valores ruins (`CAMISABRANCA#7`, `NS-238248217-mo1xdik7`).

Estado atual da coluna `sku`:
- 36 de 79 produtos têm SKU preenchido (todos auto-gerados, não escritos por vendedor).
- 43 produtos têm `sku = NULL`.
- Existem **13 índices UNIQUE duplicados** na mesma coluna (`products_sku_key`, `products_sku_key11..21`, `products_sku`), resultado de migrations duplicadas.

O wizard de produto (`src/components/product-wizard/`) já tem o campo `WizardData.sku` declarado em `src/types/product/product-wizard.types.ts:47`, mas **nenhum step expõe input ao vendedor**.

### O que o SKU NÃO é

- O SKU **não é o identificador único do produto**. Quem garante que cada linha é distinguível é `products.id` (uuid).
- O SKU **não previne duplicatas semânticas** ("vendedor cadastrou o mesmo item 2x"). Nada hoje previne isso — não existe `UNIQUE(seller_id, name)` ou similar.
- O UNIQUE atual em `sku` só protege contra um caso artificial: dois vendedores diferentes tentando usar o mesmo texto. Isso será removido.

## Decisões

1. **Reutilizar `products.sku`** — não criar coluna nova. Evita migração de dados.
2. **Remover unicidade do SKU** — dropar os 13 UNIQUE indexes; SKU vira campo livre.
3. **Manter 1 índice não-UNIQUE** em `sku` pra acelerar busca futura (relatórios, integrações).
4. **Não adicionar coluna `sku` em `product_inventory`** — variantes derivam SKU em runtime via util (`<base>-<size>-<color>`).
5. **Input no Step 4 do wizard** (Informações Básicas), abaixo do nome.
6. **Opcional** — string vazia após trim vira `NULL`. Sem validação de obrigatoriedade.

## Schema

### Migration

> **Importante:** 12 dos 13 "índices UNIQUE" em `products.sku` são na verdade **constraints UNIQUE** (suportadas por índices de mesmo nome). Postgres rejeita `DROP INDEX` em índices que sustentam constraints. Por isso:
> - `products_sku_key`, `products_sku_key11..21` → `ALTER TABLE ... DROP CONSTRAINT`
> - `products_sku` → único que é índice nu (sem constraint associada) → `DROP INDEX`
>
> Validado via `pg_constraint` + `pg_index` LEFT JOIN.

```sql
-- 1. Drop das 12 UNIQUE constraints duplicadas
ALTER TABLE public.products
  DROP CONSTRAINT IF EXISTS products_sku_key,
  DROP CONSTRAINT IF EXISTS products_sku_key11,
  DROP CONSTRAINT IF EXISTS products_sku_key12,
  DROP CONSTRAINT IF EXISTS products_sku_key13,
  DROP CONSTRAINT IF EXISTS products_sku_key14,
  DROP CONSTRAINT IF EXISTS products_sku_key15,
  DROP CONSTRAINT IF EXISTS products_sku_key16,
  DROP CONSTRAINT IF EXISTS products_sku_key17,
  DROP CONSTRAINT IF EXISTS products_sku_key18,
  DROP CONSTRAINT IF EXISTS products_sku_key19,
  DROP CONSTRAINT IF EXISTS products_sku_key20,
  DROP CONSTRAINT IF EXISTS products_sku_key21;

-- 2. Drop do índice nu remanescente
DROP INDEX IF EXISTS public.products_sku;

-- 3. Criar índice não-UNIQUE pra busca rápida (parcial: só quando sku não-null)
CREATE INDEX IF NOT EXISTS products_seller_sku_idx
  ON public.products (seller_id, sku)
  WHERE sku IS NOT NULL;
```

**Riscos:**
- A coluna `sku` e seus valores permanecem intactos — só metadados de constraint/busca mudam.
- `products.id` (PK) e `products.short_id` (UNIQUE) seguem como identificadores únicos reais.
- `ALTER TABLE ... DROP CONSTRAINT` adquire `AccessExclusiveLock` na tabela. Em produção com tráfego, rodar em janela de baixa carga ou via flag de manutenção. Locks são curtos (drop de constraint é metadata-only no Postgres).
- Nenhuma view ou FK depende de `products.sku` (`pg_views` retornou vazio).

**Rollback:** recriar uma única constraint `products_sku_key UNIQUE (sku)`. As outras 12 sempre foram lixo.

### Sem alterações em `product_inventory`

Decisão deliberada (YAGNI). Se no futuro um vendedor pedir SKU customizado por variante (não derivado), adiciona-se coluna `sku VARCHAR(64)` em `product_inventory` numa entrega futura.

## UI — Wizard de produto

### Localização

`src/pages/seller/products/wizard/steps/BasicInfoStep.tsx` (Step 4 — Informações Básicas do wizard), input adicionado **logo abaixo do campo Nome**, antes da descrição.

Existe também um fluxo alternativo em `src/pages/seller/products/wizard/ProductFormSinglePage.tsx` (cadastro em página única) — o input precisa ser adicionado também lá, na mesma seção de informações básicas.

### Markup

```tsx
<div className={s.field}>
  <label htmlFor="product-sku">
    SKU / Código do produto <span className={s.optional}>(opcional)</span>
  </label>
  <input
    id="product-sku"
    type="text"
    maxLength={64}
    value={data.sku ?? ''}
    onChange={(e) => onUpdate({ sku: e.target.value })}
    onBlur={(e) => {
      const trimmed = e.target.value.trim();
      onUpdate({ sku: trimmed === '' ? undefined : trimmed });
    }}
    placeholder="Ex: CAM-001"
  />
  <p className={s.hint}>
    Use o código do seu estoque/ERP, se tiver. As variantes serão exibidas
    como SKU-TAMANHO-COR (ex: CAM-001-P-AZUL).
  </p>
</div>
```

### Validação no submit

- Trim whitespace.
- String vazia após trim → `null` no payload.
- Length máxima: 64 caracteres (enforced pelo `maxLength` no input + valida no submit por segurança).
- **Sem validação de unicidade** — vendedor é responsável por não duplicar.
- **Sem validação de formato** — aceita qualquer caractere; vendedor pode usar o que faça sentido pro ERP dele.

## Derivação de SKU de variante (runtime)

Novo util, sem persistência:

**Arquivo:** `src/utils/product/derive-variant-sku.ts`

```ts
function normalize(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')   // remove acentos (combining diacritical marks U+0300–U+036F)
    .replace(/[^a-zA-Z0-9]+/g, '-')    // espaços e símbolos → hífen
    .replace(/^-+|-+$/g, '')           // trim hífens
    .toUpperCase();
}

export function deriveVariantSku(
  baseSku: string | null | undefined,
  sizeName: string | null | undefined,
  colorName: string | null | undefined,
): string | null {
  // Normaliza ANTES de validar — evita base como "###" gerar SKU corrompido tipo "-P-AZUL"
  const normalizedBase = baseSku ? normalize(baseSku) : '';
  if (normalizedBase === '') return null;

  const parts: string[] = [normalizedBase];
  if (sizeName) {
    const s = normalize(sizeName);
    if (s !== '') parts.push(s);
  }
  if (colorName) {
    const c = normalize(colorName);
    if (c !== '') parts.push(c);
  }
  return parts.join('-');
}
```

Comportamento:
- `deriveVariantSku(null, 'P', 'Azul')` → `null`
- `deriveVariantSku('CAM-001', 'P', 'Azul Marinho')` → `'CAM-001-P-AZUL-MARINHO'`
- `deriveVariantSku('cam 001', 'M', 'preto')` → `'CAM-001-M-PRETO'`
- `deriveVariantSku('CAM-001', null, null)` → `'CAM-001'`
- `deriveVariantSku('###', 'P', 'Azul')` → `null` (base normaliza pra vazio)
- `deriveVariantSku('CAM-001', 'P', '###')` → `'CAM-001-P'` (cor descartada por ficar vazia)
- `deriveVariantSku('', 'P', 'Azul')` → `null`

Util é consumido onde for necessário exibir/exportar SKU por variante (relatórios de estoque, integração Melhor Envio, exportações CSV). **Não consumido no wizard** — a persistência usa só `products.sku`.

## Wizard data flow

`WizardData.sku?: string` em `src/types/product/product-wizard.types.ts:47` já existe — basta ligar o input.

`WizardData.skus: string[]` em `src/types/product/product-wizard.types.ts:146` é **lixo morto** (grep em produção retorna zero usos além da declaração e da inicialização). Remover:
- Linha 146 do tipo
- `useProductWizard.ts:70` (`skus: []`)

### Pipeline de persistência (gap descoberto durante revisão)

A revisão do código mostrou que **o SKU não é propagado pelo pipeline atual**, apesar do tipo `ProductData.sku` existir em `src/hooks/product/base.ts:33`. Três pontos precisam ser corrigidos:

**1. `src/pages/seller/products/wizard/ProductFormSinglePage.tsx:453-479`** — o mapper `state.data → productData` lista campo a campo (não faz spread) e omite `sku`. Adicionar:
```ts
sku: state.data.sku?.trim() || undefined,
```

**2. `src/hooks/product/product-creation.ts:64-115`** — o INSERT em `products` não inclui `sku`. Existe inclusive um comentário enganoso em `:98` (`// sku - Gerado automaticamente pelo sistema`) — não há trigger de geração; a única auto-geração existente é `trg_product_short_id` para `short_id`. Os 36 SKUs preenchidos hoje vêm do import Nuvemshop e de outros fluxos que não passam por aqui.

Mudanças:
- Adicionar `sku: productData.sku ?? null` no payload do INSERT
- Remover o comentário enganoso da linha 98

**3. `src/hooks/product/product-update.ts`** — verificar se o UPDATE inclui `sku` no payload (grep retornou zero ocorrências de `sku` no arquivo, então quase certamente precisa adicionar). Vendedor que editar produto pra mudar SKU não funcionaria sem isso.

### Submit flow consolidado

```
BasicInfoStep input
    → onUpdate({ sku })
    → WizardData.sku (state)
    → ProductFormSinglePage mapper (state.data → productData)  ← FIX necessário
    → useProductCreation.createProductWithInventory()           ← FIX necessário
    → INSERT INTO products (... sku ...)                       ← FIX necessário
```

Para edição:
```
... → useProductUpdate.updateProductWithInventory()  ← FIX necessário
    → UPDATE products SET sku = $1 WHERE id = $2
```

## Testes

### Unit
**Arquivo:** `src/utils/product/__tests__/derive-variant-sku.test.ts`

- `null` ou string vazia em base → retorna `null`
- Base com tamanho e cor → concatena com normalização
- Base com acentos/espaços → normaliza corretamente (`'cam 001'` → `'CAM-001'`)
- Apenas base (sem size/color) → retorna base normalizada
- Size ou color null → ignora parte e concatena restante
- **Base só com símbolos** (`'###'`) → retorna `null` (não `'-P-AZUL'`)
- **Size/color que normalizam pra vazio** (`'###'`) → descarta a parte, não gera hífen pendurado (`'CAM-001-P'`, não `'CAM-001-P-'`)
- Unicode astral / emojis na entrada → normaliza pra hífen ou descarta sem crash

### Component
**Arquivo:** `src/pages/seller/products/wizard/steps/__tests__/BasicInfoStep.test.tsx` (criar ou estender)

- Input renderiza com label e hint corretos
- onChange propaga via `onUpdate`
- onBlur com whitespace só → `sku: undefined`
- maxLength = 64 respeitado
- Valor inicial do `data.sku` é exibido

### Integration
**Arquivo:** `src/pages/seller/products/wizard/__tests__/wizard-submit-with-sku.test.tsx` (criar se não existir teste de submit equivalente)

- Cadastrar produto com SKU preenchido → payload tem `sku: 'CAM-001'`
- Cadastrar produto sem SKU → payload tem `sku: undefined` ou `null`
- Editar produto existente, limpar SKU → atualiza pra `null`

### DB
- Manual: rodar migration em staging, verificar com `\d products` que só `products_seller_sku_idx` existe (mais `products_pkey`, `products_short_id_unique`).
- Manual: tentar `INSERT` de 2 produtos com mesmo `sku` em vendedores diferentes — deve aceitar.

## Não-escopo desta entrega

Itens considerados durante o brainstorm mas deliberadamente fora desta entrega:

1. **Soft warning de SKU duplicado dentro da mesma loja.** Útil mas adiciona query + componente de aviso. Sem ele, o vendedor pode duplicar acidentalmente. Pode ser feito num follow-up.
2. **Limpeza dos 36 SKUs auto-gerados feios** (`CAMISABRANCA#7`, `NS-...-mo1xd91k`). Mantidos como estão; vendedor pode limpar manualmente via wizard de edição.
3. **SKU customizado por variante** (coluna em `product_inventory`). Adicionar quando houver demanda concreta.

## Impacto em código adjacente

- **Wizard de edição de produto** (admin: `/admin/produtos/editar/:id`, seller: rotas equivalentes em `src/pages/seller/products/`): o input adicionado no `BasicInfoStep` aparece automaticamente nos fluxos que reusam o componente. Verificar se `ProductFormSinglePage.tsx` é usado no fluxo de edição também, ou só no de criação.
- **Painel de produtos do vendedor** (`src/pages/seller/produtos/`): listagens que mostram coluna SKU continuam funcionando — coluna não mudou.
- **Import Nuvemshop:** três surfaces que escrevem em `products.sku` e precisam de atenção:
  - Edge function `supabase/functions/nuvemshop-import-products/index.ts` (~linha 322-323): hoje gera `${baseSku}-${Date.now().toString(36)}` — o suffix `-${Date.now()}` existe **apenas para escapar do UNIQUE atual**. Pós-migration, pode ser limpo num follow-up.
  - RPC `import_nuvemshop_product` (migration `20260503000014_...sql`): recebe `p_sku text` e insere em `products.sku`. Continua funcionando sem mudança.
  - Componentes `src/components/nuvemshop/`: não tocam diretamente em `sku`, só disparam o flow acima.
  - Nenhum desses fluxos interfere com o input manual do vendedor. Vendedor que importou via Nuvemshop pode sobrescrever o SKU feio editando o produto (depende do fix em `product-update.ts`).
- **Edge functions / queries que filtram por SKU**: nenhuma se torna inválida pelo drop de UNIQUE; queries continuam funcionando, agora podem retornar múltiplos resultados (não retornavam antes só por força da constraint, mas o código deve tratar como lista mesmo assim — verificar).

## Resumo do diff esperado

**SQL:**
- 1 migration: drop 13 UNIQUE indexes em `products.sku` + create 1 índice não-UNIQUE `products_seller_sku_idx`

**UI:**
- `src/pages/seller/products/wizard/steps/BasicInfoStep.tsx` — input opcional abaixo do nome + estilo

**Pipeline (gaps descobertos na revisão):**
- `src/pages/seller/products/wizard/ProductFormSinglePage.tsx:453-479` — incluir `sku` no mapper `state.data → productData`
- `src/hooks/product/product-creation.ts:64-115` — incluir `sku` no payload do INSERT, remover comentário enganoso :98
- `src/hooks/product/product-update.ts` — incluir `sku` no payload do UPDATE

**Util:**
- `src/utils/product/derive-variant-sku.ts` (pasta `src/utils/product/` ainda não existe, criar)

**Cleanup:**
- Remover `WizardData.skus` em `src/types/product/product-wizard.types.ts:146`
- Remover `skus: []` em `src/hooks/product-wizard/useProductWizard.ts:70`

**Testes:**
- Unit do `deriveVariantSku`
- Component do `BasicInfoStep` (input + binding + trim)
- Integration: cadastro com e sem SKU, edição alterando SKU

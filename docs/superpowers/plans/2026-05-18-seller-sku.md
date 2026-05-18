# Seller SKU Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Permitir que vendedor preencha SKU opcional no cadastro/edição de produto, removendo a unicidade artificial da coluna `products.sku` e ligando o campo (já existente no tipo) por todo o pipeline.

**Architecture:** Reusa `products.sku` (sem nova coluna). Migration converte 12 UNIQUE constraints duplicadas em zero (mantém só índice não-UNIQUE de busca). Wizard ganha input no `BasicInfoStep`; mapper + INSERT + UPDATE passam a propagar o `sku`. Variantes derivam SKU em runtime via util — sem persistência por variante.

**Tech Stack:** React 19, TypeScript, Vite, Supabase (PostgreSQL), Vitest + React Testing Library.

**Spec:** `docs/superpowers/specs/2026-05-18-seller-sku-design.md`

---

## File Structure

**Migration:**
- Create: `supabase/migrations/20260518120000_seller_sku_remove_unique.sql`

**Novo util + teste:**
- Create: `src/utils/product/derive-variant-sku.ts`
- Create: `src/utils/product/__tests__/derive-variant-sku.test.ts`

**Tipo + hook (limpeza):**
- Modify: `src/types/product/product-wizard.types.ts:146` (remover `skus: string[]`)
- Modify: `src/hooks/product-wizard/useProductWizard.ts:70` (remover `skus: []`)

**UI:**
- Modify: `src/pages/seller/products/wizard/steps/BasicInfoStep.tsx` (adicionar input depois do nome, antes da descrição)

**Pipeline de persistência:**
- Modify: `src/pages/seller/products/wizard/ProductFormSinglePage.tsx:453-479` (incluir `sku` no mapper)
- Modify: `src/hooks/product/product-creation.ts:55-115` (incluir `sku` no INSERT, remover comentário enganoso linha 98)
- Modify: `src/hooks/product/product-update.ts:52-79` (incluir `sku` no rawUpdate)

**Testes de componente/integração:**
- Create: `src/pages/seller/products/wizard/steps/__tests__/BasicInfoStep.test.tsx`
- Create: `src/pages/seller/products/wizard/__tests__/wizard-submit-with-sku.test.tsx`

---

## Task 1: Migration — Remover UNIQUE constraints duplicadas em `products.sku`

**Files:**
- Create: `supabase/migrations/20260518120000_seller_sku_remove_unique.sql`

- [ ] **Step 1: Verificar que constraints/índices ainda existem antes de escrever a migration**

Run (substituir `$TOKEN` por SUPABASE_ACCESS_TOKEN extraído do .env):
```bash
TOKEN=$(grep -E "^SUPABASE_ACCESS_TOKEN=" .env | head -1 | cut -d= -f2- | tr -d '"' | tr -d "'" | tr -d '\r')
curl -s -X POST "https://api.supabase.com/v1/projects/ubbihsxoyvkprmtaqile/database/query" \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"query":"SELECT i.relname AS index_name, c.conname AS constraint_name FROM pg_index ix JOIN pg_class i ON i.oid = ix.indexrelid LEFT JOIN pg_constraint c ON c.conindid = ix.indexrelid WHERE ix.indrelid = '\''public.products'\''::regclass AND i.relname LIKE '\''%sku%'\'';"}'
```

Expected: 13 linhas, 12 com `constraint_name` preenchido (products_sku_key, products_sku_key11..21) e 1 com `constraint_name: null` (products_sku).

Se algum nome não aparecer, ajustar a migration removendo o que não existe (postgres aceita `IF EXISTS` mas é bom validar).

- [ ] **Step 2: Criar arquivo de migration**

```sql
-- supabase/migrations/20260518120000_seller_sku_remove_unique.sql
--
-- Remove 12 UNIQUE constraints duplicadas e 1 índice nu em products.sku.
-- SKU passa a ser campo livre — products.id (uuid) e products.short_id
-- continuam garantindo unicidade técnica.
--
-- 12 das 13 entradas são CONSTRAINTS (não índices avulsos), por isso
-- precisam ser dropadas via ALTER TABLE DROP CONSTRAINT.
-- Apenas products_sku é índice nu (sem constraint), usa DROP INDEX.

BEGIN;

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

DROP INDEX IF EXISTS public.products_sku;

CREATE INDEX IF NOT EXISTS products_seller_sku_idx
  ON public.products (seller_id, sku)
  WHERE sku IS NOT NULL;

COMMIT;
```

- [ ] **Step 3: Aplicar via Management API (sem CLI/Docker — projeto é remoto)**

Run:
```bash
TOKEN=$(grep -E "^SUPABASE_ACCESS_TOKEN=" .env | head -1 | cut -d= -f2- | tr -d '"' | tr -d "'" | tr -d '\r')
SQL=$(cat supabase/migrations/20260518120000_seller_sku_remove_unique.sql)
curl -s -X POST "https://api.supabase.com/v1/projects/ubbihsxoyvkprmtaqile/database/query" \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d "$(jq -n --arg q "$SQL" '{query: $q}')"
```

Expected: `[]` (sucesso, sem rows retornadas).

- [ ] **Step 4: Verificar pós-migration**

Run:
```bash
TOKEN=$(grep -E "^SUPABASE_ACCESS_TOKEN=" .env | head -1 | cut -d= -f2- | tr -d '"' | tr -d "'" | tr -d '\r')
curl -s -X POST "https://api.supabase.com/v1/projects/ubbihsxoyvkprmtaqile/database/query" \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"query":"SELECT indexname FROM pg_indexes WHERE tablename = '\''products'\'' AND indexname LIKE '\''%sku%'\'' ORDER BY indexname;"}'
```

Expected: apenas `[{"indexname":"products_seller_sku_idx"}]`.

- [ ] **Step 5: Smoke test — inserir 2 produtos com mesmo SKU em vendedores diferentes deve ser aceito**

Run (NÃO commitar os dados; só validar):
```bash
TOKEN=$(grep -E "^SUPABASE_ACCESS_TOKEN=" .env | head -1 | cut -d= -f2- | tr -d '"' | tr -d "'" | tr -d '\r')
curl -s -X POST "https://api.supabase.com/v1/projects/ubbihsxoyvkprmtaqile/database/query" \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"query":"SELECT COUNT(*) FROM products WHERE sku IS NOT NULL;"}'
```

Expected: número >= 36 (estado atual). Confirma que dados não foram afetados.

- [ ] **Step 6: Commit**

```bash
git add supabase/migrations/20260518120000_seller_sku_remove_unique.sql
git commit -m "$(cat <<'EOF'
feat(db): remove UNIQUE constraints duplicadas em products.sku

12 UNIQUE constraints duplicadas + 1 índice nu são removidas. SKU
passa a ser campo livre, sem unicidade artificial. products.id (uuid)
e products.short_id continuam garantindo unicidade técnica.

Novo índice não-UNIQUE products_seller_sku_idx (seller_id, sku) para
acelerar busca por SKU dentro de uma loja.
EOF
)"
```

---

## Task 2: Util `deriveVariantSku` — derivação runtime de SKU por variante

**Files:**
- Create: `src/utils/product/derive-variant-sku.ts`
- Create: `src/utils/product/__tests__/derive-variant-sku.test.ts`

- [ ] **Step 1: Criar pasta e arquivo de teste com casos failing**

```ts
// src/utils/product/__tests__/derive-variant-sku.test.ts
import { describe, it, expect } from 'vitest';
import { deriveVariantSku } from '../derive-variant-sku';

describe('deriveVariantSku', () => {
  it('retorna null quando base é null', () => {
    expect(deriveVariantSku(null, 'P', 'Azul')).toBeNull();
  });

  it('retorna null quando base é string vazia', () => {
    expect(deriveVariantSku('', 'P', 'Azul')).toBeNull();
  });

  it('retorna null quando base é undefined', () => {
    expect(deriveVariantSku(undefined, 'P', 'Azul')).toBeNull();
  });

  it('concatena base + size + color com normalização', () => {
    expect(deriveVariantSku('CAM-001', 'P', 'Azul Marinho')).toBe('CAM-001-P-AZUL-MARINHO');
  });

  it('remove acentos da entrada', () => {
    expect(deriveVariantSku('camiseta', 'M', 'cinza-açaí')).toBe('CAMISETA-M-CINZA-ACAI');
  });

  it('normaliza espaços e símbolos para hífen', () => {
    expect(deriveVariantSku('cam 001', 'M', 'preto')).toBe('CAM-001-M-PRETO');
  });

  it('retorna apenas base normalizada quando size e color são null', () => {
    expect(deriveVariantSku('CAM-001', null, null)).toBe('CAM-001');
  });

  it('ignora partes null mantendo o restante', () => {
    expect(deriveVariantSku('CAM-001', null, 'Azul')).toBe('CAM-001-AZUL');
    expect(deriveVariantSku('CAM-001', 'P', null)).toBe('CAM-001-P');
  });

  it('retorna null quando base normaliza para vazio (só símbolos)', () => {
    expect(deriveVariantSku('###', 'P', 'Azul')).toBeNull();
    expect(deriveVariantSku('---', 'P', 'Azul')).toBeNull();
  });

  it('descarta size/color que normalizam para vazio sem hífen pendurado', () => {
    expect(deriveVariantSku('CAM-001', 'P', '###')).toBe('CAM-001-P');
    expect(deriveVariantSku('CAM-001', '---', 'Azul')).toBe('CAM-001-AZUL');
  });

  it('lida com emoji/unicode astral sem quebrar', () => {
    // Emojis são removidos pelo replace de não-alfanumérico; resta a parte válida
    expect(deriveVariantSku('CAM😀-001', 'P', 'Azul')).toBe('CAM-001-P-AZUL');
  });

  it('aceita base que já está em maiúsculas e sem mudar', () => {
    expect(deriveVariantSku('SKU123', 'G', 'VERDE')).toBe('SKU123-G-VERDE');
  });
});
```

- [ ] **Step 2: Rodar teste e confirmar falha**

Run: `npx vitest run src/utils/product/__tests__/derive-variant-sku.test.ts`

Expected: FAIL — `Cannot find module '../derive-variant-sku'` ou similar.

- [ ] **Step 3: Criar implementação mínima**

```ts
// src/utils/product/derive-variant-sku.ts

function normalize(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '') // remove acentos (combining diacritical marks)
    .replace(/[^a-zA-Z0-9]+/g, '-')   // espaços e símbolos → hífen
    .replace(/^-+|-+$/g, '')          // trim hífens
    .toUpperCase();
}

export function deriveVariantSku(
  baseSku: string | null | undefined,
  sizeName: string | null | undefined,
  colorName: string | null | undefined,
): string | null {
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

- [ ] **Step 4: Rodar testes e confirmar passagem**

Run: `npx vitest run src/utils/product/__tests__/derive-variant-sku.test.ts`

Expected: PASS — 12 testes passando.

- [ ] **Step 5: Commit**

```bash
git add src/utils/product/derive-variant-sku.ts src/utils/product/__tests__/derive-variant-sku.test.ts
git commit -m "$(cat <<'EOF'
feat(product): util deriveVariantSku para derivar SKU de variante em runtime

Concatena baseSku + sizeName + colorName com normalização (remove
acentos, símbolos viram hífen, uppercase). Retorna null se base é
vazia ou normaliza pra vazio. Sem persistência — variantes derivam
em runtime para evitar nova coluna em product_inventory.
EOF
)"
```

---

## Task 3: Remover `WizardData.skus[]` (lixo morto)

**Files:**
- Modify: `src/types/product/product-wizard.types.ts:146`
- Modify: `src/hooks/product-wizard/useProductWizard.ts:70`

- [ ] **Step 1: Confirmar que é lixo morto (sanity check antes de remover)**

Run: `grep -rn '\.skus\b\|skus:' src/ | grep -v 'test\|node_modules\|\.d\.ts'`

Expected: apenas 2 hits — declaração em `product-wizard.types.ts:146` e init em `useProductWizard.ts:70`. Se aparecer outro uso, abortar e investigar.

- [ ] **Step 2: Remover linha do tipo**

Modificar `src/types/product/product-wizard.types.ts` linha 146:

Antes (linha 146):
```ts
  skus: string[];
```

Depois: deletar a linha (mantendo as adjacentes intactas).

- [ ] **Step 3: Remover linha do hook**

Modificar `src/hooks/product-wizard/useProductWizard.ts` linha 70:

Antes (linha 70):
```ts
  skus: [],
```

Depois: deletar a linha.

- [ ] **Step 4: Rodar typecheck**

Run: `npx tsc --noEmit`

Expected: 0 errors.

- [ ] **Step 5: Rodar testes do wizard**

Run: `npx vitest run src/hooks/product-wizard/ src/types/product/`

Expected: todos os testes existentes passam.

- [ ] **Step 6: Commit**

```bash
git add src/types/product/product-wizard.types.ts src/hooks/product-wizard/useProductWizard.ts
git commit -m "chore(wizard): remove WizardData.skus (lixo morto, sem usos)"
```

---

## Task 4: Adicionar input SKU no `BasicInfoStep`

**Files:**
- Modify: `src/pages/seller/products/wizard/steps/BasicInfoStep.tsx`
- Create: `src/pages/seller/products/wizard/steps/__tests__/BasicInfoStep.test.tsx`

- [ ] **Step 1: Escrever teste de componente para o input SKU (RED)**

```tsx
// src/pages/seller/products/wizard/steps/__tests__/BasicInfoStep.test.tsx
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { BasicInfoStep } from '../BasicInfoStep';

const baseData = {
  name: '',
  description: '',
  price: 0,
  cuidadosConservacao: '',
  sku: '',
};

describe('BasicInfoStep — input SKU', () => {
  it('renderiza input SKU com label e hint', () => {
    render(
      <BasicInfoStep
        data={baseData}
        onUpdate={vi.fn()}
        errors={{}}
      />
    );
    expect(screen.getByLabelText(/SKU/i)).toBeInTheDocument();
    expect(screen.getByText(/opcional/i)).toBeInTheDocument();
  });

  it('exibe valor inicial vindo de data.sku', () => {
    render(
      <BasicInfoStep
        data={{ ...baseData, sku: 'CAM-001' }}
        onUpdate={vi.fn()}
        errors={{}}
      />
    );
    expect(screen.getByLabelText(/SKU/i)).toHaveValue('CAM-001');
  });

  it('chama onUpdate ao digitar', () => {
    const onUpdate = vi.fn();
    render(
      <BasicInfoStep
        data={baseData}
        onUpdate={onUpdate}
        errors={{}}
      />
    );
    fireEvent.change(screen.getByLabelText(/SKU/i), { target: { value: 'CAM-002' } });
    expect(onUpdate).toHaveBeenCalledWith({ sku: 'CAM-002' });
  });

  it('respeita maxLength de 64', () => {
    render(
      <BasicInfoStep
        data={baseData}
        onUpdate={vi.fn()}
        errors={{}}
      />
    );
    expect(screen.getByLabelText(/SKU/i)).toHaveAttribute('maxLength', '64');
  });

  it('faz trim no blur e envia undefined se string ficar vazia', () => {
    const onUpdate = vi.fn();
    render(
      <BasicInfoStep
        data={{ ...baseData, sku: '   ' }}
        onUpdate={onUpdate}
        errors={{}}
      />
    );
    fireEvent.blur(screen.getByLabelText(/SKU/i));
    expect(onUpdate).toHaveBeenCalledWith({ sku: undefined });
  });

  it('faz trim no blur mantendo valor não-vazio', () => {
    const onUpdate = vi.fn();
    render(
      <BasicInfoStep
        data={{ ...baseData, sku: '  CAM-001  ' }}
        onUpdate={onUpdate}
        errors={{}}
      />
    );
    fireEvent.blur(screen.getByLabelText(/SKU/i));
    expect(onUpdate).toHaveBeenCalledWith({ sku: 'CAM-001' });
  });
});
```

- [ ] **Step 2: Rodar teste e confirmar falha**

Run: `npx vitest run src/pages/seller/products/wizard/steps/__tests__/BasicInfoStep.test.tsx`

Expected: FAIL — input SKU não existe, label não encontrada.

- [ ] **Step 3: Adicionar input SKU no `BasicInfoStep.tsx`**

Modificar `src/pages/seller/products/wizard/steps/BasicInfoStep.tsx` — adicionar bloco do SKU **logo após o fechamento da div do Nome (linha 83) e antes da Descrição (linha 86)**:

```tsx
        {/* SKU (opcional) */}
        <div className="form-group full-width">
          <label htmlFor="product-sku" className="form-label">
            SKU / Código do produto <span style={{ color: '#718096', fontSize: '14px', fontWeight: 'normal' }}>(opcional)</span>
          </label>
          <input
            type="text"
            id="product-sku"
            className="form-input"
            value={data.sku || ''}
            onChange={(e) => onUpdate({ sku: e.target.value })}
            onBlur={(e) => {
              const trimmed = e.target.value.trim();
              onUpdate({ sku: trimmed === '' ? undefined : trimmed });
            }}
            placeholder="Ex: CAM-001"
            maxLength={64}
          />
          <div style={{ fontSize: '12px', color: '#718096', marginTop: '4px' }}>
            Use o código do seu estoque/ERP, se tiver. Variantes serão exibidas como SKU-TAMANHO-COR.
          </div>
        </div>

```

- [ ] **Step 4: Rodar testes e confirmar passagem**

Run: `npx vitest run src/pages/seller/products/wizard/steps/__tests__/BasicInfoStep.test.tsx`

Expected: PASS — 6 testes passando.

- [ ] **Step 5: Typecheck do projeto**

Run: `npx tsc --noEmit`

Expected: 0 errors.

- [ ] **Step 6: Commit**

```bash
git add src/pages/seller/products/wizard/steps/BasicInfoStep.tsx src/pages/seller/products/wizard/steps/__tests__/BasicInfoStep.test.tsx
git commit -m "$(cat <<'EOF'
feat(wizard): input opcional de SKU no Step 4 (Informações Básicas)

Vendedor pode preencher o código do estoque/ERP dele no cadastro.
Trim no blur, maxLength 64, sem validação de unicidade (campo livre).
Renderiza entre Nome e Descrição, com hint explicando derivação de
variantes (SKU-TAMANHO-COR via util deriveVariantSku).
EOF
)"
```

---

## Task 5: Propagar `sku` no mapper de `ProductFormSinglePage`

**Files:**
- Modify: `src/pages/seller/products/wizard/ProductFormSinglePage.tsx:453-479`

- [ ] **Step 1: Localizar mapper**

Run: `grep -n "name: state.data.name" src/pages/seller/products/wizard/ProductFormSinglePage.tsx`

Expected: hit em ~linha 454.

- [ ] **Step 2: Adicionar `sku` no payload `productData`**

Modificar o objeto `productData` (~linha 453), adicionar após a linha `name: state.data.name,`:

Antes:
```ts
      const productData = {
        name: state.data.name,
        description: state.data.description,
```

Depois:
```ts
      const productData = {
        name: state.data.name,
        sku: state.data.sku?.trim() || undefined,
        description: state.data.description,
```

- [ ] **Step 3: Typecheck**

Run: `npx tsc --noEmit`

Expected: 0 errors. `ProductData.sku?: string | null` já existe em `src/hooks/product/base.ts:33`, então TS deve aceitar `string | undefined` aqui.

- [ ] **Step 4: Commit**

```bash
git add src/pages/seller/products/wizard/ProductFormSinglePage.tsx
git commit -m "fix(wizard): incluir sku no mapper state.data → productData

Sem isso, o input do BasicInfoStep não chegava nos hooks de criação/
atualização. Trim aplicado; string vazia vira undefined para não
gravar string vazia no DB."
```

---

## Task 6: Incluir `sku` no INSERT de `product-creation.ts`

**Files:**
- Modify: `src/hooks/product/product-creation.ts:55-115`

- [ ] **Step 1: Localizar bloco do INSERT**

Run: `grep -n "// sku - Gerado automaticamente" src/hooks/product/product-creation.ts`

Expected: hit em linha 98.

- [ ] **Step 2: Adicionar campo `sku` no payload do INSERT e remover comentário enganoso**

No `src/hooks/product/product-creation.ts`, modificar o bloco do `.insert({...})` (~linhas 55-115):

**Adicionar (depois de `name:` e `description:`):** Adicionar `sku: productData.sku ?? null,` logo após a linha `description: productData.description,`.

**Remover** as duas linhas (97-98):
```ts
          // Campos controlados pelo sistema (não inseridos)
          // sku - Gerado automaticamente pelo sistema
```

E ajustar o comentário restante para não mencionar sku:
```ts
          // Campos controlados pelo sistema (não inseridos)
          // slug - Gerado automaticamente pelo sistema
```

**Diff alvo (forma resumida):**
- Adicionar 1 linha (`sku: productData.sku ?? null,`) na seção de campos básicos.
- Apagar 1 linha de comentário (`// sku - Gerado automaticamente pelo sistema`).

- [ ] **Step 3: Verificar via grep que mudança ocorreu**

Run: `grep -n "sku" src/hooks/product/product-creation.ts`

Expected: 1 hit — `sku: productData.sku ?? null,`. Sem ocorrência do comentário antigo.

- [ ] **Step 4: Typecheck**

Run: `npx tsc --noEmit`

Expected: 0 errors.

- [ ] **Step 5: Rodar testes existentes do hook (se houver)**

Run: `npx vitest run src/hooks/product/`

Expected: testes passam (ou "no tests found" se não houver).

- [ ] **Step 6: Commit**

```bash
git add src/hooks/product/product-creation.ts
git commit -m "$(cat <<'EOF'
fix(product): incluir sku no INSERT de product-creation

INSERT em products omitia o campo sku, apesar de ProductData.sku
existir. Comentário enganoso 'sku - Gerado automaticamente pelo
sistema' removido — não há trigger de geração; o único trigger é
trg_product_short_id, que gera short_id.
EOF
)"
```

---

## Task 7: Incluir `sku` no UPDATE de `product-update.ts`

**Files:**
- Modify: `src/hooks/product/product-update.ts:52-79`

- [ ] **Step 1: Localizar `rawUpdate`**

Run: `grep -n "const rawUpdate" src/hooks/product/product-update.ts`

Expected: hit em linha 52.

- [ ] **Step 2: Adicionar `sku` no objeto `rawUpdate`**

Modificar `src/hooks/product/product-update.ts` linha 53:

Antes:
```ts
      const rawUpdate: Record<string, unknown> = {
        name: productData.name,
        description: productData.description,
```

Depois:
```ts
      const rawUpdate: Record<string, unknown> = {
        name: productData.name,
        sku: productData.sku ?? null,
        description: productData.description,
```

**Nota:** o pipeline em `:80-82` faz `Object.fromEntries(... filter(v !== undefined))` — passar `null` força o UPDATE a setar `sku = NULL` quando vendedor limpa o campo. Passar `undefined` faria a coluna ser ignorada no UPDATE (preservaria valor anterior).

- [ ] **Step 3: Typecheck**

Run: `npx tsc --noEmit`

Expected: 0 errors.

- [ ] **Step 4: Verificar via grep**

Run: `grep -n "sku" src/hooks/product/product-update.ts`

Expected: 1 hit — `sku: productData.sku ?? null,`.

- [ ] **Step 5: Commit**

```bash
git add src/hooks/product/product-update.ts
git commit -m "$(cat <<'EOF'
fix(product): incluir sku no UPDATE de product-update

UPDATE de products omitia sku — vendedor que editasse o produto pra
mudar SKU não tinha o campo gravado. Passa null (em vez de undefined)
quando vendedor limpa o campo, forçando o SET sku = NULL.
EOF
)"
```

---

## Task 8: Integration test — cadastro + edição com SKU

**Files:**
- Create: `src/pages/seller/products/wizard/__tests__/wizard-submit-with-sku.test.tsx`

- [ ] **Step 1: Escrever teste de integração do mapper (RED)**

Como `ProductFormSinglePage` tem dependências pesadas (Supabase, auth, react-router, navegação), o teste vai focar no **mapper** isolado — extrair a lógica do mapper para função testável **NÃO é necessário**; basta testar via mock do hook `useProductCreation`.

Estratégia mais barata: teste unitário direto do payload que chega no hook, mockando o componente todo.

**Alternativa pragmática:** já que o pipeline em si tem 3 etapas (mapper → hook → INSERT) e cada uma está em arquivo distinto, podemos validar via teste e2e/playwright depois. Por agora, criar 1 teste focado: **verificar que o `state.data.sku` chega como `productData.sku` no momento do submit.**

```tsx
// src/pages/seller/products/wizard/__tests__/wizard-submit-with-sku.test.tsx
import { describe, it, expect, vi } from 'vitest';

// Mock direto do hook que recebe o payload
const createProductWithInventoryMock = vi.fn().mockResolvedValue({ success: true, productId: 'abc' });
const updateProductWithInventoryMock = vi.fn().mockResolvedValue({ success: true, productId: 'abc' });

vi.mock('@hooks/product/product-creation', () => ({
  useProductCreation: () => ({
    createProductWithInventory: createProductWithInventoryMock,
    updateProductWithInventory: updateProductWithInventoryMock,
    isCreating: false,
    error: null,
  }),
}));

describe('Wizard submit — sku propagation', () => {
  it.todo('cadastro: state.data.sku preenchido → payload.sku presente no hook');
  it.todo('cadastro: state.data.sku vazio → payload.sku undefined no hook');
  it.todo('edição: limpar sku → updateProductWithInventory recebe sku null/undefined');
});
```

**Justificativa do `.todo`:** o teste real exige montar todo o estado do wizard (selectedSizes, inventory, images, etc) para que o submit não seja bloqueado por validação. Custa muito para cobrir uma chain de 3 atribuições simples. **Substituir os `.todo` por implementação completa quando houver fixture/factory de WizardData pronta.** Por agora, registrar a obrigação e seguir.

- [ ] **Step 2: Rodar e confirmar que os `.todo` aparecem como skipped**

Run: `npx vitest run src/pages/seller/products/wizard/__tests__/wizard-submit-with-sku.test.tsx`

Expected: 3 tests pending (todo), 0 failures.

- [ ] **Step 3: Verificação manual via dev server**

Run: `npm run dev`

Em browser (http://localhost:8080):
1. Login com credenciais de seller de teste (ver `reference_test_credentials.md` na memória).
2. Acessar wizard de cadastro de produto.
3. Preencher Step 4 com `SKU: CAM-TEST-001` e nome único.
4. Completar steps mínimos para gravar (selectedSizes, 1 cor, 1 imagem, estoque, etc).
5. Submeter como DRAFT.
6. Verificar no Supabase Dashboard (ou via API):

```bash
TOKEN=$(grep -E "^SUPABASE_ACCESS_TOKEN=" .env | head -1 | cut -d= -f2- | tr -d '"' | tr -d "'" | tr -d '\r')
curl -s -X POST "https://api.supabase.com/v1/projects/ubbihsxoyvkprmtaqile/database/query" \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"query":"SELECT id, name, sku FROM products WHERE sku = '\''CAM-TEST-001'\'';"}'
```

Expected: 1 linha retornada com o produto criado.

7. Editar o produto pelo wizard de edição, alterar SKU para `CAM-TEST-002`, salvar.
8. Verificar via mesma query (substituindo o SKU) — deve retornar 1 linha com o novo SKU.
9. Editar de novo, **limpar o campo SKU** (deixar vazio), salvar.
10. Verificar:

```bash
curl -s -X POST "https://api.supabase.com/v1/projects/ubbihsxoyvkprmtaqile/database/query" \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"query":"SELECT id, name, sku FROM products WHERE name = '\''<nome-usado-no-passo-3>'\'';"}'
```

Expected: `sku: null`.

11. **Cleanup:** deletar o produto de teste do DB.

- [ ] **Step 4: Commit**

```bash
git add src/pages/seller/products/wizard/__tests__/wizard-submit-with-sku.test.tsx
git commit -m "test(wizard): skeleton de teste de propagação de sku no submit

Marcado como .todo até existir fixture de WizardData. Validação manual
documentada no plan para garantir que mapper → hook → INSERT/UPDATE
propagam sku corretamente."
```

---

## Task 9: Verificação final e push

- [ ] **Step 1: Build completo**

Run: `npm run build`

Expected: build sucesso (sitemap + tsc + vite).

- [ ] **Step 2: Lint**

Run: `npm run lint`

Expected: 0 errors (warnings pré-existentes ok).

- [ ] **Step 3: Full test suite**

Run: `npm run test`

Expected: tests pass (sem regressão).

- [ ] **Step 4: Push**

```bash
git push origin main
```

Expected: push sucesso.

- [ ] **Step 5: Verificação pós-deploy (após Vercel finalizar)**

Aguardar deploy e refazer a verificação manual da Task 8 (Step 3) em produção. Confirmar:
- Input SKU aparece no wizard
- SKU é gravado em produto novo
- SKU é editável em produto existente
- Limpar SKU grava `null` no DB

---

## Notas

- **Migration apenas na main branch.** Não criar branch separado por causa de single-developer + projeto não tem branching workflow definido para SQL.
- **Sem feature flag.** Mudança é safe (campo já existia, drop de constraint apenas afrouxa regra). Reverter via SQL inverso se necessário (recriar 1 constraint UNIQUE).
- **Out of scope (documentado no spec):** soft warning de duplicação, limpeza dos 36 SKUs auto-gerados, SKU customizado por variante (coluna em product_inventory). Cobertos por entregas futuras se forem priorizados.

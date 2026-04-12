# Color & Size System Redesign Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Reorganize the color/size system — adding `color_group`/`sort_order`/`display_name` to the DB, redesigning the seller wizard UI (ColorStep/SizeStep), and updating the marketplace filter to group colors by family.

**Architecture:** DB migration first (non-breaking, additive columns), then types, then components. Filter stays ID-based but UI groups by `color_group`. The `ProductDetailsPage` color selection is name-based and unaffected structurally.

**Tech Stack:** Supabase (SQL migration via MCP), React 19, TypeScript, Vitest + React Testing Library, Tailwind CSS

---

## Important Context

- `color_data` in products stores **color IDs** (UUIDs) — the filter and cart resolve IDs → name/hex via `colors.ts` helpers
- `ProductDetailsPage` uses `selectedColor` as a **name string** matched against `item.color_name` from inventory — unchanged by this plan
- `ProductFilters.tsx` queries `standard_colors` + `seller_custom_colors` and filters products by color ID — color group is used for **display grouping only** in this plan
- `use-product-colors.ts` duplicates interfaces from `colors.ts` — these must be synced in Task 2
- `getAvailableColorsForSeller()` in `colors.ts` uses `charAt(0).toUpperCase()` instead of `getColorDisplayName()` — bug to fix in Task 2
- Query order change: `getStandardColors()` in `colors.ts` (not the hook) needs the `.order()` update

---

## Task 1: SQL Migration — Add columns and populate data

**Files:**
- Create: `supabase/migrations/2026_03_11_color_group_sort_display.sql`

> ⚠️ Run via Supabase MCP (`mcp__supabase__apply_migration`). Confirm cost before applying.

**Step 1: Write the migration SQL file**

```sql
-- Migration: add color_group, sort_order, display_name to standard_colors
-- and sort_order, display_name to seller_custom_colors

-- 1. Add columns (additive, no breaking change)
ALTER TABLE standard_colors
  ADD COLUMN IF NOT EXISTS color_group VARCHAR(50),
  ADD COLUMN IF NOT EXISTS sort_order INT DEFAULT 0,
  ADD COLUMN IF NOT EXISTS display_name VARCHAR(100);

ALTER TABLE seller_custom_colors
  ADD COLUMN IF NOT EXISTS sort_order INT DEFAULT 0,
  ADD COLUMN IF NOT EXISTS display_name VARCHAR(100);

-- 2. Fix incorrect hex codes
UPDATE standard_colors SET hex_code = '#009B3A' WHERE name ILIKE '%bandeira%' OR name ILIKE 'verde-bandeira';
UPDATE standard_colors SET hex_code = '#FAF9F6' WHERE name ILIKE 'off-white' OR name ILIKE 'off white';
UPDATE standard_colors SET hex_code = '#3D3D3D' WHERE name ILIKE '%grafite%escuro%' OR name ILIKE 'cinza-grafite-escuro';

-- 3. Assign color_group and sort_order per color
-- Group: preto
UPDATE standard_colors SET color_group = 'preto', sort_order = 1, display_name = 'Preto'
  WHERE name ILIKE 'preto';

-- Group: branco
UPDATE standard_colors SET color_group = 'branco', sort_order = 1, display_name = 'Branco'
  WHERE name ILIKE 'branco';
UPDATE standard_colors SET color_group = 'branco', sort_order = 2, display_name = 'Off-white'
  WHERE name ILIKE 'off-white' OR name ILIKE 'off white';

-- Group: cinza
UPDATE standard_colors SET color_group = 'cinza', sort_order = 1, display_name = 'Cinza'
  WHERE name ILIKE 'cinza' AND name NOT ILIKE '%grafite%' AND name NOT ILIKE '%escuro%';
UPDATE standard_colors SET color_group = 'cinza', sort_order = 2, display_name = 'Cinza Grafite'
  WHERE name ILIKE '%grafite%' AND name NOT ILIKE '%escuro%';
UPDATE standard_colors SET color_group = 'cinza', sort_order = 3, display_name = 'Cinza Escuro'
  WHERE name ILIKE '%grafite%escuro%' OR name ILIKE 'cinza-grafite-escuro';

-- Group: bege-nude
UPDATE standard_colors SET color_group = 'bege-nude', sort_order = 1, display_name = 'Bege'
  WHERE name ILIKE 'bege';

-- Group: marrom-terrosos
UPDATE standard_colors SET color_group = 'marrom-terrosos', sort_order = 1, display_name = 'Caramelo'
  WHERE name ILIKE 'caramelo';
UPDATE standard_colors SET color_group = 'marrom-terrosos', sort_order = 2, display_name = 'Marrom'
  WHERE name ILIKE 'marrom';
UPDATE standard_colors SET color_group = 'marrom-terrosos', sort_order = 3, display_name = 'Terracota'
  WHERE name ILIKE 'terracota';

-- Group: azul-marinho
UPDATE standard_colors SET color_group = 'azul-marinho', sort_order = 1, display_name = 'Azul Marinho'
  WHERE name ILIKE '%marinho%' OR name ILIKE 'azul-marinho';

-- Group: azul
UPDATE standard_colors SET color_group = 'azul', sort_order = 1, display_name = 'Azul Bebê'
  WHERE name ILIKE '%bebe%' OR name ILIKE '%bebê%' OR name ILIKE 'azul-claro-bebe';
UPDATE standard_colors SET color_group = 'azul', sort_order = 2, display_name = 'Azul'
  WHERE name ILIKE 'azul' AND name NOT ILIKE '%marinho%' AND name NOT ILIKE '%bebe%'
    AND name NOT ILIKE '%bebê%' AND name NOT ILIKE '%royal%'
    AND name NOT ILIKE '%turquesa%';
UPDATE standard_colors SET color_group = 'azul', sort_order = 3, display_name = 'Azul Royal'
  WHERE name ILIKE '%royal%';
UPDATE standard_colors SET color_group = 'azul', sort_order = 4, display_name = 'Azul Turquesa'
  WHERE name ILIKE '%turquesa%' AND name ILIKE '%azul%';
UPDATE standard_colors SET color_group = 'azul', sort_order = 5, display_name = 'Turquesa'
  WHERE name ILIKE 'turquesa' AND name NOT ILIKE '%azul%';

-- Group: verde
UPDATE standard_colors SET color_group = 'verde', sort_order = 1, display_name = 'Verde Menta'
  WHERE name ILIKE '%menta%';
UPDATE standard_colors SET color_group = 'verde', sort_order = 2, display_name = 'Sage'
  WHERE name ILIKE 'sage';
UPDATE standard_colors SET color_group = 'verde', sort_order = 3, display_name = 'Verde'
  WHERE name ILIKE 'verde' AND name NOT ILIKE '%menta%' AND name NOT ILIKE '%bandeira%'
    AND name NOT ILIKE '%limao%' AND name NOT ILIKE '%limão%';
UPDATE standard_colors SET color_group = 'verde', sort_order = 4, display_name = 'Verde Bandeira'
  WHERE name ILIKE '%bandeira%';
UPDATE standard_colors SET color_group = 'verde', sort_order = 5, display_name = 'Verde Limão'
  WHERE name ILIKE '%limao%' OR name ILIKE '%limão%' OR name ILIKE 'verde-limao-neon';

-- Group: amarelo-laranja
UPDATE standard_colors SET color_group = 'amarelo-laranja', sort_order = 1, display_name = 'Amarelo'
  WHERE name ILIKE 'amarelo' OR name ILIKE 'mostarda';
UPDATE standard_colors SET color_group = 'amarelo-laranja', sort_order = 2, display_name = 'Laranja'
  WHERE name ILIKE 'laranja';

-- Group: vermelho
UPDATE standard_colors SET color_group = 'vermelho', sort_order = 1, display_name = 'Coral'
  WHERE name ILIKE 'coral';
UPDATE standard_colors SET color_group = 'vermelho', sort_order = 2, display_name = 'Vermelho'
  WHERE name ILIKE 'vermelho';

-- Group: vinho-roxo
UPDATE standard_colors SET color_group = 'vinho-roxo', sort_order = 1, display_name = 'Vinho'
  WHERE name ILIKE 'vinho';
UPDATE standard_colors SET color_group = 'vinho-roxo', sort_order = 2, display_name = 'Roxo'
  WHERE name ILIKE 'roxo' OR name ILIKE '%ameixa%';

-- Group: rosa
UPDATE standard_colors SET color_group = 'rosa', sort_order = 1, display_name = 'Rosa Claro'
  WHERE name ILIKE 'rosa' AND (name ILIKE '%claro%' OR name = 'rosa');
UPDATE standard_colors SET color_group = 'rosa', sort_order = 2, display_name = 'Rosa Antigo'
  WHERE name ILIKE '%antigo%';
UPDATE standard_colors SET color_group = 'rosa', sort_order = 3, display_name = 'Lavanda'
  WHERE name ILIKE 'lavanda';
UPDATE standard_colors SET color_group = 'rosa', sort_order = 4, display_name = 'Rosa Choque'
  WHERE name ILIKE '%choque%' OR name ILIKE '%fucsia%' OR name ILIKE '%fúcsia%';

-- Group: metalicos
-- (These will be inserted as new colors below)

-- 4. Add 5 missing colors
INSERT INTO standard_colors (name, hex_code, is_active, is_system_default, color_group, sort_order, display_name)
VALUES
  ('nude',    '#E8C9A0', true, true, 'bege-nude',       2, 'Nude'),
  ('dourado', '#C5A028', true, true, 'metalicos',       1, 'Dourado'),
  ('prata',   '#A8A9AD', true, true, 'metalicos',       2, 'Prata'),
  ('caqui',   '#C3B091', true, true, 'marrom-terrosos', 4, 'Cáqui'),
  ('bordo',   '#7D1128', true, true, 'vinho-roxo',      3, 'Bordô')
ON CONFLICT (name) DO NOTHING;

-- 5. Set display_name for any remaining rows without it (fallback to capitalized name)
UPDATE standard_colors
SET display_name = initcap(replace(replace(name, '-', ' '), '_', ' '))
WHERE display_name IS NULL;

-- 6. Populate display_name for seller_custom_colors (same pattern)
UPDATE seller_custom_colors
SET display_name = name
WHERE display_name IS NULL;

-- 7. Create indexes for query performance
CREATE INDEX IF NOT EXISTS idx_standard_colors_group_order
  ON standard_colors(color_group, sort_order);
```

**Step 2: Apply migration via MCP**

```
mcp__supabase__apply_migration with the SQL above
```

**Step 3: Verify columns exist**

Run via `mcp__supabase__execute_sql`:
```sql
SELECT name, hex_code, color_group, sort_order, display_name
FROM standard_colors
WHERE is_active = true
ORDER BY color_group, sort_order
LIMIT 10;
```
Expected: rows with `color_group` and `display_name` populated, ordered by group.

**Step 4: Commit**
```bash
git add supabase/migrations/2026_03_11_color_group_sort_display.sql
git commit -m "feat(db): add color_group, sort_order, display_name to standard_colors"
```

---

## Task 2: Update TypeScript types and `colors.ts`

**Files:**
- Modify: `src/lib/colors.ts`

**Step 1: Write the failing test**

Create `src/lib/__tests__/colors.test.ts`:
```typescript
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { getColorDisplayName, getColorHexByName } from '../colors';

describe('getColorDisplayName', () => {
  it('returns display name override for mostarda', () => {
    expect(getColorDisplayName('mostarda')).toBe('Amarelo');
  });

  it('converts hyphens to spaces', () => {
    expect(getColorDisplayName('azul-claro-bebe')).toBe('azul claro bebe');
  });

  it('returns empty string for undefined', () => {
    expect(getColorDisplayName(undefined)).toBe('');
  });
});

describe('getColorHexByName', () => {
  it('returns correct hex for new color: nude', () => {
    expect(getColorHexByName('nude').toLowerCase()).toBe('#e8c9a0');
  });

  it('returns correct hex for new color: dourado with correct value', () => {
    // Should return the new #C5A028, not the old #FFD700
    expect(getColorHexByName('dourado').toUpperCase()).toBe('#C5A028');
  });

  it('returns correct hex for bordo', () => {
    expect(getColorHexByName('bordô').toUpperCase()).toBe('#7D1128');
  });

  it('returns correct hex for caqui', () => {
    expect(getColorHexByName('cáqui').toUpperCase()).toBe('#C3B091');
  });

  it('returns fallback gray for unknown color', () => {
    expect(getColorHexByName('xyzunknown')).toBe('#808080');
  });
});
```

**Step 2: Run test to verify it fails**
```bash
npx vitest run src/lib/__tests__/colors.test.ts
```
Expected: FAIL — `dourado` returns `#FFD700` (old value), `nude`/`bordo`/`caqui` return gray.

**Step 3: Update `src/lib/colors.ts`**

3a. Add `color_group` and `display_name` to `StandardColor` interface (lines 4–11):
```typescript
export interface StandardColor {
  id: string;
  name: string;
  hex_code: string;
  is_active: boolean;
  is_system_default: boolean;
  created_at: string;
  color_group?: string | null;
  sort_order?: number;
  display_name?: string | null;
}
```

3b. Add `colorGroup` to `ColorOption` interface (lines 22–32):
```typescript
export interface ColorOption {
  id: string;
  name: string;
  displayName: string;
  hexCode: string;
  category: 'standard' | 'custom' | 'product';
  isCustom: boolean;
  isAvailable: boolean;
  sellerId?: string;
  sortOrder: number;
  colorGroup?: string | null;
}
```

3c. Update `getStandardColors()` query (line 41) — change order from `name` to `color_group, sort_order`:
```typescript
.order('color_group', { ascending: true, nullsFirst: false })
.order('sort_order', { ascending: true });
```

3d. Update `getColorHexByName()` colorMap (around line 179) — fix `dourado` and add new colors:
```typescript
'dourado': '#C5A028',   // was #FFD700 (yellow) — corrected to real gold
'gold': '#C5A028',
'nude': '#E8C9A0',
'prata': '#A8A9AD',
'silver': '#A8A9AD',
'cáqui': '#C3B091',
'caqui': '#C3B091',
'khaki': '#C3B091',
'bordô': '#7D1128',
'bordo': '#7D1128',
```

3e. Fix `getAvailableColorsForSeller()` (line 396) — use `getColorDisplayName()` instead of raw capitalize, and include `colorGroup`:
```typescript
const standardColorOptions = standardColors.map(color => ({
  id: color.id,
  name: color.name,
  displayName: color.display_name || getColorDisplayName(color.name),
  hexCode: color.hex_code,
  category: 'standard' as const,
  isCustom: false,
  isAvailable: color.is_active,
  sortOrder: color.sort_order ?? 0,
  colorGroup: color.color_group ?? null,
}));
```

**Step 4: Run test to verify it passes**
```bash
npx vitest run src/lib/__tests__/colors.test.ts
```
Expected: PASS (all 5 tests)

**Step 5: Run full test suite to check regressions**
```bash
npm run test
```
Expected: no new failures

**Step 6: Commit**
```bash
git add src/lib/colors.ts src/lib/__tests__/colors.test.ts
git commit -m "feat(colors): add color_group to types, fix hex codes, add 5 new colors to fallback map"
```

---

## Task 3: Update `use-product-colors.ts` hook

**Files:**
- Modify: `src/hooks/product/use-product-colors.ts`

**Step 1: Write the failing test**

Create `src/hooks/product/__tests__/use-product-colors.test.ts`:
```typescript
import { describe, it, expect } from 'vitest';
import type { ColorOption } from '../use-product-colors';

describe('ColorOption interface', () => {
  it('has colorGroup field', () => {
    const color: ColorOption = {
      id: '1',
      name: 'azul',
      displayName: 'Azul',
      hexCode: '#0066CC',
      category: 'standard',
      isCustom: false,
      isAvailable: true,
      sortOrder: 2,
      colorGroup: 'azul',
    };
    expect(color.colorGroup).toBe('azul');
  });
});
```

**Step 2: Run test to verify it fails**
```bash
npx vitest run src/hooks/product/__tests__/use-product-colors.test.ts
```
Expected: TypeScript error — `colorGroup` not in interface.

**Step 3: Update `use-product-colors.ts`**

3a. Add `colorGroup` to the local `ColorOption` interface (line 15, after `sortOrder`):
```typescript
colorGroup?: string | null;
```

3b. Add `color_group` and `display_name` to the local `StandardColor` interface (after `created_at`):
```typescript
color_group?: string | null;
sort_order?: number;
display_name?: string | null;
```

3c. In the `queryFn`, update mapping of `standardColorOptions` (around line 72–81):
```typescript
const standardColorOptions: ColorOption[] = standardColors.map(color => ({
  id: color.id,
  name: color.name,
  displayName: color.display_name || color.name,
  hexCode: color.hex_code,
  category: 'standard' as const,
  isCustom: false,
  isAvailable: color.is_active,
  sortOrder: color.sort_order ?? 0,
  colorGroup: color.color_group ?? null,
}));
```

3d. Update `customColorOptions` mapping (around line 84–94) — replace `sortOrder: 1000` with dynamic value based on max standard sortOrder:
```typescript
const customColorOptions: ColorOption[] = customColors.map(color => ({
  id: color.id,
  name: color.name,
  displayName: color.display_name || color.name,
  hexCode: color.hex_code,
  category: 'custom' as const,
  isCustom: true,
  isAvailable: color.is_active,
  sellerId: color.seller_id,
  sortOrder: 9999,
  colorGroup: null,
}));
```

**Step 4: Run test to verify it passes**
```bash
npx vitest run src/hooks/product/__tests__/use-product-colors.test.ts
```
Expected: PASS

**Step 5: Run full test suite**
```bash
npm run test
```

**Step 6: Commit**
```bash
git add src/hooks/product/use-product-colors.ts src/hooks/product/__tests__/use-product-colors.test.ts
git commit -m "feat(hook): sync ColorOption with colors.ts, add colorGroup, fix displayName and sortOrder mapping"
```

---

## Task 4: Create `ColorChip` component

**Files:**
- Create: `src/components/ui/ColorChip.tsx`
- Create: `src/components/ui/__tests__/ColorChip.test.tsx`

**Step 1: Write the failing test**

```typescript
// src/components/ui/__tests__/ColorChip.test.tsx
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { ColorChip } from '../ColorChip';

describe('ColorChip', () => {
  const defaultProps = {
    id: 'color-1',
    hexCode: '#FF0000',
    displayName: 'Vermelho',
    isSelected: false,
    onClick: vi.fn(),
  };

  it('renders swatch with correct background color', () => {
    render(<ColorChip {...defaultProps} />);
    const swatch = screen.getByRole('button');
    expect(swatch).toHaveStyle({ backgroundColor: '#FF0000' });
  });

  it('shows display name in title attribute', () => {
    render(<ColorChip {...defaultProps} />);
    expect(screen.getByTitle('Vermelho')).toBeTruthy();
  });

  it('calls onClick when clicked', () => {
    const onClick = vi.fn();
    render(<ColorChip {...defaultProps} onClick={onClick} />);
    fireEvent.click(screen.getByRole('button'));
    expect(onClick).toHaveBeenCalledWith('color-1');
  });

  it('has selected ring when isSelected=true', () => {
    render(<ColorChip {...defaultProps} isSelected={true} />);
    const swatch = screen.getByRole('button');
    expect(swatch.className).toMatch(/selected/);
  });

  it('shows delete button on hover for deletable chips', () => {
    render(<ColorChip {...defaultProps} isDeletable={true} onDelete={vi.fn()} />);
    // delete button exists in DOM (visible on hover via CSS)
    expect(screen.getByLabelText('Remover Vermelho')).toBeTruthy();
  });
});
```

**Step 2: Run test to verify it fails**
```bash
npx vitest run src/components/ui/__tests__/ColorChip.test.tsx
```
Expected: FAIL — module not found.

**Step 3: Create `ColorChip.tsx`**

```typescript
// src/components/ui/ColorChip.tsx
import React from 'react';

interface ColorChipProps {
  id: string;
  hexCode: string;
  displayName: string;
  isSelected: boolean;
  onClick: (id: string) => void;
  isDeletable?: boolean;
  onDelete?: (id: string) => void;
  isDisabled?: boolean;
}

export const ColorChip: React.FC<ColorChipProps> = ({
  id,
  hexCode,
  displayName,
  isSelected,
  onClick,
  isDeletable = false,
  onDelete,
  isDisabled = false,
}) => {
  return (
    <div className="color-chip-wrapper">
      <button
        type="button"
        className={`color-chip ${isSelected ? 'color-chip--selected' : ''} ${isDisabled ? 'color-chip--disabled' : ''}`}
        style={{ backgroundColor: hexCode }}
        title={displayName}
        aria-label={`${isSelected ? 'Remover' : 'Selecionar'} ${displayName}`}
        aria-pressed={isSelected}
        onClick={() => !isDisabled && onClick(id)}
        disabled={isDisabled}
      >
        {isSelected && (
          <span className="color-chip__checkmark" aria-hidden="true">✓</span>
        )}
      </button>
      {isDeletable && onDelete && (
        <button
          type="button"
          className="color-chip__delete"
          aria-label={`Remover ${displayName}`}
          onClick={(e) => { e.stopPropagation(); onDelete(id); }}
        >
          ×
        </button>
      )}
      <span className="color-chip__name">{displayName}</span>
    </div>
  );
};
```

**Step 4: Run test to verify it passes**
```bash
npx vitest run src/components/ui/__tests__/ColorChip.test.tsx
```
Expected: PASS

**Step 5: Commit**
```bash
git add src/components/ui/ColorChip.tsx src/components/ui/__tests__/ColorChip.test.tsx
git commit -m "feat(ui): add ColorChip component with selected/deletable states"
```

---

## Task 5: Create `SizeChip` component

**Files:**
- Create: `src/components/ui/SizeChip.tsx`
- Create: `src/components/ui/__tests__/SizeChip.test.tsx`

**Step 1: Write the failing test**

```typescript
// src/components/ui/__tests__/SizeChip.test.tsx
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { SizeChip } from '../SizeChip';

describe('SizeChip', () => {
  it('renders size label', () => {
    render(<SizeChip size="M" isSelected={false} onClick={vi.fn()} />);
    expect(screen.getByText('M')).toBeTruthy();
  });

  it('calls onClick with size name', () => {
    const onClick = vi.fn();
    render(<SizeChip size="GG" isSelected={false} onClick={onClick} />);
    fireEvent.click(screen.getByRole('button'));
    expect(onClick).toHaveBeenCalledWith('GG');
  });

  it('has selected class when isSelected=true', () => {
    render(<SizeChip size="P" isSelected={true} onClick={vi.fn()} />);
    expect(screen.getByRole('button').className).toMatch(/selected/);
  });

  it('is disabled when isDisabled=true', () => {
    render(<SizeChip size="PP" isSelected={false} onClick={vi.fn()} isDisabled={true} />);
    expect(screen.getByRole('button')).toBeDisabled();
  });
});
```

**Step 2: Run test to verify it fails**
```bash
npx vitest run src/components/ui/__tests__/SizeChip.test.tsx
```

**Step 3: Create `SizeChip.tsx`**

```typescript
// src/components/ui/SizeChip.tsx
import React from 'react';

interface SizeChipProps {
  size: string;
  isSelected: boolean;
  onClick: (size: string) => void;
  isDisabled?: boolean;
}

export const SizeChip: React.FC<SizeChipProps> = ({
  size,
  isSelected,
  onClick,
  isDisabled = false,
}) => {
  return (
    <button
      type="button"
      className={`size-chip ${isSelected ? 'size-chip--selected' : ''} ${isDisabled ? 'size-chip--disabled' : ''}`}
      aria-label={`Tamanho ${size}${isSelected ? ', selecionado' : ''}`}
      aria-pressed={isSelected}
      onClick={() => !isDisabled && onClick(size)}
      disabled={isDisabled}
    >
      {size}
    </button>
  );
};
```

**Step 4: Run test to verify it passes**
```bash
npx vitest run src/components/ui/__tests__/SizeChip.test.tsx
```

**Step 5: Commit**
```bash
git add src/components/ui/SizeChip.tsx src/components/ui/__tests__/SizeChip.test.tsx
git commit -m "feat(ui): add SizeChip component with selected/disabled states"
```

---

## Task 6: Redesign `ColorStep.tsx`

**Files:**
- Modify: `src/pages/seller/products/wizard/steps/ColorStep.tsx`

**Step 1: Understand the grouping logic to implement**

Colors arrive from `useProductColors(sellerId)` as `ColorOption[]` with `colorGroup` and `sortOrder`. We need to:
1. Group by `colorGroup` (standard colors) — nulls go to "Minhas Cores"
2. Within each group, render `ColorChip` components
3. Remove `deleteMode` state — replace with `isDeletable` prop on `ColorChip` for custom colors
4. Add selection tray at top showing selected swatches
5. Matrix stays as-is (visual improvement is post-MVP)

The 13 group labels (for the group header display):
```typescript
const COLOR_GROUP_LABELS: Record<string, string> = {
  'preto': 'Preto',
  'branco': 'Branco & Off-white',
  'cinza': 'Cinza & Grafite',
  'bege-nude': 'Bege & Nude',
  'marrom-terrosos': 'Marrom & Terrosos',
  'azul-marinho': 'Azul Marinho',
  'azul': 'Azul',
  'verde': 'Verde',
  'amarelo-laranja': 'Amarelo & Laranja',
  'vermelho': 'Vermelho & Coral',
  'vinho-roxo': 'Vinho & Roxo',
  'rosa': 'Rosa',
  'metalicos': 'Dourado & Prata',
};
const COLOR_GROUP_ORDER = ['preto','branco','cinza','bege-nude','marrom-terrosos','azul-marinho','azul','verde','amarelo-laranja','vermelho','vinho-roxo','rosa','metalicos'];
```

**Step 2: Rewrite `ColorStep.tsx`**

Key structural changes (preserve all existing logic/handlers — only change rendering):

a. Remove `deleteMode` state and related UI (lines 35, 401–413, 421–433)

b. Add `COLOR_GROUP_LABELS` and `COLOR_GROUP_ORDER` constants at top of file

c. Replace the flat `colors-grid` div with grouped rendering:

```typescript
// Group standard colors by color_group
const standardColors = availableColors.filter(c => !c.isCustom);
const customColors = availableColors.filter(c => c.isCustom);

const groupedColors: Record<string, ColorOption[]> = {};
standardColors.forEach(color => {
  const group = color.colorGroup || 'outros';
  if (!groupedColors[group]) groupedColors[group] = [];
  groupedColors[group].push(color);
});

// Render
return (
  <div className="color-step">
    {/* Selection tray */}
    {selectedColors.length > 0 && (
      <div className="color-selection-tray">
        <span>{selectedColors.length} {selectedColors.length === 1 ? 'cor selecionada' : 'cores selecionadas'}</span>
        <div className="tray-swatches">
          {selectedColors.map(id => {
            const c = availableColors.find(x => x.id === id);
            return c ? (
              <span
                key={id}
                className="tray-swatch"
                style={{ backgroundColor: c.hexCode }}
                title={c.displayName}
              />
            ) : null;
          })}
        </div>
      </div>
    )}

    {/* Grouped standard colors */}
    {COLOR_GROUP_ORDER.map(group => {
      const colors = groupedColors[group];
      if (!colors?.length) return null;
      return (
        <div key={group} className="color-group">
          <span className="color-group__label">{COLOR_GROUP_LABELS[group]}</span>
          <div className="color-group__chips">
            {colors.map(color => (
              <ColorChip
                key={color.id}
                id={color.id}
                hexCode={color.hexCode}
                displayName={color.displayName}
                isSelected={selectedColors.includes(color.id)}
                onClick={handleColorToggle}
              />
            ))}
          </div>
        </div>
      );
    })}

    {/* Custom colors section */}
    <div className="color-group color-group--custom">
      <div className="color-group__header">
        <span className="color-group__label">Minhas Cores</span>
        <button type="button" className="btn-create-color" onClick={() => setShowCreateColor(true)}>
          + Criar
        </button>
      </div>
      <div className="color-group__chips">
        {customColors.map(color => (
          <ColorChip
            key={color.id}
            id={color.id}
            hexCode={color.hexCode}
            displayName={color.displayName}
            isSelected={selectedColors.includes(color.id)}
            onClick={handleColorToggle}
            isDeletable={true}
            onDelete={handleDeleteColor}
          />
        ))}
      </div>
    </div>

    {/* Matrix and modals remain unchanged */}
  </div>
);
```

d. Import `ColorChip` at top:
```typescript
import { ColorChip } from '@components/ui/ColorChip';
```

e. Update `handleDeleteColor` — remove the `if (!deleteMode) return;` guard (line 248) since deletion is now triggered directly from the chip's delete button.

**Step 3: Run full test suite**
```bash
npm run test
```
Expected: no failures (ColorStep has no unit tests; visual regression verified manually)

**Step 4: Commit**
```bash
git add src/pages/seller/products/wizard/steps/ColorStep.tsx
git commit -m "feat(wizard): redesign ColorStep with grouped chips, remove delete mode toggle"
```

---

## Task 7: Update `SizeStep.tsx` chips

**Files:**
- Modify: `src/pages/seller/products/wizard/steps/SizeStep.tsx`

**Goal:** Replace `<label><input checkbox>` with `SizeChip` components. Add "Selecionar todos" / "Limpar" quick actions. Preserve all existing logic.

**Step 1: Identify the minimal change**

Only the sizes-selection section (lines 283–338) needs to change. All hooks, state, effects, and modal logic are preserved.

**Step 2: Update the sizes render block**

```typescript
// Add import at top
import { SizeChip } from '@components/ui/SizeChip';

// Replace the sizes-grid section (inside `{currentTable && (...)}`):
<div className="sizes-selection">
  <div className="sizes-selection-header">
    <h4>Tamanhos disponíveis:</h4>
    <div className="sizes-quick-actions">
      <button
        type="button"
        className="btn-link"
        onClick={() => {
          const allSizes = currentTable.sizes.map((s: any) =>
            typeof s === 'string' ? s : s.name || s.size || s.displayName || ''
          ).filter(Boolean);
          setSelectedSizes(allSizes);
          onUpdate({ selectedSizeTable: selectedTable, selectedSizes: allSizes });
        }}
      >
        Selecionar todos
      </button>
      <span className="separator">·</span>
      <button
        type="button"
        className="btn-link"
        onClick={() => {
          setSelectedSizes([]);
          onUpdate({ selectedSizeTable: selectedTable, selectedSizes: [] });
        }}
      >
        Limpar
      </button>
    </div>
  </div>
  <div className="sizes-chips">
    {currentTable.sizes.map((size: any, index: number) => {
      const sizeName = typeof size === 'string' ? size :
        size.name || size.size || size.displayName || `Tamanho ${index + 1}`;
      return (
        <SizeChip
          key={sizeName}
          size={sizeName}
          isSelected={selectedSizes.includes(sizeName)}
          onClick={handleSizeToggle}
        />
      );
    })}
  </div>
</div>
```

**Step 3: Run full test suite**
```bash
npm run test
```

**Step 4: Commit**
```bash
git add src/pages/seller/products/wizard/steps/SizeStep.tsx
git commit -m "feat(wizard): replace size checkboxes with SizeChip pills, add select-all/clear actions"
```

---

## Task 8: Update `ProductFilters.tsx` — group colors by family

**Files:**
- Modify: `src/components/product/ProductFilters.tsx`

**Goal:** The filter still works with individual color IDs. The UI change is to group them visually under their `color_group` family label. Query `standard_colors` with `color_group` in the filter section.

**Step 1: Update the query that fetches available filter colors**

In the existing `useQuery` (around line 460–656) that fetches `availableColors`, update the `standard_colors` query to also fetch `color_group`:

```typescript
const { data: allStandardColors } = await supabase
  .from('standard_colors')
  .select('id, name, color_group, sort_order, display_name')
  .eq('is_active', true)
  .order('color_group', { ascending: true, nullsFirst: false })
  .order('sort_order', { ascending: true });
```

Update the type returned from the query to include `color_group`:
```typescript
// Return type
Array<{ id: string; name: string; color_group?: string | null }>
```

**Step 2: Update the color filter render section (around line 2117–2140)**

Import the group labels constant (or define it locally):
```typescript
const FILTER_COLOR_GROUP_LABELS: Record<string, string> = {
  'preto': 'Preto', 'branco': 'Branco & Off-white', 'cinza': 'Cinza & Grafite',
  'bege-nude': 'Bege & Nude', 'marrom-terrosos': 'Marrom & Terrosos',
  'azul-marinho': 'Azul Marinho', 'azul': 'Azul', 'verde': 'Verde',
  'amarelo-laranja': 'Amarelo & Laranja', 'vermelho': 'Vermelho & Coral',
  'vinho-roxo': 'Vinho & Roxo', 'rosa': 'Rosa', 'metalicos': 'Dourado & Prata',
};
const FILTER_COLOR_GROUP_ORDER = ['preto','branco','cinza','bege-nude','marrom-terrosos','azul-marinho','azul','verde','amarelo-laranja','vermelho','vinho-roxo','rosa','metalicos'];
```

Replace the flat `.map((color) => ...)` with grouped rendering:
```typescript
{(() => {
  // Group available colors by color_group
  const grouped: Record<string, typeof availableColors> = {};
  const ungrouped: typeof availableColors = [];

  availableColors.forEach(color => {
    const group = (color as any).color_group;
    if (group) {
      if (!grouped[group]) grouped[group] = [];
      grouped[group].push(color);
    } else {
      ungrouped.push(color);
    }
  });

  return (
    <>
      {FILTER_COLOR_GROUP_ORDER.map(group => {
        const colors = grouped[group];
        if (!colors?.length) return null;
        return (
          <div key={group} className="filter-color-group">
            <span className="filter-color-group__label">
              {FILTER_COLOR_GROUP_LABELS[group]}
            </span>
            <div className="filter-color-group__swatches">
              {colors.map(color => (
                <label key={color.id} className={`filter-color-swatch ${(localFilters.colors || []).includes(color.id) ? 'active' : ''}`}>
                  <input
                    type="checkbox"
                    className="sr-only"
                    checked={(localFilters.colors || []).includes(color.id)}
                    onChange={() => handleColorToggle(color.id)}
                  />
                  <span
                    className="swatch-circle"
                    style={{ backgroundColor: (color as any).hex_code || '#808080' }}
                    title={getColorDisplayName(color.name)}
                  />
                </label>
              ))}
            </div>
          </div>
        );
      })}
      {/* Ungrouped (custom seller colors that appear in products) */}
      {ungrouped.length > 0 && (
        <div className="filter-color-group">
          <span className="filter-color-group__label">Outras</span>
          <div className="filter-color-group__swatches">
            {ungrouped.map(color => (
              <label key={color.id} className={`filter-color-swatch ${(localFilters.colors || []).includes(color.id) ? 'active' : ''}`}>
                <input
                  type="checkbox"
                  className="sr-only"
                  checked={(localFilters.colors || []).includes(color.id)}
                  onChange={() => handleColorToggle(color.id)}
                />
                <span
                  className="swatch-circle"
                  style={{ backgroundColor: '#808080' }}
                  title={getColorDisplayName(color.name)}
                />
              </label>
            ))}
          </div>
        </div>
      )}
    </>
  );
})()}
```

**Step 3: Also update the query fetch to include `hex_code` in the standard colors fetch so swatches show correct color:**

In the `allStandardColors` query (line ~531), the existing query only fetches `id, name`. Update to:
```typescript
.select('id, name, hex_code, color_group, sort_order, display_name')
```
And update where `allStandardColors` data is merged into `finalColorMap` to also pass through `hex_code`, `color_group`.

**Step 4: Run full test suite**
```bash
npm run test
```

**Step 5: Commit**
```bash
git add src/components/product/ProductFilters.tsx
git commit -m "feat(filters): group color filter by family using color_group, add hex swatches"
```

---

## Final Verification

**Step 1: Build check**
```bash
npm run build
```
Expected: no TypeScript errors, build succeeds.

**Step 2: Full test run**
```bash
npm run test
```
Expected: all tests pass.

**Step 3: Final commit if clean**
```bash
git commit -m "chore: verify build and tests pass for color-size system redesign"
```

---

## Notes for Implementer

- The SQL migration uses `ILIKE` pattern matches which may miss edge cases. After applying, run the `SELECT` verification query and manually check any rows where `color_group IS NULL` — there should be few or none.
- The `ProductDetailsPage.tsx` color selection (`selectedColor` as name string) is intentionally unchanged — it works at the inventory/name level, not the `standard_colors` level.
- `resolveProductsColorSwatches()` and `resolveColorIdsToHex()` in `colors.ts` do not need changes — they resolve IDs → name/hex and are unaffected by adding group columns.
- CSS for `color-chip`, `size-chip`, `color-group`, `color-selection-tray` classes needs to be added to the wizard CSS files or a new `ui-chips.css`. This is intentionally left out of the plan scope — add minimal styles alongside each component.

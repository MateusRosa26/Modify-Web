# Design: Carrier Filter Bugfix (v2)

**Data:** 2026-04-09
**Branch:** `feature/seller-carrier-selection`
**Contexto:** [Debug Context](2026-04-09-carrier-filter-debug-context.md)

---

## Bug 1: Cache pollution — query key compartilhada

### Problema
Três hooks usam `queryKey: ['seller-profile', user?.id]` com `select('id')`, poluindo o cache do React Query. Quando rodam antes do `use-seller-profile.ts` (que faz `select("*")`), o cache fica com `{ id: "..." }` sem `blocked_carriers`.

### Fix
Renomear a query key dos 3 hooks para `['seller-profile-id', user?.id]`, alinhando com o padrão do `use-seller-id.ts`.

**Arquivos:**
- `src/hooks/product-wizard/useProductWizard.ts:79`
- `src/hooks/analytics/use-seller-analytics-adapter.ts:64`
- `src/hooks/size-tables/useSellerSizeTables.ts:40`

---

## Bug 2: Carrier name mismatch

### Problema
O ME API retorna `company.name: "JeT Express"` (sem `&`), mas o DB armazena `"j&t express"` (com `&`). O `startsWith` falha porque `"jet express".startsWith("j&t express")` = `false`.

### Fix
Normalizar nomes removendo caracteres especiais antes da comparação:

```typescript
const normalize = (s: string) => s.toLowerCase().trim().replace(/[^a-z0-9\s]/g, '');
// "j&t express" → "jt express"
// "JeT Express" → "jet express"
// "jet express".startsWith("jt express") → false ← PROBLEMA!
```

**Atenção:** normalização simples não resolve porque `"jet"` ≠ `"jt"`. O ME retorna `"JeT"` (com vogal), nós armazenamos `"j&t"` (sem vogal, com `&`). A normalização remove o `&` mas não adiciona o `e`.

**Fix correto:** Usar includes bidirecional + normalização:

```typescript
const normalize = (s: string) => s.toLowerCase().trim().replace(/[^a-z0-9\s]/g, '');
const normalizedName = normalize(companyName);
const isBlocked = blockedCarriers.some(b => {
  const normalizedBlocked = normalize(b);
  return normalizedName.startsWith(normalizedBlocked) 
    || normalizedBlocked.startsWith(normalizedName);
});
```

**Mas** bidirecional tem risco de falso positivo (doc anterior descartou). 

**Fix mais seguro:** mapeamento explícito de aliases conhecidos:

```typescript
const CARRIER_ALIASES: Record<string, string[]> = {
  'j&t express': ['jet express', 'jet', 'j&t'],
};

function isCarrierBlocked(companyName: string, blockedCarriers: string[]): boolean {
  const normalized = companyName.toLowerCase().trim();
  return blockedCarriers.some(b => {
    const blockedNorm = b.toLowerCase().trim();
    if (normalized.startsWith(blockedNorm)) return true;
    // Check known aliases
    const aliases = CARRIER_ALIASES[blockedNorm];
    return aliases?.some(alias => normalized.startsWith(alias)) ?? false;
  });
}
```

Isso é determinístico, sem falsos positivos, e extensível.

**Arquivo:** `supabase/functions/me-shipping-quote/index.ts`

---

## Cleanup: Debug logs

Remover `console.log` de debug em `ShippingSettings.tsx` (linhas 24 e 28).

**Arquivo:** `src/pages/seller/settings/ShippingSettings.tsx`

---

## Evolução futura (não neste PR)
- Migrar para allowlist por `company.id` numérico para robustez total
- Requer descoberta dos IDs via log na edge function

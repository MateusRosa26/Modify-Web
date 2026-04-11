# Debug Context: Carrier Filter & Shipping Settings

**Data:** 2026-04-09
**Branch:** `feature/seller-carrier-selection`
**Status:** Dois root causes encontrados, fix pendente

---

## Bug 1: Cache pollution — query key compartilhada (ROOT CAUSE CONFIRMADO)

### Sintoma
Após login, ShippingSettings mostra todos os toggles habilitados mesmo com `blocked_carriers` salvo no DB. Só funciona após F5 (hard refresh).

### Evidência
```
// Sem F5 (cache): objeto com 1 campo só
RENDER {isLoading: false, hasProfile: true, blocked_carriers: undefined, allKeys: Array(1)}

// Com F5 (fresh fetch): objeto completo com 46 campos
RENDER {isLoading: false, hasProfile: true, blocked_carriers: Array(9), allKeys: Array(46)}
```

### Causa
Três hooks usam a MESMA query key `['seller-profile', user?.id]` mas fazem `select('id')` ao invés de `select("*")`:

| Hook | Arquivo | Query |
|------|---------|-------|
| `useProductWizard` | `src/hooks/product-wizard/useProductWizard.ts:79` | `select('id')` |
| `useSellerAnalyticsAdapter` | `src/hooks/analytics/use-seller-analytics-adapter.ts:64` | `select('id')` |
| `useSellerSizeTables` | `src/hooks/size-tables/useSellerSizeTables.ts:40` | `select('id')` |

Quem roda primeiro ganha o cache. Se o dashboard (analytics/wizard) carrega antes do ShippingSettings, o cache fica com `{ id: "..." }` — sem `blocked_carriers`.

### Fix
Mudar a query key desses 3 hooks para `['seller-profile-id', user?.id]` (ou reutilizar o hook `use-seller-id.ts` que já usa `['seller-profile-id', user?.id]`).

---

## Bug 2: Nomes de transportadoras ME vs nomes armazenados (ROOT CAUSE CONFIRMADO)

### Sintoma
Com só Loggi habilitada, checkout mostra "Loggi" e "JeT" como opções. J&T Express não é filtrada.

### Causa
O ME API retorna a J&T Express com `company.name: "JeT Express"` (sem `&`). Nosso `blocked_carriers` armazena `"j&t express"` (com `&`).

Match: `"jet express".startsWith("j&t express")` = **false** (porque `"jet"` ≠ `"j&t"`)

O `startsWith` não resolve porque o caractere `&` difere fundamentalmente do nome retornado pela API.

### Fix proposto: Allowlist + company.id

Em vez de blocklist por nome, usar **allowlist por company.id numérico**:

1. Edge function: calcular `allowedCarrierIds` a partir dos carriers habilitados
2. Filtrar por `company.id` (número estável) ao invés de `company.name` (string variável)
3. Precisamos descobrir os IDs exatos que o ME API retorna para cada transportadora

Para descobrir os IDs: adicionar log temporário na edge function que mostra `company.id` + `company.name` de cada serviço retornado pelo ME.

---

## Estado do Banco (confirmado via SQL)

```sql
-- seller 0b5567c0 (user 736f0b04): 9 carriers bloqueados (tudo exceto loggi)
-- seller 006c918b (user 06608728): 1 carrier bloqueado (correios)
-- Demais: [] (vazio)
```

## RLS Policies em seller_profiles (OK)
- SELECT own: `user_id = auth.uid()`
- SELECT public: `is_active = true`
- SELECT admin: `is_admin()`
- INSERT own: `user_id = auth.uid()`
- UPDATE own: `user_id = auth.uid()` (USING + WITH CHECK)

## PostgREST Schema Cache (RESOLVIDO)
- Restart do projeto forçou reload
- `select("*")` agora retorna `blocked_carriers` corretamente em fresh fetch
- Confirmado: após F5, `allKeys: Array(46)` e `blocked_carriers: Array(9)`

## Edge Function me-shipping-quote
- **Deployed v48:** Tem debug log + empty guard + startsWith (nosso fix)
- **Local index.ts:** Foi REVERTIDO por linter/hook — precisa re-aplicar
- **verify_jwt:** Mudou de false para true no deploy v48

## Arquivos que precisam de fix

| Arquivo | Mudança |
|---------|---------|
| `src/hooks/product-wizard/useProductWizard.ts:79` | Query key → `['seller-profile-id', ...]` |
| `src/hooks/analytics/use-seller-analytics-adapter.ts:64` | Query key → `['seller-profile-id', ...]` |
| `src/hooks/size-tables/useSellerSizeTables.ts:40` | Query key → `['seller-profile-id', ...]` |
| `supabase/functions/me-shipping-quote/index.ts` | Allowlist + company.id filter |
| `src/pages/seller/settings/ShippingSettings.tsx` | Remover console.logs de debug |

## Próximos passos

1. **Fix cache pollution** — mudar query keys dos 3 hooks (fix imediato, frontend)
2. **Descobrir ME company IDs** — log temporário na edge function
3. **Implementar allowlist por company.id** — edge function
4. **Atualizar CARRIERS no frontend** — incluir `meCompanyId` em cada carrier
5. **Remover logs de debug** — ShippingSettings.tsx
6. **Re-deploy edge function** — com fix correto

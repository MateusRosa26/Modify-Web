# Address Fields Fix — Melhor Envio Labels Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Etiqueta do Melhor Envio passa a sair com número, complemento e bairro corretos (sem "NUMERO" como placeholder) para pedidos novos, sem corromper endereços já cadastrados nem etiquetas já compradas.

**Architecture:**
1. Schema: adicionar colunas `number` e `neighborhood` em `addresses` e `seller_addresses` (NULL-able). Endereços antigos coexistem com `street_address` ainda contendo número concatenado.
2. Forms (user e seller): coletar campos separados (rua, número, complemento, bairro), com `city` como texto livre (sem `<select>` hardcoded). State (UF) continua select.
3. Edge function `me-shipping-purchase`: envia `from`/`to` com `number`, `complement`, `district` populados das colunas; quando colunas estão NULL (endereço legado), usa parser de fallback que separa "Rua X, 123" em rua + número; em última hipótese, manda `"S/N"` em `number` (NUNCA `""`, que causa o placeholder "NUMERO").
4. Banner: avisa user/seller quando o endereço default não tem `number` ou `neighborhood`, sugerindo edição. Nada quebra antes da edição — só a etiqueta vai com fallback.
5. Zero backfill: nenhuma alteração automática em dados existentes.

**Tech Stack:** React 19 + TypeScript + Vite, Supabase Postgres + Edge Functions (Deno), Vitest + React Testing Library.

**Pre-existing context (já validado):**
- Schema atual de `addresses` (23 rows) e `seller_addresses` (9 rows) no remoto: confirmado via MCP que **não** tem `number` nem `neighborhood`. Última migration aplicada: `20260414000001`. Migration órfã `20260417000000_add_neighborhood_to_addresses.sql` foi removida do repo nesta branch (era tentativa anterior incompleta; substituída pela migration desta task).
- `me-shipping-purchase/index.ts:1031-1056` envia `number: ''` literalmente, causando "NUMERO" na etiqueta.
- `UserAddressForm.tsx` usa `<select>` de cidades com lista hardcoded (~250 cidades) — apaga `city` quando UF muda e cidade não está na lista.
- `PersonalDataSettings.tsx:314` concatena `street + number` antes de salvar, perdendo separação.
- `use-seller-personal-data.ts:231,290` envia `neighborhood` em coluna inexistente. **Não é falha silenciosa**: o código tem `throw addressError` (linha 249) e `throw sellerAddrError` (linha 317), então qualquer seller que tente salvar dados pessoais com endereço HOJE recebe erro real (`column "neighborhood" does not exist`). Isso eleva a urgência da Task 1 (migration) — ela sozinha já desbloqueia um bug crítico que afeta 100% dos sellers ao editar endereço.
- `me-shipping-quote/index.ts:223,237` só seleciona `id, postal_code, address_type, street_address, city, state` — cotação não usa número/bairro, então NÃO precisa ser tocada por este plano.

**Out of scope:**
- Reimpressão/cancelamento de etiquetas já compradas no ME.
- Backfill automático de dados antigos.
- Validação semântica de número (aceita "S/N", "123", "100A", etc).

---

## File Structure

| Arquivo | Responsabilidade | Ação |
|---|---|---|
| `supabase/migrations/20260511000000_add_address_split_fields.sql` | DDL adicionando `number`, `neighborhood` nas duas tabelas | **Create** |
| `src/utils/address-parser.ts` | Util puro: parser de string legada → {street, number, complement} | **Create** |
| `src/utils/__tests__/address-parser.test.ts` | Tests do parser | **Create** |
| `src/utils/address-validation.ts` | Remover lista hardcoded de cidades; manter UF + helpers de CEP/format | **Modify** |
| `src/hooks/user/use-user-addresses.ts` | Adicionar `number`, `neighborhood` ao tipo e payload | **Modify** |
| `src/hooks/seller/use-seller-personal-data.ts` | Persistir `number`/`neighborhood` separados; remover concatenação | **Modify** |
| `src/pages/user/addresses/UserAddressForm.tsx` | Campos separados (rua/número/complemento/bairro); city = texto | **Modify** |
| `src/pages/user/addresses/UserAddresses.tsx` | Renderizar `AddressIncompleteBanner` quando aplicável | **Modify** |
| `src/pages/seller/settings/PersonalDataSettings.tsx` | Parar de concatenar/splitar; bind direto; banner inline | **Modify** |
| `src/pages/auth/seller/signup-v2/SignupV2Page.tsx` | Coletar `numero`/`complemento`/`bairro` separadamente, enviar à edge | **Modify** |
| `supabase/functions/create-seller-user/index.ts` | Receber campos separados, gravar em colunas dedicadas | **Modify** |
| `supabase/functions/me-shipping-purchase/index.ts` | Ler colunas + fallback parser + `"S/N"` final | **Modify** |
| `src/components/address/AddressIncompleteBanner.tsx` | Componente de banner | **Create** |
| `src/components/address/AddressIncompleteBanner.module.css` | Styles do banner | **Create** |
| `src/pages/user/addresses/__tests__/UserAddressForm.save.test.tsx` | Testar que save envia payload correto com campos separados | **Create** |
| `src/hooks/seller/__tests__/use-seller-personal-data.address.test.ts` | Testar que update persiste campos separados | **Create** |

---

## Task 1: Migration — Add `number` and `neighborhood` columns

**Files:**
- Create: `supabase/migrations/20260511000000_add_address_split_fields.sql`

- [ ] **Step 1.1: Criar arquivo de migration**

```sql
-- Adiciona colunas para separar número (predial) e bairro nos endereços.
-- O número fica em coluna própria (em vez de concatenado em street_address)
-- e o bairro passa a existir (não existia em produção, apesar de coletado no form do seller).
-- A migration órfã 20260417000000 (que adicionava só neighborhood) foi removida do repo
-- nesta branch — esta migration consolida tudo. Mantém IF NOT EXISTS por idempotência.

ALTER TABLE public.addresses
  ADD COLUMN IF NOT EXISTS number VARCHAR(30),
  ADD COLUMN IF NOT EXISTS neighborhood VARCHAR(120);

ALTER TABLE public.seller_addresses
  ADD COLUMN IF NOT EXISTS number VARCHAR(30),
  ADD COLUMN IF NOT EXISTS neighborhood VARCHAR(120);

COMMENT ON COLUMN public.addresses.number IS 'Número predial separado de street_address. Endereços antigos podem ter o número embutido em street_address e este campo NULL — código consumidor deve fazer fallback.';
COMMENT ON COLUMN public.addresses.neighborhood IS 'Bairro. NULL para endereços antigos que não coletavam este campo.';
COMMENT ON COLUMN public.seller_addresses.number IS 'Número predial separado de street_address. Endereços antigos podem ter o número embutido em street_address e este campo NULL — código consumidor deve fazer fallback.';
COMMENT ON COLUMN public.seller_addresses.neighborhood IS 'Bairro. NULL para endereços antigos que não coletavam este campo.';
```

- [ ] **Step 1.2: Aplicar migration no remoto via MCP `apply_migration`**

**IMPORTANTE:** usar `mcp__supabase__apply_migration` (não `execute_sql` ou curl `/database/query` direto). Apenas `apply_migration` registra a versão na tabela `supabase_migrations.schema_migrations`, evitando drift quando alguém rodar `supabase db pull` no futuro.

```
Tool call (Claude Code):
  name: mcp__supabase__apply_migration
  project_id: ubbihsxoyvkprmtaqile
  name: add_address_split_fields
  query: <conteúdo de supabase/migrations/20260511000000_add_address_split_fields.sql>
```

Expected: response com `version` registrada, sem erro.

**Fallback (apenas se MCP indisponível):** Management API com `SUPABASE_ACCESS_TOKEN` — endpoint `/v1/projects/{id}/database/migrations` (POST), NÃO o `/database/query`. Este último executa o SQL mas não registra na schema_migrations.

```bash
curl -X POST "https://api.supabase.com/v1/projects/ubbihsxoyvkprmtaqile/database/migrations" \
  -H "Authorization: Bearer $SUPABASE_ACCESS_TOKEN" \
  -H "Content-Type: application/json" \
  -d "$(jq -Rs --arg name 'add_address_split_fields' '{name: $name, query: .}' supabase/migrations/20260511000000_add_address_split_fields.sql)"
```

- [ ] **Step 1.3: Verificar colunas existem**

```bash
curl -X POST "https://api.supabase.com/v1/projects/ubbihsxoyvkprmtaqile/database/query" \
  -H "Authorization: Bearer $SUPABASE_ACCESS_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"query": "SELECT column_name FROM information_schema.columns WHERE table_schema='\''public'\'' AND table_name IN ('\''addresses'\'','\''seller_addresses'\'') AND column_name IN ('\''number'\'','\''neighborhood'\'') ORDER BY table_name, column_name;"}'
```

Expected: 4 rows (number+neighborhood em addresses e seller_addresses).

- [ ] **Step 1.4: Commit (inclui remoção da migration órfã)**

```bash
git add supabase/migrations/20260511000000_add_address_split_fields.sql
git rm supabase/migrations/20260417000000_add_neighborhood_to_addresses.sql 2>/dev/null || true
git commit -m "feat(db): add number and neighborhood columns to address tables

Cria colunas number e neighborhood em addresses e seller_addresses para
suportar separação correta dos campos antes de enviar ao Melhor Envio.

Colunas são NULL-able — endereços antigos com número embutido em
street_address continuam funcionando via parser de fallback no consumidor.

Remove migration órfã 20260417000000 (tentativa anterior incompleta que
nunca foi aplicada em produção — consolidada nesta migration)."
```

---

## Task 2: Parser legacy util (TDD)

**Files:**
- Create: `src/utils/address-parser.ts`
- Create: `src/utils/__tests__/address-parser.test.ts`

- [ ] **Step 2.1: Escrever testes failing**

```ts
// src/utils/__tests__/address-parser.test.ts
import { describe, it, expect } from 'vitest';
import { parseLegacyStreetAddress } from '../address-parser';

describe('parseLegacyStreetAddress', () => {
  it('separa "Rua X, 123" em rua e número', () => {
    expect(parseLegacyStreetAddress('Rua das Flores, 123')).toEqual({
      street: 'Rua das Flores',
      number: '123',
    });
  });

  it('aceita número alfanumérico (100A, 123-B)', () => {
    expect(parseLegacyStreetAddress('Av. Paulista, 1500A')).toEqual({
      street: 'Av. Paulista',
      number: '1500A',
    });
  });

  it('quando há 3+ partes, mantém número na 2ª e ignora resto (complemento já vive em address_line_2)', () => {
    expect(parseLegacyStreetAddress('Rua X, 100, Apto 5')).toEqual({
      street: 'Rua X',
      number: '100',
    });
  });

  it('retorna street sem mudança e number vazio quando não há vírgula', () => {
    expect(parseLegacyStreetAddress('Praça da Sé')).toEqual({
      street: 'Praça da Sé',
      number: '',
    });
  });

  it('lida com espaços extras em volta da vírgula', () => {
    expect(parseLegacyStreetAddress('Rua Y  ,   42  ')).toEqual({
      street: 'Rua Y',
      number: '42',
    });
  });

  it('retorna ambos vazios para input vazio/nullish', () => {
    expect(parseLegacyStreetAddress('')).toEqual({ street: '', number: '' });
    expect(parseLegacyStreetAddress(null)).toEqual({ street: '', number: '' });
    expect(parseLegacyStreetAddress(undefined)).toEqual({ street: '', number: '' });
  });

  it('quando 2ª parte não parece número (sem dígito), trata tudo como street', () => {
    expect(parseLegacyStreetAddress('Rua das Couves, Centro')).toEqual({
      street: 'Rua das Couves, Centro',
      number: '',
    });
  });

  it('quando 2ª parte tem dígito + texto, considera número (ex: "Lote 5")', () => {
    expect(parseLegacyStreetAddress('Quadra 3, Lote 5')).toEqual({
      street: 'Quadra 3',
      number: 'Lote 5',
    });
  });
});

describe('resolveAddressNumber', () => {
  it('prefere coluna number quando preenchida', async () => {
    const { resolveAddressNumber } = await import('../address-parser');
    expect(resolveAddressNumber({ number: '42', street_address: 'Rua X, 99' })).toBe('42');
  });

  it('usa parser quando number é null e street_address tem vírgula', async () => {
    const { resolveAddressNumber } = await import('../address-parser');
    expect(resolveAddressNumber({ number: null, street_address: 'Rua X, 99' })).toBe('99');
  });

  it('retorna "S/N" como último recurso (evita placeholder NUMERO do ME)', async () => {
    const { resolveAddressNumber } = await import('../address-parser');
    expect(resolveAddressNumber({ number: null, street_address: 'Praça da Sé' })).toBe('S/N');
    expect(resolveAddressNumber({ number: '', street_address: '' })).toBe('S/N');
  });
});
```

- [ ] **Step 2.2: Rodar para confirmar falha**

```bash
npx vitest run src/utils/__tests__/address-parser.test.ts
```

Expected: FAIL — module not found.

- [ ] **Step 2.3: Implementar `address-parser.ts`**

```ts
// src/utils/address-parser.ts
/**
 * Parser e helpers para endereços legados onde rua + número estão concatenados
 * em street_address (formato "Rua X, 123" ou "Rua X, 123, Apto 5").
 *
 * Usado:
 * - No load do form (separar campos para exibir)
 * - Na edge function me-shipping-purchase (montar payload para ME)
 *
 * NUNCA retorna string vazia em `number` quando há fallback possível —
 * o Melhor Envio imprime "NUMERO" como placeholder quando recebe vazio.
 */

export interface ParsedStreet {
  street: string;
  number: string;
}

/** Heurística: trata 2ª parte como número se contém ao menos um dígito. */
function looksLikeNumber(part: string): boolean {
  return /\d/.test(part);
}

export function parseLegacyStreetAddress(
  raw: string | null | undefined
): ParsedStreet {
  if (!raw) return { street: '', number: '' };

  const parts = raw
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);

  if (parts.length === 0) return { street: '', number: '' };
  if (parts.length === 1) return { street: parts[0], number: '' };

  const secondPart = parts[1];
  if (!looksLikeNumber(secondPart)) {
    // 2ª parte não parece número (ex: "Rua das Couves, Centro") — mantém junto
    return { street: parts.join(', '), number: '' };
  }

  return { street: parts[0], number: secondPart };
}

interface AddressRowMinimal {
  number?: string | null;
  street_address?: string | null;
}

/** Retorna o melhor número possível para enviar ao Melhor Envio (nunca vazio). */
export function resolveAddressNumber(row: AddressRowMinimal): string {
  const direct = (row.number || '').trim();
  if (direct) return direct;

  const parsed = parseLegacyStreetAddress(row.street_address);
  if (parsed.number) return parsed.number;

  return 'S/N';
}

/** Retorna o melhor street_address possível (sem o número, se este pôde ser extraído). */
export function resolveStreetAddress(row: AddressRowMinimal): string {
  const direct = (row.number || '').trim();
  if (direct) return (row.street_address || '').trim();

  const parsed = parseLegacyStreetAddress(row.street_address);
  return parsed.street;
}
```

- [ ] **Step 2.4: Rodar tests, confirmar PASS**

```bash
npx vitest run src/utils/__tests__/address-parser.test.ts
```

Expected: PASS (todos os ~10 testes).

- [ ] **Step 2.5: Commit**

```bash
git add src/utils/address-parser.ts src/utils/__tests__/address-parser.test.ts
git commit -m "feat(address): add legacy street_address parser with fallback to S/N

Util puro para separar 'Rua X, 123' em campos quando endereço é antigo
(coluna number ainda NULL). Garante que ao enviar para Melhor Envio,
number nunca vai vazio — usa 'S/N' como último recurso para evitar
o placeholder 'NUMERO' impresso pelo ME."
```

---

## Task 3: Edge function `me-shipping-purchase` — ler campos separados

**Files:**
- Modify: `supabase/functions/me-shipping-purchase/index.ts` (linhas ~552-577, ~700-714, ~1018-1095)

- [ ] **Step 3.1: Estender SELECT do seller address**

Localizar (linha ~554):

```ts
const { data: sellerAddressData } = await supabaseAdmin
  .from('seller_addresses')
  .select('street_address, city, state, postal_code')
```

Substituir por:

```ts
const { data: sellerAddressData } = await supabaseAdmin
  .from('seller_addresses')
  .select('street_address, address_line_2, number, neighborhood, city, state, postal_code')
```

Localizar (linha ~566):

```ts
const { data: sellerUserAddress } = await supabaseAdmin
  .from('addresses')
  .select('street_address, city, state, postal_code')
```

Substituir por:

```ts
const { data: sellerUserAddress } = await supabaseAdmin
  .from('addresses')
  .select('street_address, address_line_2, number, neighborhood, city, state, postal_code')
```

- [ ] **Step 3.2: Estender tipagem do `sellerAddress`**

Localizar (linha ~544):

```ts
let sellerOriginAddress: {
  street_address: string
  city: string
  state: string
  postal_code?: string
} | null = null
```

Substituir por:

```ts
let sellerOriginAddress: {
  street_address: string
  address_line_2?: string | null
  number?: string | null
  neighborhood?: string | null
  city: string
  state: string
  postal_code?: string
} | null = null
```

E o cast posterior (linha ~603):

```ts
const sellerAddress = sellerOriginAddress as {
  street_address: string
  address_line_2?: string | null
  number?: string | null
  neighborhood?: string | null
  city: string
  state: string
  postal_code?: string
}
```

- [ ] **Step 3.3: Estender tipagem do `destinationAddress`**

Localizar (linha ~702):

```ts
const destinationAddress = toAddress as {
  id: string
  user_id: string
  street_address: string | null
  address_line_2: string | null
  city: string
  state: string
  postal_code: string
  country: string | null
  recipient_name: string | null
  [key: string]: any
}
```

Substituir por:

```ts
const destinationAddress = toAddress as {
  id: string
  user_id: string
  street_address: string | null
  address_line_2: string | null
  number: string | null
  neighborhood: string | null
  city: string
  state: string
  postal_code: string
  country: string | null
  recipient_name: string | null
  [key: string]: any
}
```

- [ ] **Step 3.4: Inline parser helper na edge function**

Adicionar no topo da edge function (após CORS helpers, antes de `Deno.serve`):

```ts
// Parser para endereços legados onde rua+número estão concatenados em street_address.
// IMPORTANTE: ME imprime "NUMERO" como placeholder se receber number vazio — sempre
// preferimos "S/N" como fallback final.
function looksLikeNumber(part: string): boolean {
  return /\d/.test(part)
}

function parseLegacyStreetAddress(raw: string | null | undefined): { street: string; number: string } {
  if (!raw) return { street: '', number: '' }
  const parts = raw.split(',').map(p => p.trim()).filter(Boolean)
  if (parts.length === 0) return { street: '', number: '' }
  if (parts.length === 1) return { street: parts[0], number: '' }
  if (!looksLikeNumber(parts[1])) {
    return { street: parts.join(', '), number: '' }
  }
  return { street: parts[0], number: parts[1] }
}

interface AddressRowMinimal {
  number?: string | null
  street_address?: string | null
}

function resolveAddressNumber(row: AddressRowMinimal): string {
  const direct = (row.number || '').trim()
  if (direct) return direct
  const parsed = parseLegacyStreetAddress(row.street_address)
  if (parsed.number) return parsed.number
  return 'S/N'
}

function resolveStreetAddress(row: AddressRowMinimal): string {
  const direct = (row.number || '').trim()
  if (direct) return (row.street_address || '').trim()
  const parsed = parseLegacyStreetAddress(row.street_address)
  return parsed.street
}
```

- [ ] **Step 3.5: Substituir bloco `from` no payload**

Localizar (linha ~1020-1039):

```ts
from: {
  name: sellerProfile.brand_name || 'Modify Marketplace',
  phone: (sellerPhone || '').replace(/\D/g, '') || '11999999999',
  email: sellerEmail || 'contato@modifybr.com.br',
  document: sellerCPF || '',
  company_document: finalSellerCNPJ,
  state_register: sellerProfile?.inscricao_estadual_municipal || null,
  economic_activity_code: null,
  address: sellerAddress.street_address || '',
  complement: '',
  number: '',
  district: '',
  city: sellerAddress.city || '',
  state_abbr: sellerAddress.state || '',
  postal_code: cepOrigin
},
```

Substituir por:

```ts
from: {
  name: sellerProfile.brand_name || 'Modify Marketplace',
  phone: (sellerPhone || '').replace(/\D/g, '') || '11999999999',
  email: sellerEmail || 'contato@modifybr.com.br',
  document: sellerCPF || '',
  company_document: finalSellerCNPJ,
  state_register: sellerProfile?.inscricao_estadual_municipal || null,
  economic_activity_code: null,
  address: resolveStreetAddress(sellerAddress) || sellerAddress.street_address || '',
  complement: sellerAddress.address_line_2 || '',
  number: resolveAddressNumber(sellerAddress),
  district: sellerAddress.neighborhood || '',
  city: sellerAddress.city || '',
  state_abbr: sellerAddress.state || '',
  postal_code: cepOrigin
},
```

- [ ] **Step 3.6: Substituir bloco `to` no payload**

Localizar (linha ~1041-1057):

```ts
to: {
  name: destinationAddress.recipient_name || `${customerData.first_name || ''} ${customerData.last_name || ''}`.trim() || 'Destinatário',
  phone: phoneDestino,
  email: customerData.email || 'cliente@modifybr.com.br',
  document: cpfDestino,
  company_document: null,
  state_register: null,
  address: destinationAddress.street_address || '',
  complement: destinationAddress.address_line_2 || '',
  number: '',
  district: '',
  city: destinationAddress.city || '',
  state_abbr: destinationAddress.state || '',
  country_id: finalCountryId,
  postal_code: cepDestino
},
```

Substituir por:

```ts
to: {
  name: destinationAddress.recipient_name || `${customerData.first_name || ''} ${customerData.last_name || ''}`.trim() || 'Destinatário',
  phone: phoneDestino,
  email: customerData.email || 'cliente@modifybr.com.br',
  document: cpfDestino,
  company_document: null,
  state_register: null,
  address: resolveStreetAddress(destinationAddress) || destinationAddress.street_address || '',
  complement: destinationAddress.address_line_2 || '',
  number: resolveAddressNumber(destinationAddress),
  district: destinationAddress.neighborhood || '',
  city: destinationAddress.city || '',
  state_abbr: destinationAddress.state || '',
  country_id: finalCountryId,
  postal_code: cepDestino
},
```

- [ ] **Step 3.7: Deploy edge function**

```bash
# Via MCP supabase tool: deploy_edge_function com slug me-shipping-purchase
# Ou via Management API (já documentado em memory: reference_supabase_edge_function_deploy):
curl -X POST "https://api.supabase.com/v1/projects/ubbihsxoyvkprmtaqile/functions/deploy" \
  -H "Authorization: Bearer $SUPABASE_ACCESS_TOKEN" \
  -F "slug=me-shipping-purchase" \
  -F "name=me-shipping-purchase" \
  -F "entrypoint_path=index.ts" \
  -F "file=@supabase/functions/me-shipping-purchase/index.ts"
```

Expected: HTTP 200, função atualizada.

- [ ] **Step 3.8: Smoke test com order existente em sandbox**

Manual: usar painel admin para selecionar um pedido pago, disparar compra de etiqueta, verificar nos logs que payload do carrinho mostra `number`, `district`, `complement` preenchidos.

```bash
# Ver logs em tempo real:
# Via MCP: mcp__supabase__get_logs service=edge-function
```

Expected nos logs: `Payload:` mostra `number: "123"` (ou "S/N"), `district: "Bairro X"` em vez de strings vazias.

- [ ] **Step 3.9: Commit**

```bash
git add supabase/functions/me-shipping-purchase/index.ts
git commit -m "fix(me-shipping): send number, complement, district from address columns

A edge function passa a ler number/neighborhood/address_line_2 das tabelas
de endereço e enviar separadamente no payload do carrinho do Melhor Envio.

Endereços legados (number IS NULL) caem em parser que separa 'Rua X, 123'.
Último fallback: 'S/N' (nunca string vazia, que faz ME imprimir 'NUMERO').

Resolve: etiqueta com 'NUMERO' impresso e número/complemento confundidos."
```

---

## Task 4: Atualizar tipos e hook `useUserAddresses`

**Files:**
- Modify: `src/hooks/user/use-user-addresses.ts`

- [ ] **Step 4.1: Estender interfaces**

Localizar `UserAddress` interface (linha ~5):

```ts
export interface UserAddress {
  id: string;
  user_id: string;
  address_type: "HOME" | "WORK" | "BILLING" | "SHIPPING" | "OTHER";
  label: string | null;
  street_address: string;
  address_line_2: string | null;
  city: string;
  state: string;
  postal_code: string;
  country: string;
  is_default: boolean;
  is_active: boolean;
  recipient_name: string | null;
  latitude: number | null;
  longitude: number | null;
  created_at: string;
  updated_at: string;
}
```

Substituir por:

```ts
export interface UserAddress {
  id: string;
  user_id: string;
  address_type: "HOME" | "WORK" | "BILLING" | "SHIPPING" | "OTHER";
  label: string | null;
  street_address: string;
  address_line_2: string | null;
  number: string | null;
  neighborhood: string | null;
  city: string;
  state: string;
  postal_code: string;
  country: string;
  is_default: boolean;
  is_active: boolean;
  recipient_name: string | null;
  latitude: number | null;
  longitude: number | null;
  created_at: string;
  updated_at: string;
}
```

Localizar `CreateAddressData`:

```ts
export interface CreateAddressData {
  label: string;
  street_address: string;
  address_line_2?: string;
  city: string;
  state: string;
  postal_code: string;
  country?: string;
  recipient_name?: string;
  is_default?: boolean;
  address_type?: "HOME" | "WORK" | "BILLING" | "SHIPPING" | "OTHER";
}
```

Substituir por:

```ts
export interface CreateAddressData {
  label: string;
  street_address: string;
  address_line_2?: string;
  number?: string;
  neighborhood?: string;
  city: string;
  state: string;
  postal_code: string;
  country?: string;
  recipient_name?: string;
  is_default?: boolean;
  address_type?: "HOME" | "WORK" | "BILLING" | "SHIPPING" | "OTHER";
}
```

- [ ] **Step 4.2: Incluir novos campos no INSERT do createAddress**

Localizar o objeto passado para `.insert([...])` (linha ~89):

```ts
.insert([
  {
    user_id: user.id,
    label: addressData.label,
    street_address: addressData.street_address,
    address_line_2: addressData.address_line_2 || null,
    city: addressData.city,
    state: addressData.state,
    postal_code: addressData.postal_code,
    country: addressData.country || "Brasil",
    recipient_name: addressData.recipient_name || null,
    is_default: addressData.is_default || false,
    is_active: true,
    address_type: addressData.address_type || "HOME",
  },
])
```

Substituir por:

```ts
.insert([
  {
    user_id: user.id,
    label: addressData.label,
    street_address: addressData.street_address,
    address_line_2: addressData.address_line_2 || null,
    number: addressData.number || null,
    neighborhood: addressData.neighborhood || null,
    city: addressData.city,
    state: addressData.state,
    postal_code: addressData.postal_code,
    country: addressData.country || "Brasil",
    recipient_name: addressData.recipient_name || null,
    is_default: addressData.is_default || false,
    is_active: true,
    address_type: addressData.address_type || "HOME",
  },
])
```

(O `updateAddress` já usa spread `...updateData`, então os novos campos passam automaticamente.)

- [ ] **Step 4.3: Verificar typecheck**

```bash
npx tsc --noEmit
```

Expected: 0 erros.

- [ ] **Step 4.4: Commit**

```bash
git add src/hooks/user/use-user-addresses.ts
git commit -m "feat(addresses): expose number and neighborhood in UserAddress hook"
```

---

## Task 5: `UserAddressForm` — campos separados + cidade como texto

**Files:**
- Modify: `src/pages/user/addresses/UserAddressForm.tsx`
- Modify: `src/utils/address-validation.ts` (não remover ainda, apenas adicionar export que continua compat)

- [ ] **Step 5.1: Adicionar helper de city autocomplete em `address-validation.ts`**

Manter `CITIES_BY_STATE` e `getCitiesByState` (outros lugares podem usar — vamos manter). Apenas garantir que o form não dependa delas como única fonte.

Não modificar nada agora — só consumir diferente no form.

- [ ] **Step 5.2: Reescrever `formData` state em `UserAddressForm.tsx`**

Localizar (linha 16-26):

```ts
const [formData, setFormData] = useState({
  label: '',
  street_address: '',
  address_line_2: '',
  city: '',
  state: '',
  postal_code: '',
  country: 'Brasil',
  recipient_name: '',
  is_default: false,
});
```

Substituir por:

```ts
const [formData, setFormData] = useState({
  label: '',
  street_address: '',
  number: '',
  address_line_2: '',
  neighborhood: '',
  city: '',
  state: '',
  postal_code: '',
  country: 'Brasil',
  recipient_name: '',
  is_default: false,
});
```

- [ ] **Step 5.3: Atualizar load de `existingAddress` (com fallback parser)**

Adicionar import no topo:

```ts
import { parseLegacyStreetAddress } from '@utils/address-parser';
```

Localizar `useEffect` que carrega `existingAddress` (linhas 42-69) e substituir o setFormData:

```ts
useEffect(() => {
  if (existingAddress) {
    const formattedCEP = formatCEP(existingAddress.postal_code);

    // Backcompat: se o registro veio sem `number`/`neighborhood` (NULL nas colunas),
    // tentar extrair número de street_address legado para popular o form.
    const legacyNumber = existingAddress.number ?? '';
    const legacyNeighborhood = existingAddress.neighborhood ?? '';
    let displayStreet = existingAddress.street_address;
    let displayNumber = legacyNumber;
    if (!legacyNumber) {
      const parsed = parseLegacyStreetAddress(existingAddress.street_address);
      displayStreet = parsed.street || existingAddress.street_address;
      displayNumber = parsed.number;
    }

    setFormData({
      label: existingAddress.label || '',
      street_address: displayStreet,
      number: displayNumber,
      address_line_2: existingAddress.address_line_2 || '',
      neighborhood: legacyNeighborhood,
      city: existingAddress.city,
      state: existingAddress.state,
      postal_code: formattedCEP,
      country: existingAddress.country,
      recipient_name: existingAddress.recipient_name || '',
      is_default: existingAddress.is_default,
    });
    const cleanCEP = existingAddress.postal_code.replace(/\D/g, '');
    if (cleanCEP.length === 8) {
      lastFetchedCEP.current = cleanCEP;
    }
    isInitialLoad.current = false;
  } else {
    setTimeout(() => {
      isInitialLoad.current = false;
    }, 1000);
  }
}, [existingAddress]);
```

- [ ] **Step 5.4: Remover dependência de `availableCities` / `getCitiesByState`**

Localizar e remover o useEffect (linhas 71-80):

```ts
useEffect(() => {
  if (formData.state) {
    setAvailableCities(getCitiesByState(formData.state));
    if (formData.city && !getCitiesByState(formData.state).includes(formData.city)) {
      setFormData(prev => ({ ...prev, city: '' }));
    }
  } else {
    setAvailableCities([]);
  }
}, [formData.state]);
```

Substituir por:

```ts
// Cidade é texto livre (autopreenchido pelo CEP). UF continua select.
// Lista hardcoded de cidades foi removida porque cobria menos de 5% dos CEPs BR
// e zerava a cidade quando o CEP retornava cidade fora da lista.
```

Remover também o `useState` (linha 29):

```ts
const [availableCities, setAvailableCities] = useState<string[]>([]);
```

E remover o import `getCitiesByState` de `BRAZILIAN_STATES, getCitiesByState, fetchAddressByCEP` (linha 4):

```ts
import { BRAZILIAN_STATES, fetchAddressByCEP } from '@utils/address-validation';
```

Também remover do bloco load (Step 5.3 já deixou sem isso) e do bloco fetchCEP (Step 5.5).

- [ ] **Step 5.5: Atualizar `handleCEPBlur` e fetch automático para popular bairro**

Localizar o handler `handleCEPBlur` (linhas 82-135) e ajustar o `setFormData` interno:

```ts
setFormData(prev => ({
  ...prev,
  street_address: addressData.logradouro || prev.street_address,
  neighborhood: addressData.bairro || prev.neighborhood,
  city: addressData.localidade || prev.city,
  state: addressData.uf || prev.state,
  postal_code: formatCEP(addressData.cep || prev.postal_code),
}));
```

Remover qualquer chamada a `setAvailableCities(...)` nesse handler.

Repetir a mesma mudança no `useEffect` debounced de fetch automático (linhas 137-197) — ajustar setFormData e remover setAvailableCities.

- [ ] **Step 5.6: Estender `validateForm`**

Localizar (linhas 234-259):

```ts
const validateForm = (): boolean => {
  const newErrors: Record<string, string> = {};

  if (!formData.label.trim()) {
    newErrors.label = 'Nome do endereço é obrigatório';
  }

  if (!formData.street_address.trim()) {
    newErrors.street_address = 'Endereço é obrigatório';
  }

  if (!formData.city.trim()) {
    newErrors.city = 'Cidade é obrigatória';
  }

  if (!formData.state) {
    newErrors.state = 'Estado é obrigatório';
  }

  if (!formData.postal_code || formData.postal_code.replace(/\D/g, '').length !== 8) {
    newErrors.postal_code = 'CEP inválido';
  }

  setErrors(newErrors);
  return Object.keys(newErrors).length === 0;
};
```

Substituir por:

```ts
const validateForm = (): boolean => {
  const newErrors: Record<string, string> = {};

  if (!formData.label.trim()) {
    newErrors.label = 'Nome do endereço é obrigatório';
  }

  if (!formData.street_address.trim()) {
    newErrors.street_address = 'Rua é obrigatória';
  }

  if (!formData.number.trim()) {
    newErrors.number = 'Número é obrigatório';
  }

  if (!formData.neighborhood.trim()) {
    newErrors.neighborhood = 'Bairro é obrigatório';
  }

  if (!formData.city.trim()) {
    newErrors.city = 'Cidade é obrigatória';
  }

  if (!formData.state) {
    newErrors.state = 'Estado é obrigatório';
  }

  if (!formData.postal_code || formData.postal_code.replace(/\D/g, '').length !== 8) {
    newErrors.postal_code = 'CEP inválido';
  }

  setErrors(newErrors);
  return Object.keys(newErrors).length === 0;
};
```

- [ ] **Step 5.7: Atualizar `handleSubmit` para enviar novos campos**

Localizar (linhas 275-300) e substituir os dois blocos `mutateAsync` para incluir `number` e `neighborhood`:

```ts
if (isEditing && id) {
  await updateAddress.mutateAsync({
    id,
    label: formData.label,
    street_address: formData.street_address,
    number: formData.number,
    address_line_2: formData.address_line_2 || undefined,
    neighborhood: formData.neighborhood,
    city: formData.city,
    state: formData.state,
    postal_code: cleanCEP,
    country: formData.country,
    recipient_name: formData.recipient_name || undefined,
    is_default: formData.is_default,
  });
} else {
  await createAddress.mutateAsync({
    label: formData.label,
    street_address: formData.street_address,
    number: formData.number,
    address_line_2: formData.address_line_2 || undefined,
    neighborhood: formData.neighborhood,
    city: formData.city,
    state: formData.state,
    postal_code: cleanCEP,
    country: formData.country,
    recipient_name: formData.recipient_name || undefined,
    is_default: formData.is_default,
  });
}
```

- [ ] **Step 5.8: Reescrever JSX dos campos de endereço**

Localizar o bloco "Endereço e Complemento" (linhas 384-416) e a row de "Estado e Cidade" (linhas 418-464).

Substituir TODA a sequência por:

```tsx
{/* Rua e Número */}
<div className={s['form-row']}>
  <div className="form-group">
    <label htmlFor="street_address" className="form-label">
      Rua / Logradouro <span className="required">*</span>
    </label>
    <input
      type="text"
      id="street_address"
      name="street_address"
      value={formData.street_address}
      onChange={handleChange}
      placeholder="Ex: Rua das Flores"
      className={`form-input ${errors.street_address ? s.error : ''}`}
    />
    {errors.street_address && <span className="error-message">{errors.street_address}</span>}
  </div>

  <div className="form-group">
    <label htmlFor="number" className="form-label">
      Número <span className="required">*</span>
    </label>
    <input
      type="text"
      id="number"
      name="number"
      value={formData.number}
      onChange={handleChange}
      placeholder="Ex: 123"
      className={`form-input ${errors.number ? s.error : ''}`}
    />
    {errors.number && <span className="error-message">{errors.number}</span>}
  </div>
</div>

{/* Complemento e Bairro */}
<div className={s['form-row']}>
  <div className="form-group">
    <label htmlFor="address_line_2" className="form-label">
      Complemento <span className={s.optional}>(opcional)</span>
    </label>
    <input
      type="text"
      id="address_line_2"
      name="address_line_2"
      value={formData.address_line_2}
      onChange={handleChange}
      placeholder="Apartamento, sala, andar..."
      className="form-input"
    />
  </div>

  <div className="form-group">
    <label htmlFor="neighborhood" className="form-label">
      Bairro <span className="required">*</span>
    </label>
    <input
      type="text"
      id="neighborhood"
      name="neighborhood"
      value={formData.neighborhood}
      onChange={handleChange}
      placeholder="Ex: Centro"
      className={`form-input ${errors.neighborhood ? s.error : ''}`}
    />
    {errors.neighborhood && <span className="error-message">{errors.neighborhood}</span>}
  </div>
</div>

{/* Estado e Cidade */}
<div className={s['form-row']}>
  <div className="form-group">
    <label htmlFor="state" className="form-label">
      Estado <span className="required">*</span>
    </label>
    <select
      id="state"
      name="state"
      value={formData.state}
      onChange={handleChange}
      className={`${s['form-select']} ${errors.state ? s.error : ''}`}
    >
      <option value="">Selecione o Estado</option>
      {BRAZILIAN_STATES.map((state) => (
        <option key={state.code} value={state.code}>
          {state.name}
        </option>
      ))}
    </select>
    {errors.state && <span className="error-message">{errors.state}</span>}
  </div>

  <div className="form-group">
    <label htmlFor="city" className="form-label">
      Cidade <span className="required">*</span>
    </label>
    <input
      type="text"
      id="city"
      name="city"
      value={formData.city}
      onChange={handleChange}
      placeholder="Ex: São Paulo"
      className={`form-input ${errors.city ? s.error : ''}`}
    />
    {errors.city && <span className="error-message">{errors.city}</span>}
  </div>
</div>
```

- [ ] **Step 5.9: Smoke run dev server**

```bash
npm run dev
```

Em http://localhost:8080: acessar `/minha-conta/enderecos/novo` (com usuário logado), preencher CEP válido, confirmar que rua/bairro/cidade/UF são autopreenchidos. Salvar.

Acessar um endereço existente em modo edit, verificar que rua e número aparecem separados (graças ao parser).

- [ ] **Step 5.10: Commit**

```bash
git add src/pages/user/addresses/UserAddressForm.tsx
git commit -m "feat(user-address): separate number/neighborhood fields, city as text

Form do comprador passa a ter campos dedicados para número, complemento e bairro
(antes ficavam concatenados em street_address). Cidade vira texto livre
autopreenchido pelo ViaCEP — antes era <select> com lista hardcoded que cobria
menos de 5% dos CEPs e zerava a cidade quando UF mudava.

Endereços antigos carregam corretamente via fallback do address-parser."
```

---

## Task 6: `useSellerPersonalData` — persistir campos separados

**Files:**
- Modify: `src/hooks/seller/use-seller-personal-data.ts`

- [ ] **Step 6.1: Estender tipo `SellerPersonalData.address`**

Localizar (linha 26):

```ts
address?: {
  id: string;
  street_address: string;
  address_line_2?: string;
  neighborhood?: string;
  city: string;
  state: string;
  postal_code: string;
  recipient_name?: string;
};
```

Substituir por:

```ts
address?: {
  id: string;
  street_address: string;
  address_line_2?: string;
  number?: string | null;
  neighborhood?: string | null;
  city: string;
  state: string;
  postal_code: string;
  recipient_name?: string;
};
```

- [ ] **Step 6.2: Estender `UpdatePersonalData`**

Localizar (linha 41):

```ts
export interface UpdatePersonalData {
  first_name?: string;
  last_name?: string;
  phone?: string;
  instagram_handle?: string;
  brand_name?: string;
  inscricao_estadual_municipal?: string;
  cep?: string;
  street_address?: string;
  address_line_2?: string;
  neighborhood?: string;
  city?: string;
  state?: string;
  postal_code?: string;
  recipient_name?: string;
}
```

Substituir por:

```ts
export interface UpdatePersonalData {
  first_name?: string;
  last_name?: string;
  phone?: string;
  instagram_handle?: string;
  brand_name?: string;
  inscricao_estadual_municipal?: string;
  cep?: string;
  street_address?: string;
  number?: string;
  address_line_2?: string;
  neighborhood?: string;
  city?: string;
  state?: string;
  postal_code?: string;
  recipient_name?: string;
}
```

- [ ] **Step 6.3: Mapear `number` no SELECT de `addresses`**

Localizar (linha ~111-119):

```ts
const { data: addressData } = await supabase
  .from("addresses")
  .select("*")
  .eq("user_id", user.id)
  .eq("is_default", true)
  .eq("is_active", true)
  .order("updated_at", { ascending: false })
  .limit(1)
  .maybeSingle();
```

Não precisa mudar (já é `select("*")`). Mas o mapping precisa incluir `number`:

Localizar (linha ~136-145):

```ts
address: addressData ? {
  id: addressData.id,
  street_address: addressData.street_address || "",
  address_line_2: addressData.address_line_2 || "",
  neighborhood: addressData.neighborhood || "",
  city: addressData.city || "",
  state: addressData.state || "",
  postal_code: addressData.postal_code || "",
  recipient_name: addressData.recipient_name || "",
} : undefined,
```

Substituir por:

```ts
address: addressData ? {
  id: addressData.id,
  street_address: addressData.street_address || "",
  address_line_2: addressData.address_line_2 || "",
  number: addressData.number ?? "",
  neighborhood: addressData.neighborhood ?? "",
  city: addressData.city || "",
  state: addressData.state || "",
  postal_code: addressData.postal_code || "",
  recipient_name: addressData.recipient_name || "",
} : undefined,
```

- [ ] **Step 6.4: Incluir `number` nos payloads de update de `addresses` e `seller_addresses`**

Localizar `addressPayload` (linhas ~227-239):

```ts
const addressPayload: Record<string, unknown> = {
  user_id: user.id,
  street_address: (updates.street_address ?? "").trim() || "",
  address_line_2: (updates.address_line_2 ?? "").trim() || null,
  neighborhood: (updates.neighborhood ?? "").trim() || null,
  city: (updates.city ?? "").trim() || "",
  state: (updates.state ?? "").trim().toUpperCase() || "",
  postal_code: postalCode || "",
  recipient_name: (updates.recipient_name ?? "").trim() || null,
  is_default: true,
  is_active: true,
  updated_at: new Date().toISOString(),
};
```

Substituir por:

```ts
const addressPayload: Record<string, unknown> = {
  user_id: user.id,
  street_address: (updates.street_address ?? "").trim() || "",
  number: (updates.number ?? "").trim() || null,
  address_line_2: (updates.address_line_2 ?? "").trim() || null,
  neighborhood: (updates.neighborhood ?? "").trim() || null,
  city: (updates.city ?? "").trim() || "",
  state: (updates.state ?? "").trim().toUpperCase() || "",
  postal_code: postalCode || "",
  recipient_name: (updates.recipient_name ?? "").trim() || null,
  is_default: true,
  is_active: true,
  updated_at: new Date().toISOString(),
};
```

Localizar `sellerAddressRow` (linhas ~285-299):

```ts
const sellerAddressRow = {
  seller_id: sellerProfile.id,
  address_type: "WAREHOUSE" as const,
  street_address: streetAddress,
  address_line_2: (updates.address_line_2 ?? "").trim() || null,
  neighborhood: (updates.neighborhood ?? "").trim() || null,
  city,
  state,
  postal_code: postalCode || "",
  country: "Brasil",
  recipient_name: (updates.recipient_name ?? "").trim() || null,
  is_default: true,
  is_active: true,
  updated_at: new Date().toISOString(),
};
```

Substituir por:

```ts
const sellerAddressRow = {
  seller_id: sellerProfile.id,
  address_type: "WAREHOUSE" as const,
  street_address: streetAddress,
  number: (updates.number ?? "").trim() || null,
  address_line_2: (updates.address_line_2 ?? "").trim() || null,
  neighborhood: (updates.neighborhood ?? "").trim() || null,
  city,
  state,
  postal_code: postalCode || "",
  country: "Brasil",
  recipient_name: (updates.recipient_name ?? "").trim() || null,
  is_default: true,
  is_active: true,
  updated_at: new Date().toISOString(),
};
```

- [ ] **Step 6.5: Escrever test de regressão do hook**

Criar `src/hooks/seller/__tests__/use-seller-personal-data.address.test.ts`:

```ts
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';

// Mock supabase
const mockUpdateChain = {
  eq: vi.fn().mockReturnThis(),
};
const mockSelectMaybeSingle = vi.fn();
const mockInsert = vi.fn();
const mockUpdate = vi.fn().mockReturnValue(mockUpdateChain);

vi.mock('@lib/supabase', () => ({
  supabase: {
    from: vi.fn((table: string) => ({
      select: vi.fn().mockReturnValue({
        eq: vi.fn().mockReturnValue({
          single: vi.fn().mockResolvedValue({ data: { id: 'u1' }, error: null }),
          maybeSingle: mockSelectMaybeSingle,
          order: vi.fn().mockReturnValue({
            limit: vi.fn().mockReturnValue({
              maybeSingle: mockSelectMaybeSingle,
            }),
          }),
          eq: vi.fn().mockReturnValue({
            order: vi.fn().mockReturnValue({
              limit: vi.fn().mockReturnValue({
                maybeSingle: mockSelectMaybeSingle,
              }),
            }),
            eq: vi.fn().mockReturnValue({
              order: vi.fn().mockReturnValue({
                limit: vi.fn().mockReturnValue({
                  maybeSingle: mockSelectMaybeSingle,
                }),
              }),
            }),
          }),
        }),
      }),
      update: mockUpdate,
      insert: mockInsert,
    })),
    functions: { invoke: vi.fn() },
  },
}));

vi.mock('@hooks/auth/use-auth-supabase', () => ({
  useAuthSupabase: () => ({ user: { id: 'u1', email: 't@t.com' } }),
}));

import { useSellerPersonalData } from '../use-seller-personal-data';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

describe('useSellerPersonalData address persistence', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSelectMaybeSingle.mockResolvedValue({ data: null, error: null });
    mockInsert.mockResolvedValue({ data: null, error: null });
    mockUpdateChain.eq.mockResolvedValue({ data: null, error: null });
  });

  it('persiste number e neighborhood separadamente em addresses (não concatena em street_address)', async () => {
    const { result } = renderHook(() => useSellerPersonalData(), { wrapper });

    await act(async () => {
      await result.current.updatePersonalDataAsync({
        street_address: 'Rua das Flores',
        number: '123',
        address_line_2: 'Apto 5',
        neighborhood: 'Centro',
        city: 'São Paulo',
        state: 'SP',
        postal_code: '01000000',
      });
    });

    // Encontrar a chamada de insert/update que persistiu o addressPayload
    const allInsertCalls = mockInsert.mock.calls;
    const allUpdateCalls = mockUpdate.mock.calls;
    const persistedPayloads = [...allInsertCalls.map(c => c[0]), ...allUpdateCalls.map(c => c[0])];
    const addressRow = persistedPayloads.find((p: any) => p?.street_address === 'Rua das Flores' && p?.number === '123');

    expect(addressRow).toBeTruthy();
    expect(addressRow.street_address).toBe('Rua das Flores'); // sem ", 123" concatenado
    expect(addressRow.number).toBe('123');
    expect(addressRow.neighborhood).toBe('Centro');
    expect(addressRow.address_line_2).toBe('Apto 5');
  });
});
```

- [ ] **Step 6.6: Rodar test**

```bash
npx vitest run src/hooks/seller/__tests__/use-seller-personal-data.address.test.ts
```

Expected: PASS.

- [ ] **Step 6.7: Commit**

```bash
git add src/hooks/seller/use-seller-personal-data.ts src/hooks/seller/__tests__/use-seller-personal-data.address.test.ts
git commit -m "feat(seller): persist number and neighborhood as separate columns

Hook do seller passa a gravar number, neighborhood e address_line_2
diretamente nas colunas dedicadas (em vez de concatenar em street_address).
Test cobre que payload de update tem campos separados."
```

---

## Task 7: `PersonalDataSettings` — parar de concatenar/splittar

**Files:**
- Modify: `src/pages/seller/settings/PersonalDataSettings.tsx`

- [ ] **Step 7.1: Trocar load — usar `personalData.address.number` direto**

Localizar (linhas 92-107):

```ts
if (personalData.address) {
  const postal = personalData.address.postal_code || '';
  setCep(postal.length === 8 ? `${postal.slice(0, 5)}-${postal.slice(5)}` : postal);
  const fullStreet = personalData.address.street_address || '';
  const lastComma = fullStreet.lastIndexOf(', ');
  if (lastComma > 0) {
    setStreet(fullStreet.slice(0, lastComma).trim());
    setNumber(fullStreet.slice(lastComma + 2).trim());
  } else {
    setStreet(fullStreet);
    setNumber('');
  }
  setComplement(personalData.address.address_line_2 || '');
  setNeighborhood(personalData.address.neighborhood || '');
  setCity(personalData.address.city || '');
  setState(personalData.address.state || '');
}
```

Substituir por (importar parser no topo):

```ts
// Topo do arquivo, junto aos outros imports:
import { parseLegacyStreetAddress } from '@utils/address-parser';
```

E o bloco:

```ts
if (personalData.address) {
  const postal = personalData.address.postal_code || '';
  setCep(postal.length === 8 ? `${postal.slice(0, 5)}-${postal.slice(5)}` : postal);

  // Preferir colunas number/neighborhood diretas; cair em parser apenas se NULL (endereço legado)
  const directNumber = personalData.address.number?.trim() || '';
  if (directNumber) {
    setStreet(personalData.address.street_address || '');
    setNumber(directNumber);
  } else {
    const parsed = parseLegacyStreetAddress(personalData.address.street_address);
    setStreet(parsed.street || personalData.address.street_address || '');
    setNumber(parsed.number);
  }
  setComplement(personalData.address.address_line_2 || '');
  setNeighborhood(personalData.address.neighborhood || '');
  setCity(personalData.address.city || '');
  setState(personalData.address.state || '');
}
```

- [ ] **Step 7.2: Trocar save — enviar `number` direto, sem concatenar**

Localizar `handleSaveEndereco` (linha 314):

```ts
const streetAddress = number.trim() ? `${street.trim()}, ${number.trim()}` : street.trim();
await updatePersonalDataAsync({
  cep: postalCode,
  postal_code: postalCode,
  street_address: streetAddress,
  address_line_2: complement.trim() || undefined,
  neighborhood: neighborhood.trim(),
  city: city.trim(),
  state: state.trim().toUpperCase(),
});
```

Substituir por:

```ts
await updatePersonalDataAsync({
  cep: postalCode,
  postal_code: postalCode,
  street_address: street.trim(),
  number: number.trim(),
  address_line_2: complement.trim() || undefined,
  neighborhood: neighborhood.trim(),
  city: city.trim(),
  state: state.trim().toUpperCase(),
});
```

- [ ] **Step 7.3: Smoke run dev server**

```bash
npm run dev
```

Em http://localhost:8080: acessar `/vendedor/dados-pessoais` como seller logado.
- Verificar que rua/número aparecem em campos separados (não "Rua X, 123" no campo Rua).
- Editar número, salvar, recarregar página: número persistiu separado.

- [ ] **Step 7.4: Commit**

```bash
git add src/pages/seller/settings/PersonalDataSettings.tsx
git commit -m "fix(seller-settings): persist street and number separately, no more split

PersonalDataSettings parou de concatenar 'street, number' antes de salvar
e parou de re-splitar na hora de carregar. Carrega da coluna number direto,
caindo em parser apenas para endereços legados (number IS NULL)."
```

---

## Task 8: Signup seller v2 — coletar campos separados (frontend)

**Files:**
- Modify: `src/pages/auth/seller/signup-v2/SignupV2Page.tsx`
- Modify: `src/utils/auth/safe-signup-seller-v2.ts`

- [ ] **Step 8.1: Adicionar `bairro` ao formData inicial**

Localizar o objeto inicial do useState (linha ~100-115). Já tem `endereco`, `numero`, `complemento` — adicionar `bairro: ""` antes de `cep`.

```ts
endereco: "",  // Rua/logradouro
numero: "",
complemento: "",
bairro: "",
cep: "",
cidade: "",
estado: "",
```

- [ ] **Step 8.2: Adicionar `bairro` no setFormData do fetchCEP**

Localizar (linhas ~258-266):

```ts
setFormData(prev => ({
  ...prev,
  endereco: data.logradouro || '',
  cep: data.cep,
  cidade: data.localidade,
  estado: data.uf
}));
```

Substituir por:

```ts
setFormData(prev => ({
  ...prev,
  endereco: data.logradouro || '',
  bairro: data.bairro || '',
  cep: data.cep,
  cidade: data.localidade,
  estado: data.uf
}));
```

- [ ] **Step 8.3: Remover concatenação no submit; enviar campos separados**

Localizar (linhas ~398-418):

```ts
const enderecoPartes = [formData.endereco, formData.numero];
if (formData.complemento) enderecoPartes.push(formData.complemento);
const enderecoCompleto = enderecoPartes.join(', ');

const result = await safeCreateSellerV2({
  // ...
  endereco: enderecoCompleto,
  cep: formData.cep,
  cidade: formData.cidade,
  estado: formData.estado,
  // ...
});
```

Substituir por:

```ts
const result = await safeCreateSellerV2({
  // ...
  endereco: formData.endereco,
  numero: formData.numero,
  complemento: formData.complemento || '',
  bairro: formData.bairro,
  cep: formData.cep,
  cidade: formData.cidade,
  estado: formData.estado,
  // ...
});
```

- [ ] **Step 8.4: Adicionar input para bairro no JSX**

Localizar a seção do form onde aparece "Bairro" — se não existir, adicionar logo após o campo de complemento, com mesma estrutura visual dos outros campos. Buscar pelo padrão de outro form-group com label e input no arquivo para manter consistência visual.

Exemplo de implementação (ajustar classNames para combinar com o estilo da página):

```tsx
<div className="form-group">
  <label htmlFor="bairro">
    Bairro <span className="required">*</span>
  </label>
  <input
    id="bairro"
    type="text"
    value={formData.bairro}
    onChange={(e) => handleFieldChange('bairro', e.target.value)}
    placeholder="Ex: Centro"
  />
  {errors.bairro && <span className="error-message">{errors.bairro}</span>}
</div>
```

Acrescentar validação no `validateStep` (ou função similar) que requer `formData.bairro.trim()` antes de avançar.

- [ ] **Step 8.5: Estender `SellerSignupV2Data` em `safe-signup-seller-v2.ts`**

Localizar (linha 9):

```ts
export interface SellerSignupV2Data {
  email: string
  password: string
  fullName: string
  phone: string
  cpf: string
  birthDate: string
  cnpj: string
  nomeFantasia: string
  inscricaoEstadual?: string | null
  instagram?: string | null
  endereco: string
  cep: string
  cidade: string
  estado: string
}
```

Substituir por:

```ts
export interface SellerSignupV2Data {
  email: string
  password: string
  fullName: string
  phone: string
  cpf: string
  birthDate: string
  cnpj: string
  nomeFantasia: string
  inscricaoEstadual?: string | null
  instagram?: string | null
  endereco: string // rua/logradouro
  numero: string
  complemento?: string
  bairro: string
  cep: string
  cidade: string
  estado: string
}
```

Localizar o body do invoke (linhas 43-61):

```ts
body: {
  email: data.email,
  password: data.password,
  fullName: data.fullName,
  phone: data.phone,
  cpf: data.cpf,
  birthDate: data.birthDate,
  cnpj: data.cnpj,
  nomeFantasia: data.nomeFantasia,
  inscricaoEstadual: data.inscricaoEstadual ?? null,
  instagram: data.instagram ?? null,
  endereco: data.endereco,
  cep: data.cep,
  cidade: data.cidade,
  estado: data.estado,
  // ...
}
```

Substituir por:

```ts
body: {
  email: data.email,
  password: data.password,
  fullName: data.fullName,
  phone: data.phone,
  cpf: data.cpf,
  birthDate: data.birthDate,
  cnpj: data.cnpj,
  nomeFantasia: data.nomeFantasia,
  inscricaoEstadual: data.inscricaoEstadual ?? null,
  instagram: data.instagram ?? null,
  endereco: data.endereco,
  numero: data.numero,
  complemento: data.complemento ?? '',
  bairro: data.bairro,
  cep: data.cep,
  cidade: data.cidade,
  estado: data.estado,
  // ...
}
```

- [ ] **Step 8.6: Commit**

```bash
git add src/pages/auth/seller/signup-v2/SignupV2Page.tsx src/utils/auth/safe-signup-seller-v2.ts
git commit -m "feat(seller-signup): collect number, complement, neighborhood separately

Form de signup do vendedor envia campos do endereço separados em vez de
concatenar tudo em uma string que precisa ser re-splitada no server."
```

---

## Task 9: Edge function `create-seller-user` — receber separado

**Files:**
- Modify: `supabase/functions/create-seller-user/index.ts`

- [ ] **Step 9.1: Estender o tipo do body**

Localizar a interface ou type alias do body recebido (próximo da linha 29-36). Adicionar:

```ts
interface SellerCreateBody {
  email: string
  password: string
  fullName: string
  phone: string
  cpf: string
  birthDate: string
  cnpj: string
  nomeFantasia: string
  inscricaoEstadual?: string | null
  instagram?: string | null
  endereco: string  // logradouro
  numero?: string
  complemento?: string
  bairro?: string
  cep: string
  cidade: string
  estado: string
  appUrl?: string
}
```

(Se já existir uma interface no arquivo com outro nome, atualizar essa.)

- [ ] **Step 9.2: Ler novos campos**

Localizar (linhas ~250-256):

```ts
const endereco = (body.endereco || '').trim()
// ...
const cidade = (body.cidade || '').trim()
const estado = (body.estado || '').trim().toUpperCase()
```

Adicionar logo após:

```ts
const numero = (body.numero || '').trim()
const complemento = (body.complemento || '').trim()
const bairro = (body.bairro || '').trim()
```

- [ ] **Step 9.3: Substituir o split-parser por gravação direta**

Localizar (linhas ~570-578):

```ts
const enderecoParts = endereco.split(',').map((p: string) => p.trim()).filter(Boolean)
let streetAddress = endereco
let addressLine2: string | null = null
if (enderecoParts.length >= 2) {
  streetAddress = `${enderecoParts[0]}, ${enderecoParts[1]}`
  if (enderecoParts.length > 2) {
    addressLine2 = enderecoParts.slice(2).join(', ').trim() || null
  }
}
```

Substituir por:

```ts
// Campos chegam separados do form; sem mais splits frágeis.
// Fallback: se `numero` vier vazio mas `endereco` contém "...,123", tenta split (backcompat
// para chamadas legadas que ainda mandam endereço concatenado).
let streetAddress = endereco
let extractedNumber = numero
let addressLine2: string | null = complemento || null

if (!extractedNumber && endereco.includes(',')) {
  const parts = endereco.split(',').map((p: string) => p.trim()).filter(Boolean)
  if (parts.length >= 2 && /\d/.test(parts[1])) {
    streetAddress = parts[0]
    extractedNumber = parts[1]
    if (parts.length > 2 && !addressLine2) {
      addressLine2 = parts.slice(2).join(', ').trim() || null
    }
  }
}
```

- [ ] **Step 9.4: Incluir `number` e `neighborhood` no INSERT em `seller_addresses`**

Localizar (linhas ~584-595, o objeto de insert/upsert para `seller_addresses`):

```ts
{
  // ... outros campos ...
  street_address: streetAddress,
  address_line_2: addressLine2,
  city: cidade,
  state: estado,
  // ... outros ...
}
```

Substituir por:

```ts
{
  // ... outros campos ...
  street_address: streetAddress,
  number: extractedNumber || null,
  address_line_2: addressLine2,
  neighborhood: bairro || null,
  city: cidade,
  state: estado,
  // ... outros ...
}
```

(Aplicar a mesma adição em qualquer outro INSERT da mesma função que toque `addresses`.)

- [ ] **Step 9.5: Deploy edge function**

```bash
curl -X POST "https://api.supabase.com/v1/projects/ubbihsxoyvkprmtaqile/functions/deploy" \
  -H "Authorization: Bearer $SUPABASE_ACCESS_TOKEN" \
  -F "slug=create-seller-user" \
  -F "name=create-seller-user" \
  -F "entrypoint_path=index.ts" \
  -F "file=@supabase/functions/create-seller-user/index.ts"
```

Expected: HTTP 200.

- [ ] **Step 9.6: Smoke test**

Em ambiente dev, criar uma conta seller nova via `/cadastro-vendedor-v2` com endereço completo. Após cadastro, verificar via:

```bash
curl -X POST "https://api.supabase.com/v1/projects/ubbihsxoyvkprmtaqile/database/query" \
  -H "Authorization: Bearer $SUPABASE_ACCESS_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"query": "SELECT street_address, number, neighborhood, address_line_2 FROM seller_addresses ORDER BY created_at DESC LIMIT 1;"}'
```

Expected: row mais recente tem `number` e `neighborhood` populados separadamente, `street_address` sem número concatenado.

- [ ] **Step 9.7: Commit**

```bash
git add supabase/functions/create-seller-user/index.ts
git commit -m "fix(create-seller-user): persist address fields separately

Edge function deixa de fazer split frágil do campo endereco; recebe
numero/complemento/bairro separados do form e grava em colunas dedicadas.
Mantém fallback parser para compat com chamadas legadas."
```

---

## Task 10: `AddressIncompleteBanner` component

**Files:**
- Create: `src/components/address/AddressIncompleteBanner.tsx`
- Create: `src/components/address/AddressIncompleteBanner.module.css`

- [ ] **Step 10.1: Implementar componente**

```tsx
// src/components/address/AddressIncompleteBanner.tsx
import React from 'react';
import { FiAlertTriangle } from 'react-icons/fi';
import s from './AddressIncompleteBanner.module.css';

interface AddressIncompleteBannerProps {
  /** Quando true, renderiza o banner. */
  show: boolean;
  /** Label do CTA. Default: "Editar endereço". */
  ctaLabel?: string;
  /** Callback do CTA. Se omitido, banner aparece sem botão. */
  onEdit?: () => void;
  /** Texto customizado. Default explica o problema para etiqueta. */
  message?: string;
}

const DEFAULT_MESSAGE =
  'Seu endereço está sem o número ou bairro. Atualize para que sua etiqueta de envio saia completa.';

export const AddressIncompleteBanner: React.FC<AddressIncompleteBannerProps> = ({
  show,
  ctaLabel = 'Editar endereço',
  onEdit,
  message = DEFAULT_MESSAGE,
}) => {
  if (!show) return null;

  return (
    <div className={s.banner} role="alert" aria-live="polite">
      <FiAlertTriangle className={s.icon} aria-hidden="true" />
      <span className={s.text}>{message}</span>
      {onEdit && (
        <button type="button" className={s.cta} onClick={onEdit}>
          {ctaLabel}
        </button>
      )}
    </div>
  );
};

/** Helper para decidir se um endereço precisa de revisão. */
export function isAddressIncomplete(addr: {
  number?: string | null;
  neighborhood?: string | null;
} | null | undefined): boolean {
  if (!addr) return false;
  const hasNumber = (addr.number ?? '').trim().length > 0;
  const hasNeighborhood = (addr.neighborhood ?? '').trim().length > 0;
  return !hasNumber || !hasNeighborhood;
}
```

- [ ] **Step 10.2: Styles**

```css
/* src/components/address/AddressIncompleteBanner.module.css */
.banner {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.875rem 1rem;
  margin: 1rem 0;
  background: #fff7ed;
  border: 1px solid #fdba74;
  border-radius: 8px;
  color: #7c2d12;
  font-size: 0.9rem;
}

.icon {
  flex-shrink: 0;
  color: #ea580c;
  font-size: 1.25rem;
}

.text {
  flex: 1;
}

.cta {
  flex-shrink: 0;
  padding: 0.5rem 0.875rem;
  background: #e6a57e;
  color: white;
  border: none;
  border-radius: 6px;
  font-weight: 500;
  cursor: pointer;
  transition: background 0.2s;
}

.cta:hover {
  background: #d49463;
}

@media (max-width: 540px) {
  .banner {
    flex-wrap: wrap;
  }
  .text {
    flex-basis: 100%;
  }
}
```

- [ ] **Step 10.3: Commit**

```bash
git add src/components/address/AddressIncompleteBanner.tsx src/components/address/AddressIncompleteBanner.module.css
git commit -m "feat(banner): add AddressIncompleteBanner for missing number/neighborhood"
```

---

## Task 11: Wire banner em `UserAddresses` e `PersonalDataSettings`

**Files:**
- Modify: `src/pages/user/addresses/UserAddresses.tsx`
- Modify: `src/pages/seller/settings/PersonalDataSettings.tsx`

- [ ] **Step 11.1: Wire em `UserAddresses.tsx`**

Localizar o topo do componente (próximo de onde renderiza a lista de endereços). Adicionar import:

```ts
import { AddressIncompleteBanner, isAddressIncomplete } from '@components/address/AddressIncompleteBanner';
```

E, antes da lista, renderizar o banner se o endereço default estiver incompleto:

```tsx
{(() => {
  const defaultAddr = addresses.find(a => a.is_default) ?? addresses[0];
  return (
    <AddressIncompleteBanner
      show={isAddressIncomplete(defaultAddr)}
      onEdit={() => navigate(`/minha-conta/enderecos/${defaultAddr?.id}/editar`)}
    />
  );
})()}
```

(Ajustar a rota de edit conforme a rota real do projeto — checar `src/constants/routes.ts` se necessário.)

- [ ] **Step 11.2: Wire em `PersonalDataSettings.tsx`**

Adicionar import no topo:

```ts
import { AddressIncompleteBanner, isAddressIncomplete } from '@components/address/AddressIncompleteBanner';
```

Logo antes do `<section className={s['address-section']}>` (linha ~708 antes da mudança), renderizar:

```tsx
<AddressIncompleteBanner
  show={isAddressIncomplete(personalData?.address)}
  message="Seu endereço cadastrado não tem número ou bairro separados. Atualize abaixo para que a etiqueta de envio dos seus pedidos saia completa."
/>
```

(Sem CTA — o próprio form abaixo é onde edita.)

- [ ] **Step 11.3: Smoke**

```bash
npm run dev
```

Logar como user com endereço antigo (sem `number` populado no banco) — banner aparece em `/minha-conta/enderecos`. Logar como seller com endereço antigo — banner aparece em `/vendedor/dados-pessoais`.

- [ ] **Step 11.4: Commit**

```bash
git add src/pages/user/addresses/UserAddresses.tsx src/pages/seller/settings/PersonalDataSettings.tsx
git commit -m "feat(banner): show address review prompt when number/neighborhood missing"
```

---

## Task 12: Test de regressão do form do user (snapshot do payload)

**Files:**
- Create: `src/pages/user/addresses/__tests__/UserAddressForm.save.test.tsx`

- [ ] **Step 12.1: Escrever test**

```tsx
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { UserAddressForm } from '../UserAddressForm';

const createMutate = vi.fn().mockResolvedValue({ id: 'a1' });

vi.mock('@hooks/user/use-user-addresses', () => ({
  useUserAddresses: () => ({
    addresses: [],
    isLoading: false,
    createAddress: { mutateAsync: createMutate, isPending: false },
    updateAddress: { mutateAsync: vi.fn(), isPending: false },
  }),
}));

vi.mock('@utils/address-validation', () => ({
  BRAZILIAN_STATES: [{ code: 'SP', name: 'São Paulo' }],
  fetchAddressByCEP: vi.fn().mockResolvedValue({
    cep: '01310-100',
    logradouro: 'Avenida Paulista',
    bairro: 'Bela Vista',
    localidade: 'São Paulo',
    uf: 'SP',
  }),
}));

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return (
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={['/minha-conta/enderecos/novo']}>
        <Routes>
          <Route path="/minha-conta/enderecos/novo" element={children} />
          <Route path="/minha-conta/enderecos" element={<div>lista</div>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  );
};

describe('UserAddressForm — save payload', () => {
  beforeEach(() => {
    createMutate.mockClear();
  });

  it('envia number e neighborhood como campos separados', async () => {
    const user = userEvent.setup();
    render(<UserAddressForm />, { wrapper });

    await user.type(screen.getByLabelText(/Nome/i, { selector: 'input[name="label"]' }), 'Casa');
    await user.type(screen.getByLabelText(/CEP/i), '01310-100');

    // Aguarda autopreenchimento do CEP
    await waitFor(() => {
      expect((screen.getByLabelText(/Rua \/ Logradouro/i) as HTMLInputElement).value).toBe('Avenida Paulista');
    });

    await user.type(screen.getByLabelText(/^Número/i), '1578');
    await user.type(screen.getByLabelText(/^Bairro/i), 'Bela Vista');

    // Submit
    await user.click(screen.getByRole('button', { name: /Salvar Endereço/i }));

    await waitFor(() => expect(createMutate).toHaveBeenCalledTimes(1));
    const payload = createMutate.mock.calls[0][0];

    expect(payload.street_address).toBe('Avenida Paulista');
    expect(payload.number).toBe('1578');
    expect(payload.neighborhood).toBe('Bela Vista');
    expect(payload.city).toBe('São Paulo');
    expect(payload.state).toBe('SP');
    expect(payload.postal_code).toBe('01310100');
  });
});
```

- [ ] **Step 12.2: Rodar**

```bash
npx vitest run src/pages/user/addresses/__tests__/UserAddressForm.save.test.tsx
```

Expected: PASS.

- [ ] **Step 12.3: Commit**

```bash
git add src/pages/user/addresses/__tests__/UserAddressForm.save.test.tsx
git commit -m "test(user-address): cover save payload has separate number/neighborhood"
```

---

## Task 13: Validação completa — lint + typecheck + suite + smoke E2E manual

- [ ] **Step 13.1: Lint**

```bash
npm run lint
```

Expected: 0 erros (warnings pré-existentes podem permanecer; verificar diff).

- [ ] **Step 13.2: Typecheck**

```bash
npx tsc --noEmit
```

Expected: 0 erros.

- [ ] **Step 13.3: Suite completa de testes**

```bash
npm run test
```

Expected: todos passam (incluindo os novos: `address-parser`, `use-seller-personal-data.address`, `UserAddressForm.save`).

- [ ] **Step 13.4: Smoke manual — checklist**

```bash
npm run dev
```

Em http://localhost:8080, com credenciais de teste:

| Cenário | Verificar |
|---|---|
| User novo cadastra endereço | CEP autopreenche; campos rua/número/bairro separados; salva com sucesso |
| User edita endereço antigo (legado) | Rua e número carregam separados via parser; bairro vazio com banner |
| User abre `/minha-conta/enderecos` com endereço incompleto | Banner aparece com CTA |
| Seller acessa `/vendedor/dados-pessoais` | Campos rua/número separados; banner se faltar bairro |
| Seller edita endereço, salva | Recarrega: campos persistiram separados |
| Seller v2 signup | Form mostra campo bairro; salva via edge function; endereço gravado correto |
| (ambiente sandbox) Comprar etiqueta de pedido pago | Logs da edge mostram `number`, `district`, `complement` preenchidos |

- [ ] **Step 13.5: Validar etiqueta no painel do ME (sandbox)**

Após smoke da compra de etiqueta no ambiente sandbox, abrir a URL de impressão (`me_label_url`) do `order_shipments` daquele pedido. Conferir visualmente que **não aparece "NUMERO"** nem na seção do remetente nem do destinatário.

- [ ] **Step 13.6: Commit final + push**

```bash
git push -u origin worktree-fix+address-melhor-envio
```

---

## Task 14: PR + handoff

- [ ] **Step 14.1: Criar PR**

```bash
gh pr create --title "fix(address): separate number/neighborhood for correct Melhor Envio labels" --body "$(cat <<'EOF'
## Summary

- Adiciona colunas `number` e `neighborhood` em `addresses` e `seller_addresses`.
- Forms (user e seller) coletam campos separados; cidade vira texto livre.
- Edge function `me-shipping-purchase` envia `number`, `complement`, `district` ao ME; fallback `S/N` evita placeholder "NUMERO" na etiqueta.
- Edge function `create-seller-user` grava campos separados.
- Banner avisa user/seller com endereço incompleto.

## Test plan

- [ ] Tests passam: `npm run test`
- [ ] Typecheck: `npx tsc --noEmit`
- [ ] Lint: `npm run lint`
- [ ] Smoke: criar/editar endereço como user; salvar como seller; comprar etiqueta em sandbox e verificar URL do ME visualmente
- [ ] Endereços legados carregam corretamente (via parser de fallback)
- [ ] Banner aparece quando faltam campos no endereço default

## Zero-regression checklist

- [ ] Migration usa `ADD COLUMN IF NOT EXISTS` (idempotente)
- [ ] Edge functions têm fallback parser para `street_address` legado
- [ ] Cidade não é mais zerada quando UF muda (era bug do `<select>`)
- [ ] Etiquetas já compradas não são tocadas (mudanças só afetam novas compras)

🤖 Generated with [Claude Code](https://claude.com/claude-code)
EOF
)"
```

- [ ] **Step 14.2: Reportar status final**

Após PR criado: relatar URL do PR para o usuário e pedir review.

---

## Risk register — o que pode dar errado

| Risco | Mitigação |
|---|---|
| Migration falha por coluna já existir | `ADD COLUMN IF NOT EXISTS` torna idempotente |
| Edge function deploy quebra em produção antes do schema ter as colunas | Aplicar migration **primeiro** (Task 1), depois deploy (Task 3.7) |
| User abre `/minha-conta/enderecos` e cidade some por mudança de form | Mudança de `<select>` para texto preserva valor existente — testado em Task 12 |
| Endereço legado quebra na tela do seller | Parser de fallback no Step 7.1 trata; banner indica que precisa atualizar |
| Etiqueta sai com "S/N" em pedido antigo | Aceitável — melhor que "NUMERO"; banner já avisou o user antes |
| RLS bloqueia leitura dos novos campos | ALTER TABLE não toca RLS — `SELECT *` continua respeitando policies existentes |
| `address_line_2` interpretado como `complement` no payload ME quebra layout | Já era assim antes (linha 1048) — não muda comportamento |
| Form do seller esqueceu de algum input separado | Smoke (Step 7.3) cobre via teste manual |
| Sellers atualmente bloqueados (erro em PersonalDataSettings) continuam sem conseguir salvar até Task 1 rodar | Aplicar Task 1 PRIMEIRO no remoto — destrava 100% dos sellers em produção |
| MCP indisponível para aplicar migration | Usar Management API `/database/migrations` (registra na schema_migrations); NUNCA usar `/database/query` direto |
| `me-shipping-quote` (cotação) lê campos novos sem fallback | Não lê — confirmado em linhas 223,237 que SELECT é restrito a `id, postal_code, address_type, street_address, city, state`. Fora de escopo desta task. |

---

## Self-review

**Spec coverage:**
- [x] Etiqueta com "NUMERO" → resolvido pela Task 3 (number resolvido + fallback "S/N")
- [x] Número e apto se confundindo → resolvido pelas Tasks 5, 7, 8 (campos separados em todos os forms)
- [x] Cidade/estado errados → resolvido pela Task 5 (cidade vira texto livre)
- [x] Zero regressão → mitigado por: parser de fallback (Task 2), migration idempotente (Task 1), banner em vez de backfill (Tasks 10-11), sem mexer em etiquetas/pedidos antigos
- [x] Sem backfill automático → confirmado, plano não tem migration de dados
- [x] Foco em pedidos novos → confirmado, etiquetas existentes seguem como estão

**Type consistency:** Verificado — `number` e `neighborhood` são `string | null` no DB e nos tipos TS; nos forms são `string` (vazio = null no save).

**Placeholders:** Nenhum "TBD"/"TODO" — todos os passos com código completo.

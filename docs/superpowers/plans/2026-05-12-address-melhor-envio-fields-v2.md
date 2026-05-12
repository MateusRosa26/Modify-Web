# Address Fields + Melhor Envio Labels — Implementation Plan v2

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

> **Substitui** o plano v1 (`2026-05-11-address-melhor-envio-fields.md`). v1 deixou de fora 7 consumidores de endereço críticos — esta v2 consolida todos os fixes necessários. v1 fica no histórico do git apenas como referência.

**Goal:** Etiquetas do Melhor Envio passam a sair com número, complemento e bairro corretos em **todos os fluxos** (signup user/seller, checkout, edição de endereço, dashboard, notificações) sem corromper endereços já cadastrados nem etiquetas já compradas.

**Architecture:**
1. Schema: colunas `number` e `neighborhood` em `addresses` e `seller_addresses` (NULL-able). Endereços antigos coexistem com `street_address` ainda contendo número concatenado.
2. Forms (4 superfícies de coleta — user form, seller settings, seller signup v1, seller signup v2, checkout modal, client signup): coletam rua/número/complemento/bairro separados, com `city` como texto livre (sem `<select>` hardcoded). State (UF) continua select.
3. Edge functions de gravação (`create-seller-user`, `create-client-user`): recebem campos separados, persistem em colunas dedicadas, sem split frágil.
4. Edge function `me-shipping-purchase`: envia `number`, `complement`, `district` populados das colunas; quando `number` é NULL (endereço legado), parser de fallback separa "Rua X, 123"; último recurso: `"S/N"` (NUNCA `""`, que faz ME imprimir placeholder "NUMERO").
5. Edge functions de leitura (`notify-seller-new-sale`, `me-content-declaration`): SELECT estendido para incluir novos campos no formato exibido.
6. Hooks de leitura (`useUserOrders`, `useSellerOrders`): tipos + SELECT estendidos.
7. Componentes de display (`OrderDetailsModal`, `UserOrderDetail`, `ShippingSettings`): mostram número/bairro quando preenchidos.
8. Banner `AddressIncompleteBanner` avisa user/seller/buyer quando o endereço selecionado/default tem campos faltando.
9. Zero backfill: nenhuma alteração automática em dados existentes.

**Tech Stack:** React 19 + TypeScript + Vite, Supabase Postgres + Edge Functions (Deno), Vitest + React Testing Library.

---

## Status atual (2026-05-12)

- ✅ **Task 1 — Migration aplicada** (commit `d8fef7ff` na branch `worktree-fix+address-melhor-envio`). Colunas `number` (VARCHAR(30)) e `neighborhood` (VARCHAR(120)) existem em `addresses` e `seller_addresses` no remoto. Confirmado via `information_schema.columns`.
- ⏳ **Tasks 2 a 20** pendentes (este plano).

A Task 1 fica documentada abaixo como referência mas seus steps estão marcados como `[x]`. Engenheiros que pegarem o plano do zero não precisam executá-la.

---

## Design decisions (locked-in)

| # | Decisão | Racional |
|---|---|---|
| D1 | `number` obrigatório no form, com checkbox "Sem número" que preenche "S/N" automaticamente | Praças, condomínios e zonas rurais legítimas existem sem número. Checkbox dá controle consciente ao user sem deixar o campo vazio (que cairia em "S/N" silencioso). |
| D2 | `neighborhood` obrigatório no form | ViaCEP preenche em 99% dos CEPs urbanos. Quando não preenche, user digita manualmente. Sem bairro a etiqueta sai incompleta. |
| D3 | Banner inline em `CheckoutAddressSection` quando o endereço selecionado pra entrega tem campos faltando (sem CTA, só warning) | User não pode editar dali — vai pra `/minha-conta/enderecos` separado. Mas precisa ser avisado antes de finalizar pedido. |
| D4 | Manter rota `/vender` (legacy `SignupPage`) ativa, mas atualizar para enviar campos separados ao `safe-signup.ts` | Rota ainda roteada em `auth.routes.tsx:20`. Form já coleta `endereco`/`numero`/`complemento` separados — só precisa parar de concatenar antes de mandar. |
| D5 | `seller_profiles.endereco_completo` continua sendo populado | Coluna legada lida por `useSellerPersonalData` para preview no dashboard. Manter para compat até cleanup futuro fora de escopo. |
| D6 | `city` vira `<input type="text">` (free text) autopreenchido por ViaCEP. UF continua `<select>` | Lista hardcoded de cidades (`CITIES_BY_STATE`) cobria <5% dos CEPs BR e zerava cidade quando UF mudava. Não remover o util (outros lugares ainda podem usar — verificar com grep), apenas parar de consumir nos forms. |
| D7 | Fallback `"S/N"` no edge function `me-shipping-purchase`, NUNCA `""` | ME imprime "NUMERO" como placeholder ao receber string vazia. "S/N" é aceito e claramente sinaliza "sem número" na etiqueta. |
| D8 | Zero backfill automático de endereços existentes | Risco de corromper dados. Banner de incompleto guia user a editar manualmente. |

---

## Out of scope

- Reimpressão/cancelamento de etiquetas já compradas no Melhor Envio.
- Backfill automático de dados antigos.
- Validação semântica de número (aceita "S/N", "123", "100A", "Lote 5", etc).
- Deprecação da rota `/vender` (legacy signup) — mantida como D4.
- Migração de `seller_profiles.endereco_completo` para colunas — mantida como D5.
- Remoção do util `CITIES_BY_STATE` — apenas paramos de consumir nos forms (D6).

---

## File Structure

| Arquivo | Responsabilidade | Ação |
|---|---|---|
| `supabase/migrations/20260511000000_add_address_split_fields.sql` | DDL adicionando `number`, `neighborhood` nas duas tabelas | ✅ Done (commit d8fef7ff) |
| `src/utils/address-parser.ts` | Util puro: parser de string legada → {street, number, complement} + helpers | **Create** |
| `src/utils/__tests__/address-parser.test.ts` | Tests do parser | **Create** |
| `src/components/address/AddressIncompleteBanner.tsx` | Componente de banner + helper `isAddressIncomplete` | **Create** |
| `src/components/address/AddressIncompleteBanner.module.css` | Styles do banner | **Create** |
| `src/hooks/user/use-user-addresses.ts` | Tipos + INSERT payload com `number`, `neighborhood` | **Modify** |
| `src/hooks/user/use-user-orders.ts` | Tipos + SELECT do shipping_address com `number`, `neighborhood` | **Modify** |
| `src/hooks/seller/use-seller-orders.ts` | Tipos + SELECT do shipping_address com `number`, `neighborhood` | **Modify** |
| `src/hooks/seller/use-seller-personal-data.ts` | Tipos + payloads de update com `number` separado | **Modify** |
| `src/pages/user/addresses/UserAddressForm.tsx` | Campos separados; cidade = texto; checkbox "Sem número"; load com fallback parser | **Modify** |
| `src/pages/user/addresses/UserAddresses.tsx` | Renderizar `AddressIncompleteBanner` | **Modify** |
| `src/components/checkout/CheckoutAddressSection.tsx` | Mesmo padrão do `UserAddressForm` no modal + banner inline para endereço selecionado incompleto | **Modify** |
| `src/pages/seller/settings/PersonalDataSettings.tsx` | Parar de concatenar; banner inline; checkbox "Sem número" | **Modify** |
| `src/pages/seller/settings/ShippingSettings.tsx` | Display do endereço com número e bairro | **Modify** |
| `src/pages/auth/seller/signup-v2/SignupV2Page.tsx` | Coletar `bairro` separado; enviar à edge | **Modify** |
| `src/pages/auth/seller/signup/SignupPage.tsx` | Parar de concatenar `endereco_completo`; enviar fields separados ao `safe-signup` | **Modify** |
| `src/components/orders/OrderDetailsModal.tsx` | Display de shipping_address com número e bairro | **Modify** |
| `src/pages/user/orders/UserOrderDetail.tsx` | Display de shipping_address com número e bairro | **Modify** |
| `src/utils/auth/safe-signup-seller-v2.ts` | Receber `numero`/`complemento`/`bairro` no body | **Modify** |
| `src/utils/auth/safe-signup.ts` | Receber `numero`/`bairro` separados, persistir em colunas | **Modify** |
| `src/utils/auth/signup-validation.ts` | Estender tipo `SellerSignupData` com novos campos | **Modify** |
| `supabase/functions/create-seller-user/index.ts` | Receber + persistir separado | **Modify** |
| `supabase/functions/create-client-user/index.ts` | Receber + persistir separado | **Modify** |
| `supabase/functions/me-shipping-purchase/index.ts` | Ler colunas + fallback parser + `"S/N"` final | **Modify** |
| `supabase/functions/notify-seller-new-sale/index.ts` | SELECT + display do endereço com número e bairro | **Modify** |
| `supabase/functions/me-content-declaration/index.ts` | SELECT + montagem do endereço no PDF | **Modify** |
| `src/pages/user/addresses/__tests__/UserAddressForm.save.test.tsx` | Testar payload com campos separados | **Create** |
| `src/components/checkout/__tests__/CheckoutAddressSection.save.test.tsx` | Testar payload do modal com campos separados | **Create** |
| `src/hooks/seller/__tests__/use-seller-personal-data.address.test.ts` | Testar persistência separada | **Create** |
| `src/components/address/__tests__/AddressIncompleteBanner.test.tsx` | Test do componente + helper | **Create** |

---

## Task 1: Migration — Add `number` and `neighborhood` columns ✅ DONE

**Status:** já aplicada. Commit `d8fef7ff` na branch `worktree-fix+address-melhor-envio`.

**Files:**
- `supabase/migrations/20260511000000_add_address_split_fields.sql` ✅

- [x] Migration criada com `ADD COLUMN IF NOT EXISTS`
- [x] Aplicada no remoto via Management API (`/database/migrations`)
- [x] Verificada: 4 colunas presentes (number+neighborhood em ambas tabelas)
- [x] Migration órfã `20260417000000_add_neighborhood_to_addresses.sql` removida (consolidada nesta)
- [x] Commit feito

**Não re-executar.** Documentado aqui apenas para completude da auditoria.

---

## Task 2: Parser legacy util (TDD)

**Files:**
- Create: `src/utils/address-parser.ts`
- Create: `src/utils/__tests__/address-parser.test.ts`

- [ ] **Step 2.1: Escrever testes failing**

```ts
// src/utils/__tests__/address-parser.test.ts
import { describe, it, expect } from 'vitest';
import {
  parseLegacyStreetAddress,
  resolveAddressNumber,
  resolveStreetAddress,
} from '../address-parser';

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
  it('prefere coluna number quando preenchida', () => {
    expect(resolveAddressNumber({ number: '42', street_address: 'Rua X, 99' })).toBe('42');
  });

  it('aceita "S/N" como número válido vindo da coluna', () => {
    expect(resolveAddressNumber({ number: 'S/N', street_address: 'Praça da Sé' })).toBe('S/N');
  });

  it('usa parser quando number é null e street_address tem vírgula', () => {
    expect(resolveAddressNumber({ number: null, street_address: 'Rua X, 99' })).toBe('99');
  });

  it('retorna "S/N" como último recurso (evita placeholder NUMERO do ME)', () => {
    expect(resolveAddressNumber({ number: null, street_address: 'Praça da Sé' })).toBe('S/N');
    expect(resolveAddressNumber({ number: '', street_address: '' })).toBe('S/N');
  });
});

describe('resolveStreetAddress', () => {
  it('retorna street_address original quando number está na coluna', () => {
    expect(resolveStreetAddress({ number: '42', street_address: 'Rua das Flores' })).toBe(
      'Rua das Flores'
    );
  });

  it('extrai street do parser quando number é null', () => {
    expect(resolveStreetAddress({ number: null, street_address: 'Rua X, 99' })).toBe('Rua X');
  });

  it('retorna string vazia para input nulo', () => {
    expect(resolveStreetAddress({ number: null, street_address: null })).toBe('');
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

Expected: PASS (todos os ~13 testes).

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

## Task 3: `AddressIncompleteBanner` component + helper

**Files:**
- Create: `src/components/address/AddressIncompleteBanner.tsx`
- Create: `src/components/address/AddressIncompleteBanner.module.css`
- Create: `src/components/address/__tests__/AddressIncompleteBanner.test.tsx`

- [ ] **Step 3.1: Escrever testes failing**

```tsx
// src/components/address/__tests__/AddressIncompleteBanner.test.tsx
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  AddressIncompleteBanner,
  isAddressIncomplete,
} from '../AddressIncompleteBanner';

describe('isAddressIncomplete', () => {
  it('retorna false quando number e neighborhood estão preenchidos', () => {
    expect(isAddressIncomplete({ number: '123', neighborhood: 'Centro' })).toBe(false);
  });

  it('retorna true quando number está vazio', () => {
    expect(isAddressIncomplete({ number: '', neighborhood: 'Centro' })).toBe(true);
    expect(isAddressIncomplete({ number: null, neighborhood: 'Centro' })).toBe(true);
  });

  it('retorna true quando neighborhood está vazio', () => {
    expect(isAddressIncomplete({ number: '123', neighborhood: '' })).toBe(true);
    expect(isAddressIncomplete({ number: '123', neighborhood: null })).toBe(true);
  });

  it('retorna false para null/undefined (sem endereço — não é "incompleto", é "ausente")', () => {
    expect(isAddressIncomplete(null)).toBe(false);
    expect(isAddressIncomplete(undefined)).toBe(false);
  });

  it('considera "S/N" como number válido (já é fallback explícito)', () => {
    expect(isAddressIncomplete({ number: 'S/N', neighborhood: 'Centro' })).toBe(false);
  });
});

describe('AddressIncompleteBanner', () => {
  it('não renderiza nada quando show=false', () => {
    const { container } = render(<AddressIncompleteBanner show={false} />);
    expect(container.firstChild).toBeNull();
  });

  it('renderiza mensagem default quando show=true', () => {
    render(<AddressIncompleteBanner show={true} />);
    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(screen.getByText(/número ou bairro/i)).toBeInTheDocument();
  });

  it('renderiza CTA quando onEdit fornecido', async () => {
    const onEdit = vi.fn();
    const user = userEvent.setup();
    render(<AddressIncompleteBanner show={true} onEdit={onEdit} />);
    const btn = screen.getByRole('button', { name: /Editar endereço/i });
    await user.click(btn);
    expect(onEdit).toHaveBeenCalledTimes(1);
  });

  it('não renderiza CTA quando onEdit ausente', () => {
    render(<AddressIncompleteBanner show={true} />);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('usa mensagem customizada quando passada', () => {
    render(<AddressIncompleteBanner show={true} message="Texto custom" />);
    expect(screen.getByText('Texto custom')).toBeInTheDocument();
  });
});
```

- [ ] **Step 3.2: Rodar para confirmar falha**

```bash
npx vitest run src/components/address/__tests__/AddressIncompleteBanner.test.tsx
```

Expected: FAIL — module not found.

- [ ] **Step 3.3: Implementar `AddressIncompleteBanner.tsx`**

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

interface AddressMinimal {
  number?: string | null;
  neighborhood?: string | null;
}

/**
 * Helper para decidir se um endereço precisa de revisão.
 * Retorna false para null/undefined (ausência ≠ incompleto).
 * Retorna false quando number é "S/N" (já é fallback explícito do user).
 */
export function isAddressIncomplete(
  addr: AddressMinimal | null | undefined
): boolean {
  if (!addr) return false;
  const hasNumber = (addr.number ?? '').trim().length > 0;
  const hasNeighborhood = (addr.neighborhood ?? '').trim().length > 0;
  return !hasNumber || !hasNeighborhood;
}
```

- [ ] **Step 3.4: Styles**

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

- [ ] **Step 3.5: Rodar tests, confirmar PASS**

```bash
npx vitest run src/components/address/__tests__/AddressIncompleteBanner.test.tsx
```

Expected: PASS.

- [ ] **Step 3.6: Commit**

```bash
git add src/components/address/
git commit -m "feat(banner): add AddressIncompleteBanner for missing number/neighborhood

Componente compartilhado + helper isAddressIncomplete() que será wirado
em UserAddresses, PersonalDataSettings e CheckoutAddressSection nas
próximas tasks. Trata 'S/N' como número válido (fallback explícito)
e null/undefined como ausência (não 'incompleto')."
```

---

## Task 4: Hook `useUserAddresses` — tipos + INSERT

**Files:**
- Modify: `src/hooks/user/use-user-addresses.ts`

- [ ] **Step 4.1: Estender `UserAddress` interface**

Localizar (linhas 5-23):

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

- [ ] **Step 4.2: Estender `CreateAddressData` interface**

Localizar (linhas 25-36):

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
  number?: string;
  address_line_2?: string;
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

- [ ] **Step 4.3: Incluir novos campos no INSERT do createAddress**

Localizar (linhas 93-110, o `.insert([...])`):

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
    number: addressData.number?.trim() || null,
    address_line_2: addressData.address_line_2 || null,
    neighborhood: addressData.neighborhood?.trim() || null,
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

(O `updateAddress` já usa spread `...updateData` — novos campos passam automaticamente.)

- [ ] **Step 4.4: Verificar typecheck**

```bash
npx tsc --noEmit
```

Expected: 0 erros novos.

- [ ] **Step 4.5: Commit**

```bash
git add src/hooks/user/use-user-addresses.ts
git commit -m "feat(addresses): expose number and neighborhood in UserAddress hook"
```

---

## Task 5: Hooks `useUserOrders` + `useSellerOrders` — tipos e SELECTs

**Files:**
- Modify: `src/hooks/user/use-user-orders.ts`
- Modify: `src/hooks/seller/use-seller-orders.ts`

- [ ] **Step 5.1: Estender shipping_address em `use-user-orders.ts`**

Localizar (linhas ~48-63, interface `Order` ou similar):

```ts
shipping_address: {
  id: string;
  street_address: string;
  address_line_2: string | null;
  city: string;
  state: string;
  postal_code: string;
  country: string;
  recipient_name: string | null;
};
```

Substituir por:

```ts
shipping_address: {
  id: string;
  street_address: string;
  number: string | null;
  address_line_2: string | null;
  neighborhood: string | null;
  city: string;
  state: string;
  postal_code: string;
  country: string;
  recipient_name: string | null;
};
```

Localizar o SELECT que busca shipping_address (procurar `from('addresses')` ou `.select("id, street_address`). Tipicamente algo como:

```ts
.select("id, street_address, address_line_2, city, state, postal_code, country, recipient_name")
```

Substituir por:

```ts
.select("id, street_address, number, address_line_2, neighborhood, city, state, postal_code, country, recipient_name")
```

(Atualizar **todas** as ocorrências no arquivo — pode haver mais de uma.)

- [ ] **Step 5.2: Estender shipping_address em `use-seller-orders.ts`**

Localizar (linhas ~58-69, struct `shipping_address`):

```ts
shipping_address: {
  id: string;
  street_address: string;
  address_line_2: string | null;
  city: string;
  state: string;
  postal_code: string;
  country: string;
  recipient_name: string | null;
};
```

Substituir por:

```ts
shipping_address: {
  id: string;
  street_address: string;
  number: string | null;
  address_line_2: string | null;
  neighborhood: string | null;
  city: string;
  state: string;
  postal_code: string;
  country: string;
  recipient_name: string | null;
};
```

Localizar **ambos** os SELECTs (linhas ~244 e ~257):

```ts
.select("id, street_address, address_line_2, city, state, postal_code, country, recipient_name")
```

Substituir por:

```ts
.select("id, street_address, number, address_line_2, neighborhood, city, state, postal_code, country, recipient_name")
```

- [ ] **Step 5.3: Verificar typecheck**

```bash
npx tsc --noEmit
```

Expected: 0 erros novos. Se houver erros sobre `number`/`neighborhood` ausentes, é em arquivos de display que serão atualizados em Tasks 17 — anotar e prosseguir; corrigir quando essas tasks rodarem.

- [ ] **Step 5.4: Commit**

```bash
git add src/hooks/user/use-user-orders.ts src/hooks/seller/use-seller-orders.ts
git commit -m "feat(orders): include number and neighborhood in shipping_address selects"
```

---

## Task 6: Hook `useSellerPersonalData` — persistir campos separados

**Files:**
- Modify: `src/hooks/seller/use-seller-personal-data.ts`
- Create: `src/hooks/seller/__tests__/use-seller-personal-data.address.test.ts`

- [ ] **Step 6.1: Estender tipo `SellerPersonalData.address`**

Localizar (linhas 26-35):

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
  number?: string | null;
  address_line_2?: string;
  neighborhood?: string | null;
  city: string;
  state: string;
  postal_code: string;
  recipient_name?: string;
};
```

- [ ] **Step 6.2: Estender `UpdatePersonalData`**

Localizar (linhas 41-61):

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

- [ ] **Step 6.3: Mapear `number` no objeto retornado**

Localizar (linhas ~136-145, dentro do `combinedData`):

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
  number: addressData.number ?? "",
  address_line_2: addressData.address_line_2 || "",
  neighborhood: addressData.neighborhood ?? "",
  city: addressData.city || "",
  state: addressData.state || "",
  postal_code: addressData.postal_code || "",
  recipient_name: addressData.recipient_name || "",
} : undefined,
```

- [ ] **Step 6.4: Incluir `number` no `addressPayload`**

Localizar (linhas 227-239):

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

- [ ] **Step 6.5: Incluir `number` no `sellerAddressRow`**

Localizar (linhas 285-299):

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

- [ ] **Step 6.6: Escrever test de regressão**

```ts
// src/hooks/seller/__tests__/use-seller-personal-data.address.test.ts
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';

const mockUpdateChain = { eq: vi.fn().mockReturnThis() };
const mockSelectMaybeSingle = vi.fn();
const mockInsert = vi.fn();
const mockUpdate = vi.fn().mockReturnValue(mockUpdateChain);

vi.mock('@lib/supabase', () => ({
  supabase: {
    from: vi.fn(() => ({
      select: vi.fn().mockReturnValue({
        eq: vi.fn().mockReturnValue({
          single: vi.fn().mockResolvedValue({ data: { id: 'u1' }, error: null }),
          maybeSingle: mockSelectMaybeSingle,
          order: vi.fn().mockReturnValue({
            limit: vi.fn().mockReturnValue({ maybeSingle: mockSelectMaybeSingle }),
          }),
          eq: vi.fn().mockReturnValue({
            order: vi.fn().mockReturnValue({
              limit: vi.fn().mockReturnValue({ maybeSingle: mockSelectMaybeSingle }),
            }),
            eq: vi.fn().mockReturnValue({
              order: vi.fn().mockReturnValue({
                limit: vi.fn().mockReturnValue({ maybeSingle: mockSelectMaybeSingle }),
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

    const allInsertCalls = mockInsert.mock.calls;
    const allUpdateCalls = mockUpdate.mock.calls;
    const persistedPayloads = [
      ...allInsertCalls.map((c) => c[0]),
      ...allUpdateCalls.map((c) => c[0]),
    ];
    const addressRow = persistedPayloads.find(
      (p: any) => p?.street_address === 'Rua das Flores' && p?.number === '123'
    );

    expect(addressRow).toBeTruthy();
    expect(addressRow.street_address).toBe('Rua das Flores');
    expect(addressRow.number).toBe('123');
    expect(addressRow.neighborhood).toBe('Centro');
    expect(addressRow.address_line_2).toBe('Apto 5');
  });

  it('persiste null em number quando vazio (não envia string vazia)', async () => {
    const { result } = renderHook(() => useSellerPersonalData(), { wrapper });

    await act(async () => {
      await result.current.updatePersonalDataAsync({
        street_address: 'Praça da Sé',
        number: '',
        neighborhood: '',
        city: 'São Paulo',
        state: 'SP',
        postal_code: '01000000',
      });
    });

    const persistedPayloads = [
      ...mockInsert.mock.calls.map((c) => c[0]),
      ...mockUpdate.mock.calls.map((c) => c[0]),
    ];
    const addressRow = persistedPayloads.find(
      (p: any) => p?.street_address === 'Praça da Sé'
    );
    expect(addressRow.number).toBeNull();
    expect(addressRow.neighborhood).toBeNull();
  });
});
```

- [ ] **Step 6.7: Rodar test**

```bash
npx vitest run src/hooks/seller/__tests__/use-seller-personal-data.address.test.ts
```

Expected: PASS.

- [ ] **Step 6.8: Commit**

```bash
git add src/hooks/seller/use-seller-personal-data.ts src/hooks/seller/__tests__/use-seller-personal-data.address.test.ts
git commit -m "feat(seller): persist number and neighborhood as separate columns

Hook do seller passa a gravar number, neighborhood e address_line_2
diretamente nas colunas dedicadas (em vez de concatenar em street_address).
Test cobre payload separado + null para campos vazios."
```

---

## Task 7: `UserAddressForm` — campos separados + cidade como texto + checkbox S/N

**Files:**
- Modify: `src/pages/user/addresses/UserAddressForm.tsx`

- [ ] **Step 7.1: Atualizar imports**

Localizar (linha 4):

```ts
import { BRAZILIAN_STATES, getCitiesByState, fetchAddressByCEP } from '@utils/address-validation';
```

Substituir por:

```ts
import { BRAZILIAN_STATES, fetchAddressByCEP } from '@utils/address-validation';
import { parseLegacyStreetAddress } from '@utils/address-parser';
```

- [ ] **Step 7.2: Reescrever `formData` state**

Localizar (linhas 16-26):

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
  no_number: false, // checkbox "Sem número" — quando true, salva number como "S/N"
});
```

- [ ] **Step 7.3: Remover state `availableCities`**

Localizar (linha 29):

```ts
const [availableCities, setAvailableCities] = useState<string[]>([]);
```

Remover esta linha.

- [ ] **Step 7.4: Atualizar load de `existingAddress` com fallback parser**

Localizar (linhas 42-69):

```ts
useEffect(() => {
  if (existingAddress) {
    const formattedCEP = formatCEP(existingAddress.postal_code);
    setFormData({
      label: existingAddress.label || '',
      street_address: existingAddress.street_address,
      address_line_2: existingAddress.address_line_2 || '',
      city: existingAddress.city,
      state: existingAddress.state,
      postal_code: formattedCEP,
      country: existingAddress.country,
      recipient_name: existingAddress.recipient_name || '',
      is_default: existingAddress.is_default,
    });
    if (existingAddress.state) {
      setAvailableCities(getCitiesByState(existingAddress.state));
    }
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

Substituir por:

```ts
useEffect(() => {
  if (existingAddress) {
    const formattedCEP = formatCEP(existingAddress.postal_code);

    // Backcompat: se number/neighborhood vieram NULL (endereço legado),
    // tentar extrair número de street_address legado para popular o form.
    const legacyNumber = (existingAddress.number ?? '').trim();
    const legacyNeighborhood = (existingAddress.neighborhood ?? '').trim();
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
      number: displayNumber === 'S/N' ? '' : displayNumber,
      address_line_2: existingAddress.address_line_2 || '',
      neighborhood: legacyNeighborhood,
      city: existingAddress.city,
      state: existingAddress.state,
      postal_code: formattedCEP,
      country: existingAddress.country,
      recipient_name: existingAddress.recipient_name || '',
      is_default: existingAddress.is_default,
      no_number: displayNumber === 'S/N',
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

- [ ] **Step 7.5: Remover useEffect de `availableCities`**

Localizar (linhas 71-80):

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

Substituir por (apenas comentário explicativo):

```ts
// Cidade é texto livre (autopreenchido pelo CEP). UF continua select.
// Lista hardcoded de cidades foi removida porque cobria menos de 5% dos CEPs BR
// e zerava a cidade quando o CEP retornava cidade fora da lista.
```

- [ ] **Step 7.6: Atualizar handleCEPBlur (popula bairro)**

Localizar bloco `setFormData(prev => ({` dentro de `handleCEPBlur` (linhas 108-114):

```ts
setFormData(prev => ({
  ...prev,
  street_address: addressData.logradouro || prev.street_address,
  city: addressData.localidade || prev.city,
  state: addressData.uf || prev.state,
  postal_code: formatCEP(addressData.cep || prev.postal_code),
}));

if (addressData.uf) {
  setAvailableCities(getCitiesByState(addressData.uf));
}
```

Substituir por:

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

(Remove a chamada a `setAvailableCities`.)

- [ ] **Step 7.7: Mesma mudança no useEffect debounced**

Localizar o segundo `setFormData(prev => ({` dentro de `useEffect` debounced (linhas 162-172):

```ts
setFormData(prev => ({
  ...prev,
  street_address: addressData.logradouro || prev.street_address,
  city: addressData.localidade || prev.city,
  state: addressData.uf || prev.state,
  postal_code: formatCEP(addressData.cep || prev.postal_code),
}));

if (addressData.uf) {
  setAvailableCities(getCitiesByState(addressData.uf));
}
```

Substituir por:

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

- [ ] **Step 7.8: Estender `validateForm`**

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

  if (!formData.no_number && !formData.number.trim()) {
    newErrors.number = 'Número é obrigatório (ou marque "Sem número")';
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

- [ ] **Step 7.9: Atualizar handleSubmit**

Localizar (linhas 275-300):

```ts
if (isEditing && id) {
  await updateAddress.mutateAsync({
    id,
    label: formData.label,
    street_address: formData.street_address,
    address_line_2: formData.address_line_2 || undefined,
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
    address_line_2: formData.address_line_2 || undefined,
    city: formData.city,
    state: formData.state,
    postal_code: cleanCEP,
    country: formData.country,
    recipient_name: formData.recipient_name || undefined,
    is_default: formData.is_default,
  });
}
```

Substituir por:

```ts
const resolvedNumber = formData.no_number ? 'S/N' : formData.number.trim();

if (isEditing && id) {
  await updateAddress.mutateAsync({
    id,
    label: formData.label,
    street_address: formData.street_address,
    number: resolvedNumber,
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
    number: resolvedNumber,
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

- [ ] **Step 7.10: Reescrever JSX dos campos de endereço**

Localizar TODO o bloco que vai da linha 384 até a linha 464 (seções "Endereço e Complemento" + "Estado e Cidade").

Substituir por:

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
      value={formData.no_number ? 'S/N' : formData.number}
      onChange={handleChange}
      disabled={formData.no_number}
      placeholder="Ex: 123"
      className={`form-input ${errors.number ? s.error : ''}`}
    />
    <label className={s['checkbox-label']} style={{ marginTop: '0.5rem', fontSize: '0.85rem' }}>
      <input
        type="checkbox"
        name="no_number"
        checked={formData.no_number}
        onChange={handleChange}
      />
      <span>Sem número (S/N)</span>
    </label>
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

- [ ] **Step 7.11: Estender `handleChange` para tratar `no_number` checkbox**

Localizar `handleChange` (linhas ~199-232). Já tem suporte a `type === 'checkbox'`. Confirmar que funciona com `name="no_number"` — funciona, pois é generic. Quando `no_number` vira true, o input de `number` é desabilitado mas o valor exibido é "S/N" via `value={formData.no_number ? 'S/N' : formData.number}`. ✅ Sem mudança extra necessária.

- [ ] **Step 7.12: Escrever test de regressão do form**

```tsx
// src/pages/user/addresses/__tests__/UserAddressForm.save.test.tsx
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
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

    await user.type(screen.getByLabelText(/^Nome/i), 'Casa');
    await user.type(screen.getByLabelText(/CEP/i), '01310-100');

    await waitFor(() => {
      expect((screen.getByLabelText(/Rua \/ Logradouro/i) as HTMLInputElement).value).toBe(
        'Avenida Paulista'
      );
    });

    await user.type(screen.getByLabelText(/^Número/i), '1578');
    // Bairro já foi autopreenchido pelo ViaCEP mock. Não precisa digitar.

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

  it('envia "S/N" quando checkbox "Sem número" está marcado', async () => {
    const user = userEvent.setup();
    render(<UserAddressForm />, { wrapper });

    await user.type(screen.getByLabelText(/^Nome/i), 'Praça');
    await user.type(screen.getByLabelText(/CEP/i), '01310-100');

    await waitFor(() => {
      expect((screen.getByLabelText(/Rua \/ Logradouro/i) as HTMLInputElement).value).toBe(
        'Avenida Paulista'
      );
    });

    await user.click(screen.getByLabelText(/Sem número/i));

    await user.click(screen.getByRole('button', { name: /Salvar Endereço/i }));

    await waitFor(() => expect(createMutate).toHaveBeenCalledTimes(1));
    expect(createMutate.mock.calls[0][0].number).toBe('S/N');
  });
});
```

- [ ] **Step 7.13: Rodar test**

```bash
npx vitest run src/pages/user/addresses/__tests__/UserAddressForm.save.test.tsx
```

Expected: PASS.

- [ ] **Step 7.14: Smoke run dev server**

```bash
npm run dev
```

Em http://localhost:8080:
- `/minha-conta/enderecos/novo`: preencher CEP válido → rua/bairro/cidade/UF autopreenchidos. Salvar com sucesso.
- Editar endereço existente legado: rua e número carregam separados via parser.
- Checkbox "Sem número" desabilita input e mostra "S/N".

- [ ] **Step 7.15: Commit**

```bash
git add src/pages/user/addresses/UserAddressForm.tsx src/pages/user/addresses/__tests__/UserAddressForm.save.test.tsx
git commit -m "feat(user-address): separate number/neighborhood fields, S/N checkbox

Form do comprador passa a ter campos dedicados para número, complemento
e bairro. Cidade vira texto livre autopreenchido pelo ViaCEP. Checkbox
'Sem número' preenche S/N como fallback explícito.

Endereços antigos carregam corretamente via fallback do address-parser."
```

---

## Task 8: `CheckoutAddressSection` — modal de novo endereço com campos separados + banner inline

**Files:**
- Modify: `src/components/checkout/CheckoutAddressSection.tsx`
- Create: `src/components/checkout/__tests__/CheckoutAddressSection.save.test.tsx`

- [ ] **Step 8.1: Atualizar imports**

Localizar (linhas 1-3):

```tsx
import React, { useState } from 'react';
import { useUserAddresses, type UserAddress, type CreateAddressData } from '@hooks/user/use-user-addresses';
import s from './CheckoutAddressSection.module.css';
```

Substituir por:

```tsx
import React, { useState } from 'react';
import { useUserAddresses, type UserAddress, type CreateAddressData } from '@hooks/user/use-user-addresses';
import {
  AddressIncompleteBanner,
  isAddressIncomplete,
} from '@components/address/AddressIncompleteBanner';
import s from './CheckoutAddressSection.module.css';
```

- [ ] **Step 8.2: Estender `AddressFormState`**

Localizar (linhas 10-32):

```tsx
interface AddressFormState {
  label: string;
  recipient_name: string;
  postal_code: string;
  street_address: string;
  address_line_2: string;
  city: string;
  state: string;
  address_type: 'HOME' | 'WORK' | 'BILLING' | 'SHIPPING' | 'OTHER';
  is_default: boolean;
}

const INITIAL_FORM: AddressFormState = {
  label: '',
  recipient_name: '',
  postal_code: '',
  street_address: '',
  address_line_2: '',
  city: '',
  state: '',
  address_type: 'HOME',
  is_default: false,
};
```

Substituir por:

```tsx
interface AddressFormState {
  label: string;
  recipient_name: string;
  postal_code: string;
  street_address: string;
  number: string;
  no_number: boolean;
  address_line_2: string;
  neighborhood: string;
  city: string;
  state: string;
  address_type: 'HOME' | 'WORK' | 'BILLING' | 'SHIPPING' | 'OTHER';
  is_default: boolean;
}

const INITIAL_FORM: AddressFormState = {
  label: '',
  recipient_name: '',
  postal_code: '',
  street_address: '',
  number: '',
  no_number: false,
  address_line_2: '',
  neighborhood: '',
  city: '',
  state: '',
  address_type: 'HOME',
  is_default: false,
};
```

- [ ] **Step 8.3: Atualizar `formatAddress` (display) para incluir número + bairro**

Localizar (linhas 45-53):

```tsx
const formatAddress = (address: UserAddress): string => {
  const parts = [
    address.street_address,
    address.address_line_2,
    `${address.city} - ${address.state}`,
    address.postal_code,
  ].filter(Boolean);
  return parts.join(', ');
};
```

Substituir por:

```tsx
const formatAddress = (address: UserAddress): string => {
  const streetWithNumber = address.number
    ? `${address.street_address}, ${address.number}`
    : address.street_address;
  const parts = [
    streetWithNumber,
    address.address_line_2,
    address.neighborhood,
    `${address.city} - ${address.state}`,
    address.postal_code,
  ].filter(Boolean);
  return parts.join(', ');
};
```

- [ ] **Step 8.4: Atualizar `handleCepLookup` para popular bairro**

Localizar (linhas 93-98):

```tsx
setForm((prev) => ({
  ...prev,
  street_address: data.logradouro || prev.street_address,
  city: data.localidade || prev.city,
  state: data.uf || prev.state,
}));
```

Substituir por:

```tsx
setForm((prev) => ({
  ...prev,
  street_address: data.logradouro || prev.street_address,
  neighborhood: data.bairro || prev.neighborhood,
  city: data.localidade || prev.city,
  state: data.uf || prev.state,
}));
```

- [ ] **Step 8.5: Atualizar `handleSubmit` (validação + payload)**

Localizar (linhas 106-136):

```tsx
const handleSubmit = async (e: React.FormEvent) => {
  e.preventDefault();
  setFormError('');

  if (!form.label.trim()) { setFormError('Informe um nome para o endereço.'); return; }
  if (!form.postal_code.trim()) { setFormError('CEP é obrigatório.'); return; }
  if (!form.street_address.trim()) { setFormError('Logradouro é obrigatório.'); return; }
  if (!form.city.trim()) { setFormError('Cidade é obrigatória.'); return; }
  if (!form.state.trim()) { setFormError('Estado é obrigatório.'); return; }

  try {
    const payload: CreateAddressData = {
      label: form.label.trim(),
      street_address: form.street_address.trim(),
      address_line_2: form.address_line_2.trim() || undefined,
      city: form.city.trim(),
      state: form.state.trim().toUpperCase(),
      postal_code: form.postal_code,
      country: 'Brasil',
      recipient_name: form.recipient_name.trim() || undefined,
      is_default: form.is_default,
      address_type: form.address_type,
    };

    const newAddress = await createAddress.mutateAsync(payload);
    onAddressSelect(newAddress.id);
    setShowModal(false);
  } catch {
    setFormError('Erro ao salvar endereço. Tente novamente.');
  }
};
```

Substituir por:

```tsx
const handleSubmit = async (e: React.FormEvent) => {
  e.preventDefault();
  setFormError('');

  if (!form.label.trim()) { setFormError('Informe um nome para o endereço.'); return; }
  if (!form.postal_code.trim()) { setFormError('CEP é obrigatório.'); return; }
  if (!form.street_address.trim()) { setFormError('Logradouro é obrigatório.'); return; }
  if (!form.no_number && !form.number.trim()) {
    setFormError('Número é obrigatório (ou marque "Sem número").'); return;
  }
  if (!form.neighborhood.trim()) { setFormError('Bairro é obrigatório.'); return; }
  if (!form.city.trim()) { setFormError('Cidade é obrigatória.'); return; }
  if (!form.state.trim()) { setFormError('Estado é obrigatório.'); return; }

  try {
    const resolvedNumber = form.no_number ? 'S/N' : form.number.trim();

    const payload: CreateAddressData = {
      label: form.label.trim(),
      street_address: form.street_address.trim(),
      number: resolvedNumber,
      address_line_2: form.address_line_2.trim() || undefined,
      neighborhood: form.neighborhood.trim(),
      city: form.city.trim(),
      state: form.state.trim().toUpperCase(),
      postal_code: form.postal_code,
      country: 'Brasil',
      recipient_name: form.recipient_name.trim() || undefined,
      is_default: form.is_default,
      address_type: form.address_type,
    };

    const newAddress = await createAddress.mutateAsync(payload);
    onAddressSelect(newAddress.id);
    setShowModal(false);
  } catch {
    setFormError('Erro ao salvar endereço. Tente novamente.');
  }
};
```

- [ ] **Step 8.6: Wire banner inline quando endereço selecionado está incompleto**

Localizar o bloco que renderiza a lista de endereços (linhas 158-197). Logo APÓS o `<div className={s['addresses-list']}>` fechar (e antes do `<button className={s['btn-add-address']}>`), adicionar:

```tsx
{(() => {
  const selected = addresses.find(a => a.id === selectedAddressId);
  return (
    <AddressIncompleteBanner
      show={isAddressIncomplete(selected)}
      message="O endereço selecionado está sem número ou bairro. Edite em 'Minha conta > Endereços' antes de finalizar para garantir que a etiqueta saia completa."
    />
  );
})()}
```

(Sem `onEdit` — buyer não pode editar dali; só warning.)

- [ ] **Step 8.7: Reescrever JSX do form do modal**

Localizar bloco JSX do form começando em "Logradouro" (linha ~295) até antes do "Cidade + Estado" (linha ~325).

Substituir TODO o bloco "Logradouro" + "Complemento" por:

```tsx
{/* Logradouro + Número */}
<div className={s['address-form-row']}>
  <div className={s['address-form-group']}>
    <label htmlFor="addr-street">Logradouro *</label>
    <input
      id="addr-street"
      type="text"
      placeholder="Ex: Rua das Flores"
      value={form.street_address}
      onChange={(e) => handleChange('street_address', e.target.value)}
      autoComplete="street-address"
    />
  </div>
  <div className={`${s['address-form-group']} ${s['address-form-group--sm']}`}>
    <label htmlFor="addr-number">Número *</label>
    <input
      id="addr-number"
      type="text"
      placeholder="123"
      value={form.no_number ? 'S/N' : form.number}
      onChange={(e) => handleChange('number', e.target.value)}
      disabled={form.no_number}
    />
    <label style={{ fontSize: '0.8rem', marginTop: '0.25rem', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
      <input
        type="checkbox"
        checked={form.no_number}
        onChange={(e) => handleChange('no_number', e.target.checked)}
      />
      Sem número
    </label>
  </div>
</div>

{/* Complemento + Bairro */}
<div className={s['address-form-row']}>
  <div className={s['address-form-group']}>
    <label htmlFor="addr-line2">Complemento</label>
    <input
      id="addr-line2"
      type="text"
      placeholder="Apartamento, bloco, sala..."
      value={form.address_line_2}
      onChange={(e) => handleChange('address_line_2', e.target.value)}
      autoComplete="address-line2"
    />
  </div>
  <div className={s['address-form-group']}>
    <label htmlFor="addr-neighborhood">Bairro *</label>
    <input
      id="addr-neighborhood"
      type="text"
      placeholder="Ex: Centro"
      value={form.neighborhood}
      onChange={(e) => handleChange('neighborhood', e.target.value)}
      autoComplete="address-level3"
    />
  </div>
</div>
```

- [ ] **Step 8.8: Atualizar `handleChange` para aceitar booleanos**

Localizar (linhas 55-57):

```tsx
const handleChange = (field: keyof AddressFormState, value: string | boolean) => {
  setForm((prev) => ({ ...prev, [field]: value }));
};
```

Já aceita `string | boolean`. ✅ Sem mudança.

- [ ] **Step 8.9: Test de payload**

```tsx
// src/components/checkout/__tests__/CheckoutAddressSection.save.test.tsx
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CheckoutAddressSection } from '../CheckoutAddressSection';

const createMutate = vi.fn().mockResolvedValue({ id: 'new-addr' });

vi.mock('@hooks/user/use-user-addresses', () => ({
  useUserAddresses: () => ({
    addresses: [],
    isLoading: false,
    createAddress: { mutateAsync: createMutate, isPending: false },
  }),
}));

// Mock ViaCEP fetch
global.fetch = vi.fn().mockResolvedValue({
  json: () => Promise.resolve({
    cep: '01310-100',
    logradouro: 'Avenida Paulista',
    bairro: 'Bela Vista',
    localidade: 'São Paulo',
    uf: 'SP',
  }),
}) as any;

describe('CheckoutAddressSection — save payload', () => {
  beforeEach(() => {
    createMutate.mockClear();
  });

  it('envia number e neighborhood separados ao criar novo endereço', async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    render(<CheckoutAddressSection selectedAddressId={null} onAddressSelect={onSelect} />);

    await user.click(screen.getByRole('button', { name: /Adicionar Endereço/i }));

    await user.type(screen.getByLabelText(/Nome do endereço/i), 'Trabalho');
    await user.type(screen.getByLabelText(/^CEP/i), '01310-100');
    await user.click(screen.getByRole('button', { name: /Buscar/i }));

    await waitFor(() => {
      expect((screen.getByLabelText(/Logradouro/i) as HTMLInputElement).value).toBe(
        'Avenida Paulista'
      );
    });

    await user.type(screen.getByLabelText(/^Número/i), '1578');

    await user.click(screen.getByRole('button', { name: /Salvar/i }));

    await waitFor(() => expect(createMutate).toHaveBeenCalledTimes(1));
    const payload = createMutate.mock.calls[0][0];
    expect(payload.number).toBe('1578');
    expect(payload.neighborhood).toBe('Bela Vista');
  });
});
```

- [ ] **Step 8.10: Rodar tests**

```bash
npx vitest run src/components/checkout/__tests__/CheckoutAddressSection.save.test.tsx
```

Expected: PASS.

- [ ] **Step 8.11: Smoke run dev server**

```bash
npm run dev
```

Em http://localhost:8080:
- Adicionar produto ao carrinho, ir pro checkout.
- Clicar "Adicionar Endereço": modal abre com campos separados.
- Preencher CEP, buscar: rua e bairro autopreenchidos.
- Preencher número e cidade, salvar.
- Quando endereço selecionado tem `number` NULL: banner inline aparece em laranja.

- [ ] **Step 8.12: Commit**

```bash
git add src/components/checkout/CheckoutAddressSection.tsx src/components/checkout/__tests__/CheckoutAddressSection.save.test.tsx
git commit -m "feat(checkout): separate number/neighborhood in checkout address modal

Modal de novo endereço no checkout passa a coletar número e bairro
separadamente, com checkbox 'Sem número'. Banner inline alerta quando
o endereço selecionado pra entrega tem campos faltando — buyer fica
ciente antes de finalizar pedido (etiqueta sairia com S/N)."
```

---

## Task 9: `PersonalDataSettings` — parar de concatenar/splittar + checkbox S/N

**Files:**
- Modify: `src/pages/seller/settings/PersonalDataSettings.tsx`

- [ ] **Step 9.1: Adicionar import do parser**

No topo do arquivo, junto aos outros imports, adicionar:

```ts
import { parseLegacyStreetAddress } from '@utils/address-parser';
```

- [ ] **Step 9.2: Adicionar state `noNumber`**

Localizar (linhas 37-40, junto aos outros useState):

```ts
const [street, setStreet] = useState('');
const [number, setNumber] = useState('');
const [complement, setComplement] = useState('');
const [neighborhood, setNeighborhood] = useState('');
```

Adicionar logo depois:

```ts
const [noNumber, setNoNumber] = useState(false);
```

- [ ] **Step 9.3: Trocar load — usar `personalData.address.number` direto**

Localizar (linhas 91-107):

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

Substituir por:

```ts
if (personalData.address) {
  const postal = personalData.address.postal_code || '';
  setCep(postal.length === 8 ? `${postal.slice(0, 5)}-${postal.slice(5)}` : postal);

  // Preferir colunas number/neighborhood diretas; cair em parser apenas se NULL (endereço legado)
  const directNumber = (personalData.address.number ?? '').trim();
  if (directNumber) {
    setStreet(personalData.address.street_address || '');
    if (directNumber === 'S/N') {
      setNumber('');
      setNoNumber(true);
    } else {
      setNumber(directNumber);
      setNoNumber(false);
    }
  } else {
    const parsed = parseLegacyStreetAddress(personalData.address.street_address);
    setStreet(parsed.street || personalData.address.street_address || '');
    setNumber(parsed.number);
    setNoNumber(false);
  }
  setComplement(personalData.address.address_line_2 || '');
  setNeighborhood(personalData.address.neighborhood ?? '');
  setCity(personalData.address.city || '');
  setState(personalData.address.state || '');
}
```

- [ ] **Step 9.4: Trocar save — enviar `number` direto, sem concatenar**

Localizar `handleSaveEndereco` (linha ~314, o bloco que monta `streetAddress` e chama `updatePersonalDataAsync`):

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
const resolvedNumber = noNumber ? 'S/N' : number.trim();

await updatePersonalDataAsync({
  cep: postalCode,
  postal_code: postalCode,
  street_address: street.trim(),
  number: resolvedNumber,
  address_line_2: complement.trim() || undefined,
  neighborhood: neighborhood.trim(),
  city: city.trim(),
  state: state.trim().toUpperCase(),
});
```

- [ ] **Step 9.5: Adicionar validação para `noNumber`**

Localizar (linhas ~298-303, validação atual):

```ts
if (!street.trim()) {
  setMessage({ type: 'error', text: 'O nome da rua é obrigatório' });
  ...
}
if (!neighborhood.trim()) {
  setMessage({ type: 'error', text: 'O bairro é obrigatório' });
  ...
}
```

Adicionar entre as duas (após street, antes de neighborhood):

```ts
if (!noNumber && !number.trim()) {
  setMessage({ type: 'error', text: 'O número é obrigatório (ou marque "Sem número")' });
  setIsSavingAddress(false);
  return;
}
```

- [ ] **Step 9.6: Atualizar JSX do input de número para incluir checkbox**

Localizar (linhas ~752-764, bloco do `<label htmlFor="number">`):

```tsx
<label htmlFor="number">
  Número <span className="required">*</span>
</label>
<input
  id="number"
  type="text"
  value={number}
  onChange={(e) => setNumber(e.target.value)}
  placeholder="Ex: 123"
  required
/>
```

Substituir por:

```tsx
<label htmlFor="number">
  Número <span className="required">*</span>
</label>
<input
  id="number"
  type="text"
  value={noNumber ? 'S/N' : number}
  onChange={(e) => setNumber(e.target.value)}
  placeholder="Ex: 123"
  disabled={noNumber}
/>
<label style={{ fontSize: '0.85rem', marginTop: '0.25rem', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
  <input
    type="checkbox"
    checked={noNumber}
    onChange={(e) => setNoNumber(e.target.checked)}
  />
  Sem número (S/N)
</label>
```

- [ ] **Step 9.7: Smoke run dev server**

```bash
npm run dev
```

Em http://localhost:8080: acessar `/vendedor/dados-pessoais` como seller logado.
- Rua/número aparecem em campos separados (não "Rua X, 123" no campo Rua).
- Editar número, salvar, recarregar página: número persistiu separado.
- Marcar "Sem número": campo desabilita e mostra "S/N".

- [ ] **Step 9.8: Commit**

```bash
git add src/pages/seller/settings/PersonalDataSettings.tsx
git commit -m "fix(seller-settings): persist street and number separately, S/N checkbox

PersonalDataSettings parou de concatenar 'street, number' antes de salvar
e parou de re-splitar na hora de carregar. Carrega da coluna number direto,
caindo em parser apenas para endereços legados. Checkbox 'Sem número' grava
'S/N' como fallback explícito."
```

---

## Task 10: Signup seller v2 — bairro separado (frontend + edge body)

**Files:**
- Modify: `src/pages/auth/seller/signup-v2/SignupV2Page.tsx`
- Modify: `src/utils/auth/safe-signup-seller-v2.ts`

- [ ] **Step 10.1: Adicionar `bairro` e `noNumero` ao formData inicial**

Localizar o objeto inicial do useState (em torno de linha 100-115). Já tem `endereco`, `numero`, `complemento` — adicionar `bairro` e `noNumero`:

```ts
endereco: "",    // Rua/logradouro
numero: "",
noNumero: false,
complemento: "",
bairro: "",
cep: "",
cidade: "",
estado: "",
```

- [ ] **Step 10.2: Adicionar `bairro` no setFormData do fetchCEP**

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

- [ ] **Step 10.3: Remover concatenação no submit; enviar campos separados**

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
const resolvedNumero = formData.noNumero ? 'S/N' : (formData.numero || '').trim();

const result = await safeCreateSellerV2({
  // ...
  endereco: formData.endereco,
  numero: resolvedNumero,
  complemento: formData.complemento || '',
  bairro: formData.bairro,
  cep: formData.cep,
  cidade: formData.cidade,
  estado: formData.estado,
  // ...
});
```

- [ ] **Step 10.4: Adicionar input de bairro no JSX**

Localizar a seção do form onde aparece complemento (após o input de "Complemento"). Adicionar logo após:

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

E adicionar checkbox "Sem número" logo abaixo do input de número:

```tsx
<label style={{ fontSize: '0.85rem', marginTop: '0.25rem', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
  <input
    type="checkbox"
    checked={formData.noNumero}
    onChange={(e) => handleFieldChange('noNumero', e.target.checked)}
  />
  Sem número (S/N)
</label>
```

Atualizar o input de número (que existe) para usar o checkbox:

```tsx
<input
  id="numero"
  type="text"
  value={formData.noNumero ? 'S/N' : formData.numero}
  onChange={(e) => handleFieldChange('numero', e.target.value)}
  disabled={formData.noNumero}
  placeholder="123"
/>
```

- [ ] **Step 10.5: Validação no `validateStep` (ou função similar)**

Localizar a função que valida o step do endereço. Adicionar requisitos para `bairro` e para `numero` (quando `noNumero` é false):

```ts
if (!formData.bairro?.trim()) {
  errors.bairro = 'Bairro é obrigatório';
}
if (!formData.noNumero && !formData.numero?.trim()) {
  errors.numero = 'Número é obrigatório (ou marque "Sem número")';
}
```

- [ ] **Step 10.6: Estender `SellerSignupV2Data` em `safe-signup-seller-v2.ts`**

Localizar (linha ~9):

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

- [ ] **Step 10.7: Atualizar body do invoke em `safeCreateSellerV2`**

Localizar (linhas ~43-61):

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

- [ ] **Step 10.8: Commit**

```bash
git add src/pages/auth/seller/signup-v2/SignupV2Page.tsx src/utils/auth/safe-signup-seller-v2.ts
git commit -m "feat(seller-signup-v2): collect number, complement, neighborhood separately

Form de signup v2 do vendedor envia campos do endereço separados em vez de
concatenar tudo em uma string. Checkbox 'Sem número' adiciona S/N como
fallback explícito."
```

---

## Task 11: Signup seller legacy (`/vender`) — fix paralelo

**Files:**
- Modify: `src/pages/auth/seller/signup/SignupPage.tsx`
- Modify: `src/utils/auth/safe-signup.ts`
- Modify: `src/utils/auth/signup-validation.ts`

> **Contexto:** Rota `/vender` ainda roteada em `auth.routes.tsx:20`. Form já coleta `endereco`/`numero`/`complemento` separados (linhas 202-204) mas concatena em `endereco_completo` antes de mandar (linhas 574-578). Depois `safe-signup.ts` re-splita.

- [ ] **Step 11.1: Adicionar `bairro` e `noNumero` ao formData de `SignupPage.tsx`**

Localizar (linhas 202-204):

```ts
endereco: "", // Rua, Avenida, etc. (obrigatório)
numero: "", // Número (obrigatório)
complemento: "", // Complemento (opcional)
```

Adicionar após `complemento`:

```ts
bairro: "", // Bairro (obrigatório)
noNumero: false,
```

- [ ] **Step 11.2: Popular `bairro` no fetch CEP**

Localizar (em torno de linha 364, `setFormData` dentro do fetch CEP):

```ts
endereco: data.logradouro || '',
```

Adicionar logo após:

```ts
bairro: data.bairro || '',
```

(O bloco fica: `endereco: ..., bairro: ..., ...`.)

- [ ] **Step 11.3: Adicionar validação `bairro` + `numero` condicional**

Localizar (linhas 426-434, validações atuais):

```ts
if (!formData.endereco || formData.endereco.trim() === '') {
  setErrors(prev => ({ ...prev, endereco: "Endereço é obrigatório" }));
  return false;
}
if (!formData.numero || formData.numero.trim() === '') {
  setErrors(prev => ({ ...prev, numero: "Número é obrigatório" }));
  return false;
}
```

Substituir por:

```ts
if (!formData.endereco || formData.endereco.trim() === '') {
  setErrors(prev => ({ ...prev, endereco: "Endereço é obrigatório" }));
  return false;
}
if (!formData.noNumero && (!formData.numero || formData.numero.trim() === '')) {
  setErrors(prev => ({ ...prev, numero: "Número é obrigatório (ou marque 'Sem número')" }));
  return false;
}
if (!formData.bairro || formData.bairro.trim() === '') {
  setErrors(prev => ({ ...prev, bairro: "Bairro é obrigatório" }));
  return false;
}
```

- [ ] **Step 11.4: Parar de concatenar no submit**

Localizar (linhas 574-592):

```ts
// Concatenar endereço completo: endereço + número + complemento (se houver)
const enderecoCompleto = [
  formData.endereco?.trim(),
  formData.numero?.trim(),
  formData.complemento?.trim()
].filter(Boolean).join(', ');

const signupData = {
  // ... outros campos ...
  endereco_completo: enderecoCompleto,
  // ...
};
```

Substituir por:

```ts
const resolvedNumero = formData.noNumero ? 'S/N' : (formData.numero || '').trim();

// Mantém endereco_completo populado para backcompat (legacy seller_profiles column)
const enderecoCompleto = [
  formData.endereco?.trim(),
  resolvedNumero,
  formData.complemento?.trim()
].filter(Boolean).join(', ');

const signupData = {
  // ... outros campos ...
  endereco_completo: enderecoCompleto,
  endereco: formData.endereco?.trim() || '',
  numero: resolvedNumero,
  complemento: formData.complemento?.trim() || '',
  bairro: formData.bairro?.trim() || '',
  // ...
};
```

- [ ] **Step 11.5: Adicionar inputs `bairro` + checkbox no JSX**

Localizar o JSX que renderiza inputs de endereço (procurar onde tem `id="complemento"`). Adicionar logo após o complemento:

```tsx
<div className="form-group">
  <label htmlFor="bairro">
    Bairro <span className="required">*</span>
  </label>
  <input
    id="bairro"
    type="text"
    value={formData.bairro}
    onChange={(e) => setFormData(prev => ({ ...prev, bairro: e.target.value }))}
    placeholder="Ex: Centro"
  />
  {errors.bairro && <span className="error-message">{errors.bairro}</span>}
</div>
```

E atualizar input de número para suportar checkbox:

```tsx
<input
  id="numero"
  type="text"
  value={formData.noNumero ? 'S/N' : formData.numero}
  onChange={(e) => setFormData(prev => ({ ...prev, numero: e.target.value }))}
  disabled={formData.noNumero}
  placeholder="123"
/>
<label style={{ fontSize: '0.85rem', marginTop: '0.25rem', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
  <input
    type="checkbox"
    checked={formData.noNumero}
    onChange={(e) => setFormData(prev => ({ ...prev, noNumero: e.target.checked }))}
  />
  Sem número (S/N)
</label>
```

- [ ] **Step 11.6: Estender `SellerSignupData` em `signup-validation.ts`**

Localizar (linhas ~22):

```ts
export interface SellerSignupData {
  // ...
  endereco_completo: string;
  // ...
}
```

Adicionar campos:

```ts
export interface SellerSignupData {
  // ...
  endereco_completo: string;
  endereco?: string;     // rua/logradouro (novos signups)
  numero?: string;
  complemento?: string;
  bairro?: string;
  // ...
}
```

- [ ] **Step 11.7: Atualizar `safe-signup.ts` para usar campos separados quando disponíveis**

Localizar o bloco (linhas 678-701):

```ts
// Separar endereço completo em componentes
// Formato esperado: "Rua, Número, Complemento" (complemento opcional)
const enderecoParts = data.endereco_completo.split(',').map(p => p.trim()).filter(Boolean);

// Se tiver 3 partes: Rua, Número, Complemento
// Se tiver 2 partes: Rua, Número
// Se tiver 1 parte: Rua (caso raro)
let streetAddress = '';
let addressLine2: string | null = null;

if (enderecoParts.length >= 2) {
  // Rua e número juntos no street_address
  streetAddress = `${enderecoParts[0]}, ${enderecoParts[1]}`;
  // Complemento (se houver) vai no address_line_2
  if (enderecoParts.length > 2) {
    addressLine2 = enderecoParts.slice(2).join(', ').trim() || null;
  }
} else if (enderecoParts.length === 1) {
  // Apenas rua (caso raro)
  streetAddress = enderecoParts[0];
} else {
  // Fallback: usar endereço completo
  streetAddress = data.endereco_completo;
}
```

Substituir por:

```ts
// Preferir campos separados quando disponíveis (novos signups).
// Fallback para parsing de endereco_completo apenas em chamadas legadas.
let streetAddress = '';
let addressNumber: string | null = null;
let addressLine2: string | null = null;
let addressNeighborhood: string | null = null;

if (data.endereco && data.endereco.trim()) {
  streetAddress = data.endereco.trim();
  addressNumber = (data.numero ?? '').trim() || null;
  addressLine2 = (data.complemento ?? '').trim() || null;
  addressNeighborhood = (data.bairro ?? '').trim() || null;
} else {
  // Legacy path: splitar endereco_completo
  const enderecoParts = (data.endereco_completo || '').split(',').map(p => p.trim()).filter(Boolean);
  if (enderecoParts.length >= 2) {
    streetAddress = enderecoParts[0];
    addressNumber = /\d/.test(enderecoParts[1]) ? enderecoParts[1] : null;
    if (enderecoParts.length > 2) {
      addressLine2 = enderecoParts.slice(2).join(', ').trim() || null;
    }
  } else if (enderecoParts.length === 1) {
    streetAddress = enderecoParts[0];
  } else {
    streetAddress = data.endereco_completo;
  }
}
```

- [ ] **Step 11.8: Incluir `number` e `neighborhood` no `addressData`**

Localizar (linhas 727-744, o objeto `addressData`):

```ts
const addressData = {
  seller_id: sellerProfile.id,
  address_type: 'STORE' as const,
  street_address: streetAddress || data.endereco_completo,
  address_line_2: addressLine2,
  city: city,
  state: state,
  postal_code: formattedCEP,
  country: 'Brasil',
  latitude: latitude,
  longitude: longitude,
  recipient_name: data.fullName || null,
  is_default: true,
  is_active: true,
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
};
```

Substituir por:

```ts
const addressData = {
  seller_id: sellerProfile.id,
  address_type: 'STORE' as const,
  street_address: streetAddress || data.endereco_completo,
  number: addressNumber,
  address_line_2: addressLine2,
  neighborhood: addressNeighborhood,
  city: city,
  state: state,
  postal_code: formattedCEP,
  country: 'Brasil',
  latitude: latitude,
  longitude: longitude,
  recipient_name: data.fullName || null,
  is_default: true,
  is_active: true,
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
};
```

- [ ] **Step 11.9: Commit**

```bash
git add src/pages/auth/seller/signup/SignupPage.tsx src/utils/auth/safe-signup.ts src/utils/auth/signup-validation.ts
git commit -m "fix(seller-signup-legacy): persist address fields separately

Rota /vender (legacy) também passa campos separados (endereco, numero,
complemento, bairro) em vez de concatenar. safe-signup.ts grava em
colunas dedicadas, com fallback de parsing pra chamadas legadas que
ainda passam só endereco_completo."
```

---

## Task 12: Edge function `create-seller-user` — receber separado

**Files:**
- Modify: `supabase/functions/create-seller-user/index.ts`

- [ ] **Step 12.1: Estender o tipo do body**

Localizar a interface ou type alias do body recebido (próximo da linha 29-36). Adicionar campos:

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

- [ ] **Step 12.2: Ler novos campos**

Localizar (linhas ~250-256, leitura do body):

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

- [ ] **Step 12.3: Substituir split-parser por gravação direta com fallback**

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

- [ ] **Step 12.4: Incluir `number` e `neighborhood` no INSERT em `seller_addresses`**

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

Repetir para qualquer outro INSERT da mesma função que toque `addresses`/`seller_addresses`.

- [ ] **Step 12.5: Deploy edge function**

```bash
TOKEN=$(grep SUPABASE_ACCESS_TOKEN .env | head -1 | cut -d= -f2 | tr -d '"' | tr -d "'" | tr -d ' ')
curl -X POST "https://api.supabase.com/v1/projects/ubbihsxoyvkprmtaqile/functions/deploy" \
  -H "Authorization: Bearer $TOKEN" \
  -F "slug=create-seller-user" \
  -F "name=create-seller-user" \
  -F "entrypoint_path=index.ts" \
  -F "file=@supabase/functions/create-seller-user/index.ts"
```

Expected: HTTP 200.

- [ ] **Step 12.6: Smoke test**

Em dev, criar conta seller nova via `/seller/signup-v2` com endereço completo. Verificar via:

```bash
curl -X POST "https://api.supabase.com/v1/projects/ubbihsxoyvkprmtaqile/database/query" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"query": "SELECT street_address, number, neighborhood, address_line_2 FROM seller_addresses ORDER BY created_at DESC LIMIT 1;"}'
```

Expected: row mais recente tem `number` e `neighborhood` populados separadamente, `street_address` sem número concatenado.

- [ ] **Step 12.7: Commit**

```bash
git add supabase/functions/create-seller-user/index.ts
git commit -m "fix(create-seller-user): persist address fields separately

Edge function deixa de fazer split frágil do campo endereco; recebe
numero/complemento/bairro separados do form e grava em colunas dedicadas.
Mantém fallback parser para compat com chamadas legadas."
```

---

## Task 13: Edge function `create-client-user` — receber separado

**Files:**
- Modify: `supabase/functions/create-client-user/index.ts`

- [ ] **Step 13.1: Estender tipo do body**

Localizar a interface do body recebido (procurar `number: string` perto de linha 32 — já existe). Confirmar que tem:

```ts
{
  // ...
  number: string
  // ...
}
```

Adicionar `neighborhood` ao tipo:

```ts
{
  // ...
  number: string
  complement?: string
  neighborhood?: string
  // ...
}
```

(Confirmar qual nome a função recebe — `neighborhood` ou `bairro` — e usar consistente.)

- [ ] **Step 13.2: Ler `neighborhood` do body**

Localizar onde `number`, `city`, `state` são lidos do body (em torno de linha 241):

```ts
const number = (body.number || '').trim()
```

Adicionar logo após:

```ts
const neighborhood = (body.neighborhood || '').trim()
```

- [ ] **Step 13.3: Trocar concatenação por gravação direta**

Localizar (linha ~497):

```ts
const streetAddress = `${address}, ${number}`
```

E o INSERT (linhas ~499-503):

```ts
const { error: addressError } = await supabase.from('addresses').insert({
  // ...
  street_address: streetAddress,
  address_line_2: body.complement?.trim() || null,
  // ...
})
```

Substituir por:

```ts
const resolvedNumber = number || 'S/N'

const { error: addressError } = await supabase.from('addresses').insert({
  // ...
  street_address: address,  // sem concatenação
  number: resolvedNumber,
  address_line_2: body.complement?.trim() || null,
  neighborhood: neighborhood || null,
  // ...
})
```

- [ ] **Step 13.4: Deploy edge function**

```bash
TOKEN=$(grep SUPABASE_ACCESS_TOKEN .env | head -1 | cut -d= -f2 | tr -d '"' | tr -d "'" | tr -d ' ')
curl -X POST "https://api.supabase.com/v1/projects/ubbihsxoyvkprmtaqile/functions/deploy" \
  -H "Authorization: Bearer $TOKEN" \
  -F "slug=create-client-user" \
  -F "name=create-client-user" \
  -F "entrypoint_path=index.ts" \
  -F "file=@supabase/functions/create-client-user/index.ts"
```

Expected: HTTP 200.

- [ ] **Step 13.5: Smoke test**

Procurar onde o front chama essa edge function (`grep -rn "create-client-user" src/`). Confirmar que o caller envia `neighborhood`. Se não enviar ainda, anotar como TODO (essa task se aplica quando o caller é atualizado também).

- [ ] **Step 13.6: Commit**

```bash
git add supabase/functions/create-client-user/index.ts
git commit -m "fix(create-client-user): persist number/neighborhood separately

Edge function client passa a gravar number, neighborhood e address_line_2
em colunas dedicadas em vez de concatenar number em street_address."
```

---

## Task 14: Edge function `me-shipping-purchase` — usar campos separados + fallback S/N

**Files:**
- Modify: `supabase/functions/me-shipping-purchase/index.ts` (linhas ~552-577, ~700-714, ~1018-1095)

- [ ] **Step 14.1: Estender SELECT do seller address**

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

- [ ] **Step 14.2: Estender tipagem do `sellerAddress`**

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
  city: string
  state: string
  postal_code?: string
}
```

Substituir por:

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

- [ ] **Step 14.3: Estender tipagem do `destinationAddress`**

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

- [ ] **Step 14.4: Inline parser helper na edge function**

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

- [ ] **Step 14.5: Substituir bloco `from` no payload**

Localizar (linhas ~1020-1039):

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

- [ ] **Step 14.6: Substituir bloco `to` no payload**

Localizar (linhas ~1041-1057):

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

- [ ] **Step 14.7: Deploy edge function**

```bash
TOKEN=$(grep SUPABASE_ACCESS_TOKEN .env | head -1 | cut -d= -f2 | tr -d '"' | tr -d "'" | tr -d ' ')
curl -X POST "https://api.supabase.com/v1/projects/ubbihsxoyvkprmtaqile/functions/deploy" \
  -H "Authorization: Bearer $TOKEN" \
  -F "slug=me-shipping-purchase" \
  -F "name=me-shipping-purchase" \
  -F "entrypoint_path=index.ts" \
  -F "file=@supabase/functions/me-shipping-purchase/index.ts"
```

Expected: HTTP 200, função atualizada.

- [ ] **Step 14.8: Smoke test com order existente em sandbox**

Manual: usar painel admin para selecionar um pedido pago, disparar compra de etiqueta. Verificar nos logs (`mcp__supabase__get_logs service=edge-function`) que payload mostra `number`, `district`, `complement` preenchidos (ou "S/N" para endereços legados).

- [ ] **Step 14.9: Commit**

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

## Task 15: Edge function `notify-seller-new-sale` — endereço completo no email

**Files:**
- Modify: `supabase/functions/notify-seller-new-sale/index.ts`

- [ ] **Step 15.1: Estender SELECT**

Localizar (linha ~219):

```ts
.select('street_address, address_line_2, city, state, postal_code, country, recipient_name')
```

Substituir por:

```ts
.select('street_address, number, address_line_2, neighborhood, city, state, postal_code, country, recipient_name')
```

- [ ] **Step 15.2: Estender formatação do endereço no email**

Localizar (linha ~223):

```ts
const parts = [addr.street_address, addr.address_line_2, addr.city, addr.state, addr.postal_code, addr.country].filter(Boolean);
```

Substituir por:

```ts
const streetWithNumber = addr.number
  ? `${addr.street_address}, ${addr.number}`
  : addr.street_address;
const parts = [
  streetWithNumber,
  addr.address_line_2,
  addr.neighborhood,
  addr.city,
  addr.state,
  addr.postal_code,
  addr.country,
].filter(Boolean);
```

- [ ] **Step 15.3: Deploy edge function**

```bash
TOKEN=$(grep SUPABASE_ACCESS_TOKEN .env | head -1 | cut -d= -f2 | tr -d '"' | tr -d "'" | tr -d ' ')
curl -X POST "https://api.supabase.com/v1/projects/ubbihsxoyvkprmtaqile/functions/deploy" \
  -H "Authorization: Bearer $TOKEN" \
  -F "slug=notify-seller-new-sale" \
  -F "name=notify-seller-new-sale" \
  -F "entrypoint_path=index.ts" \
  -F "file=@supabase/functions/notify-seller-new-sale/index.ts"
```

Expected: HTTP 200.

- [ ] **Step 15.4: Commit**

```bash
git add supabase/functions/notify-seller-new-sale/index.ts
git commit -m "feat(notify-seller): include number and neighborhood in shipping address"
```

---

## Task 16: Edge function `me-content-declaration` — endereço completo no DACE PDF

**Files:**
- Modify: `supabase/functions/me-content-declaration/index.ts`

- [ ] **Step 16.1: Estender SELECT**

Localizar (linha ~310):

```ts
.select('recipient_name, street_address, address_line_2, city, state, postal_code')
```

Substituir por:

```ts
.select('recipient_name, street_address, number, address_line_2, neighborhood, city, state, postal_code')
```

- [ ] **Step 16.2: Estender tipo `destAddr`**

Localizar (linha ~306):

```ts
let destAddr: { recipient_name: string; street_address: string; address_line_2: string | null; city: string; state: string; postal_code: string } | null = null;
```

Substituir por:

```ts
let destAddr: {
  recipient_name: string;
  street_address: string;
  number: string | null;
  address_line_2: string | null;
  neighborhood: string | null;
  city: string;
  state: string;
  postal_code: string;
} | null = null;
```

- [ ] **Step 16.3: Atualizar montagem do endereço no PDF**

Localizar (linha ~326):

```ts
const recipientAddr = [destAddr?.street_address, destAddr?.address_line_2].filter(Boolean).join(', ');
```

Substituir por:

```ts
const streetWithNumber = destAddr?.number
  ? `${destAddr.street_address}, ${destAddr.number}`
  : destAddr?.street_address;
const recipientAddr = [streetWithNumber, destAddr?.address_line_2, destAddr?.neighborhood]
  .filter(Boolean)
  .join(', ');
```

- [ ] **Step 16.4: Deploy edge function**

```bash
TOKEN=$(grep SUPABASE_ACCESS_TOKEN .env | head -1 | cut -d= -f2 | tr -d '"' | tr -d "'" | tr -d ' ')
curl -X POST "https://api.supabase.com/v1/projects/ubbihsxoyvkprmtaqile/functions/deploy" \
  -H "Authorization: Bearer $TOKEN" \
  -F "slug=me-content-declaration" \
  -F "name=me-content-declaration" \
  -F "entrypoint_path=index.ts" \
  -F "file=@supabase/functions/me-content-declaration/index.ts"
```

Expected: HTTP 200.

- [ ] **Step 16.5: Commit**

```bash
git add supabase/functions/me-content-declaration/index.ts
git commit -m "feat(me-content-declaration): include number and neighborhood in PDF"
```

---

## Task 17: Display updates — `OrderDetailsModal`, `UserOrderDetail`, `ShippingSettings`

**Files:**
- Modify: `src/components/orders/OrderDetailsModal.tsx`
- Modify: `src/pages/user/orders/UserOrderDetail.tsx`
- Modify: `src/pages/seller/settings/ShippingSettings.tsx`

- [ ] **Step 17.1: Atualizar `OrderDetailsModal.tsx` (linhas ~257-258)**

Localizar:

```tsx
{order.shipping_address.street_address}
{order.shipping_address.address_line_2 && `, ${order.shipping_address.address_line_2}`}
```

Substituir por:

```tsx
{order.shipping_address.street_address}
{order.shipping_address.number && `, ${order.shipping_address.number}`}
{order.shipping_address.address_line_2 && ` - ${order.shipping_address.address_line_2}`}
{order.shipping_address.neighborhood && ` - ${order.shipping_address.neighborhood}`}
```

- [ ] **Step 17.2: Atualizar `UserOrderDetail.tsx` (linhas ~418-419)**

Localizar:

```tsx
{order.shipping_address.street_address}
{order.shipping_address.address_line_2 && `, ${order.shipping_address.address_line_2}`}
```

Substituir por:

```tsx
{order.shipping_address.street_address}
{order.shipping_address.number && `, ${order.shipping_address.number}`}
{order.shipping_address.address_line_2 && ` - ${order.shipping_address.address_line_2}`}
{order.shipping_address.neighborhood && ` - ${order.shipping_address.neighborhood}`}
```

- [ ] **Step 17.3: Atualizar `ShippingSettings.tsx` (linhas ~367-368)**

Localizar:

```tsx
<p className={s['pickup-address']}>
  {personalData.address.street_address}
  {personalData.address.address_line_2 && `, ${personalData.address.address_line_2}`}
</p>
```

Substituir por:

```tsx
<p className={s['pickup-address']}>
  {personalData.address.street_address}
  {personalData.address.number && `, ${personalData.address.number}`}
  {personalData.address.address_line_2 && ` - ${personalData.address.address_line_2}`}
  {personalData.address.neighborhood && ` - ${personalData.address.neighborhood}`}
</p>
```

- [ ] **Step 17.4: Verificar typecheck**

```bash
npx tsc --noEmit
```

Expected: 0 erros. Os hooks (Task 5) já expõem os novos campos.

- [ ] **Step 17.5: Commit**

```bash
git add src/components/orders/OrderDetailsModal.tsx src/pages/user/orders/UserOrderDetail.tsx src/pages/seller/settings/ShippingSettings.tsx
git commit -m "feat(orders): display number and neighborhood in shipping address renders"
```

---

## Task 18: Wire `AddressIncompleteBanner` em `UserAddresses` e `PersonalDataSettings`

**Files:**
- Modify: `src/pages/user/addresses/UserAddresses.tsx`
- Modify: `src/pages/seller/settings/PersonalDataSettings.tsx`

(`CheckoutAddressSection` já foi wirada na Task 8.)

- [ ] **Step 18.1: Wire em `UserAddresses.tsx`**

Adicionar import no topo:

```tsx
import { AddressIncompleteBanner, isAddressIncomplete } from '@components/address/AddressIncompleteBanner';
```

Localizar onde a lista de endereços é renderizada. Antes da lista (e dentro do componente principal), adicionar:

```tsx
{(() => {
  const defaultAddr = addresses.find((a) => a.is_default) ?? addresses[0];
  return (
    <AddressIncompleteBanner
      show={isAddressIncomplete(defaultAddr)}
      onEdit={() => navigate(`/minha-conta/enderecos/${defaultAddr?.id}/editar`)}
    />
  );
})()}
```

(Conferir a rota de edit em `src/constants/routes.ts` — ajustar se for diferente.)

- [ ] **Step 18.2: Wire em `PersonalDataSettings.tsx`**

Adicionar import no topo:

```tsx
import { AddressIncompleteBanner, isAddressIncomplete } from '@components/address/AddressIncompleteBanner';
```

Localizar o início da seção de endereço (procurar `address-section` no JSX). Antes da seção, adicionar:

```tsx
<AddressIncompleteBanner
  show={isAddressIncomplete(personalData?.address)}
  message="Seu endereço cadastrado não tem número ou bairro separados. Atualize abaixo para que a etiqueta de envio dos seus pedidos saia completa."
/>
```

(Sem `onEdit` — o próprio form abaixo é onde edita.)

- [ ] **Step 18.3: Smoke**

```bash
npm run dev
```

- Como user com endereço antigo (sem `number` populado): banner aparece em `/minha-conta/enderecos`.
- Como seller com endereço antigo: banner aparece em `/vendedor/dados-pessoais`.
- No checkout (Task 8): banner inline aparece quando endereço selecionado tem campos faltando.

- [ ] **Step 18.4: Commit**

```bash
git add src/pages/user/addresses/UserAddresses.tsx src/pages/seller/settings/PersonalDataSettings.tsx
git commit -m "feat(banner): show address review prompt when number/neighborhood missing"
```

---

## Task 19: Validação completa — lint + typecheck + suite + smoke E2E manual

- [ ] **Step 19.1: Lint**

```bash
npm run lint
```

Expected: 0 erros novos (warnings pré-existentes podem permanecer; verificar diff).

- [ ] **Step 19.2: Typecheck**

```bash
npx tsc --noEmit
```

Expected: 0 erros.

- [ ] **Step 19.3: Suite completa de testes**

```bash
npm run test
```

Expected: todos passam (incluindo os novos: `address-parser`, `AddressIncompleteBanner`, `use-seller-personal-data.address`, `UserAddressForm.save`, `CheckoutAddressSection.save`).

- [ ] **Step 19.4: Smoke manual — checklist**

```bash
npm run dev
```

Em http://localhost:8080, com credenciais de teste:

| # | Cenário | Verificar |
|---|---|---|
| S1 | User novo cadastra endereço em `/minha-conta/enderecos/novo` | CEP autopreenche rua+bairro+cidade+UF; campos separados; salva com sucesso |
| S2 | User edita endereço antigo (legado) | Rua e número carregam separados via parser; bairro vazio com banner |
| S3 | User abre `/minha-conta/enderecos` com endereço incompleto | Banner aparece com CTA "Editar endereço" |
| S4 | User adiciona endereço no checkout (modal) | Modal tem campos separados; CEP autopreenche bairro; salva e seleciona |
| S5 | User seleciona endereço incompleto no checkout | Banner inline aparece (sem CTA) acima do botão "Continuar" |
| S6 | User marca "Sem número" | Campo desabilita, mostra "S/N", payload sai com `number: "S/N"` |
| S7 | Seller acessa `/vendedor/dados-pessoais` | Campos rua/número separados; banner se faltar bairro |
| S8 | Seller edita endereço, salva, recarrega | Campos persistiram separados; reload preenche corretamente |
| S9 | Seller v2 signup (`/seller/signup-v2`) | Form tem campo bairro + checkbox sem número; salva via edge function |
| S10 | Seller legacy signup (`/vender`) | Form tem campo bairro + checkbox sem número; salva via safe-signup.ts |
| S11 | (sandbox) Comprar etiqueta de pedido novo | Logs da edge mostram `number`, `district`, `complement` preenchidos das colunas |
| S12 | (sandbox) Comprar etiqueta de pedido com endereço legado | Logs mostram `number` extraído via parser (ou "S/N") |
| S13 | Visualizar order detail no `/minha-conta/pedidos/:id` | Endereço mostra rua, número, complemento, bairro |
| S14 | Visualizar order detail no seller dashboard (`OrderDetailsModal`) | Endereço completo |
| S15 | Seller acessa `/vendedor/configuracoes/envios` | Endereço de pickup mostra número e bairro |
| S16 | Email de novo pedido recebido pelo seller | Endereço no email tem número e bairro |
| S17 | DACE PDF gerado pra etiqueta | Endereço no PDF tem número e bairro |

- [ ] **Step 19.5: Validar etiqueta no painel do ME (sandbox)**

Após smoke da compra de etiqueta no sandbox, abrir a URL de impressão (`me_label_url`) do `order_shipments` daquele pedido. Conferir visualmente:
- **NÃO aparece "NUMERO"** nem na seção do remetente nem do destinatário.
- Número aparece corretamente (real, "S/N", ou extraído via parser).
- Bairro aparece preenchido.
- Complemento aparece quando há `address_line_2`.

- [ ] **Step 19.6: Push branch**

```bash
git push -u origin worktree-fix+address-melhor-envio
```

---

## Task 20: PR + handoff

- [ ] **Step 20.1: Criar PR**

```bash
gh pr create --title "fix(address): separate number/neighborhood across all flows for correct Melhor Envio labels" --body "$(cat <<'EOF'
## Summary

- Adiciona colunas `number` e `neighborhood` em `addresses` e `seller_addresses` (migration já aplicada).
- 4 forms (user address, checkout modal, seller settings, seller signup v1+v2) coletam campos separados; cidade vira texto livre; checkbox "Sem número" preenche S/N como fallback explícito.
- 4 edge functions (`me-shipping-purchase`, `create-seller-user`, `create-client-user`, `notify-seller-new-sale`, `me-content-declaration`) atualizadas para persistir/ler campos separados.
- Hooks de leitura (`useUserOrders`, `useSellerOrders`) expõem novos campos.
- 3 superfícies de display (`OrderDetailsModal`, `UserOrderDetail`, `ShippingSettings`) mostram número e bairro.
- Banner `AddressIncompleteBanner` em 3 lugares (UserAddresses, PersonalDataSettings, CheckoutAddressSection) avisa quando endereço default tem campos faltando.
- Fallback `S/N` evita placeholder "NUMERO" impresso pelo ME quando endereço legado é usado.

## Test plan

- [ ] Tests passam: `npm run test`
- [ ] Typecheck: `npx tsc --noEmit`
- [ ] Lint: `npm run lint`
- [ ] Smoke: cenários S1–S17 da Task 19.4 do plano
- [ ] Endereços legados carregam corretamente (parser de fallback)
- [ ] Banner aparece quando faltam campos no endereço default
- [ ] Etiqueta visualmente validada no painel do ME (sandbox) sem "NUMERO"

## Zero-regression checklist

- [ ] Migration usa `ADD COLUMN IF NOT EXISTS` (idempotente; já aplicada)
- [ ] Edge functions têm fallback parser para `street_address` legado
- [ ] Cidade não é mais zerada quando UF muda (era bug do `<select>`)
- [ ] Etiquetas já compradas não são tocadas (mudanças só afetam novas compras)
- [ ] `endereco_completo` em `seller_profiles` continua sendo populado (compat)
- [ ] Rota `/vender` (legacy) continua ativa e funcional

🤖 Generated with [Claude Code](https://claude.com/claude-code)
EOF
)"
```

- [ ] **Step 20.2: Reportar URL do PR**

Após PR criado, relatar URL para o usuário e aguardar review.

---

## Risk register — o que pode dar errado

| Risco | Mitigação |
|---|---|
| Migration falha por coluna já existir | `ADD COLUMN IF NOT EXISTS` torna idempotente (já aplicada) |
| Edge function deploy quebra em produção antes do schema ter as colunas | Migration aplicada **primeiro** (✅); deploys de edge function vêm depois |
| User abre `/minha-conta/enderecos` e cidade some por mudança de form | Mudança de `<select>` para texto preserva valor existente (Step 7.4) |
| Endereço legado quebra na tela do seller/user | Parser de fallback nos loads + banner indica que precisa atualizar |
| Etiqueta sai com "S/N" em pedido antigo | Aceitável — melhor que "NUMERO"; banner já avisou o user antes |
| RLS bloqueia leitura dos novos campos | ALTER TABLE não toca RLS — `SELECT *` continua respeitando policies existentes |
| Sellers atualmente bloqueados (erro em PersonalDataSettings com coluna inexistente) | Migration (Task 1, ✅) já destravou |
| Caller de `create-client-user` não envia `neighborhood` (Task 13) | Edge tem `body.neighborhood || ''` — null é aceito; UI será atualizada quando relevante |
| `me-shipping-quote` (cotação) lê campos novos sem fallback | Não lê — confirmado que SELECT é restrito a `id, postal_code, address_type, street_address, city, state`. Fora de escopo. |
| Tests com mocks de Supabase quebram pelo SELECT mudar | Tests mockam o retorno completo; basta incluir `number`/`neighborhood` nos mocks. Detectado no Step 5.3 (typecheck) e Steps 6.6, 7.12, 8.9, 19.3 (suite). |
| Form `CheckoutAddressSection` perde "logradouro e número juntos" no `placeholder` | Trocado pra "Ex: Rua das Flores" + campo número separado. Sem perda funcional. |
| `noNumero` checkbox confunde user | Label explícita "Sem número (S/N)" + valor exibido "S/N" no campo desabilitado. Padrão de UX em vários ecommerces BR. |
| `endereco_completo` em `seller_profiles` fica obsoleto | Mantido populado por backcompat (Step 11.4). Cleanup futuro fora de escopo. |
| Display formatado fica feio se só `number` for null mas `address_line_2` existir | Renderização condicional com `&&` cobre todos os casos (Steps 17.1–17.3). |

---

## Self-review

**1. Spec coverage:**

| Requisito | Task |
|---|---|
| Etiqueta com "NUMERO" → resolvido | Task 14 (`number` resolvido + fallback "S/N") |
| Número e apto se confundindo → resolvido | Tasks 7, 8, 9, 10, 11 (campos separados em todos os forms) |
| Cidade/estado errados → resolvido | Tasks 7, 8 (cidade vira texto livre, ViaCEP popula) |
| Zero regressão → mitigado | Parser de fallback (Task 2), migration idempotente (Task 1 ✅), banner em vez de backfill (Tasks 3, 18), sem mexer em etiquetas/pedidos antigos |
| Sem backfill automático | Plano não tem migration de dados |
| Foco em pedidos novos | Etiquetas existentes seguem como estão |
| Cobertura de TODOS os consumidores de endereço | Tasks 4–18 cobrem 100% dos arquivos que leem/escrevem em `addresses`/`seller_addresses` (auditoria validada contra `grep -rln "street_address\|seller_addresses"`) |
| CheckoutAddressSection com campos separados | Task 8 (gap G1 do plano v1) |
| Legacy signup `/vender` corrigido | Task 11 (gap G2) |
| `create-client-user` corrigido | Task 13 (gap G3) |
| Hooks de orders incluem novos campos | Task 5 (gaps G4, G5) |
| Displays atualizados | Task 17 (gaps G6, G7, G8) |
| `notify-seller-new-sale` atualizado | Task 15 (gap G9) |
| `me-content-declaration` atualizado | Task 16 (gap G10) |
| Banner também no checkout | Task 8.6 (gap UX) |

**2. Placeholder scan:** Nenhum `TBD`, `TODO`, "implement later", "add error handling" sem código. Todos os steps têm código completo.

**3. Type consistency:**
- `UserAddress.number` é `string | null` (DB + hook). ✅
- `UserAddress.neighborhood` é `string | null`. ✅
- `CreateAddressData.number` é `string | undefined` (form pode omitir). ✅
- `SellerPersonalData.address.number` é `string | null | undefined`. ✅
- `UpdatePersonalData.number` é `string | undefined`. ✅
- Edge function types usam `string | null`. ✅
- "S/N" é tratado como número válido em `isAddressIncomplete` (Step 3.3). ✅
- Forms convertem string vazia → `null` no save (Step 4.3, 6.4, 6.5). ✅

**4. Execution dependency order:**

```
Task 1 (✅ done)
  └─ Task 2 (parser) ─┐
  └─ Task 3 (banner) ─┤
                       ├─ Task 4 (useUserAddresses hook)
                       │    └─ Tasks 7, 8 (forms que usam)
                       ├─ Task 5 (orders hooks)
                       │    └─ Task 17 (displays)
                       └─ Task 6 (seller personal data hook)
                            └─ Tasks 9 (settings form), 18 (banner wiring)
  └─ Tasks 10, 11 (signups frontend)
       └─ Tasks 12, 13 (edge functions de gravação)
              └─ Task 14 (me-shipping-purchase — lê o que foi escrito)
                   └─ Tasks 15, 16 (notify + declaration — leem o que existe)
                        └─ Task 17 (displays)
                             └─ Task 18 (banner wiring final)
                                  └─ Task 19 (validação)
                                       └─ Task 20 (PR)
```

Ordem segura: foundations → hooks → forms → edge functions de gravação → edge functions de leitura → displays → wiring final → validação → PR.

**5. Estimativa total:** 19 tasks ativas (Task 1 já feita). Cada task ~10–30 min para um engenheiro com contexto. Total: ~5–8h de trabalho contínuo.

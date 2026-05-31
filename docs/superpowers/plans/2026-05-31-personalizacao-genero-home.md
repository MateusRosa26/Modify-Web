# Personalização da home por preferência de gênero — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ranquear os feeds da home para usuários logados conforme uma preferência declarada de gênero (Feminino / Masculino / Tudo), capturada por um prompt na home e ajustável em "Dados pessoais", sem esconder produtos.

**Architecture:** Coluna `preferred_gender` na tabela `users` (distinta do `gender` de identidade). Função pura `rankByGenderPreference` faz partição estável `[matches, não-matches]` aplicada após uma busca over-fetch (3x) no hook `use-homepage-products`. Captura via componente novo `GenderPreferencePrompt` (reusa a mutation `useUserPersonalData`) + select novo em `UserPersonalData.tsx`. Preferência lida via `useProfile()` já cacheado, render otimista para evitar waterfall.

**Tech Stack:** React 19 + TypeScript + Vite + React Query + Supabase (PostgreSQL) + Vitest + React Testing Library. CSS Modules co-localizados.

**Spec:** `docs/superpowers/specs/2026-05-31-personalizacao-genero-home-design.md`

---

## Task 1: Migration — colunas em `users` + verificação de RLS

**Files:**
- Create: `supabase/migrations/20260531000000_add_user_gender_preference.sql`

**Pré-requisitos:** `.env` na raiz com `SUPABASE_ACCESS_TOKEN` (Management API). Project ref: `ubbihsxoyvkprmtaqile`.

- [ ] **Step 1: Extrair o access token do .env (tratando CRLF)**

Run:
```bash
TOKEN=$(awk -F= '/^SUPABASE_ACCESS_TOKEN=/ { gsub(/\r/,"",$2); print $2; exit }' /mnt/c/Users/mateu/OneDrive/Desktop/ModifyWeb/Modify-Web/.env)
test -n "$TOKEN" && echo "token ok (len=${#TOKEN})" || echo "FAIL: token vazio"
```
Expected: `token ok (len=...)`. Se vier vazio ou houver múltiplas linhas com o mesmo nome, refine o awk pra pegar a versão válida (memória de feedback `feedback_env_crlf_extraction` no `MEMORY.md`).

- [ ] **Step 2: Verificar policies de RLS na tabela `users`**

Run:
```bash
curl -sS -X POST "https://api.supabase.com/v1/projects/ubbihsxoyvkprmtaqile/database/query" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"query":"SELECT polname, CASE polcmd WHEN '\''r'\'' THEN '\''SELECT'\'' WHEN '\''w'\'' THEN '\''UPDATE'\'' WHEN '\''a'\'' THEN '\''INSERT'\'' WHEN '\''d'\'' THEN '\''DELETE'\'' ELSE polcmd::text END AS cmd, pg_get_expr(polqual, polrelid) AS using_expr, pg_get_expr(polwithcheck, polrelid) AS withcheck_expr FROM pg_policy WHERE polrelid = '\''public.users'\''::regclass ORDER BY polcmd, polname;"}'
```
Expected: JSON com array de policies. Anote especificamente a policy `cmd=UPDATE`. Casos esperados:
- ✅ Existe `UPDATE` com `using_expr` tipo `(auth.uid() = id)` e `withcheck_expr` também definido (cobre row inteira, incluindo colunas novas). Prossiga normalmente.
- ⚠️ Existe `UPDATE` mas `withcheck_expr` é NULL. Cobre nossos casos (PostgREST faz checagem só no USING para UPDATE quando WITH CHECK é null), mas adicione um comentário no SQL da migration sinalizando que o engenheiro deveria considerar adicionar WITH CHECK numa próxima passada (não bloqueia esta entrega).
- ❌ Não existe policy UPDATE. **PARE** e adicione no fim da migration do Step 3:
  ```sql
  CREATE POLICY users_self_update ON users FOR UPDATE
    USING (auth.uid() = id) WITH CHECK (auth.uid() = id);
  ```

- [ ] **Step 3: Criar o arquivo de migration**

Create `supabase/migrations/20260531000000_add_user_gender_preference.sql`:

```sql
-- User-level shopping preference for home ranking.
-- 'TODOS' is a USER preference (see everything, no boost, no inference).
-- It is intentionally distinct from product-level 'UNISEX' (product fits both genders).
-- Different axes, different tokens.

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS preferred_gender text,
  ADD COLUMN IF NOT EXISTS gender_prompt_dismissed_at timestamptz;

ALTER TABLE users
  ADD CONSTRAINT chk_preferred_gender
  CHECK (preferred_gender IS NULL OR preferred_gender IN ('FEMININO','MASCULINO','TODOS'));
```

(Se o Step 2 indicou que precisa criar policy UPDATE, anexar o `CREATE POLICY ...` no final.)

- [ ] **Step 4: Aplicar a migration no Supabase remoto**

Run:
```bash
SQL=$(cat /mnt/c/Users/mateu/OneDrive/Desktop/ModifyWeb/Modify-Web/supabase/migrations/20260531000000_add_user_gender_preference.sql)
curl -sS -X POST "https://api.supabase.com/v1/projects/ubbihsxoyvkprmtaqile/database/query" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  --data "$(jq -n --arg q "$SQL" '{query:$q}')"
```
Expected: resposta JSON sem `"error"`. Se devolver erro de `already exists` numa coluna (caso raro de re-execução), o `IF NOT EXISTS` cobre — a constraint pode duplicar, então remova o `ADD CONSTRAINT` se necessário e relance.

- [ ] **Step 5: Verificar que as colunas foram criadas**

Run:
```bash
curl -sS -X POST "https://api.supabase.com/v1/projects/ubbihsxoyvkprmtaqile/database/query" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"query":"SELECT column_name, data_type FROM information_schema.columns WHERE table_schema='\''public'\'' AND table_name='\''users'\'' AND column_name IN ('\''preferred_gender'\'','\''gender_prompt_dismissed_at'\'') ORDER BY column_name;"}'
```
Expected: 2 linhas — `gender_prompt_dismissed_at` (timestamp with time zone) e `preferred_gender` (text).

- [ ] **Step 6: Commitar a migration**

Run:
```bash
git add supabase/migrations/20260531000000_add_user_gender_preference.sql
git commit -m "$(cat <<'EOF'
feat(db): add preferred_gender and prompt dismissed columns to users

Migration for home gender personalization. Distinguishes user
shopping preference ('TODOS') from product-level UNISEX.

Co-Authored-By: Claude Opus 4.7 <noreply@anthropic.com>
EOF
)"
```

---

## Task 2: Estender tipos em `useUserPersonalData`

**Files:**
- Modify: `src/hooks/user/use-user-personal-data.ts`

Atualizar `UserPersonalData` (read) e `UpdateUserPersonalData` (write) pra incluir os novos campos, e adicionar ao `select(...)` do hook.

- [ ] **Step 1: Adicionar campos à interface `UserPersonalData`**

Edit `src/hooks/user/use-user-personal-data.ts`: na interface `UserPersonalData` (linhas 5-24), adicionar as duas linhas finais antes do `}`:
```ts
  preferred_gender?: 'FEMININO' | 'MASCULINO' | 'TODOS' | null;
  gender_prompt_dismissed_at?: string | null;
```

- [ ] **Step 2: Adicionar campos à interface `UpdateUserPersonalData`**

Na interface `UpdateUserPersonalData` (linhas 26-41), adicionar antes do `}`:
```ts
  preferred_gender?: 'FEMININO' | 'MASCULINO' | 'TODOS' | null;
  gender_prompt_dismissed_at?: string | null;
```

- [ ] **Step 3: Adicionar as colunas ao `select(...)` da query**

Na string do `.select(...)` (linhas 62-64), substituir:
```
"id, first_name, last_name, email, phone, birth_date, gender, instagram_handle, marketing_emails, email_notifications, is_email_verified, username, cpf, altura_cm, peso_kg, busto_cm, cintura_cm, quadril_cm"
```
por:
```
"id, first_name, last_name, email, phone, birth_date, gender, instagram_handle, marketing_emails, email_notifications, is_email_verified, username, cpf, altura_cm, peso_kg, busto_cm, cintura_cm, quadril_cm, preferred_gender, gender_prompt_dismissed_at"
```

- [ ] **Step 4: Verificar typecheck**

Run: `npx tsc --noEmit`
Expected: PASS (zero erros). Se houver erros relacionados a `preferred_gender`/`gender_prompt_dismissed_at` em outros arquivos, aborte e investigue.

- [ ] **Step 5: Commitar**

Run:
```bash
git add src/hooks/user/use-user-personal-data.ts
git commit -m "$(cat <<'EOF'
feat(user): expose preferred_gender fields in personal data hook

Co-Authored-By: Claude Opus 4.7 <noreply@anthropic.com>
EOF
)"
```

---

## Task 3: Função pura de ranking (TDD)

**Files:**
- Create: `src/utils/homepage/rank-by-gender-preference.ts`
- Create: `src/utils/homepage/__tests__/rank-by-gender-preference.test.ts`

- [ ] **Step 1: Escrever o arquivo de teste (falhando)**

Create `src/utils/homepage/__tests__/rank-by-gender-preference.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { rankByGenderPreference } from '../rank-by-gender-preference';

type P = { id: string; genders?: string[] | null };
const F: P = { id: 'f', genders: ['FEMININO'] };
const M: P = { id: 'm', genders: ['MASCULINO'] };
const U: P = { id: 'u', genders: ['FEMININO', 'MASCULINO'] };
const N: P = { id: 'n', genders: null };
const E: P = { id: 'e', genders: [] };

describe('rankByGenderPreference', () => {
  it('passthrough quando pref é null', () => {
    const out = rankByGenderPreference([F, M, U], null, 10);
    expect(out.map(p => p.id)).toEqual(['f', 'm', 'u']);
  });

  it('passthrough quando pref é TODOS', () => {
    const out = rankByGenderPreference([F, M, U], 'TODOS', 10);
    expect(out.map(p => p.id)).toEqual(['f', 'm', 'u']);
  });

  it('passthrough corta no displayLimit', () => {
    const out = rankByGenderPreference([F, M, U], null, 2);
    expect(out.map(p => p.id)).toEqual(['f', 'm']);
  });

  it('FEMININO: femininos e unissex no topo, masculinos no fim, ordem estável', () => {
    const input = [M, F, U, M, F];
    const out = rankByGenderPreference(input, 'FEMININO', 10);
    expect(out.map(p => p.id)).toEqual(['f', 'u', 'f', 'm', 'm']);
  });

  it('MASCULINO: masculinos e unissex no topo, femininos no fim, ordem estável', () => {
    const input = [F, M, U, F, M];
    const out = rankByGenderPreference(input, 'MASCULINO', 10);
    expect(out.map(p => p.id)).toEqual(['m', 'u', 'm', 'f', 'f']);
  });

  it('produtos sem genders (null/undefined/[]) vão pro grupo "others"', () => {
    const input = [N, F, E, M];
    const out = rankByGenderPreference(input, 'FEMININO', 10);
    expect(out.map(p => p.id)).toEqual(['f', 'n', 'e', 'm']);
  });

  it('corta no displayLimit após reordenar', () => {
    const input = [M, M, M, F, U]; // 3 not-match, 2 match
    const out = rankByGenderPreference(input, 'FEMININO', 3);
    expect(out.map(p => p.id)).toEqual(['f', 'u', 'm']);
  });

  it('displayLimit maior que products.length retorna tudo', () => {
    const out = rankByGenderPreference([F, M], 'FEMININO', 100);
    expect(out).toHaveLength(2);
  });

  it('lista vazia retorna lista vazia', () => {
    expect(rankByGenderPreference([], 'FEMININO', 10)).toEqual([]);
  });

  it('unissex é match de qualquer preferência', () => {
    const outF = rankByGenderPreference([M, U], 'FEMININO', 10);
    expect(outF.map(p => p.id)).toEqual(['u', 'm']);
    const outM = rankByGenderPreference([F, U], 'MASCULINO', 10);
    expect(outM.map(p => p.id)).toEqual(['u', 'f']);
  });
});

describe('computeFetchLimit', () => {
  it('passa o limit cru quando pref é null (anônimo / sem preferência)', () => {
    expect(computeFetchLimit(10, null)).toBe(10);
  });

  it('passa o limit cru quando pref é TODOS', () => {
    expect(computeFetchLimit(10, 'TODOS')).toBe(10);
  });

  it('aplica over-fetch 3x quando pref é FEMININO', () => {
    expect(computeFetchLimit(10, 'FEMININO')).toBe(30);
  });

  it('aplica over-fetch 3x quando pref é MASCULINO', () => {
    expect(computeFetchLimit(10, 'MASCULINO')).toBe(30);
  });
});
```

E adicionar o import no topo:
```ts
import { rankByGenderPreference, computeFetchLimit } from '../rank-by-gender-preference';
```

- [ ] **Step 2: Rodar o teste pra verificar que falha**

Run: `npx vitest run src/utils/homepage/__tests__/rank-by-gender-preference.test.ts`
Expected: FAIL com erro tipo "Cannot find module '../rank-by-gender-preference'" ou similar.

- [ ] **Step 3: Implementar a função**

Create `src/utils/homepage/rank-by-gender-preference.ts`:
```ts
export type GenderPreference = 'FEMININO' | 'MASCULINO' | 'TODOS' | null;

type Rankable = { genders?: string[] | null };

/** Quantos candidatos buscar por unidade de exibição quando há preferência ativa.
 *  Ancorado no limit real da home (10). 3x dá folga para uma seção começar
 *  enviesada sem deixar o feed do gênero preferido raso. */
export const GENDER_RANK_OVERFETCH = 3;

/**
 * Decide quantos produtos buscar do servidor: aplica over-fetch só quando há uma
 * preferência ATIVA (FEMININO/MASCULINO). Para `null` / `TODOS` (anônimo ou
 * usuário que quer ver tudo), busca direto o `limit` — zero custo extra.
 */
export function computeFetchLimit(limit: number, pref: GenderPreference): number {
  const active = pref === 'FEMININO' || pref === 'MASCULINO';
  return active ? limit * GENDER_RANK_OVERFETCH : limit;
}

/**
 * Partição estável: produtos cujo `genders` contém `pref` (ou unissex, que sempre
 * casa) ficam no topo; os demais — incluindo `genders` null/undefined/[] — vão pro
 * fim. Nada é escondido. Quando `pref` é null ou 'TODOS' (sinal explícito de "ver
 * tudo"), a função é passthrough. Corte final em `displayLimit`.
 */
export function rankByGenderPreference<T extends Rankable>(
  products: T[],
  pref: GenderPreference,
  displayLimit: number,
): T[] {
  if (pref == null || pref === 'TODOS') {
    return products.slice(0, displayLimit);
  }
  const matches: T[] = [];
  const others: T[] = [];
  for (const p of products) {
    if (p.genders && p.genders.includes(pref)) {
      matches.push(p);
    } else {
      others.push(p);
    }
  }
  return [...matches, ...others].slice(0, displayLimit);
}
```

- [ ] **Step 4: Rodar o teste pra verificar que passa**

Run: `npx vitest run src/utils/homepage/__tests__/rank-by-gender-preference.test.ts`
Expected: PASS (14 testes — 10 de `rankByGenderPreference` + 4 de `computeFetchLimit`).

- [ ] **Step 5: Commitar**

Run:
```bash
git add src/utils/homepage/rank-by-gender-preference.ts src/utils/homepage/__tests__/rank-by-gender-preference.test.ts
git commit -m "$(cat <<'EOF'
feat(homepage): add pure rankByGenderPreference utility

Stable partition matching genders + unissex on top, never hides
products. Passthrough for null/'TODOS' preferences.

Co-Authored-By: Claude Opus 4.7 <noreply@anthropic.com>
EOF
)"
```

---

## Task 4: Integrar over-fetch + rerank em `use-homepage-products`

**Files:**
- Modify: `src/hooks/homepage/use-homepage-products.ts`

A função pura já está testada; aqui só é integração. O rerank entra **após** filtros/sort client-side de promoções e **antes** da resolução de color swatches (que passa a operar sobre o resultado já cortado).

- [ ] **Step 1: Importar a função pura, o helper e o hook de profile**

Edit `src/hooks/homepage/use-homepage-products.ts`: no topo, adicionar aos imports existentes:
```ts
import {
  rankByGenderPreference,
  computeFetchLimit,
  type GenderPreference,
} from '@utils/homepage/rank-by-gender-preference';
import { useProfile } from '@hooks/profile/use-profile';
```

- [ ] **Step 2: Ler a preferência via `useProfile` e incluir na queryKey**

Dentro de `useHomepageProducts`, logo após `const { section, limit = 20, enabled = true } = options;`, adicionar:
```ts
const { profile, isLoading: profileLoading } = useProfile();
const pref: GenderPreference =
  profileLoading || !profile?.preferred_gender ? null : profile.preferred_gender;
const fetchLimit = computeFetchLimit(limit, pref);
```

Em seguida, atualizar a `queryKey` (linha 69) para incluir `pref`:
```ts
queryKey: ['homepage-products', section, limit, pref],
```

- [ ] **Step 3: Trocar `.limit(limit)` por `.limit(fetchLimit)`**

Na linha que diz `query = query.limit(limit);` (linha ~158), substituir por:
```ts
query = query.limit(fetchLimit);
```

- [ ] **Step 4: Aplicar o rerank ANTES da resolução de swatches**

Imediatamente antes de `const swatches = await resolveProductsColorSwatches(processedData);` (linha ~224), inserir:
```ts
// Rerank por gênero (passthrough para null/'TODOS') e corte no limit de exibição.
// Roda DEPOIS dos filtros/sort client-side de promoções e ANTES do swatches resolve
// (assim swatches roda só sobre os produtos que serão exibidos).
processedData = rankByGenderPreference(processedData, pref, limit);
```

⚠️ **Atenção:** confirmar que a declaração de `processedData` é `let` (não `const`). Olhe a linha `let processedData = data.map(...)` (linha ~171) — já é `let`, então a reatribuição funciona.

- [ ] **Step 5: Verificar typecheck e lint**

Run em paralelo:
```bash
npx tsc --noEmit
npm run lint
```
Expected: ambos PASS, ou só warnings preexistentes não relacionados.

- [ ] **Step 6: Rodar todos os testes existentes pra garantir que nada quebrou**

Run: `npm run test`
Expected: PASS. Caso algum teste preexistente do hook quebre por causa do novo retorno do `useProfile` mockado, ajuste o mock conforme o padrão usado nesse teste.

- [ ] **Step 7: Commitar**

Run:
```bash
git add src/hooks/homepage/use-homepage-products.ts
git commit -m "$(cat <<'EOF'
feat(homepage): apply gender preference ranking with over-fetch

Reads preferred_gender from useProfile, over-fetches 3x candidates
when FEMININO/MASCULINO is set, applies rankByGenderPreference
after section-specific processing and before color swatch
resolution. Passthrough for anonymous / null / 'TODOS'.

Co-Authored-By: Claude Opus 4.7 <noreply@anthropic.com>
EOF
)"
```

---

## Task 5: Componente `GenderPreferencePrompt` (TDD)

**Files:**
- Create: `src/components/home/GenderPreferencePrompt/GenderPreferencePrompt.tsx`
- Create: `src/components/home/GenderPreferencePrompt/GenderPreferencePrompt.module.css`
- Create: `src/components/home/GenderPreferencePrompt/__tests__/GenderPreferencePrompt.test.tsx`

- [ ] **Step 1: Escrever o teste do componente (falhando)**

Create `src/components/home/GenderPreferencePrompt/__tests__/GenderPreferencePrompt.test.tsx`:
```tsx
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { GenderPreferencePrompt } from '../GenderPreferencePrompt';

const mockMutateAsync = vi.fn();
const mockInvalidateQueries = vi.fn();

vi.mock('@contexts/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'u1' } }),
}));

const profileMock = vi.fn();
vi.mock('@hooks/profile/use-profile', () => ({
  useProfile: () => profileMock(),
}));

vi.mock('@hooks/user/use-user-personal-data', () => ({
  useUserPersonalData: () => ({
    updatePersonalData: { mutateAsync: mockMutateAsync },
  }),
}));

vi.mock('@tanstack/react-query', async () => {
  const actual = await vi.importActual<typeof import('@tanstack/react-query')>('@tanstack/react-query');
  return {
    ...actual,
    useQueryClient: () => ({ invalidateQueries: mockInvalidateQueries }),
  };
});

const renderPrompt = () => {
  const qc = new QueryClient();
  return render(
    <QueryClientProvider client={qc}>
      <GenderPreferencePrompt />
    </QueryClientProvider>,
  );
};

beforeEach(() => {
  mockMutateAsync.mockReset();
  mockMutateAsync.mockResolvedValue(undefined);
  mockInvalidateQueries.mockReset();
  profileMock.mockReset();
});

describe('GenderPreferencePrompt', () => {
  it('não renderiza enquanto o profile carrega', () => {
    profileMock.mockReturnValue({ profile: null, isLoading: true });
    const { container } = renderPrompt();
    expect(container).toBeEmptyDOMElement();
  });

  it('não renderiza quando preferred_gender já está definido', () => {
    profileMock.mockReturnValue({
      profile: { preferred_gender: 'FEMININO', gender_prompt_dismissed_at: null, gender: null },
      isLoading: false,
    });
    const { container } = renderPrompt();
    expect(container).toBeEmptyDOMElement();
  });

  it('não renderiza quando o prompt já foi dispensado', () => {
    profileMock.mockReturnValue({
      profile: { preferred_gender: null, gender_prompt_dismissed_at: '2026-01-01T00:00:00Z', gender: null },
      isLoading: false,
    });
    const { container } = renderPrompt();
    expect(container).toBeEmptyDOMElement();
  });

  it('renderiza para elegível e destaca a sugestão pela identidade FEMININO', () => {
    profileMock.mockReturnValue({
      profile: { preferred_gender: null, gender_prompt_dismissed_at: null, gender: 'FEMININO' },
      isLoading: false,
    });
    renderPrompt();
    const fem = screen.getByRole('button', { name: 'Feminino' });
    const masc = screen.getByRole('button', { name: 'Masculino' });
    expect(fem.className).toMatch(/suggested/);
    expect(masc.className).not.toMatch(/suggested/);
  });

  it('PREFIRO_NAO_INFORMAR não pré-destaca nada', () => {
    profileMock.mockReturnValue({
      profile: { preferred_gender: null, gender_prompt_dismissed_at: null, gender: 'PREFIRO_NAO_INFORMAR' },
      isLoading: false,
    });
    renderPrompt();
    expect(screen.getByRole('button', { name: 'Feminino' }).className).not.toMatch(/suggested/);
    expect(screen.getByRole('button', { name: 'Masculino' }).className).not.toMatch(/suggested/);
  });

  it('clicar em Masculino grava preferred_gender e invalida homepage-products', async () => {
    profileMock.mockReturnValue({
      profile: { preferred_gender: null, gender_prompt_dismissed_at: null, gender: null },
      isLoading: false,
    });
    renderPrompt();
    await userEvent.click(screen.getByRole('button', { name: 'Masculino' }));
    expect(mockMutateAsync).toHaveBeenCalledWith({ preferred_gender: 'MASCULINO' });
    expect(mockInvalidateQueries).toHaveBeenCalledWith({ queryKey: ['homepage-products'] });
  });

  it('fechar grava gender_prompt_dismissed_at', async () => {
    profileMock.mockReturnValue({
      profile: { preferred_gender: null, gender_prompt_dismissed_at: null, gender: null },
      isLoading: false,
    });
    renderPrompt();
    await userEvent.click(screen.getByRole('button', { name: 'Fechar' }));
    expect(mockMutateAsync).toHaveBeenCalledTimes(1);
    const arg = mockMutateAsync.mock.calls[0][0];
    expect(typeof arg.gender_prompt_dismissed_at).toBe('string');
    expect(arg.gender_prompt_dismissed_at).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  });
});
```

- [ ] **Step 2: Rodar o teste — deve falhar (componente não existe)**

Run: `npx vitest run src/components/home/GenderPreferencePrompt/__tests__/GenderPreferencePrompt.test.tsx`
Expected: FAIL com "Cannot find module '../GenderPreferencePrompt'".

- [ ] **Step 3: Criar o CSS module**

Create `src/components/home/GenderPreferencePrompt/GenderPreferencePrompt.module.css`:
```css
.prompt {
  position: relative;
  margin: 16px auto;
  padding: 20px 24px;
  background: var(--color-bg-card, #fff);
  border: 1px solid var(--color-border, #ececec);
  border-radius: 12px;
  max-width: 720px;
  box-shadow: 0 2px 8px rgba(0,0,0,.04);
}

.close {
  position: absolute;
  top: 8px;
  right: 8px;
  background: transparent;
  border: 0;
  width: 32px;
  height: 32px;
  cursor: pointer;
  font-size: 20px;
  line-height: 1;
  color: var(--color-text-muted, #888);
}

.title {
  margin: 0 0 4px;
  font-size: 18px;
  font-weight: 600;
  color: var(--color-text, #1a1a1a);
}

.subtitle {
  margin: 0 0 16px;
  font-size: 14px;
  color: var(--color-text-muted, #666);
}

.actions {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.option {
  flex: 1 1 auto;
  min-width: 120px;
  padding: 10px 16px;
  border-radius: 8px;
  border: 1px solid var(--color-border, #ddd);
  background: #fff;
  cursor: pointer;
  font-size: 14px;
  font-weight: 500;
  transition: background .15s, border-color .15s;
}

.option:hover {
  background: var(--color-bg-hover, #fafafa);
}

.suggested {
  border-color: #e6a57e;
  background: rgba(230, 165, 126, .08);
}
```

- [ ] **Step 4: Implementar o componente**

Create `src/components/home/GenderPreferencePrompt/GenderPreferencePrompt.tsx`:
```tsx
import React from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@contexts/AuthContext';
import { useProfile } from '@hooks/profile/use-profile';
import { useUserPersonalData } from '@hooks/user/use-user-personal-data';
import s from './GenderPreferencePrompt.module.css';

type PreferenceValue = 'FEMININO' | 'MASCULINO' | 'TODOS';

const GENDER_TO_SEED: Record<string, PreferenceValue | null> = {
  FEMININO: 'FEMININO',
  MASCULINO: 'MASCULINO',
  PREFIRO_NAO_INFORMAR: null,
};

export const GenderPreferencePrompt: React.FC = () => {
  const { user } = useAuth();
  const { profile, isLoading } = useProfile();
  const { updatePersonalData } = useUserPersonalData();
  const queryClient = useQueryClient();

  if (!user || isLoading || !profile) return null;
  if (profile.preferred_gender != null) return null;
  if (profile.gender_prompt_dismissed_at != null) return null;

  const seeded: PreferenceValue | null =
    profile.gender ? GENDER_TO_SEED[profile.gender] ?? null : null;

  const choose = async (value: PreferenceValue) => {
    await updatePersonalData.mutateAsync({ preferred_gender: value });
    queryClient.invalidateQueries({ queryKey: ['homepage-products'] });
  };

  const dismiss = async () => {
    await updatePersonalData.mutateAsync({
      gender_prompt_dismissed_at: new Date().toISOString(),
    });
  };

  return (
    <section className={s.prompt} aria-label="Preferência de vitrine">
      <button
        type="button"
        aria-label="Fechar"
        className={s.close}
        onClick={dismiss}
      >×</button>
      <h3 className={s.title}>Pra quem você costuma comprar?</h3>
      <p className={s.subtitle}>Vamos priorizar essas peças na sua vitrine. Nada é escondido.</p>
      <div className={s.actions}>
        <button
          type="button"
          onClick={() => choose('FEMININO')}
          className={`${s.option} ${seeded === 'FEMININO' ? s.suggested : ''}`.trim()}
        >Feminino</button>
        <button
          type="button"
          onClick={() => choose('MASCULINO')}
          className={`${s.option} ${seeded === 'MASCULINO' ? s.suggested : ''}`.trim()}
        >Masculino</button>
        <button
          type="button"
          onClick={() => choose('TODOS')}
          className={s.option}
        >Tudo</button>
      </div>
    </section>
  );
};
```

- [ ] **Step 5: Rodar o teste pra confirmar PASS**

Run: `npx vitest run src/components/home/GenderPreferencePrompt/__tests__/GenderPreferencePrompt.test.tsx`
Expected: PASS (7 testes).

- [ ] **Step 6: Commitar**

Run:
```bash
git add src/components/home/GenderPreferencePrompt/
git commit -m "$(cat <<'EOF'
feat(home): add GenderPreferencePrompt component

Dismissable card capturing user gender preference. Seeds the
suggested option from existing users.gender identity, reuses the
useUserPersonalData mutation, and invalidates homepage-products
after selection.

Co-Authored-By: Claude Opus 4.7 <noreply@anthropic.com>
EOF
)"
```

---

## Task 6: Montar o prompt em `MarketplacePage`

**Files:**
- Modify: `src/pages/home/MarketplacePage.tsx`

Inserir o componente entre a seção "Lojas" e a seção "Favoritos" (que renderiza `trendingProducts`).

- [ ] **Step 1: Adicionar o import**

Edit `src/pages/home/MarketplacePage.tsx`: na seção de imports (topo do arquivo), adicionar:
```ts
import { GenderPreferencePrompt } from '@components/home/GenderPreferencePrompt/GenderPreferencePrompt';
```

- [ ] **Step 2: Inserir o componente antes da seção "Favoritos"**

No JSX, localizar o comentário `{/* Recomendados */}` (linha ~235, logo antes de `<section className="marketplace-section products-section">`). Inserir imediatamente acima:
```tsx
            <GenderPreferencePrompt />

            {/* Recomendados */}
```

- [ ] **Step 3: Verificar typecheck**

Run: `npx tsc --noEmit`
Expected: PASS.

- [ ] **Step 4: Commitar**

Run:
```bash
git add src/pages/home/MarketplacePage.tsx
git commit -m "$(cat <<'EOF'
feat(home): mount GenderPreferencePrompt above trending feed

Co-Authored-By: Claude Opus 4.7 <noreply@anthropic.com>
EOF
)"
```

---

## Task 7: Select de preferência em "Dados pessoais"

**Files:**
- Modify: `src/pages/user/personal-data/UserPersonalData.tsx`

Adicionar um `<select>` "Preferência da vitrine" com 3 opções (`FEMININO`, `MASCULINO`, `TODOS`) — `null` não é exposto (ver decisão na seção 6.2 do spec).

- [ ] **Step 1: Localizar o padrão do select de `gender` no arquivo**

Abra `src/pages/user/personal-data/UserPersonalData.tsx` em torno das linhas 465-480 (existem: label "gender", select com `value={formData.gender}`, options FEMININO/MASCULINO/PREFIRO_NAO_INFORMAR, mensagem de erro `errors.gender`). Esse é o padrão a copiar.

- [ ] **Step 2: Adicionar `preferred_gender` ao estado inicial e ao reset**

No `useState<{...}>({ ... })` inicial (em torno da linha 23, onde aparece `gender: ''`), adicionar:
```ts
preferred_gender: '',
```

E no `useEffect` que faz `setFormData({ ... })` quando `personalData` chega (em torno da linha 74, onde aparece `gender: personalData.gender || ''`), adicionar:
```ts
preferred_gender: personalData.preferred_gender || '',
```

- [ ] **Step 3: Incluir `preferred_gender` no payload do submit**

No handler que constrói o `updates` para `updatePersonalData` (em torno da linha 204, onde aparece o `gender: (...)`), adicionar **logo após** essa linha:
```ts
preferred_gender: (formData.preferred_gender === 'FEMININO' || formData.preferred_gender === 'MASCULINO' || formData.preferred_gender === 'TODOS') ? formData.preferred_gender : null,
```

- [ ] **Step 4: Renderizar o select novo no JSX**

Logo após o bloco do select de `gender` (que termina na linha do `{errors.gender && <span ...>}`, ~linha 480), inserir o novo bloco copiando o padrão:
```tsx
          <div>
            <label htmlFor="preferred_gender" className="form-label">
              Preferência da vitrine
            </label>
            <select
              id="preferred_gender"
              name="preferred_gender"
              value={formData.preferred_gender}
              onChange={handleChange}
              className="form-input"
            >
              <option value="">Selecione…</option>
              <option value="FEMININO">Feminino</option>
              <option value="MASCULINO">Masculino</option>
              <option value="TODOS">Tudo</option>
            </select>
            <small style={{ display: 'block', marginTop: 4, color: '#666', fontSize: 12 }}>
              Influencia a ordem dos produtos na home. Não esconde nada.
            </small>
          </div>
```

⚠️ Se houver um `handleChange` no arquivo (compartilhado pelos outros campos), ele cobre automaticamente. Caso o arquivo use handlers individuais, replique o padrão do `gender` para `preferred_gender`.

- [ ] **Step 5: Verificar typecheck**

Run: `npx tsc --noEmit`
Expected: PASS.

- [ ] **Step 6: Invalidar `homepage-products` no call site do submit**

A invalidação fica no handler de submit (não na hook genérica, para não acoplar `useUserPersonalData` às concerns da home). Localize o handler que chama `updatePersonalData.mutate(...)` / `mutateAsync(...)` em `UserPersonalData.tsx` e, no `onSuccess` da mutation OU após o `await mutateAsync(...)`, adicione:

```ts
queryClient.invalidateQueries({ queryKey: ['homepage-products'] });
```

(Importar `useQueryClient` de `@tanstack/react-query` no topo do arquivo, se ainda não estiver. Instanciar `const queryClient = useQueryClient();` no início do componente.)

Justificativa: o prompt do Task 5 já faz sua própria invalidação; aqui cobrimos o caminho de edição via configurações.

- [ ] **Step 7: Verificar typecheck**

Run: `npx tsc --noEmit`
Expected: PASS.

- [ ] **Step 8: Commitar**

Run:
```bash
git add src/pages/user/personal-data/UserPersonalData.tsx
git commit -m "$(cat <<'EOF'
feat(user): add preferred_gender select to personal data form

Three explicit options (FEMININO/MASCULINO/TODOS); null is not
exposed to avoid re-engaging Phase 2 inference for users who
explicitly opted into 'see everything'. Submit handler invalidates
homepage-products so the feed re-ranks on save.

Co-Authored-By: Claude Opus 4.7 <noreply@anthropic.com>
EOF
)"
```

---

## Task 8: Lint + typecheck + suíte completa + verificação manual

**Files:** (nenhum modificado)

- [ ] **Step 1: Rodar lint, typecheck e testes em série**

Run:
```bash
npm run lint && npx tsc --noEmit && npm run test
```
Expected: tudo PASS. Se um teste preexistente falhar por causa de um mock do `useProfile` que agora é chamado de dentro de `use-homepage-products`, ajuste o mock seguindo o padrão dos outros mocks daquele teste.

- [ ] **Step 2: Subir o dev server**

Run: `npm run dev`
Expected: servidor em `http://localhost:8080`. Manter rodando.

- [ ] **Step 3: Verificar como anônimo**

Abrir `http://localhost:8080/` numa aba anônima:
- Home renderiza idêntica à versão pré-feature.
- Prompt **não** aparece.
- DevTools → Network: queries `from('users')` extras **não** acontecem.

- [ ] **Step 4: Verificar como conta FEMININO**

Logar com a credencial de teste FEMININO (ver `reference_test_credentials.md` no `MEMORY.md`). Resetar a coluna `preferred_gender` desta conta pra `NULL` antes do teste, se preciso, via Management API:
```bash
curl -sS -X POST "https://api.supabase.com/v1/projects/ubbihsxoyvkprmtaqile/database/query" \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"query":"UPDATE users SET preferred_gender = NULL, gender_prompt_dismissed_at = NULL WHERE email = '\''<EMAIL_FEMININO>'\'';"}'
```
(⚠️ Memória de regra: NUNCA modificar Supabase sem confirmação explícita do user. Como este é setup de teste manual e o user já aprovou o plano, prosseguir; em outros cenários, confirmar antes.)
- Abrir home: prompt aparece com a opção **Feminino destacada** (seed pela identidade).
- Clicar em "Feminino": prompt some, feed se reordena (produtos femininos/unissex em cima).
- Recarregar: prompt continua sem aparecer; ordem se mantém.

- [ ] **Step 5: Verificar como conta MASCULINO**

Mesmo fluxo da Task 8 Step 4, com credencial de teste MASCULINO. Esperado: feed re-ranqueia com produtos masculinos/unissex no topo após escolha. Confirme que produtos femininos **ainda aparecem** abaixo (rank, não filtro).

- [ ] **Step 6: Verificar "Tudo" e dismiss**

Em outra conta sem preferência: clicar em "Tudo" → prompt some, feed igual ao anônimo (passthrough).
Em outra conta sem preferência: clicar no "X" → prompt some, feed igual ao anônimo. Recarregar: prompt continua sem aparecer.

- [ ] **Step 7: Verificar settings**

Em `/perfil/dados-pessoais` (ou rota equivalente da `UserPersonalData`): trocar a "Preferência da vitrine" de Feminino → Tudo, salvar, voltar pra home → feed deve voltar ao passthrough.

- [ ] **Step 8: Commit final (se houver ajustes nascidos da verificação manual)**

Se nenhum ajuste foi necessário, pular este step. Caso contrário, fazer commit incremental descrevendo o ajuste.

---

## Critérios de "pronto"

A Fase 1 é considerada entregue quando:
1. ✅ Suíte completa passa (`npm run test`, `npm run lint`, `tsc --noEmit`).
2. ✅ Migration aplicada e colunas verificadas no DB remoto.
3. ✅ Verificação manual nos 4 cenários (anônimo, FEMININO, MASCULINO, TODOS+dismiss).
4. ✅ Todos os commits seguem o padrão `type(scope): mensagem` + co-author Claude.

Fase 2 (inferência comportamental) **NÃO** está nesta entrega — ver seção 11 do spec.

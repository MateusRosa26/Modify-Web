# Personalização da home por preferência de gênero

**Data:** 2026-05-31
**Status:** Design aprovado, pronto para plano de implementação
**Escopo:** Ranquear os produtos da homepage para usuários logados conforme sua preferência declarada de gênero (Feminino / Masculino / Tudo), com captura via prompt na home e ajuste em "Dados pessoais".

---

## 1. Decisões fechadas (já alinhadas no brainstorming)

| # | Decisão | Implicação |
|---|---|---|
| 1 | **Híbrido**: explícito + comportamental | Captura explícita agora; inferência comportamental fica para Fase 2 (esboçada na seção 11). |
| 2 | **Ranquear, nunca esconder** | Produtos do gênero preferido sobem; os outros aparecem mais abaixo. Nada é filtrado. |
| 3 | Captura: **prompt dismissable na home + campo nas configurações** | Duas superfícies; uma para captação, outra para edição. |
| 4 | **Explícito sempre manda**; comportamento só preenche quem nunca escolheu | A inferência (Fase 2) jamais sobrescreve um valor explícito (inclusive `'TODOS'`). |
| 5 | **Sinal separado** do `users.gender` de identidade | Nova coluna `preferred_gender` distingue "quem sou" de "o que quero comprar". |
| 6 | Mecanismo de ranking: **over-fetch + reorder no cliente** (não RPC) | Função pura testável, sem mudar o shape da query. |
| 7 | Vocabulário: **`'TODOS'` distinto de `'UNISEX'`** | `UNISEX` é propriedade do **produto** (serve a ambos); `'TODOS'` é preferência do **usuário** (quero ver tudo). Eixos diferentes ⇒ tokens diferentes. |

---

## 2. Modelo de dados

### Migration (em `users`, segue precedente de `altura_cm` etc.)

Arquivo: `supabase/migrations/20260531000000_add_user_gender_preference.sql`

```sql
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS preferred_gender text,
  ADD COLUMN IF NOT EXISTS gender_prompt_dismissed_at timestamptz;

ALTER TABLE users
  ADD CONSTRAINT chk_preferred_gender
  CHECK (preferred_gender IS NULL OR preferred_gender IN ('FEMININO','MASCULINO','TODOS'));
```

| Coluna | Tipo | Semântica |
|---|---|---|
| `preferred_gender` | `text` ∈ `{FEMININO, MASCULINO, TODOS}` ou `NULL` | `NULL` = nunca escolheu (elegível para prompt e para inferência Fase 2). `'TODOS'` = escolheu ver tudo (sem boost, sem prompt, **sem inferência**). `'FEMININO'/'MASCULINO'` = aplica boost. |
| `gender_prompt_dismissed_at` | `timestamptz` NULL | Quando fechou o prompt sem escolher. Se preenchido e `preferred_gender` ainda `NULL`, não reexibe o prompt (mas Fase 2 ainda pode inferir). |

### RLS

Reaproveita a policy `users ... FOR UPDATE` que já permite ao usuário atualizar a própria linha (provada pela existência de `use-user-personal-data` em produção fazendo `update().eq('id', user.id)`). A policy é row-level — cobre colunas novas automaticamente.

**Item de validação no início da implementação:** rodar `SELECT polname, polcmd, polqual, polwithcheck FROM pg_policies WHERE tablename='users';` contra o DB remoto para confirmar a policy de UPDATE e a presença de `WITH CHECK`. Se faltar, criar nesta migration.

### Convivência com `users.gender` (identidade)

Os dois campos coexistem com semânticas distintas:
- `gender` ∈ `{MASCULINO, FEMININO, PREFIRO_NAO_INFORMAR, null}` — **quem o usuário é** (em `UserPersonalData`).
- `preferred_gender` — **o que o usuário quer ver na home**.

`gender` é usado **apenas** para seedar a sugestão inicial no prompt (seção 6).

---

## 3. Algoritmo de ranking — função pura

Arquivo: `src/utils/homepage/rank-by-gender-preference.ts`

```ts
export type GenderPreference = 'FEMININO' | 'MASCULINO' | 'TODOS' | null;

type Rankable = { genders?: string[] | null };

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

**Propriedades**:
- **Passthrough** se `pref` é `null` ou `'TODOS'` — comportamento idêntico ao da home atual.
- **Match** = `genders` contém `pref`. Unissex (`['FEMININO','MASCULINO']`) sempre é match de qualquer preferência ⇒ sempre boostado.
- **Estável**: dentro de cada grupo preserva a ordem original da seção (vendas/recência/desconto). Boost sem destruir a relevância da seção.
- **Edge `genders` vazio/null** → grupo `others` (vai pro fim, **nunca escondido**).
- **Corte em `displayLimit`** acontece após concatenação (matches no topo).

---

## 4. Mecanismo de leitura na home (over-fetch B)

Arquivo modificado: `src/hooks/homepage/use-homepage-products.ts`

### Constante e queryKey

```ts
// Quantos candidatos buscar por unidade de exibição (ancorado no limit real da home, hoje 10).
// 3x dá folga para uma seção começar enviesada pro gênero "errado" sem deixar a home rala.
export const GENDER_RANK_OVERFETCH = 3;
```

A `queryKey` passa a depender da preferência para cachear cada perfil separadamente:

```ts
queryKey: ['homepage-products', section, limit, pref]
```

A `.limit()` na query Supabase usa `limit * GENDER_RANK_OVERFETCH` quando `pref` é `FEMININO`/`MASCULINO`. Para `null`/`'TODOS'` continua igual ao atual (`limit`).

### Ordem das operações no `queryFn` (crítico)

A seção `promotions` já tem filtros/ordenação **client-side** após o limit do servidor. Com over-fetch o pipeline fica:

1. **Server**: ordena por critério da seção (sales, created_at, discount) e aplica `.limit(limit * OVERFETCH)`.
2. **Client (atual)**: ordenação de imagens.
3. **Client (atual, só promotions)**: filtra `sale_price < price` + validade do desconto; reordena por `discount_value DESC`.
4. **Client (NOVO)**: `rankByGenderPreference(products, pref, limit)` — corte final aqui.
5. **Client (atual)**: `resolveProductsColorSwatches(...)` **depois** do passo 4 (sobre os `limit` produtos finais, não sobre os `limit * 3` — evita resolver swatches que serão descartados).

### Anônimo

`pref = null` ⇒ `OVERFETCH` não é aplicado, queryKey não muda valor relevante, comportamento idêntico ao atual. Zero custo extra.

---

## 5. Origem do sinal `pref` no cliente

A `pref` vem do hook **`useProfile()`** (`src/hooks/profile/use-profile.ts`), que já faz `from('users').select('*')` cacheado em `['profile']` — não há query nova.

Em `use-homepage-products.ts`:

```ts
const { profile, isLoading: profileLoading } = useProfile();
const pref: GenderPreference = profile?.preferred_gender ?? null;
```

### Estratégia anti-waterfall (sem bloquear o 1º render)

A home **não** espera o profile resolver. Enquanto `profileLoading` é `true`, tratamos `pref` como `null` (passthrough). Quando o profile chega com `preferred_gender` não-nulo, a `queryKey` muda e o React Query re-busca já com over-fetch + rerank.

Resultado: anônimo e logado-sem-preferência têm 0 jitter; logado-com-preferência vê primeiro a home padrão e em seguida a personalizada (sub-segundo no cache quente). Aceitável e melhor que bloquear o feed esperando uma query auxiliar.

**Não introduzimos `placeholderData` agora** — se na prática o jitter incomodar, adicionamos depois.

---

## 6. Captura da preferência

### 6.1 Prompt na home (`GenderPreferencePrompt`)

Arquivos novos:
- `src/components/home/GenderPreferencePrompt/GenderPreferencePrompt.tsx`
- `src/components/home/GenderPreferencePrompt/GenderPreferencePrompt.module.css`

**Elegibilidade**: `user != null && profile?.preferred_gender == null && profile?.gender_prompt_dismissed_at == null`.

**Montagem**: em `src/pages/home/MarketplacePage.tsx`, **acima** da seção `trending` (logo após o header, antes do primeiro grid de produtos).

**UI**: card dismissable com 3 botões — *Feminino*, *Masculino*, *Tudo* — e um botão de fechar (`X`).

**Seed (sugestão inicial)** — mapa explícito a partir de `profile.gender`:

| `profile.gender` | Botão pré-destacado |
|---|---|
| `'FEMININO'` | Feminino |
| `'MASCULINO'` | Masculino |
| `'PREFIRO_NAO_INFORMAR'` | (nenhum) |
| `null` | (nenhum) |

O seed é puramente visual (destaque/realce do botão sugerido). Não escolhe automaticamente — o usuário sempre clica.

**Ação ao escolher**: grava `preferred_gender` na linha do usuário e invalida `['profile']` + `['homepage-products']`. O componente some.

**Ação ao fechar (X)**: grava `gender_prompt_dismissed_at = now()` e invalida `['profile']`. O componente some.

**Mutation** (segue padrão de `use-user-personal-data.ts`):
```ts
await supabase.from('users').update({ /* campo */, updated_at: now }).eq('id', user.id);
queryClient.invalidateQueries({ queryKey: ['profile'] });
queryClient.invalidateQueries({ queryKey: ['homepage-products'] });
```

### 6.2 Campo em "Dados pessoais"

Em `src/pages/user/personal-data/UserPersonalData.tsx`, adicionar um `<select>` chamado **"Preferência da vitrine"** com 3 opções:

| Label | Valor |
|---|---|
| Feminino | `'FEMININO'` |
| Masculino | `'MASCULINO'` |
| Tudo | `'TODOS'` |

`null` **não** é exposto no settings: deixar a coluna como `null` significa "nunca escolheu", elegível para a inferência da Fase 2. Quem quer parar de ser personalizado escolhe `'TODOS'`, que é explícito e respeitado por toda a stack.

Persiste via o mesmo padrão de `UpdateUserPersonalData` (estender o tipo para incluir `preferred_gender?: 'FEMININO'|'MASCULINO'|'TODOS'`). Texto auxiliar curto: *"Influencia a ordem dos produtos na home. Não esconde nada."*

---

## 7. Testes

### Unit (`rank-by-gender-preference.test.ts`)
Exaustivo na função pura:
- `pref=null` → passthrough + corte em `displayLimit`.
- `pref='TODOS'` → passthrough + corte.
- `pref='FEMININO'`: produtos só-femininos no topo, só-masculinos no fim.
- Unissex (`['FEMININO','MASCULINO']`) sempre match — tanto para `'FEMININO'` quanto `'MASCULINO'`.
- `genders` `undefined`/`null`/`[]` → grupo `others`.
- **Ordem estável**: dois produtos do mesmo grupo preservam a ordem original.
- `displayLimit` corta corretamente quando matches > limit (others nunca aparecem).
- `displayLimit` maior que `products.length` → retorna tudo.

### Component (`GenderPreferencePrompt.test.tsx`)
- Não renderiza para anônimo.
- Não renderiza para logado com `preferred_gender` já setado.
- Não renderiza para logado com `gender_prompt_dismissed_at` setado.
- Renderiza para logado com ambos `null`; aplica o seed conforme o mapa.
- Clicar em "Feminino" chama a mutation com `preferred_gender:'FEMININO'` e invalida as duas queries.
- Clicar em "X" chama a mutation com `gender_prompt_dismissed_at` e invalida `['profile']`.

### Integração (`use-homepage-products.test.ts`)
- `queryKey` inclui `pref`.
- `pref` nulo ⇒ não aplica over-fetch e função é passthrough.
- `pref='MASCULINO'` ⇒ aplica `limit * OVERFETCH` e reordena.
- `promotions` aplica rerank **depois** do filtro/sort de desconto.

Padrão: Vitest + RTL (alinhado com `setupTests.ts` e `CLAUDE.md`).

---

## 8. Edge cases catalogados

| Cenário | Comportamento |
|---|---|
| Anônimo | Home atual (pref=null, passthrough). |
| Logado, `preferred_gender=null`, prompt não fechado, sem comportamento (Fase 1) | Home atual + prompt visível. |
| Logado, `preferred_gender='TODOS'` | Home atual. Sem prompt. Sem inferência futura. |
| Logado com `preferred_gender='MASCULINO'` mas todos os top-N candidatos são femininos | Over-fetch 3x mitiga; se ainda assim não houver match na cauda, os femininos aparecem normalmente (rank, não filtro). |
| Produto com `genders=[]` ou null | Grupo `others`; vai pro fim; não é escondido. |
| Produto unissex (`['FEMININO','MASCULINO']`) | Sempre match de qualquer preferência. |
| Profile ainda carregando | Render imediato como `pref=null`; refetch quando profile chegar. |
| Loja com `hidden_from_homepage=true` | Filtrada pela query atual; comportamento inalterado. |

---

## 9. Não-objetivos (escopo fora desta entrega)

- Personalizar **categorias** da home (`useProductCategories('FEMININO', ...)` em `MarketplacePage.tsx:74` continua hardcoded). Tratamos só os feeds de produtos.
- Personalizar outras superfícies (busca, página de loja, página de categoria) — fora do escopo.
- Inferência comportamental (ver seção 11).
- A/B test do efeito do ranking — fica para iteração futura.
- Suporte a múltiplos gêneros simultâneos como preferência (ex: "Feminino + Unissex"). Mantemos uma escolha única.

---

## 10. Riscos & mitigações

| Risco | Mitigação |
|---|---|
| Catálogo enviesado em alguma seção (ex: trending) deixa a home "pobre" pro gênero preferido | Over-fetch 3x; rank, não filtro (não-matches ainda aparecem); se reincidente, considerar opção C (RPC com `genders @> ARRAY[pref]` aproveitando o índice GIN existente). |
| Cache explosion (queryKey × `pref`) | Cardinalidade pequena: `null`, `FEMININO`, `MASCULINO`, `TODOS` — 4 entradas por seção × 4 seções = 16 cache slots. Trivial. |
| Re-render extra quando o profile chega | Aceitável; pode-se mitigar com `keepPreviousData` depois se houver flicker visível. |
| RLS bloquear update das colunas novas | Item de validação na primeira tarefa do plano (`pg_policies`). |
| Vocabulário `'TODOS'` confunde devs já acostumados com `'UNISEX'` | Comentário no schema da migration e no tipo `GenderPreference` explicando a distinção produto vs usuário. |

---

## 11. Fase 2 — Inferência comportamental (esboço, não nesta entrega)

**Quando**: para usuários com `preferred_gender = NULL` (incluindo os que fecharam o prompt). Nunca para `'TODOS'` ou qualquer valor explícito.

**Sinal**: visualizações de detalhe de produto + compras nos últimos N dias, agregados por gênero (a partir dos eventos em `src/utils/collect/`). Confirmar a fonte exata e disponibilidade de query no início da Fase 2.

**Regra**: se uma proporção ≥ threshold (ex: 0.7) com amostra ≥ K eventos pende para um gênero, aplicar boost mais suave (peso menor que o explícito).

**Implementação**: cálculo em tempo de leitura no `queryFn`, cacheado por `(user_id, day)`. **Nunca grava em `preferred_gender`**. Mantém "explícito sempre manda" trivialmente.

---

## 12. Itens abertos para a fase de planejamento

1. Confirmar policy `users` FOR UPDATE no DB remoto (e `WITH CHECK`).
2. Wording final em pt-BR do prompt (sugestão de partida: título *"Pra quem você costuma comprar?"*, botões *Feminino · Masculino · Tudo*).
3. Definir critério de "pronto" para a Fase 1: o spec considera Fase 1 entregue quando passar todos os testes da seção 7 e for verificada visualmente em ambas as personas (conta `FEMININO` e `MASCULINO`).

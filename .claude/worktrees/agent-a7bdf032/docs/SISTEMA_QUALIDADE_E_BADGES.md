# Sistema de Qualidade e Cálculo das Badges

Este documento descreve como funcionam **todas as regras do sistema de qualidade** e como é feito o **cálculo que gera as badges de qualidade** (ex.: "Alta Qualidade" na página do produto).

---

## 1. Onde a badge aparece

- **Página do produto:** `ProductDetailsPage` → dentro de `product-info-section` > `brand-header`.
- **DOM:** `<span class="badge quality-badge">` com texto do nível (ex.: "Alta Qualidade"), cores e `title` com a descrição do nível.
- **Dados:** A badge usa **apenas** o que já veio do backend: `product.quality.quality_levels` (join de `product_quality.quality_level_id` com `quality_levels`). Não há novo cálculo na página do produto.

Ou seja: o **nível exibido na badge** é o que foi **calculado no wizard e salvo** em `product_quality.quality_level_id`. A página de detalhes só lê e estiliza.

---

## 2. Fontes de dados (Supabase)

| Tabela | Uso |
|--------|-----|
| `quality_levels` | Níveis: basico, qualidade, premium, alta_qualidade, luxo. Campos: id, name, display_name, description, is_active. |
| `fabric_matrix` | Tecidos; cada um tem `quality_level_id` (nível **base** do tecido). |
| `quality_finishing` | Parâmetros de acabamento; cada um tem `points`. |
| `quality_performance` | Parâmetros de performance; cada um tem `points`. |
| `quality_construction` | Parâmetros de confecção; cada um tem `points`. |
| `quality_grammage_rules` | Regras por tipo de peça (`clothing_type`); min_weight, weight_unit, points, is_applicable. |
| `product_quality` | Um registro por produto: quality_level_id (nível final), fabric_id, pontos (finishing, performance, construction, grammage, total). |
| `product_quality_finishing`, `product_quality_performance`, `product_quality_construction` | Relações N:N do produto com os parâmetros escolhidos. |

O mapeamento **subcategoria → clothing_type** (para gramatura) está em `src/utils/grammage-clothing-type.ts` (ex.: "Camiseta" → `camiseta`, "Manga longa" → `manga_longa`, "Moletom" → `casaco_moletom` ou `calca_moletom`, etc.).

---

## 3. Regras de pontos (limites por categoria)

Definidas e aplicadas em **`useQualitySystem`** (`src/hooks/quality/useQualitySystem.ts`), dentro de `calculateQualityPoints`:

| Categoria | Teto de pontos | Como somar |
|-----------|----------------|------------|
| **Acabamento** (finishing) | 2.0 | Soma dos `points` dos itens selecionados em `quality_finishing`; limitado a 2.0. |
| **Performance** (performance) | 2.0 | Idem com `quality_performance`; limitado a 2.0. |
| **Confecção** (construction) | 3.0 | Idem com `quality_construction`; limitado a 3.0. |
| **Gramatura** | 1.0 | Se existir regra para a subcategoria e peso ≥ min_weight da regra, soma os points da regra; limitado a 1.0. |

- **Total de pontos** = finishing + performance + construction + grammage (sem teto global; os tetos são por categoria).
- **Restrição de performance:** "Impermeável" e "Resistente à Água" são **mutuamente exclusivos** (validado em `validatePerformanceSelection`).

---

## 4. Ordem canônica dos níveis e regras de ascensão

Ordem dos níveis (do mais baixo ao mais alto):

```ts
const LEVEL_ORDER = ['basico', 'qualidade', 'premium', 'alta_qualidade', 'luxo'];
```

- **Nível base:** vem do **tecido** selecionado (`fabric_matrix.quality_level_id` → `quality_levels`). Ex.: tecido "Algodão penteado" pode ter nível base "qualidade".
- **Ascensão:** a partir desse nível base, o nível final pode **subir** conforme os pontos, com duas regras (em ordem de prioridade):

  1. **Subir 2 níveis:**  
     `totalPoints >= 6` **e** `constructionPoints >= 3`.

  2. **Subir 1 nível:**  
     `totalPoints >= 4` **e** `(performancePoints + constructionPoints) >= 2`.

  3. **Caso contrário:** permanece no **nível base** do tecido.

- O nível final é limitado ao último nível da ordem (luxo): `targetIndex = min(baseIndex + deltaLevels, LEVEL_ORDER.length - 1)`.

Exemplo rápido: nível base "qualidade" (índice 1). Total 5, construction 3 → sobe 2 níveis → índice 3 → **alta_qualidade**. Esse nome (`alta_qualidade`) é o que será gravado em `product_quality.quality_level_id` e exibido na badge como "Alta Qualidade".

---

## 5. Fluxo do cálculo no wizard (até gravar o nível)

1. **QualityStep** usa `useQualitySystem` com `categoryId`, `subcategoryName` e a seleção atual (tecido, finishing, performance, construction, gramatura).
2. **useQualitySystem** expõe `calculateQualityPoints()` que:
   - Pega o nível base do tecido.
   - Soma pontos de finishing (cap 2), performance (cap 2), construction (cap 3), gramatura (cap 1).
   - Aplica as regras de ascensão (subir 2, subir 1 ou manter).
   - Devolve o nível final (por exemplo `finalLevelName`: "Alta Qualidade").
3. O resultado é refletido em `selection.finalQualityLevelName` (e `baseQualityLevelName`, `totalPoints`, etc.).
4. No **submit** (`ProductFormSinglePage`):
   - Lê a seleção de qualidade (ref atualizada pelo QualityStep).
   - **quality_level_id** é definido nesta ordem:
     - Em **duplicação**, se os parâmetros de qualidade não mudaram: busca em `quality_levels` pelo nome do nível do produto original (normalizado para `name` do banco, ex. `alta_qualidade`).
     - Caso contrário: usa `qualitySelection.finalQualityLevelName` → mapeia display_name ("Alta Qualidade") para `name` ("alta_qualidade") e busca o `id` em `quality_levels`.
     - Fallback 1: nível por pontos (total >= 7 → luxo, >= 5 → alta_qualidade, >= 3 → premium, >= 1 → qualidade, senão básico).
     - Fallback 2: primeiro nível ativo em `quality_levels` (ordenado por nome).
   - Insere/atualiza `product_quality` com esse `quality_level_id`, `fabric_id` e os pontos (finishing, performance, construction, grammage, total).

Assim, a **badge na página do produto** reflete exatamente o `quality_level_id` salvo nesse fluxo.

---

## 6. Exibição da badge na ProductDetailsPage

- **Fonte dos dados:** `useProductDetails(id)` carrega o produto com:
  - `quality: product_quality(id, ..., quality_levels: quality_level_id(id, name, description, display_name), ...)`
- Ou seja: `product.quality.quality_levels` já vem preenchido com o nível salvo (name, display_name, description).

Trecho relevante em `ProductDetailsPage.tsx`:

```ts
// product.quality?.quality_levels vem do join com quality_levels
const levelName = (product.quality.quality_levels.name ?? '').toLowerCase().trim();
const styleKey = levelName === 'alta qualidade' ? 'alta qualidade' : levelName;
const s = QUALITY_BADGE_STYLES[styleKey] ?? QUALITY_BADGE_STYLES.basico;
const label = product.quality.quality_levels.display_name;
// Badge: <span class="badge quality-badge" style={...} title={description}>{label}</span>
```

- **Texto da badge:** `display_name` do nível (ex.: "Alta Qualidade").
- **Tooltip:** `description` do nível (ex.: "Fibras nobres e construção mais refinada...").
- **Estilo:** `QUALITY_BADGE_STYLES` no mesmo arquivo; a chave é o `name` do nível em minúsculo; para "alta_qualidade" ou "alta qualidade" usa o mesmo estilo (verde escuro #112300, texto branco).

---

## 7. Mapa de estilos da badge (QUALITY_BADGE_STYLES)

Em `ProductDetailsPage.tsx`:

| name (DB) / chave | display_name | Cor fundo / borda | Cor texto |
|-------------------|--------------|-------------------|-----------|
| basico | Básico | #9E9E9E | #171717 |
| qualidade | Qualidade | #A3B18A | #171717 |
| premium | Premium | #C58F5C | #171717 |
| alta_qualidade / alta qualidade | Alta Qualidade | #112300 | #FFFFFF |
| luxo | Luxo | #0B1F3A | #FFFFFF (borda #E5E4E2) |

A badge tem ainda `minWidth: 5.5rem`, `fontWeight` conforme o mapa (700 para alta_qualidade e luxo, 900 para os demais).

---

## 8. Resumo do caminho até a badge "Alta Qualidade"

1. Vendedor escolhe tecido (nível base), acabamento, performance, confecção e, se aplicável, gramatura.
2. `useQualitySystem.calculateQualityPoints()` aplica tetos por categoria, soma os pontos e aplica as regras de ascensão → pode resultar em nível "Alta Qualidade" (display_name) / "alta_qualidade" (name).
3. No submit, o wizard resolve o `quality_level_id` correspondente a "alta_qualidade" e grava em `product_quality`.
4. Na página do produto, `useProductDetails` retorna `product.quality.quality_levels` (join) com name, display_name e description.
5. A badge usa `display_name` como texto ("Alta Qualidade"), `description` no `title` e `QUALITY_BADGE_STYLES['alta_qualidade']` ou `['alta qualidade']` para fundo #112300 e texto branco.

Assim, **todas as regras do sistema de qualidade** (pontos, tetos, ascensão a partir do tecido) estão no **useQualitySystem** e no **submit do wizard**; a **badge** é apenas leitura e formatação do nível já persistido.

---

## 9. Pontuação de cada atributo (lista)

A pontuação de **cada** atributo **não está no código**: vem das tabelas do Supabase. No front só existem os **tetos por categoria** (acabamento 2, performance 2, confecção 3, gramatura 1) e a lógica de soma/ascensão.

Para obter a **lista com a pontuação de cada atributo**, use as queries abaixo no SQL Editor do Supabase (ou em qualquer cliente que aponte para o mesmo banco).

### 9.1 Acabamento (quality_finishing)

Cada linha é um atributo de acabamento; a coluna `points` é a pontuação do atributo.

```sql
SELECT name, display_name, points, description, is_active
FROM quality_finishing
WHERE is_active = true
ORDER BY points DESC, display_name;
```

### 9.2 Performance (quality_performance)

Cada linha é um atributo de performance; a coluna `points` é a pontuação.

```sql
SELECT name, display_name, points, description, is_active
FROM quality_performance
WHERE is_active = true
ORDER BY points DESC, display_name;
```

### 9.3 Confecção (quality_construction)

Cada linha é um atributo de confecção; a coluna `points` é a pontuação.

```sql
SELECT name, display_name, points, description, is_active
FROM quality_construction
WHERE is_active = true
ORDER BY points DESC, display_name;
```

### 9.4 Gramatura (quality_grammage_rules)

A pontuação é por **tipo de peça** (`clothing_type`): quando o peso informado ≥ `min_weight`, o produto ganha os `points` da regra (até 1.0 no total no cálculo).

```sql
SELECT clothing_type, display_name, min_weight, weight_unit, points, is_applicable
FROM quality_grammage_rules
WHERE is_applicable = true
ORDER BY clothing_type;
```

O mapeamento **subcategoria do produto → clothing_type** está em `src/utils/grammage-clothing-type.ts` (ex.: Camiseta → `camiseta`, Manga longa → `manga_longa`, Moletom → `casaco_moletom` ou `calca_moletom`, Calça jeans → `calca_jeans`).

---

## 10. Regra de pontuação por peso (gramatura)

### Quem é afetado: só subcategoria (categoria não entra)

A regra de gramatura **não usa categoria**; usa apenas o **nome da subcategoria** do produto. Esse nome é mapeado para um `clothing_type` (slug) em `src/utils/grammage-clothing-type.ts`. Só há pontuação de gramatura se:

1. O nome da subcategoria mapear para um `clothing_type` **não nulo**, e  
2. Existir em `quality_grammage_rules` uma linha com esse `clothing_type` e `is_applicable = true`.

**Subcategorias que hoje têm mapeamento (e portanto podem ser afetadas):**

| Nome da subcategoria (contém ou é igual a) | clothing_type usado |
|--------------------------------------------|---------------------|
| camiseta                                   | `camiseta`          |
| manga longa                                | `manga_longa`       |
| moletom (sem “calça”)                      | `casaco_moletom`    |
| moletom + casaco/jaqueta                   | `casaco_moletom`    |
| moletom + calça/calca                      | `calca_moletom`     |
| jeans                                      | `calca_jeans`       |
| jeans + calça/calca                        | `calca_jeans`       |
| lã / merino / la_merino                    | `camiseta`          |
| Qualquer outro nome                        | *nenhum* (null → sem regra de gramatura) |

Ou seja: **só essas subcategorias** (pelos nomes acima) podem ganhar pontos de gramatura; as demais não entram nessa regra, independente da categoria.

### Limiares por clothing_type (peso mínimo para pontuar)

Os valores são configurados na tabela `quality_grammage_rules` (e podem ser ajustados via migration `docs/migrations/014_quality_grammage_rules_min_weight.sql`). Regra de negócio atual:

| clothing_type   | Unidade | Condição para pontuar      |
|-----------------|--------|----------------------------|
| camiseta        | GSM    | peso ≥ 160                 |
| manga_longa     | GSM    | peso ≥ 160                 |
| casaco_moletom  | GSM    | peso ≥ 300                 |
| calca_moletom   | GSM    | peso ≥ 300                 |
| calca_jeans     | OZ     | peso **acima de** 12 (> 12) |

Para **calca_jeans** a lógica é **estritamente maior que** o `min_weight` (12 OZ); para os demais, **maior ou igual** ao `min_weight`. A função `meetsGrammageForPoints` em `src/utils/grammage-clothing-type.ts` centraliza essa regra.

### A pontuação depende da gramatura? Sim (tudo ou nada)

A pontuação **não é independente** do peso informado:

- **Sem regra para a subcategoria** → 0 pontos (gramatura não conta).
- **Com regra mas sem peso/unidade informados** → 0 pontos.
- **Unidade diferente da regra** → 0 pontos.
- **calca_jeans:** só pontua se peso **>** min_weight (12 OZ).
- **Demais:** só pontua se peso **≥** min_weight da regra.

Acima do limiar, o valor de pontos é **fixo** (o da regra), limitado a 1.0 no total — é **tudo ou nada**, não proporcional.

---

### Resumo da estrutura

| Categoria   | Tabela                  | Coluna de pontuação | Teto no cálculo |
|------------|-------------------------|----------------------|-----------------|
| Acabamento | quality_finishing       | points               | 2.0             |
| Performance| quality_performance     | points               | 2.0             |
| Confecção  | quality_construction    | points               | 3.0             |
| Gramatura  | quality_grammage_rules  | points (por regra)   | 1.0             |

A **lista concreta** (nome do atributo + pontos) é a que você obtém rodando as queries acima no seu projeto no Supabase.

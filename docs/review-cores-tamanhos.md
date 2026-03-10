# Review e Redesign: Sistema de Cores e Tamanhos

## Diagnóstico Atual

### Banco de Dados — `standard_colors` (30 cores)

Problemas críticos encontrados:

- **Sem `sort_order`** — cores são ordenadas alfabeticamente, sem agrupamento semântico por família de cor
- **Sem coluna `color_group`** — não há como agrupar azuis, rosas, verdes, neutros, etc.
- **Nomes inconsistentes** — mistura de formatos: `Amarelo` (capitalizado), `azul` (minúsculo), `azul-claro-bebe` (slug com hífens). O display name é processado em runtime via `getColorDisplayName()` em `src/lib/colors.ts`
- **Hexadecimais incorretos** — `verde-bandeira: #00FF00` (verde lima neon puro, não bandeira), `off-white: #F8F8FF` (Ghost White do CSS)
- **Sem `display_name`** — nome de exibição é calculado na aplicação, não armazenado
- `seller_custom_colors` também não tem `sort_order` nem `color_group`

### Frontend — `ColorStep.tsx`

**Fluxo atual:**

```mermaid
flowchart TD
    A[ColorStep carrega] --> B[useProductColors busca standard_colors + seller_custom_colors]
    B --> C[Grid flat de color-option cards]
    C --> D{Usuário clica}
    D -->|"+ Criar cor customizada"| E[Modal com 16-color quick palette + input type=color + input text hex]
    D -->|Toggle cor| F[selectedColors array atualiza]
    D -->|Modo exclusão ativo| G[handleDeleteColor com check de produto ativo]
    F --> H[colorMatrix: sizeName → colorId array]
    H --> I[Tabela de checkboxes paginada: N colunas de cor × M linhas de tamanho]
```

**Problemas de UX identificados:**

- Grid flat sem agrupamento — 30 cores + cores customizadas em lista única desordenada
- Card de cor ocupa espaço excessivo (swatch pequeno + nome + badge "Custom") em vez de chips visuais compactos
- **Modo exclusão duplo** — toggle de modo "deletar" cria estado mental separado confuso. O usuário não sabe se está em modo "selecionar" ou "deletar"
- Matriz de checkbox tamanho×cor — com 5+ cores e 6+ tamanhos vira uma tabela grande com checkboxes minúsculos. Sem feedback visual da combinação real
- Paleta rápida no modal tem apenas 16 cores hardcoded em `QUICK_PALETTE` (sem cobertura de tons pastéis, terrosos, etc.)
- `<input type="color">` nativo do browser — aparência varia radicalmente entre Chrome/Firefox/Safari e SO
- Nenhum indicador compacto de "você selecionou X cores" — o feedback de seleção atual é só um checkmark dentro do card
- Sem busca/filtro — scroll cego por 30 cores

### Frontend — `SizeStep.tsx`

**Problemas de UX identificados:**

- Tamanhos renderizados como `<label><input checkbox>` com texto — padrão de formulário, não padrão de e-commerce
- Sem "Selecionar todos" / "Limpar tudo"
- Seleção de tabela usa radio buttons em lista plana — poderia ser tabs ou segmented control
- Nenhum indicador visual de tamanho selecionado vs disponível (estado vazio vs cheio)

---

## Sistema Proposto

### 1. Banco de Dados — Migração em `standard_colors`

Adicionar colunas via migration SQL:

- `sort_order INT DEFAULT 0` — controle de ordem dentro do grupo
- `color_group VARCHAR(50)` — família: `neutros`, `azuis`, `rosas-violetas`, `verdes`, `quentes`, `terrosos`, `especiais`
- `display_name VARCHAR(100)` — nome de exibição já formatado, sem precisar de runtime processing

Mesma adição em `seller_custom_colors` (sem `color_group` — custom sempre aparece no final).

Corrigir hexadecimais errados:

- `verde-bandeira: #009B3A` (verde real de bandeira do brasil)
- `off-white: #FAF9F6` (off-white real)

### 2. `ColorStep` — Redesign de UI

**Chips visuais em vez de cards**

```
┌────────────────────────────────────────────────────────┐
│  NEUTROS                                               │
│  ●  ●  ●  ●  ●                                        │
│  Preto Branco Cinza Off-white Bege                     │
│                                                        │
│  AZUIS                                                 │
│  ●  ●  ●  ●                                           │
│  Azul  Marinho Royal Turquesa                          │
│                                                        │
│  + Criar cor personalizada                             │
│  MINHAS CORES                                          │
│  ●  ●  [✕]                                            │
└────────────────────────────────────────────────────────┘
```

Cada swatch: círculo de 40px com borda ao selecionar, nome abaixo. Cores selecionadas ganham anel de destaque (ring da cor primária do brand `#e6a57e`).

**Remover o "modo exclusão"**  
Substituir por botão `×` pequeno que aparece no hover de cores customizadas. Padrão intuitivo (tipo tag removível).

**Tray de seleção no topo**  
Linha horizontal compacta com os swatches selecionados + contador: `3 cores selecionadas ●●●`

**Modal de criação — paleta expandida**  
Substituir `QUICK_PALETTE` (16 cores) por uma paleta de 40+ cores categorizada por tom, mais um gradient slider de matiz para seleção livre. Remover dependência de `<input type="color">` nativo.

**Matriz colorMatrix — visual grid em vez de checkboxes**  
Em vez de tabela com checkboxes genéricos, uma grid visual onde cada célula exibe o swatch da cor com estado ativo/inativo (opacity + borda). Muito mais legível.

### 3. `SizeStep` — Chips de tamanho

**Chips estilo e-commerce** (padrão Zara/Shopify/Amazon):

```
Tamanhos disponíveis:
[  PP  ] [  P  ] [  M  ] [  G  ] [  GG  ] [  XGG  ]
```

Botão pill/chip: borda arredondada, fundo neutro quando disponível, fundo preenchido quando selecionado. Estilo já existe no brand via Tailwind.

Adicionar ações rápidas: `Selecionar todos` · `Limpar`

Seleção de tabela: `<div>` com tabs estilizadas ou segmented control horizontal.

### 4. Componentes Reutilizáveis Novos

- `src/components/ui/ColorChip.tsx` — swatch circular com estados: default, selected, hover, deletable
- `src/components/ui/SizeChip.tsx` — pill de tamanho com estados: default, selected, disabled

---

## Arquivos Afetados

- [`src/pages/seller/products/wizard/steps/ColorStep.tsx`](src/pages/seller/products/wizard/steps/ColorStep.tsx) — redesign principal
- [`src/pages/seller/products/wizard/steps/SizeStep.tsx`](src/pages/seller/products/wizard/steps/SizeStep.tsx) — chips de tamanho
- [`src/lib/colors.ts`](src/lib/colors.ts) — adicionar `color_group` ao `ColorOption`, remover lógica de display name runtime
- [`src/hooks/product/use-product-colors.ts`](src/hooks/product/use-product-colors.ts) — query ordenada por `color_group, sort_order`
- Migração SQL para `standard_colors` e `seller_custom_colors`
- Novos: `src/components/ui/ColorChip.tsx`, `src/components/ui/SizeChip.tsx`

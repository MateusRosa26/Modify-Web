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

#### Referência de mercado

Pesquisa realizada nos principais marketplaces de moda para definir o modelo de agrupamento:

| Marketplace | Arquitetura | Nº de grupos | Destaques |
|---|---|---|---|
| **Renner** (BR) | **Hierárquica** — parâmetro `parent_color` na URL, grupo pai → tom filho | ~13–15 grupos pai | Modelo mais relevante para o BR; Multicores como grupo explícito |
| **Dafiti** (BR) | Flat — lista única com ~26–30 valores | ~28 entradas | Azul Marinho standalone (não filho de Azul); inclui estampas (Floral, Camuflado) na mesma dimensão |
| **ASOS** | Flat — famílias amplas | ~17 grupos | Navy separado de Blue; Gold/Silver/Copper como entradas próprias |
| **Shein** | Flat com granularidade média | ~20–25 grupos | Wine Red e Army Green como top-level; Apricot como entrada própria |
| **Farfetch** | Flat | ~14–16 grupos | "Neutrals" como grupo editorial unificado |

**Conclusões para o Modify:**
- O modelo da **Renner** (`parent_color` → tom específico) é a referência mais direta para um marketplace BR com sellers independentes
- **Azul Marinho merece grupo próprio** — tanto Dafiti quanto Renner tratam marinho como categoria separada de azul genérico, refletindo seu peso no guarda-roupa brasileiro
- O consenso brasileiro aponta para **12–15 grupos pai**, não 6–8
- Padrões/estampas devem ficar em dimensão própria (`estampa`), fora da dimensão cor

#### Colunas a adicionar via migration SQL

- `color_group VARCHAR(50)` — grupo pai para filtro de marketplace
- `sort_order INT DEFAULT 0` — ordem dentro do grupo (tonalidade clara → escura)
- `display_name VARCHAR(100)` — nome de exibição já formatado, eliminando runtime processing em `colors.ts`

Mesma adição em `seller_custom_colors` (sem `color_group` — cores customizadas sempre aparecem no grupo **Minhas Cores** no final).

#### Sistema de 13 grupos pai (modelo Renner adaptado para o Modify)

| `color_group` | Label exibido | Cores atuais no DB mapeadas | Sort |
|---|---|---|---|
| `preto` | Preto | Preto | 1 |
| `branco` | Branco & Off-white | Branco, Off-white | 2 |
| `cinza` | Cinza & Grafite | Cinza, Cinza Grafite | 3 |
| `bege-nude` | Bege & Nude | Bege | 4 |
| `marrom-terrosos` | Marrom & Terrosos | Caramelo, Marrom, Terracota | 5 |
| `azul-marinho` | Azul Marinho | Azul Marinho | 6 |
| `azul` | Azul | Azul Bebê, Azul, Azul Royal, Azul Turquesa, Turquesa | 7 |
| `verde` | Verde | Verde Menta, Sage, Verde, Verde Bandeira, Verde Limão | 8 |
| `amarelo-laranja` | Amarelo & Laranja | Amarelo, Laranja | 9 |
| `vermelho` | Vermelho & Coral | Coral, Vermelho | 10 |
| `vinho-roxo` | Vinho & Roxo | Vinho, Roxo Ameixa | 11 |
| `rosa` | Rosa | Rosa Claro, Rosa Antigo, Lavanda, Rosa Choque/Fúcsia | 12 |
| `metalicos` | Dourado & Prata | _(cores a adicionar)_ | 13 |

#### Cores a adicionar ao sistema (gap identificado vs. Dafiti/Renner)

- **Nude/Skin** (`#E8C9A0`) — ausente no DB, presente em todos os marketplaces BR como categoria relevante para moda feminina
- **Dourado** (`#C5A028`) — presente no Dafiti, ASOS (Gold) e Renner; grupo `metalicos`
- **Prata** (`#A8A9AD`) — idem; grupo `metalicos`
- **Cáqui** (`#C3B091`) — presente no Dafiti e Shein como cor standalone; relevante para moda masculina e streetwear
- **Bordô** (`#7D1128`) — presente no Dafiti como cor separada de Vinho; frequente em roupas sociais femininas

#### Hexadecimais incorretos a corrigir

- `verde-bandeira: #00FF00` → `#009B3A` (verde bandeira real; o atual é lima neon puro)
- `off-white: #F8F8FF` → `#FAF9F6` (o atual é Ghost White do CSS, não off-white real)
- `cinza-grafite-escuro: #2F4F4F` → `#3D3D3D` (o atual é Dark Slate Gray com tom azulado, não grafite)

### 2. `ColorStep` — Redesign de UI

**Chips visuais agrupados por família (modelo Renner `parent_color`)**

```
┌─────────────────────────────────────────────────────────────────┐
│  PRETO · BRANCO & OFF-WHITE · CINZA & GRAFITE                   │
│  ●        ●  ●               ●  ●                               │
│                                                                  │
│  BEGE & NUDE · MARROM & TERROSOS                                │
│  ●             ●  ●  ●                                          │
│                                                                  │
│  AZUL MARINHO · AZUL                                            │
│  ●              ●  ●  ●  ●  ●                                   │
│                                                                  │
│  VERDE · AMARELO & LARANJA · VERMELHO & CORAL                   │
│  ●  ●  ●  ●  ●   ●  ●          ●  ●                            │
│                                                                  │
│  VINHO & ROXO · ROSA                                            │
│  ●  ●           ●  ●  ●  ●                                      │
│                                                                  │
│  DOURADO & PRATA                                                │
│  ●  ●                                                           │
│                                                                  │
│  ─────────────────────────────────────────────────────          │
│  MINHAS CORES  [+ Criar]                                        │
│  ●  ●  [✕]                                                      │
└─────────────────────────────────────────────────────────────────┘
```

Cada swatch: círculo de 40px com borda ao selecionar, nome abaixo em hover/selecionado. Cores selecionadas ganham anel de destaque (ring da cor primária do brand `#e6a57e`). Os cabeçalhos de grupo são labels discretos em uppercase small caps — padrão Farfetch/ASOS.

**Por que separar Azul Marinho de Azul?** Dafiti e Renner tratam marinho como categoria independente. No contexto BR, marinho é o tom de azul mais vendido e merece visibilidade própria tanto na seleção do seller quanto no filtro de comprador.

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

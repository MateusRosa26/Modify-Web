# Seller Dashboard — Spec de UI/UX

**Data:** 2026-03-31
**Complemento de:** `2026-03-31-seller-dashboard-redesign.md`
**Objetivo:** Detalhar cada pixel da interface para que a implementacao siga fielmente o design.

---

## 1. Design Tokens (herdar do painel existente)

### Tipografia
```
Font-family:     Inter, -apple-system, BlinkMacSystemFont, sans-serif
Font-mono:       'Courier New', monospace

Heading 1:       22px / weight 700 / color #171717 / letter-spacing -0.5px
Heading 2:       16px / weight 700 / color #171717
Heading 3:       14px / weight 600 / color #171717
Body:            14px / weight 500 / color #525252
Body small:      13px / weight 500 / color #525252
Caption:         12px / weight 500 / color #737373
Micro:           11px / weight 600 / color #a3a3a3 / letter-spacing 0.5px
Label uppercase: 10px / weight 600 / color #a3a3a3 / letter-spacing 0.8px / uppercase
```

### Cores
```
Brand:           #E6A57E (peach)
Brand-500:       #D4946B (hover)
Brand-600:       #C28358
Brand-700:       #A67245
Brand-800:       #8A6132
Brand-light:     #d4b59e
Brand-bg:        #fdf6f0
Brand-bg-subtle: #fef3e8

Secundario:      #7FBFE6 (azul claro)
Secundario-dark: #5BA8D1

Positivo:        #16a34a
Negativo:        #c2410c (terracota)
Atencao:         #b45309 (ambar)
Warning-dot:     #d97706

Text-primary:    #171717
Text-secondary:  #525252
Text-muted:      #737373
Text-light:      #a3a3a3

Background:      #f8fafc
Surface:         #FFFFFF
Border:          #e5e7eb
Border-light:    #f3f4f6
```

### Espacamento
```
xs:   4px
sm:   8px
md:   12px
lg:   16px
xl:   20px
2xl:  24px
3xl:  32px
```

### Raios de borda
```
Pequeno:   6px  (badges, dots)
Medio:     8px  (botoes, inputs)
Grande:    10px (cards secundarios)
XGrande:   12px (cards principais)
```

### Sombras
```
Repouso:   0 1px 3px rgba(0,0,0,0.05), 0 1px 2px rgba(0,0,0,0.1)
Hover:     0 4px 12px rgba(0,0,0,0.08), 0 2px 4px rgba(0,0,0,0.04)
Brand:     0 2px 8px rgba(230,165,126,0.25)
```

### Transicoes
```
Padrao:    all 0.2s ease
Suave:     all 0.3s cubic-bezier(0.4, 0, 0.2, 1)
```

---

## 2. Layout da Pagina

### Estrutura Geral
```
[Sidebar 260px fixa] [Main Content flex:1]
                      ├── Header (sticky top:0, z:50)
                      ├── SectionNav (sticky top:72px, z:40)
                      └── Dashboard Body (scroll, padding 32px)
                          ├── Secao 1: Visao Geral
                          ├── Secao 2: Funil
                          ├── Secao 3: Insights
                          ├── Secao 4: Produtos
                          ├── Secao 5: Clientes
                          ├── Secao 6: Comportamento
                          ├── Secao 7: Operacional
                          └── Secao 8: Cupons
```

### Main Content
```css
margin-left: 260px;
background: #f8fafc;
min-height: 100vh;
```

### Dashboard Body
```css
padding: 24px 32px 60px;
```

### Separacao entre secoes
Cada secao tem `margin-bottom: 32px`. Nao ha dividers visuais — o espacamento e suficiente.

---

## 3. Header

### Anatomia
```
┌──────────────────────────────────────────────────────────────┐
│  Dashboard                           [7d] [30d] [60d] [90d]  [Exportar] │
│  Acompanhe o desempenho da sua marca                                     │
└──────────────────────────────────────────────────────────────┘
```

### Specs
```css
.header {
  background: #fff;
  border-bottom: 1px solid #e5e7eb;
  padding: 20px 32px;
  height: 72px;
  position: sticky;
  top: 0;
  z-index: 50;
  display: flex;
  justify-content: space-between;
  align-items: center;
}
```

### Titulo
- "Dashboard" — 22px / 700 / #171717
- Subtitulo "Acompanhe o desempenho da sua marca" — 13px / 400 / #737373 / margin-top 2px

### Seletor de Periodo
```css
.period-selector {
  display: flex;
  background: #f3f4f6;
  border-radius: 8px;
  padding: 3px;
  gap: 0;
}

.period-btn {
  padding: 6px 14px;
  border: none;
  background: transparent;
  font-size: 13px;
  font-weight: 500;
  color: #737373;
  border-radius: 6px;
  cursor: pointer;
}

.period-btn.active {
  background: #fff;
  color: #171717;
  font-weight: 600;
  box-shadow: 0 1px 3px rgba(0,0,0,0.08);
}
```

### Botao Exportar
```css
.btn-export {
  padding: 7px 16px;
  background: #2B2B2B;
  color: #fff;
  border: none;
  border-radius: 8px;
  font-size: 13px;
  font-weight: 600;
  display: flex;
  align-items: center;
  gap: 6px;
}
/* Icone FiDownload 14px */
```

---

## 4. Section Nav (Mini-nav Sticky)

### Anatomia
```
┌──────────────────────────────────────────────────────────────┐
│  Visao Geral | Funil | Insights | Produtos | Clientes | ... │
└──────────────────────────────────────────────────────────────┘
```

### Specs
```css
.section-nav {
  background: #fff;
  border-bottom: 1px solid #e5e7eb;
  padding: 0 32px;
  position: sticky;
  top: 72px; /* imediatamente abaixo do header */
  z-index: 40;
  display: flex;
  gap: 0;
  overflow-x: auto;
  -webkit-overflow-scrolling: touch;
}
.section-nav::-webkit-scrollbar { display: none; }
```

### Links
```css
.section-link {
  padding: 12px 16px;
  font-size: 13px;
  font-weight: 500;
  color: #737373;
  white-space: nowrap;
  cursor: pointer;
  border-bottom: 2px solid transparent;
  transition: all 0.2s;
}
.section-link:hover { color: #171717; }
.section-link.active {
  color: #C28358;
  border-bottom-color: #E6A57E;
  font-weight: 600;
}
```

### Scroll Spy
Usa `IntersectionObserver` em cada secao. Quando uma secao entra no viewport (threshold 0.3), o link correspondente recebe a classe `.active`. Click no link faz `element.scrollIntoView({ behavior: 'smooth', block: 'start' })` com offset de ~140px para compensar header + nav.

---

## 5. KPI Card

### Anatomia (primario — com sparkline)
```
┌─────────────────────────────┐
│  [icon] Label          [?]  │
│  R$ 12.450                  │
│  ▲ 23,5% vs periodo ant.   │
│  ┈┈┈┈╱╲┈╱╲╱╲╱──           │  ← sparkline 32px
└─────────────────────────────┘
```

### Anatomia (secundario — sem sparkline)
```
┌─────────────────────────────┐
│  [icon] Label               │
│  1.842                      │
│  ▲ 31%                      │
└─────────────────────────────┘
```

### Specs do Card
```css
.kpi-card {
  background: #fff;
  border-radius: 12px;
  padding: 20px;
  border: 1px solid #e5e7eb;
  transition: all 0.2s;
}
.kpi-card:hover {
  box-shadow: 0 4px 12px rgba(0,0,0,0.08);
  border-color: #d4d4d4;
}
```

### Grid
```css
/* Primarios: 4 colunas */
.kpi-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 16px;
  margin-bottom: 24px;
}
```

### Label
```css
.kpi-label {
  font-size: 12px;
  font-weight: 500;
  color: #737373;
  display: flex;
  align-items: center;
  gap: 6px;
}
.kpi-label svg { /* Feather icon */
  width: 14px;
  height: 14px;
  stroke: #a3a3a3;
  stroke-width: 2;
}
```

### Valor
```css
.kpi-value {
  font-size: 28px;
  font-weight: 700;
  color: #171717;
  margin: 6px 0;
}
```

### Trend
```css
.kpi-trend {
  font-size: 12px;
  display: flex;
  align-items: center;
  gap: 4px;
}
.kpi-trend.up { color: #16a34a; }
.kpi-trend.down { color: #b45309; }
```
- Seta: Unicode `▲` (up) ou `▼` (down) no mesmo tamanho
- Texto: "+23,5% vs periodo anterior" ou apenas "+23,5%"

### Info Tip (?)
```css
.info-tip {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: #f3f4f6;
  border: 1px solid #e5e7eb;
  font-size: 10px;
  font-weight: 700;
  color: #a3a3a3;
  cursor: help;
}
```
Ao hover: mostra tooltip nativo do browser (`title` attribute). Na implementacao futura, pode evoluir para tooltip custom.

### Sparkline
```css
.kpi-sparkline {
  height: 32px;
  margin-top: 8px;
}
```
Recharts `<ResponsiveContainer height={32}>` com `<AreaChart>`:
- Sem eixos, sem grid, sem labels
- `<Area>` com `stroke={cor}` width 1.8, `fill` com opacidade 0.15, `fillOpacity` gradiente de 0.18 (top) a 0 (bottom)
- `dot={false}`, `activeDot={false}`
- Cada KPI usa uma cor diferente da paleta (ver spec principal)

---

## 6. Grafico Temporal Principal

### Anatomia
```
┌──────────────────────────────────────────────────────────────┐
│  [Receita] [Vendas] [Visitas] [Conversao]          Diario   │
│                                                              │
│         ╱\                                                   │
│   ┈┈┈╱    ╲╱╲                                ╱─             │
│  ╱                 ╲╱╲╲╱╲          ╱╲╱╲╱╲╱╲╱                │
│ ╱                         ╲╱╲╱╲╱╱                            │
│  ░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░ (area fill)        │
│                                                              │
│  01 Mar    05 Mar    10 Mar    15 Mar    20 Mar    30 Mar    │
└──────────────────────────────────────────────────────────────┘
□ Comparar com periodo anterior
```

### Container
```css
.chart-card {
  background: #fff;
  border-radius: 12px;
  padding: 24px;
  border: 1px solid #e5e7eb;
}
```

### Tabs
```css
.chart-tab {
  padding: 6px 14px;
  font-size: 12px;
  font-weight: 500;
  color: #737373;
  cursor: pointer;
  border-bottom: 2px solid transparent;
}
.chart-tab.active {
  color: #C28358;
  border-bottom-color: #E6A57E;
  font-weight: 600;
}
```

### Grafico Recharts
```jsx
<ResponsiveContainer width="100%" height={220}>
  <AreaChart data={data}>
    <defs>
      <linearGradient id="peachGrad" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#E6A57E" stopOpacity={0.2} />
        <stop offset="100%" stopColor="#E6A57E" stopOpacity={0.02} />
      </linearGradient>
    </defs>
    <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#a3a3a3' }} />
    <YAxis tick={{ fontSize: 11, fill: '#a3a3a3' }} width={60} />
    <Tooltip />
    <Area
      type="monotone"
      dataKey="value"
      stroke="#E6A57E"
      strokeWidth={2.5}
      fill="url(#peachGrad)"
    />
    {/* Serie de comparacao (quando toggle ativo) */}
    <Area
      type="monotone"
      dataKey="previousValue"
      stroke="#7FBFE6"
      strokeWidth={1.5}
      strokeDasharray="5 5"
      fill="none"
    />
  </AreaChart>
</ResponsiveContainer>
```

### Toggle de Comparacao
Checkbox simples abaixo do grafico:
```css
.compare-toggle {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 12px;
  font-size: 12px;
  color: #737373;
  cursor: pointer;
}
/* Checkbox custom com cor #7FBFE6 quando ativo */
```

### Tooltip
```css
.chart-tooltip {
  background: #171717;
  color: #fff;
  padding: 8px 12px;
  border-radius: 6px;
  font-size: 12px;
  box-shadow: 0 4px 12px rgba(0,0,0,0.15);
}
/* Linha 1: data formatada "15 de Mar" */
/* Linha 2: valor formatado "R$ 1.230" ou "142 visitas" */
/* Se comparacao ativa, Linha 3: "Periodo anterior: R$ 980" em #7FBFE6 */
```

---

## 7. Funil de Vendas

### Anatomia
```
┌──────────────────────────────────────────────────────────┐
│  Funil de Vendas [?]                                     │
│  Jornada do cliente da visita ate a compra                │
│                                                          │
│  Visitas a Loja    [████████████████████████████] 1.842   100%  │
│                    ↓ 57,4% visualizaram produtos  ●      │
│  Viram Produtos    [██████████████████       ] 3.216   57,4% │
│                    ↓ 8,8% add ao carrinho  ●             │
│  Add ao Carrinho   [████████          ] 284     8,8%     │
│                    ↓ 62% revisaram  ●                    │
│  Revisaram Pedido  [█████        ] 176         5,5%      │
│                    ↓ 72,2% compraram  ●                  │
│  Compraram         [███     ] 48               2,6%      │
└──────────────────────────────────────────────────────────┘
```

### Container
```css
.funnel-container {
  background: #fff;
  border-radius: 12px;
  padding: 24px;
  border: 1px solid #e5e7eb;
}
```

### Cada Etapa
```css
.funnel-step {
  display: flex;
  align-items: center;
  gap: 16px;
  margin-bottom: 4px;
}
.funnel-label {
  width: 130px;
  font-size: 12px;
  font-weight: 500;
  color: #525252;
  text-align: right;
  flex-shrink: 0;
}
.funnel-bar {
  height: 36px;
  border-radius: 6px;
  display: flex;
  align-items: center;
  padding: 0 12px;
  font-size: 12px;
  font-weight: 600;
  color: #fff;
  transition: width 0.5s ease;
}
.funnel-value {
  font-size: 12px;
  color: #737373;
  width: 80px;
  text-align: right;
}
```

### Cores das Barras (gradiente quente)
```
Etapa 1: #e6a57e (100%)
Etapa 2: #d4946b (proporcion)
Etapa 3: #c28358
Etapa 4: #a67245
Etapa 5: #8a6132
```
Largura de cada barra: proporcional ao % em relacao a etapa 1 (100%).

### Taxa Entre Etapas
```css
.funnel-rate {
  font-size: 11px;
  color: #a3a3a3;
  margin: 2px 0 10px;
  padding-left: 146px; /* alinha com inicio das barras */
  display: flex;
  align-items: center;
  gap: 6px;
}
```
- Seta `↓` em #a3a3a3
- Texto: "57,4% visualizaram produtos"
- Ultima taxa (positiva): cor #16a34a

### Indicador de Benchmark (dot)
Ao lado de cada taxa, um dot pequeno (8px) indicando posicao vs benchmark:
```css
.benchmark-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex-shrink: 0;
}
.benchmark-dot.above { background: #16a34a; }  /* acima da media */
.benchmark-dot.average { background: #a3a3a3; } /* na media */
.benchmark-dot.below { background: #b45309; }   /* abaixo */
```
Tooltip no hover do dot explica: "Acima da media do mercado de moda (benchmark: 45%)"

---

## 8. Insight Cards

### Grid
```css
.insights-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
  gap: 12px;
}
```
Mostra ate 5 cards. Em desktop (>1200px): 3 colunas. Em tablet: 2. Em mobile: 1.

### Anatomia do Card
```
┌─────────────────────────────────────┐
│ ▲ CRITICO                           │  ← badge com icone + label
│                                     │
│ Alto Abandono de Carrinho           │  ← titulo
│                                     │
│ 38% dos clientes adicionam ao      │  ← descricao
│ carrinho mas nao finalizam. O       │
│ frete pode ser um impeditivo.       │
│                                     │
│ Criar cupom de frete gratis →       │  ← CTA com deep-link
└─────────────────────────────────────┘
  ↑ borda lateral 3px
```

### Estilos do Card
```css
.insight-card {
  border-radius: 10px;
  padding: 16px;
  background: #fff;
  border: 1px solid #e5e7eb;
  transition: all 0.2s;
}
.insight-card:hover {
  box-shadow: 0 4px 12px rgba(0,0,0,0.06);
}

/* Borda lateral por tipo */
.insight-card.critical { border-left: 3px solid #c2410c; }
.insight-card.alert    { border-left: 3px solid #E6A57E; }
.insight-card.positive { border-left: 3px solid #16a34a; }
```

### Badge
```css
.insight-badge {
  font-size: 10px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.5px;
  margin-bottom: 6px;
  display: flex;
  align-items: center;
  gap: 5px;
}
.insight-card.critical .insight-badge { color: #c2410c; }
.insight-card.alert .insight-badge    { color: #C28358; }
.insight-card.positive .insight-badge { color: #16a34a; }
```
Icone: FiAlertTriangle (critical), FiAlertCircle (alert), FiCheckCircle (positive) — 14px.

### Titulo, Descricao, CTA
```css
.insight-title {
  font-size: 13px;
  font-weight: 600;
  color: #171717;
  margin-bottom: 4px;
}
.insight-desc {
  font-size: 12px;
  color: #737373;
  line-height: 1.5;
}
.insight-action {
  margin-top: 10px;
  font-size: 12px;
  font-weight: 600;
  color: #C28358;
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 4px;
}
/* Icone FiChevronRight 12px ao final */
```

CTA e um `<button>` ou `<Link>` que navega para a pagina relevante (deep-link).

---

## 9. Tabela de Performance de Produtos

### Anatomia
```
┌────┬───────────────────────┬───────┬──────────┬───────┬──────────┬──────────┬────────┐
│ #  │ Produto               │ Views │ Carrinho │ Vendas│ Receita  │ Conversao│ Tend.  │
├────┼───────────────────────┼───────┼──────────┼───────┼──────────┼──────────┼────────┤
│ 1  │ [img] Vestido Midi    │  423  │    52    │  18   │ R$ 3.420 │  4,3%    │  ↗     │
│ 2  │ [img] Blusa Cropped   │  356  │    41    │  12   │ R$ 1.788 │  3,4%    │  →     │
│ 3  │ [img] Calca Wide Leg  │  289  │    28    │   8   │ R$ 1.592 │  2,8%    │  ↘     │
└────┴───────────────────────┴───────┴──────────┴───────┴──────────┴──────────┴────────┘
```

### Estilos da Tabela
```css
.products-table {
  width: 100%;
  border-collapse: separate;
  border-spacing: 0;
}
.products-table th {
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: 0.5px;
  color: #a3a3a3;
  font-weight: 600;
  text-align: left;
  padding: 10px 12px;
  border-bottom: 1px solid #e5e7eb;
}
.products-table td {
  padding: 12px;
  font-size: 13px;
  color: #525252;
  border-bottom: 1px solid #f3f4f6;
  vertical-align: middle;
}
```

### Ranking (#)
- 1 e 2: `font-weight: 700; color: #C28358;`
- 3+: `font-weight: 700; color: #171717;`

### Thumb do Produto
```css
.product-thumb {
  width: 40px;
  height: 40px;
  border-radius: 8px;
  background: #f7f3ef;
  object-fit: cover;
}
/* Fallback sem imagem: icone FiLayers 20px em #c28358 */
```

### Conversao (coluna)
- >= good (3%): `color: #16a34a; font-weight: 600;`
- Entre average e good: `color: #525252;`
- < poor: `color: #b45309; font-weight: 600;`

### Tendencia (coluna)
- Subindo: `FiTrendingUp` em #16a34a
- Estavel: `FiMinus` em #a3a3a3
- Caindo: `FiTrendingDown` em #b45309

### Filtros (acima da tabela)
```
[Select: Todas as categorias ▼]  [🔍 Buscar produto...]  [Mais vendidos ▼]
```
- Select de categoria: estilo dos period buttons
- Input de busca: border 1px #e5e7eb, border-radius 8px, padding 8px 12px, font-size 13px, icone FiSearch 14px interno
- Sort order: select simples

### Paginacao
```
[← Anterior]  1  2  3  ...  8  [Proximo →]
```
- Botoes: padding 6px 12px, border 1px #e5e7eb, border-radius 6px, font-size 12px
- Pagina ativa: background #E6A57E, color #fff

---

## 10. Pie Charts (Categoria e Cor)

### Layout
```css
.two-col {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
  margin-top: 16px;
}
```

### Anatomia
```
┌──────────────────────────────────┐
│  Receita por Categoria           │
│                                  │
│     ┌───┐                        │
│    │     │   ● Vestidos — 35%    │
│    │ 5   │   ● Blusas — 20%     │
│    │     │   ● Calcas — 17%     │
│     └───┘    ● Jaquetas — 16%   │
│              ● Saias — 12%      │
└──────────────────────────────────┘
```

### Recharts PieChart
```jsx
<ResponsiveContainer width={130} height={130}>
  <PieChart>
    <Pie
      data={data}
      cx="50%"
      cy="50%"
      innerRadius={35}  /* donut */
      outerRadius={60}
      paddingAngle={2}
      dataKey="value"
    >
      {data.map((entry, i) => (
        <Cell key={i} fill={COLORS[i]} />
      ))}
    </Pie>
    <Tooltip />
  </PieChart>
</ResponsiveContainer>
```

### Cores dos Pie Charts
**Categoria:** `['#e6a57e', '#c28358', '#a67245', '#8a6132', '#d4b59e']`
**Cor:** as cores hex reais dos produtos (preto, off-white, marrom, etc.)

### Legenda
```css
.legend-item {
  font-size: 12px;
  color: #525252;
  line-height: 2.2;
  display: flex;
  align-items: center;
  gap: 6px;
}
.legend-dot {
  width: 10px;
  height: 10px;
  border-radius: 2px;
  flex-shrink: 0;
}
```

### Centro do Donut
Numero grande (16px/700) + label (10px/#a3a3a3):
```
  5
categorias
```

---

## 11. Analise por Tamanho

### Anatomia
```
┌──────────────────────────────────┐
│  Vendas por Tamanho              │
│                                  │
│  PP  ████               12       │
│  P   ████████████       28       │
│  M   ██████████████████ 45       │
│  G   ███████████████    38       │
│  GG  ██████             15       │
│  XG  ███                 8       │
└──────────────────────────────────┘
```

### Recharts BarChart Horizontal
```jsx
<ResponsiveContainer width="100%" height={200}>
  <BarChart data={sizeData} layout="vertical">
    <XAxis type="number" hide />
    <YAxis type="category" dataKey="size" width={30}
      tick={{ fontSize: 12, fill: '#525252' }} />
    <Bar dataKey="count" fill="#e6a57e" radius={[0, 4, 4, 0]} barSize={20}>
      <LabelList dataKey="count" position="right"
        style={{ fontSize: 12, fill: '#737373' }} />
    </Bar>
  </BarChart>
</ResponsiveContainer>
```

---

## 12. Segmentacao de Clientes

### Layout
```
┌── Titulo + subtitulo ──────────────────────────────┐
│                                                     │
│ ┌──── Cards de segmentos (grid) ──────────────────┐ │
│ │ [Novo Ativo]  [Recorrente]  [Fiel]              │ │
│ │ [Sumiu]       [Esfriando]   [Em Risco]          │ │
│ │ [Perdido]     [Dormente]    [Precisa Resgatar]  │ │
│ └─────────────────────────────────────────────────┘ │
│                                                     │
│ ┌── Mini KPIs ──────────┐  ┌── Pie Chart ────────┐ │
│ │ Clientes Unicos: 42   │  │    ┌───┐            │ │
│ │ Recorrentes: 14,3%    │  │   │     │ Legenda   │ │
│ │ Churn: 8%             │  │    └───┘            │ │
│ │ Abandono: 62%         │  │                     │ │
│ └───────────────────────┘  └─────────────────────┘ │
└─────────────────────────────────────────────────────┘
```

### Grid de Segmentos
```css
.segment-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 12px;
  margin-bottom: 16px;
}
```
Somente segmentos com count > 0 sao renderizados.

### Card de Segmento
```css
.segment-card {
  background: #fff;
  border-radius: 10px;
  padding: 16px;
  border: 1px solid #e5e7eb;
  border-left: 3px solid; /* cor varia por segmento */
  transition: all 0.2s;
}
.segment-card:hover {
  box-shadow: 0 4px 12px rgba(0,0,0,0.06);
}
```

### Cores por Segmento
```
Novo Ativo:       border-left #16a34a (verde)
Recorrente:       border-left #16a34a
Fiel:             border-left #16a34a
Sumiu:            border-left #a3a3a3 (cinza)
Esfriando:        border-left #b45309 (ambar)
Em Risco:         border-left #c2410c (terracota)
Dormente:         border-left #c2410c
Precisa Resgatar: border-left #c2410c
Perdido:          border-left #a3a3a3
```

### Conteudo do Card
```
┌────────────────────────────────┐
│ Fiel                    12     │  ← nome + count
│ 28,6% dos clientes            │  ← percentual
│                                │
│ Compraram 4+ vezes e estao    │  ← justificativa (12px, #737373)
│ ativos. Seus melhores         │
│ clientes!                      │
│                                │
│ Oferecer acesso VIP →         │  ← acao sugerida (12px, #C28358)
└────────────────────────────────┘
```

- Nome do segmento: 13px / 600 / #171717
- Count: 20px / 700 / #171717 (alinhado a direita do nome)
- Percentual: 12px / 500 / #737373
- Justificativa: 12px / 400 / #737373 / line-height 1.5
- Acao: 12px / 600 / #C28358 / cursor pointer

---

## 13. Comportamento

### Dispositivos
```
┌──────────────────────────────────┐
│  Dispositivos                    │
│                                  │
│   [phone]    [monitor]  [tablet] │
│    68%        28%        4%      │
│   Mobile    Desktop    Tablet    │
└──────────────────────────────────┘
```
- Icones: FiSmartphone (#c28358), FiMonitor (#a67245), FiTablet (#d4b59e) — 28px
- Valor: 20px / 700 / #171717
- Label: 11px / #a3a3a3
- Layout: flex com gap 32px, cada item text-align center

### Origem do Trafego
```
┌──────────────────────────────────┐
│  Origem do Trafego               │
│                                  │
│  Instagram   [████████░░░] 45%   │
│  Busca       [█████░░░░░░] 30%   │
│  Direto      [███░░░░░░░░] 15%   │
│  Google      [██░░░░░░░░░] 10%   │
└──────────────────────────────────┘
```
```css
.traffic-row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 10px;
}
.traffic-label { flex: 1; font-size: 12px; color: #525252; }
.traffic-bar-bg {
  width: 55%;
  height: 8px;
  background: #f3f4f6;
  border-radius: 4px;
  overflow: hidden;
}
.traffic-bar-fill {
  height: 100%;
  border-radius: 4px;
  /* gradiente: cor solida → mesma cor com opacity 0.4 */
}
.traffic-pct { font-size: 12px; font-weight: 600; width: 40px; text-align: right; }
```

Cores das barras (gradiente da mais para menos):
```
1a fonte: linear-gradient(90deg, #e6a57e, #e6a57e60)
2a fonte: linear-gradient(90deg, #c28358, #c2835860)
3a fonte: linear-gradient(90deg, #a67245, #a6724560)
4a fonte: linear-gradient(90deg, #8a6132, #8a613260)
```

### Horarios de Pico por Dia
```
┌──────────────────────────────────────────────────┐
│  Atividade por Dia da Semana                     │
│                                                  │
│  Seg    Ter    Qua    Qui    Sex    Sab    Dom   │
│  ████   ██     ████   ██████ █████  ███    █     │
│  342    218    356    489    412    267    98     │
└──────────────────────────────────────────────────┘
```
```css
.peak-grid {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 8px;
}
.peak-day {
  text-align: center;
  padding: 12px 8px;
  border-radius: 8px;
  background: var(--intensity-bg); /* varia por volume */
}
.peak-day-label { font-size: 11px; font-weight: 600; color: #525252; }
.peak-day-value { font-size: 14px; font-weight: 700; color: #171717; margin-top: 4px; }
```

Intensidade de cor: interpolar entre `#f3f4f6` (0%) e `#e6a57e` (100%) baseado no volume relativo ao dia com mais atividade. O dia com mais atividade tem background `#e6a57e` com text color `#fff`.

---

## 14. Metricas Operacionais

### Mini KPIs (grid 3 colunas)
```css
.mini-kpi-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 12px;
  margin-bottom: 16px;
}
```

### Cada Mini KPI
```css
.mini-kpi {
  background: #fff;
  border-radius: 10px;
  padding: 16px;
  border: 1px solid #e5e7eb;
}
.mini-kpi-label { font-size: 11px; color: #a3a3a3; font-weight: 500; }
.mini-kpi-value { font-size: 20px; font-weight: 700; color: #171717; margin: 4px 0; }
.mini-kpi-sub   { font-size: 11px; color: #737373; }
```

### Alertas de Estoque
```css
.stock-alert {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 14px;
  border-radius: 8px;
  background: #fafafa;
  border: 1px solid #e5e7eb;
  margin-bottom: 8px;
  transition: all 0.2s;
}
.stock-alert:hover { background: #f3f4f6; }
.stock-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex-shrink: 0;
}
.stock-dot.critical { background: #c2410c; }
.stock-dot.warning  { background: #d97706; }
.stock-alert-text { font-size: 12px; color: #525252; flex: 1; }
.stock-alert-text strong { color: #171717; }
.stock-alert-action {
  font-size: 12px;
  color: #C28358;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
}
```

---

## 15. Cupons & Promocoes

### Anatomia do Card de Cupom
```
┌──────────────────────────────────────────────────────────┐
│  ┌─────────┐  10% de desconto              R$ 2.890     │
│  │ VERAO10 │  Publico | Ate 15/04 | 23/50   receita     │
│  └─────────┘                                             │
│              Desconto dado: R$ 320  |  ROI: 8.0x         │
└──────────────────────────────────────────────────────────┘
```

```css
.coupon-card {
  background: #fff;
  border-radius: 10px;
  padding: 16px;
  border: 1px solid #e5e7eb;
  display: flex;
  align-items: center;
  gap: 14px;
  margin-bottom: 10px;
}
.coupon-code {
  font-family: 'Courier New', monospace;
  font-size: 13px;
  font-weight: 700;
  color: #C28358;
  background: #fdf6f0;
  padding: 4px 10px;
  border-radius: 6px;
  border: 1px dashed #E6A57E;
  white-space: nowrap;
}
.coupon-stats { font-size: 12px; color: #737373; }
.coupon-perf { margin-left: auto; text-align: right; }
.coupon-perf-value { font-size: 16px; font-weight: 700; color: #171717; }
.coupon-perf-label { font-size: 11px; color: #a3a3a3; }
.coupon-roi { font-size: 12px; color: #525252; margin-top: 4px; }
```

---

## 16. Estados da Interface

### Loading (por secao)
Skeleton placeholders com animacao pulse:
```css
.skeleton {
  background: linear-gradient(90deg, #f3f4f6 25%, #e5e7eb 50%, #f3f4f6 75%);
  background-size: 200% 100%;
  animation: shimmer 1.5s infinite;
  border-radius: 8px;
}
@keyframes shimmer {
  0% { background-position: 200% 0; }
  100% { background-position: -200% 0; }
}
```

Para cada secao, o skeleton replica a forma dos elementos:
- KPI cards: 4 retangulos com altura de card
- Grafico: retangulo com altura de 220px
- Tabela: linhas com blocos alternados
- Pie chart: circulo

### Empty State (por secao)
Quando uma secao nao tem dados:
```css
.empty-state {
  padding: 40px 24px;
  text-align: center;
  min-height: 160px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
}
```
- Icone Feather grande (40px) em #d4d4d4
- Titulo: 16px / 600 / #525252
- Texto: 14px / 400 / #737373 / max-width 320px
- Botao CTA (opcional): estilo secondary button

### Error State
Mesmo layout do empty state, com icone FiAlertCircle e botao "Tentar novamente".

### Secao Oculta (sem dados de tracking)
Dispositivos e Origem do Trafego: simplesmente nao renderizam quando nao ha dados. Sem placeholder nem mensagem — a secao nao existe na pagina.

---

## 17. Responsividade

### Desktop (>1024px)
Tudo como descrito acima. Sidebar 260px visivel.

### Tablet (768px - 1024px)
```css
.main-content { margin-left: 0; } /* sidebar colapsa */
.dashboard-body { padding: 24px 16px; }
.kpi-grid { grid-template-columns: repeat(2, 1fr); }
.two-col { grid-template-columns: 1fr; }
.segment-grid { grid-template-columns: repeat(2, 1fr); }
.insights-grid { grid-template-columns: repeat(2, 1fr); }
.peak-grid { grid-template-columns: repeat(7, 1fr); } /* mantem 7 */
.mini-kpi-grid { grid-template-columns: repeat(3, 1fr); } /* mantem 3 */
```

### Mobile (<768px)
```css
.dashboard-header {
  flex-direction: column;
  align-items: flex-start;
  gap: 12px;
  height: auto;
  padding: 16px;
}
.header-controls { width: 100%; justify-content: space-between; }
.section-nav { padding: 0 16px; }
.dashboard-body { padding: 16px 12px 40px; }
.kpi-grid { grid-template-columns: repeat(2, 1fr); gap: 10px; }
.kpi-value { font-size: 22px; }
.chart-card { padding: 16px; }
.funnel-label { width: 80px; font-size: 11px; }
.two-col { grid-template-columns: 1fr; }
.segment-grid { grid-template-columns: 1fr; }
.insights-grid { grid-template-columns: 1fr; }
.mini-kpi-grid { grid-template-columns: repeat(2, 1fr); }
.peak-grid { gap: 4px; }
.peak-day { padding: 8px 4px; }
.peak-day-label { font-size: 10px; }

/* Tabela de produtos: scroll horizontal */
.products-table-wrapper { overflow-x: auto; -webkit-overflow-scrolling: touch; }
.products-table { min-width: 640px; }
```

---

## 18. Acessibilidade

- Todos os icones SVG tem `aria-hidden="true"` (sao decorativos, o texto ja descreve)
- Info-tips usam `title` attribute para tooltip nativo
- Cards clicaveis tem `role="button"` e `tabIndex={0}` com handler de `onKeyDown` (Enter/Space)
- Contraste de cores: todos os textos atendem WCAG AA (ratio >= 4.5:1)
- Seletor de periodo: botoes reais (`<button>`) com `aria-pressed`
- Tabela: headers `<th>` com `scope="col"`
- Graficos Recharts: `<title>` e `<desc>` no SVG para screen readers

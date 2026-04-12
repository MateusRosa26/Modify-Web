# Customer Segmentation Redesign — Spec

**Data:** 2026-04-02  
**Branch:** newdash  
**Escopo:** Seção "Clientes" do SellerAnalyticsPro

---

## 1. Resumo

Redesign do componente de segmentação de clientes no dashboard do vendedor. Inclui recalibração de thresholds para moda brasileira, novo layout visual (barra de saúde + cards agrupados por grupo de risco), correção de bugs, melhoria do cálculo de churn, receita acumulada por grupo, tooltips nos mini KPIs, e presets de campanha diferenciados.

---

## 2. Problemas Identificados (versão atual)

1. **Demo data incompleto:** segmentos `very_distant_*` não estão no array `demoCustomerSegments` em `use-demo-data.ts`
2. **Thresholds desalinhados com moda:** 90/180 dias é curto demais para ciclo de compra de moda autoral (3-6 meses entre compras)
3. **"Fiel" = 4+ pedidos** é alto demais para início de operação
4. **Churn rate incompleto:** só conta 3 dos 9 segmentos como at-risk (ignora `distant_recurring`, `distant_new`, `very_distant_new`)
5. **Cor do "Sumiu":** cinza (#a3a3a3) quando deveria ser warning
6. **Presets de campanha repetitivos:** 3 segmentos `very_distant_*` têm o mesmo preset
7. **Donut chart redundante:** com a barra de saúde, não precisa mais
8. **Layout sem hierarquia visual:** cards soltos em grid plano sem agrupamento
9. **Sem receita por grupo:** vendedora não vê o impacto financeiro de perder clientes
10. **Mini KPIs sem tooltips:** termos como "Churn" são incompreensíveis para o público leigo

---

## 3. Decisões de Design

### 3.1 Thresholds Recalibrados

| Dimensão | Antes | Depois |
|----------|-------|--------|
| Recente | 0-90 dias | 0-120 dias |
| Distante | 91-180 dias | 121-270 dias |
| Muito distante | 181+ dias | 271+ dias |
| Fiel | 4+ pedidos | 3+ pedidos |

**Justificativa:** Ciclo médio de compra em moda feminina brasileira é 3-6 meses. Com thresholds antigos, clientes normais caíam em "Distante" gerando falsos alarmes.

### 3.2 Layout Visual

**Estrutura vertical:**
1. **Barra de Saúde** — barra horizontal proporcional com 3 cores (#86c7a0, #e2b97e, #d4897a) + legenda
2. **Grupo Ativos** — header com barrinha vertical verde + contagem + receita acumulada, seguido de grid 3 colunas com cards
3. **Divider** — linha fina #e5e7eb
4. **Grupo Atenção** — mesmo padrão, barrinha amarela
5. **Divider**
6. **Grupo Risco** — mesmo padrão, barrinha coral
7. **5 Mini KPIs** — grid 5 colunas com tooltips

**Cards:**
- Background branco, borda 1px #e5e7eb, border-radius 10px
- Header: nome do segmento (12px, 600, #404040) + contagem (18px, 700, #171717)
- Descrição: texto explicativo (11px, #a3a3a3)
- CTA: link texto em #C28358 com seta →

**Sem donut chart** — barra de saúde substitui.

### 3.3 Agrupamento de Segmentos

| Grupo | Cor | Segmentos |
|-------|-----|-----------|
| Ativos | #86c7a0 | Novo Ativo, Recorrente, Fiel |
| Atenção | #e2b97e | Sumiu, Esfriando, Perdido |
| Risco | #d4897a | Em Risco, Dormente, Precisa Resgatar |

**Nota:** "Sumiu" (distant_new) e "Perdido" (very_distant_new) migram para grupo Atenção (antes eram cinza/neutro).

### 3.4 Classificação de Segmentos nos Grupos

| Segmento | Recência | Frequência | Grupo |
|----------|----------|------------|-------|
| Novo Ativo | recent | new (1) | Ativos |
| Recorrente | recent | recurring (2-3) | Ativos |
| Fiel | recent | loyal (3+) | Ativos |
| Sumiu | distant | new (1) | Atenção |
| Esfriando | distant | recurring (2-3) | Atenção |
| Perdido | very_distant | new (1) | Atenção |
| Em Risco | distant | loyal (3+) | Risco |
| Dormente | very_distant | recurring (2-3) | Risco |
| Precisa Resgatar | very_distant | loyal (3+) | Risco |

### 3.5 Churn Rate Corrigido

**Antes:** `distant_loyal + very_distant_loyal + very_distant_recurring` (3 segmentos)

**Depois:** Todos os segmentos dos grupos Atenção + Risco:
`distant_new + distant_recurring + very_distant_new + distant_loyal + very_distant_recurring + very_distant_loyal`

Ou seja: `totalCustomers - (recent_new + recent_recurring + recent_loyal)` / `totalCustomers`

### 3.6 Receita Acumulada por Grupo

O hook já calcula `totalRevenue` por cliente. Agrupar a soma de revenue dos clientes em cada grupo de saúde. Exibir no header do grupo: "25 clientes · R$ 18.200".

### 3.7 Mini KPIs (5)

| KPI | Cálculo | Tooltip |
|-----|---------|---------|
| Clientes Únicos | unique user_ids no período | "Quantos clientes diferentes compraram no período selecionado" |
| Recorrentes | % com 2+ orders all-time | "Porcentagem de clientes que compraram 2 ou mais vezes desde o início" |
| Churn | % em grupos Atenção+Risco | "Porcentagem de clientes que pararam de comprar. Quanto menor, melhor." |
| Abandono | (unique carts - sales) / unique carts | "Porcentagem de clientes que adicionaram ao carrinho mas não finalizaram" |
| Receita de Fiéis | revenue de 3+ orders / total | "Quanto da receita total vem de clientes com 3+ compras" |

### 3.8 Presets de Campanha Diferenciados

| Segmento | Código | Tipo | Desconto | Validade |
|----------|--------|------|----------|----------|
| recent_new | BEMVINDA | percentage | 10% | 15 dias |
| recent_recurring | FRETE | free_shipping | — | 20 dias |
| recent_loyal | VIP | percentage | 10% | 30 dias |
| distant_new | VOLTAAQUI | percentage | 10% | 20 dias |
| distant_recurring | SENTIMOS | percentage | 15% | 30 dias |
| distant_loyal | RESGATA | percentage | 20% | 30 dias |
| very_distant_new | VOLTA | percentage | 15% | 30 dias |
| very_distant_recurring | VOLTAJA | percentage | 20% | 45 dias |
| very_distant_loyal | EXCLUSIVE | percentage | 25% | 45 dias |

### 3.9 Responsividade

| Breakpoint | Grid segmentos | Mini KPIs |
|------------|---------------|-----------|
| Desktop (1024px+) | 3 colunas | 5 colunas |
| Tablet (768-1024px) | 2 colunas | 3 colunas |
| Mobile (<768px) | 1 coluna | 2 colunas |

Cards alinhados à esquerda quando grupo tem menos de 3 segmentos com dados.

### 3.10 Cores

| Elemento | Cor |
|----------|-----|
| Barra/grupo Ativos | #86c7a0 |
| Barra/grupo Atenção | #e2b97e |
| Barra/grupo Risco | #d4897a |
| Card background | #fff |
| Card border | #e5e7eb |
| Segment name | #404040 |
| Segment count | #171717 |
| Description text | #a3a3a3 |
| CTA links | #C28358 |
| Dividers | #e5e7eb |
| Group header text | #404040 |
| Group revenue text | #a3a3a3 |

---

## 4. Arquivos Afetados

| Arquivo | Mudança |
|---------|---------|
| `src/hooks/dashboard/constants.ts` | Thresholds, cores, SEGMENT_MAP, presets, tipos de grupo |
| `src/hooks/dashboard/use-dashboard-customers.ts` | Lógica de classificação, churn corrigido, receita por grupo |
| `src/components/dashboard/CustomerSegmentation.tsx` | Layout completo novo (barra + grupos + dividers + tooltips) |
| `src/components/dashboard/CustomerSegmentation.module.css` | CSS novo para o layout |
| `src/hooks/dashboard/use-demo-data.ts` | Incluir segmentos very_distant, ajustar totais |
| `src/utils/insights/generate-segmentation-insights.ts` | Ajustar thresholds nos gatilhos |

---

## 5. Fora de Escopo

- Date range picker customizado (v2)
- Exportação CSV/PDF (v2)
- Tracking de transição entre segmentos (v2)
- RFM com valor monetário como dimensão (v2)
- Remoção do `.limit(10000)` em favor de agregação server-side (v2)

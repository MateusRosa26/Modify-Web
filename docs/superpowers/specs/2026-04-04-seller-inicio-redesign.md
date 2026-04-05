# Redesign da Página de Início do Vendedor

**Data:** 2026-04-04
**Branch:** `newinicio`
**Status:** Spec aprovada, aguardando plano de implementação

---

## Problema

A página de Início (`/vendedor/inicio`) do painel do vendedor exibe 12 KPIs em grid, um seletor de período (7d/30d/60d), uma seção de pedidos recentes e outra de Top 5 produtos. Na prática, é uma versão pior do dashboard analítico — mesmos dados, menos contexto, sem gráficos. Não tem identidade própria nem utilidade operacional clara.

## Objetivo

Transformar a página de Início em um **centro de operações + resumo executivo**: o vendedor bate o olho, entende como vai o negócio (4 KPIs com tendência) e sabe o que precisa fazer agora (alertas operacionais). O detalhamento fica no dashboard analítico.

## Decisões de Design

### O que sai
- 8 dos 12 KPI cards (sobram 4)
- Seletor de período (fixo em 30 dias)
- Seção "Top 5 Produtos" (já existe melhor no dashboard analítico)

### O que fica
- Seção "Pedidos Recentes" com componente `OrderCard` existente (com todas as ações: Anexar NF-e, Solicitar/Baixar Etiqueta, Declaração de Conteúdo, Ver Detalhes)
- Botão "Novo Produto"

### O que entra
- Seção "Ações Pendentes" com alertas operacionais (pedidos aguardando envio + produtos com estoque baixo)

---

## Estrutura da Página

### Layout Responsivo

**Desktop (≥768px) — Layout B:**
```
┌─────────────────────────────────────────────┐
│  "Início"                    [Novo Produto]  │
├─────────────────────────────────────────────┤
│  ┌──────┐ ┌──────┐ ┌──────┐ ┌──────┐       │
│  │Receita│ │Vendas│ │Aval. │ │Ped.  │       │
│  │R$4.280│ │  23  │ │ 4.8  │ │Pend. │       │
│  │▲ 12% │ │▲ 8% │ │▲ 0.2 │ │  3   │       │
│  └──────┘ └──────┘ └──────┘ └──────┘       │
├──────────────────────┬──────────────────────┤
│  Ações Pendentes     │  Pedidos Recentes    │
│  (alertas)           │  (OrderCard real)    │
└──────────────────────┴──────────────────────┘
```

**Mobile (<768px) — Layout A (coluna única):**
```
┌──────────────────────┐
│  "Início"  [+ Novo]  │
├───────────┬──────────┤
│  Receita  │  Vendas  │
│  R$4.280  │   23     │
│  ▲ 12%   │  ▲ 8%   │
├───────────┼──────────┤
│  Aval.    │ Ped.Pend.│
│   4.8     │    3     │
│  ▲ 0.2   │ aguard.  │
├───────────┴──────────┤
│  Ações Pendentes     │
├──────────────────────┤
│  Pedidos Recentes    │
└──────────────────────┘
```

**Breakpoint único:** 768px.

---

## Seção 1: KPIs (4 cards)

### Ordem e dados

| # | Label | Fonte de dados | Tendência |
|---|-------|---------------|-----------|
| 1 | **Receita** | `stats.totalSales` | `periodComparison.growthPct.salesRevenue` (%) |
| 2 | **Vendas** | `stats.totalOrders` | `periodComparison.growthPct.salesCount` (%) |
| 3 | **Avaliação** | `stats.rating` | `periodComparison.growthPct.rating` (diferença absoluta) |
| 4 | **Pedidos Pendentes** | `stats.pendingOrders` | Sem tendência — subtexto "aguardando envio" em `#b45309` |

### Período fixo
- 30 dias, sem seletor. O hook `useSellerAnalyticsAdapter` será chamado com `period = '30d'` fixo.

### Visual dos cards
- Ícones SVG diretos (sem container/background) em `#e6a57e`
- Label: uppercase, `10px`, `#718096`, `letter-spacing: 0.5px`
- Valor: `20px` desktop / `16px` mobile, `700`, `#2B2B2B`
- Tendência positiva: seta SVG + valor em `#16a34a`
- Tendência negativa: seta SVG + valor em `#b45309` (âmbar, não vermelho)
- Transição anterior → atual: `10px`, separador `→`, abaixo do trend (desktop only)
- Desktop: fileira de 4 (`grid-template-columns: repeat(4, 1fr)`)
- Mobile: grid 2x2 (`grid-template-columns: 1fr 1fr`)

---

## Seção 2: Ações Pendentes

### Alertas exibidos

| Alerta | Condição | Ação (link) |
|--------|----------|-------------|
| "X pedidos aguardando envio" | `stats.pendingOrders > 0` | `/vendedor/pedidos?status=READY_TO_SHIP` |
| "X produtos com estoque baixo" | Produtos com `stock_quantity < 5 && stock_quantity > 0` | `/vendedor/produtos` (filtrar por estoque baixo) |

### Visual
- Card branco com header `#f8fafc` e badge contador (pill `rgba(230,165,126,0.15)`, cor `#c4845c`)
- Cada alerta: fundo branco, borda lateral esquerda fina (3px)
  - Pedidos: borda `#e6a57e`, ícone caminhão `#c4845c`
  - Estoque: borda `#b45309`, ícone caixa `#b45309`
- Subtexto descritivo: "Preparar e despachar" / "Menos de 5 unidades" em `#718096`
- Chevron `>` à direita em `#cbd5e0`
- Sem alertas: esconder a seção inteira de Ações Pendentes (não ocupar espaço com "Tudo em dia")

### Dados
- Pedidos pendentes: já disponível em `stats.pendingOrders` e `orders.filter(o => o.status === 'READY_TO_SHIP')`
- Estoque baixo: derivar de `products.filter(p => { const qty = Number(p.stock_quantity ?? p.total_stock ?? 0); return qty > 0 && qty < 5; })` — usar mesma lógica defensiva do hook (`stock_quantity ?? total_stock`)

---

## Seção 3: Pedidos Recentes

### Componente
Reutilizar o componente `OrderCard` (`src/components/orders/OrderCard.tsx`) sem modificações. O cast `as SellerOrder` já é feito na página atual (linha 279).

**Limitação conhecida:** o hook `useSellerAnalyticsAdapter` não retorna `has_label_purchased` nem `customer.email` nos `recentOrders`. Isso significa que:
- "Solicitar Etiqueta" pode aparecer mesmo quando etiqueta já foi comprada (impacto baixo — botão gera erro tratado)
- Email de NF-e não é enviado após anexar (impacto médio — NF-e é anexada mas email não sai)

Essa limitação já existe na página atual. Resolver requer enriquecer a query de `recentOrdersWithItems` no hook — fica como melhoria futura, fora deste escopo.

O OrderCard já inclui:
- Header: número do pedido + data relativa
- Body: lista de produtos + badge de status
- Footer: valor total + ações condicionais:
  - **Anexar NF-e** (sempre visível, muda label se já anexada)
  - **Solicitar Etiqueta** (se `canRequestLabel` — sem etiqueta comprada e status shippable)
  - **Baixar Etiqueta** (se `hasLabelPurchased`)
  - **Declaração de Conteúdo** (se etiqueta comprada e sem NF-e)
  - **Ver Detalhes** (sempre)

### Dados
- `recentOrders` do hook (últimos 5 pedidos com items, já enriquecidos com nome do cliente)
- Limitado a 5 pedidos
- Link "Ver todos →" redireciona para `/vendedor/pedidos`

### Layout
- Desktop: ao lado de "Ações Pendentes" (grid 2 colunas)
- Mobile: abaixo de "Ações Pendentes" (coluna única)

---

## Hook: useSellerAnalyticsAdapter

### O que muda
- Parâmetro `period` fixo em `'30d'` (não precisa de prop)
- Não precisa mais retornar `top5Products`, `productMetrics`, `ordersInPeriodWithItems` para esta página

### Recomendação
Não modificar o hook existente — ele é compartilhado com outras páginas. Apenas consumir o que precisamos:
- `stats` (totalSales, totalOrders, rating, pendingOrders)
- `periodComparison` (growthPct para tendências)
- `recentOrders` (últimos 5 pedidos)
- `products` (para derivar estoque baixo)
- `isLoading`, `error`

Os campos não usados (`top5Products`, etc.) são simplesmente ignorados.

---

## Estados

### Loading
- Spinner centralizado (reutilizar estilo `.dashboard-loading` existente)

### Erro
- Mensagem de erro centralizada (reutilizar `.dashboard-error` existente)

### Empty states
- **Sem pedidos:** Empty state com ícone + "Nenhum pedido ainda" + botão "Cadastrar primeiro produto"
- **Sem alertas:** Esconder a seção de ações pendentes. Pedidos Recentes ocupa largura total — aplicar classe condicional no grid container: `grid-template-columns: 1fr` quando não há alertas, `1fr 1fr` quando há
- **Vendedor novo (sem vendas):** KPIs mostram zeros, sem tendência

---

## Implementação

### Arquivo principal
`src/pages/seller/dashboard/SellerDashboard.tsx` — reescrever (mesmo arquivo)

### CSS
`src/pages/seller/dashboard/SellerDashboard.module.css` — simplificar drasticamente (remover estilos de 12 cards, top5, period selector). Reaproveitar classes existentes que se mantêm (`.seller-dashboard`, `.dashboard-header-simple`, `.stat-card`, `.content-card`, `.card-header`, `.dashboard-loading`, `.dashboard-error`, `.empty-state-*`).

### Breakpoints
- `≥768px`: KPIs em fileira de 4 + conteúdo em 2 colunas
- `<768px`: KPIs 2x2 + tudo empilhado

### Componentes reutilizados
- `OrderCard` (`src/components/orders/OrderCard.tsx`) — sem modificações
- `formatCurrency`, `formatNumber` (`src/utils/formatters.ts`)

### Ícones
- `FiDollarSign`, `FiShoppingBag`, `FiStar`, `FiTruck` de `react-icons/fi`
- `FiBox` para estoque baixo
- `FiChevronRight` para chevron nos alertas

---

## Paleta de Cores

| Uso | Cor | Hex |
|-----|-----|-----|
| Fundo da página | Light gray | `#f8fafc` |
| Cards | Branco | `#ffffff` |
| Bordas | Slate | `#e2e8f0` |
| Labels | Gray | `#718096` |
| Valores | Dark | `#2B2B2B` |
| Ícones KPI | Peach | `#e6a57e` |
| Botão primary | Peach | `#e6a57e` → hover `#d4946b` |
| Trend positivo | Green | `#16a34a` |
| Trend negativo / warning | Amber | `#b45309` |
| Borda alerta pedidos | Peach | `#e6a57e` |
| Borda alerta estoque | Amber | `#b45309` |
| Badge contador | Peach translúcido | `rgba(230,165,126,0.15)` / `#c4845c` |
| Card header bg | Light gray | `#f8fafc` |
| Separadores internos | Light | `#f5f5f5` |

---

## Fora de escopo
- Modificações no hook `useSellerAnalyticsAdapter`
- Modificações no componente `OrderCard`
- Novos endpoints ou tabelas no Supabase
- Notificações push ou real-time
- Dashboard analítico (página separada, não afetada)

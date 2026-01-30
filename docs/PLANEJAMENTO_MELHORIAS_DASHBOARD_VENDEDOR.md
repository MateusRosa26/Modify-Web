# Planejamento: Melhorias na página Dashboard do Vendedor

Este documento descreve o estado atual da página Dashboard do painel do vendedor e todas as alterações necessárias para implementar as melhorias sugeridas.

---

## 1. Estado atual da página

### 1.1 Arquivos envolvidos

| Arquivo | Função |
|--------|--------|
| `src/pages/seller/dashboard/SellerDashboard.tsx` | Componente principal da página |
| `src/pages/seller/dashboard/SellerDashboard.css` | Estilos da página |
| `src/hooks/analytics/use-seller-analytics-adapter.ts` | Hook que fornece stats, pedidos recentes e produtos |
| `src/hooks/seller/use-seller-subscription.ts` | Hook que fornece o plano (Free/Plus/Pro) |

### 1.2 Rota e layout

- **Rota:** `/area-do-vendedor` (definida em `src/app/routes/seller.routes.tsx`)
- **Layout:** Painel do vendedor com sidebar (SellerSidebar), item "Dashboard" no menu

### 1.3 Estrutura visual atual

#### Header
- **Título:** "Dashboard"
- **Badge do plano:** Free / Plus / Pro (via `useSellerSubscription()`)
- **Botão:** "Novo Produto" → navega para `/seller/products/new`

#### Bloco de estatísticas (6 cards em grid)
- **Total de Vendas** – valor em R$ (`stats.totalSales`)
- **Total de Pedidos** – número (`stats.totalOrders`)
- **Produtos Ativos** – número (`stats.activeProducts`)
- **Aguardando Envio** – número (`stats.pendingOrders`)
- **Taxa de Conversão** – percentual (`stats.conversion`)
- **Visitas** – número (`stats.visits`)

Cada card: ícone (react-icons Fi*), título (h3), valor (`.stat-value`). Não há indicação de período (ex.: "Últimos 30 dias") nem seletor de período na UI.

#### Grid de conteúdo (2 colunas)

**Coluna 1 – Pedidos Recentes**
- Título "Pedidos Recentes" + botão "Ver todos" → `/seller/orders`
- Lista dos **últimos 5 pedidos** (`recentOrders` = `orders?.slice(0, 5)` do adapter)
- Por pedido é exibido:
  - `#order.order_number`
  - `order.customer_id` (atualmente um UUID, não o nome do cliente)
  - `order.total_amount` (formatado como moeda)
  - `order.status` (traduzido para texto em português)
- Itens **não são clicáveis**
- Não há data/hora (ex.: "há 2h" ou data do pedido)
- Empty state: texto "Nenhum pedido encontrado."

**Coluna 2 – Produtos (a ser alterada para Top 5 com insights)**
- **Estado atual:** Título "Produtos" + botão "Gerenciar" → `/seller/products`; lista dos primeiros 5 produtos (`products.slice(0, 5)`); por produto: nome, preço, estoque, status; itens não clicáveis; empty state: "Nenhum produto encontrado."
- **Objetivo da alteração:** Transformar em **seção informativa sobre os Top 5 produtos**, trazendo **insights** sobre cada um (ex.: visualizações, unidades vendidas, receita no período, taxa de conversão do produto, tendência, estoque), ordenados por critério relevante (ex.: mais vendidos ou mais visualizados no período). A seção deve informar e orientar o vendedor sobre desempenho dos produtos, não apenas listar os primeiros 5.

### 1.4 Fonte de dados (useSellerAnalyticsAdapter)

- **Parâmetro:** `period: '7d' | '30d' | '60d'` (default `'30d'`) – **não é exposto na UI**
- **Queries:**
  - `seller_profiles` (por `user_id`) → `sellerId`
  - `analytics_daily_metrics` (por `seller_id` = user.id, ordenado por `date` desc) → usado para totalSales, totalOrders, visits, conversion
  - `products` (por `seller_id`, `select('*')`) → lista de produtos
  - `orders` (por `seller_id`, `select('*')`, ordenado por `created_at` desc) → lista de pedidos; `recentOrders` = slice(0, 5)
- **Pedidos:** retornados crus da tabela `orders` (sem join com `users`). Ou seja, não há `customer_name`; no componente usa-se `order.customer_id`, que é UUID.
- **Produtos:** retornados crus da tabela `products`. Para a **nova seção Top 5 com insights**, será necessário enriquecer os dados (ex.: métricas por produto em `analytics_daily_metrics` ou tabela de analytics por produto, vendas/visualizações por produto no período) e retornar os 5 primeiros ordenados por desempenho (vendas, receita ou visualizações), com campos de insight por produto.

### 1.5 Estados da página

- **Loading:** spinner + "Carregando dashboard..." (+ mensagem de erro se houver)
- **Erro:** título "Erro ao carregar dashboard" + mensagem
- **Empty states:** apenas texto, sem ícone/ilustração nem CTA

### 1.6 Pontos de atenção no código atual

- **Console.log em produção:** em `SellerDashboard.tsx` existem `console.log` no início do componente e ao receber dados (linhas ~11 e ~22–28). Devem ser removidos ou condicionados a `__DEV__`.
- **Cliente nos pedidos:** exibição de `order.customer_id` (UUID). O hook `use-seller-orders.ts` usa `user_id` e busca cliente via join em `users`; a tabela `orders` pode ter `user_id` ou `customer_id` – conferir schema e usar o mesmo padrão para exibir nome.
- **Campo de estoque:** garantir que o adapter/produtos retornem o campo usado no dashboard (ex.: `stock_quantity`) ou mapear no adapter.

### 1.7 Contexto: Dashboard gratuito vs Insights (pago)

- **Dashboard (esta página):** rota `/area-do-vendedor`; é a **página padrão para todo vendedor**, inclusive conta **gratuita (Free)**.
- **Insights / Analytics Pro:** página avançada com métricas detalhadas, funil de vendas, comparativo de períodos, top produtos por categoria, insights automáticos, etc.; disponível apenas para planos **pagos (Plus/Pro)**.
- **Objetivo:** Enriquecer o Dashboard gratuito com **uma segunda linha de estatísticas** e, quando fizer sentido, trazer **parte do valor da página de Insights** para a versão gratuita, para que vendedores Free tenham informações úteis sem precisar assinar. Sem replicar tudo do Pro (ex.: funil completo, insights automáticos, exportação).

---

## 2. Melhorias a implementar

### 2.1 Prioridade alta

#### 2.1.1 Exibir nome do cliente nos pedidos recentes

**Objetivo:** Em vez de mostrar UUID em "Cliente", mostrar nome (ex.: "Maria Silva") ou fallback "Cliente".

**O que fazer:**
- No **adapter** (`use-seller-analytics-adapter.ts`), na query de pedidos:
  - Alterar o `select` para incluir relação com a tabela de usuários (ex.: `users` ou tabela de clientes), por exemplo: `customer:users!customer_id(first_name, last_name)` ou equivalente conforme schema (pode ser `user_id` em vez de `customer_id`).
  - Mapear `recentOrders` (ou a lista de orders antes do slice) para incluir um campo `customer_name` ou `customer_display`: `first_name + ' ' + last_name` ou "Cliente" se vazio.
- No **SellerDashboard.tsx**, na lista de pedidos recentes:
  - Trocar `order.customer_id` por `order.customer_name` (ou o nome do campo definido no adapter).

**Arquivos:** `src/hooks/analytics/use-seller-analytics-adapter.ts`, `src/pages/seller/dashboard/SellerDashboard.tsx`.

**Verificação:** Confirmar no Supabase os nomes das colunas em `orders` (customer_id vs user_id) e da tabela de usuários (users) com first_name, last_name.

---

#### 2.1.2 Remover console.log do Dashboard

**Objetivo:** Evitar poluição do console em produção.

**O que fazer:**
- Em `SellerDashboard.tsx`:
  - Remover ou envolver em `if (__DEV__)` os `console.log` das linhas ~11 e ~22–28.

**Arquivos:** `src/pages/seller/dashboard/SellerDashboard.tsx`.

---

#### 2.1.3 Deixar claro o período das métricas

**Objetivo:** O vendedor saber que os números se referem a um período (ex.: últimos 30 dias).

**O que fazer:**
- No **SellerDashboard.tsx**, acima ou ao lado do bloco de stats (ou no header do bloco):
  - Exibir um texto fixo, por exemplo: "Últimos 30 dias" (ou dinâmico conforme `period` do adapter).
- Opcional (melhoria extra): adicionar **seletor de período** (7d / 30d / 60d):
  - Adicionar estado local para período (ex.: `period`) e passar para o hook: `useSellerAnalyticsAdapter(period)`.
  - Renderizar botões ou dropdown e atualizar o texto exibido ("Últimos 7 dias", etc.).

**Arquivos:** `src/pages/seller/dashboard/SellerDashboard.tsx`. Se usar seletor, o adapter já aceita `period`; só garantir que a query de analytics use esse valor (filtrar por data).

---

#### 2.1.4 Segunda linha de estatísticas (opções para aprovação)

**Objetivo:** Adicionar **mais uma linha** de cards no bloco de estatísticas (abaixo dos 6 atuais), com métricas úteis para o vendedor gratuito, trazendo parte do valor da página de Insights sem exigir assinatura.

**O que já existe no adapter (free):** O `useSellerAnalyticsAdapter` já calcula: `totalSales`, `totalOrders`, `visits` (product_views + store_views), `conversion`, `averageTicket`, `rating` (customer_rating a partir de `analytics_daily_metrics`), e tem acesso a `orders` e `products`. Ou seja, dá para expor **Ticket Médio** e **Avaliação Média** sem nova query. **Pedidos cancelados** e **clientes únicos no período** saem dos `orders` (filtrar por status e contar `user_id`/`customer_id` distintos). **Visitas na loja** (store_views) exige somar `store_views` por dia no adapter (hoje só está dentro de `visits`). **Carrinhos no período** e **valor em estoque** podem exigir dados adicionais (eventos ou inventário).

**Opções para a segunda linha (escolher uma ou combinar itens):**

| Opção | Métricas sugeridas para a 2ª linha | Fonte dos dados | Observação |
|-------|-------------------------------------|-----------------|------------|
| **A – Foco em valor e saúde** | **Ticket Médio**, **Avaliação Média**, **Pedidos Cancelados** (count), **Clientes no Período** (compradores únicos), **Visitas na Loja** (store_views), **% Cancelados** (cancelados/total) | Adapter: já tem ticket e rating; orders para cancelados e clientes únicos; analytics_daily_metrics para store_views por dia | Equilíbrio entre desempenho e transparência (cancelamentos). |
| **B – Foco em funil leve** | **Ticket Médio**, **Visitas na Loja**, **Avaliação Média**, **Itens no Carrinho** (cart_adds no período), **Pedidos em Revisão** (order_reviews), **Clientes no Período** | Adapter + analytics_daily_metrics (cart_adds, order_reviews podem existir por dia); senão, só as que não dependem de eventos | Dá “gostinho” do funil do Pro; cart_adds/order_reviews podem exigir checagem se existem em analytics_daily_metrics. |
| **C – Foco em estoque e clientes** | **Ticket Médio**, **Avaliação Média**, **Valor em Estoque**, **Clientes no Período**, **Pedidos Cancelados**, **Clientes Recorrentes** (% ou count que compraram 2+ vezes) | Adapter + products/inventory para valor em estoque; orders para cancelados e clientes únicos/recorrentes | Valor em estoque e recorrentes são muito valorizados no Pro; recorrentes exige contar compras por cliente. |
| **D – Máximo aproveitamento do que já existe** | **Ticket Médio**, **Avaliação Média**, **Visitas na Loja**, **Pedidos Cancelados**, **Clientes no Período** (5 cards) | Tudo derivável do adapter atual: ticket e rating já calculados; store_views somando por dia; orders para cancelados e clientes únicos | Menor esforço; nenhuma dependência de eventos ou inventário além do que já se usa. |

**Recomendações:**

- **Para implementação rápida e estável:** Opção **D** (5 cards na 2ª linha).
- **Para mais “insights” sem depender de eventos:** Opção **A** (6 cards; inclui % cancelados e store_views).
- **Para alinhar ao Pro sem funil completo:** Opção **B** se `cart_adds` e `order_reviews` estiverem em `analytics_daily_metrics`; senão, usar **A** ou **D**.
- **Para destacar estoque e fidelidade:** Opção **C** (exige expor valor em estoque e calcular clientes recorrentes).

**O que NÃO trazer para o free (manter só no Pro):** Funil completo (5 etapas com percentuais), comparativo período anterior com tendência em todas as métricas, insights automáticos (recomendações/alertas), segmentação de clientes (ativo/em risco/dormente), exportação CSV/Excel/PDF, top produtos por categoria com filtro, horários de pico.

**Arquivos:** `src/hooks/analytics/use-seller-analytics-adapter.ts` (expor/calcular campos necessários para a 2ª linha), `src/pages/seller/dashboard/SellerDashboard.tsx` (segunda linha de cards), `src/pages/seller/dashboard/SellerDashboard.css` (layout em 2 linhas).

**Ação:** Escolher **uma opção (A, B, C ou D)** ou definir uma **combinação própria** de métricas a partir da tabela acima; depois disso, detalhar no plano a lista final de cards da 2ª linha e as alterações no adapter.

---

### 2.2 Prioridade média

#### 2.2.0 Seção de produtos: Top 5 com insights (nova especificação)

**Objetivo:** Substituir a lista simples "Produtos" por uma **seção informativa sobre os Top 5 produtos**, trazendo **insights** sobre cada um (desempenho no período, métricas, tendências).

**O que fazer:**
- **Dados (adapter ou novo hook):**
  - Definir critério de "top 5" (ex.: mais vendidos no período, mais visualizações, maior receita no período).
  - Buscar ou calcular, por produto: métricas do período (vendas, receita, visualizações, conversão do produto, etc.). Verificar se existe tabela de analytics por produto (ex.: `analytics_daily_metrics` com `product_id`, ou `product_metrics`) ou se é preciso agregar de `order_items` + `analytics_daily_metrics`.
  - Retornar lista de **top 5 produtos** com campos de insight por item (ex.: `views`, `units_sold`, `revenue`, `conversion_rate`, `trend`, `stock_quantity`, `status`).
- **UI (SellerDashboard.tsx):**
  - Alterar o card da coluna 2: título sugerido "Top 5 produtos" (ou "Produtos em destaque") + botão "Gerenciar" → `/seller/products`.
  - Para cada um dos 5 itens, exibir: nome do produto, preço, status/estoque (resumido) e **insights** (ex.: "X visualizações", "Y vendas no período", "Z receita", "Conversão W%", ícone de tendência).
  - Layout e textos devem deixar claro que é uma seção **informativa** (insights), não só lista de cadastro.
- **Empty state:** quando não houver produtos ou não houver dados de analytics para montar o top 5: mensagem informativa + CTA "Cadastrar produto" ou "Ver produtos".

**Arquivos:** `src/hooks/analytics/use-seller-analytics-adapter.ts` (ou hook dedicado de top products + insights), `src/pages/seller/dashboard/SellerDashboard.tsx`, `src/pages/seller/dashboard/SellerDashboard.css`.

**Verificação:** Confirmar no Supabase se existe métrica por produto (ex.: `analytics_daily_metrics` com `product_id`, ou tabela de product_views/vendas por produto). Se não existir, definir se os insights vêm de agregação de `order_items` + período e/ou de outra fonte.

---

#### 2.2.1 Pedidos e produtos clicáveis

**Objetivo:** Clicar em um pedido abre detalhe/gestão do pedido; clicar em um produto leva à edição ou detalhe do produto.

**O que fazer:**
- **Pedidos recentes:**
  - Envolver cada `.order-item` em um elemento clicável (ex.: `button` ou `div` com `onClick` e `role="button"`) ou usar um link.
  - No clique: navegar para a página de pedidos do vendedor com foco no pedido (ex.: `/seller/orders?orderId=...` ou rota de detalhe se existir, ex.: `/seller/orders/:id`). Verificar rotas em `seller.routes.tsx` e na página de listagem de pedidos.
- **Top 5 produtos (seção com insights):**
  - Mesma ideia para cada item de produto na seção.
  - No clique: navegar para edição do produto (ex.: `/seller/products/:id/edit` ou equivalente) ou para a lista de produtos. Verificar rotas em `seller.routes.tsx` e em `MyProducts` / produto.

**Arquivos:** `src/pages/seller/dashboard/SellerDashboard.tsx`. Possível ajuste de estilo (cursor, hover) em `SellerDashboard.css`.

---

#### 2.2.2 Data/hora nos pedidos recentes

**Objetivo:** Mostrar quando o pedido foi feito (ex.: "há 2h" ou "28 jan, 14h").

**O que fazer:**
- O adapter já retorna pedidos com `created_at` (raw da tabela `orders`).
- No **SellerDashboard.tsx**, para cada item de pedido recente:
  - Exibir uma linha ou texto com data/hora formatada.
  - Usar `order.created_at` com:
    - Formatação relativa (ex.: "há X minutos/horas/dias") e/ou
    - Formatação absoluta (ex.: `dd MMM, HH:mm`).
- Criar ou reutilizar um utilitário de formatação de data (ex.: em `@utils/formatters` ou `date-fns`).

**Arquivos:** `src/pages/seller/dashboard/SellerDashboard.tsx`, possivelmente `src/utils/formatters.ts` ou novo helper de datas.

---

#### 2.2.3 Atalho "Pedidos para enviar" (ou bloco de ações rápidas)

**Objetivo:** Acesso rápido a pedidos que precisam de ação (ex.: prontos para envio).

**O que fazer:**
- Opção A – no header ou logo abaixo:
  - Se `stats.pendingOrders > 0`, exibir um link/botão: "X pedidos para enviar" (ou "aguardando envio") → navega para `/seller/orders` com filtro por status (ex.: READY_TO_SHIP ou equivalente). Verificar na página de pedidos do vendedor se já existe filtro por status e qual query param usar.
- Opção B – card dedicado "Próximas ações":
  - Um card listando resumos (ex.: "X pedidos para enviar", "Y produtos com estoque baixo") com links para as páginas correspondentes.

**Arquivos:** `src/pages/seller/dashboard/SellerDashboard.tsx`, possivelmente `SellerDashboard.css`. Verificar `OrdersManagement.tsx` (ou equivalente) para filtros e query params.

---

#### 2.2.4 Empty states melhorados

**Objetivo:** Empty states com ícone/ilustração, texto claro e CTA.

**O que fazer:**
- **Pedidos recentes – vazio:**
  - Substituir apenas o texto por um bloco com: ícone ou ilustração (ex.: FiPackage ou SVG), título ("Ainda não há pedidos"), texto curto opcional, botão "Ver pedidos" (ou "Como funciona") → `/seller/orders`.
- **Top 5 produtos – vazio (sem produtos ou sem dados para insights):**
  - Mesmo padrão: ícone, mensagem informativa ("Nenhum produto cadastrado" ou "Sem dados de desempenho no período"), botão "Cadastrar primeiro produto" ou "Ver produtos" → `/seller/products/new` ou `/seller/products`.
- Estilos em `SellerDashboard.css` para centralizar e dar hierarquia (título, texto, botão).

**Arquivos:** `src/pages/seller/dashboard/SellerDashboard.tsx`, `src/pages/seller/dashboard/SellerDashboard.css`.

---

### 2.3 Prioridade baixa

#### 2.3.1 Indicador de tendência nas métricas

**Objetivo:** Mostrar se a métrica subiu ou caiu em relação ao período anterior (ex.: "+12% em relação aos últimos 30 dias").

**O que fazer:**
- No **adapter**, já existe `monthlyGrowth` (atualmente 0). Implementar o cálculo comparando período atual (ex.: últimos 30d) com período anterior (30d antes) usando `analytics_daily_metrics`.
- No **SellerDashboard.tsx**, em cada stat card (ou só nas principais):
  - Exibir ao lado do valor um indicador (seta verde/vermelha ou texto "+X%" / "-X%") quando houver comparação.
- Definir em qual métrica usar `monthlyGrowth` (ex.: vendas ou pedidos) ou calcular tendência por métrica.

**Arquivos:** `src/hooks/analytics/use-seller-analytics-adapter.ts`, `src/pages/seller/dashboard/SellerDashboard.tsx`, `SellerDashboard.css`.

---

#### 2.3.2 Alerta de estoque baixo na seção Top 5 produtos

**Objetivo:** Destacar, na seção "Top 5 produtos" do dashboard, itens com estoque baixo ou zerado.

**O que fazer:**
- Definir regra (ex.: estoque &lt; 5 ou = 0).
- No **SellerDashboard.tsx**, ao renderizar cada item da seção Top 5 produtos:
  - Se estoque baixo/zerado, adicionar classe CSS (ex.: `product-item--low-stock`) ou ícone/texto ("Estoque baixo").
- Opcional: link "Repor estoque" para página de estoque ou edição do produto.

**Arquivos:** `src/pages/seller/dashboard/SellerDashboard.tsx`, `SellerDashboard.css`.

---

#### 2.3.3 Link para Analytics avançado

**Objetivo:** Se existir página de analytics/insights do vendedor, dar acesso rápido no dashboard.

**O que fazer:**
- Verificar rota da página de analytics (ex.: `/seller/analytics` em `seller.routes.tsx`).
- No dashboard (ex.: no header do bloco de stats ou em um card):
  - Adicionar link "Ver analytics completo" ou "Insights" → rota da página de analytics.

**Arquivos:** `src/pages/seller/dashboard/SellerDashboard.tsx`. Verificar `seller.routes.tsx` e existência da página.

---

#### 2.3.4 Consistência do campo de estoque na seção Top 5 produtos

**Objetivo:** Garantir que a seção Top 5 produtos mostre estoque correto e que o dashboard não quebre.

**O que fazer:**
- Verificar no Supabase (e no código que escreve em `products`) se o campo é `stock_quantity`, `total_stock` ou outro.
- No **adapter** (ou hook de top 5 com insights), ao montar os itens do top 5, garantir um campo único de estoque (ex.: `stock_quantity` ou `stock_display`) a partir da tabela `products` ou inventário.
- No **SellerDashboard.tsx**, na seção Top 5 produtos, usar sempre esse campo para exibir estoque (e para alerta de estoque baixo, se aplicável).

**Arquivos:** `src/hooks/analytics/use-seller-analytics-adapter.ts`, `src/pages/seller/dashboard/SellerDashboard.tsx`. Consultar schema da tabela `products` e hooks como `useSellerProducts` / `use-stock-management`.

---

## 3. Ordem sugerida de implementação

1. **Nome do cliente nos pedidos** (adapter + dashboard)  
2. **Remoção de console.log** (SellerDashboard.tsx)  
3. **Texto de período** ("Últimos 30 dias") e, se desejado, **seletor de período** (SellerDashboard.tsx + adapter se filtrar por período)  
4. **Segunda linha de estatísticas** (adapter + SellerDashboard.tsx + CSS) – métricas da opção aprovada (A, B, C ou D)  
5. **Seção Top 5 produtos com insights** (adapter ou hook + SellerDashboard.tsx + CSS) – dados de desempenho por produto e UI informativa  
6. **Pedidos e Top 5 produtos clicáveis** (SellerDashboard.tsx + rotas)  
7. **Data/hora nos pedidos recentes** (SellerDashboard.tsx + formatter)  
8. **Empty states** (SellerDashboard.tsx + CSS)  
9. **Atalho "Pedidos para enviar"** (SellerDashboard.tsx + verificar OrdersManagement)  
10. **Tendência nas métricas** (adapter + dashboard)  
11. **Alerta estoque baixo na seção Top 5** (SellerDashboard.tsx + CSS)  
12. **Link analytics** (SellerDashboard.tsx)  
13. **Campo de estoque na seção Top 5** (adapter/dashboard + schema)

---

## 4. Checklist de verificação antes de implementar

- [ ] Confirmar no Supabase: coluna do cliente em `orders` (`customer_id` ou `user_id`) e tabela (ex.: `users`) com `first_name`, `last_name`.
- [ ] Confirmar campos da tabela `products`: `stock_quantity`, `total_stock` ou outro para exibir estoque.
- [ ] Verificar rotas em `seller.routes.tsx`: listagem de pedidos, detalhe de pedido (se houver), listagem/edição de produtos e página de analytics.
- [ ] Verificar se a página de pedidos do vendedor (`OrdersManagement` ou similar) aceita query param para filtro por status (ex.: `?status=READY_TO_SHIP`).
- [ ] Verificar no Supabase se existe métrica por produto (ex.: `analytics_daily_metrics` com `product_id`, ou tabela de product_views/vendas por produto) para montar o Top 5 com insights.

---

## 5. Resumo de arquivos a alterar

| Arquivo | Alterações previstas |
|--------|----------------------|
| `src/pages/seller/dashboard/SellerDashboard.tsx` | Remover logs; período e seletor; cliente nos pedidos; **segunda linha de estatísticas** (métricas da opção aprovada); **seção Top 5 produtos com insights** (substituir lista simples); data/hora; cliques em pedido/produto; empty states; atalho pedidos para enviar; tendência (opcional); estoque baixo na seção Top 5; link analytics |
| `src/pages/seller/dashboard/SellerDashboard.css` | Layout da **segunda linha de stats** (2 linhas no bloco); estilos para seção Top 5 e insights; empty states; hover para itens clicáveis; alerta estoque baixo |
| `src/hooks/analytics/use-seller-analytics-adapter.ts` (ou hook dedicado) | Expor/calcular campos para **segunda linha** (ticket, rating, store_views, cancelados, clientes no período, etc., conforme opção); query de pedidos com join para nome do cliente; mapear `customer_name`; **top 5 produtos com métricas de insight** (vendas, visualizações, receita, conversão por produto no período); uso de `period`; tendência (opcional); campo de estoque para top 5 |
| `src/utils/formatters.ts` (ou novo) | Função de formatação de data relativa/absoluta para pedidos (se não existir) |

---

## 6. Status da implementação

Atualizado após a implementação. Marque com [x] quando revisado e aprovado.

### 6.1 Implementado

| Item (seção do MD) | Onde foi feito | Observação |
|--------------------|----------------|------------|
| **2.1.1** Nome do cliente nos pedidos | Adapter: busca `users` por `user_id`, mapeia `customer_name`. Dashboard: exibe `(order as any).customer_name ?? 'Cliente'`. | Pedidos enriquecidos na query do adapter (segunda query em `users`). |
| **2.1.2** Remover console.log | `SellerDashboard.tsx` | Não há mais `console.log` no componente. |
| **2.1.3** Período das métricas + seletor | Dashboard: estado `period` ('7d' \| '30d'), botões "7 dias" / "30 dias", label "Últimos X dias" na 1ª seção de stats. Adapter: `calculatedStats` filtra por período. | Seletor só 7d e 30d (não 60d). |
| **2.1.4** Segunda linha de estatísticas | Adapter: `productViews`, `storeViews`, `cartAdds`, `totalStock`, `totalFavorites`. Dashboard: 2 linhas (período + estado atual) com 8 + 4 cards. | Conforme combinação aprovada (Ticket médio, Avaliação média, Visitas na loja, Visualizações de produtos, Itens no carrinho, Estoque total, Favoritos, etc.). |
| **2.2.0** Top 5 produtos com insights | Adapter: query `analytics_product_metrics` por período, agregação por `product_id`, merge com produtos, ordenação por receita, `top5Products`. Dashboard: card "Top 5 Produtos", insights (Visualizações, Vendas no período, Receita). | Fallback: se não houver métricas, mostra 5 produtos com valores 0. |
| **2.2.1** Pedidos e produtos clicáveis | Dashboard: pedido → `navigate('/seller/orders?orderId=...')` (OrdersManagement abre modal do pedido); produto → `navigate('/seller/products')`. | Pedido abre detalhe via URL; produto leva à listagem. |
| **2.2.2** Data/hora nos pedidos | `formatRelativeDate` em `formatters.ts`. Dashboard: exibe `formatRelativeDate(order.created_at)` em cada pedido. | Formato relativo (há X min, há Xh, Ontem, dd MMM). |
| **2.2.3** Atalho "Pedidos para enviar" | Dashboard: botão "X pedido(s) aguardando envio →" para `/seller/orders?status=READY_TO_SHIP`. OrdersManagement: lê `?status=` e `?orderId=` da URL; filtro inicial e abertura do modal do pedido. | `pendingOrders` conta `READY_TO_SHIP`. |
| **2.2.4** Empty states melhorados | Dashboard: blocos com ícone (FiPackage / FiShoppingBag), título, texto e botão CTA. CSS: `.empty-state-block`, `.empty-state-icon`, `.empty-state-title`, `.empty-state-text`, `.btn-empty-state`. | Pedidos: "Ver pedidos". Top 5: "Cadastrar primeiro produto". |
| **Formatter** | `src/utils/formatters.ts`: `formatRelativeDate(dateIso)`. | Retorna "Agora", "há X min", "há Xh", "Ontem", "há X dias" ou "dd MMM". |
| **Estoque no Top 5** | Dashboard: `product.stock_quantity ?? product.total_stock ?? 0`. | Consistência com fallback. |

### 6.2 Implementado (pendências do MD – prioridade baixa)

| Item (seção do MD) | Onde foi feito |
|--------------------|----------------|
| **2.3.1** Indicador de tendência nas métricas | Adapter: `growthStats` (período atual vs anterior), `salesGrowth` e `ordersGrowth`. Dashboard: `stat-trend` (+X% / -X%) nos cards Total de Vendas e Total de Pedidos. |
| **2.3.2** Alerta de estoque baixo na seção Top 5 | Dashboard: classes `product-card--low-stock` e `product-card--out-of-stock` nos cards do Top 5; texto "Estoque baixo" / "Sem estoque" no `stock-status`. CSS: borda esquerda e fundo suave (âmbar/vermelho). |
| **2.3.4** Campo de estoque no Top 5 | Adapter: `top5Products` com `stock_display` (stock_quantity ?? total_stock). Dashboard: usa `stock_display` e regra de estoque baixo. |
| Atalho com filtro por status | Dashboard: navega para `/seller/orders?status=READY_TO_SHIP`. OrdersManagement: `useSearchParams` para `status` e `orderId`; filtro inicial e modal ao abrir com `?orderId=`. |
| Clique no pedido com foco (orderId) | Dashboard: `navigate('/seller/orders?orderId=' + order.id). OrdersManagement: abre modal do pedido quando `?orderId=` está na URL. |
| **2.3.3** Link para Analytics avançado | Dashboard: botão "Insights" no header (ícone FiBarChart2) → `/seller/analytics-pro`. Estilo `.btn-insights`. |

### 6.3 Não implementado (opcional / não solicitado)

| Item (seção do MD) | Observação |
|--------------------|------------|
| Seletor de período 60d | Não adicionado (conforme solicitado). |
| Clique no produto para edição | Navega para `/seller/products` (listagem); não há rota de edição por id. |
| Verificação formal do schema de estoque | Uso de `stock_quantity ?? total_stock` e `stock_display` no adapter; sem checagem explícita no Supabase. |

### 6.4 Parcial ou a revisar

| Item | Situação |
|------|----------|
| **2.2.1** Destino do clique | Pedido → lista com ?orderId= e modal do pedido aberto; produto → listagem. |

---

## 7. Passo a passo de revisão

Use este checklist para garantir que tudo foi implementado com qualidade e boas práticas. Marque cada item após a revisão.

### 7.1 Dados e adapter

- [ ] **Pedidos:** A query de pedidos retorna apenas os campos necessários (id, order_number, total_amount, status, created_at, user_id) e não `select('*')`.
- [ ] **Cliente:** O mapeamento de `customer_name` cobre todos os pedidos (user_id presente e user encontrado em `users`); fallback "Cliente" quando nome vazio ou user não encontrado.
- [ ] **Período:** O filtro de período (7d/30d) é aplicado corretamente em `calculatedStats` (data de corte e filtro em `analytics_daily_metrics`).
- [ ] **Top 5:** A query `analytics_product_metrics` usa o mesmo período (7d/30d) e `seller_id` correto; quando a tabela não existe ou retorna vazio, o dashboard não quebra e mostra produtos com insights em 0.
- [ ] **Estoque e favoritos:** `totalStock` e `totalFavorites` são calculados a partir dos produtos do vendedor; campos `stock_quantity`/`total_stock` e `total_favorites_count` tratados quando ausentes (0 ou undefined).
- [ ] **Sem vazamento de dados:** Nenhum dado sensível (ex.: email, CPF do cliente) é exposto no dashboard além do necessário (ex.: nome para exibição).

### 7.2 UI e acessibilidade

- [ ] **Seletor de período:** Botões "7 dias" e "30 dias" têm estado ativo claro (classe `.active`); o rótulo da seção ("Últimos 7 dias" / "Últimos 30 dias") reflete o período selecionado.
- [ ] **Pedidos e produtos clicáveis:** Itens são `<button type="button">` (ou link semântico), com `onClick` e navegação; não há `<div onClick>` sem role/teclado.
- [ ] **Foco:** Botões de período, pedidos e produtos têm outline visível no foco (ex.: `.order-item-clickable:focus`, `.period-btn:focus`) para navegação por teclado.
- [ ] **Empty states:** Ícone, título e CTA estão visíveis; o botão do empty state é acessível (focus e contraste).

### 7.3 Performance e boas práticas

- [ ] **Queries:** Não há N+1: pedidos enriquecidos com uma segunda query em `users` por lote (ids únicos), não por pedido.
- [ ] **Memoização:** O adapter usa `useMemo`/`useCallback` onde apropriado (calculatedStats, stats, recentOrders, top5Products, refetch).
- [ ] **Loading e erro:** O dashboard trata `isLoading` e `error` do adapter; não há flash de conteúdo incorreto antes dos dados carregarem.
- [ ] **Console:** Nenhum `console.log` (ou outro console) em produção no SellerDashboard e no adapter; se necessário, usar `if (__DEV__)`.

### 7.4 CSS e layout

- [ ] **Grid de estatísticas:** Duas seções (período + estado atual) com linhas completas; em 4 colunas não há “buracos” (ex.: 8 cards = 2 linhas; 4 cards = 1 linha).
- [ ] **Responsivo:** Em breakpoints menores (768px, 640px, 400px), o grid e o header (seletor + botão "Novo Produto") continuam usáveis e legíveis.
- [ ] **Itens clicáveis:** Botões que usam classe `.order-item`/`.product-item` mantêm o mesmo visual dos cards (reset de `appearance`/border/background); hover consistente.
- [ ] **Empty state:** Bloco centralizado, hierarquia clara (título > texto > botão); botão com contraste adequado.

### 7.5 Manutenibilidade e tipos

- [ ] **Tipos:** Pedidos enriquecidos com `customer_name` e produtos do Top 5 com `_views`, `_sales`, `_revenue` estão tipados ou documentados (evitar `any` onde for fácil tipar).
- [ ] **Nomes:** Constantes e props com nomes claros (ex.: `period`, `top5Products`, `customer_name`); sem nomes genéricos demais.
- [ ] **Comentários:** Trechos não óbvios (ex.: fallback de customer_name, agregação do Top 5) têm comentário breve no adapter ou no componente.

### 7.6 Testes manuais sugeridos

- [ ] Trocar período (7d ↔ 30d): rótulo e números da primeira seção de stats atualizam; segunda seção (estado atual) não muda.
- [ ] Sem pedidos: empty state de pedidos com ícone e "Ver pedidos"; com pedidos: nome do cliente e data relativa visíveis; clique leva à listagem.
- [ ] Sem produtos: empty state do Top 5 com "Cadastrar primeiro produto"; com produtos: insights (visualizações, vendas, receita) aparecem; clique leva à listagem.
- [ ] Com `pendingOrders > 0`: atalho "X pedido(s) aguardando envio" aparece e leva a `/seller/orders`.
- [ ] Erro de rede ou Supabase: tela de erro do dashboard é exibida; não há crash nem tela em branco.

---

*Este documento serve como planejamento e registro do status da implementação. A seção 7 deve ser utilizada em revisões de código e antes de dar a funcionalidade como concluída.*

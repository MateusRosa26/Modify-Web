# Seller Dashboard Redesign — Design Spec

**Data:** 2026-03-31
**Escopo:** Redesign completo do `SellerAnalyticsPro` + novo sistema de tracking + melhorias no sistema de insights
**Pagina:** `/vendedor/analises` (SellerAnalyticsPro.tsx)
**Nao inclui:** Pagina de Inicio (SellerDashboard.tsx), sidebar do vendedor, demais paginas do painel

---

## 1. Visao Geral da Arquitetura

### 1.1 Layout

Scroll vertical com secoes + mini-nav sticky horizontal abaixo do header. A mini-nav usa scroll spy para destacar a secao visivel e permite click para smooth-scroll. No mobile, a mini-nav fica scrollavel horizontalmente (chips).

A pagina convive com a sidebar do vendedor existente (SellerSidebar) — nenhuma sidebar adicional e criada.

### 1.2 Estrutura de Secoes (ordem final)

1. **Header** — Titulo "Dashboard" + subtitulo + seletor de periodo (7d/30d/60d/90d) + botao Exportar
2. **Mini-nav sticky** — Visao Geral | Funil | Insights | Produtos | Clientes | Comportamento | Estoque | Cupons | Metas
3. **Visao Geral** — 4 KPI cards primarios com sparklines + grafico temporal principal + 4 KPI cards secundarios
4. **Funil de Vendas** — 5 estagios com taxas e indicador de benchmark
5. **Insights da Semana** — Ate 5 cards com CTAs acionaveis
6. **Performance de Produtos** — Tabela rankeada + segmentacao por categoria + analise por cor + analise por tamanho
7. **Clientes** — Segmentacao matricial (recencia x frequencia) + metricas de retencao + abandono de carrinho
8. **Comportamento** — Dispositivos + origem do trafego + horarios de pico por dia
9. **Metricas Operacionais** — Avaliacao, cancelamentos, reembolsos, produtos ativos, estoque total, valor estoque, aguardando envio + alertas de estoque
10. **Cupons & Promocoes** — Performance de cada cupom com ROI
11. **Metas** — Barras de progresso configuraveis (opcional)

### 1.3 Componentes a Criar

| Componente | Descricao |
|---|---|
| `SectionNav` | Mini-nav sticky com scroll spy e smooth scroll |
| `KpiCard` | Card de metrica com icone, valor, % variacao, sparkline opcional |
| `DashboardChart` | Recharts AreaChart com tabs (Receita/Vendas/Visitas/Conversao) + toggle comparacao de periodo |
| `FunnelVisualization` | Funil de 5 estagios com barras horizontais, taxas entre etapas e indicador de benchmark |
| `InsightCard` | Card de insight com badge de tipo, titulo, descricao, CTA com deep-link |
| `ProductPerformanceTable` | Tabela com sort, filtro por categoria, busca, paginacao e coluna de tendencia |
| `CategoryPieChart` | Recharts PieChart (donut) para segmentacao por categoria |
| `ColorDistribution` | Recharts PieChart para distribuicao de vendas por cor |
| `SizeAnalysis` | Recharts BarChart horizontal para distribuicao de vendas por tamanho |
| `CustomerSegmentation` | Grid de cards matricial (recencia x frequencia) + pie chart de saude |
| `DeviceBreakdown` | Icones com % por dispositivo (mobile/desktop/tablet) |
| `TrafficSources` | Barras horizontais com gradiente mostrando origem do trafego |
| `PeakDaysChart` | Grid de 7 blocos (Seg-Dom) com intensidade de cor por atividade |
| `StockAlertList` | Lista de alertas de estoque com dots de severidade e acao |
| `CouponPerformance` | Cards de cupons com codigo, usos, receita e ROI |
| `GoalProgress` | Barra de progresso com meta, valor atual e % |

### 1.4 Biblioteca de Graficos

**Recharts** — sera adicionada como dependencia. Componentes usados: `AreaChart`, `Area`, `XAxis`, `YAxis`, `Tooltip`, `ResponsiveContainer`, `PieChart`, `Pie`, `Cell`, `BarChart`, `Bar`.

### 1.5 Icones

`react-icons/fi` (Feather Icons) como padrao. `react-icons/ri` quando necessario. Nenhum emoji em nenhum lugar.

### 1.6 Paleta de Cores do Dashboard

```
Brand/primario:     #e6a57e (peach)
Brand escuro:       #c28358, #a67245, #8a6132
Brand claro:        #d4b59e, #fdf6f0
Secundario:         #7FBFE6 (azul claro — segundo eixo de graficos, comparacoes)
Positivo:           #16a34a (verde suave)
Negativo/atencao:   #c2410c (terracota), #b45309 (ambar)
Neutros:            #171717, #525252, #737373, #a3a3a3, #e5e7eb, #f3f4f6
Background:         #F5F4EF (off-white base do site)
Cards:              #FFFFFF com border #e5e7eb
```

---

## 2. Metricas e Fontes de Dados

### NOTA CRITICA SOBRE FONTES DE DADOS

O hook atual (`useSellerAnalyticsPro`) descobriu que `analytics_daily_metrics` pode estar desatualizado. Por isso, os dados sao buscados DIRETAMENTE das fontes primarias:

- **Vendas/receita:** tabela `orders` (fonte mais confiavel)
- **store_views, cart_adds, order_reviews:** tabela `analytics_events` (COUNT por event_type)
- **product_views:** MAX entre 3 fontes: `analytics_product_metrics`, `analytics_events`, `analytics_daily_metrics`
- **Dados de cliente:** tabela `orders` agrupada por `user_id`
- **Dados de produto:** tabela `order_items` (campos: `selected_color`, `selected_size`)

Os novos hooks DEVEM seguir este padrao: queries diretas nas tabelas de origem, nao depender de tabelas de agregacao.

### 2.1 KPIs Primarios (com sparkline)

| Metrica | Query | Calculo | Sparkline |
|---|---|---|---|
| Receita Total | `orders` WHERE seller_id + status sucesso + periodo | SUM(total_amount) | Peach (#e6a57e) |
| Vendas | `orders` WHERE seller_id + status sucesso + periodo | COUNT(*) | Brand (#c28358) |
| Taxa de Conversao | Derivado de vendas, product_views, store_views | `sales_count / (product_views + store_views) * 100` | Brand (#a67245) |
| Ticket Medio | Derivado | `sales_revenue / sales_count` | Brand (#d4946b) |

Status de sucesso para orders: `'PAYMENT_CONFIRMED', 'IN_PRODUCTION', 'READY_TO_SHIP', 'SHIPPED', 'DELIVERED', 'COMPLETED'`

Cada card mostra: icone (Feather), label, valor formatado, % variacao vs periodo anterior (verde/ambar), sparkline dos ultimos N dias do periodo.

**Sparklines — dados time-series:**
Para gerar sparklines, precisamos de dados por dia. Duas abordagens:
1. `orders` agrupados por `DATE(created_at)` para receita/vendas (query com GROUP BY)
2. `analytics_events` agrupados por `DATE(created_at)` para views/cart (query com GROUP BY)

Ambas retornam array `[{date, value}]` que alimenta o Recharts AreaChart compacto (32px altura).

### 2.2 Grafico Temporal Principal

- **Tipo:** Recharts `AreaChart` com fill gradiente
- **Tabs:** Receita | Vendas | Visitas | Conversao — cada tab muda a serie
- **Cor da serie principal:** Peach (#e6a57e) com area fill em opacidade 0.15
- **Toggle "Comparar periodo anterior":** Adiciona segunda serie em #7FBFE6 com linha pontilhada (strokeDasharray)
- **Eixo X:** datas do periodo
- **Eixo Y:** valores (formatados com `formatCurrency` ou `formatNumber` conforme a tab)
- **Tooltip:** mostra data + valor no hover
- **Granularidade:** Diaria (para 7d/30d), semanal (para 60d/90d)

**Fontes de dados por tab (queries time-series retornando [{date, value}]):**
- **Receita:** `orders` WHERE status sucesso + periodo, GROUP BY DATE(created_at) → SUM(total_amount)
- **Vendas:** `orders` WHERE status sucesso + periodo, GROUP BY DATE(created_at) → COUNT
- **Visitas:** `analytics_events` WHERE event_type IN ('store_view','product_view') + periodo, GROUP BY DATE(created_at) → COUNT
- **Conversao:** Derivado dia-a-dia: (vendas do dia / visitas do dia) * 100

**Periodo anterior:** Mesmas queries com date range deslocado. Hook `useDashboardChart` executa ambas em paralelo via Promise.all.

### 2.3 KPIs Secundarios (sem sparkline)

| Metrica | Fonte |
|---|---|
| Visitas a Loja | `analytics_daily_metrics.store_views` SUM |
| Visitas a Produtos | `analytics_daily_metrics.product_views` SUM |
| Adicoes ao Carrinho | `analytics_daily_metrics.cart_adds` SUM |
| Favoritos | `products.total_favorites_count` SUM (all products) |

### 2.4 Funil de Vendas

5 estagios com barras horizontais decrescentes:

| Estagio | Fonte | Cor |
|---|---|---|
| Visitas a Loja | `store_views` | #e6a57e |
| Viram Produtos | `product_views` | #d4946b |
| Add ao Carrinho | `cart_adds` | #c28358 |
| Revisaram Pedido | `order_reviews` | #a67245 |
| Compraram | `sales_count` | #8a6132 |

Entre cada estagio: taxa de conversao (%) + seta + indicador de benchmark:
- Dot verde: acima da media do mercado
- Dot cinza: na media
- Dot ambar: abaixo da media

Benchmarks calibrados para moda BR (ver secao 4).

Dicas contextuais (`info-tip` com `?`) explicando cada estagio para vendedores iniciantes.

### 2.5 Performance de Produtos

**Tabela principal:**
- Colunas: #, Produto (thumb + nome), Views, Carrinho, Vendas, Receita, Conversao, Tendencia
- Coluna **Tendencia**: micro-icone comparando vendas do periodo atual vs anterior:
  - `FiTrendingUp` verde: vendas crescendo
  - `FiMinus` cinza: estavel (variacao < 15%)
  - `FiTrendingDown` ambar: vendas caindo
- Sort por qualquer coluna (default: Receita desc)
- Filtro por categoria (select)
- Busca por nome (input com debounce 300ms)
- Paginacao (5 por pagina)
- Fonte: `analytics_product_metrics` + `products` + `order_items`

**Segmentacao por Categoria:**
- Recharts `PieChart` donut com legenda
- Cores: paleta peach em 5 tons
- Toggle para alternar metrica: Receita | Vendas | Ticket | Views | Carrinho
- Fonte: `order_items` JOIN `products` JOIN `categories`

**Analise por Cor:**
- Recharts `PieChart` donut
- Cores: as cores reais dos produtos (hex de `standard_colors` ou `seller_custom_colors`)
- Fonte: `order_items.selected_color` agrupado por count

**Analise por Tamanho:**
- Recharts `BarChart` horizontal
- Barras em peach com intensidade por volume
- Tamanhos no eixo Y na ordem natural (PP, P, M, G, GG, XG)
- Fonte: `order_items.selected_size` agrupado por count

### 2.6 Segmentacao de Clientes

**Modelo: Matriz Recencia x Frequencia**

| | Comprou 1x (Novo) | Comprou 2-3x (Recorrente) | Comprou 4x+ (Fiel) |
|---|---|---|---|
| **Recente (0-90d)** | Novo Ativo | Recorrente | Fiel |
| **Distante (91-180d)** | Sumiu | Esfriando | Em Risco |
| **Muito distante (180d+)** | Perdido | Dormente | Precisa Resgatar |

Cada segmento tem:
- **Cor:** Verde (Novo Ativo, Recorrente, Fiel) > Ambar (Sumiu, Esfriando) > Terracota (Em Risco, Dormente, Precisa Resgatar, Perdido)
- **Card:** count + % do total + justificativa
- **Acao sugerida:** texto especifico por segmento (ex: "Enviar campanha de reengajamento com 15% de desconto")
- **Pie chart de saude da base:** mostra proporcao visual

Somente segmentos que tem clientes sao exibidos.

**Calculo:**
- Recencia: dias desde a ultima compra (usa `orders.created_at` MAX por `user_id`)
- Frequencia: COUNT de pedidos por `user_id` (all-time desde abertura da loja)
- Fonte: tabela `orders` filtrada por `seller_id` e status de sucesso

**Metricas complementares na mesma secao:**
- Clientes Unicos (no periodo): COUNT DISTINCT `orders.user_id`
- Clientes Recorrentes: % com 2+ pedidos all-time
- Churn Rate (reformulado): % de clientes que estavam "Ativo" no periodo anterior e sairam do segmento
- Receita de Clientes Fieis: SUM receita de clientes com 4+ pedidos / receita total * 100
- Abandono de Carrinho: `cart_abandonment` do hook (carrinhos unicos - vendas / carrinhos unicos * 100)

### 2.7 Comportamento

**Dispositivos:**
- 3 icones (FiSmartphone, FiMonitor, FiTablet) com % de cada
- Fonte: `analytics_events.event_data.device_type` (novo tracking)
- Fallback enquanto nao tem dados: nao exibir secao

**Origem do Trafego:**
- Barras horizontais com gradiente peach
- Fontes: Instagram, Busca Modify, Direto, Google, Outros
- Fonte: `analytics_events.event_data.utm_source` ou `referrer` (novo tracking)
- Fallback enquanto nao tem dados: nao exibir secao

**Horarios de Pico:**
- Grid com 7 colunas (Seg, Ter, Qua, Qui, Sex, Sab, Dom)
- Cada celula mostra intensidade de cor baseada no volume de eventos naquele dia
- Cor: gradiente de #f3f4f6 (baixo) ate #e6a57e (alto)
- Fonte: `analytics_events.created_at` agrupado por dia da semana
- Tooltip on hover: "Segunda: 342 visitas"

### 2.8 Metricas Operacionais

**KPIs (mini-kpi grid 3 colunas):**

| Metrica | Fonte |
|---|---|
| Avaliacao Media | `analytics_daily_metrics.customer_rating` AVG 90d |
| Taxa de Cancelamento | `orders` WHERE status='CANCELLED' / total orders * 100 |
| Taxa de Reembolso | `orders` WHERE status='REFUNDED' / total orders * 100 |
| Produtos Ativos | COUNT `products` WHERE status='ACTIVE' |
| Estoque Total | SUM `product_inventory.quantity` |
| Aguardando Envio | COUNT `orders` WHERE status='READY_TO_SHIP' |

**Alertas de Estoque:**
- Lista de produtos com stock <= 3 e alto volume de views/vendas no periodo
- Cada alerta: dot de severidade (terracota = 0-1 unid, ambar = 2-3 unid) + nome + unidades restantes + vendas no periodo + botao "Repor" (link para /vendedor/estoque)
- Fonte: `product_inventory` JOIN `analytics_product_metrics`
- Exclui produtos com `exclusivity_type = 'unique_piece'`

### 2.9 Cupons & Promocoes

Para cada cupom ativo do vendedor:

| Dado | Fonte |
|---|---|
| Codigo | `coupons.code` |
| Tipo/Descricao | `coupons.discount_type` + `discount_value` |
| Usos | `coupons.current_uses` / `coupons.usage_limit` |
| Validade | `coupons.valid_until` |
| Receita Gerada | SUM `orders.total_amount` WHERE `coupon_usage.coupon_id` = coupon |
| Desconto Total Dado | SUM `coupon_usage.discount_amount` |
| ROI | (receita gerada - desconto total) / desconto total |
| Ticket Medio com Cupom | AVG `orders.total_amount` WHERE coupon used |

Fonte: `coupons` JOIN `coupon_usage` JOIN `orders`

### 2.10 Metas

- Vendedor define meta de receita e/ou vendas para o mes atual
- Progresso: barra com gradiente peach, % de conclusao, valor atual vs meta, quanto falta
- Armazenamento: nova tabela `seller_goals` com campos:
  - `id`, `seller_id`, `goal_type` (revenue/sales), `target_value`, `month` (YYYY-MM), `created_at`
- Se nao tem meta definida: mostrar card com CTA "Definir meta do mes"
- Alerta de insight se estiver abaixo de 50% do ritmo esperado para o ponto do mes

---

## 3. Sistema de Insights (Reformulado)

### 3.1 Persistencia

Migrar de localStorage para tabela `analytics_insights` no Supabase:

```
analytics_insights:
  id (uuid PK)
  seller_id (uuid FK)
  insight_id (text) — identificador unico do tipo (ex: 'low_total_conversion')
  type (text) — 'critical' | 'alert' | 'positive'
  title (text)
  description (text)
  trigger (text)
  category (text) — 'funnel' | 'catalog' | 'temporal' | 'compound' | 'segmentation' | 'product' | 'coupon' | 'goal'
  action_url (text nullable) — deep-link para acao
  metadata (jsonb)
  is_resolved (boolean default false)
  resolved_at (timestamptz nullable)
  created_at (timestamptz)
  expires_at (timestamptz) — 14 dias apos criacao
```

### 3.2 Geracao

**Dois modos:**
1. **Ciclo semanal (segunda 7h BRT):** Insights de tendencia, positivos, temporais
2. **Imediato (a cada carregamento):** Alertas criticos — estoque zero, queda > 50% em qualquer metrica, meta em risco

**Limite:** Ate 5 insights exibidos (max 2 positivos). Cooldown de 14 dias por insight_id.

### 3.3 Display

Cada InsightCard tem:
- Borda lateral colorida (terracota = critico, peach = alerta, verde = positivo)
- Badge com icone SVG + label
- Titulo
- Descricao com recomendacao
- **CTA com deep-link** — botao que leva a pagina relevante:
  - "Criar cupom de frete" → `/vendedor/cupons`
  - "Ver estoque" → `/vendedor/estoque`
  - "Criar promocao" → `/vendedor/cupons`
  - "Ver avaliacoes" → `/vendedor/avaliacoes`
- **Botao "Resolver"** — marca insight como resolvido no banco

### 3.4 Benchmarks Calibrados para Moda BR

Substituir o formato `{ min, max }` por `{ poor, average, good }`:

```typescript
const BENCHMARKS = {
  store_to_product:   { poor: 25, average: 45, good: 60 },
  product_to_cart:    { poor: 4, average: 8, good: 14 },
  cart_to_checkout:   { poor: 25, average: 45, good: 60 },
  checkout_to_sale:   { poor: 35, average: 50, good: 65 },
  total_conversion:   { poor: 0.8, average: 1.5, good: 3.0 },
  cart_abandonment:   { good: 65, average: 78, poor: 85 },  // invertido
  repeat_purchase:    { poor: 12, average: 22, good: 35 },
  avg_ticket_br:      { poor: 120, average: 230, good: 350 },
  wishlist_rate:      { poor: 1.5, average: 4, good: 8 },
};
```

### 3.5 Catalogo Completo de Insights

**FUNIL (6 insights):**

| ID | Tipo | Condicao | Titulo | Acao |
|---|---|---|---|---|
| `low_store_to_product` | critical | store_to_product < poor (25%) | Visitantes Nao Exploram Produtos | Reorganizar secoes da loja |
| `low_product_to_cart` | alert | product_to_cart < poor (4%) | Baixa Adicao ao Carrinho | Melhorar fotos e descricoes |
| `high_cart_abandonment` | critical | cart_abandonment > poor (85%) | Alto Abandono de Carrinho | Criar cupom de frete gratis |
| `low_checkout_completion` | critical | checkout_to_sale < poor (35%) | Desistencia na Finalizacao | Criar cupom de desconto |
| `low_total_conversion` | critical | total_conversion < poor (0.8%) | Conversao Abaixo do Mercado | Analisar funil |
| `high_total_conversion` | positive | total_conversion > good (3.0%) | Conversao Acima da Media | Focar em atrair mais trafego |

**CATALOGO (4 insights):**

| ID | Tipo | Condicao | Titulo | Acao |
|---|---|---|---|---|
| `low_quality_coverage` | alert | >50% produtos sem quality system | Sistema de Qualidade Incompleto | Preencher quality system |
| `missing_size_guide` | alert | Sem guia + vende roupas | Guia de Medidas Ausente | Criar tabela de medidas |
| `low_stock_high_views` | critical | Stock <=3 + views top 20% | Produtos Populares com Estoque Baixo | Repor estoque |
| `no_new_products_30d` | alert | Nenhum produto criado ha 30+ dias | Catalogo Sem Novidades | Cadastrar novo produto |

**PRODUTO ESPECIFICO (3 insights):**

| ID | Tipo | Condicao | Titulo | Acao |
|---|---|---|---|---|
| `product_low_conversion` | alert | Produto com views > media e conversao < 50% da media da loja | [Nome] Atrai mas Nao Converte | Editar produto |
| `product_high_favorites_low_sales` | alert | Favoritos top 10% + vendas bottom 50% | [Nome] com Demanda Nao Convertida | Criar cupom direcionado |
| `product_declining` | alert | Vendas caindo >40% vs periodo anterior + volume minimo 3 vendas | [Nome] em Queda | Revisar preco/fotos |

**SEGMENTACAO (2 insights):**

| ID | Tipo | Condicao | Titulo | Acao |
|---|---|---|---|---|
| `at_risk_growing` | critical | Segmento "Em Risco" cresceu >20% vs periodo anterior | Clientes de Alto Valor Saindo | Campanha de reengajamento |
| `loyal_base_strong` | positive | >30% dos clientes sao Recorrentes ou Fieis | Base de Clientes Saudavel | Programa de fidelidade |

**TEMPORAL (4 insights):**

| ID | Tipo | Condicao | Titulo | Acao |
|---|---|---|---|---|
| `drop_visits` | critical | Visitas caiu >40% (com dados anteriores) | Queda nas Visitas | Divulgar loja nas redes |
| `drop_sales_stable_traffic` | critical | Vendas caiu >50% com trafego estavel | Vendas Caindo com Trafego Estavel | Revisar precos/criar promocao |
| `first_visits` | positive | Primeiras visitas registradas | Primeiras Visitas! | Completar catalogo |
| `first_sales` | positive | Primeiras vendas registradas | Primeiras Vendas! | Monitorar estoque e mensagens |

**CUPOM (1 insight):**

| ID | Tipo | Condicao | Titulo | Acao |
|---|---|---|---|---|
| `coupon_low_roi` | alert | Cupom ativo com ROI < 1 | Cupom [CODIGO] com Baixo Retorno | Revisar ou desativar cupom |

**AVALIACAO (1 insight):**

| ID | Tipo | Condicao | Titulo | Acao |
|---|---|---|---|---|
| `rating_dropping` | alert | Avaliacao caiu >0.5 ponto no periodo | Avaliacao em Queda | Ver avaliacoes recentes |

**META (1 insight):**

| ID | Tipo | Condicao | Titulo | Acao |
|---|---|---|---|---|
| `goal_at_risk` | alert | Meta definida e progresso < 50% do esperado para o ponto do mes | Meta em Risco | Ver dashboard de metas |

**COMPOUND (3 insights):**

| ID | Tipo | Condicao | Titulo | Acao |
|---|---|---|---|---|
| `high_views_low_cart` | critical | store_to_product > good + product_to_cart < poor | Produtos Atraem mas Nao Convertem | Melhorar fotos, guia de medidas, quality system |
| `high_cart_low_checkout` | critical | product_to_cart > average + cart_to_checkout < poor | Interesse Alto mas Checkout Abandonado | Campanha de frete gratis |
| `healthy_funnel` | positive | Todas as taxas acima de `good` | Funil Saudavel | Escalar trafego |

**Total: 25 tipos de insight** (11 critical, 9 alert, 5 positive)

---

## 4. Sistema de Tracking (Novo)

### 4.1 Arquitetura

Event queue client-side com batch insert no Supabase:
- Fila em memoria (array)
- Flush a cada 10 eventos ou 30 segundos (o que vier primeiro)
- `navigator.sendBeacon` no page unload para nao perder eventos
- Todos os eventos incluem: `session_id`, `device_type`, `utm_data`

### 4.2 Inicializacao

Funcao `initAnalytics()` chamada uma vez no App.tsx:
1. Gerar/recuperar `session_id` via `sessionStorage`
2. Capturar UTM params da URL e persistir em `sessionStorage`
3. Detectar device info (mobile/desktop/tablet, browser, OS)
4. Iniciar flush timer
5. Enviar evento `session_start`

### 4.3 Novos Hooks de Tracking

| Hook | Evento | Dados |
|---|---|---|
| `usePageDwellTime` | `page_dwell_time` | page_name, dwell_time_ms, product_id, seller_id |
| `useScrollDepth` | `scroll_depth` | page_name, depth_percent (25/50/75/100), product_id |

### 4.4 Dados Capturados Automaticamente

| Dado | Como | Armazenamento |
|---|---|---|
| Session ID | `sessionStorage` UUID | `event_data.session_id` |
| Device type | User-Agent regex | `event_data.device_type` |
| Browser/OS | User-Agent parse | `event_data.browser`, `event_data.os` |
| UTM params | URL parse on landing | `event_data.utm_source/medium/campaign` |
| Referrer | `document.referrer` | `event_data.referrer` |
| Screen size | `window.screen` bucketed | `event_data.screen_size` (small/medium/large) |

### 4.5 Agregacao

Job diario (Supabase Edge Function ou pg_cron) que agrega `analytics_events` em tabelas de resumo:
- `analytics_daily_metrics` — ja existe, expandir com device/utm counts
- `analytics_product_metrics` — ja existe
- Retencao de eventos brutos: 90 dias. Agregados: indefinido.

### 4.6 Privacy (LGPD)

- Session ID e anonimo, nao identifica o usuario entre sessoes
- Sem cookies — tudo em `sessionStorage`
- Device info bucketed (small/medium/large) em vez de pixels exatos
- Documentar na Politica de Privacidade como "interesse legitimo" (Art. 10 LGPD)
- `user_id` opcional (so quando logado) para permitir right to deletion

---

## 5. Performance e Responsividade

### 5.1 Lazy Loading por Secao

As secoes abaixo do fold sao lazy-loaded com `IntersectionObserver`:
- **Carrega imediatamente:** Visao Geral (KPIs + grafico), Funil
- **Lazy (quando entra no viewport):** Insights, Produtos, Clientes, Comportamento, Operacional, Cupons, Metas

Cada secao lazy mostra um skeleton placeholder ate carregar.

### 5.2 Divisao de Hooks

O hook monolitico `useSellerAnalyticsPro` (2000+ linhas, ~15 queries) sera dividido em hooks menores:

| Hook | Dados | Secoes que Usa |
|---|---|---|
| `useDashboardKpis` | KPIs primarios + secundarios + sparklines | Visao Geral |
| `useDashboardChart` | Dados do grafico temporal | Visao Geral |
| `useDashboardFunnel` | 5 estagios do funil + benchmarks | Funil |
| `useDashboardProducts` | Tabela de produtos + categorias + cores + tamanhos | Produtos |
| `useDashboardCustomers` | Segmentacao + retencao + churn + abandono | Clientes |
| `useDashboardBehavior` | Dispositivos + trafego + horarios pico | Comportamento |
| `useDashboardOperations` | Estoque + alertas + avaliacoes + cancelamentos | Operacional |
| `useDashboardCoupons` | Cupons + ROI | Cupons |
| `useDashboardGoals` | Metas + progresso | Metas |
| `useDashboardInsights` | Geracao e fetch de insights | Insights |

Cada hook usa React Query com `staleTime: 5min` e `enabled` controlado pelo IntersectionObserver (so executa quando a secao entra no viewport).

### 5.3 Responsividade

| Breakpoint | Layout |
|---|---|
| **Desktop (>1024px)** | KPI grid 4 colunas, two-col grids, tabela completa |
| **Tablet (768-1024px)** | KPI grid 2 colunas, two-col em stack, tabela com scroll horizontal |
| **Mobile (<768px)** | KPI grid 1 coluna, tudo em stack, mini-nav scrollavel horizontal, tabela simplificada |

A sidebar do vendedor ja colapsa em mobile (hamburger menu), entao o main content ocupa 100%.

---

## 6. Exportacao

Manter funcionalidades existentes (CSV, Excel, PDF) e expandir para incluir todas as novas secoes:
- Cada secao exportavel separadamente ou tudo junto
- PDF com layout formatado por secao
- CSV/Excel com uma aba por secao

---

## 7. Nova Tabela: seller_goals

```sql
CREATE TABLE seller_goals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_id UUID NOT NULL REFERENCES seller_profiles(id) ON DELETE CASCADE,
  goal_type TEXT NOT NULL CHECK (goal_type IN ('revenue', 'sales')),
  target_value NUMERIC NOT NULL,
  month TEXT NOT NULL, -- formato 'YYYY-MM'
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(seller_id, goal_type, month)
);
```

---

## 8. Migracao da Pagina Existente

A pagina `SellerAnalyticsPro.tsx` atual (~1600 linhas + CSS) sera **substituida inteiramente**, nao incrementada. O arquivo CSS module tambem sera reescrito.

Manter:
- Rota existente (`/vendedor/analises`)
- Referencia na sidebar (`SellerSidebar.tsx` — item "Dashboard")
- Hook `useSellerAnalyticsPro` como fonte temporaria durante a transicao, ate os hooks novos estarem prontos

Remover:
- Componente `SegmentationPieChart` inline (substituido por Recharts)
- Componente `ProductImageRow` inline (substituido por `ProductPerformanceTable`)
- Debug console.logs no hook

---

## 9. Auditoria de Dados — Gaps e Pre-requisitos

### 9.1 Queries Novas Necessarias (dados existem, logica nao)

| Query | Tabelas | Retorno | Usado em |
|---|---|---|---|
| Serie temporal de receita por dia | `orders` GROUP BY DATE(created_at) | [{date, value}] | Grafico principal, Sparklines |
| Serie temporal de vendas por dia | `orders` GROUP BY DATE(created_at) | [{date, count}] | Grafico principal, Sparklines |
| Serie temporal de visitas por dia | `analytics_events` GROUP BY DATE(created_at) | [{date, count}] | Grafico principal, Sparklines |
| Vendas por cor | `order_items.selected_color` JOIN orders | [{color, count}] | Analise por Cor |
| Vendas por tamanho | `order_items.selected_size` JOIN orders | [{size, count}] | Analise por Tamanho |
| Tendencia por produto | Comparar metricas do periodo atual vs anterior por product_id | [{product_id, trend}] | Coluna Tendencia na tabela |
| Frequencia de compra por cliente | `orders` GROUP BY user_id → COUNT | {user_id: count} | Segmentacao matricial |
| Churn reformulado | Clientes "Ativo" no periodo anterior que sairam | number | KPI de churn |
| Receita de fieis | `orders` WHERE user_id tem 4+ pedidos | number | KPI de receita fiel |
| Cancelamentos/reembolsos | `orders` WHERE status IN ('CANCELLED','REFUNDED') | {count, percentage} | Metricas operacionais |
| Valor de estoque | `product_inventory` JOIN `products` → SUM(quantity * price) | number | Metricas operacionais |
| Receita por cupom | `coupon_usage` JOIN `orders` | {revenue, discount, roi} | Cupons |
| Horarios de pico | `analytics_events` GROUP BY EXTRACT(dow) | [{day, count}] | Horarios de pico |

### 9.2 Migrations Necessarias

**Migration 1: Expandir analytics_insights**
```sql
ALTER TABLE analytics_insights
  ADD COLUMN IF NOT EXISTS trigger TEXT,
  ADD COLUMN IF NOT EXISTS category TEXT,
  ADD COLUMN IF NOT EXISTS action_url TEXT,
  ADD COLUMN IF NOT EXISTS metadata JSONB,
  ADD COLUMN IF NOT EXISTS expires_at TIMESTAMPTZ;
```

**Migration 2: Criar seller_goals**
```sql
CREATE TABLE seller_goals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_id UUID NOT NULL REFERENCES seller_profiles(id) ON DELETE CASCADE,
  goal_type TEXT NOT NULL CHECK (goal_type IN ('revenue', 'sales')),
  target_value NUMERIC NOT NULL,
  month TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(seller_id, goal_type, month)
);

ALTER TABLE seller_goals ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Sellers can manage their own goals"
  ON seller_goals FOR ALL
  USING (seller_id IN (SELECT id FROM seller_profiles WHERE user_id = auth.uid()))
  WITH CHECK (seller_id IN (SELECT id FROM seller_profiles WHERE user_id = auth.uid()));
```

### 9.3 Tracking Novo — Implementacao Gradual

As secoes de **Dispositivos** e **Origem do Trafego** dependem de dados que ainda nao existem no `analytics_events.event_data`. A implementacao deve ser:

1. **Fase 1 (com o dashboard):** Implementar `initAnalytics()` que captura session_id, device_type, utm_source, referrer e injeta em todo evento `analytics_events.event_data`
2. **Fase 2 (apos ~7 dias de coleta):** Ativar as secoes no dashboard quando houver dados suficientes
3. **Condicional no UI:** Verificar se existem eventos com `event_data->>'device_type' IS NOT NULL` antes de renderizar essas secoes. Se nao houver, ocultar.

### 9.4 Campos Corretos nas Tabelas

Mapeamento de nomes de campos reais (confirmados no codigo):

| Onde o spec referencia | Campo real na tabela |
|---|---|
| `order_items.color_name` | `order_items.selected_color` (TEXT) |
| `order_items.size` | `order_items.selected_size` (TEXT) |
| `products.exclusivity_type` | Via relacao `product_exclusivity.exclusivity_type` |
| `analytics_daily_metrics.sales_revenue` | Nao usar diretamente — buscar de `orders` |
| `analytics_daily_metrics.product_views` | Nao usar diretamente — logica de 3 fontes |

### 9.5 Supabase Queries — Exemplos das Mais Complexas

**Vendas por cor (para PieChart):**
```typescript
const { data } = await supabase
  .from('order_items')
  .select('selected_color, orders!inner(seller_id, status, created_at)')
  .eq('orders.seller_id', sellerProfileId)
  .in('orders.status', SUCCESS_STATUSES)
  .gte('orders.created_at', startDate.toISOString())
  .lte('orders.created_at', endDate.toISOString());

// Agrupar client-side:
const colorCounts = data.reduce((acc, item) => {
  const color = item.selected_color || 'Sem cor';
  acc[color] = (acc[color] || 0) + 1;
  return acc;
}, {});
```

**Serie temporal de receita (para grafico):**
```typescript
const { data: orders } = await supabase
  .from('orders')
  .select('total_amount, created_at')
  .eq('seller_id', sellerProfileId)
  .in('status', SUCCESS_STATUSES)
  .gte('created_at', startDate.toISOString())
  .lte('created_at', endDate.toISOString())
  .order('created_at', { ascending: true });

// Agrupar por dia client-side:
const dailyRevenue = orders.reduce((acc, order) => {
  const date = order.created_at.split('T')[0];
  acc[date] = (acc[date] || 0) + parseFloat(order.total_amount);
  return acc;
}, {});
// Converter para array: Object.entries(dailyRevenue).map(([date, value]) => ({date, value}))
```

**Segmentacao matricial (recencia x frequencia):**
```typescript
// 1. Buscar todos os pedidos do seller agrupados por user_id
const { data: allOrders } = await supabase
  .from('orders')
  .select('user_id, created_at')
  .eq('seller_id', sellerProfileId)
  .in('status', SUCCESS_STATUSES);

// 2. Calcular recencia e frequencia por cliente
const customers = {};
allOrders.forEach(order => {
  if (!order.user_id) return;
  if (!customers[order.user_id]) {
    customers[order.user_id] = { count: 0, lastPurchase: new Date(0) };
  }
  customers[order.user_id].count++;
  const date = new Date(order.created_at);
  if (date > customers[order.user_id].lastPurchase) {
    customers[order.user_id].lastPurchase = date;
  }
});

// 3. Classificar em segmentos
const today = new Date();
Object.entries(customers).forEach(([userId, data]) => {
  const daysSince = Math.floor((today - data.lastPurchase) / (1000*60*60*24));
  const recency = daysSince <= 90 ? 'recent' : daysSince <= 180 ? 'distant' : 'very_distant';
  const frequency = data.count === 1 ? 'new' : data.count <= 3 ? 'recurring' : 'loyal';
  // segment = SEGMENT_MAP[recency][frequency]
});
```

**ROI de cupom:**
```typescript
const { data: usage } = await supabase
  .from('coupon_usage')
  .select('discount_amount, order_id, orders!inner(total_amount)')
  .eq('coupon_id', couponId)
  .eq('status', 'confirmed');

const totalRevenue = usage.reduce((sum, u) => sum + parseFloat(u.orders.total_amount), 0);
const totalDiscount = usage.reduce((sum, u) => sum + parseFloat(u.discount_amount), 0);
const roi = totalDiscount > 0 ? (totalRevenue - totalDiscount) / totalDiscount : 0;
```

---

## 10. Ordem de Implementacao Sugerida

Para minimizar risco e entregar valor incremental:

1. **Migrations** (seller_goals + analytics_insights expansion)
2. **Hooks de dados** (dividir useSellerAnalyticsPro em 10 hooks menores)
3. **Componentes base** (KpiCard, SectionNav, DashboardChart)
4. **Secao Visao Geral** (KPIs + grafico — ja entrega valor)
5. **Secao Funil** (ja existe, melhorar com benchmarks)
6. **Secao Insights** (migrar para banco + novos gatilhos)
7. **Secao Produtos** (tabela + cor + tamanho)
8. **Secao Clientes** (segmentacao matricial)
9. **Secao Operacional** (estoque + alertas)
10. **Secao Cupons** (ROI)
11. **Secao Metas** (goals)
12. **Secao Comportamento** (depende do tracking novo)
13. **Tracking novo** (initAnalytics, session, UTM, device)
14. **Lazy loading + performance**
15. **Responsividade mobile**

---

## 11. Criterios de Sucesso

1. Dashboard carrega KPIs em < 2 segundos
2. Todas as secoes carregam em < 5 segundos com lazy loading
3. Todos os dados sao fidedignos (conferidos contra queries SQL diretas no Supabase)
4. Responsivo e funcional em mobile (testado em 375px width)
5. Insights geram alertas relevantes (sem falsos positivos por benchmarks errados)
6. Vendedor iniciante entende cada metrica (dicas contextuais em todas as metricas nao-obvias)
7. Vendedor experiente consegue navegar rapidamente via mini-nav e exportar dados

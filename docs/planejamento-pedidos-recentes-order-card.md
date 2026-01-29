# Planejamento: Padronizar "Pedidos Recentes" do Dashboard com o OrderCard

## Objetivo

Replicar na seção **Pedidos Recentes** do **SellerDashboard** o mesmo card de pedido usado na página **Gerenciamento de Pedidos** (`/seller/orders`), com **todas as funcionalidades** e **posições equivalentes**, garantindo layout e comportamento idênticos.

---

## 1. Anatomia do OrderCard (referência para replicar)

Estrutura exata do DOM e das classes a manter no dashboard. Cada bloco deve aparecer na **mesma posição visual** (header no topo, body no meio, footer embaixo).

### 1.1 Container principal

| Elemento | Classe | Conteúdo / Papel | Posição equivalente |
|----------|--------|------------------|----------------------|
| Card raiz | `div.order-card` | Container do card (fundo branco, borda, sombra, flex coluna, gap 16px) | Card inteiro |

- [ ] **Check:** No dashboard, cada pedido recente está dentro de um `div.order-card` com as mesmas classes.

---

### 1.2 Header do card (`order-card-header`)

| Elemento | Classe | Conteúdo / Papel | Posição equivalente |
|----------|--------|------------------|----------------------|
| Container do header | `div.order-card-header` | Flex space-between; borda inferior; padding-bottom 12px | Topo do card |
| Número do pedido | `span.order-number` | Texto: `Pedido #` + `order.order_number` (ex.: "Pedido #", "26/01/2026" como número do pedido — ajustar se o formato for outro) | Esquerda do header |
| Data | `span.order-date` | Data formatada: `new Date(order.created_at).toLocaleDateString('pt-BR')` (ex.: "26/01/2026") | Direita do header |

- [ ] **Check:** Header do card no dashboard contém `order-card-header` com `order-number` e `order-date` nas mesmas posições (número à esquerda, data à direita).

---

### 1.3 Body do card (`order-card-body`)

| Elemento | Classe | Conteúdo / Papel | Posição equivalente |
|----------|--------|------------------|----------------------|
| Container do body | `div.order-card-body` | Flex space-between; gap 16px; align-items flex-start | Meio do card, abaixo do header |

#### 1.3.1 Grupo de informações (`order-info-group`)

| Elemento | Classe | Conteúdo / Papel | Posição equivalente |
|----------|--------|------------------|----------------------|
| Grupo | `div.order-info-group` | Flex coluna; gap 12px; flex 1 | Lado esquerdo do body |

#### 1.3.2 Bloco PRODUTOS (`order-info-item` primeiro)

| Elemento | Classe | Conteúdo / Papel | Posição equivalente |
|----------|--------|------------------|----------------------|
| Container do item | `div.order-info-item` | Flex coluna; gap 4px | Primeiro bloco do grupo |
| Label | `span.order-info-label` | Texto: "Produtos" (CSS uppercase → "PRODUTOS") | Acima da lista |
| Lista de produtos | `div.order-products-list` | Flex coluna; gap 6px | Lista de itens |
| Item da lista | `div.order-product-item` | Um por produto; flex; gap 8px | Linha "Nx Nome" |
| Quantidade | `span.product-quantity` | Texto: `item.quantity + 'x'` (ex.: "1x"); min-width 32px | Esquerda da linha |
| Nome do produto | `span.product-name` | Texto: `item.product?.name` ou "Produto não encontrado" | Direita da quantidade |
| Fallback sem itens | `span.order-info-value` | Texto: "Nenhum item" quando `!order.items?.length` | Mesma área da lista |

- [ ] **Check:** No dashboard, body contém `order-info-group` com primeiro `order-info-item` exibindo label "PRODUTOS" e lista `order-products-list` com `order-product-item` (product-quantity + product-name) para cada item.

#### 1.3.3 Bloco VALOR TOTAL (`order-info-item` segundo)

| Elemento | Classe | Conteúdo / Papel | Posição equivalente |
|----------|--------|------------------|----------------------|
| Container do item | `div.order-info-item` | Flex coluna; gap 4px | Segundo bloco do grupo |
| Label | `span.order-info-label` | Texto: "Valor Total" (CSS → "VALOR TOTAL") | Acima do valor |
| Valor | `span.order-info-value.order-value` | Texto: `formatCurrency(order.total_amount)` (ex.: "R$ 115,40"); fonte maior e em negrito | Abaixo do label |

- [ ] **Check:** Segundo `order-info-item` no dashboard exibe "VALOR TOTAL" e o valor formatado com as classes `order-info-value order-value`.

#### 1.3.4 Status (`order-status-wrapper`)

| Elemento | Classe | Conteúdo / Papel | Posição equivalente |
|----------|--------|------------------|----------------------|
| Wrapper | `div.order-status-wrapper` | Flex align-items flex-start | Lado direito do body (alinhado ao topo) |
| Badge de status | `span.order-status.status-{getStatusClass(order.status)}` | Texto: `statusLabels[order.status]` ou `order.status`; classes por status (ex.: `status-payment_confirmed`) | Badge colorido (ex.: "Pagamento Confirmado") |

- [ ] **Check:** No dashboard, `order-status-wrapper` com `order-status` e classe de status equivalente (ex.: `status-payment_confirmed`) na mesma posição (direita do body).

---

### 1.4 Footer do card (`order-card-footer`)

| Elemento | Classe | Conteúdo / Papel | Posição equivalente |
|----------|--------|------------------|----------------------|
| Container do footer | `div.order-card-footer` | Flex; gap 12px; justify-content flex-end; padding-top 12px; borda superior | Parte inferior do card |
| Botão Anexar NF-e | `button.btn-attach-invoice` | Atributo `title="Anexar NF-e"`; ícone FiFileText + texto "Anexar NF-e"; abre modal de upload | Primeiro botão (esquerda no grupo de botões) |
| Botão Gerar Etiqueta | `button.btn-contextual.btn-placeholder` | Texto "Gerar Etiqueta" (ou "Baixando..." quando loading); exibido apenas se `getContextualAction(order.status)` retornar ação (ex.: PAYMENT_CONFIRMED, READY_TO_SHIP, etc.) | Segundo botão (meio) |
| Botão Ver Detalhes | `button.btn-view` | Texto "Ver Detalhes"; chama `onViewDetails(order)` (no dashboard: navegar para `/seller/orders?orderId=...`) | Último botão (direita) |

- [ ] **Check:** Footer no dashboard contém os três botões na mesma ordem e com as mesmas classes e comportamentos (Anexar NF-e, Gerar Etiqueta quando aplicável, Ver Detalhes).

---

### 1.5 Funcionalidades e dependências

| Funcionalidade | Onde está | O que replicar no dashboard |
|----------------|-----------|------------------------------|
| **Dados do pedido** | `SellerOrder` (use-seller-orders) | Pedidos recentes devem ter `id`, `order_number`, `created_at`, `total_amount`, `status`, **`items`** (array com `id`, `quantity`, `product: { name }`). |
| **formatCurrency** | `@utils/formatters` | Usar no valor total. |
| **statusLabels** | Mapa em OrdersManagement (ou compartilhado) | Mesmo mapa: PENDING_PAYMENT → "Aguardando Pagamento", PAYMENT_CONFIRMED → "Pagamento Confirmado", etc. |
| **getStatusClass(order.status)** | OrderCard.tsx | Mapear status para classe CSS (ex.: DELIVERED → "completed"; demais → lowercase). |
| **getContextualAction(order.status)** | OrderCard.tsx | Retornar `{ label: 'Gerar Etiqueta', isPlaceholder: true }` para PAYMENT_CONFIRMED, LABEL_GENERATED, LABEL_EXPIRED, READY_TO_SHIP; senão null. |
| **Modal Anexar NF-e** | `InvoiceUploadModal` (OrderCard) | Incluir no dashboard: mesmo componente com `orderId`, `orderNumber`, `isOpen`, `onClose`. |
| **Gerar Etiqueta** | `useMelhorEnvio().downloadShippingLabelPDF` | No dashboard, mesmo fluxo: loading, chamada à API, feedback. |
| **Ver Detalhes** | `onViewDetails(order)` | No dashboard: `navigate(\`/seller/orders?orderId=${order.id}\`)` (e opcionalmente abrir modal na página de pedidos se a rota suportar). |

- [ ] **Check:** Todas as funcionalidades acima estão disponíveis ou implementadas no contexto do dashboard (dados, labels, ações, modal, etiqueta, navegação).

---

### 1.6 Estilos CSS a manter

Arquivo de referência: `src/pages/seller/orders/OrdersManagement.css`.

- `.order-card`, `.order-card:hover`
- `.order-card-header`, `.order-number`, `.order-date`
- `.order-card-body`, `.order-info-group`, `.order-info-item`, `.order-info-label`, `.order-info-value`, `.order-info-value.order-value`
- `.order-products-list`, `.order-product-item`, `.product-quantity`, `.product-name`
- `.order-status-wrapper`, `.order-status`, `.status-*` (todas as variantes)
- `.order-card-footer`, `.btn-attach-invoice`, `.btn-contextual`, `.btn-contextual.btn-placeholder`, `.btn-view`

- [ ] **Check:** Os mesmos estilos (ou arquivo CSS compartilhado) são aplicados aos cards de pedidos recentes no dashboard para que layout e posições coincidam com a página de pedidos.

---

## 2. Fases do planejamento (com checks entre cada passo)

### Fase 1 — Dados: pedidos recentes com `items`

Objetivo: Garantir que cada pedido recente no dashboard tenha a mesma forma que `SellerOrder` (incluindo `items`) para poder usar o OrderCard sem alterar o componente.

| # | Tarefa | Check |
|---|--------|-------|
| 1.1 | Decidir fonte: enriquecer `use-seller-analytics-adapter` com `items` OU usar `useSellerOrders` + slice(0, 5) no dashboard. | [ ] |
| 1.2 | Se enriquecer adapter: na query de `orders`, para os IDs retornados buscar `order_items` (e produto/nome) e montar `items: [{ id, quantity, product: { name } }]` em cada pedido. | [ ] |
| 1.3 | Garantir tipo: `recentOrders` no dashboard tipado como `SellerOrder[]` (ou compatível: id, order_number, status, total_amount, created_at, items). | [ ] |
| 1.4 | Testar: em ambiente de dev, listar pedidos recentes e inspecionar que cada um tem `items` preenchido. | [ ] |

---

### Fase 2 — Estilos: reutilizar CSS do OrderCard no dashboard

Objetivo: Cards de pedidos recentes no dashboard usarem as mesmas classes e aparência da página de pedidos.

| # | Tarefa | Check |
|---|--------|-------|
| 2.1 | Extrair estilos do OrderCard de `OrdersManagement.css` para um arquivo compartilhado (ex.: `src/components/orders/OrderCard.css` ou `src/styles/order-card.css`). Incluir: .order-card, .order-card-header, .order-card-body, .order-card-footer, .order-info-*, .order-products-list, .order-product-item, .product-quantity, .product-name, .order-status-*, .btn-attach-invoice, .btn-contextual, .btn-view. | [ ] |
| 2.2 | Importar o novo CSS em `OrdersManagement.tsx` (ou .css) e em `SellerDashboard.tsx` (ou .css). | [ ] |
| 2.3 | Remover ou comentar regras duplicadas de `OrdersManagement.css` referentes ao OrderCard. | [ ] |
| 2.4 | Garantir que `.orders-list` no dashboard use o mesmo gap (ex.: 16px) que na página de pedidos. | [ ] |
| 2.5 | Verificar responsividade: em mobile, botões do footer e layout do body continuam legíveis e nas posições equivalentes. | [ ] |

---

### Fase 3 — UI: usar OrderCard no dashboard com todas as funcionalidades

Objetivo: Substituir a lista atual de “Pedidos Recentes” por uma lista de `OrderCard` com header, body (produtos, valor total, status) e footer (Anexar NF-e, Gerar Etiqueta, Ver Detalhes) nas posições equivalentes.

| # | Tarefa | Check |
|---|--------|-------|
| 3.1 | Em `SellerDashboard.tsx`, importar `OrderCard` de `@components/orders/OrderCard`. | [ ] |
| 3.2 | Definir ou importar `statusLabels` (mesmo mapa usado em OrdersManagement). | [ ] |
| 3.3 | Implementar `onViewDetails`: navegar para `/seller/orders?orderId=${order.id}`. | [ ] |
| 3.4 | Substituir o `recentOrders.map` atual (botão com order-item) por `recentOrders.map(order => <OrderCard key={order.id} order={order} onViewDetails={...} statusLabels={statusLabels} />)`. | [ ] |
| 3.5 | Garantir que cada pedido passado para `OrderCard` tenha `items` (para lista PRODUTOS e demais campos). | [ ] |
| 3.6 | Verificar header: "Pedido #" + order_number à esquerda; data (pt-BR) à direita. | [ ] |
| 3.7 | Verificar body: primeiro order-info-item = PRODUTOS + order-products-list; segundo = VALOR TOTAL + valor; order-status-wrapper com badge à direita. | [ ] |
| 3.8 | Verificar footer: botão Anexar NF-e (abre InvoiceUploadModal); botão Gerar Etiqueta quando getContextualAction retorna valor; botão Ver Detalhes. | [ ] |
| 3.9 | Manter empty state quando `recentOrders.length === 0` (mensagem + link/botão "Ver pedidos"). | [ ] |

---

### Fase 4 — Ajustes finais e validação

Objetivo: Alinhar detalhes visuais e de comportamento ao OrderCard da página de pedidos.

| # | Tarefa | Check |
|---|--------|-------|
| 4.1 | Comparar no browser: um card na lista de pedidos e um card de pedido recente no dashboard — mesma estrutura de blocos (header / body / footer) e mesma ordem de elementos. | [ ] |
| 4.2 | Testar Anexar NF-e no dashboard: modal abre e envia corretamente. | [ ] |
| 4.3 | Testar Gerar Etiqueta no dashboard quando aplicável: loading e download. | [ ] |
| 4.4 | Testar Ver Detalhes: redireciona para `/seller/orders?orderId=...` e, se implementado, abre o modal de detalhes na página de pedidos. | [ ] |
| 4.5 | Remover estilos e markup antigos do dashboard que não forem mais usados (ex.: .order-item, .order-info, .order-details específicos da lista antiga). | [ ] |

---

## 3. Resumo do que compõe o card do pedido (checklist de replicação)

- [ ] **Container:** `div.order-card`
- [ ] **Header:** `div.order-card-header` → `span.order-number` ("Pedido #" + número) + `span.order-date` (data pt-BR)
- [ ] **Body:** `div.order-card-body`
  - [ ] `div.order-info-group`
    - [ ] Primeiro `div.order-info-item`: label "Produtos" + `div.order-products-list` → para cada item `div.order-product-item` com `span.product-quantity` + `span.product-name`
    - [ ] Segundo `div.order-info-item`: label "Valor Total" + `span.order-info-value.order-value`
  - [ ] `div.order-status-wrapper` → `span.order-status.status-{status}`
- [ ] **Footer:** `div.order-card-footer`
  - [ ] `button.btn-attach-invoice` (Anexar NF-e) + ícone
  - [ ] `button.btn-contextual.btn-placeholder` (Gerar Etiqueta) quando aplicável
  - [ ] `button.btn-view` (Ver Detalhes)
- [ ] **Funcionalidades:** statusLabels, getStatusClass, getContextualAction, formatCurrency, InvoiceUploadModal, downloadShippingLabelPDF, onViewDetails → navegação
- [ ] **Dados:** `order` com `items` (quantity, product.name)
- [ ] **CSS:** Mesmos estilos da página de pedidos (via arquivo compartilhado ou import)

---

## 4. Arquivos envolvidos

| Arquivo | Ação |
|---------|------|
| `src/hooks/analytics/use-seller-analytics-adapter.ts` | Enriquecer `orders`/`recentOrders` com `items` (Fase 1). |
| `src/components/orders/OrderCard.css` (novo) ou `src/styles/order-card.css` | Conter todos os estilos do OrderCard (Fase 2). |
| `src/pages/seller/orders/OrdersManagement.css` | Remover/ajustar regras movidas para OrderCard.css (Fase 2). |
| `src/pages/seller/dashboard/SellerDashboard.tsx` | Usar OrderCard, statusLabels, onViewDetails; manter empty state (Fase 3). |
| `src/pages/seller/dashboard/SellerDashboard.css` | Importar OrderCard.css se necessário; ajustar .orders-list; remover estilos obsoletos (Fase 4). |

---

## 5. Ordem de execução recomendada

1. **Fase 1** — Dados (items nos pedidos recentes).  
2. **Fase 2** — Extrair e importar CSS do OrderCard.  
3. **Fase 3** — Trocar lista do dashboard por OrderCard e conectar todas as ações.  
4. **Fase 4** — Comparação visual, testes de ações e limpeza de código.

Com isso, o card de pedido no dashboard fica idêntico em estrutura, posições e funcionalidades ao OrderCard da página de pedidos.

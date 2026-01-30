# Planejamento: Top 5 Produtos no Dashboard = layout do ProductCard (Meus Produtos)

## Objetivo

Fazer o bloco **Top 5 Produtos** do **SellerDashboard** usar a mesma estrutura e elementos do **ProductCard** da página **Meus Produtos** (`/seller/products`), com **verificação e confirmação após cada mudança** antes de seguir para a próxima.

---

## Situação atual

### Dashboard (Top 5)

- **Arquivo:** `src/pages/seller/dashboard/SellerDashboard.tsx`
- **Estrutura:** Lista de `div.product-card` com `product-image-wrapper` (imagem + preço), `product-info` (nome) e `product-stats` (views, vendas, favoritos, carrinho, status-badge, stock-status). Layout alinhado ao ProductCard de Meus Produtos.
- **Dados:** `top5Products` tem `id`, `name`, `price`, `images`, `_views`, `_sales`, `_revenue`, `stock_display`, `stockStatus`, `totalFavorites`, `cartAdditionsThisMonth`, `status`.

### Meus Produtos (ProductCard)

- **Onde:** `src/pages/seller/products/list/MyProducts.tsx` — ProductCard **local** (não o de `@components/product`).
- **Elementos:** `product-image-wrapper` (imagem + coluna de preço), `product-info` (nome, descrição), `product-stats` (views-count, sales-count, favorites-count, cart-additions-count, status-badge, stock-status).
- **Estilos:** `MyProducts.css`.

---

## Anatomia do ProductCard (referência)

Cada item do Top 5 deve ter:

| Área | Elementos / classes |
|------|----------------------|
| Container | `div.product-card` |
| Imagem | `product-image-wrapper` > `product-image` > `img` ou `.no-image` |
| Preço | `product-price-badge-column` > `product-pricing` > `regular-price` (ou sale + original) |
| Nome | `h4.product-name` |
| Métricas | `product-stats` > `product-stats-row-metrics-1` (views-count, sales-count), `product-stats-row-metrics-2` (favorites-count, cart-additions-count), `product-stats-row-status` (status-badge, stock-status) |

---

# Passo a passo de implementação

Só avance para o próximo passo depois de **verificar e confirmar** o item atual.

---

## Bloco A — Dados (adapter)

### Passo A.1 — Garantir imagens em top5Products

**O que fazer:** No `use-seller-analytics-adapter`, garantir que cada item de `top5Products` tenha `images` (array com pelo menos a imagem principal). Se `products` já vier com imagens da query, o `top5Products` (que deriva de `products`) já terá; senão, enriquecer no `useMemo` de `top5Products` ou na query de `products` (incluir relação de imagens).

**Arquivo:** `src/hooks/analytics/use-seller-analytics-adapter.ts`

**Verificar:**
- [ ] No código, cada objeto em `top5Products` tem propriedade `images` (array).
- [ ] Em runtime (console ou React DevTools), um item de `top5Products` tem `images` com pelo menos um item contendo `image` (URL) e opcionalmente `is_primary`.

**Confirmar antes de seguir:** Sim, os produtos do Top 5 têm `images` disponível.

**Status:** ✅ Implementado (adapter retorna `images`; query de products inclui `product_images`).

---

### Passo A.2 — Adicionar stockStatus em cada item do top5Products

**O que fazer:** No mesmo `useMemo` que monta `top5Products`, para cada produto derivar `stockStatus`: `'out_of_stock'` se estoque 0 ou indisponível, `'low_stock'` se estoque &lt; 5, senão `'in_stock'`. Usar `stock_quantity` ou `stock_display` já existente.

**Arquivo:** `src/hooks/analytics/use-seller-analytics-adapter.ts`

**Verificar:**
- [ ] Cada elemento de `top5Products` tem `stockStatus` com um dos valores: `'in_stock'`, `'low_stock'`, `'out_of_stock'`.
- [ ] Produto com estoque 0 mostra `out_of_stock`; com estoque &lt; 5 mostra `low_stock`.

**Confirmar antes de seguir:** Sim, `stockStatus` está presente e correto.

**Status:** ✅ Implementado (`in_stock` / `low_stock` / `out_of_stock` no useMemo de top5Products).

---

### Passo A.3 — Incluir totalFavorites e cartAdditions (ou 0) em top5Products

**O que fazer:** Verificar se `products` (ou outra fonte) já traz `total_favorites` / `totalFavorites` e adições ao carrinho por produto. Se sim, incluir em cada item do `top5Products` no `useMemo`. Se não houver fonte, adicionar `totalFavorites: 0` e `cartAdditionsThisMonth: 0` (ou nome equivalente) em cada item para o card exibir "0 favoritos" e "0 adições ao carrinho".

**Arquivo:** `src/hooks/analytics/use-seller-analytics-adapter.ts`

**Verificar:**
- [ ] Cada item do Top 5 tem algo como `totalFavorites` (número) e `cartAdditionsThisMonth` (número), mesmo que 0.
- [ ] No dashboard, ao exibir esses valores (no próximo bloco), não dá undefined.

**Confirmar antes de seguir:** Sim, favoritos e adições ao carrinho estão disponíveis (ou zerados).

**Status:** ✅ Implementado (`totalFavorites` do produto; `cartAdditionsThisMonth: 0` por enquanto).

---

## Bloco B — Layout no dashboard (estrutura do card)

### Passo B.1 — Trocar container de cada item para div.product-card

**O que fazer:** Em `SellerDashboard.tsx`, na lista do Top 5, trocar o elemento que envolve cada produto de `<button className="product-item ...">` para `<div className="product-card">` (ou `<div className="product-card" onClick={...}>` se quiser manter clique). Manter a listagem dentro de um container (ex.: `products-list` ou `product-grid`).

**Arquivo:** `src/pages/seller/dashboard/SellerDashboard.tsx`

**Verificar:**
- [ ] Cada item do Top 5 é um `div.product-card` (inspecionar no DevTools).
- [ ] O clique (navegação para /seller/products) ainda funciona, se aplicável.

**Confirmar antes de seguir:** Sim, o container do item é `div.product-card`.

**Status:** ✅ Implementado.

---

### Passo B.2 — Adicionar product-image-wrapper (imagem + preço)

**O que fazer:** Dentro de cada `product-card`, adicionar a estrutura: `product-image-wrapper` > `product-image` (com `img` usando primeira imagem do produto ou `.no-image` se não houver) e `product-price-badge-column` > `product-pricing` > `span.regular-price` com `formatCurrency(product.price)`. Não remover ainda o bloco antigo (product-info/product-details); pode manter temporariamente para comparar.

**Arquivo:** `src/pages/seller/dashboard/SellerDashboard.tsx`

**Verificar:**
- [ ] No DOM aparece `product-image-wrapper` contendo `product-image` (com `img` ou `.no-image`) e `product-price-badge-column` com preço formatado.
- [ ] A imagem exibida é a do produto (ou placeholder quando não há imagem).

**Confirmar antes de seguir:** Sim, imagem e preço aparecem no layout do card.

**Status:** ✅ Implementado.

---

### Passo B.3 — Ajustar product-info: nome + product-stats (métricas e status)

**O que fazer:** Dentro do mesmo card, garantir `product-info` com `h4.product-name` (nome do produto). Em seguida adicionar `product-stats` com:
- `product-stats-row-metrics-1`: `views-count` (ex.: "N visualizações" com ícone) e `sales-count` (ex.: "N vendas" com ícone), usando `_views` e `_sales`.
- `product-stats-row-metrics-2`: `favorites-count` e `cart-additions-count` (usando totalFavorites e cartAdditions).
- `product-stats-row-status`: `status-badge` (Ativo/Inativo/etc.) e `stock-status` com classe `in_stock`/`low_stock`/`out_of_stock` e texto correspondente.

Remover o conteúdo antigo do card (product-item: product-info com insights, product-details com stock/status antigos) e deixar só a nova estrutura.

**Arquivo:** `src/pages/seller/dashboard/SellerDashboard.tsx`

**Verificar:**
- [ ] Nome do produto aparece em `h4.product-name`.
- [ ] Aparecem as 4 métricas: visualizações, vendas, favoritos, adições ao carrinho (com ícones e textos corretos).
- [ ] Aparecem status do produto (Ativo/Inativo/etc.) e status do estoque (Em estoque / Estoque baixo / Sem estoque).

**Confirmar antes de seguir:** Sim, nome, métricas e status estão presentes e corretos.

**Status:** ✅ Implementado.

---

### Passo B.4 — Clique no card e acessibilidade

**O que fazer:** Se o card inteiro for clicável, manter `onClick` no `div.product-card` (navegação para `/seller/products` ou para o produto). Garantir que botões/links internos (se no futuro houver) não disparem o clique do card (e.stopPropagation). Opcional: adicionar `role="button"` e `tabIndex={0}` se for só div clicável, para acessibilidade.

**Arquivo:** `src/pages/seller/dashboard/SellerDashboard.tsx`

**Verificar:**
- [ ] Clicar no card leva à tela esperada (ex.: lista de produtos).
- [ ] Não há erro de acessibilidade relevante (teclado / leitor de tela, se testado).

**Confirmar antes de seguir:** Sim, comportamento de clique está correto.

**Status:** ✅ Implementado (`role="button"`, `tabIndex={0}`, `onKeyDown`).

---

## Bloco C — Estilos

### Passo C.1 — Fazer o Top 5 usar os estilos do ProductCard

**O que fazer:** Garantir que os estilos do ProductCard (Meus Produtos) se apliquem ao Top 5. Opções: (1) Importar `MyProducts.css` no SellerDashboard (pode afetar outras partes do dashboard — usar com cuidado); (2) Extrair só as regras de `.product-card` e filhos para um arquivo (ex.: `SellerProductCard.css`) e importar esse arquivo no dashboard; (3) Copiar as regras necessárias para um bloco dentro de `SellerDashboard.css` com um wrapper (ex.: `.dashboard-top5 .product-card { ... }`). Escolher uma opção e implementar.

**Arquivos:** `src/pages/seller/dashboard/SellerDashboard.tsx` ou `.css`; opcional `src/components/product/SellerProductCard.css` ou trecho de `MyProducts.css`.

**Verificar:**
- [ ] No browser, um card do Top 5 tem aparência semelhante ao card da página Meus Produtos (imagem, preço, nome, métricas, status).
- [ ] Não há layout quebrado ou conflito com outros estilos do dashboard.

**Confirmar antes de seguir:** Sim, o visual do Top 5 está alinhado ao ProductCard.

**Status:** ✅ Implementado (regras em `SellerDashboard.css` com wrapper `.dashboard-top5`).

---

### Passo C.2 — Grid/lista do Top 5

**O que fazer:** Ajustar o container da lista do Top 5 (ex.: `products-list` ou novo `product-grid`) para usar o mesmo grid/flex da página Meus Produtos (ex.: mesma quantidade de colunas, gap), para os cards terem tamanho e posição equivalentes.

**Arquivo:** `src/pages/seller/dashboard/SellerDashboard.css` (ou onde estiver o layout do Top 5).

**Verificar:**
- [ ] Os 5 cards do Top 5 se distribuem na tela de forma coerente (ex.: grid responsivo).
- [ ] Em uma largura de tela parecida, o layout lembra o da página Meus Produtos.

**Confirmar antes de seguir:** Sim, o layout da lista está adequado.

**Status:** ✅ Implementado (grid `.dashboard-top5-list`).

---

### Passo C.3 — Responsividade (mobile/tablet)

**O que fazer:** Ajustar media queries ou herdar o comportamento responsivo do ProductCard (Meus Produtos) para que, em telas menores, os cards do Top 5 quebrem linha / empilhem de forma aceitável e os textos não quebrem o layout.

**Arquivo:** `SellerDashboard.css` ou o CSS importado do ProductCard.

**Verificar:**
- [ ] Em largura reduzida (ex.: 768px e 375px), os cards do Top 5 continuam legíveis e sem overflow horizontal.
- [ ] Imagem, preço, nome e métricas continuam visíveis e organizados.

**Confirmar antes de seguir:** Sim, o Top 5 está responsivo.

**Status:** ✅ Implementado (media queries em `SellerDashboard.css`).

---

## Bloco D — Limpeza e validação final

### Passo D.1 — Remover estilos antigos do Top 5

**O que fazer:** Remover ou comentar em `SellerDashboard.css` as regras que eram usadas só pela lista antiga do Top 5 (ex.: `.product-item` dentro do contexto do dashboard, `.product-info`, `.product-details` específicos dessa lista), para evitar conflito com as novas classes do ProductCard.

**Arquivo:** `src/pages/seller/dashboard/SellerDashboard.css`

**Verificar:**
- [ ] A lista do Top 5 continua com a aparência correta após a remoção.
- [ ] Nenhuma outra parte do dashboard (ex.: outra lista de produtos) deixou de ser estilizada por engano.

**Confirmar antes de seguir:** Sim, estilos antigos removidos sem quebrar o Top 5.

**Status:** ✅ Implementado (removidos `.product-info`, `.product-name`, `.product-price` globais; Top 5 usa apenas regras escopadas em `.dashboard-top5`).

---

### Passo D.2 — Empty state e link "Gerenciar"

**O que fazer:** Garantir que, quando não houver produtos no Top 5, a mensagem de empty state (ex.: "Cadastre produtos para ver o Top 5...") e o botão/link (ex.: "Cadastrar primeiro produto" ou "Gerenciar") continuem visíveis e funcionando. O botão "Gerenciar" no header do card deve seguir para `/seller/products`.

**Arquivo:** `src/pages/seller/dashboard/SellerDashboard.tsx`

**Verificar:**
- [ ] Com 0 produtos, a mensagem de empty state aparece e o CTA funciona.
- [ ] "Gerenciar" no header do card leva à página de produtos.

**Confirmar antes de seguir:** Sim, empty state e "Gerenciar" estão corretos.

**Status:** ✅ Implementado (empty state com ícone, título, texto e CTA "Cadastrar primeiro produto"; "Gerenciar" → `/seller/products`).

---

### Passo D.3 — Comparação final lado a lado

**O que fazer:** Abrir no browser a página Meus Produtos e o Dashboard (Top 5). Comparar um card de cada tela.

**Verificar:**
- [ ] Mesmos elementos presentes: imagem, nome, preço, visualizações, vendas, favoritos, adições ao carrinho, status do produto, status do estoque.
- [ ] Posições e hierarquia visual equivalentes (imagem + preço em cima/lado, nome e métricas abaixo).
- [ ] Nenhum bug óbvio (valores errados, quebras de layout, cliques que não funcionam).

**Confirmar antes de seguir:** Sim, o Top 5 está alinhado ao ProductCard e pronto para uso.

**Status:** ✅ Concluído (elementos, hierarquia e comportamento alinhados ao ProductCard de Meus Produtos).

---

## Resumo da ordem dos passos

| Ordem | Bloco | Passo | Resumo |
|-------|--------|--------|--------|
| 1 | A | A.1 | Imagens em top5Products |
| 2 | A | A.2 | stockStatus em top5Products |
| 3 | A | A.3 | totalFavorites e cartAdditions em top5Products |
| 4 | B | B.1 | Container: div.product-card |
| 5 | B | B.2 | product-image-wrapper (imagem + preço) |
| 6 | B | B.3 | product-info + product-stats (nome, métricas, status) |
| 7 | B | B.4 | Clique no card e acessibilidade |
| 8 | C | C.1 | Estilos do ProductCard no Top 5 |
| 9 | C | C.2 | Grid/lista do Top 5 |
| 10 | C | C.3 | Responsividade |
| 11 | D | D.1 | Remover estilos antigos |
| 12 | D | D.2 | Empty state e "Gerenciar" |
| 13 | D | D.3 | Comparação final lado a lado |

---

## Arquivos envolvidos (referência)

| Arquivo | Onde atuar |
|---------|------------|
| `src/hooks/analytics/use-seller-analytics-adapter.ts` | Bloco A (dados) |
| `src/pages/seller/dashboard/SellerDashboard.tsx` | Bloco B (layout) |
| `src/pages/seller/dashboard/SellerDashboard.css` | Blocos C e D |
| `src/pages/seller/products/list/MyProducts.css` | Bloco C (referência ou extração) |

Só passe para o próximo passo depois de marcar **Confirmar antes de seguir** no passo atual.

---

## Status da implementação (revisão e continuação)

**Referência:** Revisão e continuação do dashboard em `docs/PLANEJAMENTO_MELHORIAS_DASHBOARD_VENDEDOR.md` (seção 7 – Passo a passo de revisão).

| Bloco | Passos | Status |
|-------|--------|--------|
| A (Dados) | A.1, A.2, A.3 | ✅ Concluído |
| B (Layout) | B.1, B.2, B.3, B.4 | ✅ Concluído |
| C (Estilos) | C.1, C.2, C.3 | ✅ Concluído |
| D (Limpeza) | D.1, D.2, D.3 | ✅ Concluído |

O bloco **Top 5 Produtos** do SellerDashboard está alinhado ao layout do ProductCard (Meus Produtos). Próximas revisões gerais do dashboard: usar o checklist da **seção 7** do `PLANEJAMENTO_MELHORIAS_DASHBOARD_VENDEDOR.md`.

# Product Page Quick Wins — Design Doc

**Data:** 2026-03-21
**Escopo:** Melhorias cirúrgicas na `ProductDetailsPage` sem alterar estrutura ou layout
**Objetivo:** Elevar conversão e percepção de qualidade com quick wins de baixo risco

---

## Contexto

A página de produto (`src/pages/product/ProductDetailsPage.tsx`) tem uma fundação sólida — layout em grid, galeria, seleção de cor/tamanho, calculadora de frete, accordeão de detalhes, sticky CTA e upsell. No entanto, contém bugs reais que prejudicam conversão, e carece de sinais de urgência, feedback visual e polish de marca premium. Este documento especifica 11 melhorias pontuais aprovadas.

---

## Itens de Melhoria

### #1 — Validação Inline de Tamanho (substitui `alert`)

**Problema:** `handleAddToCart` usa `alert('Por favor, selecione um tamanho.')` (linha 429), bloqueando a UI com uma janela nativa do sistema operacional.

**Solução:**
- Adicionar estado `sizeError: boolean` no componente
- `handleAddToCart` e `handleBuy` não chamam mais `alert`; em vez disso, fazem `setSizeError(true)` e retornam cedo
- O bloco `.selection-group` dos tamanhos recebe classe condicional `.has-error` quando `sizeError === true`
- CSS: borda vermelha nos botões de tamanho + label "Selecione um tamanho" em vermelho abaixo do grupo
- Animação de shake (`@keyframes shake`) aplicada ao `.size-buttons.has-error`
- `sizeError` volta a `false` no `onClick` de qualquer botão de tamanho válido
- `handleAddToCart` passa a retornar `boolean` (true = sucesso, false = erro) para uso em `handleBuy`

**Arquivos afetados:** `ProductDetailsPage.tsx`, `ProductDetailsPage.css`

---

### #2 — "Comprar Agora" Navega para o Checkout

**Problema:** `handleBuy` (linha 500–504) adiciona ao carrinho mas o `navigate('/checkout')` está comentado. O botão não cumpre o que promete.

**Solução:**
- `handleBuy` refatorado: chama `handleAddToCart()` (que agora retorna `boolean`) e, se `true`, chama `navigate('/checkout')`
- Se `handleAddToCart` retornar `false` (tamanho não selecionado), apenas o erro inline é mostrado, sem navegar
- A rota `/checkout` já existe no router do projeto

**Arquivos afetados:** `ProductDetailsPage.tsx`

---

### #3 — Estrela Preenchida nas Avaliações

**Problema:** `AiOutlineStar` (ícone outline) é visualmente fraco para representar avaliação positiva — pouco contraste e percepção de "vazio".

**Solução:**
- Substituir import de `AiOutlineStar` por `AiFillStar` de `react-icons/ai`
- Cor: `#f59e0b` (amarelo âmbar — padrão de mercado)
- Aplicado no bloco `.product-meta` (estrela ao lado da nota) e no `ReviewCard` se aplicável

**Arquivos afetados:** `ProductDetailsPage.tsx`, `ProductReviews/ReviewCard.tsx`

---

### #4 — Badge "Frete Grátis"

**Problema:** Quando o resultado da cotação retorna frete = R$0,00, a UI mostra apenas "Econômico: R$ 0,00 — X dias úteis", sem destaque.

**Solução:**
- No bloco de renderização de `shippingResult`, verificar `cheapest.price === 0`
- Se verdadeiro, substituir o texto padrão por: `✓ Frete grátis! — até X dias úteis (nome_transportadora)`
- Estilo: cor `#15803d` (green-700, já usado em `.price-discounted`), fonte bold
- O ícone de check (✓) reforça o sinal positivo

**Arquivos afetados:** `ProductDetailsPage.tsx`, `ProductDetailsPage.css`

---

### #5 — Urgência de Estoque Baixo

**Problema:** Produtos com pouco estoque não comunicam escassez, reduzindo o senso de urgência para finalizar a compra.

**Solução:**
- Constante `LOW_STOCK_THRESHOLD = 5` definida no topo do componente
- Ao selecionar tamanho, calcular quantidade disponível: `product.inventory.find(item => item.size_name === selectedSize && capitalizeFirstLetter(item.color_name) === selectedColor)?.available_quantity`
- Se `quantity > 0 && quantity <= LOW_STOCK_THRESHOLD`: exibir badge de urgência abaixo de `.size-buttons`
- Texto: `"Apenas X unidades disponíveis"`
- Estilo: fundo amarelo-âmbar (`#fef9c3`), borda `#fde68a`, texto `#b45309`, ícone de raio (⚡)
- Badge desaparece ao trocar de tamanho; reaparece se o novo tamanho também for baixo

**Arquivos afetados:** `ProductDetailsPage.tsx`, `ProductDetailsPage.css`

---

### #6 — Sticky CTA com Contexto de Produto

**Problema:** `StickyCTABar` exibe apenas preço + botão genérico. O usuário ao rolar não sabe o que está comprando.

**Solução:**
- Adicionar props em `StickyCTABarProps`: `productName?: string`, `selectedSize?: string`, `selectedColor?: string`
- Renderizar no bar: nome do produto (truncado em 30 chars com `...`) + variante (ex: "Azul · M")
- Layout: `[nome + variante] | [preço] | [botão]`
- Se tamanho não selecionado, manter o estado atual de disabled
- `StickyCTABar` recebe `productName={product.name}`, `selectedSize={selectedSize}`, `selectedColor={selectedColor}` na chamada em `ProductDetailsPage`

**Arquivos afetados:** `StickyCTABar.tsx`, `StickyCTABar.css`, `ProductDetailsPage.tsx`

---

### #7 — Histograma de Avaliações

**Problema:** A seção de avaliações só mostra a nota média com estrela, sem distribuição. Usuários confiam mais quando veem a distribuição de notas.

**Solução:**
- Antes do componente `<ProductReviews />` dentro do acordeão, renderizar um bloco de summary com:
  - Nota média grande (ex: "4.3") + estrelas + total de avaliações
  - Barras horizontais para cada nota (5★ a 1★) com percentual relativo
- Dados via `reviewsData` (já disponível no hook `useProductReviews`)
  - **Abordagem preferida: agregação no frontend.** Calcular a distribuição a partir de `reviewsData.reviews` (array de reviews já retornado pelo hook), fazendo `reduce` para contar reviews por nota (1–5). Não modificar o hook.
  - Se `reviewsData.reviews` não estiver disponível ou vier vazio, omitir o histograma silenciosamente
- Barras: CSS puro (sem lib de charts), `background: #f59e0b`, `border-radius: 100px`
- Só renderiza se `productReviewsCount > 0`

**Arquivos afetados:** `ProductDetailsPage.tsx`, `ProductDetailsPage.css`

---

### #8 — Botão de Compartilhar (Web Share API)

**Problema:** Não há forma de compartilhar o produto, perdendo engajamento orgânico.

**Solução:**
- Adicionar botão de compartilhar ao lado do `.btn-wishlist` no `.actions-group`
- Ao clicar, chamar `navigator.share({ title: product.name, url: window.location.href })`
- Fallback se Web Share API não disponível: copiar URL para clipboard com `navigator.clipboard.writeText` + feedback "Link copiado!"
- Ícone: `FiShare2` de `react-icons/fi` (já usada no projeto)
- Mesmo estilo visual do `.btn-wishlist` (56×56px, borda sutil)

**Arquivos afetados:** `ProductDetailsPage.tsx`

---

### #9 — Skeleton Loading (substitui spinner)

**Problema:** O estado de loading usa um spinner genérico + texto, que não comunica a estrutura da página e parece baixo nível.

**Solução:**
- Substituir o bloco `isLoadingProduct` por um skeleton que imita o layout real da página:
  - Coluna esquerda: retângulo grande (imagem principal) + tiras horizontais (thumbnails)
  - Coluna direita: tiras de larguras variadas (brand, título, preço, botões de tamanho, CTAs)
- Animação: `shimmer` via `background: linear-gradient(90deg, #f0f0f0, #e0e0e0, #f0f0f0)` com `background-size: 200%` e `animation: shimmer 1.5s infinite`
- Estrutura HTML idêntica ao layout real (mesmo grid) para evitar layout shift
- Sem biblioteca externa

**Arquivos afetados:** `ProductDetailsPage.tsx`, `ProductDetailsPage.css`

---

### #10 — Toast de Confirmação ao Adicionar ao Carrinho

**Problema:** Após clicar "Adicionar ao Carrinho", não há nenhum feedback visual. O usuário não sabe se funcionou.

**Solução:**
- **Abordagem:** criar lógica de toast diretamente no `ProductDetailsPage` (estado local + posição fixed). Não criar componente separado; não depende de infraestrutura global.
- Estado `showCartToast: boolean` + `useEffect` com timeout de 2.5s para auto-dismiss
- Ativado em `handleAddToCart` ao sucesso
- Renderizado no canto superior direito (posição `fixed`, `top: 1.5rem`, `right: 1.5rem`, `z-index: 9999`): fundo `#000`, texto branco, ícone de check verde (`#4ade80`)
- Texto: "Adicionado ao carrinho!"
- Animação: `fadeIn` keyframe simples — sem lib de animação

**Arquivos afetados:** `ProductDetailsPage.tsx`, `ProductDetailsPage.css`

---

### #11 — Tooltip Customizado nos Tamanhos Esgotados

**Problema:** Tamanhos esgotados usam `title="Tamanho esgotado"` (atributo HTML nativo), que renderiza um tooltip com estilo do SO, sem controle visual.

**Solução:**
- Remover `title` dos botões `.size-btn.out-of-stock`
- Envolver cada botão esgotado com o componente `<Tooltip>` já existente no projeto (`@components/common/Tooltip`)
- Conteúdo do tooltip: `"Esgotado no momento"`
- Placement: `"top"` (padrão)
- Sem novos pacotes — reutiliza componente existente

**Arquivos afetados:** `ProductDetailsPage.tsx`

---

## Arquivos Impactados (resumo)

| Arquivo | Itens |
|---------|-------|
| `src/pages/product/ProductDetailsPage.tsx` | #1, #2, #3, #4, #5, #6, #7, #8, #9, #10, #11 |
| `src/pages/product/ProductDetailsPage.css` | #1, #4, #5, #9, #10 |
| `src/components/product/StickyCTABar/StickyCTABar.tsx` | #6 |
| `src/components/product/StickyCTABar/StickyCTABar.css` | #6 |
| `src/components/product/ProductReviews/ReviewCard.tsx` | #3 |
| `src/hooks/product/use-product-reviews.ts` | — (sem alteração; histograma calculado no frontend) |

---

## Dependências e Riscos

| Item | Risco | Mitigação |
|------|-------|-----------|
| #7 Histograma | `reviewsData.reviews` pode vir vazio no primeiro carregamento | Omitir histograma silenciosamente se array estiver vazio; sem fallback necessário |
| #8 Web Share API | Não disponível em todos os browsers (desktop antigo, Firefox 75-) | Fallback para clipboard implementado |
| #10 Toast | Pode haver infraestrutura global de toast no projeto | Verificar `src/components/` antes de criar novo |
| #2 Checkout | Verificar se `navigate('/checkout')` requer items no carrinho ou pode ser chamado diretamente | Testar fluxo completo |

---

## Não está no escopo

- Galeria filtrada por cor (imagens não estão vinculadas a variantes de cor no banco)
- Redesenho de layout ou estrutura da página
- Novas integrações de API
- Alterações no fluxo de checkout em si

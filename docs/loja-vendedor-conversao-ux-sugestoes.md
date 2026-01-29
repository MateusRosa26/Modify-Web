# Conversão e UX na Loja do Vendedor — Pesquisa e Sugestões

Documento com base em pesquisa sobre **conversão de vendas em UI/UX**, referências de grandes sites (Nike, Mercado Livre, Satisfy, NN/G, Baymard) e **sugestões aplicadas à página da loja da marca** no marketplace (`/store/:id`).

---

## 1. Boas práticas de conversão (UI/UX)

### E-commerce em geral
- **Página de produto**: informação completa, imagens que respondem dúvidas, preço claro, disponibilidade, CTA de “adicionar ao carrinho” e feedback imediato após adicionar (NN/G, Baymard).
- **Confiança**: reviews (positivos e negativos), selos de segurança, formas de pagamento, política de frete/devolução visíveis (Crazy Egg, Shopify Trust Checklist).
- **Social proof**: ~70% dos compradores leem reviews; agregados (vendidos, nota) e depoimentos aumentam conversão (Moz, WooCommerce).
- **Redução de fricção**: checkout guest, poucos campos, validação em tempo real; manter o usuário na página após “adicionar ao carrinho” quando fizer sentido (Baymard).
- **Mobile**: layout responsivo, CTAs grandes, informações essenciais acima da dobra (Sellbrite, Human Marketing).

### Listagem / grid de produtos (Nike, referências)
- **Grid consistente**: mesmo tipo de informação em todos os cards (nome, imagem, preço, variantes quando aplicável).
- **Filtros e ordenação** visíveis e fáceis (Nike destaca Product List + Filtering + Sorting).
- **Cards**: imagem em destaque, opções de cor/tamanho quando relevante, preço, CTA ou link claro para a PDP.

### Loja do vendedor em marketplace (Mercado Livre / Mercado Shops)
- **Fotos de produto** como “primeira impressão”: imagens de qualidade (ex.: 1200x1200), fundo limpo, produto centralizado; melhorias em fotos podem elevar receita em 15–30% (Mercado Libre).
- **Loja como marca**: customização, domínio, identidade visual para fidelizar (storefront = ambiente da marca, sem anúncios de concorrentes).

### Marcas lifestyle / premium (Satisfy, Tracksmith)
- **Layout limpo e foco no produto**: categorias claras (Tops, Shorts, Acessórios), “Most Popular” ou destaques.
- **Conteúdo editorial**: revista, histórias, cuidado com o produto (care guide) para fortalecer a marca.
- **Frete/devolução** em evidência (ex.: “Frete grátis acima de X”, “Devolução grátis”).

---

## 2. Referências resumidas

| Site / Fonte | O que aproveitar |
|--------------|-------------------|
| **Nike** | Grid de produtos + filtros + ordenação fortes; consistência entre listagem e PDP; reviews e informações completas. |
| **Mercado Livre / Mercado Shops** | Fotos de produto em alta prioridade; loja customizável; integração pagamento/envio. |
| **Satisfy** | Simplicidade, categorias claras, “Most Popular”, frete/devolução visíveis, tom de marca. |
| **NN/G (Nielsen Norman)** | Diretrizes para PDP: responder perguntas, comparação, reviews (incl. negativos), feedback ao adicionar ao carrinho. |
| **Baymard** | Benchmarks de checkout e listagem; testes A/B; foco em reduzir abandono. |
| **Crazy Egg / Shopify** | Trust signals: SSL, selos, reviews, endereço/contato, políticas. |

*Working Title não foi encontrado como referência pública de e-commerce; as práticas acima cobrem o mesmo tipo de loja (marca/marketplace).*

---

## 3. Sugestões para a loja do vendedor (`StorePage`)

Aplicando a pesquisa ao que já existe: header centralizado (avatar + nome + avaliações), busca e ordenação centralizados, seções sem linhas cinzas e sem card branco em volta, grid de produtos.

### 3.1. Trust e social proof no header da loja
- **Avaliações em destaque**: já existe estrela + nota + número de reviews; manter clicável para o modal de reviews (já implementado).
- **Sugestão**: Exibir um selo ou texto curto ao lado da nota quando a loja for verificada (`is_verified`), ex.: “Loja verificada”.
- **Pedidos concluídos**: já existe “X pedidos”; pode-se reforçar com “X pedidos entregues” ou “Mais de X clientes” se os dados existirem no backend.

### 3.2. Informações que reduzem dúvida antes de clicar
- **Frete / devolução na loja**: Se a plataforma tiver política (ex.: “Frete grátis acima de R$ X” ou “Devolução em 7 dias”), exibir um texto curto no header ou logo abaixo (faixa ou linha única), como Satisfy/Casper.
- **Sugestão**: Componente opcional `StorePolicyBanner` (frete, troca, segurança) entre o header da loja e a barra de busca.

### 3.3. Cards de produto na listagem (conversão)
- **Consistência**: Manter todos os cards com: imagem, nome, preço (e preço riscado + % em promo), link para PDP. Já está alinhado com NN/G.
- **Disponibilidade**: Se o backend tiver `stock` ou `is_available`, mostrar “Em estoque” / “Últimas unidades” / “Esgotado” no card para reduzir frustração (NN/G, Baymard).
- **Imagem**: Garantir alt text e prioridade para imagem principal; no futuro, segunda imagem no hover (troca de cor/ângulo) melhora percepção de variedade (referências de imagens).
- **CTA no card**: O card inteiro já é clicável; evite botão “Comprar” redundante na listagem para não poluir. Manter foco em “clique para ver detalhes” e CTA forte na PDP.

### 3.4. Seções e descoberta
- **Nomes de seção**: Manter claros e sem linha cinza (já ajustado). Opcional: ícone pequeno por tipo de categoria (ex.: casacos, calçados) para escaneabilidade.
- **“Ver mais”**: Botão “Ver mais (N)” por seção está bom; manter sem hover pesado (já removido).
- **Destaques**: Se no futuro houver “Mais vendidos” ou “Novidades” da loja, uma seção fixa no topo (como Satisfy “Most Popular”) pode aumentar conversão.

### 3.5. Busca e filtros
- **Busca**: Campo centralizado e sem card branco já está alinhado a um layout limpo. Sugestão: placeholder “Buscar na loja…” (já próximo disso).
- **Ordenação**: Manter opções (Recomendados, Preço, Novidade, etc.) visíveis e próximas da busca (já está). Em telas maiores, manter centralizado com o restante do header da loja.

### 3.6. Mobile
- **Toque**: Área de toque adequada nos cards e no botão de avaliações; evitar elementos clicáveis muito pequenos.
- **Performance**: Lazy load de imagens no grid (se ainda não houver) para melhorar tempo de carregamento e conversão em mobile.

### 3.7. Acessibilidade e feedback
- **Focus**: Garantir outline visível em teclado nos links e botões (busca, ordenação, “Ver mais”, cards).
- **Carregamento**: Manter feedback claro (skeleton ou spinner) ao trocar ordenação ou ao expandir “Ver mais”.
- **Reviews**: Modal de avaliações acessível (foco preso, escape para fechar); já existe `StoreReviewsModal`.

---

## 4. Priorização sugerida (quick wins vs. médio prazo)

| Prioridade | Melhoria | Esforço |
|------------|----------|---------|
| Alta | Selo “Loja verificada” ao lado da nota quando `is_verified` | Baixo |
| Alta | Exibir disponibilidade no card (em estoque / esgotado) se o dado existir | Baixo–médio |
| Média | Faixa ou linha de política (frete/devolução) abaixo do header da loja | Baixo |
| Média | Segunda imagem no hover do card (troca de cor/ângulo) | Médio |
| Média | Seção “Mais vendidos” ou “Novidades” no topo das seções | Médio (backend + UI) |
| Baixa | Ícones por categoria nas seções | Baixo |
| Baixa | Lazy load de imagens no grid | Baixo–médio |

---

## 5. Resumo

- **Já alinhado com boas práticas**: header com avatar + nome + avaliações centralizados, busca e ordenação centralizados sem card branco, seções limpas sem linhas cinzas, grid consistente, link para reviews.
- **Foco imediato para conversão**: **trust** (selo verificada, pedidos/avaliações), **informação no card** (disponibilidade) e **redução de dúvida** (frete/devolução na loja).
- **Próximos passos**: implementar os itens de prioridade alta e média conforme dados disponíveis no backend (verificação, estoque, políticas de frete/devolução).

Se quiser, posso ajudar a implementar primeiro o selo “Loja verificada” e a linha de política (frete/devolução) na própria `StorePage`.

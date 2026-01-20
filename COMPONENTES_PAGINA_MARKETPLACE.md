# Componentes da Página do Marketplace

Este documento lista todos os componentes identificados na página do marketplace (`MarketplacePage.tsx`).

## 📁 Estrutura de Arquivos

### Arquivo Principal
- **`src/pages/home/MarketplacePage.tsx`** - Componente principal da página

### Arquivos de Estilo
- **`src/pages/home/MarketplacePage.css`** - Estilos principais da página
- **`src/pages/home/marketplace/Banners.css`** - Estilos dos banners
- **`src/pages/home/marketplace/Sections.css`** - Estilos das seções
- **`src/pages/home/marketplace/Products.css`** - Estilos dos produtos
- **`src/pages/home/marketplace/Stores.css`** - Estilos das lojas
- **`src/pages/home/marketplace/Explore.css`** - Estilos da seção explorar
- **`src/pages/home/marketplace/SearchResults.css`** - Estilos dos resultados de busca

---

## 🧩 Componentes Principais

### 1. **Header** (`src/components/layout/Header/Header.tsx`)
Componente de cabeçalho persistente do marketplace.

#### Subcomponentes do Header:
- **Logo** (`marketplace-logo`)
  - Link para home
  - Imagem do logo MODIFY
  - Fallback para texto se imagem não carregar

- **Campo de Busca** (`marketplace-search`)
  - Input de busca
  - Botão de busca com ícone
  - Submit redireciona para `/marketplace?search=query`

- **Área de Autenticação** (`marketplace-auth`)
  - **Botão de Notificações** (apenas se logado)
  - **Botão de Wishlist** (com contador de itens)
  - **Botão de Carrinho** (com contador de itens)
  - **Botão SELL** (link para cadastro de vendedor)
  - **Botões de Login/Signup** (se não logado)
  - **Botão PERFIL** com dropdown (se logado)
    - Dropdown inclui:
      - Meus dados
      - Pedidos
      - Endereços
      - Guia
      - Ajuda
      - Sair

- **Navegação de Categorias** (`marketplace-nav`)
  - Lista de até 7 categorias principais
  - Dropdown de subcategorias ao passar o mouse
  - Organizado por gênero (Feminino/Masculino)

- **Modal de Login** (`login-modal-overlay`)
  - Overlay escuro
  - Formulário de login (`LoginForm`)

---

### 2. **Footer** (`src/components/layout/Footer/Footer.tsx`)
Rodapé da página com links e informações legais.

#### Seções do Footer:
- **Marca** (`footer-brand`)
  - Nome "Modify"
  - Descrição
  - Links de redes sociais (Instagram, TikTok, YouTube)

- **Links Organizados** (`footer-links-group`)
  - **Coluna Empresa**: Sobre Nós, Trabalhe Conosco
  - **Coluna Suporte**: FAQ, Contato
  - **Coluna Legal**: 
    - Termo de Uso - Usuário (modal)
    - Termo de Uso - Vendedor (modal)
    - Política de Privacidade (modal)
    - Política de Trocas
  - **Coluna Fale Conosco**: Email e WhatsApp

- **Rodapé Inferior** (`footer-bottom`)
  - Copyright
  - CNPJ
  - Endereço
  - Mensagem final

- **Modais Legais**
  - Modal de Termos de Uso do Usuário
  - Modal de Termos de Uso do Vendedor
  - Modal de Política de Privacidade

---

### 3. **Banners** (`marketplace-banners`)
Carrossel de banners promocionais na parte superior.

#### Componentes:
- **Carrossel de Banners** (`banner-carousel`)
  - 3 banners rotativos (troca a cada 5 segundos)
  - Cada banner tem:
    - Imagem de fundo
    - Overlay escuro
    - Título
    - Subtítulo
    - Botão CTA
  - **Indicadores de Página** (`banner-dots`)
    - Pontos clicáveis para navegar entre banners

---

### 4. **Seção de Resultados de Busca** (`search-results-section`)
Exibida quando há uma query de busca na URL.

#### Componentes:
- **Cabeçalho** (`search-results-header`)
  - Título com query pesquisada
- **Grid de Produtos** (`products-grid`)
  - Lista de `ProductCard` com resultados
- **Estados**:
  - Loading: "Carregando..."
  - Vazio: "Nenhum produto encontrado"

---

### 5. **Seção "Em Alta"** (`products-section`)
Produtos em destaque/trending.

#### Componentes:
- **Cabeçalho da Seção** (`section-header`)
  - Título "Em Alta"
  - Link "Ver todos"
- **Carrossel de Produtos** (`ProductsCarousel`)
  - Scroll horizontal com setas de navegação
  - Lista de `ProductCard`

---

### 6. **Seção "Novidades"** (`products-section`)
Produtos novos adicionados recentemente.

#### Componentes:
- **Cabeçalho da Seção** (`section-header`)
  - Título "Novidades"
  - Link "Ver todos"
- **Carrossel de Produtos** (`ProductsCarousel`)
  - Scroll horizontal com setas de navegação
  - Lista de `ProductCard`

---

### 7. **Seção "Promoções"** (`products-section`)
Produtos em promoção.

#### Componentes:
- **Cabeçalho da Seção** (`section-header`)
  - Título "Promoções"
  - Link "Ver todos"
- **Carrossel de Produtos** (`ProductsCarousel`)
  - Scroll horizontal com setas de navegação
  - Lista de `ProductCard`

---

### 8. **Seção "Explorar Lojas"** (`marketplace-section`)
Grid de lojas em destaque.

#### Componentes:
- **Cabeçalho da Seção** (`section-header`)
  - Título "Explorar Lojas"
  - Link "Ver todos" (navega para `/explore/stores`)
- **Grid de Lojas** (`stores-grid`)
  - Lista de `StoreCard`

---

### 9. **Seção "Explorar Produtos"** (`marketplace-section`)
Card de call-to-action para explorar produtos.

#### Componentes:
- **Cabeçalho da Seção** (`section-header`)
  - Título "Explorar Produtos"
  - Link "Ver todos" (navega para `/explore/products`)
- **Card de Exploração** (`explore-card`)
  - Título: "Descubra produtos que combinam com você"
  - Subtítulo: "Feito por quem ama o que faz"
  - Botão "Explorar" (navega para `/explore/products`)

---

## 🎴 Componentes de Cards

### 10. **ProductCard** (`src/components/marketplace/Cards/ProductCard.tsx`)
Card de produto usado em carrosséis e grids.

#### Elementos:
- **Wrapper da Imagem** (`product-image-wrapper`)
  - Imagem do produto (ou placeholder)
  - Botão de favorito (coração)
  - Badge de desconto (se houver)

- **Informações do Produto** (`product-info`)
  - Nome do produto
  - Nome da marca/vendedor
  - Preço:
    - Preço original (riscado) se houver desconto
    - Preço atual (com desconto aplicado)

#### Funcionalidades:
- Clique no card navega para página do produto
- Botão de favorito adiciona/remove da wishlist
- Exibe badge de desconto percentual

---

### 11. **StoreCard** (`src/components/marketplace/Cards/StoreCard.tsx`)
Card de loja usado no grid de lojas.

#### Elementos:
- **Wrapper da Imagem** (`store-image-wrapper`)
  - Imagem de capa da loja (ou placeholder)
  - Botão de favorito (coração)

- **Informações da Loja** (`store-info`)
  - Avatar da loja
  - Nome da loja
  - Bio da loja
  - Avaliação (estrelas + nota)
  - Número de avaliações
  - Badge "Verificado" (se aplicável)

#### Funcionalidades:
- Clique no card navega para página da loja
- Botão de favorito adiciona/remove da wishlist

---

## 🔄 Componente Interno

### 12. **ProductsCarousel** (Componente interno em `MarketplacePage.tsx`)
Carrossel horizontal de produtos com navegação por setas.

#### Funcionalidades:
- Scroll horizontal suave
- Setas de navegação (esquerda/direita)
- Setas aparecem apenas quando há scroll disponível
- Scroll automático ao clicar nas setas
- Responsivo

#### Elementos:
- **Wrapper** (`products-carousel-wrapper`)
- **Seta Esquerda** (`carousel-arrow-left`)
- **Seta Direita** (`carousel-arrow-right`)
- **Container de Scroll** (`products-scroll`)
  - Contém múltiplos `ProductCard`

---

## 📊 Hooks e Dados Utilizados

### Hooks Customizados:
- **`useHomepageProducts`** - Busca produtos por seção (trending, new, promotions)
- **`useHomepageStores`** - Busca lojas em destaque
- **`useProductSearch`** - Busca produtos por query de texto

### Contextos:
- **`useCart`** - Gerencia carrinho de compras
- **`useWishlist`** - Gerencia lista de desejos
- **`useAuth`** - Gerencia autenticação do usuário

---

## 🎨 Classes CSS Principais

### Layout Geral:
- `.marketplace-page` - Container principal
- `.marketplace-main` - Área de conteúdo principal
- `.marketplace-section` - Seção genérica
- `.container` - Container com largura máxima

### Banners:
- `.marketplace-banners` - Seção de banners
- `.banner-carousel` - Carrossel de banners
- `.banner-item` - Item individual do banner
- `.banner-dots` - Indicadores de página

### Produtos:
- `.products-section` - Seção de produtos
- `.products-grid` - Grid de produtos
- `.products-carousel-wrapper` - Wrapper do carrossel
- `.products-scroll` - Container scrollável

### Lojas:
- `.stores-grid` - Grid de lojas

### Busca:
- `.search-results-section` - Seção de resultados
- `.search-results-header` - Cabeçalho dos resultados
- `.search-query` - Query pesquisada destacada

### Exploração:
- `.explore-card` - Card de exploração
- `.explore-content` - Conteúdo do card
- `.explore-button` - Botão de exploração

---

## 📝 Resumo dos Componentes

| # | Componente | Localização | Tipo |
|---|------------|-------------|------|
| 1 | Header | `src/components/layout/Header/Header.tsx` | Layout |
| 2 | Footer | `src/components/layout/Footer/Footer.tsx` | Layout |
| 3 | Banners | `MarketplacePage.tsx` (linhas 141-168) | Seção |
| 4 | Resultados de Busca | `MarketplacePage.tsx` (linhas 108-135) | Seção |
| 5 | Em Alta | `MarketplacePage.tsx` (linhas 171-183) | Seção |
| 6 | Novidades | `MarketplacePage.tsx` (linhas 186-198) | Seção |
| 7 | Promoções | `MarketplacePage.tsx` (linhas 201-213) | Seção |
| 8 | Explorar Lojas | `MarketplacePage.tsx` (linhas 216-241) | Seção |
| 9 | Explorar Produtos | `MarketplacePage.tsx` (linhas 244-268) | Seção |
| 10 | ProductCard | `src/components/marketplace/Cards/ProductCard.tsx` | Card |
| 11 | StoreCard | `src/components/marketplace/Cards/StoreCard.tsx` | Card |
| 12 | ProductsCarousel | `MarketplacePage.tsx` (linhas 284-363) | Carrossel |

---

## 🔗 Rotas Relacionadas

- `/` - Marketplace (página principal)
- `/marketplace` - Marketplace (rota alternativa)
- `/marketplace?search=query` - Marketplace com busca
- `/product/:id` - Detalhes do produto
- `/store/:id` - Página da loja
- `/explore/products` - Explorar produtos
- `/explore/stores` - Explorar lojas
- `/wishlist` - Lista de desejos
- `/login` - Login
- `/user/signup` - Cadastro de usuário

---

## 📌 Observações Importantes

1. **Condicional de Exibição**: A página alterna entre mostrar resultados de busca OU as seções normais baseado na presença de `?search=` na URL.

2. **Banners Rotativos**: Os banners mudam automaticamente a cada 5 segundos, mas também podem ser controlados manualmente pelos dots.

3. **Carrosséis**: Os carrosséis de produtos têm scroll horizontal com setas que aparecem dinamicamente baseado na posição do scroll.

4. **Favoritos**: Tanto produtos quanto lojas podem ser favoritados diretamente dos cards.

5. **Responsividade**: Todos os componentes são responsivos e adaptam-se a diferentes tamanhos de tela.

6. **Estados de Loading**: Cada seção tem seu próprio estado de loading enquanto busca dados.

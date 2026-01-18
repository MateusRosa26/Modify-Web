# Componentes da Página "Meus Pedidos" - Conta de Usuário

## 📋 Visão Geral

Este documento mapeia todos os componentes e elementos da página "Meus Pedidos" (`/user/orders`), organizados por seções para facilitar a identificação e modificação.

---

## 🏗️ Estrutura de Componentes

### **SEÇÃO 1: Layout Principal**
**Componente:** `UserLayout`  
**Arquivo:** `src/components/layout/UserLayout/UserLayout.tsx`  
**Função:** Wrapper que envolve todo o conteúdo da página do usuário

**Estrutura:**
- `<Header />` - Header principal da aplicação
- `<main className="user-layout-content">` - Área de conteúdo principal
  - `{children}` - Renderiza a página específica (UserOrders)

---

### **SEÇÃO 2: Header (Navegação Principal)**
**Componente:** `Header`  
**Arquivo:** `src/components/layout/Header/Header.tsx`  
**Função:** Navegação principal com busca, ações e menu de perfil

#### **2.1 Top Bar (Barra Superior)**
**Classe CSS:** `.marketplace-top-bar`

##### **2.1.1 Logo**
- **Elemento:** `<h1 className="marketplace-logo">`
- **Conteúdo:** Link "MODIFY" que redireciona para home
- **Arquivo:** Linha 155-157

##### **2.1.2 Barra de Busca**
- **Elemento:** `<form className="marketplace-search">`
- **Input:** Campo de busca com placeholder "Search for anything"
- **Botão:** Botão "SEARCH" com ícone SVG
- **Funcionalidade:** Navega para `/?search={query}`
- **Arquivo:** Linhas 159-174

##### **2.1.3 Área de Autenticação e Ações**
**Classe CSS:** `.marketplace-auth`

**Componentes dentro desta área:**

- **Botão de Notificações** (se usuário logado)
  - **Elemento:** `<button className="notification-button">`
  - **Ícone:** `FiBell` (react-icons)
  - **Badge:** "3" (hardcoded no print, mas não implementado no código)
  - **Arquivo:** Linhas 177-184

- **Link Favoritos/Wishlist**
  - **Elemento:** `<Link className="wishlist-button">`
  - **Ícone:** SVG de coração
  - **Badge:** Contador de itens na wishlist (`.wishlist-badge`)
  - **Arquivo:** Linhas 186-195

- **Botão Carrinho**
  - **Elemento:** `<button className="cart-button">`
  - **Ícone:** SVG de carrinho
  - **Badge:** Contador de itens no carrinho (`.cart-badge`)
  - **Funcionalidade:** Abre o CartDrawer
  - **Arquivo:** Linhas 197-208

- **Botão SELL**
  - **Elemento:** `<button className="auth-button">`
  - **Texto:** "SELL"
  - **Funcionalidade:** Navega para cadastro de vendedor
  - **Arquivo:** Linhas 210-215

- **Botões de Autenticação** (se usuário NÃO logado)
  - **SIGN UP:** Navega para `/signup`
  - **LOG IN:** Abre modal de login
  - **Arquivo:** Linhas 217-231

- **Botão PERFIL** (se usuário logado)
  - **Elemento:** `<button className="auth-button profile-button">`
  - **Ícone:** SVG de pessoa
  - **Texto:** "PERFIL"
  - **Funcionalidade:** Abre/fecha dropdown do perfil
  - **Arquivo:** Linhas 233-245

  **Dropdown do Perfil** (`.profile-dropdown`)
  - **Cabeçalho:** "Olá, {userName}"
  - **Menu:** Lista de opções
    - Meus dados (navega para `/user/personal-data`)
    - Pedidos (navega para `/user/orders`)
    - Endereços (navega para `/user/addresses`)
    - Guia (placeholder - não faz nada)
    - Ajuda (navega para `/user/support`)
    - Sair (logout)
  - **Arquivo:** Linhas 248-280

#### **2.2 Navigation Bar (Barra de Navegação de Categorias)**
**Classe CSS:** `.marketplace-nav`

**Componente:** `CategoryNavItem` (componente interno)  
**Função:** Exibe categorias de produtos com dropdown de subcategorias  
**Arquivo:** Linhas 328-451

- Renderiza até 7 categorias
- Mostra dropdown ao passar o mouse
- Dropdown organizado por gênero (Feminino/Masculino)

---

### **SEÇÃO 3: Conteúdo Principal da Página de Pedidos**
**Componente:** `UserOrders`  
**Arquivo:** `src/pages/user/orders/UserOrders.tsx`  
**Estilo:** `src/pages/user/orders/UserOrders.css`  
**Hook de dados:** `useUserOrders` (`src/hooks/user/use-user-orders.ts`)

#### **3.1 Container Principal**
**Classe CSS:** `.user-orders`  
**Estrutura:** Container com padding e largura máxima de 1200px

#### **3.2 Título da Página**
**Elemento:** `<h1>Meus Pedidos</h1>`  
**Estilo:** Fonte 28px, peso 700, cor #1a202c  
**Arquivo:** Linha 97

#### **3.3 Filtros de Pedidos**
**Classe CSS:** `.orders-filters`  
**Elemento:** `<select className="status-filter-select">`

**Opções de filtro:**
- "Todos os Pedidos" (valor: `all`)
- "Aguardando Pagamento" (`PENDING_PAYMENT`)
- "Pagamento Confirmado" (`PAYMENT_CONFIRMED`)
- "Em Produção" (`IN_PRODUCTION`)
- "Pronto para Envio" (`READY_TO_SHIP`)
- "Enviado" (`SHIPPED`)
- "Entregue" (`DELIVERED`)
- "Concluído" (`COMPLETED`)
- "Cancelado" (`CANCELLED`)

**Arquivo:** Linhas 99-116

#### **3.4 Lista de Pedidos**
**Classe CSS:** `.orders-list`  
**Estrutura:** Container flex com gap de 16px

##### **3.4.1 Card de Pedido**
**Classe CSS:** `.order-card`  
**Estrutura:** Cada pedido é renderizado dentro de um card

**Subseções do Card:**

**a) Header do Card (`.order-header-info`)**
- **Número do Pedido e Data (`.order-number-date`)**
  - **Número:** `Pedido #{formatOrderNumber(order.order_number, order.id)}`
    - Mostra primeiros 6 caracteres do order_number ou ID
  - **Data:** `{formatDate(order.created_at)}`
    - Formato: DD/MM/YYYY
  
- **Status e Preço (`.order-status-price`)**
  - **Status:** Badge com classe dinâmica baseada no status
    - Classes: `.status-processing`, `.status-confirmed`, `.status-ready`, `.status-shipped`, `.status-delivered`, `.status-completed`, `.status-cancelled`, `.status-refunded`, `.status-disputed`
    - Texto traduzido via `getStatusLabel()`
  - **Preço Total:** `{formatCurrency(order.total_amount)}`
    - Formato: R$ XXX,XX
    - Cor: #1a202c, peso 700, tamanho 18px

**b) Itens do Pedido (`.order-items`)**
- **Container:** Lista de itens do pedido
- **Item Individual (`.order-item`)**
  - **Imagem do Produto (`.product-thumbnail`)**
    - Mostra apenas a primeira imagem (is_primary ou primeira da lista)
    - Tamanho: 60x60px
    - Border radius: 8px
  - **Informações do Item (`.item-info`)**
    - **Nome do Produto (`.item-name`)**
      - `{item.product?.name || 'Produto não encontrado'}`
      - Fonte: 14px, peso 600
    - **Vendedor e Quantidade (`.item-seller`)**
      - `{order.seller?.brand_name || 'Modify Upcycle Studio'} - Qtd: {item.quantity}`
      - Fonte: 12px, cor #718096

**c) Botão Ver Detalhes (`.btn-view-details`)**
- **Elemento:** `<button>` com ícone `FiEye` (react-icons)
- **Texto:** "Ver Detalhes"
- **Funcionalidade:** Navega para `/user/orders/${order.id}`
- **Estilo:** Texto laranja (#e6a57e), hover mais escuro

**Arquivo:** Linhas 118-176

#### **3.5 Estados da Página**

**a) Estado de Carregamento (`.loading-state`)**
- **Spinner:** `.loading-spinner` (animação de rotação)
- **Texto:** "Carregando pedidos..."
- **Arquivo:** Linhas 74-83

**b) Estado de Erro (`.error-state`)**
- **Mensagem:** "Erro ao carregar pedidos. Tente novamente mais tarde."
- **Arquivo:** Linhas 85-93

**c) Estado Vazio (`.empty-state`)**
- **Mensagem:** "Nenhum pedido encontrado."
- **Exibido quando:** `filteredOrders.length === 0`
- **Arquivo:** Linhas 177-181

---

## 🔧 Funcionalidades e Helpers

### **Funções Utilitárias no UserOrders.tsx:**

1. **`formatOrderNumber(orderNumber, orderId)`**
   - Formata número do pedido (primeiros 6 caracteres)
   - Linhas 14-20

2. **`formatDate(dateString)`**
   - Formata data para DD/MM/YYYY
   - Linhas 22-30

3. **`getStatusLabel(status)`**
   - Traduz status do pedido para português
   - Linhas 32-47

4. **`getStatusClass(status)`**
   - Retorna classe CSS baseada no status
   - Linhas 49-64

5. **`filteredOrders` (useMemo)**
   - Filtra pedidos baseado no status selecionado
   - Linhas 67-72

### **Hook de Dados:**
**`useUserOrders()`** - `src/hooks/user/use-user-orders.ts`
- Busca pedidos do usuário autenticado
- Inclui relacionamentos: seller, items, products, images
- Retorna: `orders`, `isLoading`, `error`, `refetch`

---

## 📂 Arquivos Relacionados

### **Componentes:**
- `src/pages/user/orders/UserOrders.tsx` - Componente principal
- `src/pages/user/orders/UserOrders.css` - Estilos da página
- `src/components/layout/Header/Header.tsx` - Header global
- `src/components/layout/UserLayout/UserLayout.tsx` - Layout wrapper

### **Hooks:**
- `src/hooks/user/use-user-orders.ts` - Hook de dados dos pedidos

### **Utilitários:**
- `src/utils/formatters.ts` - Função `formatCurrency()`

### **Rotas:**
- Definida em: `src/app/routes/user.routes.tsx`
- Rota: `/user/orders`
- Layout: `UserLayout`

---

## 🎨 Classes CSS Principais

### **Container:**
- `.user-orders` - Container principal

### **Filtros:**
- `.orders-filters` - Container dos filtros
- `.status-filter-select` - Select de filtro de status

### **Lista:**
- `.orders-list` - Container da lista de pedidos
- `.order-card` - Card individual de pedido

### **Card:**
- `.order-header-info` - Header do card
- `.order-number-date` - Número e data
- `.order-status-price` - Status e preço
- `.order-status` - Badge de status
- `.order-total` - Preço total
- `.order-items` - Lista de itens
- `.order-item` - Item individual
- `.product-thumbnail` - Imagem do produto
- `.item-info` - Informações do item
- `.item-name` - Nome do produto
- `.item-seller` - Vendedor e quantidade
- `.btn-view-details` - Botão ver detalhes

### **Estados:**
- `.loading-state` - Estado de carregamento
- `.loading-spinner` - Spinner de loading
- `.error-state` - Estado de erro
- `.empty-state` - Estado vazio

### **Status (classes dinâmicas):**
- `.status-processing`
- `.status-confirmed`
- `.status-ready`
- `.status-shipped`
- `.status-delivered`
- `.status-completed`
- `.status-cancelled`
- `.status-refunded`
- `.status-disputed`
- `.status-default`

---

## 📝 Notas Importantes

1. **Badge de Notificações:** No print aparece "3", mas no código atual não há implementação do contador de notificações não lidas.

2. **Imagem do Produto:** Apenas a primeira imagem é exibida no card (is_primary ou primeira da lista).

3. **Formatação de Preço:** Usa a função `formatCurrency()` do utilitário de formatação.

4. **Navegação:** Ao clicar em "Ver Detalhes", navega para `/user/orders/${order.id}` (componente `UserOrderDetail`).

5. **Filtro:** O filtro de status é aplicado via `useMemo` para otimização de performance.

6. **Responsividade:** A página tem media queries para mobile (max-width: 768px).

---

## 🔄 Fluxo de Dados

```
UserOrders Component
    ↓
useUserOrders Hook
    ↓
Supabase Query
    ↓
orders, items, products, seller, images
    ↓
Formatação e Renderização
    ↓
UI (Cards de Pedidos)
```

---

**Última atualização:** Documento criado para mapeamento completo dos componentes da página "Meus Pedidos".


# Comparação Estrutural das Páginas do Perfil do Usuário

Este documento mapeia todas as características estruturais principais das páginas do perfil do usuário e identifica suas diferenças.

## 📋 Índice de Páginas

1. [UserProfile](#1-userprofile)
2. [UserOrders](#2-userorders)
3. [UserOrderDetail](#3-userorderdetail)
4. [UserAddresses](#4-useraddresses)
5. [UserAddressForm](#5-useraddressform)
6. [UserPersonalData](#6-userpersonaldata)
7. [UserSupport](#7-usersupport)
8. [UserSupportTickets](#8-usersupporttickets)
9. [UserNewTicket](#9-usernewticket)
10. [WishlistPage](#10-wishlistpage)

---

## 1. UserProfile

**Arquivo:** `src/pages/user/profile/UserProfile.tsx`  
**CSS:** `src/pages/user/profile/UserProfile.css`

### Container Principal
- **Classe CSS:** `.user-profile`
- **Padding:** `24px`
- **Background:** `#ffffff` (branco)
- **Max-width:** `1200px`
- **Margin:** `0 auto`
- **Font-family:** `'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif`

### Estrutura do Título
- **Elemento:** `<h1>Meu Perfil</h1>`
- **Font-size:** `28px`
- **Font-weight:** `700`
- **Color:** `#1a202c`
- **Margin:** `0 0 32px 0`
- **Posição:** Diretamente após abertura do container

### Estrutura de Conteúdo
```
<div className="user-profile">
  <h1>Meu Perfil</h1>
  
  <!-- Seção de Informações do Perfil -->
  <div className="profile-info-section">
    - Avatar com iniciais
    - Nome do usuário
    - Email
    - Botão "Editar Perfil"
  </div>
  
  <!-- Seção de Dados Pessoais -->
  <div className="personal-data-section">
    - Preview de dados pessoais
  </div>
  
  <!-- Seção de Pedidos Recentes -->
  <div className="recent-orders-section">
    - Lista de últimos 2 pedidos
  </div>
  
  <!-- Seção de Endereços -->
  <div className="addresses-section">
    - Botão para gerenciar endereços
  </div>
  
  <!-- Seção de Suporte -->
  <div className="support-section">
    - Card placeholder de suporte
  </div>
</div>
```

### Elementos Especiais
- ❌ Sem FAB (Floating Action Button)
- ❌ Sem page-header
- ❌ Sem subtítulo
- ✅ Múltiplas seções com previews

### Responsividade
- **Mobile (≤768px):** Padding reduzido para `16px`

---

## 2. UserOrders

**Arquivo:** `src/pages/user/orders/UserOrders.tsx`  
**CSS:** `src/pages/user/orders/UserOrders.css`

### Container Principal
- **Classe CSS:** `.user-orders`
- **Padding:** `24px`
- **Background:** `#ffffff` (branco - implícito)
- **Max-width:** `1200px`
- **Margin:** `0 auto`
- **Font-family:** `'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif`

### Estrutura do Título
- **Elemento:** `<h1>Meus Pedidos</h1>`
- **Font-size:** `28px`
- **Font-weight:** `700`
- **Color:** `#1a202c`
- **Margin:** `0 0 32px 0`
- **Posição:** Diretamente após abertura do container

### Estrutura de Conteúdo
```
<div className="user-orders">
  <h1>Meus Pedidos</h1>
  
  <!-- Filtros -->
  <div className="orders-filters">
    <select className="status-filter-select">
      - Opções de filtro por status
    </select>
  </div>
  
  <!-- Lista de Pedidos -->
  <div className="orders-list">
    - Cards de pedidos
  </div>
</div>
```

### Elementos Especiais
- ❌ Sem FAB
- ❌ Sem page-header
- ❌ Sem subtítulo
- ✅ Filtro de status (select)

### Estados
- ✅ Loading state
- ✅ Error state
- ✅ Empty state

### Responsividade
- **Mobile (≤768px):** Padding reduzido para `16px`

---

## 3. UserOrderDetail

**Arquivo:** `src/pages/user/orders/UserOrderDetail.tsx`  
**CSS:** `src/pages/user/orders/UserOrderDetail.css`

### Container Principal
- **Classe CSS:** `.user-order-detail`
- **Padding:** `24px`
- **Background:** `#ffffff` (branco - implícito)
- **Max-width:** `1200px`
- **Margin:** `0 auto`
- **Font-family:** `'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif`

### Estrutura do Título
- **Elemento:** `<h1>Detalhes do Pedido</h1>`
- **Font-size:** `28px`
- **Font-weight:** `700`
- **Color:** `#1a202c`
- **Margin:** `0 0 32px 0`
- **Posição:** Diretamente após abertura do container

### Estrutura de Conteúdo
```
<div className="user-order-detail">
  <h1>Detalhes do Pedido</h1>
  
  <!-- Card de Informações do Pedido -->
  <div className="order-info-card">
    - Header com número e status
    - Informações de pagamento
    - Informações de entrega
    - Informações do vendedor
  </div>
  
  <!-- Seção de Itens -->
  <div className="detail-section">
    - Lista de itens do pedido
  </div>
  
  <!-- Seção de Resumo -->
  <div className="summary-card">
    - Resumo financeiro
  </div>
</div>
```

### Elementos Especiais
- ❌ Sem FAB
- ❌ Sem page-header
- ❌ Sem subtítulo
- ✅ Cards informativos detalhados

### Estados
- ✅ Loading state
- ✅ Error state

### Responsividade
- **Mobile (≤768px):** Padding reduzido para `16px`

---

## 4. UserAddresses

**Arquivo:** `src/pages/user/addresses/UserAddresses.tsx`  
**CSS:** `src/pages/user/addresses/UserAddresses.css`

### Container Principal
- **Classe CSS:** `.user-addresses`
- **Padding:** `24px`
- **Background:** `#f7fafc` (cinza claro)
- **Max-width:** `1200px`
- **Margin:** `0 auto`
- **Font-family:** `'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif`

### Estrutura do Título
- **Elemento:** `<h1>Meus Endereços</h1>`
- **Font-size:** `28px`
- **Font-weight:** `700`
- **Color:** `#1a202c`
- **Margin:** `0 0 32px 0`
- **Posição:** Diretamente após abertura do container

### Estrutura de Conteúdo
```
<div className="user-addresses">
  <h1>Meus Endereços</h1>
  
  <!-- Ações da Página -->
  <div className="page-actions">
    <button className="btn-add-address">
      - Botão "Adicionar Endereço"
    </button>
  </div>
  
  <!-- Lista de Endereços -->
  <div className="addresses-list">
    - Cards de endereços
  </div>
  
  <!-- FAB -->
  <button className="fab">
    - Botão flutuante para adicionar
  </button>
</div>
```

### Elementos Especiais
- ✅ **FAB (Floating Action Button)** - Botão flutuante no canto inferior direito
- ❌ Sem page-header
- ❌ Sem subtítulo
- ✅ Background colorido (`#f7fafc`)

### Estados
- ✅ Loading state
- ✅ Empty state (com botão de ação)

### Responsividade
- **Mobile (≤768px):** Padding reduzido para `16px`, FAB menor

---

## 5. UserAddressForm

**Arquivo:** `src/pages/user/addresses/UserAddressForm.tsx`  
**CSS:** `src/pages/user/addresses/UserAddressForm.css`

### Container Principal
- **Classe CSS:** `.user-address-form`
- **Padding:** `24px`
- **Background:** `#f7fafc` (cinza claro)
- **Max-width:** `1200px`
- **Margin:** `0 auto`
- **Font-family:** `'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif`

### Estrutura do Título
- **Elemento:** `<h1>{isEditing ? 'Editar Endereço' : 'Novo Endereço'}</h1>`
- **Font-size:** `28px`
- **Font-weight:** `700`
- **Color:** `#1a202c`
- **Margin:** `0` (dentro do page-header)
- **Posição:** Dentro de um `page-header` com botão de voltar

### Estrutura de Conteúdo
```
<div className="user-address-form">
  <!-- Page Header -->
  <div className="page-header">
    <button className="btn-back">Voltar</button>
    <h1>Novo/Editar Endereço</h1>
  </div>
  
  <!-- Formulário -->
  <form className="address-form">
    - Campos do formulário
    - Botões de ação
  </form>
</div>
```

### Elementos Especiais
- ✅ **Page Header** - Container com botão de voltar e título
- ❌ Sem FAB
- ❌ Sem subtítulo
- ✅ Background colorido (`#f7fafc`)
- ✅ Formulário em card branco

### Responsividade
- **Mobile (≤768px):** Padding reduzido para `16px`, page-header em coluna

---

## 6. UserPersonalData

**Arquivo:** `src/pages/user/personal-data/UserPersonalData.tsx`  
**CSS:** `src/pages/user/personal-data/UserPersonalData.css`

### Container Principal
- **Classe CSS:** `.user-personal-data`
- **Padding:** `24px` ⚠️ (era `40px 24px`, foi padronizado)
- **Background:** `#f7fafc` (cinza claro)
- **Max-width:** `1200px`
- **Margin:** `0 auto`
- **Font-family:** `'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif`
- **Text-align:** `left`

### Estrutura do Título
- **Elemento:** `<h1>Dados Pessoais</h1>`
- **Font-size:** `28px`
- **Font-weight:** `700`
- **Color:** `#1a202c`
- **Margin:** `0 0 32px 0`
- **Posição:** Diretamente após abertura do container

### Estrutura de Conteúdo
```
<div className="user-personal-data">
  <h1>Dados Pessoais</h1>
  
  <!-- Formulário -->
  <form className="personal-data-form">
    <!-- Seções do Formulário -->
    <div className="form-section">
      <div className="section-header">
        - Ícone e título da seção
      </div>
      - Campos do formulário
    </div>
    
    <!-- Ações do Formulário -->
    <div className="form-actions">
      - Botão de submit
    </div>
  </form>
  
  <!-- Seção de Ações da Conta -->
  <div className="account-actions-section">
    - Botões de ação (Home, Logout, Deletar Conta)
  </div>
</div>
```

### Elementos Especiais
- ❌ Sem FAB
- ❌ Sem page-header
- ❌ Sem subtítulo
- ✅ Background colorido (`#f7fafc`)
- ✅ Formulário em card branco com padding `40px`
- ✅ Seção adicional de ações da conta

### Responsividade
- **Mobile (≤768px):** Padding reduzido para `16px`, formulário com padding `24px 20px`

---

## 7. UserSupport

**Arquivo:** `src/pages/user/support/UserSupport.tsx`  
**CSS:** `src/pages/user/support/UserSupport.css`

### Container Principal
- **Classe CSS:** `.user-support`
- **Padding:** `24px`
- **Background:** `#f7fafc` (cinza claro)
- **Max-width:** `1200px`
- **Margin:** `0 auto`
- **Font-family:** `'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif`

### Estrutura do Título
- **Elemento:** `<h1>Suporte</h1>`
- **Font-size:** `28px`
- **Font-weight:** `700`
- **Color:** `#1a202c`
- **Margin:** `0 0 32px 0`
- **Posição:** Diretamente após abertura do container

### Estrutura de Conteúdo
```
<div className="user-support">
  <h1>Suporte</h1>
  <p className="support-subtitle">
    - Subtítulo descritivo
  </p>
  
  <!-- Barra de Busca -->
  <div className="search-section">
    - Input de busca
  </div>
  
  <!-- Seção FAQ -->
  <div className="faq-section">
    - Categorias FAQ expansíveis
  </div>
  
  <!-- Seção de Tickets -->
  <div className="tickets-section">
    - Lista de tickets recentes
  </div>
  
  <!-- FAB -->
  <button className="fab">
    - Botão flutuante para novo ticket
  </button>
</div>
```

### Elementos Especiais
- ✅ **Subtítulo** - `<p className="support-subtitle">`
- ✅ **FAB (Floating Action Button)** - Botão flutuante para criar novo ticket
- ❌ Sem page-header
- ✅ Background colorido (`#f7fafc`)
- ✅ Barra de busca
- ✅ FAQ expansível

### Responsividade
- **Mobile (≤768px):** Padding reduzido para `16px`, FAB menor

---

## 8. UserSupportTickets

**Arquivo:** `src/pages/user/support/UserSupportTickets.tsx`  
**CSS:** `src/pages/user/support/UserSupportTickets.css`

### Container Principal
- **Classe CSS:** `.user-support-tickets`
- **Padding:** `24px`
- **Background:** `#f7fafc` (cinza claro)
- **Max-width:** `1200px`
- **Margin:** `0 auto`
- **Font-family:** `'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif`

### Estrutura do Título
- **Elemento:** `<h1>Todos os Tickets</h1>`
- **Font-size:** `28px`
- **Font-weight:** `700`
- **Color:** `#1a202c`
- **Margin:** `0 0 32px 0`
- **Posição:** Diretamente após abertura do container

### Estrutura de Conteúdo
```
<div className="user-support-tickets">
  <h1>Todos os Tickets</h1>
  <p className="tickets-subtitle">
    - Subtítulo descritivo
  </p>
  
  <!-- Barra de Busca -->
  <div className="search-section">
    - Input de busca
  </div>
  
  <!-- Filtros por Tabs -->
  <div className="filter-tabs">
    - Tabs de filtro (Todos, Aberto, etc)
  </div>
  
  <!-- Lista de Tickets -->
  <div className="tickets-list">
    - Cards de tickets
  </div>
  
  <!-- Seção de Resumo -->
  <div className="tickets-summary">
    - Estatísticas de tickets
  </div>
  
  <!-- FAB -->
  <button className="fab">
    - Botão flutuante para novo ticket
  </button>
</div>
```

### Elementos Especiais
- ✅ **Subtítulo** - `<p className="tickets-subtitle">`
- ✅ **FAB (Floating Action Button)** - Botão flutuante para criar novo ticket
- ❌ Sem page-header
- ✅ Background colorido (`#f7fafc`)
- ✅ Barra de busca
- ✅ Filtros por tabs
- ✅ Seção de resumo/estatísticas

### Responsividade
- **Mobile (≤768px):** Padding reduzido para `16px`, FAB menor

---

## 9. UserNewTicket

**Arquivo:** `src/pages/user/support/UserNewTicket.tsx`  
**CSS:** `src/pages/user/support/UserNewTicket.css`

### Container Principal
- **Classe CSS:** `.user-new-ticket`
- **Padding:** `24px`
- **Background:** `linear-gradient(135deg, #f8fafc 0%, #f1f5f9 100%)` ⚠️ (gradiente único)
- **Max-width:** `1200px`
- **Margin:** `0 auto`
- **Font-family:** `'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif`

### Estrutura do Título
- **Elemento:** `<h1>Novo Ticket</h1>`
- **Font-size:** `28px`
- **Font-weight:** `700`
- **Color:** `#1a202c`
- **Margin:** `0 0 32px 0`
- **Posição:** Diretamente após abertura do container

### Estrutura de Conteúdo
```
<div className="user-new-ticket">
  <h1>Novo Ticket</h1>
  
  <!-- Formulário -->
  <form className="new-ticket-form">
    <h2>Criar Novo Ticket</h2>
    
    <!-- Seção de Dados do Usuário -->
    - Display de dados do usuário
    
    <!-- Seleção de Categoria -->
    - Botões de categoria
    
    <!-- Seleção de Pedido (opcional) -->
    - Cards de pedidos selecionáveis
    
    <!-- Campos do Formulário -->
    - Assunto, descrição, etc
    
    <!-- Ações do Formulário -->
    <div className="form-actions">
      - Botões de cancelar e enviar
    </div>
  </form>
</div>
```

### Elementos Especiais
- ❌ Sem FAB
- ❌ Sem page-header
- ❌ Sem subtítulo
- ⚠️ **Background com gradiente** (única página com gradiente)
- ✅ Formulário em card branco com padding `32px`
- ✅ H2 dentro do formulário

### Responsividade
- **Mobile (≤768px):** Padding reduzido para `16px`, formulário com padding `24px 20px`

---

## 10. WishlistPage

**Arquivo:** `src/pages/user/WishlistPage.tsx`  
**CSS:** `src/pages/user/WishlistPage.css`

### Container Principal
- **Classe CSS:** `.wishlist-page`
- **Padding:** `24px`
- **Background:** `#fff` (branco)
- **Max-width:** N/A (usa container interno)
- **Margin:** N/A
- **Font-family:** N/A (usa padrão)

### Estrutura do Título
- **Elemento:** `<h1>Minha Lista de Desejos</h1>`
- **Font-size:** `2.5rem` (40px) ⚠️ (diferente das outras)
- **Font-weight:** `800` ⚠️ (diferente das outras)
- **Color:** Implícito (padrão)
- **Margin:** `0 0 2rem 0` (32px) ⚠️ (usando rem)
- **Posição:** Dentro de `wishlist-header`

### Estrutura de Conteúdo
```
<div className="wishlist-page">
  <div className="wishlist-container">
    <div className="wishlist-header">
      <h1>Minha Lista de Desejos</h1>
      
      <!-- Toggle de Produtos/Lojas -->
      <div className="wishlist-toggle-container">
        - Toggle entre produtos e lojas
      </div>
    </div>
    
    <!-- Grid de Itens -->
    <div className="wishlist-grid">
      - Grid de produtos ou lojas
    </div>
  </div>
</div>
```

### Elementos Especiais
- ❌ Sem FAB
- ❌ Sem page-header
- ❌ Sem subtítulo
- ⚠️ **Container interno** (`wishlist-container`) com max-width `1200px`
- ⚠️ **Título maior** (40px vs 28px)
- ⚠️ **Font-weight diferente** (800 vs 700)
- ✅ Toggle de visualização (Produtos/Lojas)

### Responsividade
- **Mobile (≤768px):** Padding reduzido para `16px`, título menor (`2rem`)

---

## 📊 Tabela Comparativa Geral

| Página | Padding | Background | Max-width | Título (px) | FAB | Page Header | Subtítulo | Background Especial |
|--------|---------|------------|-----------|------------|-----|-------------|-----------|---------------------|
| UserProfile | 24px | #ffffff | 1200px | 28px | ❌ | ❌ | ❌ | ❌ |
| UserOrders | 24px | #ffffff | 1200px | 28px | ❌ | ❌ | ❌ | ❌ |
| UserOrderDetail | 24px | #ffffff | 1200px | 28px | ❌ | ❌ | ❌ | ❌ |
| UserAddresses | 24px | #f7fafc | 1200px | 28px | ✅ | ❌ | ❌ | ✅ |
| UserAddressForm | 24px | #f7fafc | 1200px | 28px | ❌ | ✅ | ❌ | ✅ |
| UserPersonalData | 24px | #f7fafc | 1200px | 28px | ❌ | ❌ | ❌ | ✅ |
| UserSupport | 24px | #f7fafc | 1200px | 28px | ✅ | ❌ | ✅ | ✅ |
| UserSupportTickets | 24px | #f7fafc | 1200px | 28px | ✅ | ❌ | ✅ | ✅ |
| UserNewTicket | 24px | gradient | 1200px | 28px | ❌ | ❌ | ❌ | ⚠️ |
| WishlistPage | 24px | #fff | 1200px* | 40px ⚠️ | ❌ | ❌ | ❌ | ❌ |

*WishlistPage usa container interno com max-width

---

## 🔍 Principais Diferenças Identificadas

### 1. Background do Container
- **Branco (#ffffff):** UserProfile, UserOrders, UserOrderDetail, WishlistPage
- **Cinza claro (#f7fafc):** UserAddresses, UserAddressForm, UserPersonalData, UserSupport, UserSupportTickets
- **Gradiente:** UserNewTicket (única página)

### 2. Estrutura do Título
- **Padrão:** 28px, font-weight 700, margin 0 0 32px 0
- **Exceção:** WishlistPage usa 40px (2.5rem), font-weight 800

### 3. Elementos Especiais
- **FAB:** UserAddresses, UserSupport, UserSupportTickets
- **Page Header:** UserAddressForm (única página)
- **Subtítulo:** UserSupport, UserSupportTickets

### 4. Padding do Container
- ✅ **Todas padronizadas em 24px** (UserPersonalData foi ajustado de 40px 24px)

### 5. Max-width
- ✅ **Todas padronizadas em 1200px** (exceto WishlistPage que usa container interno)

---

## ✅ Padronizações Já Aplicadas

1. ✅ **Max-width:** Todas as páginas agora usam `1200px`
2. ✅ **Padding:** Todas as páginas agora usam `24px`
3. ✅ **Título (h1):** Todas usam `28px`, `font-weight 700`, `margin 0 0 32px 0` (exceto WishlistPage)

---

## 🎯 Recomendações para Padronização

### 1. Background
- **Opção A:** Padronizar todas para `#ffffff` (branco)
- **Opção B:** Padronizar todas para `#f7fafc` (cinza claro)
- **Opção C:** Manter diferença intencional (formulários com fundo cinza, listagens com branco)

### 2. WishlistPage
- Ajustar título para `28px` e `font-weight 700` para manter consistência
- Considerar remover container interno ou padronizar estrutura

### 3. UserNewTicket
- Considerar remover gradiente e usar background padrão
- Ou documentar como página especial com gradiente intencional

### 4. Estrutura de Título
- Considerar criar componente reutilizável para título + subtítulo
- Padronizar quando usar subtítulo (apenas em páginas de suporte?)

### 5. FAB
- Documentar quando usar FAB (páginas de criação/adição)
- Considerar componente reutilizável

---

## 📝 Notas Finais

Este documento serve como referência para entender as diferenças estruturais entre as páginas do perfil do usuário. As padronizações já aplicadas melhoraram significativamente a consistência visual, mas ainda existem diferenças intencionais (como backgrounds diferentes) que podem ser mantidas ou padronizadas conforme a decisão de design.

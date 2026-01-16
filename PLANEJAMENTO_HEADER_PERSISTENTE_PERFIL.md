# Planejamento: Header Persistente nas Páginas do Perfil do Usuário

## 📋 Objetivo
Tornar o header do marketplace persistente em todas as páginas do perfil do consumidor, criando um layout compartilhado similar ao padrão usado pelo SellerLayout. Ao navegar entre as páginas do perfil (ex: Endereços, Pedidos, Wishlist, etc.), o header permanece fixo e apenas o conteúdo muda.

## 🔍 Análise da Situação Atual

### Header do Marketplace
- **Componente**: `src/components/layout/Header/Header.tsx`
- **Usado em**: `MarketplacePage.tsx`, `WishlistPage.tsx`
- **Elementos**: Logo, Busca, Notificações, Favoritos, Carrinho, Autenticação, Dropdown do Perfil, Navegação de Categorias

### Padrão de Referência: SellerLayout
- **Localização**: `src/components/layout/SellerLayout/SellerLayout.tsx`
- **Estrutura**: Envolve todas as páginas do seller com sidebar + conteúdo
- **Uso nas rotas**: Todas as rotas do seller são envolvidas com `<SellerLayout>...</SellerLayout>`

### Páginas do Perfil do Consumidor (11 páginas)
1. **Perfil Principal**: `/user/profile` - `UserProfile.tsx`
2. **Pedidos**: `/user/orders` - `UserOrders.tsx`
3. **Detalhes do Pedido**: `/user/orders/:id` - `UserOrderDetail.tsx`
4. **Endereços**: `/user/addresses` - `UserAddresses.tsx`
5. **Formulário de Endereço**: `/user/addresses/new` e `/user/addresses/edit/:id` - `UserAddressForm.tsx`
6. **Dados Pessoais**: `/user/personal-data` - `UserPersonalData.tsx`
7. **Suporte**: `/user/support` - `UserSupport.tsx`
8. **Tickets de Suporte**: `/user/support/tickets` - `UserSupportTickets.tsx`
9. **Novo Ticket**: `/user/support/new` - `UserNewTicket.tsx`
10. **Lista de Desejos**: `/wishlist` - `WishlistPage.tsx` (atualmente em public.routes.tsx)
11. **Checkout**: `/checkout` - `CheckoutPage.tsx` (NÃO incluído - mantém layout próprio)

### Decisões do Cliente
1. ✅ **Incluir WishlistPage** no layout
2. ✅ **Remover TODOS os botões "Voltar"** de todas as páginas
3. ✅ **Manter apenas títulos h1** (sem headers internos completos)

## 📐 Estrutura Proposta

### Novo Componente: UserLayout
```
src/components/layout/UserLayout/
  ├── UserLayout.tsx
  ├── UserLayout.css
  └── index.ts
```

**Estrutura do UserLayout:**
```tsx
<UserLayout>
  <Header /> {/* Header do marketplace persistente */}
  <main className="user-layout-content">
    {children} {/* Página do perfil renderizada aqui */}
  </main>
</UserLayout>
```

**Estrutura Visual Final:**
```
┌─────────────────────────────────────────────────────────┐
│  HEADER DO MARKETPLACE (PERSISTENTE)                    │
│  [Logo] [Busca] [🔔 ❤️ 🛒 PERFIL]                      │
│  [Categorias]                                           │
├─────────────────────────────────────────────────────────┤
│                                                         │
│  CONTEÚDO DA PÁGINA DO PERFIL                           │
│  (UserProfile, UserOrders, UserAddresses, etc.)         │
│  <h1>Título da Página</h1>                              │
│  [Conteúdo...]                                          │
│                                                         │
└─────────────────────────────────────────────────────────┘
```

## 🛠️ Passo a Passo Detalhado de Implementação

### **ETAPA 0: Criar UserLayout Component**
**Objetivo**: Criar o componente base UserLayout seguindo o padrão do SellerLayout

**Tarefas**:
- [ ] Criar diretório `src/components/layout/UserLayout/`
- [ ] Criar `UserLayout.tsx`:
  ```tsx
  import React from 'react';
  import { Header } from '../Header/Header';
  import './UserLayout.css';

  interface UserLayoutProps {
    children: React.ReactNode;
  }

  export const UserLayout: React.FC<UserLayoutProps> = ({ children }) => {
    return (
      <div className="user-layout">
        <Header />
        <main className="user-layout-content">
          {children}
        </main>
      </div>
    );
  };
  ```
- [ ] Criar `UserLayout.css`:
  ```css
  .user-layout {
    min-height: 100vh;
    display: flex;
    flex-direction: column;
    background: #ffffff;
  }

  .user-layout-content {
    flex: 1;
    width: 100%;
  }
  ```
- [ ] Criar `index.ts`:
  ```tsx
  export { UserLayout } from './UserLayout';
  ```
- [ ] Atualizar `src/components/layout/index.ts` para exportar UserLayout
- [ ] **Checkpoint**: UserLayout criado e exportado corretamente

---

### **ETAPA 1: Integrar UserLayout nas Rotas do Usuário**
**Objetivo**: Atualizar todas as rotas do usuário para usar o UserLayout

**Tarefas**:
- [ ] Abrir `src/app/routes/user.routes.tsx`
- [ ] Importar `UserLayout` de `@components/layout/UserLayout`
- [ ] Envolver cada rota do usuário com `UserLayout`:
  ```tsx
  <Route 
    path="/user/profile" 
    element={
      <UserProtectedRoute>
        <UserLayout>
          <UserProfile />
        </UserLayout>
      </UserProtectedRoute>
    } 
  />
  ```
- [ ] Aplicar para TODAS as rotas do usuário:
  - `/user/profile`
  - `/user/orders`
  - `/user/orders/:id`
  - `/user/addresses`
  - `/user/addresses/new`
  - `/user/addresses/edit/:id`
  - `/user/personal-data`
  - `/user/support`
  - `/user/support/tickets`
  - `/user/support/new`
- [ ] **Checkpoint**: Todas as rotas do usuário envolvidas com UserLayout

---

### **ETAPA 2: Integrar WishlistPage no UserLayout**
**Objetivo**: Mover WishlistPage para user.routes e envolver com UserLayout

**Tarefas**:
- [ ] Abrir `src/app/routes/public.routes.tsx`
- [ ] Remover rota `/wishlist` das rotas públicas
- [ ] Abrir `src/app/routes/user.routes.tsx`
- [ ] Importar `WishlistPage` de `@pages/user/WishlistPage`
- [ ] Importar `AuthProtectedRoute` (se necessário) ou usar `UserProtectedRoute`
- [ ] Adicionar rota `/wishlist`:
  ```tsx
  <Route 
    path="/wishlist" 
    element={
      <AuthProtectedRoute>
        <UserLayout>
          <WishlistPage />
        </UserLayout>
      </AuthProtectedRoute>
    } 
  />
  ```
- [ ] **Checkpoint**: WishlistPage incluída no UserLayout

---

### **ETAPA 3: Ajustar Página UserProfile**
**Objetivo**: Remover header interno e botões "Voltar", manter apenas título h1

**Tarefas**:
- [ ] Abrir `src/pages/user/profile/UserProfile.tsx`
- [ ] Remover completamente o `profile-header` (linhas ~107-112)
- [ ] Remover botão "Voltar para Homepage" (linhas ~130-136)
- [ ] Manter apenas o conteúdo principal (começar diretamente com `profile-info-section`)
- [ ] Adicionar `<h1>Meu Perfil</h1>` no início do conteúdo se necessário
- [ ] Remover estilos CSS relacionados ao `profile-header` e `btn-home` do `UserProfile.css`
- [ ] Ajustar padding/margens se necessário
- [ ] **Checkpoint**: UserProfile sem header interno, apenas título h1 se necessário

---

### **ETAPA 4: Ajustar Página UserOrders**
**Objetivo**: Remover header interno e botões "Voltar", manter apenas título h1

**Tarefas**:
- [ ] Abrir `src/pages/user/orders/UserOrders.tsx`
- [ ] Identificar e remover header interno completo (linhas ~95-106)
- [ ] Remover botão "Voltar" completamente
- [ ] Manter apenas o título `<h1>Meus Pedidos</h1>` (sem header wrapper)
- [ ] Remover estilos CSS relacionados ao header interno e `btn-back` do `UserOrders.css`
- [ ] Ajustar espaçamento se necessário
- [ ] **Checkpoint**: UserOrders sem header interno, apenas título h1

---

### **ETAPA 5: Ajustar Página UserOrderDetail**
**Objetivo**: Remover headers internos e botões "Voltar", manter apenas título h1

**Tarefas**:
- [ ] Abrir `src/pages/user/orders/UserOrderDetail.tsx`
- [ ] Identificar e remover todos os headers internos (linhas ~110-136)
- [ ] Remover todos os botões "Voltar" e "Voltar para Meus Pedidos"
- [ ] Manter apenas o título `<h1>Detalhes do Pedido</h1>` (sem header wrapper)
- [ ] Remover estilos CSS relacionados aos headers e `btn-back` do `UserOrderDetail.css`
- [ ] Ajustar layout se necessário
- [ ] **Checkpoint**: UserOrderDetail sem headers internos, apenas título h1

---

### **ETAPA 6: Ajustar Página UserAddresses**
**Objetivo**: Remover header interno e botão "Voltar", manter apenas título h1

**Tarefas**:
- [ ] Abrir `src/pages/user/addresses/UserAddresses.tsx`
- [ ] Remover completamente o `addresses-header` (linhas ~56-65)
- [ ] Remover botão "Voltar" completamente
- [ ] Manter apenas o título `<h1>Meus Endereços</h1>` (sem header wrapper)
- [ ] Remover estilos CSS relacionados ao `addresses-header` e `btn-back` do `UserAddresses.css`
- [ ] Ajustar espaçamento se necessário
- [ ] **Checkpoint**: UserAddresses sem header interno, apenas título h1

---

### **ETAPA 7: Ajustar Página UserAddressForm**
**Objetivo**: Remover header interno e botão "Voltar", manter apenas título h1

**Tarefas**:
- [ ] Abrir `src/pages/user/addresses/UserAddressForm.tsx`
- [ ] Identificar e remover header interno completo (linhas ~340-350)
- [ ] Remover botão "Voltar" completamente
- [ ] Manter apenas o título `<h1>Novo Endereço</h1>` ou `<h1>Editar Endereço</h1>` (sem header wrapper)
- [ ] Remover estilos CSS relacionados ao header e `btn-back` do `UserAddressForm.css`
- [ ] Ajustar layout do formulário se necessário
- [ ] **Checkpoint**: UserAddressForm sem header interno, apenas título h1

---

### **ETAPA 8: Ajustar Página UserPersonalData**
**Objetivo**: Remover header interno e botão "Voltar", manter apenas título h1

**Tarefas**:
- [ ] Abrir `src/pages/user/personal-data/UserPersonalData.tsx`
- [ ] Remover completamente o `form-header` (linhas ~241-250)
- [ ] Remover botão "Voltar" completamente
- [ ] Manter apenas o título `<h1>Dados Pessoais</h1>` (sem header wrapper)
- [ ] Remover estilos CSS relacionados ao `form-header` e `btn-back` do `UserPersonalData.css`
- [ ] Ajustar espaçamento do formulário se necessário
- [ ] **Checkpoint**: UserPersonalData sem header interno, apenas título h1

---

### **ETAPA 9: Ajustar Página UserSupport**
**Objetivo**: Remover header interno e botão "Voltar", manter apenas título h1

**Tarefas**:
- [ ] Abrir `src/pages/user/support/UserSupport.tsx`
- [ ] Remover completamente o `support-header` (linhas ~96-110)
- [ ] Remover botão "Voltar" completamente
- [ ] Manter apenas o título `<h1>Suporte</h1>` e subtítulo se necessário (sem header wrapper)
- [ ] Remover estilos CSS relacionados ao `support-header` e `btn-back` do `UserSupport.css`
- [ ] Ajustar espaçamento se necessário
- [ ] **Checkpoint**: UserSupport sem header interno, apenas título h1

---

### **ETAPA 10: Ajustar Página UserSupportTickets**
**Objetivo**: Remover header interno e botão "Voltar", manter apenas título h1

**Tarefas**:
- [ ] Abrir `src/pages/user/support/UserSupportTickets.tsx`
- [ ] Identificar e remover header interno completo (linhas ~120-130)
- [ ] Remover botão "Voltar" completamente
- [ ] Manter apenas o título `<h1>Meus Tickets</h1>` (sem header wrapper)
- [ ] Remover estilos CSS relacionados ao header e `btn-back` do `UserSupportTickets.css`
- [ ] Ajustar layout se necessário
- [ ] **Checkpoint**: UserSupportTickets sem header interno, apenas título h1

---

### **ETAPA 11: Ajustar Página UserNewTicket**
**Objetivo**: Remover header interno e botão "Fechar/Voltar", manter apenas título h1

**Tarefas**:
- [ ] Abrir `src/pages/user/support/UserNewTicket.tsx`
- [ ] Identificar e remover header interno completo (linhas ~150-160)
- [ ] Remover botão "Fechar/Voltar" completamente
- [ ] Manter apenas o título `<h1>Novo Ticket</h1>` (sem header wrapper)
- [ ] Remover estilos CSS relacionados ao header e `btn-close` do `UserNewTicket.css`
- [ ] Ajustar layout do formulário se necessário
- [ ] **Checkpoint**: UserNewTicket sem header interno, apenas título h1

---

### **ETAPA 12: Ajustar Página WishlistPage**
**Objetivo**: Remover Header duplicado e ajustar estrutura

**Tarefas**:
- [ ] Abrir `src/pages/user/WishlistPage.tsx`
- [ ] Remover `<Header />` da linha 26 (já está no UserLayout)
- [ ] Remover wrapper `wishlist-page` desnecessário se houver
- [ ] Ajustar estrutura para funcionar dentro do UserLayout
- [ ] Ajustar estilos CSS se necessário (`WishlistPage.css`)
- [ ] Verificar se o título e toggle funcionam corretamente
- [ ] **Checkpoint**: WishlistPage funcionando dentro do UserLayout sem Header duplicado

---

### **ETAPA 13: Refinamentos e Ajustes Finais**
**Objetivo**: Garantir que tudo funcione perfeitamente seguindo boas práticas

**Tarefas**:
- [ ] Verificar navegação entre todas as páginas
- [ ] Testar dropdown do perfil em todas as páginas
- [ ] Verificar responsividade em todas as páginas (mobile e desktop)
- [ ] Ajustar padding/margens das páginas dentro do layout (consistência)
- [ ] Garantir que títulos h1 tenham espaçamento adequado
- [ ] Verificar z-index do header (deve ficar acima do conteúdo)
- [ ] Testar scroll e posicionamento do header (sticky)
- [ ] Remover estilos CSS não utilizados (cleanup)
- [ ] Garantir que nenhuma funcionalidade foi perdida
- [ ] Testar em diferentes tamanhos de tela
- [ ] Verificar acessibilidade (títulos, navegação)
- [ ] **Checkpoint**: Tudo funcionando corretamente

---

## 📝 Considerações Importantes

### Headers Internos das Páginas
**Decisão Final**: 
- ✅ **Remover TODOS os headers internos completos** das páginas
- ✅ **Manter APENAS títulos h1** (sem wrappers de header)
- ✅ Navegação via dropdown do header do marketplace

### Botões "Voltar"
**Decisão Final**:
- ✅ **Remover TODOS os botões "Voltar"** de todas as páginas
- ✅ Navegação via dropdown do header do marketplace
- ✅ Usuários podem usar o botão "Voltar" do navegador se necessário

### Estilos CSS
**Boas Práticas**:
- ✅ Remover estilos de headers internos (cleanup)
- ✅ Remover estilos de botões "Voltar" (cleanup)
- ✅ Ajustar padding/margens para consistência entre páginas
- ✅ Garantir espaçamento adequado entre header e conteúdo
- ✅ Manter estilos das funcionalidades (formulários, listas, etc.)

### Funcionalidades a Preservar
- ✅ Todas as funcionalidades das páginas devem continuar funcionando
- ✅ Formulários devem funcionar normalmente
- ✅ Navegação via dropdown do header
- ✅ Dropdown do perfil deve funcionar em todas as páginas
- ✅ Busca no header deve funcionar em todas as páginas

### Responsividade
- ✅ Header do marketplace já é responsivo
- ✅ Páginas do perfil devem se adaptar ao layout
- ✅ Garantir que funcione bem em mobile e desktop

### Eficiência e Boas Práticas
- ✅ Reutilizar padrão do SellerLayout
- ✅ Componente UserLayout simples e focado
- ✅ Manter código limpo (remover código não utilizado)
- ✅ Consistência entre todas as páginas
- ✅ Estrutura clara e manutenível

---

## ✅ Checklist Final

- [ ] UserLayout criado
- [ ] Todas as rotas do usuário atualizadas para usar UserLayout
- [ ] WishlistPage movida para user.routes e envolvida com UserLayout
- [ ] UserProfile adaptada (sem header interno, sem botões "Voltar")
- [ ] UserOrders adaptada (sem header interno, sem botões "Voltar")
- [ ] UserOrderDetail adaptada (sem header interno, sem botões "Voltar")
- [ ] UserAddresses adaptada (sem header interno, sem botões "Voltar")
- [ ] UserAddressForm adaptada (sem header interno, sem botões "Voltar")
- [ ] UserPersonalData adaptada (sem header interno, sem botões "Voltar")
- [ ] UserSupport adaptada (sem header interno, sem botões "Voltar")
- [ ] UserSupportTickets adaptada (sem header interno, sem botões "Voltar")
- [ ] UserNewTicket adaptada (sem header interno, sem botões "Voltar")
- [ ] WishlistPage adaptada (Header removido, funcionando no UserLayout)
- [ ] Header aparece em todas as páginas
- [ ] Navegação funcionando corretamente
- [ ] Dropdown do perfil funcionando em todas as páginas
- [ ] Responsividade verificada (mobile e desktop)
- [ ] Nenhuma funcionalidade perdida
- [ ] Estilos ajustados e consistentes
- [ ] Código limpo (sem estilos não utilizados)

---

## 🎯 Resultado Esperado

Após a implementação:
- ✅ Header do marketplace visível em todas as páginas do perfil
- ✅ Navegação entre páginas mantém o header fixo
- ✅ Dropdown do perfil funciona em todas as páginas
- ✅ Experiência consistente entre todas as páginas
- ✅ Layout organizado e profissional
- ✅ Nenhuma funcionalidade perdida
- ✅ Código limpo e manutenível
- ✅ Boas práticas aplicadas

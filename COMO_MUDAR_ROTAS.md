# 🛣️ COMO MUDAR ROTAS NO REACT ROUTER

## 📖 Conceito Básico

O React Router funciona em **2 etapas**:

### 1️⃣ **Definição da Rota** (App.tsx)
Define qual URL mostra qual componente:

```typescript
// App.tsx
<Route path="/area-do-vendedor" element={<SellerDashboard />} />
```

Isso significa: quando a URL for `modifybr.com/area-do-vendedor`, mostre o componente `SellerDashboard`.

### 2️⃣ **Navegação** (Componentes)
Quando você quer IR para essa rota:

```typescript
// Qualquer componente
navigate('/area-do-vendedor')
```

## ⚠️ IMPORTANTE

**Se você mudar APENAS o `App.tsx`, não funciona!**

Você precisa mudar:
- ✅ A definição da rota no `App.tsx`
- ✅ TODAS as navegações que vão para essa rota

## 🔍 Exemplo: Mudando `/seller-dashboard` → `/area-do-vendedor`

### Passo 1: Mudar App.tsx ✅ (Você já fez!)

```typescript
// ANTES
<Route path="/seller-dashboard" element={<SellerDashboard />} />

// DEPOIS
<Route path="/area-do-vendedor" element={<SellerDashboard />} />
```

### Passo 2: Mudar TODAS as navegações

Encontrei **8 lugares** que precisam ser mudados:

1. **src/pages/MyProducts.tsx** (linha 191)
   ```typescript
   navigate('/seller-dashboard'); // ❌
   navigate('/area-do-vendedor'); // ✅
   ```

2. **src/pages/OrdersManagement.tsx** (linha 142)
   ```typescript
   navigate('/seller-dashboard'); // ❌
   navigate('/area-do-vendedor'); // ✅
   ```

3. **src/pages/TestAuth.tsx** (linha 88)
   ```typescript
   navigate('/seller-dashboard'); // ❌
   navigate('/area-do-vendedor'); // ✅
   ```

4. **src/pages/seller/signup.tsx** (linha 743)
   ```typescript
   navigate('/seller-dashboard'); // ❌
   navigate('/area-do-vendedor'); // ✅
   ```

5. **src/pages/LoginPage.tsx** (linha 76)
   ```typescript
   navigate('/seller-dashboard'); // ❌
   navigate('/area-do-vendedor'); // ✅
   ```

6. **src/pages/seller/signup-callback.tsx** (linhas 129 e 214)
   ```typescript
   navigate('/seller-dashboard'); // ❌
   navigate('/area-do-vendedor'); // ✅
   ```

7. **src/hooks/use-auth-navigation.ts** (linha 79)
   ```typescript
   navigate("/seller-dashboard"); // ❌
   navigate("/area-do-vendedor"); // ✅
   ```

## 🎯 Outras Rotas que Você Pode Querer Mudar

```typescript
// App.tsx - Rotas atuais:
/                        → HomePage
/area-do-vendedor        → SellerDashboard ✅ (já mudou)
/seller/orders           → OrdersManagement
/seller/products         → MyProducts
/seller/products/new     → ProductWizard
/seller/signup           → SellerSignUp
/seller/signup/callback  → MercadoPagoCallback
/seller/verify-email     → VerifyEmail
```

### Sugestões de nomes em português:

```typescript
// Opção 1: Manter prefixo /seller/
/seller/pedidos          → OrdersManagement
/seller/produtos         → MyProducts
/seller/produtos/novo    → ProductWizard

// Opção 2: Usar /vendedor/
/vendedor/painel         → SellerDashboard
/vendedor/pedidos        → OrdersManagement
/vendedor/produtos       → MyProducts
/vendedor/produtos/novo  → ProductWizard
```

## 🔧 Como Fazer Mudanças Futuras

1. **Decida a nova URL**
   ```
   /minha-nova-rota
   ```

2. **Mude no App.tsx**
   ```typescript
   <Route path="/minha-nova-rota" element={<MeuComponente />} />
   ```

3. **Busque todas as navegações**
   ```bash
   # No terminal
   grep -r "navigate('/rota-antiga')" src/
   ```

4. **Substitua TODAS as ocorrências**
   ```typescript
   navigate('/minha-nova-rota')
   ```

5. **Teste**
   - Acesse a nova URL diretamente
   - Clique em todos os botões que levam para lá

## 💡 Dica Pro

Use **constantes** para evitar erros:

```typescript
// src/constants/routes.ts
export const ROUTES = {
  HOME: '/',
  SELLER_DASHBOARD: '/area-do-vendedor',
  SELLER_PRODUCTS: '/seller/products',
  SELLER_ORDERS: '/seller/orders',
  // ...
}

// App.tsx
<Route path={ROUTES.SELLER_DASHBOARD} element={<SellerDashboard />} />

// Qualquer componente
navigate(ROUTES.SELLER_DASHBOARD)
```

Assim, se mudar a rota, muda em **UM LUGAR SÓ**! 🎯


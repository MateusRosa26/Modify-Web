# 📋 PLANO DE REFATORAÇÃO - ORGANIZAÇÃO DO PROJETO

## 🔍 ANÁLISE DA SITUAÇÃO ATUAL

### ❌ Problemas Identificados

#### 1. **Arquivos na Raiz do Projeto**
- `EmailService.ts` (duplicado - existe em `src/utils/email/`)
- `index.ts` (duplicado - existe em `templates/`)
- `templates.ts` (duplicado - existe em `templates/`)
- Pasta `templates/` na raiz (deveria estar em `src/utils/email/`)

#### 2. **Arquivos CSS Soltos em `src/pages/`**
- `MyProducts.css` + `MyProducts.tsx`
- `OrdersManagement.css` + `OrdersManagement.tsx`
- `PersonalDataSettings.css` + `PersonalDataSettings.tsx`
- `StoreSections.css` + `StoreSections.tsx`
- `StoreSettings.css` + `StoreSettings.tsx`
- `SellerDashboard.css` + `SellerDashboard.tsx`
- `SellerAnalyticsPro.css` + `SellerAnalyticsPro.tsx`
- `SellerSupport.css` + `SellerSupport.tsx`
- `ProductWizard.css` + `ProductWizard.tsx`
- CSS dentro de `ProductWizard/` (QualityStep.css, ShippingStep.css, PreviewStep.css)

#### 3. **Componentes com CSS Solto**
- `src/components/UserSignupForm.css` + `UserSignupForm.tsx`

#### 4. **Páginas de Teste Misturadas com Produção**
- `DatabaseTest.tsx`
- `DebugDashboard.tsx`
- `DirectSupabaseTest.tsx`
- `HookTest.tsx`
- `ProductTest.tsx`
- `SupabaseDirectTest.tsx`
- `TestAuth.tsx`
- `SellerDashboardTest.tsx`
- `SellerDashboardSimple.tsx`

#### 5. **Arquivos Duplicados/Obsoletos**
- `App-with-auth.tsx` (versão antiga do App.tsx)
- `use-seller-dashboard-reviews copy.ts` (arquivo duplicado)
- Hooks duplicados: `use-subscription-management.ts` e `use-subscription-plans.ts` (existem em `hooks/` e `hooks/subcription/`)

#### 6. **Estrutura Inconsistente de Páginas**
- Algumas páginas têm subpastas organizadas (`seller/`, `user/`, `ProductWizard/`)
- Outras páginas estão soltas na raiz de `pages/`
- Falta padronização na organização

#### 7. **Hooks Mal Organizados**
- Alguns hooks na raiz de `hooks/` que poderiam estar em subpastas
- Falta de agrupamento lógico consistente

---

## ✅ PROPOSTA DE ESTRUTURA PROFISSIONAL

### 📁 Nova Estrutura de Diretórios

```
src/
├── app/                          # Configuração da aplicação
│   ├── App.tsx
│   ├── App.css
│   └── routes/                    # Rotas organizadas por domínio
│       ├── index.tsx              # Rotas principais
│       ├── seller.routes.tsx      # Rotas do vendedor
│       ├── auth.routes.tsx        # Rotas de autenticação
│       └── public.routes.tsx      # Rotas públicas
│
├── pages/                        # Páginas da aplicação
│   ├── home/
│   │   └── HomePage.tsx
│   │
│   ├── auth/
│   │   ├── login/
│   │   │   └── LoginPage.tsx
│   │   ├── user/
│   │   │   ├── SignupPage.tsx
│   │   │   └── SignupPage.css
│   │   └── seller/
│   │       ├── signup/
│   │       │   ├── SignupPage.tsx
│   │       │   └── SignupPage.css
│   │       ├── signup-callback/
│   │       │   └── SignupCallbackPage.tsx
│   │       └── verify-email/
│   │           └── VerifyEmailPage.tsx
│   │
│   ├── seller/                   # Área do vendedor
│   │   ├── dashboard/
│   │   │   ├── SellerDashboard.tsx
│   │   │   └── SellerDashboard.css
│   │   ├── products/
│   │   │   ├── list/
│   │   │   │   ├── MyProducts.tsx
│   │   │   │   └── MyProducts.css
│   │   │   └── wizard/
│   │   │       ├── ProductWizard.tsx
│   │   │       ├── ProductWizard.css
│   │   │       └── steps/
│   │   │           ├── BasicInfoStep.tsx
│   │   │           ├── CategoryStep.tsx
│   │   │           ├── ColorStep.tsx
│   │   │           ├── ExclusivityStep.tsx
│   │   │           ├── GenderStep.tsx
│   │   │           ├── ImageUploadStep.tsx
│   │   │           ├── PreviewStep.tsx
│   │   │           ├── PreviewStep.css
│   │   │           ├── QualityStep.tsx
│   │   │           ├── QualityStep.css
│   │   │           ├── ShippingStep.tsx
│   │   │           ├── ShippingStep.css
│   │   │           ├── SizeStep.tsx
│   │   │           ├── StockStep.tsx
│   │   │           └── SubcategoryStep.tsx
│   │   ├── orders/
│   │   │   ├── OrdersManagement.tsx
│   │   │   └── OrdersManagement.css
│   │   ├── store/
│   │   │   ├── settings/
│   │   │   │   ├── StoreSettings.tsx
│   │   │   │   └── StoreSettings.css
│   │   │   └── sections/
│   │   │       ├── StoreSections.tsx
│   │   │       └── StoreSections.css
│   │   ├── analytics/
│   │   │   ├── SellerAnalyticsPro.tsx
│   │   │   └── SellerAnalyticsPro.css
│   │   ├── settings/
│   │   │   ├── PersonalDataSettings.tsx
│   │   │   └── PersonalDataSettings.css
│   │   └── support/
│   │       ├── SellerSupport.tsx
│   │       └── SellerSupport.css
│   │
│   └── __tests__/                # Páginas de teste (organizadas por domínio)
│       ├── auth/
│       │   └── TestAuth.tsx
│       ├── database/
│       │   ├── DatabaseTest.tsx
│       │   └── DirectSupabaseTest.tsx
│       ├── products/
│       │   └── ProductTest.tsx
│       ├── seller/
│       │   ├── SellerDashboardTest.tsx
│       │   └── SellerDashboardSimple.tsx
│       └── utils/
│           ├── DebugDashboard.tsx
│           ├── HookTest.tsx
│           └── SupabaseDirectTest.tsx
│
├── components/                   # Componentes reutilizáveis
│   ├── auth/
│   │   ├── LoginForm/
│   │   │   ├── LoginForm.tsx
│   │   │   └── LoginForm.css
│   │   ├── UserSignupForm/
│   │   │   ├── UserSignupForm.tsx
│   │   │   └── UserSignupForm.css
│   │   ├── SellerSignupForm/
│   │   │   └── SellerSignupForm.tsx
│   │   └── PasswordStrengthIndicator/
│   │       └── PasswordStrengthIndicator.tsx
│   │
│   ├── product/
│   │   ├── ProductCard/
│   │   │   └── ProductCard.tsx
│   │   ├── ProductActions/
│   │   │   └── ProductActions.tsx
│   │   └── index.ts
│   │
│   ├── product-wizard/
│   │   ├── CreateSizeTableModal/
│   │   │   └── CreateSizeTableModal.tsx
│   │   └── index.ts
│   │
│   ├── discount/
│   │   ├── DiscountCard/
│   │   │   └── DiscountCard.tsx
│   │   ├── DiscountForm/
│   │   │   └── DiscountForm.tsx
│   │   ├── DiscountHistory/
│   │   │   └── DiscountHistory.tsx
│   │   └── index.ts
│   │
│   └── routes/
│       └── SellerProtectedRoute.tsx
│
├── hooks/                        # Custom hooks
│   ├── auth/
│   │   ├── index.ts              # Barrel export
│   │   ├── useAuth.ts
│   │   ├── use-auth-navigation.ts
│   │   └── use-auth-supabase.ts
│   │
│   ├── analytics/
│   │   └── [manter estrutura atual]
│   │
│   ├── discounts/
│   │   └── useDiscounts.ts
│   │
│   ├── inventory/
│   │   └── [manter estrutura atual]
│   │
│   ├── product/
│   │   └── [manter estrutura atual]
│   │
│   ├── product-wizard/
│   │   ├── useProductWizard.ts
│   │   └── index.ts
│   │
│   ├── quality/
│   │   └── useQualitySystem.ts
│   │
│   ├── seller/
│   │   ├── index.ts              # Barrel export
│   │   ├── use-seller-dashboard.ts
│   │   ├── use-seller-dashboard-reviews.ts
│   │   ├── use-seller-orders.ts
│   │   ├── use-seller-personal-data.ts
│   │   ├── use-seller-product-images.ts
│   │   ├── use-seller-profile-images.ts
│   │   ├── use-seller-profile.ts
│   │   ├── use-seller-reviews-carousel.ts
│   │   ├── use-seller-store-optimized.ts
│   │   └── use-seller-tags.ts
│   │
│   ├── size-tables/
│   │   └── [manter estrutura atual]
│   │
│   ├── subscription/
│   │   ├── use-subscription-management.ts
│   │   └── use-subscription-plans.ts
│   │
│   ├── store/
│   │   ├── use-store-sections.ts
│   │   └── use-section-products.ts
│   │
│   ├── support/
│   │   └── use-support-tickets.ts
│   │
│   ├── profile/
│   │   └── use-profile.ts
│   │
│   └── utils/
│       ├── use-image-upload.ts
│       └── useProductWizardAlert.ts
│
├── contexts/                     # Context providers
│   └── AuthContext.tsx
│
├── lib/                          # Bibliotecas e configurações
│   ├── supabase.ts
│   ├── colors.ts
│   └── size-tables.ts
│
├── utils/                        # Funções utilitárias
│   ├── analytics/
│   │   └── [manter estrutura atual]
│   │
│   ├── auth/
│   │   └── [manter estrutura atual]
│   │
│   ├── email/
│   │   ├── EmailService.ts
│   │   ├── templates.ts
│   │   ├── templates/
│   │   │   └── support-ticket.ts
│   │   └── index.ts
│   │
│   ├── formatters.ts
│   ├── validation.ts
│   ├── image-compression.ts
│   ├── image-security.ts
│   ├── product-image-upload.ts
│   ├── storage-utils.ts
│   ├── address-validation.ts
│   └── use-mp-oauth.ts
│
├── types/                        # TypeScript types
│   ├── index.ts                  # Re-exportações principais
│   ├── auth/
│   │   └── auth.types.ts
│   ├── product/
│   │   ├── product.types.ts
│   │   ├── product-wizard.types.ts
│   │   └── quality-system.types.ts
│   ├── seller/
│   │   └── seller.types.ts
│   └── common/
│       └── common.types.ts
│
├── config/                       # Configurações
│   ├── app.ts
│   └── env.ts                    # Variáveis de ambiente
│
├── constants/                    # Constantes e configurações
│   ├── index.ts                  # Exportações principais
│   ├── app.ts                    # Constantes da aplicação
│   ├── product.ts                # Constantes de produtos
│   ├── security.ts               # Configurações de segurança
│   ├── analytics.ts              # Configurações de analytics
│   └── routes.ts                 # Constantes de rotas
│
├── assets/                       # Assets estáticos
│   ├── images/
│   │   ├── logos/
│   │   ├── banners/
│   │   │   ├── Clothing in movement 2.png
│   │   │   └── Loja de Roupas HD - MODIFY.png
│   │   └── placeholders/
│   └── icons/
│       └── [manter estrutura atual]
│
├── styles/                       # Estilos globais
│   ├── index.css
│   └── variables.css            # Variáveis CSS (se necessário)
│
└── main.tsx
```

---

## 🚀 OTIMIZAÇÕES ADICIONAIS

### 1. **Path Aliases (Importações Absolutas)**
**Problema**: Muitos imports relativos (`../hooks/`, `../../components/`) dificultam manutenção e refatoração.

**Solução**: Configurar aliases no `vite.config.ts` e `tsconfig.json`:
```typescript
// vite.config.ts
resolve: {
  alias: {
    '@': path.resolve(__dirname, './src'),
    '@components': path.resolve(__dirname, './src/components'),
    '@pages': path.resolve(__dirname, './src/pages'),
    '@hooks': path.resolve(__dirname, './src/hooks'),
    '@utils': path.resolve(__dirname, './src/utils'),
    '@lib': path.resolve(__dirname, './src/lib'),
    '@types': path.resolve(__dirname, './src/types'),
    '@assets': path.resolve(__dirname, './src/assets'),
    '@styles': path.resolve(__dirname, './src/styles'),
  }
}
```

**Benefícios**:
- Imports mais limpos: `import { useAuth } from '@hooks/auth'` em vez de `import { useAuth } from '../../../hooks/auth'`
- Facilita refatoração (mover arquivos não quebra imports)
- Melhor autocomplete no IDE

---

### 2. **Separação de Rotas por Domínio**
**Problema**: Todas as rotas estão no `App.tsx`, dificultando manutenção.

**Solução**: Criar arquivos de rotas separados:
```
app/
├── App.tsx
├── App.css
└── routes/
    ├── index.tsx              # Rotas principais
    ├── seller.routes.tsx      # Rotas do vendedor
    ├── auth.routes.tsx        # Rotas de autenticação
    └── public.routes.tsx      # Rotas públicas
```

**Benefícios**:
- Organização clara por domínio
- Facilita adicionar novas rotas
- Melhor escalabilidade

---

### 3. **Barrel Exports (index.ts)**
**Problema**: Imports longos e repetitivos.

**Solução**: Criar `index.ts` em pastas principais para exportar tudo:
```typescript
// hooks/auth/index.ts
export { useAuth } from './useAuth'
export { useAuthNavigation } from './use-auth-navigation'
export { useAuthSupabase } from './use-auth-supabase'

// Uso: import { useAuth, useAuthNavigation } from '@hooks/auth'
```

**Aplicar em**:
- `hooks/auth/index.ts`
- `hooks/seller/index.ts`
- `hooks/product/index.ts` (já existe)
- `components/product/index.ts` (já existe)
- `components/discount/index.ts` (já existe)
- `utils/email/index.ts` (já existe)

---

### 4. **Centralização de Constantes e Configurações**
**Problema**: Constantes espalhadas pelo código (ex: `TOTAL_STEPS = 12`, `SECURITY_CONFIG`, etc.).

**Solução**: Criar pasta `constants/`:
```
constants/
├── index.ts                  # Exportações principais
├── app.ts                    # Constantes da aplicação
├── product.ts                # Constantes de produtos
├── security.ts               # Configurações de segurança
├── analytics.ts              # Configurações de analytics
└── routes.ts                 # Constantes de rotas
```

**Exemplos de constantes a centralizar**:
- `TOTAL_STEPS` (wizard)
- `SECURITY_CONFIG` (image-security.ts)
- `CORRELATION_CONFIG` (device-correlation-utils.ts)
- Paths de rotas
- Limites e validações

---

### 5. **Organização de Tipos por Domínio**
**Problema**: Tipos misturados, alguns relacionados ao mesmo domínio em arquivos diferentes.

**Solução**: Organizar tipos por domínio:
```
types/
├── index.ts                  # Re-exportações principais
├── auth/
│   └── auth.types.ts
├── product/
│   ├── product.types.ts
│   ├── product-wizard.types.ts
│   └── quality-system.types.ts
├── seller/
│   └── seller.types.ts
└── common/
    └── common.types.ts
```

**Benefícios**:
- Facilita encontrar tipos relacionados
- Evita duplicação
- Melhor organização mental

---

### 6. **Estrutura de Features (Híbrida)**
**Problema**: Alguns módulos relacionados estão espalhados (ex: product-wizard tem componentes, hooks, types, utils separados).

**Solução**: Para features complexas, criar estrutura coesa:
```
features/
└── product-wizard/           # Feature completa isolada
    ├── components/
    │   └── CreateSizeTableModal/
    ├── hooks/
    │   └── useProductWizard.ts
    ├── types/
    │   └── wizard.types.ts
    ├── utils/
    │   └── wizard.utils.ts
    └── index.ts              # Exportações públicas
```

**Aplicar em**:
- `product-wizard` (feature complexa)
- `analytics` (muitos arquivos relacionados)
- `discounts` (componentes + hooks)

**Manter estrutura atual em**:
- Componentes genéricos (auth, product)
- Hooks utilitários gerais

---

### 7. **Organização de Testes**
**Problema**: Páginas de teste misturadas com produção.

**Solução**: Melhorar estrutura de testes:
```
pages/
└── __tests__/
    ├── auth/
    │   └── TestAuth.tsx
    ├── database/
    │   ├── DatabaseTest.tsx
    │   └── DirectSupabaseTest.tsx
    ├── products/
    │   └── ProductTest.tsx
    └── seller/
        ├── SellerDashboardTest.tsx
        └── SellerDashboardSimple.tsx
```

**Alternativa**: Mover para `src/__tests__/pages/` (padrão mais comum)

---

### 8. **Configuração de Ambiente**
**Problema**: `test-env.ts` na raiz de `src/`, configurações espalhadas.

**Solução**: Centralizar configurações:
```
config/
├── app.ts                    # Configurações da aplicação
├── env.ts                    # Variáveis de ambiente
└── constants.ts              # Constantes globais
```

---

### 9. **Estrutura de Assets Otimizada**
**Problema**: Assets misturados (imagens e ícones na mesma pasta).

**Solução**: Separar por tipo:
```
assets/
├── images/
│   ├── logos/
│   ├── banners/
│   └── placeholders/
├── icons/
│   └── [manter estrutura atual]
└── fonts/                    # Se houver
```

---

### 10. **Documentação de Estrutura**
**Solução**: Criar `ARCHITECTURE.md` explicando:
- Decisões de organização
- Convenções de nomenclatura
- Onde colocar novos arquivos
- Padrões de imports

---

## 🔧 AÇÕES DE REFATORAÇÃO (ATUALIZADO)

## ⚙️ WORKFLOW DE IMPLEMENTAÇÃO (REGRA OBRIGATÓRIA)

### 🔄 **Ciclo de Trabalho para Cada Task**

```
┌─────────────────────────────────────────────────────────┐
│ 1. REALIZAR ALTERAÇÕES DA TASK                           │
│    - Fazer mudanças de arquivos/código                   │
└─────────────────────────────────────────────────────────┘
                    ↓
┌─────────────────────────────────────────────────────────┐
│ 2. RODAR TESTES DE DEBUG                                 │
│    ✓ npm run build                                        │
│    ✓ tsc --noEmit                                         │
│    ✓ npm run lint                                         │
│    ✓ Teste manual (se necessário)                        │
└─────────────────────────────────────────────────────────┘
                    ↓
┌─────────────────────────────────────────────────────────┐
│ 3. VERIFICAR SE TODOS OS TESTES PASSARAM                │
│    ❌ Se FALHAR → CORRIGIR ERROS → Voltar ao passo 1     │
│    ✅ Se PASSAR → Continuar para passo 4                 │
└─────────────────────────────────────────────────────────┘
                    ↓
┌─────────────────────────────────────────────────────────┐
│ 4. GIT ADD E COMMIT                                       │
│    git add .                                              │
│    git commit -m "refactor: [descrição da task]"         │
└─────────────────────────────────────────────────────────┘
                    ↓
┌─────────────────────────────────────────────────────────┐
│ 5. IR PARA PRÓXIMA TASK                                   │
│    - Marcar task atual como completa                      │
│    - Iniciar próxima task                                 │
└─────────────────────────────────────────────────────────┘
```

### 📋 **Checklist de Testes (OBRIGATÓRIO após cada task)**

Após fazer as alterações de cada task, **SEMPRE** rodar:

```bash
# 1. Build (verifica se compila)
npm run build

# 2. TypeScript (verifica tipos)
npx tsc --noEmit

# 3. Linter (verifica código)
npm run lint

# 4. Teste manual (se aplicável)
# - Abrir aplicação no navegador
# - Testar funcionalidades afetadas
```

### ✅ **Regra de Ouro**

> **NUNCA fazer git commit sem que TODOS os testes passarem!**
> 
> Se algum teste falhar:
> 1. ❌ **NÃO** fazer commit
> 2. 🔧 Corrigir os erros
> 3. 🔄 Rodar testes novamente
> 4. ✅ Só fazer commit quando tudo passar

### 📝 **Formato de Commits**

```bash
git commit -m "refactor: [tipo] [descrição breve]"

# Exemplos:
git commit -m "refactor: remove duplicate EmailService.ts from root"
git commit -m "refactor: move seller hooks to hooks/seller subfolder"
git commit -m "refactor: create individual folders for components"
git commit -m "refactor: move pages to domain-based structure"
```

---

## 🔧 AÇÕES DE REFATORAÇÃO (ATUALIZADO)

### 📊 RESUMO DAS TASKS

**Total de Tasks: ~25 tasks granulares**

| Categoria | Tasks | Descrição |
|-----------|-------|-----------|
| **Limpeza** | 1.1 - 1.5 | Remover duplicatas e arquivos obsoletos |
| **Hooks** | 2.1 - 2.4 | Organizar hooks em subpastas |
| **Componentes** | 3.1 - 3.2 | Criar pastas individuais para componentes |
| **Páginas** | 4.1 - 4.5 | Reorganizar páginas por domínio |
| **Path Aliases** | 5.1 - 5.2 | Configurar aliases no vite e tsconfig |
| **Barrel Exports** | 6.1 - 6.2 | Criar barrel exports e atualizar imports |
| **Rotas** | 7.1 - 7.2 | Separar rotas em arquivos por domínio |
| **Constantes** | 8.1 | Centralizar constantes |
| **Tipos** | 9.1 | Reorganizar tipos por domínio |
| **Assets** | 10.1 | Organizar assets por tipo |
| **Styles** | 11.1 | Mover estilos globais |
| **Docs** | 12.1 | Criar documentação |

---

### 📦 TASK 1.1: Remover EmailService.ts duplicado da raiz
**Ações:**
- [ ] Verificar que `src/utils/email/EmailService.ts` existe e está completo
- [ ] Remover `EmailService.ts` da raiz do projeto
- [ ] Verificar se há imports do arquivo da raiz (deve haver 0)

**Testes obrigatórios:**
- [ ] `npm run build` passa
- [ ] `npx tsc --noEmit` passa
- [ ] `npm run lint` passa
- [ ] Commit: `refactor: remove duplicate EmailService.ts from root`

---

### 📦 TASK 1.2: Remover index.ts e templates.ts duplicados da raiz
**Ações:**
- [ ] Verificar que `templates/index.ts` e `templates/templates.ts` existem
- [ ] Remover `index.ts` da raiz
- [ ] Remover `templates.ts` da raiz
- [ ] Verificar se há imports desses arquivos da raiz

**Testes obrigatórios:**
- [ ] `npm run build` passa
- [ ] `npx tsc --noEmit` passa
- [ ] `npm run lint` passa
- [ ] Commit: `refactor: remove duplicate index.ts and templates.ts from root`

---

### 📦 TASK 1.3: Mover pasta templates/ para src/utils/email/
**Ações:**
- [ ] Verificar conteúdo de `templates/` na raiz
- [ ] Mover arquivos de `templates/` para `src/utils/email/templates/`
- [ ] Remover pasta `templates/` vazia da raiz
- [ ] Atualizar imports em `src/utils/email/EmailService.ts` se necessário

**Testes obrigatórios:**
- [ ] `npm run build` passa
- [ ] `npx tsc --noEmit` passa
- [ ] `npm run lint` passa
- [ ] Commit: `refactor: move templates folder to src/utils/email/`

---

### 📦 TASK 1.4: Remover App-with-auth.tsx obsoleto
**Ações:**
- [ ] Confirmar que `App.tsx` atual é a versão correta
- [ ] Remover `src/App-with-auth.tsx`

**Testes obrigatórios:**
- [ ] `npm run build` passa
- [ ] `npx tsc --noEmit` passa
- [ ] `npm run lint` passa
- [ ] Commit: `refactor: remove obsolete App-with-auth.tsx`

---

### 📦 TASK 1.5: Remover arquivo duplicado use-seller-dashboard-reviews copy.ts
**Ações:**
- [ ] Verificar que `use-seller-dashboard-reviews.ts` existe e está completo
- [ ] Remover `use-seller-dashboard-reviews copy.ts`
- [ ] Verificar se há imports do arquivo duplicado

**Testes obrigatórios:**
- [ ] `npm run build` passa
- [ ] `npx tsc --noEmit` passa
- [ ] `npm run lint` passa
- [ ] Commit: `refactor: remove duplicate use-seller-dashboard-reviews copy.ts`

---

### 📦 TASK 2.1: Criar estrutura de pastas para hooks/seller/
**Ações:**
- [ ] Criar pasta `src/hooks/seller/`
- [ ] Criar `src/hooks/seller/index.ts` (barrel export - vazio por enquanto)

**Testes obrigatórios:**
- [ ] `npm run build` passa
- [ ] `npx tsc --noEmit` passa
- [ ] `npm run lint` passa
- [ ] Commit: `refactor: create hooks/seller folder structure`

---

### 📦 TASK 2.2: Mover hooks do seller para hooks/seller/
**Ações:**
- [ ] Mover `use-seller-dashboard.ts` → `hooks/seller/`
- [ ] Mover `use-seller-dashboard-reviews.ts` → `hooks/seller/`
- [ ] Mover `use-seller-orders.ts` → `hooks/seller/`
- [ ] Mover `use-seller-personal-data.ts` → `hooks/seller/`
- [ ] Mover `use-seller-product-images.ts` → `hooks/seller/`
- [ ] Mover `use-seller-profile-images.ts` → `hooks/seller/`
- [ ] Mover `use-seller-profile.ts` → `hooks/seller/`
- [ ] Mover `use-seller-reviews-carousel.ts` → `hooks/seller/`
- [ ] Mover `use-seller-store-optimized.ts` → `hooks/seller/`
- [ ] Mover `use-seller-tags.ts` → `hooks/seller/`
- [ ] Atualizar imports em todos os arquivos que usam esses hooks

**Testes obrigatórios:**
- [ ] `npm run build` passa
- [ ] `npx tsc --noEmit` passa
- [ ] `npm run lint` passa
- [ ] Teste manual: verificar que funcionalidades do seller ainda funcionam
- [ ] Commit: `refactor: move seller hooks to hooks/seller subfolder`

---

### 📦 TASK 2.3: Corrigir typo e mover hooks de subscription
**Ações:**
- [ ] Renomear `hooks/subcription/` → `hooks/subscription/` (corrigir typo)
- [ ] Verificar se há hooks duplicados em `hooks/` e `hooks/subscription/`
- [ ] Remover duplicatas (manter apenas em `hooks/subscription/`)
- [ ] Atualizar imports

**Testes obrigatórios:**
- [ ] `npm run build` passa
- [ ] `npx tsc --noEmit` passa
- [ ] `npm run lint` passa
- [ ] Commit: `refactor: fix subscription folder typo and remove duplicates`

---

### 📦 TASK 2.4: Mover hooks restantes para subpastas apropriadas
**Ações:**
- [ ] Criar `hooks/auth/` e mover `useAuth.ts`, `use-auth-navigation.ts`, `use-auth-supabase.ts`
- [ ] Criar `hooks/store/` e mover `use-store-sections.ts`, `use-section-products.ts`
- [ ] Criar `hooks/support/` e mover `use-support-tickets.ts`
- [ ] Criar `hooks/profile/` e mover `use-profile.ts`
- [ ] Criar `hooks/utils/` e mover `use-image-upload.ts`, `useProductWizardAlert.ts`
- [ ] Atualizar todos os imports

**Testes obrigatórios:**
- [ ] `npm run build` passa
- [ ] `npx tsc --noEmit` passa
- [ ] `npm run lint` passa
- [ ] Commit: `refactor: organize remaining hooks into subfolders`

---

### 📦 TASK 3.1: Criar estrutura de pastas para componentes
**Ações:**
- [ ] Criar `components/auth/LoginForm/` e mover `LoginForm.tsx`
- [ ] Criar `components/auth/UserSignupForm/` e mover `UserSignupForm.tsx` + `UserSignupForm.css`
- [ ] Criar `components/auth/SellerSignupForm/` e mover `SellerSignupForm.tsx`
- [ ] Criar `components/auth/PasswordStrengthIndicator/` e mover `PasswordStrengthIndicator.tsx`
- [ ] Criar `components/routes/` e mover `SellerProtectedRoute.tsx`
- [ ] Atualizar imports

**Testes obrigatórios:**
- [ ] `npm run build` passa
- [ ] `npx tsc --noEmit` passa
- [ ] `npm run lint` passa
- [ ] Teste manual: verificar que formulários de auth funcionam
- [ ] Commit: `refactor: organize auth components into individual folders`

---

### 📦 TASK 3.2: Organizar componentes de produto e desconto
**Ações:**
- [ ] Criar `components/product/ProductCard/` e mover `ProductCard.tsx`
- [ ] Criar `components/product/ProductActions/` e mover `ProductActions.tsx`
- [ ] Criar `components/discount/DiscountCard/` e mover `DiscountCard.tsx`
- [ ] Criar `components/discount/DiscountForm/` e mover `DiscountForm.tsx`
- [ ] Criar `components/discount/DiscountHistory/` e mover `DiscountHistory.tsx`
- [ ] Criar `components/product-wizard/CreateSizeTableModal/` e mover `CreateSizeTableModal.tsx`
- [ ] Atualizar imports

**Testes obrigatórios:**
- [ ] `npm run build` passa
- [ ] `npx tsc --noEmit` passa
- [ ] `npm run lint` passa
- [ ] Commit: `refactor: organize product and discount components`

---

### 📦 TASK 4.1: Criar estrutura de pastas para páginas
**Ações:**
- [ ] Criar `pages/home/` e mover `HomePage.tsx`
- [ ] Criar `pages/auth/login/` e mover `LoginPage.tsx`
- [ ] Criar `pages/auth/user/` e mover `SignupPage.tsx` + `SignupPage.css`
- [ ] Criar estrutura `pages/auth/seller/` com subpastas
- [ ] Atualizar imports em `App.tsx`

**Testes obrigatórios:**
- [ ] `npm run build` passa
- [ ] `npx tsc --noEmit` passa
- [ ] `npm run lint` passa
- [ ] Teste manual: verificar que rotas de auth funcionam
- [ ] Commit: `refactor: create auth pages folder structure`

---

### 📦 TASK 4.2: Mover páginas do seller (parte 1 - signup flow)
**Ações:**
- [ ] Mover `pages/seller/signup.tsx` → `pages/auth/seller/signup/SignupPage.tsx`
- [ ] Mover `pages/seller/signup.css` → `pages/auth/seller/signup/SignupPage.css`
- [ ] Mover `pages/seller/signup-callback.tsx` → `pages/auth/seller/signup-callback/SignupCallbackPage.tsx`
- [ ] Mover `pages/seller/verify-email.tsx` → `pages/auth/seller/verify-email/VerifyEmailPage.tsx`
- [ ] Atualizar imports em `App.tsx`

**Testes obrigatórios:**
- [ ] `npm run build` passa
- [ ] `npx tsc --noEmit` passa
- [ ] `npm run lint` passa
- [ ] Teste manual: verificar fluxo de signup do seller
- [ ] Commit: `refactor: move seller signup pages to auth/seller structure`

---

### 📦 TASK 4.3: Mover páginas do seller (parte 2 - dashboard e produtos)
**Ações:**
- [ ] Criar `pages/seller/dashboard/` e mover `SellerDashboard.tsx` + `SellerDashboard.css`
- [ ] Criar `pages/seller/products/list/` e mover `MyProducts.tsx` + `MyProducts.css`
- [ ] Criar `pages/seller/products/wizard/` e mover `ProductWizard.tsx` + `ProductWizard.css`
- [ ] Mover `pages/ProductWizard/steps/` → `pages/seller/products/wizard/steps/`
- [ ] Mover CSS dos steps junto
- [ ] Atualizar imports em `App.tsx` e nos steps

**Testes obrigatórios:**
- [ ] `npm run build` passa
- [ ] `npx tsc --noEmit` passa
- [ ] `npm run lint` passa
- [ ] Teste manual: verificar dashboard e wizard de produtos
- [ ] Commit: `refactor: move seller dashboard and products pages`

---

### 📦 TASK 4.4: Mover páginas do seller (parte 3 - configurações)
**Ações:**
- [ ] Criar `pages/seller/orders/` e mover `OrdersManagement.tsx` + `OrdersManagement.css`
- [ ] Criar `pages/seller/store/settings/` e mover `StoreSettings.tsx` + `StoreSettings.css`
- [ ] Criar `pages/seller/store/sections/` e mover `StoreSections.tsx` + `StoreSections.css`
- [ ] Criar `pages/seller/analytics/` e mover `SellerAnalyticsPro.tsx` + `SellerAnalyticsPro.css`
- [ ] Criar `pages/seller/settings/` e mover `PersonalDataSettings.tsx` + `PersonalDataSettings.css`
- [ ] Criar `pages/seller/support/` e mover `SellerSupport.tsx` + `SellerSupport.css`
- [ ] Atualizar imports em `App.tsx`

**Testes obrigatórios:**
- [ ] `npm run build` passa
- [ ] `npx tsc --noEmit` passa
- [ ] `npm run lint` passa
- [ ] Teste manual: verificar todas as páginas do seller
- [ ] Commit: `refactor: move remaining seller pages to organized structure`

---

### 📦 TASK 4.5: Mover páginas de teste
**Ações:**
- [ ] Criar `pages/__tests__/auth/` e mover `TestAuth.tsx`
- [ ] Criar `pages/__tests__/database/` e mover `DatabaseTest.tsx`, `DirectSupabaseTest.tsx`
- [ ] Criar `pages/__tests__/products/` e mover `ProductTest.tsx`
- [ ] Criar `pages/__tests__/seller/` e mover `SellerDashboardTest.tsx`, `SellerDashboardSimple.tsx`
- [ ] Criar `pages/__tests__/utils/` e mover `DebugDashboard.tsx`, `HookTest.tsx`, `SupabaseDirectTest.tsx`
- [ ] Mover `test-env.ts` para `config/` ou remover se não usado

**Testes obrigatórios:**
- [ ] `npm run build` passa
- [ ] `npx tsc --noEmit` passa
- [ ] `npm run lint` passa
- [ ] Commit: `refactor: organize test pages into __tests__ folder`

---

### 📦 TASK 5.1: Configurar Path Aliases no vite.config.ts
**Ações:**
- [ ] Adicionar aliases no `vite.config.ts`:
  ```typescript
  '@': path.resolve(__dirname, './src'),
  '@components': path.resolve(__dirname, './src/components'),
  '@pages': path.resolve(__dirname, './src/pages'),
  '@hooks': path.resolve(__dirname, './src/hooks'),
  '@utils': path.resolve(__dirname, './src/utils'),
  '@lib': path.resolve(__dirname, './src/lib'),
  '@types': path.resolve(__dirname, './src/types'),
  '@assets': path.resolve(__dirname, './src/assets'),
  '@styles': path.resolve(__dirname, './src/styles'),
  ```

**Testes obrigatórios:**
- [ ] `npm run build` passa
- [ ] `npx tsc --noEmit` passa
- [ ] `npm run lint` passa
- [ ] Commit: `refactor: add path aliases to vite.config.ts`

---

### 📦 TASK 5.2: Configurar Path Aliases no tsconfig.app.json
**Ações:**
- [ ] Adicionar `paths` no `tsconfig.app.json`:
  ```json
  "paths": {
    "@/*": ["./src/*"],
    "@components/*": ["./src/components/*"],
    "@pages/*": ["./src/pages/*"],
    "@hooks/*": ["./src/hooks/*"],
    "@utils/*": ["./src/utils/*"],
    "@lib/*": ["./src/lib/*"],
    "@types/*": ["./src/types/*"],
    "@assets/*": ["./src/assets/*"],
    "@styles/*": ["./src/styles/*"]
  }
  ```

**Testes obrigatórios:**
- [ ] `npm run build` passa
- [ ] `npx tsc --noEmit` passa
- [ ] `npm run lint` passa
- [ ] Commit: `refactor: add path aliases to tsconfig.app.json`

---

### 📦 TASK 6.1: Criar barrel exports para hooks
**Ações:**
- [ ] Criar `hooks/auth/index.ts` com exports
- [ ] Criar `hooks/seller/index.ts` com exports
- [ ] Criar `hooks/product/index.ts` (já existe, verificar)
- [ ] Criar `hooks/discounts/index.ts` com exports
- [ ] Atualizar imports para usar barrel exports

**Testes obrigatórios:**
- [ ] `npm run build` passa
- [ ] `npx tsc --noEmit` passa
- [ ] `npm run lint` passa
- [ ] Commit: `refactor: add barrel exports for hooks`

---

### 📦 TASK 6.2: Atualizar imports para usar path aliases (gradual)
**Ações:**
- [ ] Atualizar imports em `App.tsx` para usar aliases
- [ ] Atualizar imports em componentes principais
- [ ] Atualizar imports em hooks principais
- [ ] Atualizar imports em páginas principais

**Testes obrigatórios:**
- [ ] `npm run build` passa
- [ ] `npx tsc --noEmit` passa
- [ ] `npm run lint` passa
- [ ] Teste manual: verificar que aplicação funciona
- [ ] Commit: `refactor: update imports to use path aliases`

### 📦 TASK 7.1: Mover App.tsx para app/ e criar estrutura de rotas
**Ações:**
- [ ] Criar pasta `app/`
- [ ] Mover `App.tsx` → `app/App.tsx`
- [ ] Mover `App.css` → `app/App.css`
- [ ] Atualizar import em `main.tsx`

**Testes obrigatórios:**
- [ ] `npm run build` passa
- [ ] `npx tsc --noEmit` passa
- [ ] `npm run lint` passa
- [ ] Teste manual: verificar que aplicação inicia
- [ ] Commit: `refactor: move App.tsx to app folder`

---

### 📦 TASK 7.2: Separar rotas em arquivos por domínio
**Ações:**
- [ ] Criar `app/routes/seller.routes.tsx` com rotas do seller
- [ ] Criar `app/routes/auth.routes.tsx` com rotas de auth
- [ ] Criar `app/routes/public.routes.tsx` com rotas públicas
- [ ] Criar `app/routes/index.tsx` que combina todas as rotas
- [ ] Atualizar `app/App.tsx` para usar rotas centralizadas

**Testes obrigatórios:**
- [ ] `npm run build` passa
- [ ] `npx tsc --noEmit` passa
- [ ] `npm run lint` passa
- [ ] Teste manual: verificar todas as rotas funcionam
- [ ] Commit: `refactor: separate routes by domain`

---

### 📦 TASK 8.1: Criar pasta constants/ e extrair constantes
**Ações:**
- [ ] Criar pasta `constants/`
- [ ] Criar `constants/product.ts` e extrair constantes de `useProductWizard.ts`
- [ ] Criar `constants/security.ts` e extrair `SECURITY_CONFIG` de `image-security.ts`
- [ ] Criar `constants/analytics.ts` e extrair `CORRELATION_CONFIG` de `device-correlation-utils.ts`
- [ ] Criar `constants/routes.ts` com paths de rotas
- [ ] Atualizar imports nos arquivos que usam essas constantes

**Testes obrigatórios:**
- [ ] `npm run build` passa
- [ ] `npx tsc --noEmit` passa
- [ ] `npm run lint` passa
- [ ] Teste manual: verificar que funcionalidades ainda funcionam
- [ ] Commit: `refactor: extract constants to constants folder`

---

### 📦 TASK 9.1: Reorganizar tipos por domínio
**Ações:**
- [ ] Criar `types/auth/` e `types/auth/auth.types.ts`
- [ ] Criar `types/product/` e mover tipos relacionados
- [ ] Criar `types/seller/` e `types/seller/seller.types.ts`
- [ ] Criar `types/common/` para tipos compartilhados
- [ ] Criar `types/index.ts` para re-exportações
- [ ] Atualizar imports

**Testes obrigatórios:**
- [ ] `npm run build` passa
- [ ] `npx tsc --noEmit` passa
- [ ] `npm run lint` passa
- [ ] Commit: `refactor: organize types by domain`

---

### 📦 TASK 10.1: Reorganizar assets
**Ações:**
- [ ] Criar `assets/images/logos/`
- [ ] Criar `assets/images/banners/` e mover imagens de banner
- [ ] Criar `assets/images/placeholders/`
- [ ] Manter estrutura de `assets/icons/` como está

**Testes obrigatórios:**
- [ ] `npm run build` passa
- [ ] `npx tsc --noEmit` passa
- [ ] `npm run lint` passa
- [ ] Teste manual: verificar que imagens carregam
- [ ] Commit: `refactor: organize assets by type`

---

### 📦 TASK 11.1: Mover index.css para styles/
**Ações:**
- [ ] Criar pasta `styles/`
- [ ] Mover `index.css` → `styles/index.css`
- [ ] Atualizar import em `main.tsx`

**Testes obrigatórios:**
- [ ] `npm run build` passa
- [ ] `npx tsc --noEmit` passa
- [ ] `npm run lint` passa
- [ ] Teste manual: verificar estilos globais
- [ ] Commit: `refactor: move global styles to styles folder`

---

### 📦 TASK 12.1: Criar documentação ARCHITECTURE.md
**Ações:**
- [ ] Criar `ARCHITECTURE.md` explicando estrutura do projeto
- [ ] Documentar convenções de nomenclatura
- [ ] Documentar padrões de imports
- [ ] Documentar decisões de organização

**Testes obrigatórios:**
- [ ] Documentação está completa e clara
- [ ] Commit: `docs: add ARCHITECTURE.md documentation`

---

## 📝 REGRAS DE ORGANIZAÇÃO

### 1. **Estrutura de Componentes**
- Cada componente deve ter sua própria pasta
- CSS deve estar na mesma pasta do componente
- Usar `index.ts` para exportações quando necessário

### 2. **Estrutura de Páginas**
- Agrupar por domínio/funcionalidade
- CSS junto com a página
- Nomes descritivos e consistentes

### 3. **Estrutura de Hooks**
- Agrupar por domínio/funcionalidade
- Hooks relacionados ao mesmo domínio na mesma pasta

### 4. **Nomenclatura**
- Componentes: PascalCase (`ProductCard.tsx`)
- Hooks: camelCase com prefixo `use` (`useSellerProducts.ts`)
- Utils: camelCase (`formatters.ts`)
- Páginas: PascalCase (`HomePage.tsx`)

---

## ⚠️ PONTOS DE ATENÇÃO

1. **Imports**: Todos os imports precisarão ser atualizados após a reorganização
2. **Rotas**: Verificar se as rotas continuam funcionando após mover arquivos
3. **Build**: Testar o build após a refatoração
4. **Git**: Considerar fazer commits incrementais para facilitar rollback se necessário

---

## 📊 RESUMO DE MUDANÇAS

- **Arquivos a remover**: ~5 arquivos duplicados/obsoletos
- **Arquivos a mover**: ~50+ arquivos
- **Arquivos a criar**: ~15 novos arquivos (index.ts, routes, constants)
- **Pastas a criar**: ~25 novas pastas
- **Imports a atualizar**: ~100+ imports
- **Configurações a adicionar**: Path aliases (vite.config.ts, tsconfig.json)

---

## ✅ CHECKLIST FINAL

Antes de implementar, verificar:
- [ ] Este plano foi revisado e aprovado
- [ ] Todas as dúvidas foram esclarecidas
- [ ] Backup do projeto foi feito
- [ ] Branch de trabalho foi criada

---

## 🎯 PRIORIZAÇÃO DAS OTIMIZAÇÕES

### 🔴 **Alta Prioridade** (Implementar junto com refatoração básica)
1. **Path Aliases** - Facilita muito a refatoração e manutenção futura
2. **Barrel Exports** - Simplifica imports, melhora DX
3. **Centralização de Constantes** - Evita duplicação, facilita manutenção

### 🟡 **Média Prioridade** (Implementar após refatoração básica)
4. **Separação de Rotas** - Melhora organização, mas não é crítico
5. **Reorganização de Tipos** - Melhora organização, mas pode ser incremental
6. **Estrutura de Assets** - Organização visual, não afeta funcionalidade

### 🟢 **Baixa Prioridade** (Opcional, implementar se necessário)
7. **Estrutura de Features** - Só se features ficarem muito complexas
8. **Organização de Testes** - Melhora organização, mas testes podem ficar em `__tests__/`
9. **Documentação** - Importante, mas pode ser feito depois

### 💡 **Recomendação**
- **Fase 1-7**: Refatoração básica (essencial)
- **Fase 8-10**: Otimizações de alta prioridade (recomendado)
- **Fase 11-12**: Otimizações de média prioridade (opcional)
- **Fase 13-14**: Otimizações avançadas (se necessário)

---

## 📋 EXEMPLO DE IMPORTS ANTES/DEPOIS

### ❌ Antes (Imports Relativos)
```typescript
import { useAuth } from '../../../hooks/auth/useAuth'
import { SellerDashboard } from '../../pages/SellerDashboard'
import { formatCurrency } from '../../../utils/formatters'
import { supabase } from '../../../lib/supabase'
```

### ✅ Depois (Com Path Aliases + Barrel Exports)
```typescript
import { useAuth } from '@hooks/auth'
import { SellerDashboard } from '@pages/seller/dashboard'
import { formatCurrency } from '@utils/formatters'
import { supabase } from '@lib/supabase'
```

**Benefícios**:
- ✅ Imports mais limpos e legíveis
- ✅ Não quebra ao mover arquivos
- ✅ Melhor autocomplete
- ✅ Mais fácil de refatorar

---

## ⚠️ QUESTÕES ESSENCIAIS ADICIONAIS IDENTIFICADAS

### 1. **Imports Dinâmicos em EmailService.ts**
**Problema**: Há imports dinâmicos (`await import('./templates')`, `await import('../../lib/supabase')`) que precisam ser atualizados após mover arquivos.

**Solução**: Atualizar paths dos imports dinâmicos após mover `EmailService.ts` para `src/utils/email/`.

---

### 2. **Imports de SVG com `?url`**
**Problema**: Vários arquivos usam `import Icon from '../assets/...svg?url'` - paths relativos precisam ser atualizados.

**Solução**: Atualizar todos os imports de SVG após reorganização OU usar path aliases (`@assets/...`).

**Arquivos afetados**:
- `src/pages/StoreSections.tsx`
- `src/pages/SellerDashboard.tsx`
- Outros arquivos que importam SVGs

---

### 3. **Imports de CSS Relativos**
**Problema**: Todos os imports de CSS usam paths relativos (`'./StoreSections.css'`) que quebrarão após mover arquivos.

**Solução**: Atualizar TODOS os imports de CSS após mover cada arquivo.

**Estratégia**: Fazer isso arquivo por arquivo, testando após cada movimento.

---

### 4. **Estrutura de `src/data/` Vazia**
**Problema**: Pasta `src/data/` existe mas está vazia.

**Solução**: Remover se não for necessária OU documentar propósito futuro.

---

## ✅ ESTRATÉGIA DE IMPLEMENTAÇÃO SEGURA

### 🛡️ **Garantias de Segurança**

#### 1. **Abordagem Incremental**
- ✅ Refatorar **um módulo por vez**
- ✅ Testar após cada movimento
- ✅ Commits pequenos e frequentes
- ✅ Rollback fácil se algo quebrar

#### 2. **Ordem de Implementação (Segura)**
```
Fase 1: Limpeza (baixo risco)
  → Remover duplicatas
  → Mover arquivos da raiz
  → Testar build

Fase 2: Organização de Hooks (médio risco)
  → Mover hooks para subpastas
  → Atualizar imports
  → Testar funcionalidades

Fase 3: Organização de Componentes (médio risco)
  → Criar pastas individuais
  → Mover CSS junto
  → Atualizar imports
  → Testar UI

Fase 4: Organização de Páginas (alto risco - fazer com cuidado)
  → Mover uma página por vez
  → Atualizar rotas e imports
  → Testar navegação
  → Verificar CSS

Fase 5: Otimizações (baixo risco após estrutura pronta)
  → Path aliases
  → Barrel exports
  → Constantes
```

#### 3. **Validações em Cada Etapa**
- ✅ **Build**: `npm run build` deve passar sem erros
- ✅ **TypeScript**: `tsc --noEmit` deve passar sem erros
- ✅ **Linter**: `npm run lint` deve passar sem erros
- ✅ **Runtime**: Testar funcionalidades críticas manualmente

#### 4. **Backup e Versionamento**
- ✅ Criar branch dedicada: `refactor/organization`
- ✅ Commits descritivos: `refactor: move hooks to seller subfolder`
- ✅ Tag antes de começar: `git tag before-refactor`
- ✅ Possibilidade de rollback a qualquer momento

---

## 🎯 CONVICÇÃO DE IMPLEMENTAÇÃO

### ✅ **SIM, TENHO CONVICÇÃO** - Mas com as seguintes condições:

#### **Por que tenho convicção:**
1. ✅ **Refatoração puramente estrutural** - Não altero lógica de código
2. ✅ **TypeScript ajuda** - Erros de import são detectados em compile-time
3. ✅ **Ferramentas modernas** - Vite/TypeScript mostram erros claramente
4. ✅ **Abordagem incremental** - Testo após cada mudança
5. ✅ **Rollback fácil** - Git permite voltar a qualquer momento

#### **Riscos identificados e mitigados:**

| Risco | Probabilidade | Mitigação |
|-------|---------------|-----------|
| Imports quebrados | Média | TypeScript detecta em compile-time |
| CSS não carregando | Média | Testar visualmente após cada movimento |
| Rotas quebradas | Baixa | Atualizar App.tsx com cuidado |
| Imports dinâmicos | Baixa | Identificados e serão atualizados |
| SVG imports | Baixa | Path aliases ou atualização manual |

#### **Plano de Contingência:**
1. Se algo quebrar → Rollback imediato do commit
2. Se TypeScript mostrar erro → Corrigir antes de continuar
3. Se build falhar → Não fazer commit, investigar primeiro
4. Se funcionalidade quebrar → Testar manualmente após cada fase

---

## 📋 CHECKLIST DE SEGURANÇA (ANTES DE CADA COMMIT)

- [ ] `npm run build` passa sem erros
- [ ] `tsc --noEmit` passa sem erros  
- [ ] `npm run lint` passa sem erros
- [ ] Imports atualizados corretamente
- [ ] CSS importado corretamente
- [ ] Rotas funcionando (se aplicável)
- [ ] Funcionalidade testada manualmente (se crítico)

---

## 🚨 PONTOS DE ATENÇÃO ESPECÍFICOS

### **Arquivos que requerem cuidado especial:**

1. **`src/utils/email/EmailService.ts`**
   - Tem imports dinâmicos
   - Verificar paths após mover

2. **`src/App.tsx`**
   - Central para rotas
   - Atualizar com muito cuidado
   - Testar todas as rotas após mudança

3. **Arquivos com imports de SVG**
   - `StoreSections.tsx`
   - `SellerDashboard.tsx`
   - Verificar se SVGs carregam após mover

4. **Arquivos com CSS**
   - Todos os arquivos que importam CSS
   - Garantir que CSS está na mesma pasta relativa

---

## 💡 RECOMENDAÇÃO FINAL

### **Implementação em 3 Etapas:**

#### **Etapa 1: Preparação (30 min)**
- Criar branch `refactor/organization`
- Fazer backup/tag
- Configurar path aliases (facilita tudo depois)

#### **Etapa 2: Refatoração Básica (2-3 horas)**
- Fases 1-7 do plano
- Uma mudança por commit
- Testar após cada commit

#### **Etapa 3: Otimizações (1-2 horas)**
- Fases 8-14 do plano
- Aplicar após estrutura básica pronta

### **Tempo Total Estimado: 4-6 horas**

---

## ✅ CONFIRMAÇÃO FINAL

**SIM, TENHO CONVICÇÃO DE IMPLEMENTAR SEM QUEBRAR**, porque:

1. ✅ Refatoração é **puramente estrutural** (não altera lógica)
2. ✅ **TypeScript detecta erros** antes de rodar
3. ✅ **Abordagem incremental** com testes após cada passo
4. ✅ **Rollback fácil** a qualquer momento
5. ✅ **Identifiquei todos os riscos** e tenho mitigação para cada um

**MAS**, preciso que você:
- ✅ Teste manualmente após cada fase crítica
- ✅ Me avise se algo quebrar para eu corrigir imediatamente
- ✅ Tenha paciência para fazer em etapas (não tudo de uma vez)

---

## 📋 RESUMO DO WORKFLOW (REGRAS OBRIGATÓRIAS)

### ⚠️ **REGRAS QUE DEVEM SER SEGUIDAS EM TODAS AS TASKS**

1. ✅ **Fazer alterações da task**
2. ✅ **Rodar testes de debug:**
   ```bash
   npm run build
   npx tsc --noEmit
   npm run lint
   ```
3. ✅ **Verificar se TODOS os testes passaram**
   - ❌ Se algum falhar → CORRIGIR → Voltar ao passo 1
   - ✅ Se todos passarem → Continuar
4. ✅ **Git add e commit:**
   ```bash
   git add .
   git commit -m "refactor: [descrição da task]"
   ```
5. ✅ **Ir para próxima task**

### 🚫 **NUNCA FAZER:**
- ❌ Commit sem rodar testes
- ❌ Commit se algum teste falhar
- ❌ Pular para próxima task sem commit
- ❌ Fazer múltiplas tasks em um único commit (exceto se forem muito pequenas e relacionadas)

### ✅ **SEMPRE FAZER:**
- ✅ Rodar todos os testes após cada task
- ✅ Commit apenas quando todos os testes passarem
- ✅ Mensagem de commit descritiva
- ✅ Teste manual quando a task afetar funcionalidades visíveis

---

**Status**: ✅ **PRONTO PARA IMPLEMENTAÇÃO** - Aguardando sua confirmação final

**Workflow definido**: ✅ Testes → Commit → Próxima Task


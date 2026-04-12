# Planejamento: Adição de Rodapé nas Páginas do Marketplace e Perfil do Consumidor

## 📋 Objetivo

Adicionar o rodapé existente da página inicial do marketplace em todas as páginas que atualmente não possuem, incluindo páginas do marketplace público e páginas do perfil do consumidor.

## 🔍 Análise Atual

### ✅ Páginas que JÁ possuem rodapé:
- **MarketplacePage** (`/` e `/marketplace`)
  - Localização: `src/pages/home/MarketplacePage.tsx`
  - Rodapé implementado nas linhas 308-463

### ❌ Páginas que NÃO possuem rodapé:

#### **Marketplace (Páginas Públicas):**
1. **ProductDetailsPage** - `/product/:id`
   - Arquivo: `src/pages/product/ProductDetailsPage.tsx`
   - Descrição: Página de detalhes do produto
   
2. **ExploreProductsPage** - `/explore/products`
   - Arquivo: `src/pages/product/ExploreProductsPage.tsx`
   - Descrição: Página para explorar todos os produtos
   
3. **ExploreStoresPage** - `/explore/stores`
   - Arquivo: `src/pages/store/ExploreStoresPage.tsx`
   - Descrição: Página para explorar todas as lojas
   
4. **StorePage** - `/store/:id`
   - Arquivo: `src/pages/store/StorePage.tsx`
   - Descrição: Página individual de uma loja

#### **Perfil do Consumidor (Páginas Protegidas):**
5. **UserProfile** - `/user/profile`
   - Arquivo: `src/pages/user/profile/UserProfile.tsx`
   - Descrição: Perfil do usuário

6. **UserPersonalData** - `/user/personal-data`
   - Arquivo: `src/pages/user/personal-data/UserPersonalData.tsx`
   - Descrição: Meus dados pessoais

7. **UserOrders** - `/user/orders`
   - Arquivo: `src/pages/user/orders/UserOrders.tsx`
   - Descrição: Lista de pedidos

8. **UserOrderDetail** - `/user/orders/:id`
   - Arquivo: `src/pages/user/orders/UserOrderDetail.tsx`
   - Descrição: Detalhes de um pedido específico

9. **UserAddresses** - `/user/addresses`
   - Arquivo: `src/pages/user/addresses/UserAddresses.tsx`
   - Descrição: Gerenciamento de endereços

10. **UserAddressForm** - `/user/addresses/new` e `/user/addresses/edit/:id`
    - Arquivo: `src/pages/user/addresses/UserAddressForm.tsx`
    - Descrição: Formulário de criação/edição de endereço

11. **UserSupport** - `/user/support`
    - Arquivo: `src/pages/user/support/UserSupport.tsx`
    - Descrição: Guia e ajuda (suporte)

12. **UserSupportTickets** - `/user/support/tickets`
    - Arquivo: `src/pages/user/support/UserSupportTickets.tsx`
    - Descrição: Lista de tickets de suporte

13. **UserNewTicket** - `/user/support/new`
    - Arquivo: `src/pages/user/support/UserNewTicket.tsx`
    - Descrição: Criação de novo ticket de suporte

14. **WishlistPage** - `/wishlist`
    - Arquivo: `src/pages/user/WishlistPage.tsx`
    - Descrição: Lista de desejos

### 📦 Estrutura de Layout

- **Páginas do Marketplace:** Usam `<Header />` diretamente no componente
- **Páginas do Perfil:** Usam `<UserLayout>` que já inclui `<Header />`
  - Arquivo: `src/components/layout/UserLayout/UserLayout.tsx`
  - Status: UserLayout **NÃO possui rodapé**

## 🎯 Estratégia de Implementação

### Opção 1: Criar Componente Footer Reutilizável (RECOMENDADO) ⭐

**Vantagens:**
- Reutilização de código
- Manutenção centralizada
- Consistência visual
- Fácil de atualizar em todas as páginas

**Passos:**
1. Extrair o rodapé da `MarketplacePage.tsx` para um componente `Footer.tsx`
2. Criar `src/components/layout/Footer/Footer.tsx`
3. Mover os modais (Termos de Uso e Política de Privacidade) para dentro do Footer ou criar componente separado
4. Adicionar o `<Footer />` em todas as páginas que não possuem
5. Atualizar `MarketplacePage.tsx` para usar o novo componente `<Footer />`
6. (Opcional) Adicionar `<Footer />` no `UserLayout.tsx` para aplicar automaticamente em todas as páginas do perfil

**Estrutura proposta:**
```
src/components/layout/Footer/
  ├── Footer.tsx
  ├── Footer.css (ou usar App.css existente)
  └── index.ts
```

### Opção 2: Adicionar Rodapé Diretamente no UserLayout

**Vantagens:**
- Aplica automaticamente em todas as páginas do perfil
- Menos modificações nos arquivos individuais

**Desvantagens:**
- Ainda precisa adicionar manualmente nas páginas do marketplace
- Rodapé duplicado se algumas páginas já tiverem

### Opção 3: Copiar Código do Rodapé em Cada Página

**Desvantagens:**
- Duplicação de código
- Difícil manutenção
- Risco de inconsistências

**❌ NÃO RECOMENDADO**

## 📝 Estrutura do Rodapé Atual

O rodapé na `MarketplacePage.tsx` inclui:

1. **Marca e Redes Sociais**
   - Logo "Modify"
   - Descrição: "Moda única com transparência"
   - Links: Instagram, TikTok, YouTube

2. **Colunas de Navegação:**
   - **Empresa:** Sobre Nós, Trabalhe Conosco
   - **Suporte:** FAQ, Contato
   - **Legal:** Termo de Uso (Usuário/Vendedor), Política de Privacidade, Política de Trocas
   - **Fale Conosco:** Email e WhatsApp

3. **Rodapé Inferior:**
   - Copyright
   - CNPJ
   - Endereço
   - Mensagem final

4. **Modais:**
   - Modal de Termos de Uso do Usuário
   - Modal de Termos de Uso do Vendedor
   - Modal de Política de Privacidade

## 🛠️ Plano de Implementação (Opção 1 - Componente Reutilizável)

### Fase 1: Criar Componente Footer
- [ ] Criar diretório `src/components/layout/Footer/`
- [ ] Criar `Footer.tsx` extraindo código da `MarketplacePage.tsx`
- [ ] Mover lógica dos modais para dentro do Footer
- [ ] Criar `index.ts` para exportação
- [ ] Verificar se estilos em `App.css` estão adequados ou criar `Footer.css`

### Fase 2: Atualizar MarketplacePage
- [ ] Substituir código do rodapé pelo componente `<Footer />`
- [ ] Remover estados e lógica relacionada aos modais (serão gerenciados pelo Footer)
- [ ] Testar funcionalidade

### Fase 3: Adicionar Rodapé nas Páginas do Marketplace
- [ ] **ProductDetailsPage** - Adicionar `<Footer />` antes do fechamento do componente
- [ ] **ExploreProductsPage** - Adicionar `<Footer />` antes do fechamento do componente
- [ ] **ExploreStoresPage** - Adicionar `<Footer />` antes do fechamento do componente
- [ ] **StorePage** - Adicionar `<Footer />` antes do fechamento do componente

### Fase 4: Adicionar Rodapé nas Páginas do Perfil (Opção A: Via UserLayout)
- [ ] Adicionar `<Footer />` no `UserLayout.tsx` após `<main>`
- [ ] Testar todas as páginas do perfil para garantir que o rodapé aparece corretamente

### Fase 4: Adicionar Rodapé nas Páginas do Perfil (Opção B: Individualmente)
- [ ] Verificar se todas as páginas usam `UserLayout`
- [ ] Se sim, adicionar no `UserLayout` (mais eficiente)
- [ ] Se não, adicionar individualmente em cada página:
  - [ ] UserProfile
  - [ ] UserPersonalData
  - [ ] UserOrders
  - [ ] UserOrderDetail
  - [ ] UserAddresses
  - [ ] UserAddressForm
  - [ ] UserSupport
  - [ ] UserSupportTickets
  - [ ] UserNewTicket
  - [ ] WishlistPage

### Fase 5: Testes e Ajustes
- [ ] Testar rodapé em todas as páginas
- [ ] Verificar responsividade em mobile
- [ ] Testar modais de Termos de Uso e Política de Privacidade
- [ ] Verificar se links funcionam corretamente
- [ ] Validar acessibilidade (ARIA labels)

## 🎨 Considerações de Design

### Estilos Existentes
O rodapé usa classes CSS definidas em `src/app/App.css`:
- `.footer`
- `.footer-top-line`
- `.footer-content`
- `.footer-brand`
- `.footer-social-links`
- `.footer-links-group`
- `.footer-column`
- `.footer-bottom`
- `.footer-copyright`

### Responsividade
- Verificar breakpoints em `App.css` (linhas 1146-1516)
- Garantir que o rodapé seja responsivo em todas as páginas

## 📁 Estrutura de Arquivos

```
src/
├── components/
│   └── layout/
│       ├── Header/
│       ├── Footer/          ← NOVO
│       │   ├── Footer.tsx
│       │   ├── Footer.css   (opcional)
│       │   └── index.ts
│       └── UserLayout/
├── pages/
│   ├── home/
│   │   └── MarketplacePage.tsx  ← ATUALIZAR
│   ├── product/
│   │   ├── ProductDetailsPage.tsx  ← ADICIONAR
│   │   └── ExploreProductsPage.tsx ← ADICIONAR
│   ├── store/
│   │   ├── StorePage.tsx          ← ADICIONAR
│   │   └── ExploreStoresPage.tsx  ← ADICIONAR
│   └── user/
│       ├── profile/UserProfile.tsx           ← ADICIONAR (ou via UserLayout)
│       ├── personal-data/UserPersonalData.tsx ← ADICIONAR (ou via UserLayout)
│       ├── orders/UserOrders.tsx             ← ADICIONAR (ou via UserLayout)
│       ├── orders/UserOrderDetail.tsx        ← ADICIONAR (ou via UserLayout)
│       ├── addresses/UserAddresses.tsx       ← ADICIONAR (ou via UserLayout)
│       ├── addresses/UserAddressForm.tsx     ← ADICIONAR (ou via UserLayout)
│       ├── support/UserSupport.tsx           ← ADICIONAR (ou via UserLayout)
│       ├── support/UserSupportTickets.tsx    ← ADICIONAR (ou via UserLayout)
│       ├── support/UserNewTicket.tsx         ← ADICIONAR (ou via UserLayout)
│       └── WishlistPage.tsx                  ← ADICIONAR (ou via UserLayout)
```

## ✅ Checklist de Verificação

### Após Implementação:
- [ ] Rodapé visível em todas as páginas listadas
- [ ] Modais de Termos e Política funcionando
- [ ] Links de redes sociais funcionando
- [ ] Links internos (Sobre Nós, etc.) funcionando
- [ ] Rodapé responsivo em mobile
- [ ] Estilos consistentes entre todas as páginas
- [ ] Sem duplicação de código
- [ ] Footer componentizado e reutilizável
- [ ] MarketplacePage atualizada para usar novo componente

## 🔗 Referências

- **Arquivo do rodapé atual:** `src/pages/home/MarketplacePage.tsx` (linhas 308-463)
- **Estilos:** `src/app/App.css` (linhas 989-1516)
- **Rotas públicas:** `src/app/routes/public.routes.tsx`
- **Rotas do usuário:** `src/app/routes/user.routes.tsx`
- **UserLayout:** `src/components/layout/UserLayout/UserLayout.tsx`

## 📝 Notas Adicionais

1. **Modais:** Os modais de Termos de Uso e Política de Privacidade podem ser mantidos dentro do Footer ou extraídos para componente separado, dependendo da complexidade.

2. **Estados:** Os estados dos modais (`showUserTermsModal`, `showSellerTermsModal`, `showPrivacyModal`) e o conteúdo (`userTermsContent`, `sellerTermsContent`, `privacyContent`) precisarão ser gerenciados dentro do componente Footer.

3. **Carregamento de Conteúdo:** Os arquivos `.md` (termos e política) são carregados via `fetch` na `MarketplacePage`. Essa lógica precisará ser movida para o Footer.

4. **ROUTES:** O Footer usa `ROUTES.SOBRE` para alguns links. Garantir que a constante esteja importada.

## 🚀 Passo a Passo Detalhado de Implementação

### **PASSO 1: Criar Estrutura do Componente Footer**

1. **Criar diretório:**
   ```bash
   mkdir src/components/layout/Footer
   ```

2. **Criar arquivo `Footer.tsx`:**
   - Abrir `src/pages/home/MarketplacePage.tsx`
   - Copiar código do rodapé (linhas 308-463) e modais (linhas 465-814)
   - Criar novo arquivo `src/components/layout/Footer/Footer.tsx`
   - Extrair todo o código do rodapé e modais para o novo componente
   - Importar dependências necessárias:
     - `React, { useState, useEffect }`
     - `ROUTES` de `@constants/routes`
   - Mover estados dos modais para dentro do Footer:
     - `showUserTermsModal`
     - `showSellerTermsModal`
     - `showPrivacyModal`
     - `userTermsContent`
     - `sellerTermsContent`
     - `privacyContent`
   - Mover lógica de `useEffect` para carregar arquivos `.md`

3. **Criar arquivo `index.ts`:**
   - Criar `src/components/layout/Footer/index.ts`
   - Exportar: `export { Footer } from './Footer'`

### **PASSO 2: Atualizar MarketplacePage para Usar o Footer Componentizado**

1. **Importar Footer:**
   - Adicionar: `import { Footer } from '@components/layout/Footer'`

2. **Remover código do rodapé:**
   - Deletar código HTML do rodapé (linhas 308-463)
   - Deletar código dos modais (linhas 465-814)

3. **Remover estados dos modais:**
   - Remover: `showUserTermsModal`, `showSellerTermsModal`, `showPrivacyModal`
   - Remover: `userTermsContent`, `sellerTermsContent`, `privacyContent`
   - Remover `useEffect` que carrega os arquivos `.md`

4. **Adicionar componente Footer:**
   - Substituir rodapé antigo por: `<Footer />`
   - Garantir que está no final do componente, antes do fechamento da `</div>`

5. **Testar:**
   - Verificar se página carrega sem erros
   - Testar modais de Termos e Política
   - Validar visual do rodapé

### **PASSO 3: Adicionar Footer nas Páginas do Marketplace**

Para cada página abaixo, seguir o mesmo padrão:

#### **3.1 ProductDetailsPage** (`src/pages/product/ProductDetailsPage.tsx`)
- [ ] Adicionar import: `import { Footer } from '@components/layout/Footer'`
- [ ] Localizar fechamento do componente (antes do `</div>` final)
- [ ] Adicionar `<Footer />` antes do fechamento
- [ ] Testar página

#### **3.2 ExploreProductsPage** (`src/pages/product/ExploreProductsPage.tsx`)
- [ ] Adicionar import: `import { Footer } from '@components/layout/Footer'`
- [ ] Localizar fechamento do componente (linha ~65, antes do `</div>` final)
- [ ] Adicionar `<Footer />` antes do fechamento
- [ ] Testar página

#### **3.3 ExploreStoresPage** (`src/pages/store/ExploreStoresPage.tsx`)
- [ ] Adicionar import: `import { Footer } from '@components/layout/Footer'`
- [ ] Localizar fechamento do componente (antes do `</div>` final)
- [ ] Adicionar `<Footer />` antes do fechamento
- [ ] Testar página

#### **3.4 StorePage** (`src/pages/store/StorePage.tsx`)
- [ ] Adicionar import: `import { Footer } from '@components/layout/Footer'`
- [ ] Localizar fechamento do componente (antes do `</div>` final)
- [ ] Adicionar `<Footer />` antes do fechamento
- [ ] Testar página

### **PASSO 4: Adicionar Footer no UserLayout (Recomendado - Mais Eficiente)**

**⚠️ ATENÇÃO:** Esta é a opção mais eficiente, pois adiciona o rodapé automaticamente em todas as páginas do perfil do consumidor, incluindo:
- UserProfile
- UserPersonalData
- UserOrders
- UserOrderDetail
- UserAddresses
- UserAddressForm
- UserSupport
- UserSupportTickets
- UserNewTicket
- **WishlistPage** (já usa UserLayout)

1. **Abrir UserLayout:**
   - Arquivo: `src/components/layout/UserLayout/UserLayout.tsx`

2. **Adicionar import:**
   - Adicionar: `import { Footer } from '../Footer'`

3. **Adicionar Footer após main:**
   ```tsx
   return (
     <div className="user-layout">
       <Header />
       <main className="user-layout-content">
         {children}
       </main>
       <Footer />
     </div>
   );
   ```

4. **Testar todas as páginas do perfil:**
   - [ ] `/user/profile` - UserProfile
   - [ ] `/user/personal-data` - UserPersonalData
   - [ ] `/user/orders` - UserOrders
   - [ ] `/user/orders/:id` - UserOrderDetail
   - [ ] `/user/addresses` - UserAddresses
   - [ ] `/user/addresses/new` - UserAddressForm
   - [ ] `/user/addresses/edit/:id` - UserAddressForm
   - [ ] `/user/support` - UserSupport
   - [ ] `/user/support/tickets` - UserSupportTickets
   - [ ] `/user/support/new` - UserNewTicket
   - [ ] `/wishlist` - **WishlistPage** ✅

### **PASSO 5: Verificação e Testes**

#### **5.1 Verificação Visual:**
- [ ] Rodapé aparece em todas as 15 páginas (1 original + 4 marketplace + 10 perfil)
- [ ] Rodapé está posicionado corretamente (no final da página)
- [ ] Estilos consistentes em todas as páginas
- [ ] Rodapé não sobrepõe conteúdo

#### **5.2 Funcionalidades:**
- [ ] Modais de Termos de Uso do Usuário funcionam
- [ ] Modais de Termos de Uso do Vendedor funcionam
- [ ] Modal de Política de Privacidade funciona
- [ ] Links de redes sociais abrem em nova aba
- [ ] Link "Sobre Nós" funciona (se implementado)
- [ ] Links de email e WhatsApp funcionam

#### **5.3 Responsividade:**
- [ ] Rodapé responsivo em desktop (1920px, 1366px, 1024px)
- [ ] Rodapé responsivo em tablet (768px)
- [ ] Rodapé responsivo em mobile (375px, 414px)
- [ ] Colunas se reorganizam corretamente no mobile
- [ ] Textos legíveis em todas as resoluções

#### **5.4 Acessibilidade:**
- [ ] ARIA labels presentes no rodapé
- [ ] Links com `aria-label` descritivos
- [ ] Modais acessíveis via teclado (Tab, Escape)
- [ ] Contraste de cores adequado

#### **5.5 Testes de Navegação:**
- [ ] Rodapé visível após scroll em páginas longas
- [ ] Rodapé não afeta scroll suave
- [ ] Modais não quebram layout da página

### **PASSO 6: Refatoração e Limpeza**

1. **Verificar código duplicado:**
   - [ ] Nenhum código do rodapé duplicado
   - [ ] Todas as páginas usam o componente `<Footer />`

2. **Atualizar exportações:**
   - [ ] Verificar se `src/components/layout/index.ts` existe
   - [ ] Se sim, adicionar: `export { Footer } from './Footer'`

3. **Revisar imports:**
   - [ ] Todos os imports do Footer estão corretos
   - [ ] Imports usando alias `@components/layout/Footer` ou caminhos relativos corretos

### **PASSO 7: Documentação e Finalização**

1. **Atualizar documentação:**
   - [ ] Comentar código complexo no Footer
   - [ ] Documentar props se houver (caso futuro)

2. **Commits:**
   - [ ] Commit: "feat: criar componente Footer reutilizável"
   - [ ] Commit: "feat: adicionar Footer nas páginas do marketplace"
   - [ ] Commit: "feat: adicionar Footer no UserLayout para páginas do perfil"
   - [ ] Commit: "test: validar Footer em todas as páginas"

3. **Validação Final:**
   - [ ] Todas as 15 páginas verificadas manualmente
   - [ ] Sem erros no console
   - [ ] Sem warnings do React
   - [ ] Performance não afetada

## 📋 Resumo das Páginas que Receberão o Footer

### Total: 15 páginas

**Já possui (1):**
- ✅ MarketplacePage (`/` e `/marketplace`)

**Receberá Footer (14):**

**Marketplace (4 páginas):**
1. ProductDetailsPage - `/product/:id`
2. ExploreProductsPage - `/explore/products`
3. ExploreStoresPage - `/explore/stores`
4. StorePage - `/store/:id`

**Perfil do Consumidor (10 páginas - via UserLayout):**
5. UserProfile - `/user/profile`
6. UserPersonalData - `/user/personal-data`
7. UserOrders - `/user/orders`
8. UserOrderDetail - `/user/orders/:id`
9. UserAddresses - `/user/addresses`
10. UserAddressForm - `/user/addresses/new` e `/user/addresses/edit/:id`
11. UserSupport - `/user/support`
12. UserSupportTickets - `/user/support/tickets`
13. UserNewTicket - `/user/support/new`
14. **WishlistPage - `/wishlist`** ✅

## 🚀 Ordem de Execução Recomendada

1. ✅ **PASSO 1** - Criar componente Footer (extrair de MarketplacePage)
2. ✅ **PASSO 2** - Atualizar MarketplacePage para usar Footer
3. ✅ **PASSO 3** - Adicionar Footer nas 4 páginas do marketplace
4. ✅ **PASSO 4** - Adicionar Footer no UserLayout (aplica em 10 páginas)
5. ✅ **PASSO 5** - Testes completos
6. ✅ **PASSO 6** - Refatoração e limpeza
7. ✅ **PASSO 7** - Documentação e finalização

**Tempo estimado:** 2-3 horas de desenvolvimento + 1 hora de testes

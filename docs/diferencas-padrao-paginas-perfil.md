# Diferenças de Padrão entre as Páginas do Perfil do Usuário

Este documento lista todas as diferenças de padrão identificadas entre as páginas do perfil do usuário, além do background que já foi padronizado.

---

## 📊 Resumo das Diferenças

### ✅ JÁ PADRONIZADAS
- ✅ **Background:** Todas usam `#f7fafc` (cinza claro Tailwind)
- ✅ **Padding:** Todas usam `24px`
- ✅ **Max-width:** Todas usam `1200px`
- ✅ **Margin:** Todas usam `0 auto`
- ✅ **Font-family:** Todas usam `'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif`
- ✅ **Título (h1):** Todas usam `28px`, `font-weight 700`, `margin 0 0 32px 0` (exceto WishlistPage)

---

## 🔍 DIFERENÇAS IDENTIFICADAS

### 1. **Estrutura do Título e Elementos Antes/Depois**

#### 1.1 Subtítulos
- **Com subtítulo:**
  - `UserSupport` - `<p className="support-subtitle">`
  - `UserSupportTickets` - `<p className="tickets-subtitle">`
- **Sem subtítulo:** Todas as outras 8 páginas

#### 1.2 Page Header (com botão de voltar)
- **Com page-header:**
  - `UserAddressForm` - Única página com `<div className="page-header">` contendo botão "Voltar" + título
- **Sem page-header:** Todas as outras 9 páginas

#### 1.3 Título dentro de container especial
- **WishlistPage:** Título dentro de `.wishlist-header` (estrutura diferente)

---

### 2. **Floating Action Button (FAB)**

#### Páginas COM FAB:
- `UserAddresses` - Botão flutuante para adicionar endereço
- `UserSupport` - Botão flutuante para criar novo ticket
- `UserSupportTickets` - Botão flutuante para criar novo ticket

#### Páginas SEM FAB:
- `UserProfile`
- `UserOrders`
- `UserOrderDetail`
- `UserAddressForm`
- `UserPersonalData`
- `UserNewTicket`
- `WishlistPage`

**Padrão FAB:**
- Posição: `fixed`, `bottom: 32px`, `right: 32px`
- Tamanho: `56px x 56px` (desktop), `48px x 48px` (mobile)
- Background: `#e6a57e`
- Z-index: `100`

---

### 3. **Page Actions (Botões de Ação no Topo)**

#### Páginas COM page-actions:
- `UserAddresses` - Botão "Adicionar Endereço" após o título

#### Páginas SEM page-actions:
- Todas as outras 9 páginas

**Estrutura:**
```css
.page-actions {
  margin-bottom: 32px;
}
```

---

### 4. **Seções de Conteúdo (Section Headers)**

#### 4.1 Section Header com justify-content: space-between
- `UserProfile` - `.section-header` com `justify-content: space-between` (título + botão "Ver Todos")
- `UserSupport` - `.section-header-row` com `justify-content: space-between`

#### 4.2 Section Header com justify-content: flex-start
- `UserPersonalData` - `.section-header` com `justify-content: flex-start` (título + ícone)

**Diferença:** UserProfile e UserSupport usam space-between para alinhar botões à direita, enquanto UserPersonalData usa flex-start para alinhar ícone + título à esquerda.

---

### 5. **Estados (Loading, Empty, Error)**

#### 5.1 Loading State
**Todas as páginas têm**, mas com pequenas diferenças:

- **Padding do texto:**
  - `UserProfile`: `padding: 40px 20px` (container)
  - `UserOrders`: `min-height: 400px`
  - `UserOrderDetail`: `min-height: 400px`
  - `UserAddresses`: `min-height: 400px`
  - `UserPersonalData`: `min-height: 400px`
  - `UserSupport`: `padding: 40px 20px`
  - `UserSupportTickets`: `padding: 40px 20px`

- **Tamanho do spinner:** Todas usam `40px x 40px` ✅

#### 5.2 Empty State
**Diferenças no padding e estrutura:**

- **UserProfile:** `padding: 40px 20px`, texto simples
- **UserOrders:** `padding: 60px 20px`, texto simples
- **UserOrderDetail:** `padding: 40px 20px`, texto simples
- **UserAddresses:** `padding: 40px 20px`, com ícone + título + botão
- **UserSupport:** `padding: 40px 20px`, texto + botão
- **UserSupportTickets:** `padding: 60px 20px`, texto + botão

**Estrutura diferente:**
- `UserAddresses` tem estrutura mais completa: ícone, h2, parágrafo, botão
- Outras páginas têm apenas parágrafo ou parágrafo + botão

#### 5.3 Error State
- **UserOrders:** Tem `.error-state` específico
- **UserOrderDetail:** Tem `.error-state` específico
- **Outras páginas:** Não têm estado de erro específico (ou usam mensagem inline)

---

### 6. **Cards e Containers Internos**

#### 6.1 Formulários em Cards Brancos
- **UserPersonalData:** `.personal-data-form` com `padding: 40px`
- **UserAddressForm:** `.address-form` com `padding: 32px`
- **UserNewTicket:** `.new-ticket-form` com `padding: 32px`

**Diferença:** UserPersonalData tem padding maior (40px vs 32px)

#### 6.2 Cards de Informação
- **UserOrderDetail:** `.order-info-card` com `padding: 24px`
- **UserPersonalData:** `.account-actions-section` com `padding: 32px`

---

### 7. **Text-align**

#### Páginas com text-align específico:
- **UserPersonalData:** `text-align: left` no container principal

#### Páginas sem text-align:
- Todas as outras 9 páginas (herdam padrão)

---

### 8. **Estrutura Especial do WishlistPage**

#### Diferenças:
- **Container interno:** Usa `.wishlist-container` dentro de `.wishlist-page`
- **Título maior:** `2.5rem` (40px) vs `28px` das outras
- **Font-weight diferente:** `800` vs `700` das outras
- **Sem font-family definida** no container principal
- **Estrutura de header:** Título dentro de `.wishlist-header` com toggle

---

### 9. **Barra de Busca**

#### Páginas COM busca:
- `UserSupport` - `.search-section` com `.search-bar`
- `UserSupportTickets` - `.search-section` com `.search-bar`

#### Páginas SEM busca:
- Todas as outras 8 páginas

---

### 10. **Filtros e Tabs**

#### Páginas COM filtros:
- `UserOrders` - Select de filtro por status
- `UserSupportTickets` - Tabs de filtro (Todos, Aberto, etc)

#### Páginas SEM filtros:
- Todas as outras 8 páginas

---

### 11. **Seções Especiais**

#### 11.1 FAQ Expansível
- **UserSupport:** Única página com FAQ expansível (categorias e perguntas)

#### 11.2 Resumo/Estatísticas
- **UserSupportTickets:** Única página com `.tickets-summary` (estatísticas de tickets)

#### 11.3 Toggle de Visualização
- **WishlistPage:** Única página com toggle (Produtos/Lojas)

---

### 12. **Botões de Ação**

#### 12.1 Botões Primários
Todas as páginas têm botões primários, mas com pequenas variações:
- **Cor:** Todas usam `#e6a57e` ✅
- **Padding:** Maioria usa `12px 24px` ou `14px 32px`
- **Font-size:** Maioria usa `14px` ou `16px`

#### 12.2 Botões Secundários
- **UserAddressForm:** `.btn-cancel` e `.btn-submit`
- **UserPersonalData:** `.btn-home`, `.btn-logout`, `.btn-delete-account`
- **UserSupport/UserSupportTickets:** `.btn-view-all`, `.btn-primary`

---

## 📋 Tabela Comparativa de Diferenças

| Característica | UserProfile | UserOrders | UserOrderDetail | UserAddresses | UserAddressForm | UserPersonalData | UserSupport | UserSupportTickets | UserNewTicket | WishlistPage |
|----------------|-------------|------------|-----------------|---------------|-----------------|------------------|-------------|-------------------|--------------|--------------|
| **Subtítulo** | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ | ✅ | ❌ | ❌ |
| **Page Header** | ❌ | ❌ | ❌ | ❌ | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ |
| **FAB** | ❌ | ❌ | ❌ | ✅ | ❌ | ❌ | ✅ | ✅ | ❌ | ❌ |
| **Page Actions** | ❌ | ❌ | ❌ | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| **Busca** | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ | ✅ | ❌ | ❌ |
| **Filtros** | ❌ | ✅ (select) | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ (tabs) | ❌ | ❌ |
| **Text-align: left** | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ | ❌ | ❌ | ❌ | ❌ |
| **Container Interno** | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ |
| **Título 40px** | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ |

---

## 🎯 Recomendações para Padronização

### Prioridade Alta

1. **WishlistPage - Título**
   - Ajustar de `40px` para `28px`
   - Ajustar `font-weight` de `800` para `700`
   - Adicionar `font-family` no container principal

2. **Empty State - Padding**
   - Padronizar padding: `40px 20px` ou `60px 20px`?
   - Decidir estrutura: apenas texto ou ícone + título + botão?

3. **Loading State - Padding**
   - Padronizar: usar `min-height: 400px` ou `padding: 40px 20px`?

### Prioridade Média

4. **Formulários - Padding**
   - Padronizar padding dos cards de formulário: `32px` ou `40px`?

5. **Section Headers**
   - Documentar quando usar `space-between` vs `flex-start`
   - Ou padronizar para um padrão único

6. **Text-align**
   - Remover `text-align: left` de UserPersonalData ou adicionar nas outras?

### Prioridade Baixa

7. **FAB**
   - Documentar quando usar FAB (páginas de criação/adição)
   - Considerar componente reutilizável

8. **Subtítulos**
   - Documentar quando usar subtítulo
   - Ou criar componente reutilizável

9. **Page Actions**
   - Documentar quando usar page-actions vs FAB

---

## 📝 Notas Finais

A maioria das diferenças são **intencionais e funcionais** (como FAB em páginas de criação, busca em páginas de suporte, etc). As principais inconsistências que podem ser padronizadas são:

1. **WishlistPage** - Título diferente
2. **Estados (Loading/Empty)** - Padding inconsistente
3. **Formulários** - Padding diferente
4. **Text-align** - Apenas UserPersonalData tem

As outras diferenças (FAB, busca, filtros, etc) são características funcionais específicas de cada página e devem ser mantidas.

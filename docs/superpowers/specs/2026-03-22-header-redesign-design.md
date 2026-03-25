# Header Redesign — Design Spec
**Data:** 2026-03-22
**Status:** Aprovado
**Branch:** headerclaude

---

## Contexto e Problemas Resolvidos

O header atual (`src/components/layout/Header/Header.tsx`) é uma barra única. Os problemas que este redesign resolve:

| Problema | Solução |
|---|---|
| Busca escondida atrás de ícone | Barra de busca sempre visível na linha principal |
| Nav de categorias oculta em mobile/tablet | Drawer mobile recebe nav; chips para fase 2 |
| Hierarquia visual confusa | 3 níveis com responsabilidade clara cada um |
| CTA "Vender" invisível no mobile | Vender no drawer mobile; visível no desktop deslogado |
| Header sem identidade fashion | Promo bar peach, tipografia forte, cor da marca nos detalhes |

---

## Visão Geral — 3 Níveis

```
┌──────────────────────────────────────────────────────────────────┐
│ NÍVEL 1 · PROMO BAR · altura ~36px · fundo #e6a57e · NÃO sticky │
├──────────────────────────────────────────────────────────────────┤
│ NÍVEL 2 · LINHA PRINCIPAL · padding 12px 24px                    │
│  [MODIFY]  [  Buscar por peça, marca ou estilo...  🔍]  [CTAs]   │
├──────────────────────────────────────────────────────────────────┤
│ NÍVEL 3 · NAVBAR · altura 44px                                   │
│  FEMININO  MASCULINO  CATEGORIAS ▾  MARCAS ▾  ESTILOS ▾  ...    │
│  ↑ STICKY junto com nível 2 após promo bar sair da viewport      │
└──────────────────────────────────────────────────────────────────┘
```

**Wrapper geral:**
- `background: #ffffff`
- `border-bottom: 1px solid #f0f0f0` (apenas abaixo do nível 3)
- `z-index: 10000` (mantém o valor atual)
- Os níveis 2+3 têm `position: sticky; top: 0` — o nível 1 fica fora do sticky wrapper

---

## Nível 1 — Barra de Promoções

### Layout
- `display: flex; align-items: center; justify-content: center`
- `padding: 0 20px`
- `height: 36px` (fixo — não cresce com conteúdo)
- `background: #e6a57e`
- `overflow: hidden` (garante que não vaze em telas pequenas)

### Tipografia
- `font-size: 11.5px`
- `font-weight: 600`
- `color: #ffffff`
- `letter-spacing: 0.3px`
- `white-space: nowrap`

### Estrutura dos itens
Três itens em linha, separados por divisores verticais:

```
[ícone SVG 13×13]  Texto do item
```

- **Ícones:** react-icons/fi — `FiTruck`, `FiStar`, `FiZap` — tamanho `13px`, cor `rgba(255,255,255,0.9)`
- **Padding de cada item:** `0 18px`
- **Separador:** `width: 1px; height: 12px; background: rgba(255,255,255,0.4)` — não é caractere `|`

### Textos dos 3 itens (pt-BR, sem emojis)
1. `Frete grátis acima de R$200`
2. `Nova coleção chegou`
3. `Até 50% OFF`

### Comportamento no scroll
- **Não é sticky** — some normalmente ao rolar
- O usuário que rola perde a promo bar; o sticky começa nos níveis 2+3

---

## Nível 2 — Linha Principal

### Layout do container
- `display: flex; align-items: center`
- `padding: 12px 24px`
- `gap: 16px`
- `background: #ffffff`
- `border-bottom: 1px solid #f2f2f2` (separa visualmente da navbar)
- **Height resultante:** ~64px (logo 28px + padding 12px × 2 = 52px mínimo; pode crescer)

### 2.1 — Logo

- **Componente:** `<Link to="/" onClick={handleLogoClick}>`
- **Conteúdo:** `<img src={modifyLogo} alt="MODIFY" />` com fallback `<span>MODIFY</span>`
- **Tamanho da imagem:** `max-width: 110px; height: auto; display: block; object-fit: contain`
- **Fallback texto:** `font-size: 16px; font-weight: 900; letter-spacing: 2px; color: #1a1a1a`
- **flex-shrink: 0** — nunca comprime
- **Hover:** `opacity: 0.75; transition: opacity 0.2s`

### 2.2 — Barra de Busca

#### Container (a pill)
```css
flex: 1;
max-width: 520px;
height: 40px;
border-radius: 22px;
background: #f4f4f2;
border: 1.5px solid transparent;
display: flex;
align-items: center;
padding: 0 8px 0 18px;   /* direita menor para acomodar o ícone */
gap: 0;
cursor: text;
transition: border-color 0.2s ease;
```

#### Estado repouso
- Borda: `transparent` (invisível — apenas o fundo `#f4f4f2` diferencia do branco)

#### Estado hover
- Borda: `1.5px solid #e8e8e5`

#### Estado focus-within (usuário clicou e está digitando)
- Borda: `1.5px solid #e0e0e0`
- Background mantém `#f4f4f2`
- Sem `outline` externo

#### Placeholder
- Texto: `Buscar por peça, marca ou estilo...`
- `font-size: 13px; color: #c0c0bc; font-weight: 400`
- O `<input>` real que substitui este placeholder usa: `background: transparent; border: none; outline: none; flex: 1; font-size: 13px; color: #1a1a1a`

#### Ícone de busca (à direita)
- **Ícone:** `FiSearch` do react-icons/fi
- **Tamanho:** `20px × 20px`
- **Cor:** `#e6a57e` (peach — único ponto de cor na barra)
- **Sem fundo, sem borda, sem container** — lupa solta (V1)
- **Padding do botão:** `8px` (área de toque mínima de 36px)
- **Cursor:** `pointer`
- **Hover:** `color: #d4936a` (peach escurecido) — transição 0.15s
- **Ação:** submete a busca (navega para `/marketplace?search=...`)
- **Enter no input:** também submete

### 2.3 — Separador flex
- `flex: 1` entre a busca e os CTAs — empurra os CTAs para a direita

### 2.4 — CTAs da Direita

#### Ícone-botão base (aplicado a Favoritos, Carrinho, Avisos, Entrar)
```css
display: flex;
flex-direction: column;
align-items: center;
justify-content: center;
gap: 3px;
width: 48px;
height: 48px;
border-radius: 10px;
background: transparent;
border: none;
cursor: pointer;
position: relative;
color: #1a1a1a;
transition: background 0.15s ease;
```
- **Hover:** `background: #f5f5f3`
- **Ícone:** `20px × 20px`
- **Label:** `font-size: 8.5px; font-weight: 600; color: #888; line-height: 1; white-space: nowrap`

#### Badge (contador)
```css
position: absolute;
top: 5px;
right: 6px;
min-width: 16px;
height: 16px;
border-radius: 8px;
font-size: 8px;
font-weight: 800;
display: flex;
align-items: center;
justify-content: center;
border: 1.5px solid #ffffff;
padding: 0 3px;
line-height: 1;
```
- **Badge escuro** (Avisos/notificações): `background: #1a1a1a; color: #fff`
- **Badge peach** (Favoritos, Carrinho): `background: #e6a57e; color: #fff`
- Badge só aparece quando `count > 0`
- Máximo exibido: `99` (acima disso mostra `99+`)

#### Divider entre ícones e botão Vender / chip de perfil
```css
width: 1px;
height: 24px;
background: #ebebeb;
margin: 0 6px;
flex-shrink: 0;
```

---

### Estados dos CTAs por tipo de usuário

#### A) Visitante (não logado)

Ordem da esquerda para a direita:
```
[Favoritos]  [Carrinho]  [Entrar]  │  [Vender]
```

| Elemento | Ícone | Label | Comportamento ao clicar |
|---|---|---|---|
| Favoritos | `FiHeart` 20px | "Favoritos" | Abre `LoginModal` com redirect para `/wishlist` |
| Carrinho | `FiShoppingBag` 20px | "Carrinho" | Abre o drawer de carrinho (`setIsCartOpen(true)`) |
| Entrar | `FiUser` 20px | "Entrar" | Abre `LoginModal` sem redirect |
| Divider | — | — | — |
| Vender | `FiStore` 15px + texto | — | Navega para `ROUTES.SELLER_SIGNUP` |

**Botão Vender:**
```css
display: flex;
align-items: center;
gap: 7px;
background: #e6a57e;
color: #ffffff;
font-size: 12px;
font-weight: 700;
letter-spacing: 0.2px;
padding: 9px 18px;
border-radius: 22px;
border: none;
cursor: pointer;
white-space: nowrap;
flex-shrink: 0;
transition: background 0.15s ease;
```
- **Hover:** `background: #d4936a`

---

#### B) Comprador logado

Ordem da esquerda para a direita:
```
[Avisos]  [Favoritos]  [Carrinho]  │  [chip de perfil]
```

| Elemento | Ícone | Label | Badge | Comportamento |
|---|---|---|---|---|
| Avisos | `FiBell` 20px | "Avisos" | escuro — conta de notificações | Futura funcionalidade (botão existe, sem ação por ora) |
| Favoritos | `FiHeart` 20px (outline sem itens) ou preenchido peach com itens | "Favoritos" | peach — `wishlistCount` | Navega para `/wishlist` |
| Carrinho | `FiShoppingBag` 20px | "Carrinho" | peach — `totalItems` | `setIsCartOpen(true)` |
| Divider | — | — | — | — |
| Chip de perfil | — | — | — | Abre dropdown de perfil |

**Favoritos com itens:** ícone muda de `FiHeart` (outline) para `FiHeart` com `fill="#e6a57e" stroke="#e6a57e"` quando `wishlistCount > 0`. A label também fica `color: #e6a57e`.

**Chip de perfil:**
```css
display: flex;
align-items: center;
gap: 7px;
padding: 6px 10px 6px 6px;
border-radius: 22px;
border: 1.5px solid #e8e8e8;
background: #ffffff;
cursor: pointer;
flex-shrink: 0;
transition: border-color 0.15s ease, background 0.15s ease;
```
- **Hover:** `border-color: #cccccc; background: #fafafa`

**Avatar do comprador (dentro do chip):**
```css
width: 28px;
height: 28px;
border-radius: 50%;
background: #e6a57e;
display: flex;
align-items: center;
justify-content: center;
font-size: 11px;
font-weight: 800;
color: #ffffff;
flex-shrink: 0;
```
- Conteúdo: primeira letra do `first_name` em maiúsculo

**Nome no chip:**
- `font-size: 12px; font-weight: 600; color: #1a1a1a`
- Exibe `first_name` apenas (não sobrenome)
- `max-width: 80px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap`

**Chevron no chip:**
- `FiChevronDown` 13px, `color: #bbbbbb`
- Rotaciona 180° quando dropdown está aberto: `transform: rotate(180deg); transition: transform 0.2s`

**Sem botão Vender** neste estado.

---

#### C) Vendedor logado

Idêntico ao comprador logado, com **uma única diferença** no avatar:

**Avatar do vendedor:**
```css
width: 28px;
height: 28px;
border-radius: 50%;
background: #1a1a1a;   /* escuro, diferente do peach do comprador */
display: flex;
align-items: center;
justify-content: center;
flex-shrink: 0;
```
- Conteúdo: `FiHome` 14px, `color: #ffffff`
- **Sem botão Vender** neste estado

O nome no chip exibe `brand_name` da loja (buscado do perfil de vendedor) em vez do nome pessoal. Se `brand_name` for nulo, usa `first_name`.

---

### Dropdown de perfil (comportamento mantido)

O dropdown existente é mantido sem alterações visuais nesta fase — apenas a posição de ancoragem muda para ser relativa ao novo chip de perfil. Lógica: `position: absolute; top: calc(100% + 8px); right: 0`.

---

## Nível 3 — Navbar de Categorias

### Layout do container
```css
display: flex;
align-items: center;
justify-content: center;
gap: 32px;
padding: 0 24px;
height: 44px;
background: #ffffff;
overflow-x: auto;
scrollbar-width: none;     /* Firefox */
-ms-overflow-style: none;  /* IE/Edge */
```
- `::-webkit-scrollbar { display: none }` — esconde scrollbar no Chrome/Safari

### Item de navegação (base)
```css
display: flex;
align-items: center;
gap: 4px;
height: 44px;                          /* ocupa a altura total da navbar */
padding: 0;                            /* sem padding horizontal — o gap do container cuida */
font-size: 12px;
font-weight: 700;
text-transform: uppercase;
letter-spacing: 0.5px;
color: #1a1a1a;
white-space: nowrap;
cursor: pointer;
background: none;
border: none;
border-bottom: 2px solid transparent; /* reserva espaço para o underline ativo */
transition: color 0.15s ease, border-color 0.15s ease;
text-decoration: none;
```

**Hover:** `color: #e6a57e` (borda continua transparent no hover — só ativa no item ativo)

**Item ativo:**
```css
color: #e6a57e;
border-bottom: 2px solid #e6a57e;
```

### Seta dos dropdowns
- **Ícone:** `FiChevronDown` 12px, `color: #aaaaaa`
- Nos itens com dropdown (Categorias, Marcas, Estilos): a seta rotaciona 180° quando o dropdown está aberto
- Nos itens sem dropdown (Feminino, Masculino, Promoções, Recomendados): sem seta

### Itens e ações (ordem exata)

| Posição | Label | Tipo | Ação ao clicar |
|---|---|---|---|
| 1 | Feminino | Botão simples | `navigate('/explore/products?gender=FEMININO')` |
| 2 | Masculino | Botão simples | `navigate('/explore/products?gender=MASCULINO')` |
| 3 | Categorias | Com dropdown | Abre megamenu de categorias (comportamento existente do `MarketplaceNavigation`) |
| 4 | Marcas | Com dropdown | Abre dropdown de marcas (comportamento existente) |
| 5 | Estilos | Com dropdown | Abre dropdown de estilos (comportamento existente) |
| 6 | Promoções | Botão simples | `navigate('/explore/products?sort=discount_desc')` |
| 7 | Recomendados | Botão simples | `navigate('/explore/products?sort=trending')` |

**Item ativo:** Feminino fica ativo por padrão quando `gender === 'FEMININO'`, Masculino quando `gender === 'MASCULINO'`. Os demais itens não têm estado ativo persistente — apenas hover.

---

## Sticky e Scroll

### Estrutura no DOM

```html
<!-- NÃO sticky — rola com a página -->
<div class="header-promo-bar">...</div>

<!-- STICKY — cola no topo após promo sair -->
<div class="header-sticky-wrapper">
  <div class="header-main-row">...</div>   <!-- nível 2 -->
  <nav class="header-navbar">...</nav>     <!-- nível 3 -->
</div>
```

### CSS do sticky wrapper
```css
.header-sticky-wrapper {
  position: sticky;
  top: 0;
  z-index: 10000;
  background: #ffffff;
  border-bottom: 1px solid #f0f0f0;
}
```

### Sombra ao ficar sticky
Quando o wrapper está colado no topo (usuário já rolou), adicionar uma sombra sutil para indicar que o conteúdo está passando por baixo:
```css
/* aplicado via JS com IntersectionObserver ou scroll listener */
.header-sticky-wrapper.is-stuck {
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
}
```
**Implementação:** usar um `<div>` sentinela de 1px logo antes do sticky wrapper. Quando a sentinela sair da viewport, adicionar a classe `is-stuck`.

---

## Mobile (≤1024px)

### O que muda na linha principal (nível 2)

- **Ocultados:** botão Vender, chip de perfil, ícone Entrar com label
- **Visíveis:** logo, barra de busca (reduzida), Favoritos (ícone sem label), Carrinho (ícone sem label), botão hamburguer
- **Hamburguer:** `FiMenu` 24px, botão 44×44px — abre o drawer lateral

### O que muda na navbar (nível 3)

- **Ocultada completamente** em ≤1024px
- A navegação de categorias fica dentro do drawer mobile (fase 2: chips scrolláveis)

### Barra de busca no mobile
- `max-width: 100%` (sem limitação de 520px)
- Placeholder pode truncar — `text-overflow: ellipsis`

### Drawer lateral (comportamento atual mantido)
- O drawer existente é mantido sem alterações nesta fase
- Adicionar ao drawer: botão "Vender" (para visitante deslogado) e link para perfil/logout (para logado)

### Breakpoints
```
≤480px   — mobile pequeno: logo max-width 80px, padding 0.45rem 0.75rem
≤768px   — mobile: padding 0.5rem 1rem, busca sem limitação de width
≤1024px  — tablet/laptop: navbar oculta, hamburguer visível, CTAs desktop ocultados
>1024px  — desktop: layout completo 3 níveis
```

---

## Arquitetura de Componentes

### Estrutura do novo `Header.tsx`

```tsx
<header className="marketplace-header">
  {/* Nível 1 — fora do sticky */}
  <div className="header-promo-bar">
    <div className="promo-items">
      <div className="promo-item"><FiTruck /> Frete grátis acima de R$200</div>
      <div className="promo-sep" />
      <div className="promo-item"><FiStar /> Nova coleção chegou</div>
      <div className="promo-sep" />
      <div className="promo-item"><FiZap /> Até 50% OFF</div>
    </div>
  </div>

  {/* Níveis 2+3 — sticky */}
  <div className="header-sticky-wrapper" ref={stickyRef}>

    {/* Nível 2 */}
    <div className="header-main-row">
      <Logo />
      <SearchBar />
      <div className="header-spacer" />
      <HeaderCTAs
        user={user}
        userData={userData}
        isSeller={isSeller}
        isAdmin={isAdmin}
        wishlistCount={wishlistCount}
        totalItems={totalItems}
        onOpenLogin={openLoginModal}
        onOpenCart={() => setIsCartOpen(true)}
        isProfileDropdownOpen={isProfileDropdownOpen}
        onToggleProfileDropdown={() => setIsProfileDropdownOpen(v => !v)}
      />
      {/* Mobile hamburguer */}
      <button className="header-hamburger" onClick={() => setIsMobileMenuOpen(true)}>
        <FiMenu size={24} />
      </button>
    </div>

    {/* Nível 3 */}
    <MarketplaceNavigation />

  </div>

  {/* Modais e drawers (renderizados via portal) */}
  <LoginModal ... />
  {isMobileMenuOpen && createPortal(<MobileDrawer />, document.body)}
</header>
```

### Prop interface do Header
```tsx
// Header não recebe mais `centerSlot` — a nav é interna
interface HeaderProps {
  // sem props públicas nesta fase
}
```

### Mudança no MarketplaceLayout
```tsx
// ANTES:
<Header centerSlot={<MarketplaceNavigation />} />

// DEPOIS:
<Header />
// MarketplaceNavigation é renderizada internamente pelo Header
```

### MarketplaceNavigation
- Componente **reutilizado sem alterações** na sua lógica interna
- O CSS `.marketplace-navigation` precisa remover qualquer `width: 100%` ou limitação que assumia estar dentro do `centerSlot`
- Passa a ser filho direto do `.header-sticky-wrapper`

---

## CSS — Estrutura de Classes

As classes CSS existentes em `Header.css` que devem ser **removidas ou substituídas**:
- `.marketplace-header` — recebe novos estilos (vira container sem flex)
- `.marketplace-header-center` — removida (não há mais centerSlot)
- `.marketplace-search-toggle-wrap` e `.marketplace-search-inline` — removidas (busca não é mais expansível)
- `.search-toggle-button`, `.search-input-inline`, `.search-submit-inline` — removidas

Classes **novas** a criar em `Header.css`:
```
.header-promo-bar
.promo-items
.promo-item
.promo-sep
.header-sticky-wrapper
.header-sticky-wrapper.is-stuck
.header-main-row
.header-spacer
.header-search-pill
.header-search-input
.header-search-icon-btn
.header-cta-group
.header-cta-btn           (ícone com label)
.header-cta-btn .cta-label
.header-cta-badge
.header-cta-badge--dark
.header-cta-badge--peach
.header-cta-divider
.header-btn-sell
.header-profile-chip
.header-profile-avatar
.header-profile-avatar--seller
.header-profile-name
.header-profile-chevron
```

---

## Tokens de Design (referência completa)

```
/* Cores principais */
--peach:              #e6a57e
--peach-hover:        #d4936a
--peach-tint:         #fef3e8
--peach-text-dark:    #c17c3a
--dark:               #1a1a1a
--dark-hover:         #333333

/* Busca */
--search-bg:          #f4f4f2
--search-border:      #e8e8e5
--search-placeholder: #c0c0bc

/* Navbar */
--nav-text:           #1a1a1a
--nav-active:         #e6a57e

/* CTAs */
--cta-label:          #888888
--cta-hover-bg:       #f5f5f3
--badge-dark-bg:      #1a1a1a
--badge-peach-bg:     #e6a57e

/* Bordas e divisores */
--divider:            #ebebeb
--border-light:       #f0f0f0
--border-medium:      #f2f2f2

/* Chip de perfil */
--chip-border:        #e8e8e8
--chip-border-hover:  #cccccc
--chip-bg-hover:      #fafafa

/* Sombra sticky */
--sticky-shadow: 0 2px 8px rgba(0, 0, 0, 0.06)
```

---

## Fora do Escopo desta Fase

- Animação rotativa da promo bar
- Header colapsável/shrink ao rolar
- Chips horizontais de categoria no mobile (navbar mobile)
- Redesign visual do dropdown de perfil
- Redesign visual dos megamenus de Categorias/Marcas/Estilos
- Redesign do drawer mobile
- Ícone de notificações com lógica de dados reais (botão existe mas sem ação funcional)

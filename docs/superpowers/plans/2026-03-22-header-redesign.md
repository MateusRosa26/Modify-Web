# Header Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebuild the Modify marketplace header from a single-row layout to a 3-level architecture: promo bar (non-sticky) + sticky wrapper containing main row (logo, search pill, CTAs) + category navbar.

**Architecture:** The `<header>` element wraps two direct children: a non-sticky `.header-promo-bar` div and a sticky `.header-sticky-wrapper` div that contains the main row and the existing `<MarketplaceNavigation />`. Auth state drives three distinct CTA layouts (visitor / buyer / seller). An IntersectionObserver sentinel adds a `is-stuck` class to the sticky wrapper when the promo bar leaves the viewport.

**Tech Stack:** React 19 + TypeScript, react-icons/fi, plain CSS (no modules), React Query (Supabase), react-router-dom Link/useNavigate, ReactDOM.createPortal for mobile drawer.

---

## File Map

| File | Action | Responsibility |
|------|--------|---------------|
| `src/components/layout/MarketplaceLayout/MarketplaceLayout.tsx` | Modify | Remove `centerSlot` prop — Header now manages its own nav |
| `src/components/layout/Header/Header.css` | Modify (full rewrite) | Remove old single-row classes; add all new 3-level classes |
| `src/components/layout/Header/Header.tsx` | Modify (full rewrite) | New 3-level JSX, new state/queries, same dropdown/drawer logic |
| `src/components/marketplace/MarketplaceNavigation.css` | No change | `width: 100%` is fine — component renders inside full-width sticky wrapper |

---

## Task 1: Update MarketplaceLayout — Remove centerSlot

**Files:**
- Modify: `src/components/layout/MarketplaceLayout/MarketplaceLayout.tsx`

> `MarketplaceNavigation` import is no longer passed to Header. It will be rendered internally by Header, so the import can be removed from MarketplaceLayout entirely.

- [ ] **Step 1: Read the current file** to confirm the exact line to change

```bash
# File is small — read it in full before editing
```

- [ ] **Step 2: Edit the file** — remove the `MarketplaceNavigation` import and the `centerSlot` prop

```tsx
// BEFORE:
import { MarketplaceNavigation } from '@components/marketplace/MarketplaceNavigation';

// ...
<Header centerSlot={<MarketplaceNavigation />} />

// AFTER (full file):
import React from 'react';
import { Outlet } from 'react-router-dom';
import { Header } from '@components/layout/Header/Header';
import { Footer } from '@components/layout/Footer';
import './MarketplaceLayout.css';

export const MarketplaceLayout: React.FC = () => {
  return (
    <>
      <div className="marketplace-header-wrapper">
        <Header />
      </div>
      <Outlet />
      <Footer />
    </>
  );
};
```

- [ ] **Step 3: Verify TypeScript compiles** (no errors from removing the prop)

```bash
npx tsc --noEmit 2>&1 | grep -i "header\|marketplace"
```

Expected: no errors related to these files (centerSlot will be gone from props too after Task 3).

- [ ] **Step 4: Commit**

```bash
git add src/components/layout/MarketplaceLayout/MarketplaceLayout.tsx
git commit -m "refactor(layout): remove centerSlot from Header — nav is now internal"
```

---

## Task 2: Rewrite Header.css

**Files:**
- Modify: `src/components/layout/Header/Header.css`

> Full rewrite. Remove all old single-row classes (`.marketplace-search-toggle-wrap`, `.marketplace-search-inline`, `.marketplace-header-center`, `.marketplace-auth`, `.marketplace-auth--desktop`, `.auth-button`, `.cart-button`, `.wishlist-button`, `.notification-button`, `.cart-badge`, `.wishlist-badge`). Keep profile dropdown classes, drawer classes, and mobile-cat-sheet classes exactly as-is. Add all new 3-level classes.

- [ ] **Step 1: Read the current Header.css in full** before editing

- [ ] **Step 2: Write the new Header.css** — complete file content below

```css
/* ================================================================
   Header — 3-level redesign
   Level 1: .header-promo-bar    (non-sticky)
   Level 2: .header-main-row     (inside sticky wrapper)
   Level 3: MarketplaceNavigation (inside sticky wrapper)
   ================================================================ */

/* ── Top-level container ── */
.marketplace-header {
  background: #ffffff;
  position: relative;
}

/* ================================================================
   NÍVEL 1 — Barra de Promoções
   ================================================================ */
.header-promo-bar {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0 20px;
  height: 36px;
  background: #e6a57e;
  overflow: hidden;
}

.promo-items {
  display: flex;
  align-items: center;
}

.promo-item {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 0 18px;
  font-size: 11.5px;
  font-weight: 600;
  color: #ffffff;
  letter-spacing: 0.3px;
  white-space: nowrap;
}

.promo-item svg {
  color: rgba(255, 255, 255, 0.9);
  flex-shrink: 0;
}

.promo-sep {
  width: 1px;
  height: 12px;
  background: rgba(255, 255, 255, 0.4);
  flex-shrink: 0;
}

/* ================================================================
   STICKY WRAPPER — Níveis 2+3 colam no topo
   ================================================================ */
.header-sticky-wrapper {
  position: sticky;
  top: 0;
  z-index: 10000;
  background: #ffffff;
  border-bottom: 1px solid #f0f0f0;
  transition: box-shadow 0.2s ease;
}

.header-sticky-wrapper.is-stuck {
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
}

/* ================================================================
   NÍVEL 2 — Linha Principal
   ================================================================ */
.header-main-row {
  display: flex;
  align-items: center;
  padding: 12px 24px;
  gap: 16px;
  background: #ffffff;
  border-bottom: 1px solid #f2f2f2;
}

/* ── Logo ── */
.marketplace-logo {
  font-size: 1.5rem;
  font-weight: 700;
  margin: 0;
  flex-shrink: 0;
}

.marketplace-logo-link {
  color: #1a1a1a;
  text-decoration: none;
  display: inline-block;
  transition: opacity 0.2s;
}

.marketplace-logo-link:hover {
  opacity: 0.75;
}

.marketplace-logo-link .logo-image {
  max-width: 110px;
  height: auto;
  display: block;
  object-fit: contain;
}

.marketplace-logo-link .logo-text {
  font-size: 16px;
  font-weight: 900;
  color: #1a1a1a;
  letter-spacing: 2px;
}

/* ── Barra de busca (pill) ── */
.header-search-pill {
  flex: 1;
  max-width: 520px;
  height: 40px;
  border-radius: 22px;
  background: #f4f4f2;
  border: 1.5px solid transparent;
  display: flex;
  align-items: center;
  padding: 0 8px 0 18px;
  gap: 0;
  cursor: text;
  transition: border-color 0.2s ease;
}

.header-search-pill:hover {
  border-color: #e8e8e5;
}

.header-search-pill:focus-within {
  border-color: #e0e0e0;
}

.header-search-input {
  flex: 1;
  background: transparent;
  border: none;
  outline: none;
  font-size: 13px;
  color: #1a1a1a;
  min-width: 0;
}

.header-search-input::placeholder {
  color: #c0c0bc;
  font-weight: 400;
}

.header-search-icon-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 8px;
  background: transparent;
  border: none;
  cursor: pointer;
  color: #e6a57e;
  transition: color 0.15s ease;
  flex-shrink: 0;
}

.header-search-icon-btn:hover {
  color: #d4936a;
}

/* ── Spacer (empurra CTAs para a direita) ── */
.header-spacer {
  flex: 1;
}

/* ── Grupo de CTAs ── */
.header-cta-group {
  display: flex;
  align-items: center;
  gap: 0;
  flex-shrink: 0;
}

/* Ícone-botão base (Favoritos, Carrinho, Avisos, Entrar) */
.header-cta-btn {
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
  text-decoration: none;
  flex-shrink: 0;
}

.header-cta-btn:hover {
  background: #f5f5f3;
}

.cta-label {
  font-size: 8.5px;
  font-weight: 600;
  color: #888888;
  line-height: 1;
  white-space: nowrap;
}

/* Badge (contador) */
.header-cta-badge {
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
}

.header-cta-badge--dark {
  background: #1a1a1a;
  color: #ffffff;
}

.header-cta-badge--peach {
  background: #e6a57e;
  color: #ffffff;
}

/* Divisor vertical entre ícones e Vender/chip */
.header-cta-divider {
  width: 1px;
  height: 24px;
  background: #ebebeb;
  margin: 0 6px;
  flex-shrink: 0;
}

/* Botão Vender (visitante deslogado apenas) */
.header-btn-sell {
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
}

.header-btn-sell:hover {
  background: #d4936a;
}

/* Chip de perfil (comprador/vendedor logado) */
.header-profile-chip {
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
  position: relative;
}

.header-profile-chip:hover {
  border-color: #cccccc;
  background: #fafafa;
}

/* Avatar do comprador — fundo peach */
.header-profile-avatar {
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
}

/* Avatar do vendedor — fundo escuro */
.header-profile-avatar--seller {
  background: #1a1a1a;
}

.header-profile-name {
  font-size: 12px;
  font-weight: 600;
  color: #1a1a1a;
  max-width: 80px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.header-profile-chevron {
  color: #bbbbbb;
  transition: transform 0.2s ease;
  flex-shrink: 0;
}

.header-profile-chevron.open {
  transform: rotate(180deg);
}

/* ── Hamburguer (mobile) ── */
.header-hamburger {
  display: none;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  padding: 0;
  border: none;
  background: transparent;
  color: #1a1a1a;
  cursor: pointer;
  border-radius: 12px;
  flex-shrink: 0;
}

.header-hamburger:hover {
  background: #f0f0f0;
}

/* ── Favoritos preenchido (quando há itens) ── */
.header-cta-btn--heart-active {
  color: #e6a57e;
}

.header-cta-btn--heart-active .cta-label {
  color: #e6a57e;
}

/* ================================================================
   Profile Dropdown (mantido sem alterações visuais)
   ================================================================ */
.profile-dropdown {
  position: absolute;
  top: calc(100% + 8px);
  right: 0;
  background: white;
  border: 1px solid #e5e5e5;
  border-radius: 8px;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
  z-index: 10001;
  min-width: 250px;
  max-width: 300px;
  overflow: hidden;
}

.dropdown-header {
  padding: 1rem 1.25rem 0.4rem 1.25rem;
  border-bottom: 1px solid #f0f0f0;
}

.dropdown-header h3 {
  font-size: 0.875rem;
  font-weight: 700;
  color: #1a1a1a;
  margin: 0;
}

.dropdown-menu {
  display: flex;
  flex-direction: column;
  padding: 0 0 0.5rem 0;
}

.dropdown-item {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.75rem 1.25rem;
  background: none;
  border: none;
  color: #4a5568;
  font-size: 0.875rem;
  text-align: left;
  cursor: pointer;
  transition: background-color 0.2s;
  width: 100%;
}

.dropdown-item:hover {
  background-color: #f7fafc;
  color: #1a1a1a;
}

.dropdown-item span {
  flex: 1;
}

.dropdown-item-logout {
  border-top: 1px solid #f0f0f0;
  margin-top: 0.25rem;
  padding-top: 0.75rem;
  color: #e53e3e;
}

.dropdown-item-logout:hover {
  background-color: #fed7d7;
  color: #c53030;
}

.dropdown-item:focus {
  outline: 2px solid #e6a57e;
  outline-offset: -2px;
}

.dropdown-item-logout:focus {
  outline-color: #e53e3e;
}

/* ================================================================
   Drawer mobile (mantido sem alterações)
   ================================================================ */
.header-drawer-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.4);
  z-index: 10002;
  animation: headerDrawerFadeIn 0.2s ease;
}

.header-drawer {
  position: fixed;
  top: 0;
  right: 0;
  bottom: 0;
  width: min(320px, 85vw);
  max-width: 100%;
  background: #fff;
  box-shadow: -4px 0 20px rgba(0, 0, 0, 0.12);
  z-index: 10003;
  display: flex;
  flex-direction: column;
  animation: headerDrawerSlideIn 0.25s ease;
}

@keyframes headerDrawerFadeIn {
  from { opacity: 0; }
  to { opacity: 1; }
}

@keyframes headerDrawerSlideIn {
  from { transform: translateX(100%); }
  to { transform: translateX(0); }
}

.header-drawer-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 1rem 1.25rem;
  border-bottom: 1px solid #e5e7eb;
}

.header-drawer-title {
  font-size: 1.125rem;
  font-weight: 700;
  color: #1a1a1a;
}

.header-drawer-close {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  padding: 0;
  border: none;
  background: transparent;
  color: #374151;
  cursor: pointer;
  border-radius: 12px;
}

.header-drawer-close:hover {
  background: #f3f4f6;
}

.header-drawer-body {
  flex: 1;
  min-height: 0;
  padding: 1rem;
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.header-drawer-item {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  width: 100%;
  padding: 0.875rem 1rem;
  border: 1px solid #e5e7eb;
  background: #fff;
  color: #1a1a1a;
  font-size: 0.9375rem;
  font-weight: 500;
  text-align: left;
  cursor: pointer;
  border-radius: 12px;
  transition: background 0.2s, border-color 0.2s;
}

.header-drawer-item:hover {
  background: #f9fafb;
  border-color: #d1d5db;
}

.header-drawer-item.primary {
  background: #2B2B2B;
  border-color: #2B2B2B;
  color: #fff;
  justify-content: center;
}

.header-drawer-item.primary:hover {
  background: #1F1F1F;
  border-color: #1F1F1F;
  color: #fff;
}

.header-drawer-item.logout {
  color: #dc2626;
  border-color: #fecaca;
}

.header-drawer-item.logout:hover {
  background: #fef2f2;
  border-color: #fca5a5;
}

.header-drawer-user {
  padding: 0.75rem 1rem;
  font-size: 0.9375rem;
  font-weight: 600;
  color: #374151;
  border-bottom: 1px solid #e5e7eb;
  margin-bottom: 0.25rem;
}

/* ================================================================
   RESPONSIVIDADE
   ≤480px   mobile pequeno
   ≤768px   mobile
   ≤1024px  tablet — navbar oculta, hamburguer aparece
   >1024px  desktop — layout completo
   ================================================================ */

/* Tablet/laptop ≤1024px */
@media (max-width: 1024px) {
  /* Ocultar elementos desktop */
  .header-cta-group .header-cta-btn--desktop-only,
  .header-cta-divider,
  .header-btn-sell,
  .header-profile-chip {
    display: none !important;
  }

  /* Mostrar hamburguer */
  .header-hamburger {
    display: flex;
  }

  /* Barra de busca ocupa mais espaço */
  .header-search-pill {
    max-width: 100%;
  }

  /* Padding reduzido */
  .header-main-row {
    padding: 10px 16px;
    gap: 12px;
  }

  /* Labels dos ícones ocultas no mobile */
  .cta-label {
    display: none;
  }

  /* Ícones sem label: altura menor */
  .header-cta-btn {
    height: 44px;
  }
}

/* Mobile ≤768px */
@media (max-width: 768px) {
  .header-main-row {
    padding: 8px 12px;
    gap: 8px;
  }

  .marketplace-logo-link .logo-image {
    max-width: 95px;
  }

  .header-promo-bar {
    /* Esconde promo no mobile para economizar espaço */
    display: none;
  }
}

/* Mobile pequeno ≤480px */
@media (max-width: 480px) {
  .header-main-row {
    padding: 7px 10px;
    gap: 6px;
  }

  .marketplace-logo-link .logo-image {
    max-width: 80px;
  }
}

/* ================================================================
   Mobile Category Sheet (bottom sheet)
   z-index: overlay 10004, sheet 10005 (acima do drawer 10003)
   ================================================================ */
.mobile-cat-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.4);
  z-index: 10004;
  animation: headerDrawerFadeIn 0.2s ease;
}

.mobile-cat-sheet {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  background: #fff;
  border-radius: 20px 20px 0 0;
  box-shadow: 0 -4px 24px rgba(0, 0, 0, 0.12);
  z-index: 10005;
  max-height: 75dvh;
  display: flex;
  flex-direction: column;
  animation: mobileCatSheetSlideUp 0.28s cubic-bezier(0.32, 0.72, 0, 1);
  padding-bottom: env(safe-area-inset-bottom, 0px);
}

@keyframes mobileCatSheetSlideUp {
  from { transform: translateY(100%); }
  to   { transform: translateY(0); }
}

.mobile-cat-sheet-handle {
  width: 36px;
  height: 4px;
  background: #d1d5db;
  border-radius: 2px;
  margin: 0.75rem auto 0 auto;
  flex-shrink: 0;
}

.mobile-cat-sheet-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0.75rem 1.25rem 0.5rem 1.25rem;
  flex-shrink: 0;
}

.mobile-cat-sheet-title {
  font-size: 1rem;
  font-weight: 700;
  color: #1a1a1a;
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

.mobile-cat-sheet-close {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  padding: 0;
  border: none;
  background: #f3f4f6;
  color: #374151;
  cursor: pointer;
  border-radius: 50%;
}

.mobile-cat-sheet-body {
  overflow-y: auto;
  padding: 0.5rem 1.25rem 1.5rem 1.25rem;
  display: flex;
  flex-direction: column;
  -webkit-overflow-scrolling: touch;
}

.mobile-cat-sheet-all {
  display: block;
  padding: 0.875rem 0;
  font-size: 0.9375rem;
  font-weight: 600;
  color: #1a1a1a;
  text-decoration: none;
  border-bottom: 1px solid #e5e7eb;
  margin-bottom: 1rem;
}

.mobile-cat-sheet-all:hover {
  color: #e6a57e;
}

.mobile-cat-sheet-section {
  margin-bottom: 1rem;
}

.mobile-cat-sheet-section-title {
  font-size: 0.75rem;
  font-weight: 700;
  text-transform: uppercase;
  color: #9ca3af;
  letter-spacing: 0.5px;
  margin-bottom: 0.5rem;
}

.mobile-cat-sheet-list {
  list-style: none;
  padding: 0;
  margin: 0;
  display: flex;
  flex-direction: column;
}

.mobile-cat-sheet-link {
  display: flex;
  align-items: center;
  padding: 0.75rem 0;
  font-size: 0.9375rem;
  color: #374151;
  text-decoration: none;
  border-bottom: 1px solid #f3f4f6;
  min-height: 44px;
}

.mobile-cat-sheet-link:hover {
  color: #1a1a1a;
}
```

- [ ] **Step 3: Verify the file saved correctly** — spot-check key class names

```bash
grep -n "header-promo-bar\|header-sticky-wrapper\|header-main-row\|header-search-pill\|header-cta-btn\|header-profile-chip" src/components/layout/Header/Header.css
```

Expected: all 6 class names found with line numbers.

- [ ] **Step 4: Commit**

```bash
git add src/components/layout/Header/Header.css
git commit -m "style(header): rewrite CSS — 3-level layout classes"
```

---

## Task 3: Rewrite Header.tsx — Imports, State, and New Queries

**Files:**
- Modify: `src/components/layout/Header/Header.tsx`

> This task updates the imports, the HeaderProps interface, the state declarations, and adds two new items: a seller `brand_name` query and an IntersectionObserver effect for sticky shadow. Does NOT touch the JSX yet — that is Task 4.

- [ ] **Step 1: Read the current Header.tsx in full** before editing

- [ ] **Step 2: Update the imports line** — add 4 new icons, keep all existing ones

```tsx
// Line 13 — replace the react-icons/fi import line with:
import {
  FiShoppingBag, FiMapPin, FiHelpCircle, FiBook,
  FiUser, FiLogOut, FiBell, FiHeart, FiSearch,
  FiHome, FiStar, FiMenu, FiTruck, FiZap, FiStore, FiChevronDown
} from 'react-icons/fi';

// KEEP this import exactly as-is (used in the seller dropdown):
import { RiShirtLine } from 'react-icons/ri';
```

- [ ] **Step 3: Update HeaderProps — remove centerSlot**

```tsx
// BEFORE:
interface HeaderProps {
  centerSlot?: React.ReactNode;
}

// AFTER:
interface HeaderProps {
  // sem props públicas nesta fase
}
```

- [ ] **Step 4: Update the component signature** — remove centerSlot destructuring

```tsx
// BEFORE:
export const Header: React.FC<HeaderProps> = ({ centerSlot }) => {

// AFTER:
export const Header: React.FC<HeaderProps> = () => {
```

- [ ] **Step 5: Remove unused state** — delete `isSearchExpanded` state and its associated refs

Remove these lines:
```tsx
// DELETE these lines:
const [isSearchExpanded, setIsSearchExpanded] = useState(false);
const searchContainerRef = useRef<HTMLDivElement>(null);
const searchInputRef = useRef<HTMLInputElement>(null);
```

- [ ] **Step 6: Add new state and ref for sticky detection**

Add immediately after the existing `const [isMobileMenuOpen, ...]` line:
```tsx
const [isStuck, setIsStuck] = useState(false);
const sentinelRef = useRef<HTMLDivElement>(null);
const stickyWrapperRef = useRef<HTMLDivElement>(null);
```

- [ ] **Step 7: Update the seller userData query** — add `brand_name` field

Find the existing `useQuery` for `user-profile-header` and add `brand_name` to the select:
```tsx
// BEFORE:
const { data: userData } = useQuery({
  queryKey: ['user-profile-header', user?.id],
  queryFn: async () => {
    if (!user?.id) return null;
    const { data, error } = await supabase
      .from('users')
      .select('first_name, last_name, username, user_type')
      .eq('id', user.id)
      .single();
    if (error) throw error;
    return data;
  },
  enabled: !!user?.id,
});

// AFTER (add brand_name to select):
const { data: userData } = useQuery({
  queryKey: ['user-profile-header', user?.id],
  queryFn: async () => {
    if (!user?.id) return null;
    const { data, error } = await supabase
      .from('users')
      .select('first_name, last_name, username, user_type, brand_name')
      .eq('id', user.id)
      .single();
    if (error) throw error;
    return data;
  },
  enabled: !!user?.id,
});
```

> **Note:** The `brand_name` column lives directly on the `users` table for sellers. If it does not exist on that table (check schema), keep the old select and add a separate query to the `stores` table: `.from('stores').select('brand_name').eq('seller_id', user.id).single()` with `enabled: !!user?.id && isSeller`. Ask the user if uncertain.

- [ ] **Step 8: Compute the chip display name** — add after `isSeller/isAdmin` lines

```tsx
// After: const isAdmin = userData?.user_type === 'ADMIN';
// Add:
const chipName = isSeller
  ? (userData?.brand_name || userData?.first_name || 'Loja')
  : (userData?.first_name || 'Você');

const chipInitial = (userData?.first_name?.[0] || '?').toUpperCase();
```

- [ ] **Step 9: Add IntersectionObserver effect** — add after the existing useEffects

```tsx
// Add after the "Fechar dropdown ao clicar fora" useEffect:
useEffect(() => {
  const sentinel = sentinelRef.current;
  if (!sentinel) return;

  const observer = new IntersectionObserver(
    ([entry]) => {
      setIsStuck(!entry.isIntersecting);
    },
    { threshold: 0, rootMargin: '0px' }
  );

  observer.observe(sentinel);
  return () => observer.disconnect();
}, []);
```

- [ ] **Step 10: Remove the now-unused `isSearchExpanded` effects** — delete both useEffect blocks that reference `isSearchExpanded`:

```tsx
// DELETE this effect (no longer needed — search is always visible):
useEffect(() => {
  if (isSearchExpanded) {
    searchInputRef.current?.focus();
  }
}, [isSearchExpanded]);

// DELETE this effect (Fechar busca ao clicar fora ou tecla Escape):
useEffect(() => {
  if (!isSearchExpanded) return;
  // ... entire block
}, [isSearchExpanded]);
```

- [ ] **Step 11: Verify TypeScript compiles** after state changes

```bash
npx tsc --noEmit 2>&1 | grep "Header"
```

Expected: no errors. If `brand_name` is not a column on `users`, TypeScript will error — see note in Step 7.

- [ ] **Step 12: Commit intermediate state**

```bash
git add src/components/layout/Header/Header.tsx
git commit -m "refactor(header): update imports, state, queries for 3-level redesign"
```

---

## Task 4: Rewrite Header.tsx — New JSX Structure

**Files:**
- Modify: `src/components/layout/Header/Header.tsx`

> Replace the entire `return (...)` JSX block. The handler functions (handleLogout, handleNavigate*, handleLogoClick, handleSearch) and all dropdown/drawer JSX remain exactly the same — only the top-level structure changes. MobileCategorySheet component at the bottom of the file is unchanged.

- [ ] **Step 1: Replace the JSX `return` block** with the new 3-level structure

Find the `return (` on line ~266 and replace everything until (and including) the closing `</header>` with:

```tsx
  return (
    <header className="marketplace-header">

      {/* Sentinela de 1px — quando sai da viewport, o sticky wrapper ganha sombra */}
      <div ref={sentinelRef} style={{ height: 1, pointerEvents: 'none' }} aria-hidden="true" />

      {/* ── NÍVEL 1: Promo bar — NÃO sticky ── */}
      <div className="header-promo-bar">
        <div className="promo-items">
          <div className="promo-item">
            <FiTruck size={13} />
            Frete grátis acima de R$200
          </div>
          <div className="promo-sep" aria-hidden="true" />
          <div className="promo-item">
            <FiStar size={13} />
            Nova coleção chegou
          </div>
          <div className="promo-sep" aria-hidden="true" />
          <div className="promo-item">
            <FiZap size={13} />
            Até 50% OFF
          </div>
        </div>
      </div>

      {/* ── NÍVEIS 2+3: Sticky wrapper ── */}
      <div
        ref={stickyWrapperRef}
        className={`header-sticky-wrapper${isStuck ? ' is-stuck' : ''}`}
      >

        {/* ── NÍVEL 2: Linha principal ── */}
        <div className="header-main-row">

          {/* Logo */}
          <h1 className="marketplace-logo">
            <Link to="/" className="marketplace-logo-link" onClick={handleLogoClick}>
              <img
                src={modifyLogo}
                alt="MODIFY"
                className="logo-image"
                onError={(e) => {
                  const target = e.target as HTMLImageElement;
                  target.style.display = 'none';
                  const parent = target.parentElement;
                  if (parent && !parent.querySelector('.logo-text')) {
                    const fallback = document.createElement('span');
                    fallback.className = 'logo-text';
                    fallback.textContent = 'MODIFY';
                    parent.appendChild(fallback);
                  }
                }}
              />
            </Link>
          </h1>

          {/* Barra de busca (pill) */}
          <form className="header-search-pill" onSubmit={handleSearch} role="search">
            <input
              type="text"
              className="header-search-input"
              placeholder="Buscar por peça, marca ou estilo..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="Campo de busca"
            />
            <button
              type="submit"
              className="header-search-icon-btn"
              aria-label="Buscar"
            >
              <FiSearch size={20} />
            </button>
          </form>

          {/* Spacer — empurra CTAs para a direita */}
          <div className="header-spacer" aria-hidden="true" />

          {/* CTAs — desktop */}
          <div className="header-cta-group">
            {!user ? (
              /* ── A) Visitante deslogado ── */
              <>
                {/* Favoritos */}
                <button
                  type="button"
                  className="header-cta-btn header-cta-btn--desktop-only"
                  onClick={() => openLoginModal('/wishlist')}
                  aria-label="Favoritos"
                >
                  <FiHeart size={20} />
                  <span className="cta-label">Favoritos</span>
                </button>

                {/* Carrinho */}
                <button
                  type="button"
                  className="header-cta-btn header-cta-btn--desktop-only"
                  onClick={() => setIsCartOpen(true)}
                  aria-label="Carrinho"
                >
                  <FiShoppingBag size={20} />
                  <span className="cta-label">Carrinho</span>
                  {totalItems > 0 && (
                    <span className="header-cta-badge header-cta-badge--peach">
                      {totalItems > 99 ? '99+' : totalItems}
                    </span>
                  )}
                </button>

                {/* Entrar */}
                <button
                  type="button"
                  className="header-cta-btn header-cta-btn--desktop-only"
                  onClick={() => openLoginModal()}
                  aria-label="Entrar"
                >
                  <FiUser size={20} />
                  <span className="cta-label">Entrar</span>
                </button>

                {/* Divider */}
                <div className="header-cta-divider" aria-hidden="true" />

                {/* Botão Vender */}
                <button
                  type="button"
                  className="header-btn-sell"
                  onClick={() => navigate(ROUTES.SELLER_SIGNUP)}
                >
                  <FiStore size={15} />
                  Vender
                </button>
              </>
            ) : (
              /* ── B) Comprador logado  C) Vendedor logado (mesmo layout, avatar diferente) ── */
              <>
                {/* Avisos */}
                <button
                  type="button"
                  className="header-cta-btn header-cta-btn--desktop-only"
                  aria-label="Avisos"
                  // Futura funcionalidade — sem ação por ora
                >
                  <FiBell size={20} />
                  <span className="cta-label">Avisos</span>
                  {/* badge dark quando implementado: <span className="header-cta-badge header-cta-badge--dark">3</span> */}
                </button>

                {/* Favoritos — ícone preenchido quando há itens */}
                <Link
                  to="/wishlist"
                  className={`header-cta-btn header-cta-btn--desktop-only${wishlistCount > 0 ? ' header-cta-btn--heart-active' : ''}`}
                  aria-label="Favoritos"
                >
                  {wishlistCount > 0 ? (
                    <FiHeart size={20} fill="#e6a57e" stroke="#e6a57e" />
                  ) : (
                    <FiHeart size={20} />
                  )}
                  <span className="cta-label">Favoritos</span>
                  {wishlistCount > 0 && (
                    <span className="header-cta-badge header-cta-badge--peach">
                      {wishlistCount > 99 ? '99+' : wishlistCount}
                    </span>
                  )}
                </Link>

                {/* Carrinho */}
                <button
                  type="button"
                  className="header-cta-btn header-cta-btn--desktop-only"
                  onClick={() => setIsCartOpen(true)}
                  aria-label="Carrinho"
                >
                  <FiShoppingBag size={20} />
                  <span className="cta-label">Carrinho</span>
                  {totalItems > 0 && (
                    <span className="header-cta-badge header-cta-badge--peach">
                      {totalItems > 99 ? '99+' : totalItems}
                    </span>
                  )}
                </button>

                {/* Divider */}
                <div className="header-cta-divider" aria-hidden="true" />

                {/* Chip de perfil */}
                <div style={{ position: 'relative' }}>
                  <button
                    ref={profileButtonRef}
                    type="button"
                    className="header-profile-chip"
                    onClick={() => setIsProfileDropdownOpen(!isProfileDropdownOpen)}
                    aria-label="Abrir menu do perfil"
                  >
                    {/* Avatar: peach para comprador, escuro com FiHome para vendedor */}
                    <div className={`header-profile-avatar${isSeller ? ' header-profile-avatar--seller' : ''}`}>
                      {isSeller ? (
                        <FiHome size={14} color="#ffffff" />
                      ) : (
                        chipInitial
                      )}
                    </div>
                    <span className="header-profile-name">{chipName}</span>
                    <FiChevronDown
                      size={13}
                      className={`header-profile-chevron${isProfileDropdownOpen ? ' open' : ''}`}
                    />
                  </button>

                  {/* Profile Dropdown — mantido sem alterações visuais */}
                  {isProfileDropdownOpen && (
                    <div className="profile-dropdown" ref={dropdownRef}>
                      <div className="dropdown-header">
                        <h3>Olá, {chipName}</h3>
                      </div>
                      <div className="dropdown-menu">
                        {isAdmin ? (
                          <>
                            <button className="dropdown-item" onClick={handleNavigateToAdminDashboard}>
                              <FiHome size={18} />
                              <span>Painel admin</span>
                            </button>
                          </>
                        ) : isSeller ? (
                          <>
                            <button className="dropdown-item" onClick={handleNavigateToSellerDashboard}>
                              <FiHome size={18} />
                              <span>Dashboard</span>
                            </button>
                            <button className="dropdown-item" onClick={handleNavigateToSellerOrders}>
                              <FiShoppingBag size={18} />
                              <span>Pedidos</span>
                            </button>
                            <button className="dropdown-item" onClick={handleNavigateToSellerReviews}>
                              <FiStar size={18} />
                              <span>Avaliações</span>
                            </button>
                            <button className="dropdown-item" onClick={handleNavigateToSellerProducts}>
                              <RiShirtLine size={18} />
                              <span>Produtos</span>
                            </button>
                            <button className="dropdown-item" onClick={handleNavigateToSellerGuide}>
                              <FiBook size={18} />
                              <span>Guia</span>
                            </button>
                            <button className="dropdown-item" onClick={handleNavigateToSellerSupport}>
                              <FiHelpCircle size={18} />
                              <span>Suporte</span>
                            </button>
                          </>
                        ) : (
                          <>
                            <button className="dropdown-item" onClick={handleNavigateToPersonalData}>
                              <FiUser size={18} />
                              <span>Meus dados</span>
                            </button>
                            <button className="dropdown-item" onClick={handleNavigateToOrders}>
                              <FiShoppingBag size={18} />
                              <span>Pedidos</span>
                            </button>
                            <button className="dropdown-item" onClick={handleNavigateToAddresses}>
                              <FiMapPin size={18} />
                              <span>Endereços</span>
                            </button>
                            <button className="dropdown-item" onClick={handleNavigateToGuide}>
                              <FiBook size={18} />
                              <span>Guia</span>
                            </button>
                            <button className="dropdown-item" onClick={handleNavigateToSupport}>
                              <FiHelpCircle size={18} />
                              <span>Ajuda</span>
                            </button>
                          </>
                        )}
                        <button className="dropdown-item dropdown-item-logout" onClick={handleLogout}>
                          <FiLogOut size={18} />
                          <span>Sair</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>

          {/* Hamburguer — visível apenas em ≤1024px */}
          <button
            type="button"
            className="header-hamburger"
            onClick={() => setIsMobileMenuOpen(true)}
            aria-label="Abrir menu"
          >
            <FiMenu size={24} />
          </button>
        </div>

        {/* ── NÍVEL 3: Navbar de categorias ── */}
        <MarketplaceNavigation />

      </div>

      {/* ── Drawer mobile (portal fora do header para evitar stacking context) ── */}
      {isMobileMenuOpen && createPortal(
        <>
          <div
            className="header-drawer-overlay"
            onClick={() => setIsMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <div className="header-drawer" role="dialog" aria-label="Menu">
            <div className="header-drawer-header">
              <span className="header-drawer-title">Menu</span>
              <button
                type="button"
                className="header-drawer-close"
                onClick={() => setIsMobileMenuOpen(false)}
                aria-label="Fechar menu"
              >
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M18 6L6 18M6 6l12 12"/>
                </svg>
              </button>
            </div>
            <div className="header-drawer-body">
              {!user ? (
                <>
                  <button
                    className="header-drawer-item primary"
                    onClick={() => { setIsMobileMenuOpen(false); navigate(ROUTES.SELLER_SIGNUP); }}
                  >
                    Vender
                  </button>
                  <button
                    className="header-drawer-item primary"
                    onClick={() => { setIsMobileMenuOpen(false); openLoginModal(); }}
                  >
                    Entrar
                  </button>
                </>
              ) : (
                <>
                  <div className="header-drawer-user">Olá, {chipName}</div>
                  {isAdmin && (
                    <button className="header-drawer-item" onClick={() => { setIsMobileMenuOpen(false); handleNavigateToAdminDashboard(); }}>
                      <FiHome size={20} /> Painel admin
                    </button>
                  )}
                  {isSeller && (
                    <>
                      <button className="header-drawer-item" onClick={() => { setIsMobileMenuOpen(false); handleNavigateToSellerDashboard(); }}>
                        <FiHome size={20} /> Dashboard
                      </button>
                      <button className="header-drawer-item" onClick={() => { setIsMobileMenuOpen(false); handleNavigateToSellerOrders(); }}>
                        <FiShoppingBag size={20} /> Pedidos
                      </button>
                      <button className="header-drawer-item" onClick={() => { setIsMobileMenuOpen(false); handleNavigateToSellerProducts(); }}>
                        <RiShirtLine size={20} /> Produtos
                      </button>
                      <button className="header-drawer-item" onClick={() => { setIsMobileMenuOpen(false); handleNavigateToSellerGuide(); }}>
                        <FiBook size={20} /> Guia
                      </button>
                      <button className="header-drawer-item" onClick={() => { setIsMobileMenuOpen(false); handleNavigateToSellerSupport(); }}>
                        <FiHelpCircle size={20} /> Suporte
                      </button>
                    </>
                  )}
                  {!isAdmin && !isSeller && (
                    <>
                      <button className="header-drawer-item" onClick={() => { setIsMobileMenuOpen(false); handleNavigateToPersonalData(); }}>
                        <FiUser size={20} /> Meus dados
                      </button>
                      <button className="header-drawer-item" onClick={() => { setIsMobileMenuOpen(false); handleNavigateToOrders(); }}>
                        <FiShoppingBag size={20} /> Pedidos
                      </button>
                      <button className="header-drawer-item" onClick={() => { setIsMobileMenuOpen(false); handleNavigateToGuide(); }}>
                        <FiBook size={20} /> Guia
                      </button>
                      <button className="header-drawer-item" onClick={() => { setIsMobileMenuOpen(false); handleNavigateToSupport(); }}>
                        <FiHelpCircle size={20} /> Ajuda
                      </button>
                    </>
                  )}
                  <button className="header-drawer-item logout" onClick={() => { setIsMobileMenuOpen(false); handleLogout(); }}>
                    <FiLogOut size={20} /> Sair
                  </button>
                </>
              )}
            </div>
          </div>
        </>,
        document.body
      )}

      {/* MobileCategorySheet — sem alterações */}
      {mobileSheetCategory && (
        <MobileCategorySheet
          category={mobileSheetCategory}
          onClose={() => setMobileSheetCategory(null)}
        />
      )}

      {/* LoginModal — sem alterações */}
      <LoginModal
        isOpen={isLoginModalOpen}
        onClose={closeLoginModal}
        onSuccess={handleLoginSuccess}
      />

    </header>
  );
```

> **Important:** After replacing the JSX, make sure the `MarketplaceNavigation` import is present at the top of `Header.tsx`. Add the import if it was not there before:
> ```tsx
> import { MarketplaceNavigation } from '@components/marketplace/MarketplaceNavigation';
> ```

- [ ] **Step 2: Verify TypeScript compiles — no errors**

```bash
npx tsc --noEmit 2>&1
```

Expected: zero errors. Common issues to watch:
- `brand_name` not on `userData` type → see Task 3 Step 7 note
- `stickyWrapperRef` declared but unused → it's fine (used in JSX), but if TypeScript complains, ensure the ref is on the div
- `mobileSheetCategory` still needs `setMobileSheetCategory` in scope (it was never removed — still present)

- [ ] **Step 3: Start dev server and do visual checks**

```bash
npm run dev
```

Open browser at `http://localhost:8080` (or whichever port Vite uses).

**Checklist — Desktop (>1024px):**
- [ ] Promo bar visible: peach background, 3 items with icons (FiTruck, FiStar, FiZap), white separators
- [ ] Main row: logo left, search pill center, CTAs right
- [ ] Search pill: `#f4f4f2` background, no border at rest, border on hover/focus, peach lupa on right
- [ ] Placeholder text: "Buscar por peça, marca ou estilo..."
- [ ] Enter key in search navigates to `/marketplace?search=...`

**Checklist — Visitor state (não logado):**
- [ ] CTAs: Favoritos | Carrinho | Entrar | divisor | Vender (peach pill)
- [ ] Clicking Favoritos opens LoginModal (with redirect to /wishlist)
- [ ] Clicking Entrar opens LoginModal (no redirect)
- [ ] Clicking Vender navigates to SELLER_SIGNUP route
- [ ] Navbar (Level 3) visible below main row with all category items

**Checklist — Buyer state (logado como comprador):**
- [ ] CTAs: Avisos | Favoritos | Carrinho | divisor | chip de perfil
- [ ] No "Vender" button visible
- [ ] Chip shows peach avatar with first letter + first name + chevron
- [ ] Clicking chip opens profile dropdown anchored to chip (right-aligned)
- [ ] Chevron rotates 180° when dropdown is open
- [ ] Favoritos: outline FiHeart when 0 items, filled peach when >0 items
- [ ] Cart badge: peach background when >0 items

**Checklist — Seller state (logado como vendedor):**
- [ ] Avatar is dark (#1a1a1a) with FiHome icon (white)
- [ ] Chip shows brand_name (or first_name if brand_name is null)
- [ ] No "Vender" button visible

**Checklist — Sticky behavior:**
- [ ] Scroll down past promo bar → promo bar disappears (scrolls away naturally)
- [ ] Sticky wrapper stays fixed at top with main row + navbar
- [ ] `is-stuck` class adds `box-shadow: 0 2px 8px rgba(0,0,0,0.06)` when stuck

**Checklist — Mobile (≤1024px):**
- [ ] Navbar (Level 3) hidden
- [ ] Desktop CTAs hidden (Avisos, Favoritos, Carrinho, Entrar, Vender, chip de perfil)
- [ ] Hamburger (FiMenu) visible
- [ ] Search pill present (full width)
- [ ] Clicking hamburger opens drawer
- [ ] Drawer (visitor): shows "Vender" and "Entrar" buttons
- [ ] Drawer (logged in): shows navigation items + Sair

- [ ] **Step 4: Commit**

```bash
git add src/components/layout/Header/Header.tsx
git commit -m "feat(header): implement 3-level redesign — promo bar, search pill, auth CTAs"
```

---

## Task 5: Final TypeScript Check and Clean Commit

**Files:** None (verification only)

- [ ] **Step 1: Run full TypeScript check**

```bash
npx tsc --noEmit
```

Expected: zero errors.

- [ ] **Step 2: Run linter**

```bash
npm run lint 2>&1 | grep -E "Header|MarketplaceLayout|error|warning" | head -30
```

Expected: no errors in the header files. Fix any `no-unused-vars` warnings (e.g., `userName` variable — replace with `chipName` in all places; also `isAdmin` is used in dropdown so it stays).

- [ ] **Step 3: Run existing tests** to make sure nothing broke

```bash
npm run test 2>&1 | tail -20
```

Expected: all existing tests pass (header has no unit tests — this is a smoke check for other components).

- [ ] **Step 4: Final commit**

```bash
git add -A
git commit -m "chore(header): final lint fixes and verification"
```

---

## Known Edge Cases & Gotchas

| Situation | Handling |
|-----------|----------|
| `brand_name` not a column on `users` table | Query `stores` table separately with `enabled: isSeller` — ask user about schema if unclear |
| `mobileSheetCategory` state seems unused after rewrite | It's still in scope and used by `MobileCategorySheet` — do not remove |
| `userName` variable in old code | Replaced by `chipName` — delete the old `userName` computation to avoid lint warning |
| `profileButtonRef` type is `HTMLButtonElement` | The chip `<button>` satisfies this — no change needed |
| MarketplaceNavigation still has `width: 100%` in its CSS | This is fine — the sticky wrapper is full-width |
| Sentinel div must come BEFORE the promo bar | IntersectionObserver detects when the sentinel (at the very top of the header) leaves the viewport — if placed inside the sticky wrapper, it will never leave |
| `FiHeart` with fill prop | `FiHeart size={20} fill="#e6a57e" stroke="#e6a57e"` — react-icons/fi supports SVG props directly |

---

## Quick Reference — Design Tokens

```
--peach:           #e6a57e
--peach-hover:     #d4936a
--dark:            #1a1a1a
--search-bg:       #f4f4f2
--search-border:   #e8e8e5
--search-focus:    #e0e0e0
--cta-label:       #888888
--cta-hover-bg:    #f5f5f3
--badge-dark:      #1a1a1a
--badge-peach:     #e6a57e
--divider:         #ebebeb
--chip-border:     #e8e8e8
--sticky-shadow:   0 2px 8px rgba(0,0,0,0.06)
```

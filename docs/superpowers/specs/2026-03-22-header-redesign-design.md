# Header Redesign — Design Spec
**Data:** 2026-03-22
**Status:** Aprovado
**Branch:** headerclaude

---

## Contexto

O header atual da Modify (`src/components/layout/Header/Header.tsx`) é uma barra única com logo à esquerda, navegação de categorias no centro (via `centerSlot`) e ícones/CTAs à direita. Os problemas identificados:

- Busca escondida atrás de um clique no ícone (prejudica conversão)
- Navegação de categorias completamente oculta em mobile/tablet (≤1024px)
- Hierarquia visual confusa — todos os elementos no mesmo nível
- CTA "Vender" invisível no mobile
- Identidade visual genérica, sem personalidade fashion
- Header pesado no scroll sem comportamento adaptativo

---

## Estrutura — 3 Níveis

```
┌─────────────────────────────────────────────────────────────┐
│  PROMO BAR: fundo #e6a57e · texto branco · ícones SVG      │
├─────────────────────────────────────────────────────────────┤
│  MODIFY   [  Buscar por peça, marca ou estilo...  🔍 ]  CTAs│
├─────────────────────────────────────────────────────────────┤
│    FEMININO  MASCULINO  CATEGORIAS ▾  MARCAS ▾  ESTILOS ▾  │
└─────────────────────────────────────────────────────────────┘
```

---

## Nível 1 — Barra de Promoções

- **Fundo:** `#e6a57e` (peach da marca)
- **Texto:** branco, `font-size: 11.5px`, `font-weight: 600`
- **Ícones:** SVG inline (FiTruck, FiStar, FiZap) — nunca emojis
- **Separadores:** barra vertical `rgba(255,255,255,0.4)`, altura 12px
- **Conteúdo:** 3 itens separados por `|`
  - Ex: `[ícone] Frete grátis acima de R$200 | [ícone] Nova coleção chegou | [ícone] Até 50% OFF`
- **Comportamento no scroll:** some ao rolar — o sticky começa na linha principal

---

## Nível 2 — Linha Principal

### Logo
- Texto `MODIFY`, `font-weight: 900`, `letter-spacing: 2px`
- Usa imagem do logo (`LOGO_MODIFAY_FINAL.png`) com fallback em texto
- Alinhado à esquerda, flex-shrink: 0

### Barra de Busca
- **Container:** pill arredondado (`border-radius: 22px`), fundo `#f4f4f2`
- **Sem ícone à esquerda**
- **Placeholder:** `Buscar por peça, marca ou estilo...`
- **Ícone à direita:** lupa (`FiSearch`) na cor `#e6a57e`, sem fundo/container (V1 — lupa solta)
- **Largura:** `flex: 1`, `max-width: 520px`
- **Altura:** `40px`
- **Borda em repouso:** nenhuma (apenas o fundo `#f4f4f2` diferencia do branco do header)
- **Hover:** borda `1.5px solid #e8e8e5` aparece (transição suave)

### CTAs da Direita

Ícones com label abaixo (`font-size: 8.5px`, `font-weight: 600`, cor `#888`). Botões de 48×48px com `border-radius: 10px`.

#### Estado: Visitante (não logado)
```
[Favoritos]  [Carrinho]  [Entrar]  |  [Vender →]
  FiHeart     FiShoppingBag  FiUser      botão peach pill
```
- Divider vertical entre ícones e botão Vender
- **Vender:** `background: #e6a57e`, `color: #fff`, `border-radius: 22px`, ícone `FiStore` à esquerda

#### Estado: Comprador logado
```
[Avisos]  [Favoritos]  [Carrinho]  |  [chip: Avatar + Nome ▾]
  FiBell    FiHeart      FiBag
```
- Badge dark (`#1a1a1a`) para Avisos
- Badge peach para Favoritos e Carrinho
- Favoritos: `FiHeart` preenchido em peach quando há itens
- **Chip de perfil:** avatar circular peach com inicial do nome + nome + chevron
- **Sem botão Vender**

#### Estado: Vendedor logado
- Igual ao comprador logado
- Avatar: fundo `#1a1a1a` (escuro) + ícone `FiHome` branco (em vez de inicial)
- **Sem botão Vender**

---

## Nível 3 — Navbar de Categorias

- **Altura:** `44px`
- **Alinhamento:** centralizado (`justify-content: center`)
- **Gap entre itens:** `32px`
- **Estilo dos itens:** uppercase, `font-size: 12px`, `font-weight: 700`, `letter-spacing: 0.5px`
- **Cor padrão:** `#1a1a1a`
- **Hover:** `#e6a57e`
- **Item ativo:** `color: #e6a57e` + `border-bottom: 2px solid #e6a57e`
- **Dropdowns:** seta `FiChevronDown` ao lado do label (Categorias, Marcas, Estilos)
- **Overflow:** `overflow-x: auto`, `scrollbar-width: none`

**Itens da navbar:**
1. Feminino
2. Masculino
3. Categorias ▾ (dropdown)
4. Marcas ▾ (dropdown)
5. Estilos ▾ (dropdown)
6. Promoções
7. Recomendados

---

## Comportamento Mobile (≤1024px)

Detalhes completos ficam para fase 2, mas a direção acordada:
- **Promo bar:** some ao rolar no mobile
- **Linha principal:** logo + busca (reduzida) + ícones essenciais (coração, carrinho) + hamburguer. Ícones de notificação e perfil ficam dentro do drawer
- **Navbar:** chips horizontais scrolláveis com as categorias principais (fase 2)
- **Drawer lateral:** menu completo de conta (autenticação, navegação de perfil)

## Sticky e Scroll

- **Promo bar (nível 1):** não é sticky — some ao rolar normalmente
- **Linha principal + navbar (níveis 2 e 3):** ficam sticky juntos (`position: sticky; top: 0`) após a promo bar sair da viewport
- Comportamento colapsável avançado (header que encolhe ao rolar) é fora do escopo desta fase

---

## Componentes Afetados

| Arquivo | Mudança |
|---|---|
| `src/components/layout/Header/Header.tsx` | Refatoração completa — nova estrutura de 3 níveis |
| `src/components/layout/Header/Header.css` | Novos estilos para os 3 níveis |
| `src/components/marketplace/MarketplaceNavigation.tsx` | Integrar ao novo Nível 3 (deixa de usar centerSlot) |
| `src/components/marketplace/MarketplaceNavigation.css` | Ajuste de estilos |
| `src/components/layout/MarketplaceLayout/MarketplaceLayout.tsx` | Remover `centerSlot` prop — nav embutida no header |
| `src/components/marketplace/MarketplaceNavigation.tsx` (reuso) | O componente existente é **reaproveitado** dentro do Nível 3 do novo header — não substituído. Apenas remove a dependência do `centerSlot`. |

---

## Tokens de Design

```
Cor peach:        #e6a57e
Peach hover:      #d4936a
Peach tint:       #fef3e8
Peach text dark:  #c17c3a
Preto:            #1a1a1a
Preto hover:      #333
Cinza pill:       #f4f4f2
Cinza borda:      #e8e8e5
Texto placeholder:#c0c0bc
Label ícone:      #888
Badge dark:       #1a1a1a
Badge peach:      #e6a57e
Divider:          #ebebeb
```

---

## Fora do Escopo desta Spec

- Comportamento detalhado dos dropdowns de categoria/marca/estilos (já implementado no `MarketplaceNavigation`)
- Animação de scroll / header colapsável (pode ser fase 2)
- Redesign do drawer mobile (pode ser fase 2)
- Barra promo com rotação automática (pode ser fase 2)

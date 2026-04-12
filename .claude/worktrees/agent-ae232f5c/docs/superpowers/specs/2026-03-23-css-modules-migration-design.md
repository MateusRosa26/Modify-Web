# CSS Modules Migration — Design Spec

**Data:** 2026-03-23
**Objetivo:** Migrar todos os 125 arquivos CSS do projeto para CSS Modules, eliminando conflitos de escopo global entre componentes/páginas.

## Problema

Classes CSS de um componente/página sobrescrevem estilos de outro devido ao escopo global dos imports diretos (`import './X.css'`).

## Abordagem

**CSS Modules puro** — sem bibliotecas adicionais, suportado nativamente pelo Vite.

## Estrutura dos estilos globais

O `App.css` (3.644 linhas) será desmembrado em:

| Arquivo | Conteúdo |
|---------|----------|
| `src/styles/reset.css` | Reset/normalize |
| `src/styles/variables.css` | `:root` com variáveis CSS |
| `src/styles/base.css` | Estilos base (body, html, headings, links) |
| `src/styles/index.css` | Entry point — importa os 3 acima |

Esses arquivos permanecem **globais** (não viram modules).

## Padrão de migração por componente

1. Renomear `X.css` → `X.module.css`
2. Ajustar import: `import './X.css'` → `import s from './X.module.css'`
3. Substituir `className="classe-nome"` → `className={s['classe-nome']}`
4. Classes condicionais: `` className={`${s.card} ${isActive ? s.active : ''}`} ``
5. Verificar que nada quebrou visualmente

## Ordem de migração

1. Desmembrar `App.css` em globais (`reset.css`, `variables.css`, `base.css`)
2. Componentes menores e isolados (Cards, Buttons, Modals, Alerts)
3. Layout (Header, Footer, Sidebars, MarketplaceLayout)
4. Páginas complexas (StorePage, CheckoutPage, seller pages, admin pages)

## O que NÃO muda

- Tailwind config permanece como está
- Nenhuma alteração visual — puramente refactoring de escopo
- Variáveis CSS (`:root`) continuam acessíveis dentro dos módulos
- `SizeTableEditor.module.css` já está migrado, não precisa ser tocado

## Convenções

- Import alias: `s` (curto, consistente)
- Bracket notation para classes com hífen: `s['classe-nome']`
- Template literals para classes condicionais

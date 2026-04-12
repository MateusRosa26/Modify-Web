# Checklist de Verificação Visual — CSS Modules Fix

> Gerado em 27/03/2026. Use `npm run dev` e percorra cada item abaixo.
> Marque com [x] conforme for verificando.

---

## 1. Admin — Sidebar NavLinks

**Rota:** `/admin`

- [ ] Os 6 links do sidebar (Dashboard, Produtos, Vendas, **Vendedores**, **Usuários**, **Cupons**) estão visíveis com padding, ícone e texto
- [ ] Ao clicar em cada link, o link ativo fica com fundo peach/laranja claro e texto `#e6a57e`
- [ ] No mobile (≤768px), o sidebar encolhe para 72px e os textos somem — só ícones visíveis para TODOS os 6 links

**O que foi corrigido:** Vendedores, Usuários e Cupons usavam className bare — estavam completamente sem estilo.

---

## 2. Login — Cores da marca

**Rota:** `/login`

- [ ] O campo de email/senha ao receber foco tem borda na cor da marca (`#e8aa7b`), não azul
- [ ] O botão "Entrar" tem fundo na cor da marca (`#e8aa7b`), não azul genérico
- [ ] Hover no botão muda levemente a tonalidade

**Também verificar no modal de login:**
- [ ] Clicar no ícone de usuário no Header abre o modal de login
- [ ] As mesmas cores da marca se aplicam (input focus + botão)

**O que foi corrigido:** LoginPage e LoginModal tinham seletores cross-component sem `:global()`.

---

## 3. Formulários de Cadastro

**Rota:** `/cadastro` (user signup)

- [ ] Os campos do formulário têm espaçamento correto entre si (margin-bottom nos form-groups)
- [ ] Mensagens de erro aparecem em vermelho ao submeter vazio
- [ ] Inputs com erro têm borda vermelha

**Rota:** `/seller/signup` (seller signup)

- [ ] Mesmas verificações acima
- [ ] O checkbox de termos está alinhado corretamente
- [ ] O botão secundário dentro do campo CEP tem altura correta

**O que foi corrigido:** SellerSignupForm, UserSignupForm e SellerSignup tinham `.form-group`, `.error-message` sem `:global()`.

---

## 4. Explorar Produtos — Sidebar Sticky

**Rota:** `/explore/products`

- [ ] A sidebar de filtros (lado esquerdo) fica **fixa** (sticky) ao rolar a página
- [ ] Os filtros (categoria, cor, tamanho, preço) renderizam corretamente dentro da sidebar
- [ ] No mobile (≤768px), a sidebar colapsa e os filtros ficam acessíveis por botão

**O que foi corrigido:** `explore-filters-sidebar` usava className bare — sidebar perdia `position: sticky` e ~300 linhas de override de filtros.

---

## 5. Reviews — Estrelas de Rating

**Rota:** Qualquer página de produto com reviews (ex: clique em um produto e role até "Avaliações")

- [ ] Estrelas preenchidas são **amarelas** (`#f59e0b`)
- [ ] Estrelas vazias são **cinza** (`#d1d5db`)
- [ ] O tamanho das estrelas é consistente (~1.25rem)

**Também verificar em:** `/seller/reviews` (painel do vendedor)

- [ ] As estrelas no card de review do vendedor também estão amarelas/cinza
- [ ] O modal de detalhe do review abre corretamente com overlay e card estilizado

**O que foi corrigido:** Classes `.star` e `.filled` não existiam no module CSS, e o seller usava bare className.

---

## 6. Loading Spinners

Verificar em qualquer página que carrega dados (simule conexão lenta via DevTools → Network → Slow 3G):

**Rotas para testar:**
- [ ] `/seller/orders` — spinner gira durante carregamento
- [ ] `/seller/inventory` — spinner gira durante carregamento
- [ ] `/explore/stores` — spinner gira durante carregamento
- [ ] Clicar em "Ver avaliações" em uma loja — spinner no modal gira

**O que foi corrigido:** `@keyframes spin` faltava em 11 arquivos module CSS. Também `.loading-spinner` em descendant selectors não tinha `:global()`.

---

## 7. Inventário — Badges de Status

**Rota:** `/seller/inventory`

- [ ] Badge "Em estoque" aparece com fundo **verde**
- [ ] Badge "Estoque baixo" aparece com fundo **amarelo/warning**
- [ ] Badge "Sem estoque" aparece com fundo **vermelho**

**O que foi corrigido:** `.status-badge.success/.warning/.danger` eram compound selectors sem `:global()` — cores não aplicavam.

---

## 8. Suporte do Usuário — Layout Mobile

**Rota:** `/user/support` (logado como usuário)

Redimensionar para **375px de largura** (ou usar DevTools → responsive):

- [ ] O título "Meus Tickets" aparece estilizado (font-size, font-weight)
- [ ] A lista de tickets está visível e espaçada
- [ ] Ao abrir um ticket, o detalhe ocupa a tela inteira no mobile
- [ ] O header do ticket está corretamente espaçado
- [ ] Mensagens do usuário vs suporte estão visualmente distintas
- [ ] O campo de nova mensagem está na parte inferior
- [ ] O botão "Voltar" está visível e funcional

**Também verificar:** `/user/support/tickets`
- [ ] Estado vazio ("Nenhum ticket") tem ícone, texto e botão centralizado
- [ ] Loading spinner aparece durante carregamento

**O que foi corrigido:** Media queries mobile usavam seletores sem parent `.user-support` — responsividade do ticket detail estava completamente quebrada.

---

## 9. Configurações da Loja — Sem Leak de Estilo

**Rota:** `/seller/store/settings`

- [ ] As seções (cards) da página têm fundo branco, borda arredondada, sombra suave
- [ ] Hover nas seções muda sombra/borda levemente
- [ ] Os títulos h2 dentro das seções estão estilizados

**Verificação de leak:** Navegue para OUTRA página que tenha `<section>` (ex: `/seller/settings`)
- [ ] As seções dessa outra página NÃO têm o estilo de card branco do StoreSettings

**O que foi corrigido:** `section {}` bare no module CSS vazava globalmente para todos os `<section>` da app.

---

## 10. Preview Step / Image Upload — Botões

**Rota:** `/seller/products/new` → avançar até o step de Preview

- [ ] O botão "Voltar" (secundário) tem estilo outline correto
- [ ] O botão "Publicar" (primário) tem fundo azul/primário correto
- [ ] Ambos os botões têm hover funcional

**No step de Upload de Imagens:**
- [ ] Os botões de ação estão estilizados
- [ ] O botão ativo/selecionado tem destaque visual

**O que foi corrigido:** `.btn-secondary` e `.btn-primary` em PreviewStep e ImageUploadStep não tinham `:global()`.

---

## 11. MarketplaceLayout — Overflow no Tablet

**Rota:** `/` (homepage)

Redimensionar para **1024px de largura** (tablet):

- [ ] Não há scroll horizontal na página
- [ ] O header + navegação estão contidos dentro da viewport

**O que foi corrigido:** `MarketplaceLayout.module.css` existia mas não era importado — overflow-x clip não era aplicado.

---

## 12. Dados Pessoais do Vendedor

**Rota:** `/seller/settings/personal`

- [ ] As seções (cards) estão com estilo correto (fundo, borda, sombra)
- [ ] No mobile, as seções se adaptam corretamente
- [ ] Seções NÃO vazam estilo para outras páginas

**O que foi corrigido:** Bare `section` selectors scoped sob `.personal-data-settings`.

---

## Dica: Verificação Rápida

Para uma verificação rápida sem percorrer tudo, os 4 itens mais críticos são:

1. **Item 4** (sidebar sticky) — era o maior impacto visual
2. **Item 5** (estrelas de review) — visível em todas as páginas de produto
3. **Item 8** (suporte mobile) — layout completamente quebrado antes
4. **Item 2** (cores do login) — primeira impressão do usuário

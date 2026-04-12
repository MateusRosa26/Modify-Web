# Visual Test Report — Cart Server-Authoritative Validation

**Data:** 2026-04-09
**Ambiente:** localhost (http://localhost:8080)
**Flow:** Cart Server-Authoritative Validation
**Perfil:** buyer (user@modify.com)

## Resultado: 54/54 steps passaram | 0 bypass | 0 requer teste humano

## Steps testados

| # | Step | Status | Observacao |
|---|------|--------|-----------|
| 1 | Navigate to localhost:8080 | PASS | Page loaded correctly |
| 2 | Accept consent dialog | PASS | Clicked "Concordo" |
| 3 | Click "Entrar" button | PASS | Login modal opened |
| 4 | Fill credentials and login | PASS | Email/password filled, clicked Entrar |
| 5 | Wait for login | PASS | Header shows avatar "M" instead of "Entrar" |
| 6 | Open cart drawer | PASS | Cart opened via Carrinho button |
| 7 | Snapshot cart items | PASS | Cart had 8 items pre-existing (4 stores: VIHE, Frambo, Tarpe, Modify Brasil LTDA) |
| 8 | Remove ALL items | PASS | Removed 8 items one by one with 1s wait between each |
| 9 | Verify cart empty | PASS | "Seu Carrinho (0)" and "Seu carrinho esta vazio" confirmed |
| 10 | Close cart drawer | PASS | Clicked X button |
| 11 | Navigate to Frambo store | PASS | /loja/frambo loaded |
| 12 | Verify Frambo heading | PASS | "Frambo" heading visible, 3 products listed |
| 13 | Click Shortdoll Basic | PASS | Navigated to product page |
| 14 | Select available size PP | PASS | PP selected (P and GG were disabled/esgotados) |
| 15 | Click ADICIONAR AO CARRINHO | PASS | Item added |
| 16 | Wait 2s for sync | PASS | Server sync completed |
| 17 | Navigate back to Frambo | PASS | Cart badge showed "1" |
| 18 | Click Pijama Curto Classic | PASS | Navigated to product page |
| 19 | Select available size P | PASS | P selected (PP and M were disabled) |
| 20 | Click ADICIONAR AO CARRINHO | PASS | Item added |
| 21 | Wait 2s for sync | PASS | Server sync completed |
| 22 | Navigate back to Frambo | PASS | Cart badge showed "2" |
| 23 | Click Camisola Sabrina | PASS | Navigated to product page |
| 24 | Select available size M | PASS | M selected (P, M, G all available) |
| 25 | Click ADICIONAR AO CARRINHO | PASS | Item added |
| 26 | Wait 2s for sync | PASS | Server sync completed |
| 27 | Open cart drawer | PASS | Cart auto-opened after add |
| 28 | Verify cart shows 3 items | PASS | "Seu Carrinho (3)" confirmed |
| 29 | Verify all 3 Frambo products | PASS | Shortdoll Basic (Azul/PP), Pijama Curto Classic (Azul/P), Camisola Sabrina (Laranja/M) |
| 30 | Screenshot cart 3 items | PASS | cart-3-items-before-logout.png |
| 31 | Close cart drawer | PASS | Clicked X |
| 32 | Click profile menu | PASS | Dropdown opened with "Sair" option |
| 33 | Snapshot logout button | PASS | "Sair" button found at bottom of dropdown |
| 34 | Click logout | PASS | Clicked "Sair" |
| 35 | Wait for redirect | PASS | Redirected to homepage |
| 36 | Verify logged out | PASS | Header shows "Entrar" instead of avatar |
| 37 | Click Entrar | PASS | Login modal opened |
| 38 | Fill credentials and login | PASS | Email/password filled, clicked Entrar |
| 39 | Wait for login | PASS | Avatar "M" visible again, redirected to /minha-conta/favoritos |
| 40 | Open cart | PASS | Clicked Carrinho button |
| 41 | Verify cart STILL shows 3 | PASS | "Seu Carrinho (3)" confirmed after logout/login |
| 42 | Verify same 3 products | PASS | Pijama Curto Classic (Azul/P), Camisola Sabrina (Laranja/M), Shortdoll Basic (Azul/PP) — all from Frambo, subtotal R$ 643,73 |
| 43 | Screenshot after relogin | PASS | cart-3-items-after-relogin.png |
| 44 | CRITICAL TEST 1 | PASS | Cart persisted after logout/login |
| 45 | Remove one item | PASS | Removed Pijama Curto Classic |
| 46 | Wait 2s for sync | PASS | Server sync completed |
| 47 | Verify cart shows 2 | PASS | "Seu Carrinho (2)" with Camisola Sabrina + Shortdoll Basic |
| 48 | Close cart | PASS | Clicked X |
| 49 | Logout | PASS | Clicked Sair, header shows "Entrar" |
| 50 | Login again | PASS | Filled credentials, logged in successfully |
| 51 | Open cart | PASS | Clicked Carrinho button |
| 52 | Verify cart shows 2 | PASS | "Seu Carrinho (2)" — removed item did NOT come back |
| 53 | Screenshot | PASS | cart-2-items-after-remove-relogin.png |
| 54 | CRITICAL TEST 2 | PASS | Removed items stay removed after logout/login |

## Testes Criticos

| Test | Status | Detalhe |
|------|--------|---------|
| Cart persists after logout/login | PASS | Added 3 items from Frambo (Shortdoll Basic, Pijama Curto Classic, Camisola Sabrina). After logout and re-login, all 3 items were still in the cart with correct variants, quantities, and prices. Subtotal R$ 643,73 matched exactly. |
| Removed items stay removed after logout/login | PASS | Removed Pijama Curto Classic (Azul/P, R$ 265,91). Cart went from 3 to 2 items. After logout and re-login, cart still showed 2 items (Camisola Sabrina + Shortdoll Basic). Subtotal R$ 377,82. The removed item did NOT reappear. |

## Screenshots

- `cart-3-items-before-logout.png` — Cart with 3 Frambo items before first logout
- `cart-3-items-after-relogin.png` — Cart still showing 3 items after logout/login (Critical Test 1)
- `cart-2-items-after-remove-relogin.png` — Cart showing 2 items after remove+logout/login (Critical Test 2)

## Notas

- **Estado inicial do carrinho:** O usuario tinha 8 itens pre-existentes de 4 lojas diferentes (VIHE, Frambo, Tarpe, Modify Brasil LTDA). Todos foram removidos com sucesso antes de iniciar o teste.
- **Disponibilidade de tamanhos:** Alguns tamanhos estavam esgotados: Shortdoll Basic (P e GG esgotados), Pijama Curto Classic (PP e M esgotados). O teste selecionou tamanhos disponiveis com sucesso.
- **Carrinho local apos logout:** Apos o logout, o badge do carrinho no header continuou mostrando "2" (do cache local). Isso nao afeta o teste pois ao re-logar, o carrinho foi reconciliado com o servidor e manteve os 2 itens corretos.
- **Redirect apos login:** O segundo login redirecionou para /minha-conta/favoritos (comportamento padrao quando logando a partir da pagina de favoritos). O carrinho foi verificado com sucesso a partir dessa pagina.
- **Tempo de execucao:** Todos os waits de 1-3 segundos foram suficientes para a sincronizacao servidor-cliente.
- **Conclusao:** O refactor server-authoritative do carrinho esta funcionando corretamente. Items persistem no servidor, sobrevivem ao ciclo de logout/login, e remocoes sao respeitadas apos re-autenticacao.

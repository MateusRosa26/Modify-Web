# Guia de Verificação — 10 Tasks (Fevereiro 2026)

Todas as tasks foram implementadas e passaram em `npx tsc --noEmit` sem erros.

---

## Task 1 — Seções: notificações exibindo sucesso mesmo com erro

**Arquivo:** `src/pages/seller/store/sections/StoreSections.tsx`

**Como verificar:**
1. Acesse o painel do vendedor → Loja → Seções.
2. Tente salvar produtos em uma seção com uma conta sem permissão de escrita no banco (ou desconecte a rede temporariamente).
3. **Antes:** aparecia "Salvo com sucesso!" mesmo com erro de banco.
4. **Agora:** deve aparecer uma notificação de erro com a mensagem real da falha.
5. Fluxo feliz: com conexão normal, salvar seção → notificação de sucesso ainda aparece corretamente.

---

## Task 2 — Seções: identificador visual de seção padrão vs custom

**Arquivo:** `src/pages/seller/store/sections/StoreSections.tsx` + `StoreSections.css`

**Como verificar:**
1. Acesse painel do vendedor → Loja → Seções.
2. Ao lado do título de cada seção, deve aparecer uma badge:
   - **"Padrão"** (azul claro) para seções do tipo `AUTO` (geradas automaticamente por categoria).
   - **"Custom"** (roxo claro) para seções manuais ou de filtro.
3. Passe o mouse sobre a badge para ver o tooltip explicativo.

---

## Task 3 — Produtos: modal de confirmação sempre redireciona para /produtos

**Arquivo:** `src/pages/seller/products/wizard/ProductFormSinglePage.tsx`

**Como verificar:**
1. Acesse painel do vendedor → Produtos → crie ou edite um produto.
2. Salve o produto com sucesso — o modal de sucesso deve aparecer.
3. **Teste A:** Clique no botão principal do modal (ex.: "Ver meus produtos") → deve redirecionar para `/seller/products`.
4. **Teste B:** Feche o modal clicando no **X**, no backdrop, ou pressionando **ESC** — deve também redirecionar para `/seller/products`.
5. **Antes:** fechar via X/ESC/backdrop não redirecionava.

---

## Task 4 — Produtos: modal bloqueio de deletar cor custom em uso

**Arquivo:** `src/pages/seller/products/wizard/steps/ColorStep.tsx`

**Como verificar:**
1. Cadastre uma cor customizada em um produto e adicione estoque para ela.
2. Tente deletar essa cor customizada (modo de exclusão ativo na paleta de cores).
3. **Esperado:** modal de aviso informando que a cor está em uso e não pode ser excluída.
4. Com uma cor customizada que **não** esteja em uso em nenhum estoque, a exclusão deve funcionar normalmente.

---

## Task 5 — Produtos: duplicar produto — editar preço e nome no modal

**Arquivos:** `src/hooks/product/useSellerProducts.ts` + `src/pages/seller/products/list/MyProducts.tsx`

**Como verificar:**
1. Acesse painel do vendedor → Produtos.
2. Clique no botão "Duplicar" de qualquer produto.
3. O modal de duplicação agora tem **dois campos editáveis**:
   - **Nome:** pré-preenchido com "Cópia de [nome do produto]" (editável).
   - **Preço (R$):** pré-preenchido com o preço original (editável).
4. Altere o preço e o nome e confirme — o produto duplicado deve ter os novos valores.
5. Tente confirmar com preço zerado ou inválido → deve exibir mensagem de validação.

---

## Task 6 — Layout Site: melhorar mensagem default da loja vazia

**Arquivo:** `src/pages/store/StorePage.tsx` + `StorePage.css`

**Como verificar:**
1. Acesse a página pública de uma loja que não tem seções ou produtos configurados
   (ex.: URL `/store/[slug-da-loja-vazia]`).
2. **Antes:** exibia apenas "Nenhuma seção disponível no momento." em texto simples.
3. **Agora:** exibe um card estilizado com:
   - Ícone 🛍️
   - Título "Esta loja ainda está sendo preparada"
   - Descrição explicativa
   - Link "Explorar outras lojas →" apontando para `/explore/stores`

---

## Task 7 — Layout Site: "Ver mais" progressivo com mais de 8 produtos na categoria

**Arquivo:** `src/pages/store/StorePage.tsx`

**Como verificar:**
1. Acesse a página pública de uma loja que tenha uma seção com **mais de 8 produtos**.
2. Inicialmente, apenas 8 produtos são exibidos.
3. Clique em **"Ver mais X produto(s)"** — os próximos produtos são carregados em lote (sem reload).
4. Continue clicando até ver todos os produtos — o botão "Ver mais" desaparece quando todos estão visíveis.
5. O botão **"Ver menos"** aparece quando mais de 8 produtos estão visíveis — clicá-lo volta para os 8 iniciais.
6. **Antes:** era um toggle binário (mostrar todos / mostrar menos).

---

## Task 8 — Pedidos: ajustar modal "Etiqueta comprada com sucesso"

**Arquivo:** `src/components/orders/OrderCard.tsx`

**Como verificar:**
1. Acesse painel do vendedor → Pedidos.
2. Em um pedido com pagamento confirmado, clique em **"Anexar NF-e"** e faça o upload de um arquivo.
3. **Antes:** aparecia um `alert()` nativo do browser (caixa cinza do sistema operacional).
4. **Agora:** aparece o `AlertModal` estilizado do design system:
   - **Sucesso:** título "Etiqueta comprada com sucesso!" com botão OK e fechamento automático após 4 segundos.
   - **Erro:** título "NF-e enviada — erro na etiqueta" com a mensagem de erro detalhada.

---

## Task 9 — Pedidos: modal ao gerar etiqueta sem NF-e anexada

**Arquivo:** `src/components/orders/OrderCard.tsx`

**Como verificar:**
1. Acesse painel do vendedor → Pedidos.
2. Localize um pedido em status `PAYMENT_CONFIRMED`, `IN_PRODUCTION`, `READY_TO_SHIP` ou `SHIPPED` que **não tenha NF-e anexada** e cuja etiqueta ainda não foi comprada.
3. O botão **"Gerar Etiqueta"** agora é exibido mesmo sem etiqueta comprada.
4. Ao clicar nesse botão sem NF-e anexada, aparece um `AlertModal` de aviso:
   - Título: "NF-e necessária para gerar etiqueta"
   - Mensagem explicativa sobre o requisito de NF-e.
   - Botão principal **"Entendi"** → abre diretamente o modal de upload de NF-e.
   - Botão secundário **"Fechar"** → apenas fecha o aviso.

---

## Task 10 — Site-Usuário: melhorar página de pedido concluído

**Arquivo:** `src/pages/user/orders/UserOrderStatus.tsx` + `UserOrderStatus.css`

**Como verificar:**
1. Finalize uma compra no marketplace e, após o redirect do Mercado Pago, observe a página de status.
2. Alternativamente, acesse `/user/orders/[uuid]?status=approved` diretamente.

**Melhorias visíveis:**

| Item | Antes | Agora |
|------|-------|-------|
| Cor primária | Azul genérico (`#4A90E2`) | Peach/laranja da marca (`#e6a57e`) |
| Título (aprovado) | "Pagamento Aprovado!" | "Pedido Confirmado!" |
| Borda superior | Nenhuma | Linha colorida por status |
| Próximos passos | Ausente | Seção "Próximos Passos" com 3 etapas (só quando `approved`) |
| IDs exibidos | Número do Pedido + ID do Pagamento + ID da Ordem | ID do Pedido + ID do Pagamento (merchant_order_id removido) |
| Label do UUID | "Número do Pedido" (incorreto) | "ID do Pedido" (correto) |
| Botão "Ver Todos os Pedidos" | "Ver Todos os Pedidos" | "Meus Pedidos" |
| Link home | "Voltar para Home" | "Voltar para a loja" |
| Descrição (pending) | Genérica | Menciona boleto/Pix e prazo de 1 dia útil |

3. Verifique os outros estados:
   - `?status=pending` → ícone amarelo, mensagem sobre boleto/Pix, sem "Próximos Passos".
   - `?status=rejected` → ícone vermelho, instrução para verificar dados do cartão.
   - `?status=cancelled` → ícone cinza, instrução para tentar novamente.

---

## Compilação TypeScript

Para confirmar que nenhuma das mudanças introduziu erros de tipo:

```bash
npx tsc --noEmit
```

Deve executar sem nenhuma saída (exit code 0).

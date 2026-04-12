# Guia de Verificação — Batch 3 (Fevereiro 2026)

> **Todas as alterações foram compiladas sem erros (`npx tsc --noEmit` retornou 0).**
> Use este guia para conferir visualmente cada tarefa no ambiente de desenvolvimento.

---

## Como preparar o ambiente

```bash
npm run dev   # inicia em http://localhost:8080
```

Faça login como **vendedor** para as tasks de Produtos e Pedidos.
Faça login como **comprador** para a task de Pedido do Usuário.

---

## Task #16 — Deletar cores customizadas utilizadas  ok 

**Arquivo:** `src/pages/seller/products/wizard/steps/ColorStep.tsx`

### Como testar
1. Cadastre um produto com uma cor customizada.
2. **Archive** esse produto (Meus Produtos → Ocultar → Arquivar).
3. Vá em Gerenciar Cores e tente deletar essa cor.
4. **Esperado:** a cor pode ser deletada sem erro (produtos arquivados não bloqueiam).
5. Repita com um produto **ativo** — deve exibir o modal de bloqueio.

---

## Task #17 — Modal de criação de cor customizada  ok 

**Arquivo:** `src/pages/seller/products/wizard/steps/ColorStep.tsx`
**CSS:** `src/pages/seller/products/wizard/ProductWizard.css`

### Como testar
1. Acesse o wizard de criação/edição de produto → Passo "Cores".
2. Clique em **"+ Criar cor customizada"**.
3. **Esperado:**
   - Modal flutuante (overlay) aparece sobre a tela.
   - Paleta rápida com 16 cores pré-definidas.
   - Preview em tempo real com nome e cor exibidos.
   - Input de hex + color picker funcionais.
   - Ao selecionar uma cor da paleta, os campos são preenchidos automaticamente.
4. Fechar modal sem salvar não cria a cor.

---

## Task #18 — Restaurar produtos arquivados  ok 

**Arquivo:** `src/pages/seller/products/list/MyProducts.tsx`

### Como testar
1. Acesse **Meus Produtos** no painel do vendedor.
2. Filtre por status **"Arquivado"**.
3. **Esperado:** produtos arquivados aparecem com botão **"Restaurar"**.
4. Clique em **"Restaurar"** → produto deve mudar para status ACTIVE.
5. O botão **"Ocultar"** deve aparecer para produtos ativos, **"Mostrar"** para inativos.

---

## Task #19 — Feedback de NF-e anexada com sucesso

**Arquivo:** `src/components/orders/InvoiceUploadModal.tsx`

### Como testar
1. Acesse **Gerenciamento de Pedidos** → selecione um pedido com pagamento confirmado.
2. Clique em **"Anexar NF-e"**.
3. Selecione um PDF válido (≤ 10 MB) e clique **"Enviar NF-e"**.
4. **Esperado:** após o upload, aparece um modal de sucesso com:
   - Ícone ✓ e tipo "success"
   - Título: **"NF-e anexada com sucesso!"**
   - Mensagem informando que o comprador pode visualizar.
5. O modal fecha ao clicar "OK".

---

## Task #20 — Cancelar pedido funcionando ponderar sobre

**Arquivo:** `src/components/orders/OrderDetailsModal.tsx`
**Arquivo:** `src/pages/seller/orders/OrdersManagement.tsx`

### Como testar
1. Acesse **Gerenciamento de Pedidos** → abra um pedido com status `PAYMENT_CONFIRMED`, `IN_PRODUCTION` ou `READY_TO_SHIP`.
2. Nas Ações Disponíveis, o botão **"Cancelar Pedido"** deve estar visível (borda vermelha).
3. Clique em **"Cancelar Pedido"**.
4. **Esperado:** modal de confirmação aparece (AlertModal tipo "warning") com:
   - Título: "Cancelar pedido?"
   - Botão principal: "Cancelar Pedido"
   - Botão secundário: "Voltar"
5. Confirmar deve mudar o status do pedido para `CANCELLED`.
6. "Voltar" fecha o modal sem alterar nada.

---

## Task #21 — Botão Suporte com dados do pedido pré-preenchidos  ok

**Arquivo:** `src/components/orders/OrderDetailsModal.tsx`
**Arquivo:** `src/pages/seller/support/SellerSupport.tsx`

### Como testar
1. Acesse **Gerenciamento de Pedidos** → abra qualquer pedido.
2. Nas Ações Disponíveis, clique em **"Suporte"**.
3. **Esperado:** redireciona para Central de Ajuda com o formulário já aberto.
4. O campo **Assunto** deve estar pré-preenchido com: `Problema com o Pedido #[NÚMERO]`.
5. O campo **Descrição** deve ter: `Referente ao pedido #[NÚMERO].` seguido de linha em branco.
6. O seller pode completar e enviar normalmente.

---

## Task #22 — Copy na página de pedidos do vendedor ok

**Arquivo:** `src/pages/seller/orders/OrdersManagement.tsx`
**CSS:** `src/pages/seller/orders/OrdersManagement.css`

### Como testar
1. Acesse **Gerenciamento de Pedidos**.
2. **Esperado:** entre o cabeçalho e os filtros, aparece uma barra horizontal com as etapas do fluxo:
   ```
   Pagamento Confirmado → Anexe a NF-e → Etiqueta Gerada → Poste o Pedido → Concluído
   ```
3. Cada etapa deve ter cor de fundo distinta (azul, laranja, verde, roxo, verde-escuro).

---

## Task #23 — Layout da página de login ok

**Arquivo:** `src/pages/auth/login/LoginPage.tsx`
**CSS:** `src/pages/auth/login/LoginPage.css`

### Como testar
1. Acesse `/login` (sem estar logado).
2. **Esperado:**
   - Fundo com gradiente suave (tons peach/bege).
   - Card centralizado com:
     - Logo **"Modify"** em laranja no topo + tagline "Moda autoral brasileira".
     - Título "Entrar na conta" centralizado.
     - Formulário de login.
     - Divisor "Não tem conta?".
     - Botão **"Cadastrar como Comprador"** (borda laranja, fundo transparente).
     - Botão **"Quero vender na Modify"** (fundo escuro #1a1a1a, texto branco).
   - Rodapé com links: "← Voltar ao site · Termos de Uso · Privacidade".
3. "Modify" no topo é clicável e redireciona para `/`.

---

## Task #24 — Layout da página de resultados de busca Revisar

**Arquivo:** `src/pages/home/MarketplacePage.tsx`
**CSS:** `src/pages/home/marketplace/SearchResults.css`

### Como testar
1. Na página inicial, use a barra de busca e pesquise por qualquer termo (ex: "vestido").
2. **Esperado (com resultados):**
   - Título: `Resultados para "vestido"` + badge cinza com a contagem (ex: "23 produtos").
3. **Esperado (sem resultados):**
   - Busque por um termo que não existe (ex: "xyzabc123").
   - Aparece empty state centralizado com:
     - Ícone 🔍
     - Título "Nenhum produto encontrado"
     - Texto explicativo
     - Tags de sugestão clicáveis: Vestidos, Camisetas, Jaquetas, Calças, Blusas
4. **Esperado (carregando):**
   - Grid de cards skeleton animados (shimmer) aparece enquanto carrega.

---

## Task #25 — Layout da página de detalhes do pedido (usuário)  ok

**Arquivo:** `src/pages/user/orders/UserOrderDetail.tsx`
**CSS:** `src/pages/user/orders/UserOrderDetail.css`

### Como testar
1. Faça login como **comprador**.
2. Acesse **Minha Conta → Meus Pedidos** → clique em qualquer pedido.
3. **Esperado:**
   - Cabeçalho da página com botão **"← Meus Pedidos"** (navega de volta) + título "Detalhes do Pedido".
   - Cards de informação com fundo **branco** (`#fff`) e sombra sutil, destacando-se do fundo cinza da página.
   - Data do pedido sem o prefixo "Data:" (mais clean).
4. Botão de voltar deve navegar para `/user/orders`.

---

## Resumo dos arquivos alterados

| Task | Arquivos |
|------|----------|
| #16 | `src/pages/seller/products/wizard/steps/ColorStep.tsx` |
| #17 | `src/pages/seller/products/wizard/steps/ColorStep.tsx`, `ProductWizard.css` |
| #18 | `src/pages/seller/products/list/MyProducts.tsx` |
| #19 | `src/components/orders/InvoiceUploadModal.tsx` |
| #20 | `src/components/orders/OrderDetailsModal.tsx`, `OrdersManagement.tsx`, `OrdersManagement.css` |
| #21 | `src/components/orders/OrderDetailsModal.tsx`, `src/pages/seller/support/SellerSupport.tsx` |
| #22 | `src/pages/seller/orders/OrdersManagement.tsx`, `OrdersManagement.css` |
| #23 | `src/pages/auth/login/LoginPage.tsx`, `LoginPage.css` |
| #24 | `src/pages/home/MarketplacePage.tsx`, `marketplace/SearchResults.css` |
| #25 | `src/pages/user/orders/UserOrderDetail.tsx`, `UserOrderDetail.css` |

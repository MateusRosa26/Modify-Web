# Verificação das 5 Tasks — Layout Site

> **Pré-requisito:** servidor local rodando em `npm run dev` (porta 8080).
> Estar logado como **usuário comprador** para T1/T3/T4 e como **vendedor** para T2/T5.

---

## T1 — Modal de criar endereço no checkout

**Arquivo alterado:** `src/components/checkout/CheckoutAddressSection.tsx` + `.css`

### Cenário A — Usuário sem endereços cadastrados
1. Faça login como usuário comprador que **não tem endereço cadastrado**
2. Adicione um produto ao carrinho e vá até o checkout (`/checkout`)
3. Na seção "Endereço de Entrega", você deve ver o card cinza com a mensagem e o botão **"Adicionar Endereço"**
4. Clique no botão → o **modal deve abrir** (não redirecionar para outra página)
5. Verifique que o modal tem os campos: Nome do endereço, Nome do recebedor, CEP, Tipo, Logradouro, Complemento, Cidade, UF, checkbox "Padrão"

### Cenário B — Busca de CEP
1. Com o modal aberto, digite um CEP válido no campo CEP (ex: `01310-100`)
2. Clique em **"Buscar"**
3. Os campos Logradouro, Cidade e UF devem ser **preenchidos automaticamente**
4. Teste com um CEP inválido (ex: `00000-000`) → deve aparecer mensagem "CEP não encontrado"

### Cenário C — Criar endereço e auto-selecionar
1. Preencha todos os campos obrigatórios (*)
2. Clique em **"Salvar Endereço"** → botão deve mostrar "Salvando..." durante o processo
3. Após salvar: o modal fecha e o **novo endereço aparece selecionado** (borda laranja) na lista
4. Verifique que o endereço criado aparece também em `/user/addresses`

### Cenário D — Usuário com endereços existentes
1. Login como usuário com endereços já cadastrados
2. Vá ao checkout → a lista de endereços deve aparecer normalmente
3. Clique em **"+ Adicionar Novo Endereço"** → modal deve abrir
4. O botão tem borda tracejada laranja no hover

### Responsividade
- Abra o DevTools → emule um iPhone SE (375px)
- O modal deve aparecer **deslizando de baixo** (bottom sheet), não centralizado
- Todos os campos devem estar em coluna única, botões em largura total

---

## T2 — "Ver mais" na página do vendedor

**Arquivo alterado:** `src/pages/store/StorePage.tsx` + `.css`

### Pré-requisito
- Acesse uma loja que tenha **mais de 8 produtos** em pelo menos uma seção
  (ex: `/store/{id}` de um vendedor com estoque grande)

### Verificações
1. No header da seção com muitos produtos, deve aparecer **"X de Y produtos"** em cinza à direita do título (ex: "8 de 15 produtos")
2. Abaixo da grade de produtos, deve aparecer uma **barra de progresso fina cor laranja** mostrando quantos % estão visíveis
3. O botão **"Ver mais X produto(s)"** deve ter:
   - Fundo `#fef7f2` (laranja muito claro)
   - Texto laranja `#D4946B`
   - Hover: fundo laranja sólido + texto branco
4. Clique em "Ver mais" → mais produtos aparecem, a barra de progresso avança, o contador atualiza
5. Após expandir, o botão **"Ver menos"** aparece ao lado (tom cinza discreto)
6. Clique em "Ver menos" → volta para 8 produtos, barra recua

### Seções com ≤ 8 produtos
- Seções com até 8 produtos **não devem mostrar** contador, barra nem botões — comportamento inalterado

---

## T3 — Filtro de datas na página de pedidos do usuário

**Arquivo alterado:** `src/pages/user/orders/UserOrders.tsx` + `.css`

### Verificações
1. Acesse `/user/orders`
2. Abaixo do select de status, deve aparecer uma **linha de chips**: `Todos · Últ. 7 dias · Últ. 30 dias · Este mês · Mês passado`
3. O chip ativo tem fundo laranja sólido + texto branco
4. Clique em **"Últ. 7 dias"** → lista filtra para pedidos dos últimos 7 dias
5. Combine com o filtro de status (ex: "Enviado" + "Últ. 30 dias") → filtragem dupla funciona
6. A paginação deve resetar para a página 1 ao trocar qualquer filtro

### Empty state com filtros
1. Selecione um status + período sem pedidos
2. A mensagem deve ser: **"Nenhum pedido encontrado para os filtros selecionados."**
3. Deve aparecer o botão **"Limpar filtros"** em laranja
4. Clicar em "Limpar filtros" reseta status → "Todos" e data → "Todos"

### Responsividade
- Em 375px os chips devem quebrar em 2 linhas se necessário (flex-wrap)
- Fonte menor (11.5px) em telas ≤ 480px

---

## T4 — Ajustar status dos pedidos

**Arquivo alterado:** `src/pages/user/orders/UserOrders.css`

### Verificações visuais dos badges
Tenha pedidos em diferentes status ou use o DevTools para inspecionar. Cada badge deve ter:

| Status | Fundo | Texto | Descrição visual |
|--------|-------|-------|-----------------|
| Ag. Pagamento | amarelo claro `#fef3c7` | âmbar `#b45309` | ponto + texto |
| Pag. Confirmado | azul claro `#e0f2fe` | azul `#0369a1` | — |
| Em Produção | rosa claro `#fce7f3` | rosa escuro `#9d174d` | — |
| Pronto p/ Envio | azul `#dbeafe` | azul escuro `#1d4ed8` | — |
| Enviado | roxo claro `#ede9fe` | roxo `#6d28d9` | — |
| Entregue | verde claro `#d1fae5` | verde escuro `#065f46` | — |
| Concluído | verde mais escuro `#bbf7d0` | verde muito escuro `#14532d` | diferente de Entregue |
| Cancelado | vermelho `#fee2e2` | vermelho escuro `#991b1b` | — |
| Reembolsado | **laranja** `#ffedd5` | laranja escuro `#c2410c` | ≠ cancelado |
| Em Disputa | amarelo suave `#fef9c3` | marrom `#713f12` | — |

### Ponto de status (dot)
- Cada badge deve ter um **ponto circular** antes do texto (pseudo-elemento `::before`)
- O ponto tem a mesma cor do texto, 5px de diâmetro

### Labels
- Os labels agora são mais curtos: "Ag. Pagamento" (não "Aguardando Pagamento"), "Pronto p/ Envio", "Pag. Confirmado"
- O select de filtro também usa os labels curtos

---

## T5 — Copy na página de pedidos do vendedor

**Arquivo alterado:** `src/pages/seller/orders/OrdersManagement.tsx` + `.css`

### Card de instrução NF-e
1. Acesse a área do vendedor → Pedidos (`/area-do-vendedor/pedidos`)
2. Abaixo do banner de workflow (as etapas coloridas), deve aparecer um **card laranja claro** com borda esquerda laranja sólida
3. O card deve conter:
   - Ícone 📄
   - Título: **"O que fazer quando receber um pedido?"**
   - Lista numerada com 4 passos (confirmar, emitir NF-e, aguardar etiqueta, postar)
   - Alerta no rodapé: **"⏱ Emita em até 3 dias úteis após o pagamento..."**

### Empty state melhorado
1. Aplique filtros que não retornem pedidos (ex: status "Reembolsado" + período sem pedidos)
2. O estado vazio deve mostrar:
   - Ícone 📦 grande
   - Título **"Nenhum pedido encontrado"**
   - Texto contextual: **"Nenhum pedido corresponde aos filtros selecionados..."**
3. Sem filtros ativos e sem pedidos, o texto deve ser: **"Seus pedidos aparecerão aqui assim que um comprador finalizar uma compra..."**

### Responsividade
- Em 768px o card de NF-e ocupa largura total, o ícone 📄 some (oculto em mobile para economizar espaço)
- O conteúdo e o alerta ficam em coluna única

---

## Checklist geral

- [ ] T1 — Modal abre ao clicar em "Adicionar Endereço" (sem redirect)
- [ ] T1 — Busca de CEP funciona e preenche campos automaticamente
- [ ] T1 — Novo endereço é auto-selecionado após salvar
- [ ] T1 — Modal é bottom sheet em mobile (≤ 480px)
- [ ] T2 — Contador "X de Y produtos" visível quando seção > 8 itens
- [ ] T2 — Barra de progresso avança ao clicar "Ver mais"
- [ ] T2 — Botão "Ver mais" com brand colors, hover branco
- [ ] T2 — Seções com ≤ 8 produtos não exibem barra nem contador
- [ ] T3 — Chips de período aparecem abaixo do select de status
- [ ] T3 — Filtragem dupla (status + data) funciona corretamente
- [ ] T3 — Botão "Limpar filtros" aparece no empty state e funciona
- [ ] T4 — Cada status tem cor única e distinta
- [ ] T4 — "Reembolsado" é laranja (não vermelho igual ao cancelado)
- [ ] T4 — Ponto de status visível antes do texto em cada badge
- [ ] T5 — Card de instrução NF-e visível na página de pedidos do vendedor
- [ ] T5 — Empty state com ícone e texto contextual diferente por situação

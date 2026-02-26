# Verificação de Tasks — Batch 4 (Fev/2026)

> Guia de testes para as 5 tasks implementadas na sessão de 26/02/2026.

---

## T1 — Banners Horizontais Rotativos na Loja do Vendedor

### O que foi feito
- Colunas `banner_2` e `banner_3` adicionadas em `seller_profiles` via migration
- Página de configurações da loja: upload independente para cada um dos 3 banners
- Página pública da loja: carrossel automático que avança a cada 4 s, com setas e dots de navegação

### Passo a passo para testar

#### Upload dos banners (painel do vendedor)
1. Fazer login como **vendedor**
2. Ir em **Minha Loja → Configurações da Loja** (`/seller/store/settings`)
3. Localizar a seção **"Banners Horizontais"** — deve exibir **3 campos de upload em grade**
4. Fazer upload de uma imagem diferente em cada campo (Banner 1, Banner 2, Banner 3)
5. Clicar em **Salvar** e confirmar que não há erros de toast

#### Verificação na página pública
6. Acessar a página pública da loja (`/store/<id>`)
7. Confirmar que o **carrossel aparece no topo** com a primeira imagem visível
8. Aguardar ~4 segundos — o banner deve **avançar automaticamente** para o próximo
9. Passar o mouse sobre o banner — a **rotação deve pausar**
10. Clicar nas **setas (‹ ›)** e navegar entre os banners manualmente
11. Clicar nos **dots** na parte inferior do banner e confirmar que o slide correto é exibido

#### Casos edge
- Loja com **apenas 1 banner** (apenas `cover_image` preenchido): não devem aparecer setas nem dots, apenas a imagem estática
- Loja **sem nenhum banner**: a seção de hero não deve ser renderizada

---

## T2 — Opções Pré-preenchidas na Tabela Custom de Tamanho --> tem que alterar pagina tabelas

### O que foi feito
- `CreateSizeTableModal` corrigido: o flag `userHasEdited` só era ativado quando havia linhas com nome não-vazio, impedindo que os defaults (PP, P, M, G, GG) fossem exibidos ao abrir o editor

### Passo a passo para testar

1. Fazer login como **vendedor**
2. Ir em **Produtos → Novo Produto** e avançar até a etapa de **Tamanhos**
   - Pré-requisito: a categoria/subcategoria selecionada deve ter uma tabela de tamanhos associada (ex.: Camisetas, Calças)
3. Clicar em **"+ Criar Nova Tabela"**
4. O modal de criação deve abrir com o editor de tamanhos
5. ✅ **Verificar** que as linhas da tabela já aparecem **pré-preenchidas** com os tamanhos padrão (ex.: PP, P, M, G, GG)
6. Confirmar que é possível editar os tamanhos e adicionar/remover linhas normalmente

#### O que NÃO deve acontecer
- Editor abrindo completamente vazio sem nenhum tamanho pré-preenchido

---

## T3 — Criar Tabela Custom pela Página de Criação de Produto

### O que foi feito
- `SizeStep` corrigido: ao criar uma tabela nova, o código aguardava o cache do React Query atualizar antes de selecioná-la automaticamente (via `pendingTableId` + `useEffect`)

### Passo a passo para testar

1. Fazer login como **vendedor**
2. Ir em **Produtos → Novo Produto**, preencher os dados básicos e avançar até a etapa de **Tamanhos**
3. Clicar em **"+ Criar Nova Tabela"**
4. Preencher o nome da tabela e confirmar os tamanhos desejados
5. Clicar em **Salvar** (ou o botão de criar) no modal
6. ✅ **Verificar** que, após fechar o modal, a **nova tabela aparece automaticamente selecionada** na etapa de Tamanhos
7. ✅ **Verificar** que as checkboxes de tamanho da nova tabela estão visíveis e funcionais

#### O que NÃO deve acontecer
- Após criar a tabela, a etapa de Tamanhos ficar vazia sem mostrar os tamanhos da nova tabela
- Precisar navegar para outra etapa e voltar para que a tabela apareça

---

## T4 — Restrição: Vendedor Não Pode Comprar

### O que foi feito
- `ProductDetailsPage` detecta se o usuário logado é vendedor (via query em `seller_profiles`)
- Botões de compra ficam desabilitados com a mensagem "Vendedores não podem realizar compras"

### Passo a passo para testar

#### Conta de vendedor (deve bloquear)
1. Fazer login como **vendedor**
2. Acessar a página de qualquer produto (`/product/<slug>`)
3. ✅ **Verificar** que o botão **"ADICIONAR AO CARRINHO"** exibe o texto **"INDISPONÍVEL PARA VENDEDORES"** e está desabilitado (cursor `not-allowed`)
4. ✅ **Verificar** que o botão **"COMPRAR AGORA"** também está desabilitado com o título *"Vendedores não podem realizar compras"* ao passar o mouse
5. ✅ **Verificar** que a barra sticky do rodapé (StickyCTABar) também está desabilitada com a mensagem correta

#### Conta de usuário comum (deve permitir)
6. Fazer logout e logar como **usuário comum** (não vendedor)
7. Acessar o mesmo produto
8. ✅ **Verificar** que os botões estão habilitados normalmente

#### Sem login
9. Fazer logout e acessar o produto sem autenticação
10. ✅ **Verificar** que os botões funcionam normalmente (abre modal de login ao clicar)

---

## T5 — Código Sequencial do Número do Pedido

### O que foi feito
- Migration criou a sequence `order_number_seq` e um trigger `BEFORE INSERT` na tabela `orders`
- Todos os pedidos novos recebem automaticamente um número no formato `MOD-000001`
- Pedidos existentes com `order_number = null` foram retroativamente numerados

### Passo a passo para testar

#### Verificar pedidos existentes (Supabase Dashboard)
1. Acessar o **Supabase Dashboard → Table Editor → orders**
2. Verificar a coluna `order_number`
3. ✅ Confirmar que **nenhuma linha tem `order_number = null`**
4. ✅ Confirmar que os valores estão no formato `MOD-000001`, `MOD-000002`, etc.

#### Verificar pedidos existentes (painel admin)
1. Fazer login como **admin**
2. Ir em **Pedidos / Vendas**
3. ✅ Confirmar que todos os pedidos exibem um número de pedido visível (ex.: `MOD-000001`)

#### Testar criação de novo pedido
1. Fazer login como **usuário comum**
2. Adicionar um produto ao carrinho e finalizar uma **compra de teste**
3. Após a confirmação do pedido, verificar no painel ou no banco:
4. ✅ O novo pedido deve ter um `order_number` no formato `MOD-XXXXXX`, com número maior que os anteriores
5. ✅ Confirmar que o número é exibido no e-mail de confirmação ou na página de detalhes do pedido do usuário

#### Query SQL de verificação rápida (Supabase SQL Editor)
```sql
-- Verificar se há pedidos sem número
SELECT COUNT(*) AS sem_numero FROM orders WHERE order_number IS NULL;
-- Resultado esperado: 0

-- Ver os 10 pedidos mais recentes com seus números
SELECT id, order_number, created_at, status
FROM orders
ORDER BY created_at DESC
LIMIT 10;
```

---

## Resumo Rápido

| Task | Onde testar | Status esperado |
|------|-------------|-----------------|
| T1 — Banners rotativos | `/seller/store/settings` + `/store/<id>` | Carrossel funciona com 2–3 banners |
| T2 — Defaults tabela custom | Wizard de produto → etapa Tamanhos → Criar Nova Tabela | Editor abre pré-preenchido |
| T3 — Criar tabela no wizard | Wizard de produto → etapa Tamanhos → Criar e salvar | Tabela selecionada automaticamente |
| T4 — Vendedor não compra | `/product/<slug>` logado como vendedor | Botões desabilitados |
| T5 — Número do pedido | Supabase Dashboard ou painel admin | Formato `MOD-XXXXXX` em todos |

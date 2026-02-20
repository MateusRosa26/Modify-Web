# Guia de Testes Manuais — Tarefas Concluídas

> Gerado em: 2026-02-20
> Branch: shippingfinal

---

## Tarefa 1 — Remover botão "Importar" no Estoque

**Arquivo alterado:** `src/pages/seller/inventory/InventoryManagement.tsx`

**Como testar:**
1. Faça login como vendedor
2. Acesse **Painel do Vendedor → Estoque**
3. Verifique o cabeçalho da página
4. ✅ O botão com ícone de upload ("Importar CSV") **não deve aparecer**

---

## Tarefa 2 — Remover botão "Mover para outra seção"

**Arquivo alterado:** `src/pages/seller/store/sections/StoreSections.tsx`

**Como testar:**
1. Faça login como vendedor
2. Acesse **Painel do Vendedor → Loja → Seções**
3. Expanda qualquer seção que tenha produtos
4. Passe o mouse sobre um produto na lista
5. ✅ O botão de mover (ícone de setas) **não deve aparecer** ao lado do ícone de lixeira

---

## Tarefa 3 — Seção "Baixe o app" → "Em breve"

**Arquivo alterado:** `src/pages/home/HomePage.tsx`

**Como testar:**
1. Acesse a página inicial do marketplace (sem login)
2. Role a página até a seção de CTA (call-to-action) com fundo escuro/colorido
3. ✅ O badge deve mostrar **"EM BREVE"** (não "FAÇA PARTE DA COMUNIDADE MODIFY")
4. ✅ O título deve ser **"App Modify — Em Breve"**
5. ✅ A descrição deve dizer que o app está chegando
6. ✅ O texto abaixo do QR code deve dizer **"Em breve disponível"** (não "Escaneie para baixar")

---

## Tarefa 4 — Contador de seções no wizard de produto (bug "10 de 9")

**Arquivo alterado:** `src/pages/seller/products/wizard/ProductFormSinglePage.tsx`

**Como testar:**
1. Faça login como vendedor
2. Acesse **Painel do Vendedor → Produtos → Criar Produto**
3. Preencha o campo de preço e observe o contador de seções no topo
4. ✅ O contador deve mostrar no máximo **"9 de 9"** (nunca "10 de 9")

---

## Tarefa 5 — Card com desconto continua selecionado após remover desconto

**Arquivo alterado:** `src/pages/seller/products/list/MyProducts.tsx`

**Como testar:**
1. Faça login como vendedor
2. Acesse **Painel do Vendedor → Produtos**
3. Selecione um ou mais produtos usando o checkbox
4. Clique em **"Remover Desconto"**
5. ✅ Após a remoção, os cards devem ser **dessselecionados automaticamente** (nenhum checkbox marcado)

---

## Tarefa 6 — Modal de desconto: erro quando valor fixo ≥ preço do produto

**Arquivo alterado:** `src/pages/seller/products/list/MyProducts.tsx`

**Como testar:**
1. Faça login como vendedor
2. Acesse **Painel do Vendedor → Produtos**
3. Selecione um produto com preço de R$ 100,00
4. Clique em **"Aplicar Desconto"**
5. Selecione tipo **"Valor fixo"**
6. Digite um valor igual ou maior que R$ 100,00 (ex: 100 ou 150)
7. ✅ Deve aparecer mensagem de erro em vermelho abaixo do campo
8. ✅ O botão **"Aplicar Desconto"** deve estar **desabilitado**
9. Digite um valor menor que R$ 100,00 (ex: 30)
10. ✅ A mensagem de erro some e o botão fica habilitado



## Tarefa 7 — Produtos publicáveis sem informações de envio completas

**Arquivo alterado:** `src/pages/seller/products/list/MyProducts.tsx`

**Como testar:**
1. Faça login como vendedor
2. Crie um produto sem preencher as dimensões do pacote (peso, comprimento, largura, altura)
3. Acesse **Painel do Vendedor → Produtos → Inativos** (ou o status do produto)
4. Tente clicar em **"Mostrar"** para publicar o produto
5. ✅ O produto **não deve ser publicado**
6. ✅ Deve aparecer mensagem em vermelho abaixo do card: "⚠️ Preencha as dimensões e peso do pacote antes de publicar."
7. Edite o produto, preencha peso e dimensões, salve
8. Tente clicar em **"Mostrar"** novamente
9. ✅ Agora o produto deve ser publicado com sucesso

---

## Tarefa 8 — Filtros Gênero/Categoria/Subcategoria com dropdown vazio

**Arquivo alterado:** `src/pages/seller/products/list/MyProducts.tsx`

**Como testar:**
1. Faça login como vendedor (que tenha produtos de várias categorias)
2. Acesse **Painel do Vendedor → Produtos**
3. Clique no dropdown **"Categoria"**
4. ✅ Deve mostrar a **lista de categorias** (ex: Camisetas, Calças, Vestidos…)
5. Selecione uma categoria
6. Clique no dropdown **"Subcategoria"**
7. ✅ Deve mostrar as subcategorias da categoria selecionada
8. Clique no dropdown **"Gênero"**
9. ✅ Deve mostrar Feminino, Masculino, Unissex
10. Selecione um gênero e verifique que a lista de produtos é filtrada corretamente

---

## Tarefa 9 — Produtos não removíveis das seções padrão (AUTO)

**Arquivo alterado:** `src/pages/seller/store/sections/StoreSections.tsx`

**Como testar:**
1. Faça login como vendedor
2. Acesse **Painel do Vendedor → Loja → Seções**
3. Localize uma **seção automática** (seção padrão criada automaticamente por categoria, ex: "Camisetas")
4. Expanda a seção para ver os produtos
5. Clique no ícone de **lixeira** de um produto
6. ✅ O produto deve ser **removido da seção** e não deve reaparecer após atualizar a página
7. ✅ O produto ainda deve aparecer no catálogo principal do vendedor (apenas removido da seção)

---

## Tarefa 10 — Botão "Mostrar" em rascunho estava publicando o produto

**Arquivo alterado:** `src/pages/seller/products/list/MyProducts.tsx`

**Como testar:**
1. Faça login como vendedor
2. Crie um produto e salve como **Rascunho (DRAFT)**
3. Acesse **Painel do Vendedor → Produtos → Rascunho**
4. ✅ O botão **"Mostrar"** **não deve aparecer** no card do produto rascunho
5. O produto deve permanecer em Rascunho (somente pode ser publicado pelo editor de produto)
6. **Verificação adicional:** Produtos com status ARCHIVED ou SOLD_OUT também não devem ter o botão "Mostrar"
7. ✅ Somente produtos com status **Ativo** ("Ocultar") ou **Inativo** ("Mostrar") devem ter o botão de alternância

---

---

## Tarefa 11 — Botão inativar nas Seções manda produto para Rascunho em vez de Inativo

**Arquivo alterado:** `src/pages/seller/store/sections/StoreSections.tsx`

**Como testar:**
1. Faça login como vendedor
2. Acesse **Painel do Vendedor → Loja → Seções**
3. Expanda qualquer seção com produtos **Ativos**
4. Clique no ícone de olho (👁) de um produto para inativá-lo
5. ✅ O produto deve mudar para **Inativo** (status `DISCONTINUED`) — não deve ir para Rascunho
6. ✅ O produto deve continuar aparecendo na seção (com indicação visual de inativo)
7. Clique novamente no ícone para reativar
8. ✅ O produto volta ao status **Ativo**

---

## Tarefa 12 — Seções padrão (AUTO) não permitem alterar o nome

**Arquivos alterados:** `src/hooks/store/use-store-sections.ts`

**Como testar:**
1. Faça login como vendedor
2. Acesse **Painel do Vendedor → Loja → Seções**
3. Localize uma **seção automática** (ex: "Camisetas e Tops")
4. Clique no **nome da seção** para editá-lo
5. Altere o nome (ex: para "Minhas Camisetas")
6. Pressione Enter ou clique fora do campo
7. ✅ O nome deve ser salvo e exibido corretamente
8. Atualize a página
9. ✅ O novo nome deve persistir após recarregar

---

## Tarefa 13 — Salvar produto como Rascunho ao editar rascunho existente

**Arquivo alterado:** `src/pages/seller/products/wizard/ProductFormSinglePage.tsx`

**Como testar:**

### Cenário A — Criar novo produto como Rascunho:
1. Faça login como vendedor
2. Acesse **Painel do Vendedor → Produtos → Novo Produto**
3. Preencha o mínimo (nome, descrição, preço, categoria, ao menos 1 cor)
4. Clique em **"Salvar Rascunho"** (botão secundário no header)
5. ✅ Produto deve ser salvo como Rascunho e redirecionar para a lista de produtos

### Cenário B — Editar um produto Rascunho:
1. Acesse **Painel do Vendedor → Produtos → Rascunho**
2. Clique em **"Editar"** em um produto rascunho
3. ✅ Deve aparecer botão **"Salvar Rascunho"** E botão **"Publicar Produto"**
4. Faça alterações e clique em **"Salvar Rascunho"**
5. ✅ O produto deve continuar como Rascunho com as alterações salvas
6. Clique em **"Publicar Produto"**
7. ✅ O produto deve ser publicado (status Ativo)

### Cenário C — Editar produto Ativo:
1. Acesse um produto Ativo e clique em **"Editar"**
2. ✅ Deve aparecer **apenas** o botão **"💾 Salvar Alterações"** (sem "Salvar Rascunho")
3. Faça alterações e salve
4. ✅ O produto continua Ativo com as alterações

---

## Tarefa 14 — Modal de confirmação sempre redireciona para lista de produtos

**Arquivo alterado:** `src/pages/seller/products/wizard/ProductFormSinglePage.tsx`

**Como testar:**
1. Faça login como vendedor e crie/edite qualquer produto
2. Ao salvar com sucesso, o modal de confirmação aparece
3. **Teste botão principal:** Clique em **"Ver Produtos"**
4. ✅ Deve redirecionar para `/seller/products`
5. **Teste botão X (fechar):** Salve novamente e clique no **X** do modal
6. ✅ Deve redirecionar para `/seller/products` (não apenas fechar o modal)

---

## Tarefa 15 — Duplicar produto cria novo produto em vez de editar o original  --> nao ta vindo com as informações preenchidas.

**Arquivo alterado:** `src/pages/seller/products/wizard/ProductFormSinglePage.tsx`

**Como testar:**
1. Faça login como vendedor
2. Acesse **Painel do Vendedor → Produtos**
3. Clique em **"Duplicar"** em qualquer produto
4. No modal, insira um novo nome e clique em **"Duplicar Produto"**
5. ✅ O wizard de criação de produto deve abrir com os dados do produto original
6. ✅ O nome deve ser o novo nome inserido no modal
7. ✅ As dimensões, categoria, cores e tamanhos devem estar preenchidos
8. Clique em **"Publicar Produto"** (ou "Salvar Rascunho")
9. ✅ Um **NOVO produto** deve ser criado — o produto original permanece intacto
10. Verifique na lista que agora existem 2 produtos (original + cópia)

**Cenário de regressão (editar antes de duplicar):**
1. Clique em "Editar" em um produto qualquer
2. Sem salvar, volte para a lista de produtos
3. Clique em "Duplicar" em outro produto
4. ✅ O wizard deve abrir com os dados do produto DUPLICADO (não do editado anteriormente)

---

## Observações Gerais

- Todas as alterações foram validadas com `npx tsc --noEmit` sem erros
- Nenhuma alteração de banco de dados foi realizada
- Para os testes de Tarefa 9, o comportamento esperado pode variar se houver políticas RLS que bloqueiem a inserção na tabela `seller_store_section_products` — nesse caso verificar os logs do Supabase
- Para os testes de Tarefa 12 (renomear seção AUTO), verificar se há permissão RLS de UPDATE na tabela `seller_store_sections` para a coluna `name`

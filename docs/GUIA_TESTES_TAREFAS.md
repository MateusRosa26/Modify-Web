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

## Observações Gerais

- Todas as alterações foram validadas com `npx tsc --noEmit` sem erros
- Nenhuma alteração de banco de dados foi realizada
- Para os testes de Tarefa 9, o comportamento esperado pode variar se houver políticas RLS que bloqueiem a inserção na tabela `seller_store_section_products` — nesse caso verificar os logs do Supabase

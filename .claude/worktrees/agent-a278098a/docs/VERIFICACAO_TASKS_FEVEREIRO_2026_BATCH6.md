# Verificação de Tasks — Batch 6 (Fev/2026)

> Guia de testes para as 5 tasks implementadas na sessão de 27/02/2026 (listas: Produtos, Secoes, Pedidos).

---

## T1 — Editar Produto: Variações não somem ao usar tabela custom

### O que foi feito
- `SizeStep.tsx`: o efeito que sincroniza a tabela de tamanhos com o estado do wizard foi ajustado para **não resetar** `selectedSizes` nem `selectedSizeTable` quando o produto em edição já possui entradas de estoque (`data.stockEntries`).
- Root cause era uma condição de corrida: ao editar, a tabela custom pode não estar carregada no cache do React Query no momento em que o efeito executava, disparando o reset indevidamente.

### Passo a passo para testar

1. Fazer login como **vendedor**
2. Entrar em **Meus Produtos** → editar um produto que utiliza uma tabela de tamanhos **customizada** (criada pelo próprio vendedor)
3. ✅ **Verificar** que a seção **Variações/Estoque** exibe as combinações (cor × tamanho) preenchidas corretamente
4. Sem alterar nada, clicar em **Salvar** (rascunho ou publicar)
5. ✅ **Verificar** que o produto é salvo com o estoque intacto

#### O que NÃO deve acontecer
- Seção de Variações aparecer vazia (sem nenhuma linha de cor/tamanho) ao abrir o produto para edição

---

## T2 — Editar Produto: Alterar categoria deixa subcategoria indefinida

### O que foi feito
- `ProductFormSinglePage.tsx`: adicionada validação em `saveProduct` que bloqueia o salvamento se a **categoria atual possui subcategorias** mas nenhuma subcategoria foi selecionada (`subcategoryId` nulo).
- O hook `useProductSubcategories` é chamado em background para saber se a categoria corrente tem subcategorias disponíveis.
- Ao disparar o bloqueio, um `AlertModal` aparece com botão **"Selecionar subcategoria"** que faz scroll até a seção de subcategoria.

### Passo a passo para testar

1. Fazer login como **vendedor**
2. Editar qualquer produto ativo
3. Na seção **Categoria**, trocar para uma categoria diferente (ex.: de "Camisetas e Tops" para "Calças")
4. **Não selecionar nenhuma subcategoria** na seção de Subcategoria
5. Clicar em **Salvar Rascunho** ou **Publicar**
6. ✅ **Verificar** que um modal de aviso aparece: *"Subcategoria não selecionada — A categoria selecionada possui subcategorias. Por favor, selecione uma subcategoria para o produto."*
7. ✅ **Verificar** que o modal tem botão **"Selecionar subcategoria"** que faz scroll até a seção correta
8. Selecionar uma subcategoria e tentar salvar novamente
9. ✅ **Verificar** que o produto é salvo normalmente

#### Categoria sem subcategorias
10. Trocar para uma categoria que **não possua subcategorias** (se houver)
11. ✅ **Verificar** que o produto salva normalmente sem exigir subcategoria

---

## T3 — Seções da Loja: Notificações corretas de sucesso e erro

### O que foi feito
- `StoreSections.tsx`: todas as operações (criar, editar, toggle de visibilidade) agora usam **exclusivamente** o `setSaveStatus` para feedback ao usuário — os `alert()` nativos foram removidos.
- Adicionadas notificações de **sucesso** para criar e editar seção (toast verde por 3 segundos).
- Corrigido: `handleRemoveProduct` em seções AUTO agora tem verificação de erro após o `delete` no Supabase.
- Toggle de visibilidade agora exibe: *"Seção exibida na loja."* (ao ativar) ou *"Seção ocultada da loja."* (ao ocultar).

### Passo a passo para testar

#### Criar seção
1. Acessar **Painel do Vendedor → Loja → Seções**
2. Clicar em **+ Nova Seção** e preencher o nome
3. Clicar em **Criar**
4. ✅ **Verificar** que aparece notificação verde: *"Seção criada com sucesso!"*

#### Editar seção
5. Clicar no ícone de edição de uma seção existente
6. Alterar o nome e salvar
7. ✅ **Verificar** que aparece notificação verde: *"Seção atualizada com sucesso!"*

#### Toggle de visibilidade
8. Clicar no olho/cadeado de uma seção para **ocultar** da loja
9. ✅ **Verificar** que aparece notificação: *"Seção ocultada da loja."*
10. Clicar novamente para **exibir**
11. ✅ **Verificar** que aparece notificação: *"Seção exibida na loja."*

#### O que NÃO deve acontecer
- `alert()` nativo do navegador aparecer ao criar/editar/toggle seções

---

## T4 — Seções AUTO: Deletar automaticamente seções sem produtos

### O que foi feito
- `ensure-auto-sections.ts`: nova função `cleanupEmptyAutoSections` que remove seções do tipo **AUTO** que não possuem nenhum produto ativo na categoria correspondente.
- `use-store-sections.ts`: a função é chamada automaticamente na inicialização do hook (antes de buscar as seções), silenciando qualquer erro para não bloquear o carregamento.
- Seções **MANUAL** e **FILTER** não são afetadas.

### Passo a passo para testar

1. Ter um produto ativo da categoria "Vestidos" → seção AUTO "Vestidos" existe
2. **Arquivar ou deletar** todos os produtos da categoria "Vestidos"
3. Acessar **Painel do Vendedor → Loja → Seções** (ou recarregar a página)
4. ✅ **Verificar** que a seção "Vestidos" foi automaticamente **removida** da lista
5. ✅ **Verificar** que seções manuais existentes **não foram afetadas**

#### Na loja pública
6. Acessar a página pública da loja antes e depois de remover os produtos
7. ✅ **Verificar** que a seção "Vestidos" não aparece mais na loja pública após remoção dos produtos

---

## T5 — Pedidos: Ajustar modais do fluxo de geração de etiqueta

### O que foi feito
Os 3 modais de notificação do fluxo de etiqueta de envio em `OrderCard.tsx` foram ajustados:

1. **Modal NF-e obrigatória** (`noInvoiceWarning`): botão principal renomeado de *"Entendi"* para **"Anexar NF-e"** (comunica claramente que o clique abre o modal de upload); botão secundário renomeado para *"Agora não"*.

2. **Modal de resultado de compra da etiqueta** (`purchaseAlert`):
   - Sucesso: adicionado botão **"Ok"** (além do autoClose de 4s)
   - Erro: adicionado botão **"Fechar"** (antes não havia botão, apenas o X)

3. **Modal de erro ao gerar etiqueta** (`labelGenError`): já estava correto — mantido com botão *"Abrir Melhor Envio"* e *"Fechar"*.

### Passo a passo para testar

#### Modal sem NF-e
1. Acessar **Painel do Vendedor → Pedidos**
2. Em um pedido com status que ainda não tem etiqueta comprada (ex.: *Pagamento confirmado*), clicar em **Gerar Etiqueta** sem ter anexado NF-e
3. ✅ **Verificar** que o modal de aviso aparece com título *"NF-e necessária para gerar etiqueta"*
4. ✅ **Verificar** que o botão principal diz **"Anexar NF-e"** (não "Entendi")
5. ✅ **Verificar** que clicar em "Anexar NF-e" abre o modal de upload de NF-e
6. ✅ **Verificar** que o botão secundário diz **"Agora não"**

#### Modal de sucesso ao comprar etiqueta
7. Anexar NF-e em um pedido elegível
8. ✅ **Verificar** que o modal de sucesso *"Etiqueta comprada com sucesso!"* aparece com um botão **"Ok"**
9. ✅ **Verificar** que o modal fecha automaticamente após 4 segundos OU ao clicar em "Ok"

#### Modal de erro ao gerar etiqueta
10. Simular falha na geração (se possível) ou verificar que o modal de erro possui:
11. ✅ **Verificar** botão **"Abrir Melhor Envio"** que redireciona para melhorenvio.com.br/remessas
12. ✅ **Verificar** botão **"Fechar"** que dispensa o modal

---

## Resumo Rápido

| Task | Onde testar | Status esperado |
|------|-------------|-----------------|
| T1 — Variações com tabela custom | Editar produto com tabela customizada | Variações preenchidas ao abrir edição |
| T2 — Subcategoria ao trocar categoria | Editar produto → trocar categoria → salvar sem subcategoria | Modal de aviso + scroll para subcategoria |
| T3 — Notificações seções da loja | Painel → Loja → Seções → criar/editar/toggle | Toast verde de sucesso, sem alert() nativo |
| T4 — Limpar seções AUTO vazias | Arquivar todos produtos de uma categoria | Seção AUTO some automaticamente |
| T5 — Modais etiqueta de envio | Painel → Pedidos → fluxo de etiqueta | Botões corretos nos 3 modais |

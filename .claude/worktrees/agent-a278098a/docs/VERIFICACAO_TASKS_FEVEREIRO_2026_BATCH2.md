# Guia de Verificação — 5 Tasks (Fevereiro 2026 — Batch 2)

Todas as tasks passaram em `npx tsc --noEmit` sem erros.

---

## Task 11 — Produtos: alterar categoria não apaga a subcategoria

**Arquivo:** `src/pages/seller/products/wizard/steps/CategoryStep.tsx`

**Como verificar:**
1. Acesse painel do vendedor → Produtos → crie ou edite um produto.
2. No passo de Categoria, selecione qualquer categoria (ex.: "Calças").
3. No passo seguinte (Subcategoria), selecione uma subcategoria (ex.: "Calça Jeans").
4. Volte ao passo de Categoria e troque para outra categoria (ex.: "Vestidos").
5. **Antes:** a subcategoria "Calça Jeans" permanecia salva internamente — o produto era salvo sem subcategoria válida.
6. **Agora:** ao trocar a categoria, `subcategoryId` e `subcategoryName` são limpos automaticamente. O passo de Subcategoria exibirá apenas as subcategorias da nova categoria selecionada, sem pré-seleção inválida.

---

## Task 12 — Pedidos: modal de erro ao gerar etiqueta

**Arquivos:** `src/components/orders/OrderCard.tsx` + `src/components/orders/OrderDetailsModal.tsx`

**Como verificar:**
1. Acesse painel do vendedor → Pedidos.
2. Em um pedido com etiqueta já comprada, clique em **"Gerar Etiqueta"** ou **"Mostrar Etiqueta"**.
3. **Cenário de erro** (ex.: serviço do Melhor Envio fora do ar ou etiqueta expirada):
   - **Antes:** o erro aparecia dentro do modal de etiqueta (que foi projetado para exibir PDF), com link para o Melhor Envio dentro do próprio modal.
   - **Agora:** aparece um `AlertModal` de tipo **erro** com:
     - Título: "Erro ao gerar etiqueta"
     - Mensagem com o detalhe do erro
     - Botão principal **"Abrir Melhor Envio"** → abre `melhorenvio.com.br/remessas` em nova aba
     - Botão secundário **"Fechar"**
4. Quando a URL da etiqueta é obtida com sucesso, o modal de etiqueta continua funcionando normalmente (sem mudança).

---

## Task 13 — Pedidos: botão de visualizar/baixar NF-e estava quebrado   --> corrigir 

**Arquivo:** `src/components/orders/InvoiceUploadModal.tsx`

**Como verificar:**
1. Acesse painel do vendedor → Pedidos.
2. Em um pedido com NF-e já anexada, clique em **"NF-e Anexada"** para abrir o modal.
3. Na lista de NF-es anexadas, clique no ícone de **olho (visualizar)**.
   - **Antes:** abria uma URL pública que retornava 403/404 (bucket privado).
   - **Agora:** gera uma URL assinada válida por 5 minutos e abre o PDF em nova aba.
4. Clique no ícone de **download (baixar)**.
   - **Antes:** o download falhava pelo mesmo motivo.
   - **Agora:** gera URL assinada e inicia o download do arquivo com o nome correto.
5. Verifique que URLs assinadas expiram após ~5 minutos (comportamento esperado do Supabase Storage).

---

## Task 14 — Pedidos: modal de confirmação ao remover NF-e

**Arquivo:** `src/components/orders/InvoiceUploadModal.tsx`

**Como verificar:**
1. Acesse painel do vendedor → Pedidos.
2. Em um pedido com NF-e anexada, clique em **"NF-e Anexada"** para abrir o modal.
3. Clique no ícone de **lixeira (remover)** de uma NF-e.
4. **Antes:** aparecia o `window.confirm()` nativo do sistema operacional (caixa cinza padrão do browser).
5. **Agora:** aparece um `AlertModal` de tipo **warning** com:
   - Título: "Remover NF-e?"
   - Mensagem de aviso mencionando que a ação não pode ser desfeita e que a etiqueta pode ser afetada
   - Botão principal **"Remover"** → confirma e executa a remoção
   - Botão secundário **"Cancelar"** → fecha sem remover
6. Confirme a remoção → a NF-e deve desaparecer da lista.
7. Cancele → a NF-e deve permanecer na lista.

---

## Task 15 — Site-Usuário: cupom exibido nos detalhes do pedido

**Arquivos:** `src/hooks/user/use-user-orders.ts` + `src/pages/user/orders/UserOrderDetail.tsx` + `UserOrderDetail.css`

**Como verificar:**
1. Faça login como usuário comprador.
2. Acesse **Meus Pedidos** → clique em um pedido que teve **cupom de desconto** aplicado.
3. Na seção **"Resumo do Pedido"**, localize a linha de desconto:
   - **Antes:** mostrava apenas `Desconto: - R$ X,XX`
   - **Agora:** mostra `Desconto CODIGO123: - R$ X,XX`, onde `CODIGO123` é a badge verde com o código do cupom utilizado
4. Verifique que a badge aparece em verde suave com o código em maiúsculas.
5. Em pedidos **sem cupom** (onde `discount_amount = 0`), a linha de desconto não é exibida (comportamento inalterado).
6. Em pedidos com desconto mas **sem código de cupom** registrado, a linha mostra apenas `Desconto: - R$ X,XX` sem badge (compatibilidade com pedidos antigos).

---

## Compilação TypeScript

Para confirmar que nenhuma das mudanças introduziu erros de tipo:

```bash
npx tsc --noEmit
```

Deve executar sem nenhuma saída (exit code 0).

# Análise: Compra de Etiqueta Melhor Envio (Hook + Edge Functions / API)

Documento apenas de **análise**. Nenhuma alteração de código foi feita.

---

## 1. Como funciona no hook `use-melhor-envio`

**Arquivo:** `src/hooks/shipment/use-melhor-envio.ts`

O hook expõe três funções. **Nenhuma chama a API do Melhor Envio diretamente**; todas delegam para **Supabase Edge Functions**:

| Função | Edge Function invocada | Body enviado | Retorno esperado |
|--------|------------------------|--------------|------------------|
| `purchaseShippingLabel(orderId)` | `me-shipping-purchase` | `{ order_id: string }` | Resposta com `success`, e em caso de sucesso `data` contendo: `me_order_id`, `me_label_id`, `shipment_ids`, `order_id`, `status` |
| `getShippingLabelPDF(orderId)` | `me-shipping-label-pdf` | `{ order_id: string }` | Conteúdo binário do PDF (tratado como Blob e convertido em URL para download) |
| `downloadShippingLabelPDF(orderId, fileName?)` | Usa `getShippingLabelPDF` | — | Dispara o download do PDF no navegador |

Conclusão: a **compra** da etiqueta e a **obtenção do PDF** dependem totalmente das Edge Functions `me-shipping-purchase` e `me-shipping-label-pdf` no projeto Supabase. O hook apenas as invoca com `order_id`.

---

## 2. Onde está a lógica (Edge Functions)

As Edge Functions **não estão no repositório** (a pasta `supabase/` está vazia). Elas existem apenas no projeto Supabase (deploy no backend).

Para **analisar ou alterar** a implementação:

- **Dashboard Supabase:** Edge Functions do projeto.
- **MCP user-supabase:** `list_edge_functions` (com `project_id`) para listar; `get_edge_function` (com `project_id` e `function_slug`: `me-shipping-purchase` ou `me-shipping-label-pdf`) para ver o código; `deploy_edge_function` para publicar alterações.

Ou seja: a análise da “compra” e da “geração de PDF” no backend passa por essas funções no Supabase, não por código no repo.

---

## 3. Fluxo oficial da API Melhor Envio (referência para o backend)

Documentação: [Introdução à API](https://docs.melhorenvio.com.br/docs/introducao-a-api), [Inserir fretes no carrinho](https://docs.melhorenvio.com.br/reference/inserir-fretes-no-carrinho), [Geração de etiquetas](https://docs.melhorenvio.com.br/reference/geracao-de-etiquetas), [Impressão de etiquetas](https://docs.melhorenvio.com.br/reference/impressao-de-etiquetas).

Ordem típica para **comprar** e depois **imprimir** etiqueta:

1. **Cotação** – `POST /api/v2/me/shipment/calculate` (já usado no checkout em `src/utils/shipping/melhor-envio-api.ts`).
2. **Inserir no carrinho** – `POST /api/v2/me/cart`.
3. **Checkout / pagamento** – conforme documentação do Melhor Envio.
4. **Gerar etiquetas** – `POST /api/v2/me/shipment/generate`.
5. **Impressão (PDF)** – `POST /api/v2/me/shipment/print`.

A Edge Function `me-shipping-purchase` tende a encapsular os passos 2–4 (e persistir no banco, por exemplo em `order_shipments`, os IDs retornados). A `me-shipping-label-pdf` tende a usar o passo 5 com esses IDs para retornar o PDF.

---

## 4. Uso atual no front (OrderCard)

**Arquivo:** `src/components/orders/OrderCard.tsx`

- Para status **`PAYMENT_CONFIRMED`** o card mostra o botão **“Comprar Etiqueta”**.
- Para status **`READY_TO_SHIP`** mostra **“Gerar Etiqueta”**.

No código atual:

- O hook é usado apenas com **`downloadShippingLabelPDF`**; **`purchaseShippingLabel` não é utilizado**.
- O **mesmo** handler (`handleGenerateLabel`) é usado para os dois botões: em ambos os casos só é chamado `downloadShippingLabelPDF(order.id, …)`.
- Ou seja: hoje, tanto “Comprar Etiqueta” quanto “Gerar Etiqueta” apenas tentam baixar o PDF; não há chamada explícita à compra da etiqueta no front.

Isso é uma **observação da análise** (comportamento atual), não uma prescrição de implementação.

---

## 5. Resumo

| Aspecto | Situação |
|--------|----------|
| **Hook** | Só invoca Edge Functions; não fala direto com a API Melhor Envio. |
| **Compra de etiqueta** | Deve ser feita pela Edge Function `me-shipping-purchase` (cart → checkout → generate no Melhor Envio). |
| **PDF da etiqueta** | Deve ser feita pela Edge Function `me-shipping-label-pdf` (impressão/print na API Melhor Envio). |
| **Código das Edge Functions** | Não está no repo; analisar/alterar via Supabase ou MCP user-supabase. |
| **OrderCard** | Oferece “Comprar Etiqueta” e “Gerar Etiqueta”, mas hoje ambos apenas disparam o download do PDF; a compra não é acionada pelo front. |

Para utilizar a etiqueta “de forma correta”, é necessário: (1) que as Edge Functions implementem o fluxo da API (cart → checkout → generate → persistência; depois print para PDF); (2) que o front chame `purchaseShippingLabel` quando for o caso de **comprar** e `downloadShippingLabelPDF` quando for o caso de **gerar/baixar** o PDF, conforme a regra de negócio desejada (esta análise não implementa essa mudança).

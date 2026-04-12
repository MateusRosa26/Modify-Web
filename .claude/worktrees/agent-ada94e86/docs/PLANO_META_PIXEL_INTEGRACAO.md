# Plano: Integração do Meta Pixel no Modify

Este documento descreve como vincular o **Meta Pixel** (ID `743147395262381`) ao site Modify para rastreamento e campanhas no Meta (Facebook/Instagram).

---

## 1. O que você tem

| Item | Uso |
|------|-----|
| **Token de Acesso API de Conversão** | Envio de eventos **no servidor** (Conversions API – CAPI). **Não** deve aparecer no front-end. |
| **Código do Pixel (snippet)** | Carregado no **navegador** (front-end). Inicializa o pixel e dispara eventos no cliente. |
| **ID do Pixel / Dataset** | `743147395262381` – usado no snippet e na CAPI como `data_source_id` (ou pixel_id). |

---

## 2. Duas partes da integração

### 2.1 Pixel no navegador (obrigatório)

- Inserir o **snippet do Meta Pixel** no site para:
  - Carregar `fbevents.js`
  - Chamar `fbq('init', '743147395262381')` e `fbq('track', 'PageView')`
- Em uma **SPA (React)**:
  - O `PageView` do snippet só dispara na primeira carga.
  - Para outras telas, é preciso disparar `fbq('track', 'PageView')` (e outros eventos) manualmente quando as rotas/páginas mudam.

### 2.2 Conversions API – CAPI (recomendado)

- Enviar os **mesmos eventos** (ex.: `Purchase`) do **servidor** para o Meta, usando o **Token de Acesso**.
- Ajuda a:
  - Reduzir impacto de bloqueadores e de privacidade (ex.: iOS).
  - Melhorar atribuição e qualidade dos dados (event matching).
- O **token nunca** deve ir para o front-end; apenas em variáveis de ambiente do **servidor** (ex.: Edge Functions Supabase ou Vercel).

---

## 3. Onde o site já “conversa” com analytics

O projeto já tem um fluxo de analytics unificado:

- **`useAnalyticsUnified`** → para usuários logados usa `useAnalytics` (Supabase); para não logados usa `useAnalyticsConsent` (LGPD).
- Eventos já usados:
  - **product_view** → página de produto
  - **store_view** → página de loja
  - **cart_add** → adicionar ao carrinho (`CartContext` + `ProductDetailsPage`)
  - **order_review** → revisão do pedido no checkout (`CheckoutReviewStep`)
  - **sale** → venda (hoje o `trackSale` existe no hook mas **não** é chamado em nenhum lugar no fluxo de checkout/pagamento)

Fluxo de compra hoje:

1. Carrinho → Checkout (revisão) → **order_review** disparado no `CheckoutReviewStep`
2. Pagamento → `CheckoutPaymentStep` cria o pedido, chama Mercado Pago e **redireciona** para o MP
3. Retorno → usuário volta em **`/user/orders/:id/status`** (`UserOrderStatus.tsx`) com `?status=approved` (ou pending/rejected)
4. **Nenhum** evento “Purchase” ou “sale” é disparado hoje na confirmação de pagamento

Ou seja: para o Meta, precisamos **adicionar** disparos de eventos do Pixel (e opcionalmente CAPI) nesses mesmos pontos, e **definir** onde disparar `Purchase` (na página de status com `status=approved`).

---

## 4. Eventos Meta a implementar

| Evento Meta | Onde disparar no Modify | Dado principal |
|-------------|--------------------------|----------------|
| **PageView** | Carregamento inicial + troca de rota (SPA) | URL / título (opcional) |
| **ViewContent** | Página de produto (quando produto é exibido) | `content_ids`, `content_type`, `value`, `currency` |
| **AddToCart** | Ao adicionar ao carrinho | `content_ids`, `content_type`, `value`, `currency`, `num_items` |
| **InitiateCheckout** | Entrada no checkout (ex.: passo de revisão ou rota `/checkout`) | `value`, `currency`, `num_items` |
| **AddPaymentInfo** | No passo de pagamento (antes de redirecionar ao MP) | `value`, `currency`, `content_ids` |
| **Purchase** | Página de status do pedido quando `status=approved` | `order_id`, `value`, `currency`, `content_ids`, `num_items` |

Os parâmetros (`content_ids`, `value`, etc.) seguem o padrão do [Meta Pixel](https://developers.facebook.com/docs/meta-pixel/reference) e da [Conversions API](https://developers.facebook.com/docs/marketing-api/conversions-api).

---

## 5. Plano de implementação (resumo)

### Fase 1 – Pixel no front-end

1. **Configuração**
   - Criar variável de ambiente **no front** só para o ID do pixel, por exemplo:  
     `VITE_META_PIXEL_ID=743147395262381`  
     (não colocar o token aqui.)
   - Manter o token **apenas** em env do servidor (ex.: Supabase Edge Functions).

2. **Carregar o Pixel**
   - **Opção A:** Colocar o snippet do Meta no `index.html` (no `<head>`), com o ID fixo ou substituído por placeholder e preenchido em build (ex.: script injectado com `VITE_META_PIXEL_ID`).
   - **Opção B (recomendada):** Criar um componente React (ex.: `MetaPixel.tsx`) que:
     - Inclui o script do `fbevents.js` e chama `fbq('init', VITE_META_PIXEL_ID)` e `fbq('track', 'PageView')` na montagem.
     - É renderizado uma vez no app (ex.: em `App.tsx`).
   - Declarar o tipo do `fbq` no `window` (TypeScript) para evitar erros.

3. **PageView em SPA**
   - No mesmo componente ou em um “router listener”, ao mudar de rota disparar:  
     `fbq('track', 'PageView')`  
     (e opcionalmente enviar `page_path`/`page_title` se quiser segmentar por página no Meta).

4. **Eventos de conversão no cliente**
   - **ViewContent:** Na página de produto (ex.: `ProductDetailsPage`), após carregar o produto, chamar `fbq('track', 'ViewContent', { ... })`.
   - **AddToCart:** Onde hoje chama `addToCart`/`trackCartAdd` (ex.: `CartContext` ou `ProductDetailsPage`), adicionar `fbq('track', 'AddToCart', { ... })`.
   - **InitiateCheckout:** No `CheckoutReviewStep` (ou ao montar a rota `/checkout`), chamar `fbq('track', 'InitiateCheckout', { ... })`.
   - **AddPaymentInfo:** No `CheckoutPaymentStep`, antes do `window.location.href = data.init_point`, chamar `fbq('track', 'AddPaymentInfo', { ... })`.
   - **Purchase:** Na página `UserOrderStatus`, quando `status === 'approved'` (e idealmente apenas uma vez por pedido, ex.: `useRef` ou flag), buscar dados do pedido (id já temos na URL; valor/total pode vir da API ou do estado) e chamar `fbq('track', 'Purchase', { order_id, value, currency, content_ids, num_items })`.

5. **Consentimento (LGPD)**
   - O projeto já tem `useAnalyticsConsent`. Decisão possível:
     - Carregar o pixel sempre e só disparar eventos após consentimento; ou
     - Só injetar o script do pixel quando o usuário aceitar analytics (recomendado para conformidade).
   - Se optar por “só após consentimento”, o componente do pixel (ou o provider de analytics) deve checar o consentimento antes de `fbq('init', ...)` e antes de cada `fbq('track', ...)`.

### Fase 2 – Conversions API (servidor)

1. **Onde rodar**
   - Supabase Edge Function (ou Vercel serverless) que recebe um payload (ex.: evento + order_id, value, content_ids, etc.) e envia para a [Conversions API](https://developers.facebook.com/docs/marketing-api/conversions-api/parameters/server-event) do Meta.

2. **Segurança**
   - Token de acesso em variável de ambiente **somente no servidor** (ex.: `META_CAPI_ACCESS_TOKEN`).
   - Validar no servidor que o evento é legítimo (ex.: Purchase só após confirmação de pagamento no seu backend).

3. **Eventos prioritários na CAPI**
   - **Purchase:** ao confirmar pagamento (webhook do Mercado Pago ou ao usuário cair na página de status `approved`) – o backend pode enviar o evento CAPI quando marcar o pedido como pago.
   - Opcional: repetir AddToCart, InitiateCheckout, AddPaymentInfo no servidor se tiver os dados (melhor matching).

4. **Identificação**
   - Enviar na CAPI, quando disponível: `event_id` (idempotência), `user_data` (hash de email/telefão), `custom_data` (order_id, value, content_ids, etc.). O `data_source_id` pode ser o ID do pixel (`743147395262381`).

---

## 6. Checklist rápido

- [ ] Definir `VITE_META_PIXEL_ID` e carregar o pixel no site (index.html ou componente).
- [ ] Disparar `PageView` na carga inicial e em mudanças de rota (SPA).
- [ ] Disparar `ViewContent` na página de produto.
- [ ] Disparar `AddToCart` ao adicionar ao carrinho.
- [ ] Disparar `InitiateCheckout` ao entrar no checkout.
- [ ] Disparar `AddPaymentInfo` no passo de pagamento antes do redirect.
- [ ] Disparar `Purchase` na página de status quando `status=approved` (uma vez por pedido).
- [ ] (Opcional) Respeitar consentimento antes de carregar/disparar o pixel.
- [ ] (Opcional) Implementar CAPI no servidor com o token e enviar pelo menos `Purchase`.

---

## 7. Referências

- [Meta Pixel - Documentação](https://developers.facebook.com/docs/meta-pixel)
- [Conversions API](https://developers.facebook.com/docs/marketing-api/conversions-api)
- [Event Matching (deduplicação Pixel + CAPI)](https://developers.facebook.com/docs/meta-pixel/implementation/deduplicate-pixel-and-server-events) – use o mesmo `event_id` no pixel e na CAPI para o mesmo evento.

Se quiser, o próximo passo pode ser implementar a Fase 1 (Pixel no front + eventos) em arquivos concretos do repositório (ex.: `MetaPixel.tsx`, `ProductDetailsPage`, `CheckoutPaymentStep`, `UserOrderStatus`).

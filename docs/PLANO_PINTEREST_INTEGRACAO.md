# Plano de Integração Pinterest — Modify

Documento de referência para a integração do Pinterest no marketplace Modify
(modifybr.com.br). Cobre o que já foi implementado, como configurar, como
validar e o roadmap das próximas etapas.

**Última atualização:** 2026-05-14
**Status atual:** Sprint 1 (parcial) — Domain Claim + Rich Pins implementados em código.

---

## 1. Conceito — como o Pinterest funciona para um marketplace

Pinterest é um motor de **bookmarking visual**. Diferente do Instagram, a
marca não precisa "postar todo dia" — a maior parte do alcance vem de
**usuários salvando produtos do site** em seus boards. Cada pin continua
linkando para a página de origem (o produto no modifybr.com.br) e pode ser
re-salvo por milhares de outros usuários.

Os três caminhos pelos quais um produto do Modify circula no Pinterest:

1. **Save orgânico do usuário** — qualquer visitante do modifybr.com.br pode
   salvar um produto (via extensão do Pinterest, "compartilhar" no celular,
   ou clicando no botão Save embedado). Esse pin já leva tráfego de volta.
2. **Rich Pin (Product)** — uma vez ativados, esses pins exibem
   automaticamente preço atual e disponibilidade puxados do site, em tempo
   real. Se o preço muda, o pin reflete a mudança sem ninguém editar nada.
3. **Catalog Feed** — o Modify envia o catálogo inteiro via feed XML/CSV,
   Pinterest cria Product Pins oficiais para todos os SKUs, elegíveis para
   Shopping Ads e a aba "Shop".

O perfil oficial do Modify serve para curadoria de boards e identidade da
marca, mas é cereja do bolo — o grosso do tráfego vem dos pins criados por
usuários a partir do site, desde que o site esteja "pinnable".

---

## 2. O que foi implementado (Sprint 1)

### 2.1 Domain Verification

Meta tag `<meta name="p:domain_verify">` está **hardcoded no `index.html`**
(em vez de injetada via Helmet). Razão: o Modify é SPA puro sem SSR, e o
`react-helmet-async` injeta tags client-side via JS. Embora Pinterest
execute JS, ter a tag no HTML estático garante claim instantâneo e funciona
mesmo se o crawler decidir não rodar JS num ciclo.

- Arquivo: `index.html` (raiz do projeto)
- Tag: `<meta name="p:domain_verify" content="b0d276a5a9ceda6c093bc607a697f473" />`
- Para mudar o código: editar o `index.html` diretamente e fazer redeploy.

### 2.2 Rich Pins (Product)

O `PageHelmet` agora aceita um objeto opcional `product` (via `usePageSEO`),
e quando `type === 'product'` injeta as meta tags exigidas pelo Pinterest
para Rich Pins:

```html
<meta property="product:price:amount" content="199.90" />
<meta property="product:price:currency" content="BRL" />
<meta property="product:availability" content="in stock" />
<meta property="product:condition" content="new" />
<meta property="product:brand" content="Loja XYZ" />
<meta property="product:retailer_item_id" content="ABC12345" />
<!-- og:price duplicado para crawlers que esperam og:price -->
<meta property="og:price:amount" content="199.90" />
<meta property="og:price:currency" content="BRL" />
<meta property="og:availability" content="in stock" />
```

A `ProductDetailsPage` calcula esses campos a partir do produto do Supabase:

- `price` ← `sale_price ?? price`
- `availability` ← `in stock` se existe inventário com `available_quantity > 0`, senão `out of stock`
- `brand` ← `product.seller.brand_name`
- `retailerItemId` ← `product.short_id ?? product.id`

O JSON-LD `Product` (schema.org) continua sendo injetado independentemente
e serve como segunda fonte para os crawlers — Pinterest aceita ambos.

### 2.3 Arquivos modificados

| Arquivo | Mudança |
|---|---|
| `index.html` | Meta tag `p:domain_verify` hardcoded no `<head>` |
| `src/hooks/seo/usePageSEO.ts` | Novo tipo `ProductMeta`, prop `product?` em `PageSEOProps` e `PageSEOData` |
| `src/components/seo/PageHelmet.tsx` | Injeção condicional das tags `product:*` (Rich Pins) |
| `src/pages/product/ProductDetailsPage.tsx` | Passa `product` para `usePageSEO` |

---

## 3. Como concluir o Domain Claim

**Pré-requisito:** conta Pinterest Business criada em
[business.pinterest.com](https://business.pinterest.com/). Configurar com
email `contato@modifybr.com`, perfil completo, logo do Modify.

### Passos

1. Logar no Pinterest Business → engrenagem (Settings) → **Claim**
2. Em "Websites", clicar **Claim** → adicionar `modifybr.com.br`
3. Selecionar método **Add HTML tag**
4. Copiar o valor do atributo `content` (ex: `abc123def456...`)
5. Editar `index.html` na raiz do projeto, substituindo o valor da meta:
   ```html
   <meta name="p:domain_verify" content="abc123def456..." />
   ```
6. Commit + push → Vercel auto-deploya
7. Voltar ao Pinterest e clicar **Submit** — a verificação é em segundos.

### Validação

- Em qualquer página do site, View Source e procurar `p:domain_verify` —
  deve aparecer no `<head>`.
- No painel do Pinterest Business: o domínio deve aparecer como **Claimed**
  com um checkmark verde.

---

## 4. Como validar os Rich Pins

Após o domain claim, validar uma URL de produto no debugger oficial.

1. Acessar [Pinterest Rich Pin Validator](https://developers.pinterest.com/tools/url-debugger/)
2. Colar uma URL de produto público, por exemplo:
   `https://www.modifybr.com.br/moda-feminina/vestidos/longos/{slug}-{shortid}`
3. Clicar **Validate**

Resultado esperado: a validação detecta as meta tags `product:*` e exibe um
preview com nome, preço, disponibilidade e imagem.

Após validar com sucesso uma URL, clicar **Apply now** no debugger —
Pinterest aprova o domínio inteiro para Rich Pins em 1-2 dias úteis. Após
aprovado, **todo pin orgânico** criado a partir de qualquer URL do
modifybr.com.br vira Product Pin automaticamente.

---

## 5. Roadmap completo

### Sprint 1 — Quick Wins (em andamento)

| # | Item | Status | Notas |
|---|---|---|---|
| 1 | Conta Pinterest Business + perfil | Pendente (manual) | contato@modifybr.com |
| 2 | Domain claim | **Código pronto** — aguardando env var | `VITE_PINTEREST_DOMAIN_VERIFY` |
| 3 | Rich Pins (Product) meta tags | **Implementado** | Validar via debugger após claim |
| 4 | Submeter app para Standard Access | Pendente (manual) | Necessário para Pins API e Catalog. Pode levar dias/semanas — começar cedo |
| 5 | Save Button (hover em imagens) | **Não implementado** — decisão de produto | Decidimos pular nesta fase |

### Sprint 2 — Tag + Catalog Feed (2-4 semanas)

| # | Item | Esforço | Por quê |
|---|---|---|---|
| 6 | Pinterest Tag (pixel client) integrado com `useAnalyticsUnified` e consent (`AnalyticsConsentContext`). Eventos: `pagevisit`, `viewcategory`, `search`, `addtocart`, `checkout`, `signup`. Usar `event_id` UUID propagado para o backend para futura deduplicação com CAPI. | 2-3 dias | Pré-requisito para ads + dynamic retargeting + VMP |
| 7 | Catalog Feed automatizado: Edge Function `pinterest-feed` gera XML/CSV diário a partir de `products` ativos, hospedado em Supabase Storage público, registrado como data source no Pinterest. Schema com `id`, `title`, `description`, `link`, `image_link`, `price`, `availability`, `brand`, `item_group_id` (variantes), `google_product_category`, `custom_label_0=seller_id`, `custom_label_1=category_slug`. | 1 semana | Core do Pinterest Shopping; gera Product Pins oficiais para todos os SKUs |
| 8 | Aplicar para Verified Merchant Program | 2h + tempo Pinterest | Selo azul + boost orgânico (após 3 meses de conta + tag + feed ativos) |

### Sprint 3 — Server-side e automação (quando volume justificar)

| # | Item | Esforço | Por quê |
|---|---|---|---|
| 9 | Conversions API server-side: Edge Function `pinterest-capi` recebe eventos de checkout, hashia PII com SHA-256, envia em batch para `POST /v5/ad_accounts/{id}/events`. Deduplica com Tag client via `event_id`. | 1 semana | Recupera 20-30% de eventos perdidos no mobile/Safari/AdBlock |
| 10 | Pins API automático: ao publicar produto novo, Edge Function dispara `POST /v5/pins` em board "Lançamentos Modify" ou board por categoria | 1 dia | Alimenta perfil orgânico continuamente sem trabalho manual |

### Sprint 4+ — Avançado

| # | Item | Esforço | Por quê |
|---|---|---|---|
| 11 | Ads API programático: criar campanhas de dynamic retargeting por seller / por categoria | 2 semanas | Se Modify oferecer "campanha patrocinada" como produto para sellers |
| 12 | Custom Audiences (visitor, customer list, actalike) | 3-5 dias | Boost de eficiência das campanhas |
| 13 | Trends API + Audience Insights para curadoria data-driven | 1-2 semanas | Após base instalada e audiência amadurecida (Brasil ainda não está em todas as regiões da Trends API) |

---

## 6. Considerações específicas do Modify (multi-seller)

- **Feed master único** agregando todos os produtos ativos do marketplace.
  Usar `custom_label_0 = seller_id` permite criar product groups segmentados
  por loja para campanhas futuras sem o overhead de feeds por seller.
- **`brand`** no feed = nome da loja do seller (ex: "Loja XYZ"). Cada seller
  vira uma sub-marca no algoritmo do Pinterest.
- **`item_group_id`** para agrupar variantes (cor/tamanho) do mesmo produto.
  Pinterest mostra um único pin com seletor de variantes.
- **Locale:** `default_locale: pt-BR`, `default_country: BR`,
  `default_currency: BRL`. Todos os títulos/descrições em português.
- **Imagens:** já são WebP via `image-compressor` (validado no CLAUDE.md).
  Pinterest aceita WebP. Garantir mín 600x900 para boa renderização.
- **Política de retorno:** VMP exige política de troca/devolução clara —
  verificar se o Modify tem página `/politica-de-trocas` pública antes de
  aplicar.

---

## 7. Pontos de integração no código

Padrões a seguir nas próximas sprints:

- **Pinterest Tag** → integrar em `src/utils/collect/` no mesmo padrão do
  Meta Pixel; emitir eventos pelo `useAnalyticsUnified`. Respeitar o consent
  via `AnalyticsConsentContext`.
- **Catalog Feed** → Edge Function similar a `scripts/generate-sitemap.js`,
  mas rodando em Supabase Edge Function com cron diário; output em Supabase
  Storage público (CDN).
- **Conversions API** → Edge Function `pinterest-capi` seguindo o padrão de
  retry/backoff e timeout do `src/lib/supabase.ts` (custom fetch wrapper).
  Token via env Supabase (jamais em `VITE_*`).
- **Pins API** → trigger em `seller-products` ao mudar `status` para
  `published`; usar OAuth do app oficial do Modify (Standard Access).

---

## 8. Limites e cuidados

- **Rate limits Pinterest:** 1.000 read/min, 100 write/min global; 5.000/min
  na Conversions API. Implementar exponential backoff com cap em 32s.
- **Tokens:** access token = 30 dias (`pina*`), refresh token contínuo = 60
  dias renovável (`pinr*`). Tokens expostos em repo público são revogados
  pelo GitHub secret scanning em até 24h — armazenar apenas em env vars do
  Vercel/Supabase.
- **Pinterest NÃO tem webhooks públicos.** Status de ingestão de feed,
  aprovação de Rich Pins etc precisam ser polados via API.
- **Trial Access:** pins criados ficam invisíveis para outros usuários.
  Inútil para validação real. Aplicar para Standard cedo.

---

## 9. Referências

- [Pinterest API v5](https://developers.pinterest.com/docs/api/v5/introduction/)
- [Rich Pins overview](https://developers.pinterest.com/docs/rich-pins/overview/)
- [Product Rich Pins reference](https://developers.pinterest.com/docs/web-features/product-rich-pins/)
- [Claim your website](https://help.pinterest.com/en/business/article/claim-your-website)
- [Pinterest URL debugger](https://developers.pinterest.com/tools/url-debugger/)
- [Manage catalogs with a feed](https://developers.pinterest.com/docs/api-features/manage-with-a-feed/)
- [Pinterest Tag (developer docs)](https://developers.pinterest.com/docs/api-features/pinterest-tag/)
- [Conversions API help](https://help.pinterest.com/en/business/article/the-pinterest-api-for-conversions)
- [Verified Merchant Program](https://help.pinterest.com/en/business/article/verified-merchant-program)

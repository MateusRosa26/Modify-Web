# Mensageria Onda 2 — Pressão Operacional e Pós-Compra

Especificação dos e-mails da Onda 2. **Padrão visual e tom:** igual à Onda 1 (layout base, botões #7EBFE6, tom profissional, sem emojis).

**NF-e opcional:** A Nota Fiscal Eletrônica é opcional; o vendedor pode escolher se envia ou não. A **etiqueta de envio não depende** da NF-e.

**Referência de tempo para S8, S9 e S10:** período desde a **confirmação do pedido** (pagamento aprovado). Elegibilidade para esses lembretes **não considera** NF-e.

---

## SELLER

### S8 — Lembrete: gerar etiqueta e envie

| Campo | Valor |
|-------|--------|
| **Código** | S8 |
| **Gatilho** | Pedido **confirmado** (pagamento aprovado) há **12 horas** e pedido **não postado** |
| **Timing** | +12h após confirmação do pedido |
| **Cancelar se** | Etiqueta já gerada OU pedido já postado |
| **Destinatário** | Seller |

**Subject:**  
`Próximo passo do pedido #{{numero_pedido}}: gerar etiqueta de envio`

**Corpo (ajustado para gatilho “confirmação do pedido”):**

```
Olá, {{nome_seller}}!

O pedido #{{numero_pedido}} foi confirmado há 12 horas. O próximo passo é gerar a etiqueta de envio para que o produto chegue ao seu cliente.

Lembre-se: a meta é que o pedido seja postado em até 48 horas após a compra.

[ GERAR ETIQUETA DE ENVIO ]
→ Link direto para a página do pedido no painel do seller

Equipe Modify
```

**Variáveis:** `{{nome_seller}}`, `{{numero_pedido}}`  
**Tom:** amigável, reforço positivo.  
**Implementação:** cron/job que lista pedidos com `payment_status = PAID` (e status em PAYMENT_CONFIRMED/IN_PRODUCTION/READY_TO_SHIP), com `updated_at` ou campo de “confirmado em” ≤ 12h atrás, sem postagem (ver critério de “postado” abaixo). Se etiqueta já gerada, não disparar S9/S10.

---

### S9 — Falta só postar! Seu cliente está ansioso

| Campo | Valor |
|-------|--------|
| **Código** | S9 |
| **Gatilho** | Pedido **confirmado** há **30 horas** e **não postado** |
| **Timing** | +30h após confirmação do pedido |
| **Cancelar se** | Pedido já postado (webhook Melhor Envio) OU etiqueta já gerada (não disparar S9/S10 se etiqueta gerada) |
| **Destinatário** | Seller |

**Subject:**  
`Pedido #{{numero_pedido}} — o prazo de envio está se aproximando`

**Corpo:**  
*(igual ao PDF)*

```
Olá, {{nome_seller}}.

O pedido #{{numero_pedido}} ainda não foi postado. O prazo recomendado de 48 horas está se aproximando.

Envios dentro do prazo são essenciais para boas avaliações e para a visibilidade da sua loja na Modify.

Situação do pedido:
Pedido: #{{numero_pedido}}
Etiqueta: {{status_etiqueta}}
Postagem: Pendente
→ {{status_etiqueta}} = 'Gerada' ou 'Pendente'

[ IR PARA O PEDIDO ]
→ Link direto para a página do pedido

Equipe Modify
```

**Variáveis:** `{{nome_seller}}`, `{{numero_pedido}}`, `{{status_etiqueta}}`  
**Tom:** sério, não punitivo.

---

### S10 — Último aviso — Prazo de envio expirando

| Campo | Valor |
|-------|--------|
| **Código** | S10 |
| **Gatilho** | Pedido **confirmado** há **44 horas** e **não postado** |
| **Timing** | +44h após confirmação do pedido |
| **Cancelar se** | Pedido já postado |
| **Destinatário** | Seller |

**Subject:**  
`Urgente: pedido #{{numero_pedido}} precisa ser postado nas próximas horas`

**Corpo:**  
*(igual ao PDF)*

```
{{nome_seller}},

O pedido #{{numero_pedido}} está próximo de ultrapassar o prazo recomendado de 48 horas para postagem.

Pedimos que você priorize o envio deste pedido o mais rápido possível. Atrasos afetam diretamente a experiência do cliente e podem resultar em avaliações negativas para sua loja.

[ RESOLVER AGORA ]
→ Link direto para a página do pedido

Se você está enfrentando alguma dificuldade com este pedido, entre em contato conosco para que possamos ajudar.

Equipe Modify
```

**Variáveis:** `{{nome_seller}}`, `{{numero_pedido}}`  
**Tom:** direto e urgente, sem ser agressivo.

---

### S11 — Envio confirmado

| Campo | Valor |
|-------|--------|
| **Código** | S11 |
| **Gatilho** | Webhook Melhor Envio — status **postado** |
| **Timing** | Imediato após postagem confirmada |
| **Destinatário** | Seller |

**Subject:**  
`Envio confirmado! Pedido #{{numero_pedido}} está a caminho`

**Corpo:** *(igual ao PDF)*  
Variáveis: `{{nome_seller}}`, `{{numero_pedido}}`, `{{codigo_rastreio}}`, `{{previsao_entrega}}`.  
**Previsão de entrega:** usar dado real do Melhor Envio (payload do webhook ou API); não usar texto fixo.  
CTA: [ VER DETALHES DO PEDIDO ] → página do pedido no painel do seller.

---

### S12 — Pedido entregue com sucesso

| Campo | Valor |
|-------|--------|
| **Código** | S12 |
| **Gatilho** | Webhook Melhor Envio — status **entregue** |
| **Timing** | Imediato após entrega confirmada |
| **Destinatário** | Seller |

**Subject:**  
`Pedido #{{numero_pedido}} entregue ao cliente!`

**Corpo:** *(igual ao PDF)*  
Variáveis: `{{nome_seller}}`, `{{numero_pedido}}`, `{{nome_cliente}}`, `{{data_entrega}}`.  
**data_entrega:** usar data fornecida pelo webhook quando existir; caso contrário derivar da data de processamento do evento.  
CTA: [ VER MINHAS VENDAS ] → painel de vendas do seller.

---

### S13 — Notificação de cancelamento ou devolução

| Campo | Valor |
|-------|--------|
| **Código** | S13 |
| **Gatilho** | **Status do pedido:** cancelado ou devolução (via status em `orders`) |
| **Timing** | Imediato após evento (hoje cancelamento é manual) |
| **Destinatário** | Seller |

**Subject:**  
`Atualização sobre o pedido #{{numero_pedido}}`

**Corpo:** *(igual ao PDF)*  
Variáveis: `{{nome_seller}}`, `{{numero_pedido}}`, `{{tipo_evento}}`, `{{motivo}}`.  
`{{tipo_evento}}` = 'Cancelado' ou 'Devolução solicitada'.  
**Motivo:** campo ainda não existe na plataforma — tratar como pendência (ver notas no final).  
Cancelar cadeia S7–S10 se pedido for cancelado/devolução.

---

## BUYER

### B9 — Atualização sobre seu pedido (cancelamento/devolução)

| Campo | Valor |
|-------|--------|
| **Código** | B9 |
| **Gatilho** | Mesmo que S13 (status do pedido: cancelado ou devolução) |
| **Destinatário** | Buyer |

**Subject:**  
`Atualização sobre seu pedido #{{numero_pedido}}`

**Corpo:** *(igual ao PDF)*  
Variáveis: `{{nome_cliente}}`, `{{numero_pedido}}`, `{{tipo_evento}}`.  
Para o buyer: `{{tipo_evento}}` = **'Cancelado'** ou **'Devolução em andamento'** (não "Devolução solicitada").  
CTA: [ ACOMPANHAR MEU PEDIDO ] → página de acompanhamento do pedido.

---

### B10 — Lembrete: Avalie sua compra

| Campo | Valor |
|-------|--------|
| **Código** | B10 |
| **Gatilho** | Pedido **entregue** há **5 dias** e avaliação **não realizada** |
| **Timing** | +5 dias após confirmação de entrega |
| **Cancelar se** | Cliente já avaliou (ver abaixo) |
| **Destinatário** | Buyer |

**Subject:**  
`{{nome_cliente}}, como foi sua experiência com a {{nome_marca}}?`

**Corpo:** *(igual ao PDF)*  
Variáveis: `{{nome_cliente}}`, `{{numero_pedido}}`, `{{nome_marca}}`.  
CTA: [ AVALIAR MINHA COMPRA ] → página de avaliação (ex.: `/user/orders/:id` até existir rota de avaliação).  
Enviar **apenas uma vez**; não criar cadeia de lembretes.

**Implementação (sem alterar banco):**  
- “Entregue há 5 dias”: usar `orders.status = 'DELIVERED'` e `orders.updated_at` como proxy da data de entrega (assumir que, ao processar o webhook `order.delivered`, o status é atualizado e `updated_at` reflete a confirmação). Cron: pedidos com `status = 'DELIVERED'` e `updated_at` ≤ 5 dias atrás.  
- “Avaliação não realizada”: não existir registro em `product_reviews` para esse `order_id` (e `user_id` do comprador). A tabela `product_reviews` já existe e possui `order_id` e `user_id`.

---

## Resumo do critério de tempo (S8, S9, S10)

- **Referência:** data/hora em que o **pedido foi confirmado** (pagamento aprovado), não a data em que a NF-e foi anexada.
- **“Postado”:** considerar postado quando o webhook Melhor Envio `order.posted` tiver sido processado para esse pedido (ou equivalente em `order_shipments`/status).
- **48h:** meta de postagem em até 48 horas **após a compra/confirmação**; os lembretes S8 (12h), S9 (30h) e S10 (44h) seguem essa mesma base temporal.

---

## Convenções

- **Nomes dos templates:** manter padrão da Onda 1 (sem códigos S8/B9 no nome), ex.: `seller_shipping_label_reminder`, `seller_post_reminder`, etc.
- **Domínio padrão:** `https://www.modifybr.com` para links do site (APP_URL / VITE_APP_URL).
- **S7 (lembrete NF-e):** removido — NF-e é opcional e a etiqueta não depende dela. Não enviar mais esse e-mail.
- **B4 (confirmação de pedido ao comprador):** inclui itens do pedido (nome, quantidade, tamanho, cor). Copy foca em preparo e envio; sem menção a NF-e.

---

## Notas para implementação / Revisão posterior

Itens a conferir ou fazer depois da implementação:

1. **S11 — Previsão de entrega**  
   A previsão deve vir do Melhor Envio (webhook ou API). Se ao final a previsão não estiver funcionando (payload/API sem o campo ou inconsistente), **revisar** origem do dado e documentar em comentário no código.

2. **S12 — data_entrega e webhook**  
   A data de entrega deve vir do webhook quando existir. Se o webhook não fornecer ou não estiver estável, **anotar** em comentário no código para revisão posterior.

3. **S13/B9 — Motivo de cancelamento/devolução**  
   Hoje não existe campo de motivo na plataforma. Deixar como **pendência**: quando existir, preencher `{{motivo}}` em S13; até lá usar texto genérico ou omitir.

4. **B10 — Tabela de avaliações**  
   A tabela `product_reviews` (com `order_id`, `user_id`) já existe; usar para "cliente já avaliou" e não enviar B10 quando houver avaliação para aquele pedido.

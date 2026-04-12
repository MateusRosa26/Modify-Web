# Sistema de Campanhas de Cupons Segmentados com Email Automatico

**Data:** 2026-04-01
**Branch:** newdash
**Status:** Aprovado

## Visao Geral

Sistema que conecta insights do dashboard e segmentos de clientes a campanhas de cupons personalizados, com disparo automatico de emails em lotes. Cada campanha gera codigos unicos por cliente, agrupados sob um cupom "pai" configuravel pelo vendedor.

### Motivacao

Hoje os insights e segmentos de clientes do dashboard sugerem acoes como "crie um cupom de reengajamento", mas o vendedor precisa ir manualmente ate a pagina de cupons, criar o cupom e nao tem como enviar para um segmento especifico de clientes. Este sistema fecha esse loop.

---

## Arquitetura de Dados

### Nova tabela: `coupon_campaigns` (cupom pai)

| Coluna | Tipo | Descricao |
|---|---|---|
| `id` | uuid PK | ID unico |
| `seller_id` | uuid FK → seller_profiles | Vendedor dono |
| `code_prefix` | text | Prefixo configuravel (ex: "VOLTACLIENTE") |
| `discount_type` | text | `'percentage'`, `'fixed'` ou `'free_shipping'` |
| `discount_value` | numeric | Valor do desconto (ex: 15 para 15%, 0 para frete gratis) |
| `min_purchase_amount` | numeric nullable | Compra minima |
| `max_discount_amount` | numeric nullable | Teto do desconto (para %) |
| `valid_from` | timestamptz | Inicio da validade |
| `valid_until` | timestamptz | Fim da validade |
| `source_type` | text | Origem: `'insight'`, `'segment'`, `'manual'` |
| `source_key` | text nullable | ID do insight ou segment key que originou |
| `target_segment_keys` | text[] | Segment keys alvo (ex: `['distant_loyal', 'distant_recurring']`) |
| `total_codes` | integer | Total de codigos gerados (atualizado apos filtrar elegiveis) |
| `used_codes` | integer default 0 | Codigos ja utilizados |
| `is_active` | boolean default true | Campanha ativa |
| `dispatch_status` | text default 'pending' | `'pending'`, `'dispatching'`, `'completed'`, `'failed'` |
| `created_at` | timestamptz | Criacao |

**RLS:** Vendedor so acessa suas proprias campanhas (`seller_id` vinculado ao `auth.uid()` via join com seller_profiles).

### Nova tabela: `coupon_codes` (codigos individuais)

| Coluna | Tipo | Descricao |
|---|---|---|
| `id` | uuid PK | ID unico |
| `campaign_id` | uuid FK → coupon_campaigns ON DELETE CASCADE | Campanha pai |
| `code` | text UNIQUE | Codigo unico (ex: "VOLTACLIENTE-A7K2") |
| `customer_id` | uuid FK → users(id) | Cliente que recebeu |
| `status` | text default 'pending' | `'pending'`, `'sent'`, `'used'`, `'expired'` |
| `email_sent_at` | timestamptz nullable | Quando o email foi enviado |
| `used_at` | timestamptz nullable | Quando foi utilizado |
| `order_id` | uuid FK → orders(id) nullable | Pedido em que foi usado |
| `discount_amount` | numeric nullable | Valor efetivo do desconto aplicado |
| `created_at` | timestamptz | Criacao |

**Indices:**
- `UNIQUE (code)` para lookup rapido no checkout
- `(campaign_id, status)` para contagens e disparo
- `(customer_id, status)` para validacao no checkout

**Trigger SQL:** Ao atualizar status para `'used'`, incrementar `used_codes` na campanha pai:
```sql
CREATE FUNCTION increment_campaign_used_codes() RETURNS TRIGGER AS $$
BEGIN
  IF NEW.status = 'used' AND OLD.status != 'used' THEN
    UPDATE coupon_campaigns SET used_codes = used_codes + 1 WHERE id = NEW.campaign_id;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER trg_coupon_code_used
AFTER UPDATE ON coupon_codes
FOR EACH ROW EXECUTE FUNCTION increment_campaign_used_codes();
```

### Nova tabela: `coupon_email_log` (controle anti-spam)

| Coluna | Tipo | Descricao |
|---|---|---|
| `id` | uuid PK | ID unico |
| `customer_id` | uuid | Cliente que recebeu |
| `campaign_id` | uuid FK → coupon_campaigns | Campanha associada |
| `seller_id` | uuid FK → seller_profiles | Vendedor que enviou (para queries rapidas) |
| `sent_at` | timestamptz default now() | Quando enviou |

**Indice:** `(customer_id, sent_at DESC)` para checar regra dos 30 dias.

### Tabela `coupons` existente

Sem alteracoes. Cupons manuais continuam funcionando como hoje.

### Nova tabela `campaign_usage` (registro de uso — paralela a `coupon_usage`)

| Coluna | Tipo | Descricao |
|---|---|---|
| `id` | uuid PK | ID unico |
| `coupon_code_id` | uuid FK → coupon_codes | Codigo individual usado |
| `campaign_id` | uuid FK → coupon_campaigns | Campanha pai |
| `order_id` | uuid FK → orders | Pedido associado |
| `user_id` | uuid | Comprador |
| `original_amount` | numeric | Subtotal dos itens elegiveis |
| `discount_amount` | numeric | Desconto aplicado |
| `final_amount` | numeric | original - discount |
| `used_at` | timestamptz | Quando usou |

**Motivacao:** A tabela `coupon_usage` existente tem FK para `coupons.id`. Codigos de campanha nao existem em `coupons`, entao precisam de registro proprio. Isso tambem alimenta as metricas de ROI na tab de Campanhas.

---

## Fluxo do Vendedor

### Passo 1 — Trigger

O vendedor clica no CTA de:
- **Um insight** (ex: "Clientes Fieis Estao Sumindo" → botao "Criar cupom")
- **Um segmento de clientes** (ex: card "Em Risco" → botao de acao)

Ambos abrem o **modal de criacao de campanha** com dados pre-preenchidos.

**Implementacao do trigger:** Os CTAs que antes navegavam para `/vendedor/cupons` agora disparam um state local (ex: `setCampaignModal({ open: true, preset })`) em vez de navegar. Isso funciona tanto na pagina do dashboard quanto na pagina de cupons.

### Passo 2 — Modal de criacao (pre-preenchido)

O modal abre com um preset baseado no contexto de origem:

| Campo | Editavel | Comportamento |
|---|---|---|
| Prefixo do codigo | Sim | Gerado automaticamente, vendedor pode trocar |
| Tipo de desconto | Sim | % ou fixo, conforme preset do contexto |
| Valor do desconto | Sim | Pre-preenchido conforme preset |
| Compra minima | Sim | Vazio por padrao |
| Desconto maximo | Sim | Vazio por padrao |
| Validade | Sim | 15-30 dias conforme preset |
| Segmento(s) alvo | Sim (multi-select) | Pre-selecionado pelo contexto |

**Todos os campos sao editaveis.** O vendedor personaliza o que quiser antes de criar.

### Passo 3 — Criacao da campanha

O vendedor clica "Criar Campanha". O sistema:
1. Salva a campanha em `coupon_campaigns` com `dispatch_status = 'pending'`
2. Chama a edge function `prepare-campaign` que:
   a. Recalcula server-side os clientes dos segmentos alvo (query em `orders` com `.eq('seller_id', sellerProfileId)`)
   b. Filtra por `marketing_emails = true` em `public.users`
   c. Filtra por `coupon_email_log` (regra 30 dias)
   d. Gera codigos unicos (`PREFIXO-XXXX`) para cada cliente elegivel
   e. Insere em `coupon_codes` com status `'pending'`
   f. Atualiza `total_codes` na campanha
   g. Retorna: `{ totalSegment, eligible, excluded, reason }`

O modal mostra o resumo:
> "Campanha VOLTACLIENTE criada com 15% de desconto."
> "23 clientes no segmento Em Risco — **19 elegiveis** (4 receberam cupom recentemente)"
> Botao: "Enviar cupom para 19 clientes"

**Importante:** Os user_ids dos clientes **nao vao para o frontend**. A contagem de elegiveis e calculada server-side pela edge function. O frontend recebe apenas numeros agregados.

### Passo 4 — Confirmacao de disparo

O vendedor clica "Enviar cupom para 19 clientes". O sistema:
1. Atualiza `dispatch_status = 'dispatching'` na campanha
2. Invoca a edge function `dispatch-campaign-emails` que processa em lotes (ver secao abaixo)
3. O modal mostra estado: "Enviando..." → "Concluido! 19 emails enviados"

### Passo 5 — Disparo automatico via fila (coupon_codes como fila)

**A propria tabela `coupon_codes` funciona como fila.** Nao precisa de tabela extra.

A edge function `dispatch-campaign-emails`:
1. Recebe `campaign_id`
2. Busca ate 10 codigos com `status = 'pending'` e `campaign_id`
3. Para cada codigo:
   a. Busca email via `supabase.auth.admin.getUserById(customer_id)`
   b. Renderiza template com dados da campanha + codigo unico
   c. Envia via edge function `send-email` existente
   d. Se sucesso: atualiza `status = 'sent'`, `email_sent_at = now()`, insere em `coupon_email_log`
   e. Se falha: mantém `status = 'pending'` (sera retentado)
4. Se ainda restam codigos `'pending'`: **re-invoca a si mesma** com delay (self-invocation pattern, igual ao padrao do projeto)
5. Quando nao restam mais: atualiza `dispatch_status = 'completed'` na campanha

**Vantagens desse approach:**
- Sem timeout: cada invocacao processa apenas 10 emails
- Retry automatico: codigos que falharam continuam `'pending'`
- Auditavel: cada codigo tem seu status individual
- Segue o padrao existente do projeto (loop sincrono por invocacao, sem sistema de fila externo)

**Fallback de seguranca:** Se a edge function falhar no meio, um cron diario pode varrer campanhas com `dispatch_status = 'dispatching'` e codigos `'pending'` restantes.

---

## Protecao contra Uso Excessivo

**Regra: cada cliente recebe no maximo 1 email de cupom a cada 30 dias.**

- A filtragem acontece **server-side** na edge function `prepare-campaign`
- Consulta `coupon_email_log WHERE customer_id = X AND sent_at > now() - 30 days`
- Clientes que receberam email nos ultimos 30 dias sao excluidos automaticamente
- Clientes com `marketing_emails = false` em `public.users` sao excluidos
- O modal mostra a contagem real: "23 no segmento, 19 elegiveis (4 excluidos)"

---

## Presets por Contexto

### Insights

| Insight | Prefixo sugerido | Desconto | Validade | Segmentos alvo |
|---|---|---|---|---|
| Clientes Fieis Sumindo | VOLTACLIENTE | 15% | 30 dias | distant_loyal, distant_recurring |
| Carrinho Abandonado | CARRINHO | 10% | 15 dias | (todos com carrinho ativo) |
| Produto nao converte | PROMO | 10% | 15 dias | (visitantes do produto) |

### Segmentos

| Segmento | Prefixo sugerido | Desconto | Validade |
|---|---|---|---|
| Novo Ativo (recent_new) | BEMVINDA | 10% | 15 dias |
| Recorrente (recent_recurring) | FRETE | Frete gratis | 20 dias |
| Fiel (recent_loyal) | VIP | 10% | 30 dias |
| Sumiu (distant_new) | VOLTAAQUI | 10% | 20 dias |
| Esfriando (distant_recurring) | SENTIMOS | 15% | 30 dias |
| Em Risco (distant_loyal) | SENTIMOS | 15% | 30 dias |
| Perdido (very_distant_new) | VOLTA | 20% | 30 dias |
| Dormente (very_distant_recurring) | VOLTA | 20% | 30 dias |
| Precisa Resgatar (very_distant_loyal) | VOLTA | 20% | 30 dias |

---

## Template de Email

Novo template `buyer-segment-coupon.ts` seguindo padrao existente em `src/utils/email/templates/`.

### Estrutura

- Header com nome da marca do vendedor
- Mensagem personalizada por tipo de campanha:
  - Reengajamento: "Sentimos sua falta na [marca]! Separamos um desconto especial..."
  - Boas-vindas: "Obrigada por comprar na [marca]! Aqui vai um presente..."
  - Fidelidade: "Voce e especial pra gente! Como agradecimento..."
- Codigo do cupom em destaque (fonte grande, fundo destacado)
- Valor do desconto e condicoes (validade, compra minima se houver)
- CTA "Usar meu cupom" → link para a loja do vendedor
- Footer padrao com link de unsubscribe

### Padroes a seguir (conforme templates existentes)

- Usar `wrapEmailLayout()` de `src/utils/email/layout.ts`
- Context: `'buyer'`
- CTA via `buildCtaButton()`
- Cores da marca: gradiente `#e6a57e` → `#d4956e`
- Retornar `{ subject, html, text }` (EmailTemplate interface)
- Escapar dados do vendedor com `escapeHtml()` de `src/utils/email/escape-html.ts`

---

## Edge Functions

### `prepare-campaign` (nova)

Separa a logica de preparacao do disparo. Chamada apos o vendedor criar a campanha.

**Input:** `{ campaign_id: string }`
**Fluxo:**
1. Buscar campanha e validar que o vendedor autenticado e dono
2. Buscar `target_segment_keys` da campanha
3. Query em `orders` com `.eq('seller_id', sellerProfileId)` + `SUCCESS_STATUSES` para obter todos os clientes do vendedor
4. Classificar clientes em segmentos (mesma logica RFM do hook `use-dashboard-customers`)
5. Filtrar apenas clientes dos segmentos alvo
6. Excluir clientes com `marketing_emails = false` em `public.users`
7. Excluir clientes com registro em `coupon_email_log` nos ultimos 30 dias
8. Gerar codigo unico para cada elegivel: `{prefix}-{4 chars alphanumericos}`
9. Inserir em `coupon_codes` com status `'pending'`
10. Atualizar `total_codes` na campanha

**Output:** `{ totalSegment: number, eligible: number, excluded: number }`

**Geracao de codigos unicos:**
- Formato: `{PREFIX}-{A-Z0-9}{4}` (ex: VOLTACLIENTE-A7K2)
- Gerar todos de uma vez, verificar unicidade via batch query em `coupon_codes`
- Se houver colisao, regenerar apenas os duplicados

### `dispatch-campaign-emails` (nova)

Processa a fila de emails em lotes.

**Input:** `{ campaign_id: string }`
**Fluxo:**
1. Validar que o vendedor autenticado e dono da campanha
2. Buscar ate 10 codigos com `status = 'pending'` desta campanha
3. Se nenhum pendente: atualizar `dispatch_status = 'completed'`, retornar
4. Para cada codigo:
   a. `supabase.auth.admin.getUserById(customer_id)` → email
   b. Buscar dados do vendedor (nome da marca) para o template
   c. Renderizar template `buyer-segment-coupon`
   d. Invocar `send-email` existente
   e. Sucesso: `status = 'sent'`, `email_sent_at = now()`, inserir `coupon_email_log`
   f. Falha: log de erro, manter `'pending'`
5. Se restam codigos pendentes: re-invocar a si mesma (self-call via `supabase.functions.invoke`)

**Output:** `{ sent: number, failed: number, remaining: number }`

### Cron de seguranca (opcional, recomendado)

Cron diario que varre campanhas com `dispatch_status = 'dispatching'` ha mais de 1 hora e que ainda tem codigos `'pending'`. Re-invoca `dispatch-campaign-emails` para essas campanhas.

---

## Validacao no Checkout

O checkout atual (`useValidateCoupon.ts`) faz 10 etapas de validacao buscando na tabela `coupons`. Para codigos de campanha, precisamos de um **caminho dedicado** (nao apenas um fallback), porque:

- Codigos de campanha nao existem em `coupons`
- A validacao de `customer_id` e especifica de campanhas (cupons normais nao tem isso)
- O registro de uso vai em `campaign_usage`, nao em `coupon_usage`
- O trigger de incremento e diferente (`coupon_codes.status` vs `coupons.current_uses`)

### Fluxo de validacao atualizado em `useValidateCoupon.ts`

```
1. Buscar codigo em `coupons` (uppercase, is_active = true)
2. Se encontrou → fluxo atual (10 etapas, sem mudanca)
3. Se NAO encontrou → buscar em `coupon_codes` pelo campo `code`
4. Se encontrou em coupon_codes:
   a. Validar status = 'sent' (nao 'used', 'pending' ou 'expired')
   b. Validar customer_id = usuario autenticado (codigo e pessoal)
   c. Buscar campanha pai (JOIN coupon_campaigns)
   d. Validar campanha: is_active = true
   e. Validar validade: valid_from <= now <= valid_until
   f. Validar seller_id: filtrar itens do carrinho para o seller da campanha
   g. Calcular desconto (mesma logica: percentage/fixed/free_shipping)
   h. Aplicar min_purchase_amount e max_discount_amount se definidos
   i. Retornar { couponCodeId, campaignId, discountAmount, subsidyType: 'seller' }
5. Se nao encontrou em nenhuma tabela → erro "Cupom invalido"
```

### Registro de uso em `useCreateOrder.ts`

Apos criar o pedido com sucesso:

```
1. Se o cupom veio de `coupons` → fluxo atual (inserir em coupon_usage, trigger incrementa current_uses)
2. Se o cupom veio de `coupon_codes` (identificado pelo retorno da validacao):
   a. Atualizar coupon_codes: status = 'used', used_at = now(), order_id, discount_amount
   b. Inserir em campaign_usage (para metricas de ROI)
   c. O trigger trg_coupon_code_used incrementa used_codes na campanha
```

**Nota:** Para distinguir no checkout se o cupom e manual ou de campanha, a funcao `validateCoupon` retorna um campo extra `source: 'coupon' | 'campaign'` junto com o ID relevante.

---

## Pagina de Cupons — Agrupamento

A pagina `CouponsManagement` ganha uma nova tab **"Campanhas"**:

### Card de campanha

- Prefixo da campanha (ex: "VOLTACLIENTE")
- Tipo e valor do desconto
- Segmento(s) alvo (badges com nomes dos segmentos)
- Progresso: "12 de 19 codigos usados"
- Status do disparo: Pendente / Enviando / Concluido
- Receita total gerada (soma de `campaign_usage.original_amount` onde o codigo e desta campanha)
- ROI agregado: `(receita - desconto_total) / desconto_total`
- Status: Ativa / Expirada
- Expandir → lista de codigos individuais com: codigo, cliente, status (enviado/usado/expirado), data de uso

### Tab existente

Cupons manuais continuam na tab atual, sem mudanca.

### Hook novo: `use-seller-campaigns`

Busca campanhas do vendedor com metricas agregadas. Queries:
- `coupon_campaigns` filtrado por `seller_id`
- `campaign_usage` para receita e ROI (batch query, evitar N+1)

---

## Hooks do Dashboard — Ajustes

### `use-dashboard-customers.ts`

**Nao precisa mais retornar user_ids.** A contagem por segmento (que ja existe) e suficiente para o frontend mostrar no modal. A edge function `prepare-campaign` recalcula os clientes server-side.

Unica mudanca necessaria: expor os `segment keys` junto com os dados do segmento (ja acontece via `CustomerSegment.key`).

### Insight CTAs

Insights que sugerem criar cupom passam a disparar a abertura do modal de campanha com o preset correto.

**Implementacao:** Em vez de `<Link to="/vendedor/cupons">`, o InsightCard recebe um callback `onCampaignAction(preset)` que o SellerAnalyticsPro repassa para abrir o modal. Insights sem acao de campanha continuam com Link normal.

### Segmento CTAs

O componente `CustomerSegmentation` ganha um botao por segmento que abre o modal de campanha com o preset do segmento selecionado.

---

## Expiracao de Codigos

Codigos de campanha expiram junto com a campanha (`valid_until`).

**Cron diario** (pode ser o mesmo cron de seguranca): Atualizar `status = 'expired'` em `coupon_codes` onde:
- `status = 'sent'` (nao usado)
- Campanha pai tem `valid_until < now()`

---

## O que NAO muda

- Tabela `coupons` e cupons manuais — funcionam igual
- Tabela `coupon_usage` — continua para cupons manuais
- Trigger `increment_coupon_uses` existente — intocado
- Templates de email existentes — nenhum alterado
- Modal de criacao de cupom manual — continua disponivel na tab "Cupons"
- Fluxo de abandoned cart — continua independente
- Sidebar do vendedor — sem alteracao
- Hook `use-dashboard-customers` — sem mudanca estrutural (nao expor user_ids)

---

## Seguranca e Isolamento

- **Isolamento por vendedor:** Segmentacao de clientes filtrada por `seller_id` tanto no frontend (hook) quanto no backend (edge function). Impossivel vazar clientes de outros vendedores.
- **User IDs nunca vao ao frontend para disparo:** A edge function `prepare-campaign` faz toda a resolucao server-side. O frontend recebe apenas contagens agregadas.
- **Email via auth.admin:** Emails buscados via `supabase.auth.admin.getUserById()` com service role key (padrao do projeto, usado em 12+ edge functions).
- **Opt-out respeitado:** Checar `marketing_emails = true` em `public.users` antes de incluir na campanha.
- **RLS nas novas tabelas:** `coupon_campaigns`, `coupon_codes`, `coupon_email_log`, `campaign_usage` — todas com RLS habilitado. Vendedor so acessa dados proprios.
- **Anti-spam:** Max 1 email de cupom por cliente a cada 30 dias via `coupon_email_log`.
- **Validacao no checkout:** Codigo de campanha so pode ser usado pelo `customer_id` designado — impede compartilhamento.
- **Codigos unicos:** Sufixo alfanumerico de 4 caracteres (36^4 = 1.679.616 combinacoes por prefixo) — mais que suficiente para o volume esperado.

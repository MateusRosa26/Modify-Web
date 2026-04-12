# Spec: Sistema de Referral / Afiliados / Indicação

> **Data:** 2026-04-01
> **Status:** Aprovado
> **Branch:** `referal2`
> **Abordagem:** B — Sistema separado com integração no checkout

---

## 1. Visão Geral

Dois programas de incentivo para a Modify:

| Programa | Quem | Como entra | Incentivo | Código/Link |
|----------|------|------------|-----------|-------------|
| **Indicação (Cliente)** | Compradores existentes | Automático na 1ª compra | Metas progressivas → cupons de desconto (uso único) | Código + link |
| **Afiliado** | Qualquer pessoa | Cadastro + aprovação manual | Cashback % em tiers progressivos (ou comissão personalizada) | Código + link |

Os programas são separados. Cliente tem código de indicação (ganha cupons por metas), afiliado tem código de afiliado (ganha cashback %). Uma pessoa pode participar de ambos.

Influencers/parceiros são tratados como afiliados com `custom_commission_rate` — quando preenchido, ignora o tier e usa a comissão personalizada. Código pode ser customizado pelo admin.

---

## 2. Regras de Negócio

### Base de cálculo da comissão
**Valor do produto após descontos, sem frete.**
Exemplo: pedido R$100, desconto R$10, frete R$20 → base = R$90. Afiliado com 10% ganha R$9,00.

Fórmula: `commission_amount = (subtotal - discount_amount) × commission_percent`

### Código de afiliado no checkout
- Comprador usa **um código por pedido**: pode ser cupom (tabela `coupons`) OU código de afiliado (tabela `referral_codes`). Nunca ambos.
- O campo no checkout é unificado. A validação tenta como cupom primeiro, depois como referral code.
- O código de afiliado gera desconto para o comprador E registra comissão para o afiliado.
- Quando o código é de afiliado, o desconto que ele gera reduz a base de cálculo da própria comissão.

### Rastreamento via link
- Link: `modifybr.com.br?ref=CODIGO`
- Salva código em localStorage com expiração de 7 dias
- No checkout, pré-preenche o campo de código (se não expirou)
- Código digitado manualmente no checkout SEMPRE prevalece sobre o cookie

### Cashback (afiliado)
- Tiers progressivos baseados em quantidade de vendas atribuídas
- Máximo de 10% (a empresa retém 15% por venda)
- Valores preliminares: 3% → 5% → 7% (a refinar)
- Novas vendas usam o tier atual; comissões anteriores mantêm o % original
- **Comissão personalizada:** se `custom_commission_rate` estiver preenchido no perfil, ignora tiers e usa esse valor fixo (para influencers/parceiros)

### Programa de indicação (cliente)
- Benefício bidirecional: indicado ganha desconto na compra, indicador ganha cupom de uso único
- Metas progressivas por quantidade de indicações convertidas (valores a refinar)
- Cupons gerados são inseridos na tabela `coupons` existente (reusa validação)

### Quarentena e saques
- Comissão fica pendente por 14 dias após a compra
- Se pedido cancelado/estornado durante quarentena → comissão cancelada
- Valor mínimo para saque: R$50 (aumentar para R$100 futuramente)
- Saque via PIX, processamento manual pela equipe Modify
- Afiliado NÃO pode ganhar comissão na própria compra

### Cadastro de afiliado
- Usa conta Modify existente (não cria conta separada)
- Ativação dentro da área logada, preenchendo dados adicionais (chave PIX)
- Aprovação manual pela equipe Modify
- Admin pode setar `custom_commission_rate` e código personalizado para parceiros/influencers
- Cliente vira referrer automaticamente na 1ª compra

### Geração de código
- **Afiliado:** prefixo do primeiro nome + 4 dígitos aleatórios (ex: `MARIA4829`). Segue padrão de `generateCode()` em `use-seller-coupons.ts`. Admin pode sobrescrever com código personalizado (ex: `NOMEINFLUENCER`)
- **Referrer (cliente):** `REF-` + primeiras 4 letras do nome + 4 dígitos (ex: `REF-JOAO1234`)
- Todos os códigos são uppercase, sem acentos, verificados por unicidade no insert

---

## 3. Database Schema

### Novas tabelas

#### `affiliate_tiers`
Níveis de cashback progressivo. Configuração da plataforma.

| Campo | Tipo | Constraints | Descrição |
|-------|------|-------------|-----------|
| `id` | UUID | PK, default gen_random_uuid() | |
| `name` | VARCHAR | NOT NULL | Ex: "Bronze", "Prata", "Ouro" |
| `commission_percent` | NUMERIC(5,2) | NOT NULL, CHECK <= 10 | Ex: 3.00, 5.00, 7.00 |
| `min_sales_count` | INT | NOT NULL, default 0 | Vendas mínimas para atingir |
| `sort_order` | INT | NOT NULL | Ordem de exibição |
| `created_at` | TIMESTAMPTZ | default now() | |

#### `affiliate_profiles`
Perfil do afiliado. 1:1 com auth.users.

| Campo | Tipo | Constraints | Descrição |
|-------|------|-------------|-----------|
| `id` | UUID | PK, default gen_random_uuid() | |
| `user_id` | UUID | FK → auth.users, UNIQUE, NOT NULL | |
| `type` | VARCHAR | NOT NULL, CHECK IN ('affiliate','referrer') | Tipo de programa |
| `status` | VARCHAR | NOT NULL, default 'pending', CHECK IN ('pending','approved','rejected','suspended') | |
| `tier_id` | UUID | FK → affiliate_tiers, NULL | Tier atual (NULL para referrer) |
| `custom_commission_rate` | NUMERIC(5,2) | NULL, CHECK <= 15 | Comissão personalizada — quando preenchido, ignora tier. Para influencers/parceiros |
| `pix_key` | TEXT | NULL | Chave PIX (obrigatório para affiliate) |
| `referral_code` | VARCHAR(20) | UNIQUE, NOT NULL | Código único |
| `total_sales_count` | INT | default 0 | Vendas atribuídas |
| `total_sales_amount` | NUMERIC(10,2) | default 0 | Valor total de vendas |
| `balance` | NUMERIC(10,2) | default 0 | Saldo disponível para saque |
| `pending_balance` | NUMERIC(10,2) | default 0 | Saldo em quarentena |
| `created_at` | TIMESTAMPTZ | default now() | |
| `approved_at` | TIMESTAMPTZ | NULL | |

#### `referral_codes`
Códigos de referral com configuração de desconto.

| Campo | Tipo | Constraints | Descrição |
|-------|------|-------------|-----------|
| `id` | UUID | PK, default gen_random_uuid() | |
| `affiliate_id` | UUID | FK → affiliate_profiles, NOT NULL | |
| `code` | VARCHAR(20) | UNIQUE, NOT NULL | O código em si |
| `discount_type` | VARCHAR | NOT NULL, CHECK IN ('percentage','fixed') | Tipo de desconto para o comprador |
| `discount_value` | NUMERIC(10,2) | NOT NULL | Valor do desconto |
| `is_active` | BOOLEAN | default true | |
| `created_at` | TIMESTAMPTZ | default now() | |

#### `affiliate_commissions`
Registro de cada comissão gerada.

| Campo | Tipo | Constraints | Descrição |
|-------|------|-------------|-----------|
| `id` | UUID | PK, default gen_random_uuid() | |
| `affiliate_id` | UUID | FK → affiliate_profiles, NOT NULL | |
| `order_id` | UUID | FK → orders, UNIQUE, NOT NULL | Uma comissão por pedido |
| `order_amount` | NUMERIC(10,2) | NOT NULL | Base: subtotal - discount_amount |
| `commission_percent` | NUMERIC(5,2) | NOT NULL | % no momento da venda |
| `commission_amount` | NUMERIC(10,2) | NOT NULL | Valor calculado |
| `status` | VARCHAR | NOT NULL, default 'pending', CHECK IN ('pending','available','paid','cancelled') | |
| `quarantine_until` | TIMESTAMPTZ | NOT NULL | created_at + 14 dias |
| `created_at` | TIMESTAMPTZ | default now() | |

#### `affiliate_withdrawals`
Solicitações de saque.

| Campo | Tipo | Constraints | Descrição |
|-------|------|-------------|-----------|
| `id` | UUID | PK, default gen_random_uuid() | |
| `affiliate_id` | UUID | FK → affiliate_profiles, NOT NULL | |
| `amount` | NUMERIC(10,2) | NOT NULL | Valor solicitado |
| `pix_key` | TEXT | NOT NULL | Chave PIX no momento do saque |
| `status` | VARCHAR | NOT NULL, default 'requested', CHECK IN ('requested','approved','paid','rejected') | |
| `rejection_reason` | TEXT | NULL | Motivo da rejeição |
| `requested_at` | TIMESTAMPTZ | default now() | |
| `processed_at` | TIMESTAMPTZ | NULL | |
| `processed_by` | UUID | FK → auth.users, NULL | Admin que processou |

#### `referral_tracking`
Rastreamento de visitas via link de referral.

| Campo | Tipo | Constraints | Descrição |
|-------|------|-------------|-----------|
| `id` | UUID | PK, default gen_random_uuid() | |
| `referral_code` | VARCHAR(20) | NOT NULL | |
| `visitor_id` | TEXT | NOT NULL | ID anônimo (localStorage) |
| `landed_at` | TIMESTAMPTZ | default now() | |
| `expires_at` | TIMESTAMPTZ | NOT NULL | landed_at + 7 dias |
| `converted_order_id` | UUID | FK → orders, NULL | Preenchido na conversão |

#### `referral_milestones`
Configuração das metas do programa de indicação.

| Campo | Tipo | Constraints | Descrição |
|-------|------|-------------|-----------|
| `id` | UUID | PK, default gen_random_uuid() | |
| `required_referrals` | INT | NOT NULL, UNIQUE | Ex: 3, 5, 10 |
| `reward_discount_percent` | NUMERIC(5,2) | NOT NULL | Desconto do cupom gerado |
| `sort_order` | INT | NOT NULL | |

#### `referral_milestone_rewards`
Cupons ganhos ao atingir metas.

| Campo | Tipo | Constraints | Descrição |
|-------|------|-------------|-----------|
| `id` | UUID | PK, default gen_random_uuid() | |
| `affiliate_id` | UUID | FK → affiliate_profiles, NOT NULL | |
| `milestone_id` | UUID | FK → referral_milestones, NOT NULL | |
| `coupon_id` | UUID | FK → coupons, NOT NULL | Cupom gerado (uso único) |
| `created_at` | TIMESTAMPTZ | default now() | |

UNIQUE constraint em `(affiliate_id, milestone_id)` — cada milestone só pode ser atingido uma vez por afiliado.

### Modificação em tabela existente

#### `orders`
Adicionar campo:
- `referral_code` VARCHAR(20) NULL — código de referral usado neste pedido

### Índices

```sql
CREATE INDEX idx_affiliate_profiles_user_id ON affiliate_profiles(user_id);
CREATE INDEX idx_affiliate_profiles_referral_code ON affiliate_profiles(referral_code);
CREATE INDEX idx_referral_codes_code ON referral_codes(code);
CREATE INDEX idx_affiliate_commissions_affiliate_id ON affiliate_commissions(affiliate_id);
CREATE INDEX idx_affiliate_commissions_status ON affiliate_commissions(status);
CREATE INDEX idx_affiliate_commissions_quarantine ON affiliate_commissions(quarantine_until) WHERE status = 'pending';
CREATE INDEX idx_affiliate_withdrawals_affiliate_id ON affiliate_withdrawals(affiliate_id);
CREATE INDEX idx_affiliate_withdrawals_status ON affiliate_withdrawals(status);
CREATE INDEX idx_referral_tracking_code ON referral_tracking(referral_code);
CREATE INDEX idx_referral_tracking_visitor ON referral_tracking(visitor_id);
CREATE INDEX idx_orders_referral_code ON orders(referral_code) WHERE referral_code IS NOT NULL;
```

### RLS (Row Level Security)

| Tabela | Select | Insert | Update | Delete |
|--------|--------|--------|--------|--------|
| `affiliate_tiers` | Todos (config pública) | Admin only | Admin only | Admin only |
| `affiliate_profiles` | Owner (user_id = auth.uid()) | Authenticated | Owner | Nenhum |
| `referral_codes` | Todos (para validação no checkout) | Service role | Owner do affiliate | Nenhum |
| `affiliate_commissions` | Owner do affiliate | Service role | Service role | Nenhum |
| `affiliate_withdrawals` | Owner do affiliate | Owner do affiliate | Service role (admin processa) | Nenhum |
| `referral_tracking` | Owner do referral_code | Anon (qualquer visitante) | Service role | Nenhum |
| `referral_milestones` | Todos (config pública) | Admin only | Admin only | Admin only |
| `referral_milestone_rewards` | Owner do affiliate | Service role | Nenhum | Nenhum |

---

## 4. Fluxos

### Fluxo A: Cadastro de afiliado

1. Visitante acessa `/afiliados` (landing page pública)
2. Clica "Quero ser afiliado"
   - Logado → redireciona para `/conta/afiliado/cadastro`
   - Não logado → `/entrar?redirect=/conta/afiliado/cadastro`
3. Preenche formulário: chave PIX
4. Sistema cria `affiliate_profiles` (type=affiliate, status=pending, tier=inicial, code=auto-gerado)
5. Admin recebe email de novo pedido de aprovação
6. Admin aprova/rejeita no painel (pode setar `custom_commission_rate` e código personalizado para influencers/parceiros)
7. Afiliado recebe email com resultado

### Fluxo C: Ativação automática do programa de indicação

1. Cliente faz primeira compra na Modify (pagamento confirmado)
2. Trigger cria `affiliate_profiles` (type=referrer, status=approved, code=auto-gerado)
3. Email: "Indique amigos e ganhe cupons!" com código e link
4. Seção "Minhas indicações" aparece em `/conta`

### Fluxo D: Visitante clica no link de referral

1. Acessa `modifybr.com.br?ref=CODIGO`
2. Hook global (`useReferralTracking` em App.tsx) detecta `?ref=`
3. Salva em localStorage: `{ code, landed_at, expires_at: +7 dias }`
4. Insere registro em `referral_tracking`
5. Remove `?ref=` da URL via `history.replaceState`

### Fluxo E: Checkout com código de afiliado

1. Comprador chega no checkout
2. Sistema verifica localStorage por referral salvo
   - Existe e não expirou → pré-preenche campo de código
3. Comprador pode digitar/alterar código manualmente (prevalece sobre cookie)
4. Ao aplicar código:
   a. Tenta validar como cupom (tabela `coupons`) — se encontrar, fluxo normal de cupom
   b. Se não for cupom, tenta como referral code (tabela `referral_codes`)
   c. Valida: afiliado aprovado? Código ativo? Comprador ≠ afiliado?
   d. Aplica desconto ao comprador
5. Ao criar pedido:
   a. Salva `referral_code` em `orders`
   b. Edge function `referral-commission` calcula: se `custom_commission_rate` → usa esse valor; senão → usa `tier.commission_percent`. Fórmula: `(subtotal - discount_amount) × rate`
   c. Insere `affiliate_commissions` (status=pending, quarantine_until=+14 dias)
   d. Atualiza `affiliate_profiles`: total_sales_count++, pending_balance += commission
   e. Atualiza `referral_tracking`: converted_order_id
   f. Se custom_commission_rate é null: verifica promoção de tier
   g. Se type=referrer: verifica milestones → gera cupom se atingiu
6. Notificações: email ao afiliado (venda atribuída), email ao cliente se milestone atingido

### Fluxo F: Liberação de comissão (quarentena)

1. Cron a cada 6h (`referral-cron`)
2. Busca `affiliate_commissions` com status=pending E quarantine_until <= now()
3. Para cada:
   - Pedido cancelado/estornado → status=cancelled, debita pending_balance
   - Pedido OK → status=available, move pending_balance → balance

### Fluxo G: Solicitação de saque

1. Afiliado acessa dashboard → "Solicitar saque"
2. Valida: balance >= R$50
3. Cria `affiliate_withdrawals` (status=requested, snapshot do PIX)
4. Debita balance de `affiliate_profiles`
5. Email à equipe Modify
6. Admin processa: aprova (marca paid) ou rejeita (credita balance de volta)
7. Email ao afiliado com resultado

### Fluxo H: Promoção de tier

1. Após cada venda atribuída, verifica `total_sales_count` contra `affiliate_tiers`
2. Se qualifica para tier superior: atualiza `tier_id`
3. Novas vendas usam novo %; comissões anteriores mantêm % original

---

## 5. Frontend — Páginas e Componentes

### Páginas novas

#### Públicas
| Rota | Componente | Descrição |
|------|------------|-----------|
| `/afiliados` | `AffiliateLandingPage` | Landing do programa. Benefícios, tiers, CTA cadastro |

#### Área do afiliado
| Rota | Componente | Descrição |
|------|------------|-----------|
| `/conta/afiliado` | `AffiliateDashboard` | Saldo disponível/pendente, vendas do mês, tier |
| `/conta/afiliado/vendas` | `AffiliateSalesPage` | Vendas atribuídas, status da comissão |
| `/conta/afiliado/saques` | `AffiliateWithdrawalsPage` | Histórico + solicitar saque |
| `/conta/afiliado/configuracoes` | `AffiliateSettingsPage` | PIX, código, link para compartilhar |
| `/conta/afiliado/cadastro` | `AffiliateSignupPage` | Formulário de ativação |

#### Área do cliente (indicação)
| Rota | Componente | Descrição |
|------|------------|-----------|
| `/conta/indicacoes` | `ReferralProgressPage` | Progresso metas, indicações, cupons ganhos, código |

#### Admin
| Rota | Componente | Descrição |
|------|------------|-----------|
| `/admin/afiliados` | `AdminAffiliatesPage` | Lista, aprovação, status, tipo, tier |
| `/admin/afiliados/saques` | `AdminWithdrawalsPage` | Saques pendentes, aprovar/rejeitar |
| `/admin/afiliados/configuracao` | `AdminAffiliateTiersPage` | Gerenciar tiers, milestones |

### Componentes reutilizáveis

| Componente | Onde usa | O que faz |
|------------|----------|-----------|
| `ReferralCodeInput` | `CheckoutSummaryPanel` | Campo unificado cupom/referral code |
| `ReferralShareCard` | Dashboard afiliado, indicações | Código + link + copiar/compartilhar |
| `AffiliateStatsCards` | Dashboard afiliado | Cards: saldo, pendente, vendas, tier |
| `MilestoneProgressBar` | Indicações do cliente | Barra visual X/Y para próximo cupom |
| `WithdrawalRequestModal` | Dashboard afiliado | Modal saque (saldo, mínimo, PIX) |
| `AffiliateStatusBadge` | Admin, dashboard | Badge: pendente/aprovado/suspenso |
| `CommissionStatusBadge` | Vendas do afiliado | Badge: quarentena/disponível/paga |

### Hooks novos

| Hook | Responsabilidade |
|------|-----------------|
| `useValidateReferralCode` | Valida código no checkout: busca em referral_codes, checa afiliado aprovado, bloqueia auto-compra |
| `useAffiliateProfile` | CRUD do perfil de afiliado do usuário logado |
| `useAffiliateCommissions` | Lista comissões com filtros (status, período) |
| `useAffiliateWithdrawals` | Lista saques + mutation solicitar saque |
| `useAffiliateDashboardStats` | Dados agregados: saldo, vendas, tier |
| `useReferralProgress` | Cliente: indicações, progresso milestone, cupons |
| `useReferralTracking` | Hook global: detecta ?ref=, salva localStorage, registra visita |
| `useAdminAffiliates` | Admin: lista, aprovar/rejeitar, ajustar tier |
| `useAdminWithdrawals` | Admin: lista saques, processar |

### Modificações em componentes existentes

| Arquivo | Mudança |
|---------|---------|
| `CheckoutSummaryPanel.tsx` | Campo de cupom aceita referral codes. Lógica: tenta cupom → tenta referral → erro |
| `useCreateOrder.ts` | Adiciona referral_code ao insert. Se referral, chama `referral-commission` |
| `App.tsx` | Adiciona `useReferralTracking` no provider stack |
| Menu lateral da conta | Link "Minhas indicações" (clientes) e "Painel de afiliado" (afiliados) |
| Admin sidebar | Seção "Afiliados" com sub-links |

---

## 6. Edge Functions

### 3 functions consolidadas

#### `referral-commission`
**Trigger:** Chamada pelo frontend após pagamento confirmado.

Responsabilidades:
1. Buscar affiliate_profiles pelo referral_code do pedido
2. Validar: afiliado aprovado, comprador ≠ afiliado
3. Calcular comissão: se `custom_commission_rate` → usar; senão → `tier.commission_percent`. Fórmula: `(subtotal - discount_amount) × rate`
4. Inserir `affiliate_commissions` (status=pending, quarantine_until=+14 dias)
5. Atualizar `affiliate_profiles`: total_sales_count++, total_sales_amount+=, pending_balance+=
6. Atualizar `referral_tracking`: converted_order_id
7. Verificar promoção de tier (comparar total_sales_count com affiliate_tiers)
8. Se type=referrer: verificar milestones, gerar cupom se atingido
9. Disparar notificações (chamar referral-notifications)

#### `referral-cron`
**Trigger:** Cron a cada 6h.

Responsabilidades:
1. Buscar `affiliate_commissions` com status=pending E quarantine_until <= now()
2. Para cada: checar status do pedido (cancelado/estornado?)
   - OK → status=available, mover pending_balance → balance
   - Cancelado → status=cancelled, debitar pending_balance

#### `referral-notifications`
**Trigger:** Chamada por outras functions ou pelo frontend.

Recebe `{ type, data }` e despacha o template correto:

| type | Template | Destinatário |
|------|----------|-------------|
| `sale_attributed` | `affiliate-sale-attributed.ts` | Afiliado |
| `milestone_reached` | `affiliate-milestone-reached.ts` | Cliente (referrer) |
| `affiliate_approved` | `affiliate-approved.ts` | Afiliado |
| `affiliate_rejected` | `affiliate-rejected.ts` | Afiliado |
| `withdrawal_requested` | `affiliate-withdrawal-requested.ts` | Equipe Modify |
| `withdrawal_processed` | `affiliate-withdrawal-processed.ts` | Afiliado |

### Templates de email (6 novos)

Todos em `supabase/functions/_shared/email/templates/`:

| Template | Conteúdo |
|----------|----------|
| `affiliate-sale-attributed.ts` | "Venda atribuída! Comissão R$X pendente (libera em 14 dias)" |
| `affiliate-milestone-reached.ts` | "Parabéns! X indicações. Cupom de Y%: CÓDIGO" |
| `affiliate-approved.ts` | "Cadastro aprovado! Seu código: X" |
| `affiliate-rejected.ts` | "Cadastro não aprovado neste momento" |
| `affiliate-withdrawal-requested.ts` | "Novo saque: R$X para PIX Y. Aprovar no painel." |
| `affiliate-withdrawal-processed.ts` | "Saque R$X aprovado/rejeitado" |

### Cron

| Job | Intervalo | Function |
|-----|-----------|----------|
| Liberar comissões da quarentena | A cada 6h | `referral-cron` |

---

## 7. Integração com sistemas existentes

| Sistema | Integração |
|---------|-----------|
| **Checkout** | Campo unificado cupom/referral no `CheckoutSummaryPanel`. Validação: tenta cupom → tenta referral. Um por pedido. |
| **useCreateOrder** | Adiciona `referral_code` ao insert. Chama `referral-commission` se for referral. |
| **Tabela coupons** | Cupons de milestone inseridos aqui (max_uses=1, subsidy_type=platform). Reusa toda validação existente. |
| **Email** | 6 novos templates seguindo padrão existente. Function hub `referral-notifications`. |
| **Analytics** | Novos eventos: `referral_click`, `referral_applied`, `referral_converted`. Padrão `trackEvent`. |
| **Admin** | Nova seção no admin. Segue padrão de AdminCouponsPage/AdminSellersPage. |
| **Auth** | Sem mudança em roles. Afiliado é perfil separado (affiliate_profiles), não user_type. |

---

## 8. Valores a refinar após feature funcional

Os seguintes valores serão ajustados após o sistema estar implementado e testado:

- Percentuais exatos dos tiers de cashback (preliminar: 3% → 5% → 7%)
- Thresholds de vendas para cada tier
- Níveis e cupons do programa de indicação (ex: 3 ind = 5%, 5 ind = 10%)
- Valor do desconto que o código de afiliado gera para o comprador
- Validade dos cupons de milestone
- Valor mínimo de saque (inicial R$50, futuro R$100)

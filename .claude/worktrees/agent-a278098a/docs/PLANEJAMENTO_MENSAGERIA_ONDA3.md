# Planejamento: Mensageria Onda 3 — Ativação de Sellers e Gestão de Conta

**Fonte:** `modify_onda3_mensageria.pdf` (Onda 3 — Ativação de Sellers e Gestão de Conta)  
**Prioridade em conflitos:** O contexto já validado da branch `mensageria` (layout base, padrão de templates, NF-e opcional, spec Onda 2) prevalece sobre eventuais inconsistências do PDF.

---

## Resumo da Onda 3

| Item | Descrição |
|------|-----------|
| **Foco** | Reduzir abandono pós-cadastro de sellers e saúde financeira das contas com planos pagos |
| **Novos e-mails** | 4 (todos Seller) |
| **Códigos** | S4, S5, S14, S15 |

---

## E-mails a implementar

### S4 — Nudge de ativação — Sua loja está quase pronta

| Campo | Valor |
|-------|--------|
| **Código** | S4 |
| **Gatilho** | Seller verificou e-mail há **3 dias** e **não cadastrou nenhum produto** |
| **Timing** | +3 dias após verificação de e-mail |
| **Cancelar se** | Seller já cadastrou pelo menos um produto antes dos 3 dias |
| **Objetivo** | Reduzir abandono; incentivar o primeiro produto |

**Subject:** `{{nome_seller}}, sua loja na Modify está quase pronta`

**Corpo (resumo):**  
Olá, {{nome_seller}}! Vimos que você criou sua conta na Modify, mas ainda não cadastrou seu primeiro produto. Passos: (1) Cadastrar pelo menos um produto com fotos e descrição, (2) Configurar método de envio, (3) Pronto. “O primeiro produto costuma levar menos de 10 minutos.” CTA: [ CADASTRAR MEU PRIMEIRO PRODUTO ] → link para página de cadastro de produto.

**Variáveis:** `nome_seller`  
**Tom:** encorajador.  
**Envio:** **apenas 1 vez na vida** por seller (nunca reenviar, mesmo que continue sem produtos).  
**Nota do PDF:** Se o seller cadastrar produto após este e-mail, disparar S5.

---

### S5 — Parabéns — Primeiro produto cadastrado!

| Campo | Valor |
|-------|--------|
| **Código** | S5 |
| **Gatilho** | Seller **cadastrou e publicou** o primeiro produto na plataforma |
| **Timing** | Imediato após publicação do primeiro produto |
| **Cancelar se** | Não é o primeiro produto (disparar apenas uma vez) |
| **Objetivo** | Reforço positivo + dicas para otimizar a loja |
| **“Publicado”** | Basta `status = 'ACTIVE'` no produto (sem exigir `published_at`) |

**Subject:** `Sua loja na Modify está no ar, {{nome_seller}}!`

**Corpo (resumo):**  
Parabéns pelo primeiro produto publicado. Dicas: fotos de qualidade (fundo neutro, 3+ fotos), descrições completas (material, medidas, cuidados), mais variedade (5+ produtos = mais visibilidade). CTA: [ CADASTRAR MAIS PRODUTOS ] → página de cadastro de produto.

**Variáveis:** `nome_seller`  
**Tom:** celebratório e motivacional.

---

### S14 — Confirmação de mudança de plano

| Campo | Valor |
|-------|--------|
| **Código** | S14 |
| **Gatilho** | Seller **alterou o plano** na plataforma (upgrade ou downgrade) |
| **Timing** | Imediato após mudança de plano confirmada |
| **Objetivo** | Confirmar a mudança, detalhar o novo plano, transmitir confiança |

**Subject:** `Plano atualizado: {{nome_plano_novo}} na Modify`

**Corpo (resumo):**  
Confirmamos a alteração do seu plano. Detalhes: Plano anterior: {{nome_plano_anterior}}, Novo plano: {{nome_plano_novo}}, Comissão por venda: {{comissao_novo_plano}}, Mensalidade: {{mensalidade_novo_plano}}. CTA: [ VER MEU PLANO ] → página de plano/assinatura no painel do seller.

**Variáveis:**  
- `nome_seller`, `nome_plano_anterior`, `nome_plano_novo`, `comissao_novo_plano`, `mensalidade_novo_plano`  
- Valores: nome_plano = Free / Plus / Pro; comissão = 15% / 12% / 10%; mensalidade = Gratuito / R$49,90 / R$149,90  

**Tom:** informativo e transparente; copy neutra para upgrade e downgrade.

> **Observação — gatilho S14:** Hoje a mudança de plano é feita **manualmente direto no banco de dados**. O **template deve ficar pronto** (copy, variáveis, preview). O **gatilho (envio automático ao mudar plano)** ficará para quando existir fluxo de mudança de plano via painel/API; aí basta chamar a função de envio com os dados do plano anterior e novo.

---

### S15 — Aviso de pagamento pendente do plano

| Campo | Valor |
|-------|--------|
| **Código** | S15 |
| **Gatilho** | **Falha na cobrança** da mensalidade do plano (Plus ou Pro) |
| **Timing** | Imediato após falha de pagamento detectada |
| **Cancelar se** | Pagamento regularizado antes do disparo |
| **Objetivo** | Alertar sobre a falha, evitar churn involuntário, orientar regularização |

**Subject:** `Atenção: não conseguimos processar o pagamento do seu plano Modify`

**Corpo (resumo):**  
Não conseguimos processar o pagamento da mensalidade do plano {{nome_plano}} referente a {{mes_referencia}}. Loja continua ativa; se não regularizar, plano pode ser alterado para Free (comissão sobe para 15%). Como resolver: atualizar método de pagamento no painel; cobrança será tentada novamente. CTA: [ ATUALIZAR PAGAMENTO ] → página de pagamento/assinatura no painel.

**Variáveis:** `nome_seller`, `nome_plano`, `mes_referencia`, `comissao_atual` (12% Plus ou 10% Pro)  
**Tom:** sério mas não alarmista.  
**Aplicável apenas:** planos Plus e Pro (Free não tem mensalidade).

> **Observação — gatilho S15:** Deixar o **template pronto** (copy, variáveis, preview), **sem implementar gatilho por enquanto**. Voltar neste item no futuro para: (1) definir provedor de cobrança e evento de falha de pagamento; (2) conectar webhook/job que dispara o S15; (3) eventual segundo aviso após X dias e regra de downgrade automático para Free.

---

## Convenções (alinhadas ao contexto atual)

- **Layout e estilo:** usar `wrapEmailLayout()` de `src/utils/email/layout.ts`; botões na cor chart `#7EBFE6`; tom profissional; pt-BR.
- **Nomenclatura:** manter padrão existente (ex.: `seller_activation_nudge`, `seller_first_product`, `seller_plan_change`, `seller_payment_failed` ou equivalentes sem código S4/S5 no nome do arquivo).
- **Domínio:** `VITE_APP_URL` / `https://www.modifybr.com` para links.
- **Preview:** incluir os 4 templates em `EmailPreviewPage` com `TEMPLATE_KEYS` e `MOCK_DATA`.

---

## Dependências técnicas (validação no código)

### Já existente no projeto

- **Layout de e-mail:** `wrapEmailLayout` em `src/utils/email/layout.ts`.
- **Planos seller:** `public_seller_subscriptions` (seller_id, subscription_plan: FREE | PLUS | PRO | PREMIUM); hooks `useSellerSubscription`, `useSubscriptionPlans`; planos Free/Plus/Pro (PREMIUM tratado como PRO).
- **Produtos:** tabela `products` com `seller_id`, `status` (DRAFT, ACTIVE, etc.), `published_at`; criação/atualização em `product-creation.ts` e `product-update.ts`.
- **Verificação de e-mail:** campo `is_email_verified` na tabela `users`; atualizado em `verify-email-token` e `verify-email-code`; após sucesso, chamada a `send-welcome-seller` (S3).

### A definir ou implementar

1. **S4 — “Verificou e-mail há 3 dias”**  
   Hoje só existe `is_email_verified` e `updated_at` em `users`. O `updated_at` pode ser sobrescrito por outras atualizações do perfil.  
   - **Recomendação:** criar coluna `email_verified_at` (timestamptz) em `users` (ou na tabela de perfis onde está `is_email_verified`) e preenchê-la quando `is_email_verified` for setado para `true` nas Edge Functions `verify-email-token` e `verify-email-code`.  
   - **Cron S4:** job (ex.: diário) que lista sellers com `email_verified_at` entre ~3 e 4 dias atrás, sem nenhum produto com `status = 'ACTIVE'` (ou critério combinado com `published_at`), e envia S4 uma única vez (controle de “já enviado S4” — ver pergunta 1 abaixo).

2. **S5 — “Primeiro produto publicado”**  
   - **Opção A (recomendada):** trigger no banco: ao fazer `INSERT` ou `UPDATE` em `products` que resulte em `status = 'ACTIVE'` (e opcionalmente `published_at` preenchido), chamar Edge Function ou fila que: (1) conta produtos ACTIVE do mesmo `seller_id`; (2) se count = 1, envia S5 e marca que S5 já foi enviado para esse seller (ex.: tabela `seller_email_events` ou flag em `seller_profiles`).  
   - **Opção B:** no front, após sucesso do create/update que deixa o produto ACTIVE, chamar uma Edge Function passando `seller_id`; a função faz a contagem e o envio único de S5.  
   - **Definição de “publicado”:** **basta `status = 'ACTIVE'`** (decisão do time; não exige `published_at`).

3. **S14 — Mudança de plano**  
   - **Situação atual:** mudança de plano é feita **manualmente no banco**. Template fica pronto; **gatilho será conectado quando houver fluxo de mudança via painel/API** — aí chamar a função de envio S14 com seller_id, plano_anterior, plano_novo e dados de comissão/mensalidade (tabela `subscription_plans` ou mapeamento Free/Plus/Pro).

4. **S15 — Falha de pagamento**  
   - **Decisão:** template pronto, **sem gatilho por enquanto**. Revisitar no futuro: provedor de cobrança, webhook de falha, segundo aviso, downgrade automático para Free.

---

## Checklist de implementação (sugerido)

### Fase 1 — Templates e preview

- [x] **S4:** criar `src/utils/email/templates/seller-activation-nudge.ts`; usar `wrapEmailLayout`; registrar em `templates.ts`; adicionar em `EmailPreviewPage`.
- [x] **S5:** criar `src/utils/email/templates/seller-first-product.ts`; idem.
- [x] **S14:** criar `src/utils/email/templates/seller-plan-change.ts`; idem.
- [x] **S15:** criar `src/utils/email/templates/seller-payment-failed.ts`; idem.

### Fase 2 — Gatilhos e persistência

- [x] **S4:** (1) Coluna `email_verified_at` em `users` + preenchimento em `verify-email-token` e `verify-email-code`; (2) Tabela `seller_email_events`; (3) Edge Function `check-seller-activation-reminder` (cron 1x/dia); migração em `supabase/migrations/20250301000000_onda3_seller_emails.sql`. **Pendente:** agendar cron no Supabase.
- [x] **S5:** Gatilho no frontend (create/update produto com status ACTIVE); Edge Function `notify-first-product`; persistência em `seller_email_events` (s5).
- [x] **S14:** Apenas template + preview. Gatilho quando houver fluxo de mudança de plano (hoje é manual no banco).
- [x] **S15:** Apenas template + preview. **Sem gatilho** — revisitar depois (webhook falha de pagamento, segundo aviso, downgrade).

### Fase 3 — Documentação e testes

- [x] Criar `docs/MENSAGERIA_ONDA3_SPEC.md` com os 4 e-mails (subject, variáveis, gatilhos, arquivos).
- [ ] Testar preview de todos os templates em `/dev/email-preview`.
- [ ] Agendar cron para `check-seller-activation-reminder` no painel Supabase (1x/dia).
- [ ] Testar fluxos reais (ou com dados de teste): S4 após 3 dias, S5 no primeiro produto.

---

## Decisões do time (incorporadas)

| Item | Decisão |
|------|--------|
| **S4 — Já enviado** | Apenas **1 vez na vida** por seller (nunca reenviar). |
| **S5 — Publicado** | Basta **`status = 'ACTIVE'`** (não exige `published_at`). |
| **S14 — Gatilho** | Hoje mudança de plano é **manual no banco**. Template pronto; gatilho quando houver fluxo via painel/API. |
| **S15 — Gatilho** | Template pronto, **sem gatilho por enquanto**. Revisitar depois: webhook falha de pagamento, segundo aviso, downgrade. |

---

*Documento atualizado com as decisões do time. S14 e S15 têm observações claras no corpo do doc para retomada futura.*

# Mensageria Onda 3 — Ativação de Sellers e Gestão de Conta

Especificação dos e-mails da Onda 3. **Padrão visual:** layout base (`wrapEmailLayout`), botões #7EBFE6, tom profissional, pt-BR.

---

## Resumo

| Código | Nome                     | Gatilho                          | Destinatário |
|--------|--------------------------|----------------------------------|--------------|
| S4     | Nudge ativação 3 dias    | Verificou e-mail há 3 dias, 0 produtos ACTIVE | Seller |
| S5     | Primeiro produto         | Primeiro produto com status ACTIVE publicado  | Seller |
| S14    | Mudança de plano         | Alteração de plano (upgrade/downgrade)         | Seller |
| S15    | Pagamento pendente       | Falha na cobrança da mensalidade (Plus/Pro)    | Seller |

S14 e S15: templates prontos; gatilhos a conectar quando houver fluxo (S14: mudança via painel; S15: webhook cobrança).

---

## S4 — Nudge de ativação

- **Subject:** `{{nome_seller}}, sua loja na Modify está quase pronta`
- **Gatilho:** Seller verificou e-mail há 3 dias e não tem nenhum produto com status ACTIVE.
- **Envio:** 1 vez na vida (controle em `seller_email_events.event_type = 's4'`).
- **Implementação:** Cron diário chama Edge Function `check-seller-activation-reminder`. Requer `users.email_verified_at` preenchido nas funções de verificação de e-mail.

---

## S5 — Primeiro produto cadastrado

- **Subject:** `Sua loja na Modify está no ar, {{nome_seller}}!`
- **Gatilho:** Imediato após criação ou atualização de produto que deixa o seller com exatamente 1 produto ACTIVE.
- **Envio:** 1 vez na vida (controle em `seller_email_events.event_type = 's5'`).
- **Implementação:** Frontend chama Edge Function `notify-first-product` com `seller_id` após criar/atualizar produto com status ACTIVE. A função verifica se é o primeiro ACTIVE e envia apenas uma vez.

---

## S14 — Confirmação de mudança de plano

- **Subject:** `Plano atualizado: {{nome_plano_novo}} na Modify`
- **Variáveis:** nome_seller, nome_plano_anterior, nome_plano_novo, comissao_novo_plano, mensalidade_novo_plano.
- **Gatilho:** Quando existir fluxo de mudança de plano via painel/API; hoje a mudança é manual no banco.

---

## S15 — Aviso de pagamento pendente

- **Subject:** `Atenção: não conseguimos processar o pagamento do seu plano Modify`
- **Variáveis:** nome_seller, nome_plano, mes_referencia, comissao_atual.
- **Gatilho:** A conectar quando houver webhook/evento de falha de cobrança (Plus/Pro). Revisitar: segundo aviso, downgrade automático para Free.

---

## Arquivos

| Item              | Caminho |
|-------------------|---------|
| Templates S4–S15  | `src/utils/email/templates/seller-activation-nudge.ts`, `seller-first-product.ts`, `seller-plan-change.ts`, `seller-payment-failed.ts` |
| Registro          | `src/utils/email/templates.ts` |
| Preview           | `src/pages/dev/EmailPreviewPage.tsx` |
| Cron S4           | `supabase/functions/check-seller-activation-reminder/index.ts` |
| S5                | `supabase/functions/notify-first-product/index.ts` |
| Migração          | `supabase/migrations/20250301000000_onda3_seller_emails.sql` (email_verified_at, seller_email_events) |

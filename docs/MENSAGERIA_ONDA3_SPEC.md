# Mensageria Onda 3 — Ativação de Sellers e Gestão de Conta

Especificação dos e-mails da Onda 3. **Padrão visual:** layout base (`wrapEmailLayout`), botões #7EBFE6, tom profissional, pt-BR.

---

## Resumo

| Código | Nome                     | Gatilho                          | Destinatário |
|--------|--------------------------|----------------------------------|--------------|
| S4     | Nudge ativação 3 dias    | Verificou e-mail há 3 dias, 0 produtos ACTIVE | Seller |

---

## S4 — Nudge de ativação

- **Subject:** `{{nome_seller}}, sua loja na Modify está quase pronta`
- **Gatilho:** Seller verificou e-mail há 3 dias e não tem nenhum produto com status ACTIVE.
- **Envio:** 1 vez na vida (controle em `seller_email_events.event_type = 's4'`).
- **Implementação:** Cron diário chama Edge Function `check-seller-activation-reminder`. Requer `users.email_verified_at` preenchido nas funções de verificação de e-mail.

---

## Arquivos

| Item              | Caminho |
|-------------------|---------|
| Template S4       | `src/utils/email/templates/seller-activation-nudge.ts` |
| Registro          | `src/utils/email/templates.ts` |
| Preview           | `src/pages/dev/EmailPreviewPage.tsx` |
| Cron S4           | `supabase/functions/check-seller-activation-reminder/index.ts` |
| Migração          | `supabase/migrations/20250301000000_onda3_seller_emails.sql` (email_verified_at, seller_email_events) |

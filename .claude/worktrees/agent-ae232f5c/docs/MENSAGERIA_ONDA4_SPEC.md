# Mensageria Onda 4 — Engajamento e Retenção

Especificação dos e-mails da Onda 4. **Padrão visual:** layout base (`wrapEmailLayout`), botões #7EBFE6, pt-BR.

---

## Resumo

| Código | Nome | Gatilho | Destinatário |
|--------|------|---------|--------------|
| S17 | Reengajamento seller | Último login há 30 dias | Seller |
| S19 | Ticket resolvido | Ticket marcado como resolvido | Seller (autor do ticket) |
| B12 | Ticket resolvido | Ticket marcado como resolvido | Buyer (autor do ticket) |
| B13 | Reengajamento buyer | Último login há 45 dias; `marketing_emails` não false | Buyer |

---

## S17 — Reengajamento seller (30 dias)

- **Subject:** `{{nome_seller}}, sua loja na Modify está te esperando`
- **Gatilho:** Último login (`last_sign_in_at`) há 30 dias. Envio 1 vez (`seller_email_events` s17).
- **Implementação:** Cron diário → Edge Function `check-seller-reengagement`. Lista usuários com `last_sign_in_at` entre 30 e 31 dias atrás; filtra por seller (seller_profiles); exclui quem já tem evento s17; envia e registra.

---

## S19 — Ticket resolvido (seller)

- **Subject:** `Seu ticket #{{numero_ticket}} foi resolvido`
- **Variáveis:** nome_seller, numero_ticket, assunto_ticket. Sem CTA de avaliação (NPS) por enquanto.
- **Gatilho:** Ticket marcado como resolvido (status = 'resolved'). Frontend chama `notify-ticket-resolved` após sucesso; Edge Function envia S19 ou B12 conforme user_type do autor e grava `resolved_email_sent_at` no ticket.

---

## B12 — Ticket resolvido (buyer)

- **Subject:** `Seu ticket #{{numero_ticket}} foi resolvido`
- **Variáveis:** nome_cliente, numero_ticket, assunto_ticket. Sem CTA de avaliação por enquanto.
- **Gatilho:** Idem S19; mesma Edge Function escolhe B12 quando user_type = CLIENT.

---

## B13 — Reengajamento buyer (45 dias)

- **Subject:** `{{nome_cliente}}, tem novidades esperando por você na Modify`
- **Gatilho:** Último login há 45 dias; `marketing_emails !== false` (envio quando true ou não definido). Envio 1 vez (`user_email_events` b13).
- **Link "Explorar novidades":** `https://www.modifybr.com/explore/products?sort=newest` (ou VITE_APP_URL + path).
- **Implementação:** Cron diário → Edge Function `check-buyer-reengagement`. Lista usuários com last_sign_in entre 45 e 46 dias atrás; filtra user_type CLIENT e marketing_emails (exclui só quando `marketing_emails === false`); exclui quem já tem evento b13; envia e registra.

---

## Arquivos

| Item | Caminho |
|------|---------|
| Templates | `src/utils/email/templates/seller-reengagement.ts`, `seller-ticket-resolved.ts`, `buyer-ticket-resolved.ts`, `buyer-reengagement.ts` |
| Registro | `src/utils/email/templates.ts` |
| Preview | `src/pages/dev/EmailPreviewPage.tsx` |
| Migração | `supabase/migrations/20250301000001_onda4_buyer_events_ticket_resolved.sql` (user_email_events, support_tickets.resolved_email_sent_at) |
| Cron S17 | `supabase/functions/check-seller-reengagement/index.ts` |
| Cron B13 | `supabase/functions/check-buyer-reengagement/index.ts` |
| Ticket resolvido | `supabase/functions/notify-ticket-resolved/index.ts`; gatilho em `src/hooks/support/use-support-tickets.ts` (useMarkTicketResolved, useUpdateTicketStatus) |

---

## Status da implementação (código)

- **Templates (S17, S19, B12, B13):** implementados em `src/utils/email/templates/` e registrados em `templates.ts`; preview em `/dev/email-preview`.
- **Migração:** `20250301000001_onda4_buyer_events_ticket_resolved.sql` — cria `user_email_events`, adiciona `support_tickets.resolved_email_sent_at`.
- **Edge Functions:** `check-seller-reengagement` (S17), `check-buyer-reengagement` (B13), `notify-ticket-resolved` (S19/B12) implementadas; envio via `send-email`; controle de envio único por seller/user/ticket conforme spec.
- **Gatilho ticket resolvido:** em `use-support-tickets.ts`, `useMarkTicketResolved` e `useUpdateTicketStatus` chamam `notify-ticket-resolved` após atualizar status para `resolved`.

---

## Tarefas pendentes (pós-implementação)

- [ ] Rodar migração Onda 4 no Supabase (`20250301000001_onda4_buyer_events_ticket_resolved.sql`).
- [ ] Deploy das Edge Functions: `check-seller-reengagement`, `check-buyer-reengagement`, `notify-ticket-resolved` (dependem de `send-email`).
- [ ] Agendar crons para `check-seller-reengagement` e `check-buyer-reengagement` (1x/dia cada).
- [ ] Testar: preview em `/dev/email-preview`; S19/B12 ao marcar ticket como resolvido; S17/B13 após janela de 30/45 dias (ou simular datas).

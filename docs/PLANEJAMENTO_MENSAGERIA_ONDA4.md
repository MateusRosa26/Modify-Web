# Planejamento: Mensageria Onda 4 — Engajamento e Retenção

**Fonte:** `modify_onda4_mensageria.pdf` (Onda 4 — Engajamento e Retenção)  
**Contexto:** Onda final de templates para o lançamento; foco em reengajamento de inativos e fechamento do ciclo de suporte.  
**Prioridade:** Alinhado ao que já existe (layout base, `wrapEmailLayout`, botões #7EBFE6, pt-BR, padrão de templates e gatilhos das Ondas 1–3).

---

## Resumo da Onda 4

| Item | Descrição |
|------|------------|
| **Foco** | Reengajamento de inativos + qualidade de suporte (fechar ciclo do ticket) |
| **Novos e-mails** | 4 (2 Seller, 2 Buyer) |
| **Códigos** | S17, S19 (Seller) | B12, B13 (Buyer) |
| **Quando implementar** | Após Ondas 1–3 rodando e com volume de usuários |

---

## E-mails a implementar

### S17 — Reengajamento: Sentimos sua falta (Seller)

| Campo | Valor |
|-------|--------|
| **Código** | S17 |
| **Gatilho** | Seller **não acessou o painel há 30 dias** |
| **Timing** | +30 dias após último login na plataforma |
| **Cancelar se** | Seller acessou o painel antes do disparo |
| **Objetivo** | Recuperar sellers inativos; lembrar do potencial da loja |
| **Envio** | **Apenas 1 vez** — não criar cadeia de reengajamento |
| **Não disparar** | Sellers que já encerraram a conta |

**Subject:** `{{nome_seller}}, sua loja na Modify está te esperando`

**Corpo (resumo):** Faz um tempo que você não acessa sua loja. Sua marca continua publicada; lojas ativas têm mais destaque. O que fazer: adicionar produtos, atualizar fotos/descrições, conferir mensagens/pedidos. CTA: [ ACESSAR MINHA LOJA ] → painel/dashboard do seller. Oferecer canal para dificuldades/sugestões (responder o e-mail).

**Variáveis:** `nome_seller`  
**Tom:** acolhedor, sem cobrança.

---

### S19 — Ticket de suporte encerrado (Seller)

| Campo | Valor |
|-------|--------|
| **Código** | S19 |
| **Gatilho** | Ticket de suporte do **seller** marcado como **resolvido** na plataforma |
| **Timing** | Imediato após ticket ser marcado como resolvido |
| **Destinatário** | Seller (autor do ticket) |
| **Objetivo** | Fechar o ciclo de suporte e coletar feedback |

**Subject:** `Seu ticket #{{numero_ticket}} foi resolvido`

**Corpo (resumo):** Informamos que o ticket #{{numero_ticket}} foi resolvido. Resumo: Ticket #, Assunto, Status: Resolvido. Se o problema não foi resolvido ou precisa de mais ajuda, é só responder este e-mail que reabriremos o ticket. **Sem NPS/avaliação por enquanto** — não incluir CTA "Avaliar atendimento".

**Variáveis:** `nome_seller`, `numero_ticket`, `assunto_ticket`  
**Tom:** profissional e solícito.

---

### B12 — Ticket de suporte encerrado (Buyer)

| Campo | Valor |
|-------|--------|
| **Código** | B12 |
| **Gatilho** | Ticket de suporte do **comprador** marcado como **resolvido** na plataforma |
| **Timing** | Imediato após ticket ser marcado como resolvido |
| **Destinatário** | Buyer (autor do ticket) |
| **Objetivo** | Fechar o ciclo de suporte e coletar feedback |

**Subject:** `Seu ticket #{{numero_ticket}} foi resolvido`

**Corpo (resumo):** Idêntico ao S19 em estrutura; linguagem de comprador. Resumo do ticket, oferta de reabertura ao responder. **Sem NPS/avaliação por enquanto** — não incluir CTA "Avaliar atendimento". “Obrigado por contar com a Modify.”

**Variáveis:** `nome_cliente`, `numero_ticket`, `assunto_ticket`  
**Tom:** acolhedor e solícito.

---

### B13 — Sentimos sua falta — Descubra novidades (Buyer)

| Campo | Valor |
|-------|--------|
| **Código** | B13 |
| **Gatilho** | Comprador **não acessou a plataforma há 45 dias** |
| **Timing** | +45 dias após último acesso à plataforma |
| **Cancelar se** | Comprador acessou antes do disparo |
| **Objetivo** | Reativar compradores inativos e gerar tráfego |
| **Envio** | **Apenas 1 vez** — não criar cadeia de reengajamento |
| **Não disparar** | Usuários que fizeram opt-out de e-mails de marketing |

**Subject:** `{{nome_cliente}}, tem novidades esperando por você na Modify`

**Corpo (resumo):** Faz um tempo que você não passa pela Modify; novas marcas e peças chegaram. Modify reúne marcas independentes com peças únicas. CTA: [ EXPLORAR NOVIDADES ] → **URL:** `https://www.modifybr.com/explore/products?sort=newest`

**Variáveis:** `nome_cliente`  
**Tom:** leve e convidativo, sem pressão de compra.

---

## Convenções (alinhadas ao projeto)

- **Layout:** `wrapEmailLayout()` em `src/utils/email/layout.ts`; botões #7EBFE6; pt-BR.
- **Nomenclatura:** manter padrão (ex.: `seller_reengagement`, `seller_ticket_resolved`, `buyer_ticket_resolved`, `buyer_reengagement`).
- **Preview:** incluir os 4 templates em `EmailPreviewPage` (TEMPLATE_KEYS, MOCK_DATA, TEMPLATE_LABELS).
- **Domínio:** `VITE_APP_URL` / `https://www.modifybr.com` para links.

---

## Dependências técnicas (validação no código)

### Já existente

- **Tickets de suporte:** tabela `support_tickets` com `user_id`, `ticket_number`, `subject`, `status` (`'open' | 'in_progress' | 'waiting_user' | 'resolved' | 'closed'`), `resolved_at`. Hooks `useMarkTicketResolved`, `useUpdateTicketStatus`; atualização para `status: 'resolved'` preenche `resolved_at`. Não há campo explícito “tipo do usuário” no ticket; o tipo vem de `users.user_type` (SELLER vs CLIENT).
- **Marketing (opt-out):** tabela `users` com `marketing_emails` (boolean). Usado em `UserPersonalData` e `use-user-personal-data`. Para B13: enviar só se `marketing_emails !== false` (respeitar opt-out).
- **Conta seller encerrada:** existe fluxo de “Deletar conta” (`use-delete-seller-account`, `PersonalDataSettings`). Para S17 é preciso **não** enviar para sellers que encerraram a conta; depende de como a exclusão é representada (user/seller removido, ou flag “deleted”/“closed”) — ver pergunta abaixo.

### A definir ou implementar

1. **S17 e B13 — Último login**  
   - **Decisão:** usar `last_sign_in_at` do Supabase Auth (`auth.users`) como critério: S17 = sellers com último login ≥ 30 dias atrás; B13 = compradores (user_type CLIENT) com último login ≥ 45 dias atrás.  
   - **Persistência “já enviei”:** S17 → `seller_email_events` com `event_type = 's17'`. B13 → **nova tabela** `user_email_events` (user_id, event_type, sent_at).

2. **S19 e B12 — Gatilho “ticket resolvido”**  
   - **Gatilho:** quando `support_tickets.status` passa a `'resolved'` (e opcionalmente `resolved_at` é preenchido).  
   - **Quem recebe:** o `user_id` do ticket; saber se é S19 ou B12 via `users.user_type` (SELLER → S19, CLIENT → B12).  
   - **Implementação:**  
     - **Opção A:** no frontend, ao chamar “marcar como resolvido” (useMarkTicketResolved / useUpdateTicketStatus), após sucesso chamar uma Edge Function `notify-ticket-resolved` com `ticket_id`; a função busca ticket, user, user_type, monta S19 ou B12 e envia.  
     - **Opção B:** trigger no banco após `UPDATE support_tickets SET status = 'resolved'` chamar uma função/Edge que envia o e-mail.  
   - **Evitar reenvio:** enviar apenas uma vez por ticket. Gravar em alguma parte (ex.: coluna `resolved_email_sent_at` em `support_tickets` ou tabela de eventos) para não reenviar.

3. **Avaliação de atendimento (S19 e B12)**  
   - **Decisão:** não implementar NPS/avaliação de tickets por enquanto. Templates S19 e B12 **sem** CTA “Avaliar atendimento”; manter apenas resumo do ticket e oferta de reabertura ao responder o e-mail.

4. **S17 — Sellers que encerraram a conta**  
   - **Decisão:** ao deletar a conta, todos os dados do vendedor são apagados (users/seller_profiles etc.). Quem foi deletado não aparece na listagem do cron; não é necessário filtro extra.

---

## Checklist de implementação (sugerido)

### Fase 1 — Templates e preview

- [ ] **S17:** criar `src/utils/email/templates/seller-reengagement.ts`; registrar em `templates.ts`; adicionar em `EmailPreviewPage`.
- [ ] **S19:** criar `src/utils/email/templates/seller-ticket-resolved.ts`; variáveis nome_seller, numero_ticket, assunto_ticket; sem CTA “Avaliar atendimento”; idem.
- [ ] **B12:** criar `src/utils/email/templates/buyer-ticket-resolved.ts`; estrutura idêntica ao S19, variáveis nome_cliente, numero_ticket, assunto_ticket; sem CTA avaliação; idem.
- [ ] **B13:** criar `src/utils/email/templates/buyer-reengagement.ts`; variáveis nome_cliente; CTA “Explorar novidades” → `https://www.modifybr.com/explore/products?sort=newest` (ou VITE_APP_URL + path); idem.

### Fase 2 — Persistência e gatilhos

- [ ] **Persistência buyer:** criar tabela `user_email_events` (user_id, event_type, sent_at) para B13 e possíveis outros e-mails únicos por usuário comprador. Migração SQL.
- [ ] **S17:** Edge Function `check-seller-reengagement` (cron 1x/dia): listar sellers com `last_sign_in_at` (auth) entre 30 e 31 dias atrás, sem evento `s17` em `seller_email_events`; enviar para **todos** os sellers inativos (não filtrar por “tem produto”). Contas deletadas não aparecem (dados removidos).
- [ ] **B13:** Edge Function `check-buyer-reengagement` (cron 1x/dia): listar usuários com `user_type = 'CLIENT'`, `marketing_emails = true`, `last_sign_in_at` entre 45 e 46 dias atrás, sem evento `b13` em `user_email_events`; enviar B13 e registrar.
- [ ] **S19/B12:** Definir se gatilho é no front (após marcar resolvido) ou trigger no banco. Implementar envio (Edge Function ou chamada) com identificação seller vs buyer por `users.user_type`; gravar “e-mail resolvido enviado” por ticket (coluna ou tabela) para não reenviar.

### Fase 3 — Documentação e testes

- [x] Criar `docs/MENSAGERIA_ONDA4_SPEC.md`.
- [ ] Testar preview; rodar migração; deploy Edge Functions; agendar crons; testar S19/B12 e S17/B13.

---

## Decisões do time (incorporadas)

| Item | Decisão |
|------|--------|
| **Último acesso** | Usar **último login** (`last_sign_in_at` do Auth) para S17 (30 dias) e B13 (45 dias). |
| **Avaliação de tickets** | **Não** implementar NPS/avaliação por enquanto. S19 e B12 sem CTA “Avaliar atendimento”. |
| **Conta encerrada** | Ao deletar, todos os dados do vendedor são apagados; cron S17 não precisa filtro extra. |
| **S17 — Quem recebe** | Enviar para **todos** os sellers inativos (30 dias sem login), não só quem tem produto. |
| **B13 — Link novidades** | **URL:** `https://www.modifybr.com/explore/products?sort=newest` |

---

*Plano fechado. Implementação pode seguir o checklist acima.*

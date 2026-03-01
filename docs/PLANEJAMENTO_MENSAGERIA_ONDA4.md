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

**Corpo (resumo):** Informamos que o ticket #{{numero_ticket}} foi resolvido. Resumo: Ticket #, Assunto, Status: Resolvido. Se o problema não foi resolvido ou precisa de mais ajuda, responder reabre o ticket. CTA: [ AVALIAR ATENDIMENTO ] → link para avaliação (formulário ou NPS).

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

**Corpo (resumo):** Idêntico ao S19 em estrutura; linguagem de comprador. Resumo do ticket, oferta de reabertura ao responder, CTA [ AVALIAR ATENDIMENTO ]. “Obrigado por contar com a Modify.”

**Variáveis:** `nome_cliente`, `numero_ticket`, `assunto_ticket`  
**Tom:** acolhedor e solícito. **Sistema de avaliação:** mesmo do S19 (implementar uma vez, usar nos dois).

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

**Corpo (resumo):** Faz um tempo que você não passa pela Modify; novas marcas e peças chegaram. Modify reúne marcas independentes com peças únicas. CTA: [ EXPLORAR NOVIDADES ] → página inicial ou seção de novidades/recém-chegados.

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

1. **S17 e B13 — “Último acesso” / “último login”**  
   - O PDF fala em “último login na plataforma” (S17) e “último acesso à plataforma” (B13).  
   - **Supabase Auth:** `auth.users` tem `last_sign_in_at` (último sign-in). É a opção mais simples para “último acesso” sem nova coluna.  
   - **Limitação:** `last_sign_in_at` só atualiza no login; não reflete “acessou o painel sem fazer login de novo” (sessão já ativa). Para “não acessou o painel há 30 dias” no sentido estrito, seria preciso gravar “último acesso ao dashboard” (ex.: coluna ou tabela de atividade).  
   - **Proposta:** usar `last_sign_in_at` como critério (sellers com último login ≥ 30 dias atrás para S17; compradores ≥ 45 dias para B13). Documentar que “acesso” aqui = último login.  
   - **Persistência “já enviei”:** S17 → usar tabela `seller_email_events` com `event_type = 's17'`. B13 → compradores não têm `seller_email_events`; é necessário **nova tabela** `user_email_events` (user_id, event_type, sent_at) ou coluna em `users` (ex.: `b13_sent_at`). Recomendação: tabela `user_email_events` (user_id, event_type, sent_at) para espelhar a lógica de sellers e permitir outros eventos futuros.

2. **S19 e B12 — Gatilho “ticket resolvido”**  
   - **Gatilho:** quando `support_tickets.status` passa a `'resolved'` (e opcionalmente `resolved_at` é preenchido).  
   - **Quem recebe:** o `user_id` do ticket; saber se é S19 ou B12 via `users.user_type` (SELLER → S19, CLIENT → B12).  
   - **Implementação:**  
     - **Opção A:** no frontend, ao chamar “marcar como resolvido” (useMarkTicketResolved / useUpdateTicketStatus), após sucesso chamar uma Edge Function `notify-ticket-resolved` com `ticket_id`; a função busca ticket, user, user_type, monta S19 ou B12 e envia.  
     - **Opção B:** trigger no banco após `UPDATE support_tickets SET status = 'resolved'` chamar uma função/Edge que envia o e-mail.  
   - **Evitar reenvio:** enviar apenas uma vez por ticket. Gravar em alguma parte (ex.: coluna `resolved_email_sent_at` em `support_tickets` ou tabela de eventos “ticket X → e-mail resolvido enviado”) para não reenviar se o status for alterado de novo para resolvido.

3. **Link “Avaliar atendimento” (S19 e B12)**  
   - O PDF pede link para avaliação (formulário simples ou NPS). Hoje não está claro se existe rota/página de avaliação de atendimento.  
   - **Pergunta:** já existe URL de avaliação de suporte (ex.: `/support/ticket/:id/rate` ou formulário externo)? Se não, usar no primeiro momento um link genérico (ex.: página de suporte ou “responder este e-mail”) e deixar o link de avaliação para uma segunda fase?

4. **S17 — Sellers que encerraram a conta**  
   - O PDF: “Não disparar para sellers que já encerraram a conta.”  
   - **Pergunta:** quando o seller “deleta a conta”, o que acontece no banco? (ex.: registro em `users` ou `seller_profiles` é removido, ou existe flag `deleted_at` / `status = 'closed'`?) Assim definimos o filtro exato no cron S17 (ex.: excluir user_id que não existe mais em seller_profiles, ou onde status = closed).

---

## Checklist de implementação (sugerido)

### Fase 1 — Templates e preview

- [ ] **S17:** criar `src/utils/email/templates/seller-reengagement.ts`; registrar em `templates.ts`; adicionar em `EmailPreviewPage`.
- [ ] **S19:** criar `src/utils/email/templates/seller-ticket-resolved.ts`; variáveis nome_seller, numero_ticket, assunto_ticket; link “Avaliar atendimento” (definir URL); idem.
- [ ] **B12:** criar `src/utils/email/templates/buyer-ticket-resolved.ts`; estrutura idêntica ao S19, variáveis nome_cliente, numero_ticket, assunto_ticket; idem.
- [ ] **B13:** criar `src/utils/email/templates/buyer-reengagement.ts`; variáveis nome_cliente; link “Explorar novidades” (home ou seção novidades); idem.

### Fase 2 — Persistência e gatilhos

- [ ] **Persistência buyer:** criar tabela `user_email_events` (user_id, event_type, sent_at) para B13 e possíveis outros e-mails únicos por usuário comprador. Migração SQL.
- [ ] **S17:** Edge Function `check-seller-reengagement` (cron 1x/dia): listar sellers com `last_sign_in_at` (auth) entre 30 e 31 dias atrás, sem produto? (opcional: só quem tem loja), sem evento `s17` em `seller_email_events`, excluir contas encerradas; enviar S17 e registrar `s17` em `seller_email_events`.
- [ ] **B13:** Edge Function `check-buyer-reengagement` (cron 1x/dia): listar usuários com `user_type = 'CLIENT'`, `marketing_emails = true`, `last_sign_in_at` entre 45 e 46 dias atrás, sem evento `b13` em `user_email_events`; enviar B13 e registrar.
- [ ] **S19/B12:** Definir se gatilho é no front (após marcar resolvido) ou trigger no banco. Implementar envio (Edge Function ou chamada) com identificação seller vs buyer por `users.user_type`; gravar “e-mail resolvido enviado” por ticket (coluna ou tabela) para não reenviar.

### Fase 3 — Documentação e testes

- [ ] Criar ou atualizar `docs/MENSAGERIA_ONDA4_SPEC.md`.
- [ ] Testar preview dos 4 templates em `/dev/email-preview`.
- [ ] Agendar crons S17 e B13 no Supabase (ou agendador externo).
- [ ] Testar S19/B12 ao marcar um ticket como resolvido (seller e buyer).
- [ ] Testar S17 e B13 (com dados de teste ou após janela de 30/45 dias).

---

## Perguntas para o time / product

1. **Último acesso = último login?**  
   Concordam em usar `last_sign_in_at` do Supabase Auth como critério para “não acessou há X dias” (S17: 30 dias, B13: 45 dias)? Ou é obrigatório rastrear “último acesso ao painel/site” (ex.: coluna ou tabela de atividade) e aí precisamos de migração + atualização em cada acesso?

2. **Avaliação de atendimento (S19 e B12)**  
   Já existe página ou formulário (NPS/estrelas) para “Avaliar atendimento” após ticket resolvido? Se não, no lançamento podemos usar um link genérico (ex.: página de suporte ou “responder este e-mail”) e deixar o link específico de avaliação para uma segunda fase?

3. **Conta seller encerrada (S17)**  
   Quando o seller “deleta a conta”, como isso fica no banco? (ex.: `users` ou `seller_profiles` deletados, ou flag tipo `deleted_at` / `status`?) Assim definimos exatamente quem excluir do cron S17.

4. **S17 — Critério “tem loja”**  
   Querem enviar S17 só para sellers que têm pelo menos um produto publicado (status ACTIVE) ou para qualquer seller inativo (mesmo sem produtos)? O PDF não restringe; podemos começar “qualquer seller” e restringir depois se fizer sentido.

5. **Link “Explorar novidades” (B13)**  
   Usar a homepage (`/` ou `/explore`) ou já existe uma URL de “novidades” / “recém-chegados” que devemos usar?

---

*Documento de planejamento para execução posterior. Assim que as perguntas forem respondidas, o plano pode ser fechado e a implementação seguida conforme o checklist.*

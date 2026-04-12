# Onda 3 — Lista de tarefas pendentes (para executar depois)

Use esta lista para anotar e ir fazendo no Supabase e no ambiente quando for mexer. Tudo que já está no código está pronto; falta só **aplicar no Supabase** e **testar**.

---

## Resumo do que já está feito no código

- **4 templates de e-mail** (S4, S5, S14, S15) em `src/utils/email/templates/`, registrados em `templates.ts` e na página de preview `/dev/email-preview`.
- **Migração** criada em `supabase/migrations/20250301000000_onda3_seller_emails.sql` (ainda **não aplicada** no banco).
- **Edge Functions** criadas/alteradas no repositório:
  - `verify-email-token` e `verify-email-code`: passam a gravar `email_verified_at` ao verificar e-mail.
  - `check-seller-activation-reminder`: envia S4 (nudge 3 dias); deve ser chamada por cron.
  - `notify-first-product`: envia S5 (primeiro produto); chamada pelo front ao criar/editar produto ACTIVE.
- **Frontend:** ao criar ou atualizar produto com status ACTIVE, chama `notify-first-product` (em `product-creation.ts` e `product-update.ts`).
- **Documentação:** `docs/MENSAGERIA_ONDA3_SPEC.md` e `docs/PLANEJAMENTO_MENSAGERIA_ONDA3.md`.

---

## Tarefas pendentes (detalhadas)

### 1. Rodar a migração no Supabase

**O que faz:** Cria a coluna `email_verified_at` na tabela `users` e a tabela `seller_email_events`. Sem isso, o cron S4 e a função S5 vão falhar ou não vão conseguir gravar “já enviei”.

**Como fazer:**

1. Acesse o [painel do Supabase](https://supabase.com/dashboard), faça login e abra o **projeto** do Modify.
2. No menu lateral, clique em **SQL Editor** (ou “Editor SQL”).
3. Clique em **New query** (Nova consulta).
4. Abra no seu computador o arquivo:
   - `supabase/migrations/20250301000000_onda3_seller_emails.sql`
5. Copie **todo** o conteúdo do arquivo e cole na caixa de texto do SQL Editor.
6. Clique em **Run** (ou “Executar”).
7. Confira: deve aparecer mensagem de sucesso. Se aparecer erro em vermelho, anote a mensagem inteira para corrigir (por exemplo, se a tabela `users` tiver outro nome ou estiver em outro schema).

**Anotar:** [ ] Migração Onda 3 executada no Supabase (data: ___)

---

### 2. Fazer deploy das Edge Functions no Supabase

**O que faz:** As funções que estão na pasta `supabase/functions/` precisam estar publicadas no projeto Supabase para rodar em produção. Isso vale tanto para as **novas** (S4 e S5) quanto para as **alteradas** (verify-email-token e verify-email-code, que agora gravam `email_verified_at`).

**Funções que precisam estar em produção:**

- `verify-email-token` (atualizada)
- `verify-email-code` (atualizada)
- `check-seller-activation-reminder` (nova — S4)
- `notify-first-product` (nova — S5)

**Como fazer (Supabase CLI):**

1. No computador, abra o terminal na pasta raiz do projeto (onde está o `package.json`).
2. Se ainda não tiver, instale e faça login na [Supabase CLI](https://supabase.com/docs/guides/cli).
3. Conecte o CLI ao projeto certo (por exemplo: `supabase link --project-ref SEU_PROJECT_REF`).
4. Envie as funções:
   - `supabase functions deploy verify-email-token`
   - `supabase functions deploy verify-email-code`
   - `supabase functions deploy check-seller-activation-reminder`
   - `supabase functions deploy notify-first-product`  
   (Ou, se o comando permitir deploy de todas de uma vez, use conforme a documentação do CLI.)

**Se você não usa CLI:** verifique no painel do Supabase como as Edge Functions são publicadas no seu fluxo (por exemplo, via GitHub integration ou outro CI). Garanta que essas quatro funções estejam atualizadas/publicadas.

**Anotar:** [ ] Deploy das Edge Functions (verify-email-token, verify-email-code, check-seller-activation-reminder, notify-first-product) feito (data: ___)

---

### 3. Agendar o cron do S4 (check-seller-activation-reminder)

**O que faz:** O e-mail S4 (“sua loja está quase pronta”) deve ser enviado para sellers que verificaram o e-mail há 3 dias e ainda não têm produto. Isso é feito pela função `check-seller-activation-reminder`, que precisa ser chamada **uma vez por dia** (por exemplo de manhã).

**Como fazer:**

1. No painel do Supabase, vá em **Database** → **Cron Jobs** (ou onde estiver o agendamento de tarefas; o nome pode variar).
2. Crie um novo job que:
   - **Schedule:** uma vez por dia, no horário desejado (ex.: `0 10 * * *` para 10h todo dia, em sintaxe cron).
   - **Ação:** chamar a Edge Function `check-seller-activation-reminder` (por exemplo via HTTP POST para a URL da função, com o header de autorização usando a service role key, conforme a documentação do Supabase para invocar funções por cron).

**Se o Supabase do seu plano não tiver Cron Jobs:** use um agendador externo (ex.: Vercel Cron, GitHub Actions agendado, ou outro serviço) que faça um POST para a URL da função `check-seller-activation-reminder` uma vez por dia, com a autenticação necessária.

**Anotar:** [ ] Cron do S4 agendado (1x/dia) — onde: ___ (Supabase Cron / Vercel / outro). Horário: ___

---

### 4. (Opcional) Preencher email_verified_at para quem já está verificado

**O que faz:** A coluna `email_verified_at` só passa a ser preenchida **quando** alguém verifica o e-mail **depois** do deploy das funções atualizadas. Sellers que **já** tinham `is_email_verified = true` antes disso ficam com `email_verified_at` vazio e nunca entram na janela de “3 dias” do S4.

**Se quiser que esses sellers antigos também possam receber S4 (uma vez):** rode um script único que, para cada `users` com `is_email_verified = true` e `email_verified_at` nulo, preencha `email_verified_at` com um valor antigo (ex.: `updated_at` daquele usuário ou uma data fixa no passado). Assim, quem tiver 0 produtos e “verificação” antiga pode cair na regra do cron (dependendo de como você definir a janela). **Atenção:** isso pode fazer com que muitos recebam S4 de uma vez; use só se fizer sentido para o negócio.

**Como fazer (opcional):**

1. No SQL Editor do Supabase, crie uma query que atualize apenas usuários já verificados e sem data:
   - Exemplo (ajuste se o nome da tabela for outro):  
     `UPDATE public.users SET email_verified_at = COALESCE(updated_at, created_at) WHERE is_email_verified = true AND email_verified_at IS NULL;`
2. Execute **uma vez** e confira quantas linhas foram afetadas.

**Anotar:** [ ] Backfill de email_verified_at feito (sim/não). Data: ___

---

### 5. Testar o preview dos e-mails

**O que faz:** Garantir que os 4 templates (S4, S5, S14, S15) aparecem e renderizam certo na página de preview.

**Como fazer:**

1. Na pasta do projeto, rode `npm run dev`.
2. No navegador, acesse a rota de preview (ex.: `http://localhost:8080/dev/email-preview` ou a porta que o seu `npm run dev` usar).
3. No menu lateral, selecione cada um dos templates da Onda 3:
   - Nudge ativação 3 dias (S4)
   - Primeiro produto (S5)
   - Mudança de plano (S14)
   - Pagamento pendente (S15)
4. Confira se o assunto e o corpo do e-mail aparecem corretos, sem erro na tela e com textos em português.

**Anotar:** [ ] Preview dos 4 templates da Onda 3 testado (data: ___)

---

### 6. Testar o S5 (primeiro produto) em ambiente real ou de teste

**O que faz:** Garantir que, quando um seller publica o **primeiro** produto (status ACTIVE), o e-mail S5 é enviado **uma vez** e não volta a ser enviado para aquele seller.

**Como fazer:**

1. Use um usuário seller de teste que **ainda não tenha nenhum produto ACTIVE**.
2. Crie e publique **um** produto (status ACTIVE) por esse seller (fluxo normal de criação de produto).
3. Confira se o e-mail S5 chegou na caixa de e-mail do seller (e se o conteúdo está correto).
4. Crie um **segundo** produto ACTIVE com o mesmo seller (ou altere outro para ACTIVE).
5. Confira que **não** foi enviado outro e-mail S5 (envio único).

**Anotar:** [ ] S5 testado (primeiro produto → e-mail enviado; segundo produto → e-mail não reenviado). Data: ___

---

### 7. Testar o S4 (nudge 3 dias) — quando der

**O que faz:** Garantir que o cron S4 envia o e-mail “sua loja está quase pronta” para sellers que verificaram o e-mail há 3 dias e ainda não têm produto, e só uma vez.

**Como fazer (pode ser depois do cron já agendado):**

1. Opção A: usar um seller de teste que você acabou de verificar (e-mail) e esperar 3 dias; depois rodar o cron (ou esperar o horário agendado) e ver se o S4 chegou.
2. Opção B: para testar sem esperar 3 dias, no banco (SQL Editor) ajuste **só para esse teste** a data de um usuário: por exemplo, defina `email_verified_at` para 3 dias atrás para um seller que tenha 0 produtos. Em seguida chame manualmente a Edge Function `check-seller-activation-reminder` (por exemplo via “Invoke” no painel do Supabase ou um POST com auth). Confira se o e-mail S4 foi enviado e se na tabela `seller_email_events` foi gravado um registro com `event_type = 's4'` para esse seller. Depois pode reverter a data do teste se quiser.

**Anotar:** [ ] S4 testado (nudge 3 dias, envio único). Data: ___

---

## Checklist rápido (para colar onde você anota)

- [ ] 1. Migração Onda 3 executada no Supabase
- [ ] 2. Deploy das Edge Functions (verify-email-token, verify-email-code, check-seller-activation-reminder, notify-first-product)
- [ ] 3. Cron do S4 agendado (1x/dia)
- [ ] 4. (Opcional) Backfill de email_verified_at para usuários já verificados
- [ ] 5. Preview dos 4 templates testado
- [ ] 6. S5 (primeiro produto) testado em ambiente real/teste
- [ ] 7. S4 (nudge 3 dias) testado quando possível

---

## Lembrete: S14 e S15

- **S14 (mudança de plano):** template e preview prontos. O envio automático fica para quando existir fluxo de mudança de plano no painel/API (hoje a mudança é manual no banco).
- **S15 (pagamento pendente):** template e preview prontos. O gatilho (webhook de falha de cobrança, segundo aviso, downgrade) fica para revisitar no futuro.

Nenhuma tarefa pendente no Supabase para S14 e S15 no momento.

# Planejamento: Mensageria Onda 3 — Ativação de Sellers e Gestão de Conta

**Fonte:** `modify_onda3_mensageria.pdf` (Onda 3 — Ativação de Sellers e Gestão de Conta)  
**Prioridade em conflitos:** O contexto já validado da branch `mensageria` (layout base, padrão de templates, NF-e opcional, spec Onda 2) prevalece sobre eventuais inconsistências do PDF.

---

## Resumo da Onda 3

| Item | Descrição |
|------|-----------|
| **Foco** | Reduzir abandono pós-cadastro de sellers |
| **Novos e-mails** | 1 (Seller) |
| **Códigos** | S4 |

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

---

## Convenções (alinhadas ao contexto atual)

- **Layout e estilo:** usar `wrapEmailLayout()` de `src/utils/email/layout.ts`; botões na cor chart `#7EBFE6`; tom profissional; pt-BR.
- **Nomenclatura:** manter padrão existente (ex.: `seller_activation_nudge` ou equivalentes sem código S4 no nome do arquivo).
- **Domínio:** `VITE_APP_URL` / `https://www.modifybr.com` para links.
- **Preview:** incluir o template em `EmailPreviewPage` com `TEMPLATE_KEYS` e `MOCK_DATA`.

---

## Dependências técnicas (validação no código)

### Já existente no projeto

- **Layout de e-mail:** `wrapEmailLayout` em `src/utils/email/layout.ts`.
- **Produtos:** tabela `products` com `seller_id`, `status` (DRAFT, ACTIVE, etc.), `published_at`; criação/atualização em `product-creation.ts` e `product-update.ts`.
- **Verificação de e-mail:** campo `is_email_verified` na tabela `users`; atualizado em `verify-email-token` e `verify-email-code`; após sucesso, chamada a `send-welcome-seller` (S3).

### A definir ou implementar

1. **S4 — “Verificou e-mail há 3 dias”**  
   Hoje só existe `is_email_verified` e `updated_at` em `users`. O `updated_at` pode ser sobrescrito por outras atualizações do perfil.  
   - **Recomendação:** criar coluna `email_verified_at` (timestamptz) em `users` (ou na tabela de perfis onde está `is_email_verified`) e preenchê-la quando `is_email_verified` for setado para `true` nas Edge Functions `verify-email-token` e `verify-email-code`.  
   - **Cron S4:** job (ex.: diário) que lista sellers com `email_verified_at` entre ~3 e 4 dias atrás, sem nenhum produto com `status = 'ACTIVE'` (ou critério combinado com `published_at`), e envia S4 uma única vez (controle de “já enviado S4” — ver pergunta 1 abaixo).

---

## Checklist de implementação (sugerido)

### Fase 1 — Templates e preview

- [x] **S4:** criar `src/utils/email/templates/seller-activation-nudge.ts`; usar `wrapEmailLayout`; registrar em `templates.ts`; adicionar em `EmailPreviewPage`.

### Fase 2 — Gatilhos e persistência

- [x] **S4:** (1) Coluna `email_verified_at` em `users` + preenchimento em `verify-email-token` e `verify-email-code`; (2) Tabela `seller_email_events`; (3) Edge Function `check-seller-activation-reminder` (cron 1x/dia); migração em `supabase/migrations/20250301000000_onda3_seller_emails.sql`. **Pendente:** agendar cron no Supabase.

### Fase 3 — Documentação e testes

- [x] Criar `docs/MENSAGERIA_ONDA3_SPEC.md` com o e-mail S4 (subject, variáveis, gatilhos, arquivos).
- [ ] Testar preview do template em `/dev/email-preview`.
- [ ] Agendar cron para `check-seller-activation-reminder` no painel Supabase (1x/dia).
- [ ] Testar fluxo real (ou com dados de teste): S4 após 3 dias.

---

## Decisões do time (incorporadas)

| Item | Decisão |
|------|--------|
| **S4 — Já enviado** | Apenas **1 vez na vida** por seller (nunca reenviar). |

---

*Documento atualizado com as decisões do time.*

# Cadastro Unificado de Afiliado

> **Data:** 2026-04-06
> **Branch:** `referal2`

## Problema

Atualmente, para ser afiliado a pessoa precisa: criar conta → verificar email → logar → navegar até programa de afiliados → preencher PIX → enviar. São 2 cadastros separados e o link só aparece para quem já está logado.

## Solução

Tornar o pedido de afiliado acessível de 2 formas:
1. **Usuário logado** — 1 clique na landing page `/afiliados`
2. **Usuário novo** — cadastro normal via `/user/signup?affiliate=true`, que auto-cria o perfil de afiliado no servidor

PIX é pedido **apenas após aprovação**, na página de configurações.

## Fluxo

```
/afiliados (landing pública)
  └─ CTA "Quero ser afiliado"
      ├─ Logado + sem perfil → cria affiliate_profiles(status: pending) → toast "Cadastro enviado para análise"
      ├─ Logado + já tem perfil → mostra status atual (pending/approved/etc)
      └─ Não logado → /user/signup?affiliate=true
          → cadastro normal (sem campo PIX)
          → edge function create-client-user recebe flag isAffiliate=true
          → cria conta + affiliate_profiles(status: pending) atomicamente no servidor
          → redireciona para verificação de email
          → mensagem inclui "seu pedido de afiliado foi enviado para análise"
```

### Decisão técnica: por que modificar a edge function

A spec original dizia para NÃO modificar `create-client-user` e criar o `affiliate_profiles`
no frontend após o signup. Isso **não funciona** porque:

1. Após o signup, o usuário ainda não está autenticado (precisa verificar email primeiro)
2. Sem sessão, não tem `auth.uid()` — o insert em `affiliate_profiles` falha por RLS
3. Criar via localStorage + "na próxima vez que logar" é frágil e perde o pedido se o usuário limpar o browser

A solução correta é passar `isAffiliate: true` para a edge function, que já roda com
service role key e pode inserir o perfil atomicamente junto com o user e o endereço.

## Mudanças por arquivo

### 1. `supabase/functions/create-client-user/index.ts`
- Adicionar `isAffiliate?: boolean` na interface `CreateClientUserBody`
- Ler `const isAffiliate = !!body.isAffiliate` (default false)
- Se `isAffiliate === true`, APÓS inserir user + address + email_confirmations (antes do return final):
  - Buscar tier Bronze: `SELECT id FROM affiliate_tiers ORDER BY sort_order ASC LIMIT 1`
  - Gerar código: prefixo 4 chars do firstName (uppercase, sem acentos) + 4 dígitos random
  - Retry até 10x se código já existe (mesma lógica de `use-affiliate-profile.ts`)
  - Inserir `affiliate_profiles` com: `user_id`, `type: 'affiliate'`, `status: 'pending'`, `tier_id`, `referral_code`, `pix_key: null`
  - Se insert falhar: log warning mas NÃO fazer rollback (conta foi criada, afiliado pode pedir depois)
- Retornar `affiliateRequested: true` no response junto com `success` e `userId`
- **Nota**: a edge function usa `serve()` do Deno std (import antigo), não `Deno.serve()`. Manter o mesmo padrão.

### 2. `src/utils/auth/safe-signup-user.ts`
- Adicionar param opcional `isAffiliate?: boolean` em `UserSignupData`
- Passar `isAffiliate` no body da chamada à edge function

### 3. `src/pages/public/AffiliateLandingPage.tsx`
- CTA para **logados**: chama `signup()` do `useAffiliateProfile` direto (sem PIX)
- Se já tem perfil pendente: mostra "Seu cadastro está em análise"
- Se já aprovado: mostra "Você já é afiliado" + link para dashboard
- CTA para **não logados**: `navigate('/user/signup?affiliate=true')`

### 4. `src/hooks/referral/use-affiliate-profile.ts`
- `signup()` mutation: remover `pixKey` como parâmetro obrigatório, tornar opcional (default null)
- Insert `affiliate_profiles` sem `pix_key` (ou null)

### 5. `src/pages/auth/user/SignupPage.tsx`
- Detectar `?affiliate=true` via `useSearchParams`
- Passar `isAffiliate: true` para `UserSignupForm` → `safeCreateUserClient`
- Salvar flag `affiliate_signup=true` em localStorage para a tela de verificação

### 6. `src/components/auth/UserSignupForm/UserSignupForm.tsx`
- Aceitar prop opcional `isAffiliate?: boolean`
- Passar para `safeCreateUserClient({ ...data, isAffiliate })`

### 7. `src/pages/user/affiliate/AffiliateSignupPage.tsx`
- Simplificar: remover formulário de PIX
- Se logado + sem perfil → botão "Quero ser afiliado" (1 clique)
- Se logado + tem perfil → mostra status

### 8. `src/pages/user/affiliate/AffiliateSettingsPage.tsx`
- Se `pix_key` é null/vazio: mostrar aviso "Configure sua chave PIX para poder solicitar saques"
- Campo PIX com destaque visual (borda amarela ou banner)

### 9. `src/components/layout/Header/Header.tsx`
- Atualmente `useAffiliateProfile()` é chamado no Header e expõe `isApproved`
- `handleNavigateToAffiliate` já direciona para `/user/affiliate` se aprovado, `/user/affiliate/signup` se não
- Mudança: também extrair `isPending` do hook
- Se `isPending`: mostrar "Afiliado (em análise)" no texto do botão do menu
- Se não logado: link "Programa de Afiliados" no menu direciona para `/afiliados` (landing pública) em vez de signup

### 10. `src/pages/auth/user/VerifyEmailPage.tsx`
- Se localStorage tem flag `affiliate_signup=true`: mostrar banner extra "Seu pedido para ser afiliado foi enviado para análise. Você receberá um email quando for aprovado."
- Limpar a flag do localStorage após exibir

## Edge cases

1. **Usuário que já tem conta tenta se cadastrar como afiliado via `/user/signup?affiliate=true`**
   → Edge function retorna erro "email já existe". Formulário mostra erro normalmente.
   → Mostrar link "Já tem conta? Faça login e peça para ser afiliado em /afiliados"

2. **Usuário se cadastra como afiliado mas nunca verifica email**
   → Perfil `affiliate_profiles` existe com `status: pending`. Sem verificação, o usuário não consegue logar.
   → Admin verá o perfil na lista de pendentes mas pode ignorar (não tem email verificado).

3. **Usuário logado já é afiliado aprovado e clica "Quero ser afiliado" de novo**
   → Landing page detecta `isApproved` e mostra "Você já é afiliado" + link para dashboard.

4. **Falha ao criar affiliate_profiles na edge function (ex: código duplicado após 10 retries)**
   → A conta de usuário já foi criada com sucesso. Logar warning, não fazer rollback.
   → Usuário pode pedir para ser afiliado depois via `/afiliados` (já logado, 1 clique).

5. **Geração de código duplicado**
   → Mesma lógica de retry (até 10x) que já existe em `use-affiliate-profile.ts`.
   → Fallback: usar timestamp se todas as 10 tentativas falharem.

6. **Admin precisa saber se email foi verificado ao aprovar**
   → `AdminAffiliatesPage` já faz join com `users`. Podemos mostrar `is_email_verified`
   → Não bloquear aprovação, mas mostrar badge "Email não verificado" como alerta

## O que NÃO muda
- Fluxo de aprovação do admin (continua igual)
- Dashboard, comissões, saques (tudo igual)
- Edge functions de comissão/cron (não tocadas)
- Campos do formulário de cadastro de usuário (mesmos campos, sem PIX)
- Rollback da edge function (se user/address falhar, rollback normal. Affiliate é best-effort)

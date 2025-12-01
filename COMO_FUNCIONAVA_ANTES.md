# 🔍 COMO FUNCIONAVA ANTES E O QUE MUDOU

## ✅ RESPOSTA DIRETA

### ❌ NÃO existe Edge Function para salvar código durante cadastro inicial
- Apenas `resend-verification-email` salva código (quando reenvia)
- No cadastro inicial, código **NUNCA foi salvo** no banco

### ✅ Como funcionava antes:
A Edge Function `verify-email-code` tinha uma **lógica de fallback insegura**:
- Se não encontrava código no banco
- Aceitava **QUALQUER código de 6 dígitos** para usuários criados nas últimas 10 minutos
- Isso permitia verificação sem validação real

### ❌ O que quebrou:
Quando tentei adicionar expiração de 10 minutos, removi essa lógica insegura
- Agora a função tenta validar código do banco
- Mas código nunca foi salvo no cadastro inicial
- Resultado: verificação não funciona

---

## 📊 EVIDÊNCIAS DO BANCO

### Registros em `email_confirmations`:
- **Total**: 3 registros
- **Com `verification_code`**: 0 (nenhum!)
- **Sem `verification_code`**: 3 (todos!)
- **Conclusão**: Código **NUNCA foi salvo** durante cadastro inicial

### Edge Functions existentes:
1. ✅ `send-email` - Envia email (funciona)
2. ✅ `verify-email-code` - Verifica código (criada por mim, versão 3)
3. ✅ `verify-email-token` - Verifica token (criada por mim)
4. ✅ `resend-verification-email` - Reenvia email **E SALVA CÓDIGO** (funciona)

---

## 🔄 FLUXO ANTES (Como funcionava)

### Cadastro Inicial:
1. Usuário preenche formulário
2. `safeCreateUser` é chamado
3. Usuário criado em `auth.users` e `public.users`
4. Token e código gerados
5. Email enviado com código
6. **Código NÃO é salvo no banco** ❌

### Verificação:
1. Usuário digita código
2. `verify-email-code` é chamado
3. Busca código no banco → **NÃO encontra** (nunca foi salvo)
4. **FALLBACK**: Aceita qualquer código se usuário criado há < 10 minutos
5. Marca email como verificado ✅
6. **PROBLEMA**: Inseguro, mas funcionava

---

## 🔄 FLUXO AGORA (Quebrado)

### Cadastro Inicial:
1. Usuário preenche formulário
2. `safeCreateUser` é chamado
3. Usuário criado em `auth.users` e `public.users`
4. Token e código gerados
5. Email enviado com código
6. **Código NÃO é salvo no banco** ❌ (mesmo problema)

### Verificação:
1. Usuário digita código
2. `verify-email-code` é chamado
3. Busca código no banco → **NÃO encontra** (nunca foi salvo)
4. Tenta fallback → **Lógica insegura ainda existe mas não funciona direito**
5. Retorna erro 404 ou código inválido ❌

---

## 🔍 POR QUE `resend-verification-email` FUNCIONA

A Edge Function `resend-verification-email`:
- ✅ Usa **service role** (bypassa RLS)
- ✅ **SALVA código** na tabela `email_confirmations`
- ✅ Depois disso, `verify-email-code` funciona porque encontra o código no banco

**Código relevante** (linhas 140-160):
```typescript
// Salvar nova confirmação
const { error: confirmationError } = await supabase
  .from('email_confirmations')
  .insert({
    user_id: userData.id,
    email: email,
    confirmation_token: token,
    verification_code: verificationCode,  // ✅ SALVA O CÓDIGO
    expires_at: expiresAt.toISOString(),
    is_used: false
  });
```

---

## 💡 CONCLUSÃO

### O que aconteceu:
1. **Antes**: Sistema funcionava com lógica insegura (aceitava qualquer código)
2. **Eu tentei corrigir**: Adicionei expiração de 10 minutos e tentei salvar código
3. **Erro 403**: RLS bloqueou INSERT (usuário não autenticado)
4. **Eu removi**: O INSERT que dava erro
5. **Resultado**: Sistema quebrou porque agora tenta validar código que não existe

### Solução:
Precisamos salvar código durante cadastro inicial, igual ao `resend-verification-email` faz:
- Usar Edge Function com service role
- OU garantir que usuário esteja autenticado antes de salvar
- OU ajustar RLS para permitir INSERT durante cadastro

---

## 🎯 PRÓXIMOS PASSOS

**Opção mais simples**: Replicar lógica do `resend-verification-email` no cadastro inicial
- Criar Edge Function `save-email-confirmation` 
- Chamar ANTES de enviar email
- Usa service role (funciona sempre)

**Ou**: Ajustar `safe-signup.ts` para salvar código após login automático
- Mas login acontece DEPOIS de `safeCreateUser` retornar
- Seria necessário refatorar fluxo


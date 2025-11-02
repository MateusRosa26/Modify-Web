# Solução: Criar no Banco Apenas Após Confirmação de Email

## Problema
Para enviar email de verificação, precisamos criar em `auth.users`, mas queremos evitar criar em `users` e `seller_profiles` até que o email seja confirmado.

## Solução Implementada

### Fluxo

1. **Passo 1: Email e Senha**
   - Criar apenas em `auth.users` (para enviar email de verificação)
   - Salvar dados completos no localStorage
   - NÃO criar em `users` e `seller_profiles` ainda
   - Avançar para Passo 2

2. **Passo 2: Dados Pessoais/Companhia**
   - Validar e salvar tudo no localStorage
   - NÃO criar/atualizar no banco ainda
   - Avançar para Passo 3

3. **Confirmação de Email (Callback)**
   - Quando usuário clicar no link de confirmação
   - Redirecionar para `/seller/signup/confirm-email?token=XXX`
   - Página carrega dados do localStorage
   - Cria em `users` e `seller_profiles`
   - Redireciona para Passo 3 (conectar MP)

4. **Passo 3: Conectar Mercado Pago**
   - Verificar se email foi confirmado
   - Verificar se `users` e `seller_profiles` existem
   - Se não existirem, redirecionar para página de confirmação
   - Conectar MP
   - Atualizar `mp_connected = true`

### Vantagens

- ✅ **Zero usuários órfãos**: `users` e `seller_profiles` só criados após confirmação
- ✅ **Progresso salvo**: Dados no localStorage permitem recuperar tudo
- ✅ **Segurança**: Email não confirmado = usuário não existe nas tabelas públicas
- ✅ **Flexibilidade**: Usuário pode confirmar email a qualquer momento

### Desafios

- ⚠️ **Link de confirmação**: Precisa redirecionar para nossa página
- ⚠️ **localStorage**: Precisa estar disponível quando usuário confirmar email
- ⚠️ **Passo 3**: Precisa verificar se usuário existe antes de conectar MP

## Implementação

### 1. Configurar redirectTo no signUp
```typescript
supabase.auth.signUp({
  email,
  password,
  options: {
    emailRedirectTo: `${window.location.origin}/seller/signup/confirm-email`
  }
});
```

### 2. Criar página de confirmação
`/seller/signup/confirm-email`:
- Verifica token
- Carrega dados do localStorage
- Cria em `users` e `seller_profiles`
- Redireciona para Passo 3

### 3. Verificar email confirmado no Passo 3
- Se não confirmado → mostrar mensagem
- Se confirmado mas não criado → redirecionar para confirmação
- Se tudo OK → conectar MP


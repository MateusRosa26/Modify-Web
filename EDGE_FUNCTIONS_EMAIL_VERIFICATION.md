# Edge Functions Necessárias para Verificação de Email

Este documento descreve as Edge Functions que precisam ser criadas no Supabase Dashboard para o sistema de verificação de email funcionar.

## Edge Functions Necessárias

### 1. `resend-verification-email`

**Descrição**: Reenvia email de verificação para um usuário.

**Método**: POST

**Body**:
```json
{
  "email": "usuario@example.com"
}
```

**Resposta de Sucesso**:
```json
{
  "success": true,
  "message": "Email de verificação reenviado"
}
```

**Resposta de Erro**:
```json
{
  "success": false,
  "error": "Mensagem de erro"
}
```

**Implementação Sugerida**:
- Buscar usuário por email em `auth.users`
- Gerar novo token de verificação
- Gerar novo código de 6 dígitos
- Salvar token e código (pode usar uma tabela `email_verifications` ou `user_metadata`)
- Enviar email via Resend usando o template de verificação
- Retornar sucesso/erro

---

### 2. `verify-email-token`

**Descrição**: Verifica um token de verificação de email.

**Método**: POST

**Body**:
```json
{
  "token": "token_base64_url"
}
```

**Resposta de Sucesso**:
```json
{
  "success": true,
  "userId": "uuid-do-usuario",
  "message": "Email verificado com sucesso"
}
```

**Resposta de Erro**:
```json
{
  "success": false,
  "error": "Token inválido ou expirado"
}
```

**Implementação Sugerida**:
- Decodificar token
- Verificar se token existe e não expirou (24 horas)
- Buscar userId do token
- Atualizar `is_email_verified = true` em `public.users`
- Marcar token como usado
- Retornar sucesso/erro

---

### 3. `verify-email-code`

**Descrição**: Verifica um código de 6 dígitos de verificação de email.

**Método**: POST

**Body**:
```json
{
  "code": "123456",
  "email": "usuario@example.com"
}
```

**Resposta de Sucesso**:
```json
{
  "success": true,
  "userId": "uuid-do-usuario",
  "message": "Email verificado com sucesso"
}
```

**Resposta de Erro**:
```json
{
  "success": false,
  "error": "Código inválido ou expirado"
}
```

**Implementação Sugerida**:
- Buscar código na tabela de verificação por email e código
- Verificar se código não expirou (24 horas)
- Verificar se código não foi usado
- Buscar userId
- Atualizar `is_email_verified = true` em `public.users`
- Marcar código como usado
- Retornar sucesso/erro

---

## Tabela de Verificação (Opcional mas Recomendada)

Criar uma tabela para armazenar tokens e códigos de verificação:

```sql
CREATE TABLE IF NOT EXISTS email_verifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  token TEXT UNIQUE,
  code TEXT,
  expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
  used BOOLEAN DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_email_verifications_user_id ON email_verifications(user_id);
CREATE INDEX IF NOT EXISTS idx_email_verifications_token ON email_verifications(token);
CREATE INDEX IF NOT EXISTS idx_email_verifications_code ON email_verifications(code);
CREATE INDEX IF NOT EXISTS idx_email_verifications_email ON email_verifications(email);
```

---

## Integração com Resend

Todas as Edge Functions devem usar a Edge Function `send-email` existente para enviar emails via Resend.

**Exemplo de uso**:
```typescript
const { data, error } = await supabase.functions.invoke('send-email', {
  body: {
    to: email,
    template: 'verification',
    data: {
      email,
      token,
      fallbackCode
    }
  }
});
```

---

## Configuração no Supabase Dashboard

1. **Criar Edge Functions**:
   - Acesse: Supabase Dashboard → Edge Functions
   - Crie as 3 Edge Functions acima
   - Configure `verify_jwt: false` para `resend-verification-email` (pode ser chamado sem autenticação)
   - Configure `verify_jwt: false` para `verify-email-token` (token já é a autenticação)
   - Configure `verify_jwt: false` para `verify-email-code` (código já é a autenticação)

2. **Variáveis de Ambiente**:
   - `RESEND_API_KEY`: Chave da API do Resend
   - `VITE_APP_URL`: URL da aplicação (para links no email)

---

## Notas Importantes

- Tokens e códigos devem expirar em 24 horas
- Tokens e códigos devem ser únicos e usados apenas uma vez
- Após verificação bem-sucedida, atualizar `is_email_verified = true` em `public.users`
- Limpar tokens/códigos expirados periodicamente (pode usar um cron job ou Edge Function)


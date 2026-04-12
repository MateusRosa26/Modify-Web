# Sistema de Recuperação e Alteração de Senha

## Visão Geral

Este documento explica como implementar o sistema completo de recuperação e alteração de senha:

### Dois Fluxos Diferentes:

1. **Recuperação de Senha** (esqueci minha senha):
   - ✅ **Envia email** com link de recuperação
   - Usa **Resend via Edge Function** 
   - Gera tokens manualmente e envia emails através da Edge Function `send-email`
   - Requer Edge Functions e tabela `password_reset_tokens`

2. **Alteração de Senha** (usuário logado):
   - ❌ **NÃO envia email**
   - Atualização direta via API do Supabase (`supabase.auth.updateUser`)
   - Não requer Edge Functions ou tokens
   - Usuário precisa estar autenticado

## Fluxo de Recuperação de Senha com Resend

### Implementação Customizada

Como os emails do Supabase não estão funcionando, implementamos um sistema customizado que:
1. Gera um token de recuperação manualmente
2. Salva o token no banco de dados com expiração
3. Envia o email via Resend através da Edge Function `send-email` (✅ **verificada via MCP - existe e está ativa**)
4. Processa o token quando o usuário clica no link

**Nota**: A Edge Function `send-email` já existe e aceita `{ to, subject, html, text }`. As Edge Functions de password reset podem usar essa função existente ou enviar diretamente via Resend (como mostrado no código).

#### Passo 1: Criar Página de Solicitação de Recuperação

Crie uma página onde o usuário informa seu email para solicitar a recuperação de senha. Esta página chama uma Edge Function que gera o token e envia via Resend.

```typescript
// src/pages/auth/forgot-password/ForgotPasswordPage.tsx
import React, { useState } from 'react';
import { supabase } from '@lib/supabase';
import { validateEmailForLogin } from '@utils/validation';

export const ForgotPasswordPage: React.FC = () => {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setMessage('');

    // Validação de email
    const emailValidation = validateEmailForLogin(email);
    if (!emailValidation.isValid) {
      setError(emailValidation.error || 'Email inválido');
      return;
    }

    setLoading(true);

    try {
      // Chamar Edge Function que gera token e envia email via Resend
      const { data, error: functionError } = await supabase.functions.invoke('request-password-reset', {
        body: {
          email: email.toLowerCase().trim(),
        }
      });

      if (functionError) {
        setError(functionError.message || 'Erro ao enviar email de recuperação');
      } else if (data?.success) {
        setMessage('Email de recuperação enviado! Verifique sua caixa de entrada.');
      } else {
        setError(data?.error || 'Erro ao enviar email de recuperação');
      }
    } catch (err) {
      console.error('Erro ao solicitar recuperação:', err);
      setError('Erro inesperado. Tente novamente.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="forgot-password-page">
      <h1>Recuperar Senha</h1>
      <p>Digite seu email para receber um link de recuperação de senha.</p>
      
      <form onSubmit={handleSubmit}>
        <div className="form-group">
          <label htmlFor="email">Email</label>
          <input
            type="email"
            id="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="seu@email.com"
            required
          />
        </div>
        
        {error && <div className="error-message">{error}</div>}
        {message && <div className="success-message">{message}</div>}
        
        <button type="submit" disabled={loading}>
          {loading ? 'Enviando...' : 'Enviar Email de Recuperação'}
        </button>
      </form>
    </div>
  );
};
```

#### Passo 2: Criar Página de Redefinição de Senha

Crie uma página onde o usuário define a nova senha após clicar no link do email. Esta página valida o token e atualiza a senha.

```typescript
// src/pages/auth/reset-password/ResetPasswordPage.tsx
import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { supabase } from '@lib/supabase';
import { validateStrongPassword } from '@utils/validation';

export const ResetPasswordPage: React.FC = () => {
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [validating, setValidating] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  useEffect(() => {
    // Validar token quando a página carregar
    const validateToken = async () => {
      const token = searchParams.get('token');
      
      if (!token) {
        setError('Token de recuperação não encontrado. Solicite um novo link.');
        setValidating(false);
        return;
      }

      try {
        // Verificar se o token é válido chamando Edge Function
        const { data, error: validateError } = await supabase.functions.invoke('validate-password-reset-token', {
          body: { token }
        });

        if (validateError || !data?.valid) {
          setError(data?.error || 'Token inválido ou expirado. Solicite um novo link de recuperação.');
        }
      } catch (err) {
        console.error('Erro ao validar token:', err);
        setError('Erro ao validar token. Tente novamente.');
      } finally {
        setValidating(false);
      }
    };

    validateToken();
  }, [searchParams]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setMessage('');

    // Validações
    if (password !== confirmPassword) {
      setError('As senhas não coincidem');
      return;
    }

    const passwordValidation = validateStrongPassword(password);
    if (!passwordValidation.isValid) {
      setError(passwordValidation.error || 'Senha inválida');
      return;
    }

    setLoading(true);
    const token = searchParams.get('token');

    try {
      // Chamar Edge Function para atualizar senha usando o token
      const { data, error: resetError } = await supabase.functions.invoke('reset-password', {
        body: {
          token,
          newPassword: password
        }
      });

      if (resetError || !data?.success) {
        setError(data?.error || resetError?.message || 'Erro ao atualizar senha');
      } else {
        setMessage('Senha atualizada com sucesso! Redirecionando...');
        setTimeout(() => {
          navigate('/login');
        }, 2000);
      }
    } catch (err) {
      console.error('Erro ao redefinir senha:', err);
      setError('Erro inesperado. Tente novamente.');
    } finally {
      setLoading(false);
    }
  };

  if (validating) {
    return (
      <div className="reset-password-page">
        <p>Validando token...</p>
      </div>
    );
  }

  return (
    <div className="reset-password-page">
      <h1>Redefinir Senha</h1>
      <p>Digite sua nova senha abaixo.</p>
      
      <form onSubmit={handleSubmit}>
        <div className="form-group">
          <label htmlFor="password">Nova Senha</label>
          <input
            type="password"
            id="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Sua nova senha"
            required
          />
        </div>
        
        <div className="form-group">
          <label htmlFor="confirmPassword">Confirmar Senha</label>
          <input
            type="password"
            id="confirmPassword"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Confirme sua nova senha"
            required
          />
        </div>
        
        {error && <div className="error-message">{error}</div>}
        {message && <div className="success-message">{message}</div>}
        
        <button type="submit" disabled={loading || !!error}>
          {loading ? 'Atualizando...' : 'Atualizar Senha'}
        </button>
      </form>
    </div>
  );
};
```

## Edge Functions Necessárias

### 1. Edge Function: `request-password-reset`

Esta função gera um token de recuperação, salva no banco e envia o email via Resend.

```typescript
// supabase/functions/request-password-reset/index.ts
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { Resend } from 'https://esm.sh/resend@2.0.0';

const resend = new Resend(Deno.env.get('RESEND_API_KEY'));

serve(async (req) => {
  try {
    const { email } = await req.json();

    if (!email) {
      return new Response(
        JSON.stringify({ success: false, error: 'Email é obrigatório' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    // Criar cliente Supabase com service role
    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    // Verificar se o usuário existe
    const { data: user, error: userError } = await supabaseAdmin.auth.admin.getUserByEmail(email);

    if (userError || !user) {
      // Por segurança, não revelar se o email existe ou não
      return new Response(
        JSON.stringify({ 
          success: true, 
          message: 'Se o email existir, você receberá um link de recuperação.' 
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    // Gerar token de recuperação
    const tokenData = `${user.user.id}-${Date.now()}`;
    const token = btoa(tokenData).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    
    // Token expira em 1 hora
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000).toISOString();

    // Salvar token no banco (criar tabela password_reset_tokens se não existir)
    const { error: saveError } = await supabaseAdmin
      .from('password_reset_tokens')
      .insert({
        user_id: user.user.id,
        email: email,
        token: token,
        expires_at: expiresAt,
        used: false
      });

    if (saveError) {
      console.error('Erro ao salvar token:', saveError);
      return new Response(
        JSON.stringify({ success: false, error: 'Erro ao gerar token de recuperação' }),
        { status: 500, headers: { 'Content-Type': 'application/json' } }
      );
    }

    // Construir URL de recuperação
    const appUrl = Deno.env.get('VITE_APP_URL') || 'https://app.modifybr.com';
    const resetUrl = `${appUrl}/reset-password?token=${token}`;

    // Opção 1: Enviar email diretamente via Resend (código abaixo)
    // Opção 2: Usar a Edge Function send-email existente (ver nota abaixo)
    const { error: emailError } = await resend.emails.send({
      from: 'Modify <noreply@modifybr.com>',
      to: email,
      subject: 'Recuperação de Senha - Modify',
      html: `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <title>Recuperação de Senha - Modify</title>
          <style>
            body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
            .container { max-width: 600px; margin: 0 auto; padding: 20px; }
            .header { background: #DC2626; color: white; padding: 20px; text-align: center; }
            .content { padding: 30px; background: #f9f9f9; }
            .button { 
              display: inline-block;
              background: #DC2626; 
              color: white; 
              padding: 12px 24px; 
              text-decoration: none; 
              border-radius: 6px; 
              margin: 20px 0;
            }
            .footer { text-align: center; padding: 20px; color: #666; font-size: 14px; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h1>Modify</h1>
              <p>Recuperação de Senha</p>
            </div>
            
            <div class="content">
              <h2>Recuperação de Senha</h2>
              <p>Você solicitou a recuperação de senha para sua conta no Modify.</p>
              
              <p>Clique no botão abaixo para redefinir sua senha:</p>
              <a href="${resetUrl}" class="button">Redefinir Senha</a>
              
              <p>Ou copie e cole este link no seu navegador:</p>
              <p style="word-break: break-all; color: #666;">${resetUrl}</p>
              
              <p><strong>Este link expira em 1 hora.</strong></p>
              <p>Se você não solicitou esta recuperação, ignore este email.</p>
            </div>
            
            <div class="footer">
              <p>© 2024 Modify. Todos os direitos reservados.</p>
              <p>Este é um email automático, não responda.</p>
            </div>
          </div>
        </body>
        </html>
      `,
      text: `
        Recuperação de Senha - Modify
        
        Você solicitou a recuperação de senha para sua conta no Modify.
        
        Clique no link abaixo para redefinir sua senha:
        ${resetUrl}
        
        Este link expira em 1 hora.
        Se você não solicitou esta recuperação, ignore este email.
        
        © 2024 Modify. Todos os direitos reservados.
      `
    });

    if (emailError) {
      console.error('Erro ao enviar email:', emailError);
      return new Response(
        JSON.stringify({ success: false, error: 'Erro ao enviar email' }),
        { status: 500, headers: { 'Content-Type': 'application/json' } }
      );
    }

    // ALTERNATIVA: Usar a Edge Function send-email existente ao invés de Resend direto:
    // const { data: emailData, error: emailError } = await supabaseAdmin.functions.invoke('send-email', {
    //   body: { to: email, subject: 'Recuperação de Senha - Modify', html: emailHtml, text: emailText }
    // });

    return new Response(
      JSON.stringify({ success: true, message: 'Email enviado com sucesso' }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Erro na função:', error);
    return new Response(
      JSON.stringify({ success: false, error: 'Erro interno do servidor' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
});
```

### 2. Edge Function: `validate-password-reset-token`

Valida se o token é válido e não expirou.

```typescript
// supabase/functions/validate-password-reset-token/index.ts
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

serve(async (req) => {
  try {
    const { token } = await req.json();

    if (!token) {
      return new Response(
        JSON.stringify({ valid: false, error: 'Token é obrigatório' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    // Buscar token no banco
    const { data, error } = await supabaseAdmin
      .from('password_reset_tokens')
      .select('*')
      .eq('token', token)
      .eq('used', false)
      .single();

    if (error || !data) {
      return new Response(
        JSON.stringify({ valid: false, error: 'Token inválido' }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    // Verificar se expirou
    const expiresAt = new Date(data.expires_at);
    const now = new Date();

    if (now > expiresAt) {
      return new Response(
        JSON.stringify({ valid: false, error: 'Token expirado' }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    return new Response(
      JSON.stringify({ valid: true, userId: data.user_id }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Erro na função:', error);
    return new Response(
      JSON.stringify({ valid: false, error: 'Erro interno do servidor' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
});
```

### 3. Edge Function: `reset-password`

Atualiza a senha do usuário usando o token.

```typescript
// supabase/functions/reset-password/index.ts
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

serve(async (req) => {
  try {
    const { token, newPassword } = await req.json();

    if (!token || !newPassword) {
      return new Response(
        JSON.stringify({ success: false, error: 'Token e nova senha são obrigatórios' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    // Validar token
    const { data: tokenData, error: tokenError } = await supabaseAdmin
      .from('password_reset_tokens')
      .select('*')
      .eq('token', token)
      .eq('used', false)
      .single();

    if (tokenError || !tokenData) {
      return new Response(
        JSON.stringify({ success: false, error: 'Token inválido' }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    // Verificar se expirou
    const expiresAt = new Date(tokenData.expires_at);
    const now = new Date();

    if (now > expiresAt) {
      return new Response(
        JSON.stringify({ success: false, error: 'Token expirado' }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    // Atualizar senha do usuário
    const { error: updateError } = await supabaseAdmin.auth.admin.updateUserById(
      tokenData.user_id,
      { password: newPassword }
    );

    if (updateError) {
      return new Response(
        JSON.stringify({ success: false, error: updateError.message }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    // Marcar token como usado
    await supabaseAdmin
      .from('password_reset_tokens')
      .update({ used: true })
      .eq('token', token);

    return new Response(
      JSON.stringify({ success: true, message: 'Senha atualizada com sucesso' }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Erro na função:', error);
    return new Response(
      JSON.stringify({ success: false, error: 'Erro interno do servidor' }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
});
```

## Tabela no Banco de Dados

**⚠️ IMPORTANTE - Verificado via MCP**: A tabela `password_reset_tokens` já existe no banco, mas **NÃO possui a coluna `user_id`**. A estrutura atual é:
- `id` (UUID, PK)
- `email` (TEXT)
- `token` (TEXT, UNIQUE)
- `expires_at` (TIMESTAMPTZ)
- `used` (BOOLEAN)
- `created_at` (TIMESTAMPTZ)

**A coluna `user_id` é OBRIGATÓRIA** para as Edge Functions funcionarem corretamente. Execute o SQL abaixo para adicioná-la.

### Verificar e Criar/Atualizar Tabela

```sql
-- Verificar se a tabela existe e criar se não existir
CREATE TABLE IF NOT EXISTS password_reset_tokens (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  email TEXT NOT NULL,
  token TEXT NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  used BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Adicionar coluna user_id se não existir (IMPORTANTE para as Edge Functions)
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'password_reset_tokens' AND column_name = 'user_id'
  ) THEN
    ALTER TABLE password_reset_tokens 
    ADD COLUMN user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE;
  END IF;
END $$;

-- Criar índices para busca rápida
CREATE INDEX IF NOT EXISTS idx_password_reset_tokens_token ON password_reset_tokens(token);
CREATE INDEX IF NOT EXISTS idx_password_reset_tokens_user_id ON password_reset_tokens(user_id);
CREATE INDEX IF NOT EXISTS idx_password_reset_tokens_expires_at ON password_reset_tokens(expires_at);

-- RLS: Apenas o service role pode acessar
ALTER TABLE password_reset_tokens ENABLE ROW LEVEL SECURITY;

-- Política: Apenas service role pode ler/escrever
-- ⚠️ NOTA: Verificado via MCP - existe uma política permissiva "Allow all operations" que permite tudo
-- Remova essa política se existir para segurança:
DROP POLICY IF EXISTS "Allow all operations on password_reset_tokens" ON password_reset_tokens;

DROP POLICY IF EXISTS "Service role can manage password reset tokens" ON password_reset_tokens;
CREATE POLICY "Service role can manage password reset tokens"
  ON password_reset_tokens
  FOR ALL
  USING (auth.role() = 'service_role');
```

## Atualizar Template de Email

**Nota**: O template `passwordResetTemplate` já existe em `src/utils/email/templates.ts`, mas atualmente usa `code` ao invés de `resetUrl`. Atualize para usar link com token:

```typescript
export function passwordResetTemplate(data: TemplateData): EmailTemplate {
  const { resetUrl } = data; // Mudar de 'code' para 'resetUrl'
  
  return {
    subject: 'Recuperação de Senha - Modify',
    html: `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Recuperação de Senha - Modify</title>
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background: #DC2626; color: white; padding: 20px; text-align: center; }
          .content { padding: 30px; background: #f9f9f9; }
          .button { 
            display: inline-block;
            background: #DC2626; 
            color: white; 
            padding: 12px 24px; 
            text-decoration: none; 
            border-radius: 6px; 
            margin: 20px 0;
          }
          .footer { text-align: center; padding: 20px; color: #666; font-size: 14px; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>Modify</h1>
            <p>Recuperação de Senha</p>
          </div>
          
          <div class="content">
            <h2>Recuperação de Senha</h2>
            <p>Você solicitou a recuperação de senha para sua conta no Modify.</p>
            
            <p>Clique no botão abaixo para redefinir sua senha:</p>
            <a href="${resetUrl}" class="button">Redefinir Senha</a>
            
            <p>Ou copie e cole este link no seu navegador:</p>
            <p style="word-break: break-all; color: #666;">${resetUrl}</p>
            
            <p><strong>Este link expira em 1 hora.</strong></p>
            <p>Se você não solicitou esta recuperação, ignore este email.</p>
          </div>
          
          <div class="footer">
            <p>© 2024 Modify. Todos os direitos reservados.</p>
            <p>Este é um email automático, não responda.</p>
          </div>
        </div>
      </body>
      </html>
    `,
    text: `
      Recuperação de Senha - Modify
      
      Você solicitou a recuperação de senha para sua conta no Modify.
      
      Clique no link abaixo para redefinir sua senha:
      ${resetUrl}
      
      Este link expira em 1 hora.
      Se você não solicitou esta recuperação, ignore este email.
      
      © 2024 Modify. Todos os direitos reservados.
    `
  };
}
```

## Nota Importante

Como estamos usando **Resend diretamente** através de Edge Functions, não precisamos do sistema de emails nativo do Supabase nem do fluxo PKCE. Todo o processo é gerenciado pelas Edge Functions que geram tokens, salvam no banco e enviam emails via Resend.

## Alteração de Senha (Usuário Logado)

**Importante**: Esta seção é para quando o usuário **já está logado** e quer alterar sua senha. **NÃO envia email** - é uma atualização direta via API do Supabase.

Para permitir que usuários logados alterem sua senha:

```typescript
// src/components/auth/ChangePasswordForm/ChangePasswordForm.tsx
import React, { useState } from 'react';
import { supabase } from '@lib/supabase';
import { useAuth } from '@contexts/AuthContext';
import { validateStrongPassword } from '@utils/validation';

export const ChangePasswordForm: React.FC = () => {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const { user } = useAuth();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setMessage('');

    // Validações
    if (!user) {
      setError('Você precisa estar logado para alterar a senha');
      return;
    }

    if (newPassword !== confirmPassword) {
      setError('As senhas não coincidem');
      return;
    }

    const passwordValidation = validateStrongPassword(newPassword);
    if (!passwordValidation.isValid) {
      setError(passwordValidation.error || 'Senha inválida');
      return;
    }

    // Verificar senha atual (opcional, mas recomendado)
    // Nota: Supabase não fornece uma API direta para verificar a senha atual
    // Você pode tentar fazer login com a senha atual primeiro
    try {
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: user.email!,
        password: currentPassword,
      });

      if (signInError) {
        setError('Senha atual incorreta');
        return;
      }
    } catch (err) {
      setError('Erro ao verificar senha atual');
      return;
    }

    setLoading(true);

    try {
      // Atualizar a senha diretamente (NÃO envia email)
      // O usuário já está autenticado, então não precisa de token ou email
      const { error: updateError } = await supabase.auth.updateUser({
        password: newPassword
      });

      if (updateError) {
        setError(updateError.message || 'Erro ao atualizar senha');
      } else {
        setMessage('Senha atualizada com sucesso!');
        // Limpar formulário
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');
      }
    } catch (err) {
      setError('Erro inesperado. Tente novamente.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="change-password-form">
      <h2>Alterar Senha</h2>
      
      <div className="form-group">
        <label htmlFor="currentPassword">Senha Atual</label>
        <input
          type="password"
          id="currentPassword"
          value={currentPassword}
          onChange={(e) => setCurrentPassword(e.target.value)}
          required
        />
      </div>
      
      <div className="form-group">
        <label htmlFor="newPassword">Nova Senha</label>
        <input
          type="password"
          id="newPassword"
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          required
        />
      </div>
      
      <div className="form-group">
        <label htmlFor="confirmPassword">Confirmar Nova Senha</label>
        <input
          type="password"
          id="confirmPassword"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          required
        />
      </div>
      
      {error && <div className="error-message">{error}</div>}
      {message && <div className="success-message">{message}</div>}
      
      <button type="submit" disabled={loading}>
        {loading ? 'Atualizando...' : 'Atualizar Senha'}
      </button>
    </form>
  );
};
```

## Configuração

### 1. Variáveis de Ambiente

**Apenas para Edge Functions de Recuperação de Senha** (não necessário para alteração quando logado):

Configure as seguintes variáveis de ambiente nas Edge Functions:

- `RESEND_API_KEY`: Sua chave API do Resend
- `SUPABASE_URL`: URL do seu projeto Supabase
- `SUPABASE_SERVICE_ROLE_KEY`: Service role key do Supabase
- `VITE_APP_URL`: URL da sua aplicação (ex: `https://app.modifybr.com`)

**Nota**: A alteração de senha quando o usuário está logado não precisa dessas configurações, pois usa diretamente a API do Supabase.

### 2. Deploy das Edge Functions

Deploy das três Edge Functions de **recuperação de senha** no Supabase (não necessário para alteração quando logado):

```bash
# Deploy de cada função
supabase functions deploy request-password-reset
supabase functions deploy validate-password-reset-token
supabase functions deploy reset-password
```

### 3. Verificar/Criar Tabela no Banco

**⚠️ OBRIGATÓRIO**: Execute o SQL fornecido acima para adicionar a coluna `user_id` à tabela `password_reset_tokens`. 

**Confirmado via MCP**: A tabela existe mas **NÃO possui a coluna `user_id`**, que é necessária para as Edge Functions funcionarem. Sem essa coluna, as Edge Functions falharão ao tentar inserir tokens.

## Atualização do AuthContext

Como estamos usando Resend para recuperação de senha, podemos remover ou manter a função `resetPassword` do AuthContext (ela não será usada, mas não causa problemas).

A função de atualização de senha quando logado é útil e **não envia email**:

```typescript
// src/contexts/AuthContext.tsx
// A função resetPassword pode ser removida ou mantida (não será usada)

// Adicionar função para atualizar senha (quando usuário está logado)
// IMPORTANTE: Esta função NÃO envia email - é uma atualização direta
const updatePassword = async (newPassword: string) => {
  const { error } = await supabase.auth.updateUser({
    password: newPassword
  });
  return { error };
};
```

## Adicionar Link no Formulário de Login

Adicione um link para "Esqueci minha senha" no formulário de login:

```typescript
// src/components/auth/LoginForm/LoginForm.tsx
import { Link } from 'react-router-dom'; // Adicionar import se não existir

// ... resto do código ...

// Adicionar após o botão de submit:
<div className="forgot-password-link">
  <Link to="/forgot-password">Esqueci minha senha</Link>
</div>
```

## Rotas Necessárias

Adicione as rotas no arquivo de rotas:

```typescript
// src/app/routes/public.routes.tsx
import { ForgotPasswordPage } from '@pages/auth/forgot-password/ForgotPasswordPage';
import { ResetPasswordPage } from '@pages/auth/reset-password/ResetPasswordPage';

// Dentro do componente PublicRoutes:
<Route path="/forgot-password" element={<ForgotPasswordPage />} />
<Route path="/reset-password" element={<ResetPasswordPage />} />
```

## Limpeza de Tokens Expirados

Crie uma função ou cron job para limpar tokens expirados periodicamente:

```sql
-- Função para limpar tokens expirados (executar periodicamente)
DELETE FROM password_reset_tokens 
WHERE expires_at < NOW() OR used = TRUE;
```

Ou crie uma Edge Function para executar via cron:

```typescript
// supabase/functions/cleanup-password-reset-tokens/index.ts
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

serve(async (req) => {
  const supabaseAdmin = createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
  );

  const { error } = await supabaseAdmin
    .from('password_reset_tokens')
    .delete()
    .or('expires_at.lt.' + new Date().toISOString() + ',used.eq.true');

  if (error) {
    return new Response(
      JSON.stringify({ success: false, error: error.message }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }

  return new Response(
    JSON.stringify({ success: true, message: 'Tokens limpos com sucesso' }),
    { status: 200, headers: { 'Content-Type': 'application/json' } }
  );
});
```

## Segurança

### Boas Práticas

1. **Validação de Senha**: Use validação forte de senha (mínimo 8 caracteres, maiúsculas, minúsculas, números, símbolos)
2. **Rate Limiting**: O Supabase já implementa rate limiting automaticamente
3. **Tokens Expiráveis**: Os tokens de recuperação expiram automaticamente
4. **HTTPS**: Sempre use HTTPS em produção
5. **Verificação de Email**: Considere exigir verificação de email antes de permitir recuperação

### Configurações de Segurança no Supabase

No dashboard do Supabase:
1. **Authentication** > **Policies** > Configure políticas de segurança
2. **Authentication** > **Password** > Configure requisitos de senha:
   - Minimum length: 8 (recomendado)
   - Required characters: Digits, lowercase, uppercase, symbols
   - Leaked password protection: Habilitar (Pro Plan+)

## Testes

### Teste Local com Mailpit

Para desenvolvimento local, o Supabase CLI usa Mailpit para capturar emails:

```bash
# Verificar status do Supabase
supabase status

# Acessar Mailpit (geralmente em http://localhost:8025)
```

### Fluxo de Teste

1. Acesse `/forgot-password`
2. Digite um email válido
3. Verifique o email no Mailpit (desenvolvimento) ou caixa de entrada (produção)
4. Clique no link de recuperação
5. Redefina a senha
6. Faça login com a nova senha

## Resumo

### Componentes Necessários

1. ❌ `ForgotPasswordPage` - Solicitar recuperação (chama Edge Function) - **PRECISA SER CRIADO**
2. ❌ `ResetPasswordPage` - Redefinir senha após clicar no link - **PRECISA SER CRIADO**
3. ❌ `ChangePasswordForm` - Alterar senha quando logado - **PRECISA SER CRIADO**
4. ❌ Link "Esqueci minha senha" no formulário de login - **PRECISA SER ADICIONADO**

### Edge Functions Necessárias

1. ❌ `request-password-reset` - Gera token e envia email via Resend - **PRECISA SER CRIADO**
2. ❌ `validate-password-reset-token` - Valida token antes de permitir redefinição - **PRECISA SER CRIADO**
3. ❌ `reset-password` - Atualiza senha usando token válido - **PRECISA SER CRIADO**
4. ❌ `cleanup-password-reset-tokens` - Limpa tokens expirados (opcional, via cron) - **PRECISA SER CRIADO**

### Tabela no Banco

1. ⚠️ `password_reset_tokens` - Armazena tokens de recuperação - **EXISTE, mas FALTA coluna `user_id` (confirmado via MCP) - OBRIGATÓRIO executar SQL para adicionar**

### Configurações Necessárias

1. ❌ Variáveis de ambiente nas Edge Functions (RESEND_API_KEY, etc.) - **PRECISA SER CONFIGURADO**
2. ❌ Deploy das Edge Functions - **PRECISA SER FEITO**
3. ⚠️ Verificar/atualizar tabela `password_reset_tokens` no banco - **PRECISA VERIFICAR E ADICIONAR `user_id` SE FALTAR**

### Funções do AuthContext

1. ✅ `updatePassword(newPassword)` - Para alterar senha quando logado (**NÃO envia email**)

## Referências

- [Documentação Supabase - Password Reset](https://supabase.com/docs/guides/auth/passwords#resetting-a-password)
- [Documentação Supabase - Email Templates](https://supabase.com/docs/guides/local-development/customizing-email-templates)
- [Documentação Supabase - Password Security](https://supabase.com/docs/guides/auth/password-security)

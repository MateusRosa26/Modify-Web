/**
 * Criação segura de usuário COMPRADOR (CLIENT)
 * Fluxo simplificado baseado no cadastro de vendedor que funciona
 * Usa supabase.auth.signUp() com verificação automática de email
 */

import { supabase } from '@lib/supabase';
import { verificationTemplate } from '@utils/email/templates';
import { ROUTES } from '@constants/routes';

export interface UserSignupData {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  birthDate: string; // formato YYYY-MM-DD
  phone: string;
  cpf: string;
  gender?: string | null;
  instagram_handle?: string | null;
  // Endereço
  address: string;
  number: string;
  complement?: string | null;
  city: string;
  state: string;
  cep: string;
}

export interface SafeUserSignupResult {
  success: boolean;
  userId?: string;
  error?: string;
}

/**
 * Cria usuário COMPRADOR de forma atômica usando o fluxo testado do vendedor
 */
export async function safeCreateUserClient(
  data: UserSignupData
): Promise<SafeUserSignupResult> {
  console.log('🔐 Iniciando criação de usuário COMPRADOR...');

  try {
    // 1. Preparar token e código de verificação (igual ao vendedor)
    const verificationToken = btoa(`${Date.now()}-${Math.random()}`)
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');
    
    const verificationCode = Math.floor(100000 + Math.random() * 900000).toString();
    
    // 2. Gerar conteúdo do email de verificação
    const verificationEmailContent = verificationTemplate({
      email: data.email,
      token: verificationToken,
      fallbackCode: verificationCode,
      verifyPath: ROUTES.USER_VERIFY_EMAIL,
    });

    // 3. Criar usuário no Auth usando signUp (método que funciona no vendedor)
    const { data: authData, error: authError } = await supabase.auth.signUp({
      email: data.email,
      password: data.password,
      options: {
        data: {
          user_type: 'CLIENT',
          first_name: data.firstName,
          last_name: data.lastName,
          phone: data.phone,
          cpf: data.cpf,
        },
        // Não enviar email automático do Supabase, vamos enviar o nosso
        emailRedirectTo: undefined,
      },
    });

    if (authError) {
      console.error('❌ Erro ao criar usuário no Auth:', authError);
      
      // Verificar se é email duplicado
      const isDuplicateEmail =
        authError.message.toLowerCase().includes('already') ||
        authError.message.toLowerCase().includes('registered');
      
      if (isDuplicateEmail) {
        return {
          success: false,
          error: 'Este email já está cadastrado. Faça login ou use outro email.',
        };
      }

      return {
        success: false,
        error: authError.message || 'Erro ao criar conta.',
      };
    }

    if (!authData?.user?.id) {
      return {
        success: false,
        error: 'Usuário não foi criado no sistema de autenticação.',
      };
    }

    const userId = authData.user.id;
    console.log('✅ Usuário criado no Auth:', userId);

    // 4. Criar registro em public.users
    const { error: usersError } = await supabase.from('users').insert({
      id: userId,
      email: data.email,
      username: data.email,
      first_name: data.firstName,
      last_name: data.lastName,
      user_type: 'CLIENT',
      phone: data.phone.replace(/\D/g, ''),
      cpf: data.cpf.replace(/\D/g, ''),
      birth_date: data.birthDate,
      gender: data.gender || null,
      instagram_handle: data.instagram_handle?.trim() || null,
      is_verified: false,
      is_email_verified: false,
      is_active: true,
    });

    if (usersError) {
      console.error('❌ Erro ao inserir em users:', usersError);
      
      // Rollback: deletar do Auth
      await supabase.auth.admin.deleteUser(userId);
      
      const msg =
        usersError.code === '23505'
          ? 'Este email já está cadastrado. Faça login ou use outro email.'
          : usersError.message || 'Erro ao criar perfil.';
      
      return { success: false, error: msg };
    }

    console.log('✅ Usuário inserido em public.users');

    // 5. Criar endereço
    const streetAddress = `${data.address}, ${data.number}`;
    
    const { error: addressError } = await supabase.from('addresses').insert({
      user_id: userId,
      address_type: 'HOME',
      street_address: streetAddress,
      address_line_2: data.complement || null,
      city: data.city,
      state: data.state,
      postal_code: data.cep.replace(/\D/g, ''),
      country: 'Brasil',
      is_default: true,
      is_active: true,
    });

    if (addressError) {
      console.error('❌ Erro ao criar endereço:', addressError);
      
      // Rollback: deletar user e auth
      await supabase.from('users').delete().eq('id', userId);
      await supabase.auth.admin.deleteUser(userId);
      
      return {
        success: false,
        error: `Erro ao salvar endereço: ${addressError.message}`,
      };
    }

    console.log('✅ Endereço criado');

    // 6. Salvar código de verificação no banco
    const expiresAt = new Date();
    expiresAt.setMinutes(expiresAt.getMinutes() + 10); // Expira em 10 minutos

    const { error: confirmError } = await supabase.from('email_confirmations').insert({
      user_id: userId,
      email: data.email,
      confirmation_token: verificationToken,
      verification_code: verificationCode,
      expires_at: expiresAt.toISOString(),
      is_used: false,
    });

    if (confirmError) {
      console.warn('⚠️ Aviso: Não foi possível salvar código de verificação:', confirmError);
      // Não faz rollback - usuário pode solicitar reenvio
    } else {
      console.log('✅ Código de verificação salvo');
    }

    // 7. Enviar email de verificação
    try {
      const { error: emailError } = await supabase.functions.invoke('send-email', {
        body: {
          to: data.email,
          subject: verificationEmailContent.subject,
          html: verificationEmailContent.html,
          text: verificationEmailContent.text,
        },
      });

      if (emailError) {
        console.warn('⚠️ Aviso: Email não foi enviado:', emailError);
        // Não faz rollback - usuário pode solicitar reenvio na página de verificação
      } else {
        console.log('✅ Email de verificação enviado');
      }
    } catch (emailError) {
      console.warn('⚠️ Erro ao enviar email (catch):', emailError);
      // Não faz rollback - usuário pode solicitar reenvio
    }

    console.log('🎉 Cadastro de usuário CLIENT concluído com sucesso');

    return {
      success: true,
      userId,
    };
  } catch (error) {
    console.error('❌ Erro inesperado no cadastro:', error);
    
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Erro inesperado. Tente novamente.',
    };
  }
}

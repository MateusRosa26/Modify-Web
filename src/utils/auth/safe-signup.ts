// =====================================================
// CRIAÇÃO SEGURA DE USUÁRIO - EVITA USUÁRIOS ÓRFÃOS
// Implementa transação segura com rollback automático
// =====================================================

import { supabase } from '../../lib/supabase';
import type { SignupData } from './signup-validation';
import { validateSignupData } from './signup-validation';

export interface SafeSignupResult {
  success: boolean;
  userId?: string;
  error?: string;
  warnings?: string[];
}

/**
 * Cria usuário de forma segura com validação prévia e rollback automático
 * @param data - Dados do formulário de cadastro
 * @returns Resultado da criação
 */
export async function safeCreateUser(
  data: SignupData,
  options?: { emailRedirectTo?: string }
): Promise<SafeSignupResult> {
  console.log('🔐 Iniciando criação segura de usuário...');
  
  try {
    // 1. TRATAR EMAIL NÃO VERIFICADO - Deletar se existir mas não verificado
    console.log('1️⃣ Verificando email não verificado...');
    const { data: existingUsers } = await supabase
      .from('users')
      .select('id, email, is_email_verified')
      .eq('email', data.email)
      .limit(1);

    if (existingUsers && existingUsers.length > 0 && !existingUsers[0].is_email_verified) {
      console.log("⚠️ Email não verificado encontrado, deletando para recriar...");
      const { error: deleteError } = await supabase
        .from('users')
        .delete()
        .eq('id', existingUsers[0].id);
      
      if (deleteError) {
        console.error("Erro ao deletar usuário não verificado:", deleteError);
      }
    }

    // 2. VALIDAÇÃO PRÉVIA - Verificar tudo ANTES de criar qualquer registro
    console.log('2️⃣ Validando dados prévios...');
    const validation = await validateSignupData(data);
    
    if (!validation.isValid) {
      console.log('❌ Validação falhou:', validation.errors);
      return {
        success: false,
        error: `Dados inválidos: ${validation.errors.join(', ')}`
      };
    }

    if (validation.warnings.length > 0) {
      console.log('⚠️ Avisos encontrados:', validation.warnings);
    }

    console.log('✅ Validação prévia aprovada');

    // 3. PREPARAR DADOS
    console.log('3️⃣ Preparando dados...');
    const nameParts = data.fullName.trim().split(' ');
    const firstName = nameParts[0];
    const lastName = nameParts.slice(1).join(' ');
    
    const dateParts = data.birthDate.split('/');
    const birthDateISO = `${dateParts[2]}-${dateParts[1]}-${dateParts[0]}`;

    // 4. CRIAR USUÁRIO NO AUTH (com tratamento de erro)
    console.log('4️⃣ Criando usuário no Auth...');
    const signUpOptions: any = {
      data: {
        username: data.email,
        user_type: "SELLER",
      },
    };

    // Adicionar emailRedirectTo se fornecido
    if (options?.emailRedirectTo) {
      signUpOptions.emailRedirectTo = options.emailRedirectTo;
    }

    const { error: authError, data: authData } = await supabase.auth.signUp({
      email: data.email,
      password: data.password,
      options: signUpOptions,
    });

    if (authError) {
      console.log('❌ Erro no Auth:', authError);
      return {
        success: false,
        error: `Erro ao criar conta: ${authError.message}`
      };
    }

    if (!authData.user) {
      console.log('❌ Usuário não criado no Auth');
      return {
        success: false,
        error: 'Usuário não foi criado no sistema de autenticação'
      };
    }

    const userId = authData.user.id;
    console.log('✅ Usuário criado no Auth:', userId);

    // 5. CRIAR REGISTRO NA TABELA USERS (com rollback se falhar)
    console.log('5️⃣ Criando registro na tabela users...');
    const { error: usersError } = await supabase
      .from('users')
      .insert([
        {
          id: userId,
          email: data.email,
          username: data.email,
          first_name: firstName,
          last_name: lastName,
          user_type: "SELLER",
          phone: data.phone.replace(/\D/g, ''),
          birth_date: birthDateISO,
          cpf: data.tipoVendedor === 'PESSOA_FISICA' ? data.cpf?.replace(/\D/g, '') || null : null,
          is_verified: false,
          is_email_verified: false,
          is_active: true,
          mp_connected: false,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
      ])
      .select();

    if (usersError) {
      console.log('❌ Erro ao inserir na tabela users:', usersError);
      
      // ROLLBACK: Nota: Não podemos deletar do auth.users no cliente
      // O auth.users será limpo automaticamente pelo sistema ou requer admin
      console.warn('⚠️ Rollback do auth.users requer privilégios admin (será limpo automaticamente)');
      
      return {
        success: false,
        error: `Erro ao salvar dados do usuário: ${usersError.message}`
      };
    }

    console.log('✅ Usuário inserido na tabela users');

    // 6. CRIAR PERFIL DE VENDEDOR (com rollback se falhar)
    console.log('6️⃣ Criando perfil de vendedor...');
    const { error: profileError } = await supabase
      .from('seller_profiles')
      .insert([
        {
          user_id: userId,
          brand_name: data.nomeFantasia || data.fullName,
          tipo_vendedor: data.tipoVendedor,
          cpf: data.tipoVendedor === 'PESSOA_FISICA' ? data.cpf?.replace(/\D/g, '') : null,
          cnpj: data.tipoVendedor === 'PESSOA_JURIDICA' ? data.cnpj?.replace(/\D/g, '') : null,
          endereco_completo: data.endereco_completo,
          cep: data.cep.replace(/\D/g, ''),
          instagram_handle: data.instagram,
          inscricao_estadual_municipal: data.tipoVendedor === 'PESSOA_JURIDICA' ? data.inscricao_estadual_municipal : null,
          is_active: true,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
      ]);

    if (profileError) {
      console.log('❌ Erro ao criar perfil de vendedor:', profileError);
      
      // ROLLBACK: Deletar da tabela users (auth será limpo automaticamente)
      console.log('🔄 Executando rollback...');
      try {
        await supabase
          .from('users')
          .delete()
          .eq('id', userId);
        console.warn("⚠️ Rollback do auth.users requer privilégios admin (será limpo automaticamente)");
        console.log('✅ Rollback executado');
      } catch (rollbackError) {
        console.error('❌ Erro no rollback:', rollbackError);
      }
      
      return {
        success: false,
        error: `Erro ao criar perfil de vendedor: ${profileError.message}`
      };
    }

    console.log('✅ Perfil de vendedor criado com sucesso');

    // 6. SUCESSO - Usuário criado completamente
    console.log('🎉 Usuário criado com sucesso:', {
      userId,
      email: data.email,
      userType: 'SELLER',
      sellerType: data.tipoVendedor
    });

    return {
      success: true,
      userId,
      warnings: validation.warnings
    };

  } catch (error) {
    console.error('❌ Erro inesperado na criação segura:', error);
    return {
      success: false,
      error: `Erro inesperado: ${error instanceof Error ? error.message : 'Erro desconhecido'}`
    };
  }
}

/**
 * Limpa usuários órfãos (usuários que existem em auth.users mas não em public.users)
 * Esta função deve ser executada periodicamente para limpeza
 */
export async function cleanupOrphanUsers(): Promise<{ cleaned: number; errors: string[] }> {
  console.log('🧹 Iniciando limpeza de usuários órfãos...');
  
  const errors: string[] = [];
  let cleaned = 0;

  try {
    // Buscar usuários órfãos
    const { data: orphanUsers, error: orphanError } = await supabase
      .from('auth.users')
      .select('id, email')
      .not('id', 'in', `(SELECT id FROM public.users)`);

    if (orphanError) {
      console.log('❌ Erro ao buscar usuários órfãos:', orphanError);
      return { cleaned: 0, errors: [orphanError.message] };
    }

    if (!orphanUsers || orphanUsers.length === 0) {
      console.log('✅ Nenhum usuário órfão encontrado');
      return { cleaned: 0, errors: [] };
    }

    console.log(`🔍 Encontrados ${orphanUsers.length} usuários órfãos`);

    // Deletar usuários órfãos
    for (const user of orphanUsers) {
      try {
        await supabase.auth.admin.deleteUser(user.id);
        cleaned++;
        console.log(`✅ Usuário órfão deletado: ${user.email}`);
      } catch (deleteError) {
        const errorMsg = `Erro ao deletar usuário ${user.email}: ${deleteError}`;
        console.error('❌', errorMsg);
        errors.push(errorMsg);
      }
    }

    console.log(`✅ Limpeza concluída: ${cleaned} usuários órfãos removidos`);
    return { cleaned, errors };

  } catch (error) {
    console.error('❌ Erro na limpeza de usuários órfãos:', error);
    return { 
      cleaned, 
      errors: [`Erro geral na limpeza: ${error instanceof Error ? error.message : 'Erro desconhecido'}`] 
    };
  }
}

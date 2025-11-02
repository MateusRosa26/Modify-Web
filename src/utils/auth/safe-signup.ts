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
export async function safeCreateUser(data: SignupData): Promise<SafeSignupResult> {
  console.log('🔐 Iniciando criação segura de usuário...');
  
  try {
    // 1. VALIDAÇÃO PRÉVIA - Verificar tudo ANTES de criar qualquer registro
    console.log('1️⃣ Validando dados prévios...');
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

    // 2. PREPARAR DADOS
    console.log('2️⃣ Preparando dados...');
    const nameParts = data.fullName.trim().split(' ');
    const firstName = nameParts[0];
    const lastName = nameParts.slice(1).join(' ');
    
    const dateParts = data.birthDate.split('/');
    const birthDateISO = `${dateParts[2]}-${dateParts[1]}-${dateParts[0]}`;

    // 3. CRIAR USUÁRIO NO AUTH (com tratamento de erro)
    console.log('3️⃣ Criando usuário no Auth...');
    const { error: authError, data: authData } = await supabase.auth.signUp({
      email: data.email,
      password: data.password,
      options: {
        data: {
          username: data.email,
          first_name: firstName,
          last_name: lastName,
          user_type: "SELLER",
        },
      },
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

    // 4. CRIAR REGISTRO NA TABELA USERS (com rollback se falhar)
    console.log('4️⃣ Criando registro na tabela users...');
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
      
      // ROLLBACK: Deletar usuário do Auth se falhou na tabela users
      console.log('🔄 Executando rollback - deletando usuário do Auth...');
      try {
        await supabase.auth.admin.deleteUser(userId);
        console.log('✅ Rollback executado com sucesso');
      } catch (rollbackError) {
        console.error('❌ Erro no rollback:', rollbackError);
        // Log do erro mas não falha a operação principal
      }
      
      return {
        success: false,
        error: `Erro ao salvar dados do usuário: ${usersError.message}`
      };
    }

    console.log('✅ Usuário inserido na tabela users');

    // 5. CRIAR PERFIL DE VENDEDOR (com rollback se falhar)
    console.log('5️⃣ Criando perfil de vendedor...');
    const { error: profileError } = await supabase
      .from('seller_profiles')
      .insert([
        {
          user_id: userId,
          brand_name: data.nomeFantasia || data.fullName,
          razao_social: data.fullName,
          nome_fantasia: data.nomeFantasia,
          store_address: data.endereco_completo,
          bio: "",
          specializations: [],
          experience_level: "BEGINNER",
          tipo_vendedor: data.tipoVendedor,
          cpf: data.tipoVendedor === 'PESSOA_FISICA' ? data.cpf : null,
          cnpj: data.tipoVendedor === 'PESSOA_JURIDICA' ? data.cnpj : null,
          endereco_completo: data.endereco_completo,
          cep: data.cep.replace(/\D/g, ''),
          instagram_handle: data.instagram,
          inscricao_estadual_municipal: data.tipoVendedor === 'PESSOA_JURIDICA' ? data.inscricao_estadual_municipal : null,
          profile_image: null,
          cover_image: null,
          portfolio_images: [],
          min_price_range: null,
          max_price_range: null,
          is_verified: false,
          is_active: true,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
      ]);

    if (profileError) {
      console.log('❌ Erro ao criar perfil de vendedor:', profileError);
      
      // ROLLBACK: Deletar usuário do Auth e da tabela users
      console.log('🔄 Executando rollback completo...');
      try {
        // Deletar da tabela users primeiro
        await supabase
          .from('users')
          .delete()
          .eq('id', userId);
        
        // Depois deletar do Auth
        await supabase.auth.admin.deleteUser(userId);
        
        console.log('✅ Rollback completo executado');
      } catch (rollbackError) {
        console.error('❌ Erro no rollback completo:', rollbackError);
        // Log do erro mas não falha a operação principal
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

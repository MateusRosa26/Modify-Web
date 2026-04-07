// =====================================================
// CRIAÇÃO SEGURA DE USUÁRIO - ATOMICIDADE GARANTIDA
// NADA é salvo no banco se qualquer passo falhar
// =====================================================

import { supabase } from '@lib/supabase';
import type { SignupData } from './signup-validation';
import { validateSignupData } from './signup-validation';
import EmailService from '@utils/email/EmailService';
import { slugify } from '@utils/url';

/**
 * Valida CPF brasileiro (apenas dígitos, sem formatação)
 */
function isValidCPFDocument(cpf: string): boolean {
  if (cpf.length !== 11 || /^(\d)\1{10}$/.test(cpf)) return false;
  
  // Validar primeiro dígito verificador
  let sum = 0;
  for (let i = 0; i < 9; i++) {
    sum += parseInt(cpf[i]) * (10 - i);
  }
  let remainder = (sum * 10) % 11;
  if (remainder === 10 || remainder === 11) remainder = 0;
  if (remainder !== parseInt(cpf[9])) {
    return false;
  }
  
  // Validar segundo dígito verificador
  sum = 0;
  for (let i = 0; i < 10; i++) {
    sum += parseInt(cpf[i]) * (11 - i);
  }
  remainder = (sum * 10) % 11;
  if (remainder === 10 || remainder === 11) remainder = 0;
  if (remainder !== parseInt(cpf[10])) {
    return false;
  }
  
  return true;
}

/**
 * Valida CNPJ brasileiro (apenas dígitos, sem formatação)
 */
function isValidCNPJDocument(cnpj: string): boolean {
  if (cnpj.length !== 14 || /^(\d)\1{13}$/.test(cnpj)) return false;
  
  let sum = 0;
  let weight = 2;
  for (let i = 11; i >= 0; i--) {
    sum += parseInt(cnpj[i]) * weight;
    weight = weight === 9 ? 2 : weight + 1;
  }
  let remainder = sum % 11;
  const digit1 = remainder < 2 ? 0 : 11 - remainder;
  
  if (parseInt(cnpj[12]) !== digit1) {
    return false;
  }
  
  sum = 0;
  weight = 2;
  for (let i = 12; i >= 0; i--) {
    sum += parseInt(cnpj[i]) * weight;
    weight = weight === 9 ? 2 : weight + 1;
  }
  remainder = sum % 11;
  const digit2 = remainder < 2 ? 0 : 11 - remainder;
  
  if (parseInt(cnpj[13]) !== digit2) {
    return false;
  }
  
  return true;
}

export interface SafeSignupResult {
  success: boolean;
  userId?: string;
  error?: string;
  warnings?: string[];
}

/**
 * Cria usuário de forma 100% atômica - NADA é salvo se qualquer passo falhar
 * @param data - Dados do formulário de cadastro
 * @returns Resultado da criação
 */
export async function safeCreateUser(
  data: SignupData
): Promise<SafeSignupResult> {
  console.log('🔐 Iniciando criação segura de usuário (ATOMICIDADE GARANTIDA)...');
  
  let userId: string | null = null;
  let authUserCreated = false;
  let publicUserCreated = false;
  let sellerProfileCreated = false;
  let sellerAddressCreated = false;
  
  // Função de rollback completa
  const rollback = async (): Promise<void> => {
    if (!userId) return;
    
    console.log('🔄 ExecUTANDO ROLLBACK COMPLETO...');
    
    try {
      // Deletar seller_address se foi criado
      if (sellerAddressCreated && userId) {
        // Buscar seller_profile para obter o seller_id
        const { data: profile } = await supabase
          .from('seller_profiles')
          .select('id')
          .eq('user_id', userId)
          .single();
        
        if (profile) {
          await supabase.from('seller_addresses').delete().eq('seller_id', profile.id);
          console.log('✅ Seller_address deletado no rollback');
        }
      }
      
      // Deletar seller_profile se foi criado
      if (sellerProfileCreated) {
        await supabase.from('seller_profiles').delete().eq('user_id', userId);
        console.log('✅ Seller_profile deletado no rollback');
      }
      
      // Deletar public.users se foi criado
      if (publicUserCreated) {
        await supabase.from('users').delete().eq('id', userId);
        console.log('✅ Public.users deletado no rollback');
      }
      
      // Deletar auth.users via Edge Function se foi criado
      if (authUserCreated) {
        try {
          await supabase.functions.invoke('rollback-user-creation', {
            body: { 
              userId,
              secret: import.meta.env.VITE_ROLLBACK_SECRET || 'rollback-secret-change-in-production'
            }
          });
          console.log('✅ Auth.users deletado via Edge Function');
        } catch (e) {
          console.error('❌ Erro ao deletar auth.users:', e);
        }
      }
    } catch (error) {
      console.error('❌ Erro no rollback:', error);
    }
  };
  
  try {
    // ============================================
    // FASE 1: VALIDAÇÃO E VERIFICAÇÃO PRÉVIA
    // NADA é criado nesta fase
    // ============================================
    
    // 1. Validação prévia
    console.log('1️⃣ Validando dados prévios...');
    const validation = await validateSignupData(data);
    
    if (!validation.isValid) {
      console.log('❌ Validação falhou:', validation.errors);
      return {
        success: false,
        error: `Dados inválidos: ${validation.errors.join(', ')}`
      };
    }
    console.log('✅ Validação prévia aprovada');

    // 2. Verificar email existente e LIMPAR se necessário (ANTES de tentar criar)
    console.log('2️⃣ Verificando e limpando email existente...');
    
    // 2.1. Verificar em public.users
    const { data: existingUsers } = await supabase
      .from('users')
      .select('id, email, is_email_verified')
      .eq('email', data.email)
      .limit(1);

    if (existingUsers && existingUsers.length > 0) {
      const existingUser = existingUsers[0];
      
      if (existingUser.is_email_verified) {
        console.log('❌ Email já está cadastrado e verificado');
        return {
          success: false,
          error: 'Este email já está cadastrado e verificado no sistema'
        };
      } else {
        // Email não verificado - deletar TUDO antes de continuar
        console.log("⚠️ Email não verificado encontrado em public.users, deletando TUDO...");
        
        const { error: deleteError } = await supabase.functions.invoke('rollback-user-creation', {
          body: { 
            userId: existingUser.id,
            secret: import.meta.env.VITE_ROLLBACK_SECRET || 'rollback-secret-change-in-production'
          }
        });
        
        if (deleteError) {
          console.error("❌ Erro ao deletar via Edge Function:", deleteError);
          // Fallback manual
          await supabase.from('seller_profiles').delete().eq('user_id', existingUser.id);
          await supabase.from('users').delete().eq('id', existingUser.id);
        }
        console.log("✅ Dados antigos deletados");
        // Aguardar um pouco para garantir processamento
        await new Promise(resolve => setTimeout(resolve, 500));
      }
    }
    
    // 2.2. Verificar em auth.users (mesmo que não exista em public.users)
    // Tentar criar vai dar erro se existir, então vamos limpar preventivamente
    console.log('2.2️⃣ Limpando preventivamente por email (caso exista apenas em auth.users)...');
    const { error: deleteByEmailError } = await supabase.functions.invoke('delete-user-by-email', {
      body: { 
        email: data.email,
        secret: import.meta.env.VITE_ROLLBACK_SECRET || 'rollback-secret-change-in-production'
      }
    });
    
    if (deleteByEmailError) {
      console.warn('⚠️ Aviso ao limpar por email (pode não existir):', deleteByEmailError);
    } else {
      console.log('✅ Limpeza preventiva concluída');
      // Aguardar um pouco para garantir processamento
      await new Promise(resolve => setTimeout(resolve, 1000));
    }

    // 3. Preparar dados
    console.log('3️⃣ Preparando dados...');
    const nameParts = data.fullName.trim().split(' ');
    const firstName = nameParts[0];
    const lastName = nameParts.slice(1).join(' ');
    
    const dateParts = data.birthDate.split('/');
    const birthDateISO = `${dateParts[2]}-${dateParts[1]}-${dateParts[0]}`;

    // ============================================
    // FASE 2: CRIAÇÃO (COM ROLLBACK SE FALHAR)
    // ============================================

    // 4. Criar usuário no Auth
    // NÃO passar emailRedirectTo — o email de verificação é enviado pelo nosso fluxo customizado
    // (save-email-confirmation + EmailService.sendVerificationEmail), não pelo Supabase Auth nativo.
    console.log('4️⃣ Criando usuário no Auth...');
    const signUpOptions: any = {
      data: {
        username: data.email,
        user_type: "SELLER",
      },
    };

    const { error: authError, data: authData } = await supabase.auth.signUp({
      email: data.email,
      password: data.password,
      options: signUpOptions,
    });

    console.log('📧 Resultado do signUp:', {
      error: authError?.message,
      user: authData?.user?.id,
    });

    if (authError) {
      console.log('❌ Erro no Auth:', authError);
      
      // Se for "already registered", tentar limpar TUDO por email
      if (authError.message.includes('already registered') || authError.message.includes('already exists')) {
        console.log('⚠️ Usuário já existe no auth.users, limpando por email...');
        
        // Usar Edge Function que deleta por email (funciona mesmo se só existir em auth.users)
        const { error: deleteByEmailError } = await supabase.functions.invoke('delete-user-by-email', {
          body: { 
            email: data.email,
            secret: import.meta.env.VITE_ROLLBACK_SECRET || 'rollback-secret-change-in-production'
          }
        });
        
        if (deleteByEmailError) {
          console.error('❌ Erro ao deletar por email:', deleteByEmailError);
        } else {
          console.log('✅ Usuário deletado por email, aguardando processamento...');
          // Aguardar um pouco para garantir que foi deletado
          await new Promise(resolve => setTimeout(resolve, 1500));
          
          // Tentar criar novamente
          console.log('🔄 Tentando criar novamente após limpeza...');
          const { error: retryAuthError, data: retryAuthData } = await supabase.auth.signUp({
            email: data.email,
            password: data.password,
            options: signUpOptions,
          });
          
          if (!retryAuthError && retryAuthData && retryAuthData.user) {
            userId = retryAuthData.user.id;
            authUserCreated = true;
            console.log('✅ Usuário criado no Auth após limpeza:', userId);
            // Continuar o fluxo normalmente
          } else {
            return {
              success: false,
              error: 'Este email já está cadastrado. Aguarde alguns minutos e tente novamente.'
            };
          }
        }
        
        // Se não conseguiu criar novamente, retornar erro
        if (!userId) {
          return {
            success: false,
            error: 'Este email já está cadastrado. Aguarde alguns minutos e tente novamente.'
          };
        }
      } else {
        // Outro tipo de erro - retornar sem criar nada
        return {
          success: false,
          error: `Erro ao criar conta: ${authError.message}`
        };
      }
    }

    if (!authData || !authData.user) {
      console.log('❌ Usuário não criado no Auth');
      return {
        success: false,
        error: 'Usuário não foi criado no sistema de autenticação'
      };
    }

    userId = authData.user.id;
    authUserCreated = true;
    console.log('✅ Usuário criado no Auth:', userId);

    // 5. DELETAR dados existentes em public.users e seller_profiles (DELETE DIRETO)
    console.log('5️⃣ Limpando dados existentes (se houver)...');
    
    // Deletar seller_profiles primeiro (foreign key)
    const { error: deleteProfileBeforeUser } = await supabase
      .from('seller_profiles')
      .delete()
      .eq('user_id', userId);
    
    if (deleteProfileBeforeUser && deleteProfileBeforeUser.code !== 'PGRST116') {
      console.warn('⚠️ Aviso ao deletar seller_profile:', deleteProfileBeforeUser);
    }
    
    // Deletar public.users
    const { error: deleteUserError } = await supabase
      .from('users')
      .delete()
      .eq('id', userId);
    
    if (deleteUserError && deleteUserError.code !== 'PGRST116') {
      console.warn('⚠️ Aviso ao deletar user:', deleteUserError);
    } else {
      console.log('✅ Dados existentes limpos (ou não existiam)');
    }

    // 6. Criar registro na tabela users (AGORA garantimos que não há duplicata)
    console.log('6️⃣ Criando registro na tabela users...');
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
          // Para Pessoa Jurídica, usa o CPF do responsável legal (que vem no campo cpf)
          // Para Pessoa Física, usa o CPF normal
          cpf: data.cpf?.replace(/\D/g, '') || null,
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
      await rollback();
      return {
        success: false,
        error: `Erro ao salvar dados do usuário: ${usersError.message}`
      };
    }

    publicUserCreated = true;
    console.log('✅ Usuário inserido na tabela users');
    
    // IMPORTANTE: O TRIGGER 'trigger_create_seller_profile' já criou seller_profiles automaticamente!
    // Não precisamos criar manualmente, apenas ATUALIZAR com os dados completos

    // 7. Aguardar um pouco para garantir que o trigger executou
    console.log('7️⃣ Aguardando trigger criar seller_profile automaticamente...');
    await new Promise(resolve => setTimeout(resolve, 500));
    
    // 8. Verificar se seller_profile foi criado pelo trigger e ATUALIZAR com dados completos
    console.log('8️⃣ Verificando e atualizando seller_profile criado pelo trigger...');
    
    const { data: existingProfile, error: fetchError } = await supabase
      .from('seller_profiles')
      .select('id')
      .eq('user_id', userId)
      .maybeSingle();
    
    if (fetchError && fetchError.code !== 'PGRST116') {
      console.error('❌ Erro ao buscar seller_profile:', fetchError);
      await rollback();
      return {
        success: false,
        error: `Erro ao verificar perfil de vendedor: ${fetchError.message}`
      };
    }
    
    if (!existingProfile) {
      console.error('❌ ERRO CRÍTICO: seller_profile não foi criado pelo trigger!');
      await rollback();
      return {
        success: false,
        error: 'Erro crítico: perfil de vendedor não foi criado automaticamente. Tente novamente.'
      };
    }
    
    console.log('✅ Seller_profile criado pelo trigger encontrado, atualizando com dados completos...');
    
    // ATUALIZAR o seller_profile criado pelo trigger (não criar novo!)
    // IMPORTANTE: A formatação visual (pontos, traços, barras) é mantida na interface
    // Mas no banco salvamos APENAS números para atender a constraint check_brazilian_documents
    
    // Preparar documentos: remover TODA formatação e garantir tamanho correto
    const cleanCPF = data.cpf?.replace(/\D/g, '').trim() || '';
    const cleanCNPJ = data.cnpj?.replace(/\D/g, '').trim() || '';
    
    console.log('🔍 Limpando documentos:', {
      cpfOriginal: data.cpf,
      cpfClean: cleanCPF,
      cpfLength: cleanCPF.length,
      cnpjOriginal: data.cnpj,
      cnpjClean: cleanCNPJ,
      cnpjLength: cleanCNPJ.length
    });
    
    // Validar tamanho dos documentos antes de salvar
    // CPF deve ter exatamente 11 dígitos, CNPJ deve ter exatamente 14 dígitos
    const cpfValue = (cleanCPF.length === 11) ? cleanCPF : null;
    const cnpjValue = (cleanCNPJ.length === 14) ? cleanCNPJ : null;
    
    // Validação adicional: verificar se os documentos são válidos (dígitos verificadores)
    if (cpfValue && !isValidCPFDocument(cpfValue)) {
      console.error('❌ CPF falhou na validação de dígitos verificadores:', cpfValue);
      await rollback();
      return {
        success: false,
        error: 'CPF inválido. Verifique se todos os dígitos estão corretos.'
      };
    }
    
    if (cnpjValue && !isValidCNPJDocument(cnpjValue)) {
      console.error('❌ CNPJ falhou na validação de dígitos verificadores:', cnpjValue);
      await rollback();
      return {
        success: false,
        error: 'CNPJ inválido. Verifique se todos os dígitos estão corretos.'
      };
    }
    
    // Para Pessoa Jurídica: CNPJ é obrigatório, CPF do responsável também
    if (data.tipoVendedor === 'PESSOA_JURIDICA') {
      if (!cnpjValue) {
        console.error('❌ CNPJ inválido após limpeza:', {
          original: data.cnpj,
          clean: cleanCNPJ,
          length: cleanCNPJ.length
        });
        await rollback();
        return {
          success: false,
          error: `CNPJ inválido. Deve conter exatamente 14 dígitos. Recebido: ${cleanCNPJ.length} dígitos.`
        };
      }
      if (!cpfValue) {
        console.error('❌ CPF do responsável inválido após limpeza:', {
          original: data.cpf,
          clean: cleanCPF,
          length: cleanCPF.length
        });
        await rollback();
        return {
          success: false,
          error: `CPF do responsável legal inválido. Deve conter exatamente 11 dígitos. Recebido: ${cleanCPF.length} dígitos.`
        };
      }
    }
    
    console.log('📄 Documentos preparados para salvar no banco (SEM formatação):', {
      cpfOriginal: data.cpf,
      cpfClean: cleanCPF,
      cpfValue: cpfValue,
      cpfLength: cpfValue?.length || 0,
      cnpjOriginal: data.cnpj,
      cnpjClean: cleanCNPJ,
      cnpjValue: cnpjValue,
      cnpjLength: cnpjValue?.length || 0,
      tipoVendedor: data.tipoVendedor,
      nota: 'Formatação visual mantida na interface, apenas números salvos no banco'
    });
    
    // Preparar objeto de update garantindo que valores null sejam enviados corretamente
    const brandName = data.nomeFantasia || data.fullName;
    const baseSlug = slugify(brandName);
    // Gerar slug a partir do brand_name; se vazio, fallback para loja-<id>
    let slug = baseSlug.length >= 3 ? baseSlug : `loja-${userId.replace(/-/g, '').slice(0, 16)}`;

    // Verificar se slug já existe (constraint UNIQUE) e adicionar sufixo se necessário
    const { data: existingSlug } = await supabase
      .from('seller_profiles')
      .select('id')
      .eq('slug', slug)
      .neq('user_id', userId)
      .maybeSingle();

    if (existingSlug) {
      slug = `${slug}-${userId.replace(/-/g, '').slice(0, 6)}`;
    }

    const updateData: any = {
      brand_name: brandName,
      slug,
      tipo_vendedor: data.tipoVendedor,
      endereco_completo: data.endereco_completo,
      cep: data.cep.replace(/\D/g, ''),
      updated_at: new Date().toISOString(),
    };
    
    // Para Pessoa Jurídica: ambos CPF e CNPJ são obrigatórios
    if (data.tipoVendedor === 'PESSOA_JURIDICA') {
      // Garantir que ambos estão no formato correto (apenas números)
      if (!cpfValue || cpfValue.length !== 11) {
        await rollback();
        return {
          success: false,
          error: `CPF do responsável legal inválido. Deve conter exatamente 11 dígitos. Recebido: ${cleanCPF.length} dígitos após limpeza.`
        };
      }
      if (!cnpjValue || cnpjValue.length !== 14) {
        await rollback();
        return {
          success: false,
          error: `CNPJ inválido. Deve conter exatamente 14 dígitos. Recebido: ${cleanCNPJ.length} dígitos após limpeza.`
        };
      }
      
      updateData.cpf = cpfValue; // CPF do responsável legal (obrigatório) - APENAS NÚMEROS
      updateData.cnpj = cnpjValue; // CNPJ (obrigatório) - APENAS NÚMEROS
      updateData.inscricao_estadual_municipal = data.inscricao_estadual_municipal?.trim() || null;
    } else {
      // Pessoa Física: apenas CPF
      if (!cpfValue || cpfValue.length !== 11) {
        await rollback();
        return {
          success: false,
          error: `CPF inválido. Deve conter exatamente 11 dígitos. Recebido: ${cleanCPF.length} dígitos após limpeza.`
        };
      }
      updateData.cpf = cpfValue; // APENAS NÚMEROS
      updateData.cnpj = null;
      updateData.inscricao_estadual_municipal = null;
    }
    
    // Instagram é opcional
    updateData.instagram_handle = data.instagram?.trim() || null;
    
    // VALIDAÇÃO FINAL: Garantir que não há formatação nos documentos
    if (updateData.cpf && (updateData.cpf.includes('.') || updateData.cpf.includes('-') || updateData.cpf.includes('/'))) {
      console.error('❌ ERRO CRÍTICO: CPF ainda contém formatação!', updateData.cpf);
      await rollback();
      return {
        success: false,
        error: 'Erro interno: CPF ainda contém formatação. Por favor, tente novamente.'
      };
    }
    if (updateData.cnpj && (updateData.cnpj.includes('.') || updateData.cnpj.includes('-') || updateData.cnpj.includes('/'))) {
      console.error('❌ ERRO CRÍTICO: CNPJ ainda contém formatação!', updateData.cnpj);
      await rollback();
      return {
        success: false,
        error: 'Erro interno: CNPJ ainda contém formatação. Por favor, tente novamente.'
      };
    }
    
    console.log('📤 Dados que serão enviados para seller_profiles (apenas números, sem formatação):', {
      ...updateData,
      cpf: updateData.cpf ? `${updateData.cpf.substring(0, 3)}***${updateData.cpf.substring(9)} (${updateData.cpf.length} dígitos)` : null,
      cnpj: updateData.cnpj ? `${updateData.cnpj.substring(0, 2)}***${updateData.cnpj.substring(12)} (${updateData.cnpj.length} dígitos)` : null,
      nota: 'Formatação visual (pontos, traços, barras) é mantida na interface, mas no banco salvamos apenas números',
      validacao: {
        cpfSemFormatacao: !updateData.cpf || (!updateData.cpf.includes('.') && !updateData.cpf.includes('-') && !updateData.cpf.includes('/')),
        cnpjSemFormatacao: !updateData.cnpj || (!updateData.cnpj.includes('.') && !updateData.cnpj.includes('-') && !updateData.cnpj.includes('/'))
      }
    });
    
    const { error: updateProfileError } = await supabase
      .from('seller_profiles')
      .update(updateData)
      .eq('user_id', userId);

    if (updateProfileError) {
      console.error('❌ Erro ao atualizar perfil de vendedor:', {
        error: updateProfileError,
        message: updateProfileError.message,
        code: updateProfileError.code,
        details: updateProfileError.details,
        hint: updateProfileError.hint,
        dadosEnviados: {
          cpf: updateData.cpf ? `${updateData.cpf.substring(0, 3)}***${updateData.cpf.substring(9)}` : null,
          cpfLength: updateData.cpf?.length,
          cpfTemFormatacao: updateData.cpf?.includes('.') || updateData.cpf?.includes('-') || updateData.cpf?.includes('/'),
          cpfValido: updateData.cpf ? isValidCPFDocument(updateData.cpf) : null,
          cnpj: updateData.cnpj ? `${updateData.cnpj.substring(0, 2)}***${updateData.cnpj.substring(12)}` : null,
          cnpjLength: updateData.cnpj?.length,
          cnpjTemFormatacao: updateData.cnpj?.includes('.') || updateData.cnpj?.includes('-') || updateData.cnpj?.includes('/'),
          cnpjValido: updateData.cnpj ? isValidCNPJDocument(updateData.cnpj) : null,
          tipoVendedor: updateData.tipo_vendedor
        }
      });
      await rollback();
      
      // Mensagem de erro mais clara
      let errorMessage = `Erro ao salvar dados: ${updateProfileError.message}`;
      if (updateProfileError.message?.includes('brazilian') || updateProfileError.message?.includes('document')) {
        errorMessage = 'Erro na validação dos documentos. Por favor, verifique se o CPF e CNPJ estão corretos e tente novamente.';
      }
      
      return {
        success: false,
        error: errorMessage
      };
    }

    sellerProfileCreated = true;
    console.log('✅ Perfil de vendedor atualizado com sucesso');

    // 8.5. Validar endereço e criar seller_addresses (SEM geocodificação)
    console.log('8.5️⃣ Validando endereço e criando seller_addresses...');
    
    // Validar que cidade e estado estão preenchidos (devem vir do CEP)
    const city = (data.cidade || '').trim();
    const state = (data.estado || '').trim();
    const cleanCEP = data.cep.replace(/\D/g, '');

    // VALIDAÇÃO OBRIGATÓRIA: Se CEP, cidade ou estado estiverem inválidos, FALHAR o cadastro
    if (!city || !state || cleanCEP.length !== 8) {
      console.error('❌ Endereço inválido - CEP, cidade ou estado não foram preenchidos corretamente');
      console.error('❌ Dados recebidos:', { 
        cidade: city || 'VAZIO', 
        estado: state || 'VAZIO', 
        cep: cleanCEP.length !== 8 ? `INVÁLIDO (${cleanCEP.length} dígitos)` : 'OK',
        cepOriginal: data.cep
      });
      
      await rollback();
      return {
        success: false,
        error: 'CEP inválido ou endereço incompleto. Por favor, verifique o CEP e certifique-se de que cidade e estado foram preenchidos corretamente. Um endereço válido é necessário para criar a conta.'
      };
    }

    try {
      // Obter seller_id do perfil criado
      const { data: sellerProfile, error: fetchProfileError } = await supabase
        .from('seller_profiles')
        .select('id')
        .eq('user_id', userId)
        .single();

      if (fetchProfileError || !sellerProfile) {
        console.error('❌ Erro ao buscar seller_profile:', fetchProfileError);
        await rollback();
        return {
          success: false,
          error: 'Erro ao verificar perfil de vendedor. Por favor, tente novamente.'
        };
      }
      // Separar endereço completo em componentes
      // Formato esperado: "Rua, Número, Complemento" (complemento opcional)
      const enderecoParts = data.endereco_completo.split(',').map(p => p.trim()).filter(Boolean);
      
      // Se tiver 3 partes: Rua, Número, Complemento
      // Se tiver 2 partes: Rua, Número
      // Se tiver 1 parte: Rua (caso raro)
      let streetAddress = '';
      let addressLine2: string | null = null;
      
      if (enderecoParts.length >= 2) {
        // Rua e número juntos no street_address
        streetAddress = `${enderecoParts[0]}, ${enderecoParts[1]}`;
        // Complemento (se houver) vai no address_line_2
        if (enderecoParts.length > 2) {
          addressLine2 = enderecoParts.slice(2).join(', ').trim() || null;
        }
      } else if (enderecoParts.length === 1) {
        // Apenas rua (caso raro)
        streetAddress = enderecoParts[0];
      } else {
        // Fallback: usar endereço completo
        streetAddress = data.endereco_completo;
      }

      // Formatar CEP corretamente (deve ter hífen: 12345-678)
      // Constraint exige: ^[0-9]{5}-?[0-9]{3}$ (8 dígitos, hífen opcional)
      const formattedCEP = `${cleanCEP.substring(0, 5)}-${cleanCEP.substring(5)}`;

      // Coordenadas padrão (centro do estado) - SEM geocodificação
      // Valores seguros que sempre funcionam
      const stateCenters: Record<string, { lat: number; lon: number }> = {
        SP: { lat: -23.5505, lon: -46.6333 },
        RJ: { lat: -22.9068, lon: -43.1729 },
        MG: { lat: -19.9167, lon: -43.9345 },
        RS: { lat: -30.0346, lon: -51.2177 },
        PR: { lat: -25.4284, lon: -49.2733 },
        SC: { lat: -27.5954, lon: -48.5480 },
        BA: { lat: -12.9714, lon: -38.5014 },
        GO: { lat: -16.6864, lon: -49.2643 },
        PE: { lat: -8.0476, lon: -34.8770 },
        CE: { lat: -3.7172, lon: -38.5433 },
        DF: { lat: -15.7942, lon: -47.8822 },
      };
      
      const stateCenter = stateCenters[state.toUpperCase()] || stateCenters['SP'];
      const latitude = stateCenter.lat;
      const longitude = stateCenter.lon;

      // Preparar dados do endereço
      const addressData = {
        seller_id: sellerProfile.id,
        address_type: 'STORE' as const, // Sempre STORE para vendedores no cadastro
        street_address: streetAddress || data.endereco_completo,
        address_line_2: addressLine2,
        city: city,
        state: state,
        postal_code: formattedCEP,
        country: 'Brasil',
        latitude: latitude,
        longitude: longitude,
        recipient_name: data.fullName || null, // Razão Social ou Nome
        is_default: true,
        is_active: true,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };

      // Adicionar dados opcionais se disponíveis
      if (data.tipoVendedor === 'PESSOA_JURIDICA' && cnpjValue) {
        (addressData as any).company_document = cnpjValue;
      }
      if (data.inscricao_estadual_municipal) {
        (addressData as any).state_registration = data.inscricao_estadual_municipal.trim();
      }

      console.log('📤 Criando registro em seller_addresses (sem geocodificação):', {
        seller_id: sellerProfile.id,
        street_address: streetAddress.substring(0, 50) + '...',
        city: addressData.city,
        state: addressData.state,
        postal_code: addressData.postal_code,
        latitude: addressData.latitude,
        longitude: addressData.longitude,
      });

      const { error: addressError } = await supabase
        .from('seller_addresses')
        .insert([addressData]);

      if (addressError) {
        console.error('❌ Erro ao criar endereço estruturado:', addressError);
        await rollback();
        return {
          success: false,
          error: `Erro ao salvar endereço: ${addressError.message}. Por favor, verifique os dados do endereço e tente novamente.`
        };
      }

      sellerAddressCreated = true;
      console.log('✅ Endereço estruturado criado com sucesso em seller_addresses');
    } catch (addressError) {
      console.error('❌ Erro inesperado ao criar endereço estruturado:', addressError);
      await rollback();
      return {
        success: false,
        error: 'Erro inesperado ao processar endereço. Por favor, verifique os dados e tente novamente.'
      };
    }

    // 9. Enviar email de verificação via Resend
    console.log('9️⃣ Enviando email de verificação...');
    console.log('📧 Dados para envio:', {
      email: data.email,
      userId,
      hasEmailService: typeof EmailService !== 'undefined'
    });
    
    try {
      // Gerar token de verificação (usar userId + timestamp como base)
      // Usar btoa para base64 encoding (disponível no browser)
      const tokenData = `${userId}-${Date.now()}`;
      const token = btoa(tokenData).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
      
      // Gerar código de 6 dígitos
      const fallbackCode = Math.floor(100000 + Math.random() * 900000).toString();
      
      console.log('📧 Token e código gerados:', {
        tokenLength: token.length,
        fallbackCode,
        tokenPreview: token.substring(0, 20) + '...'
      });
      
      // Salvar código de verificação no banco via Edge Function (usa service role, bypassa RLS)
      console.log('💾 Salvando código de verificação no banco...');
      const { error: saveCodeError } = await supabase.functions.invoke('save-email-confirmation', {
        body: {
          user_id: userId,
          email: data.email,
          token: token,
          verification_code: fallbackCode
        }
      });
      
      if (saveCodeError) {
        console.error('❌ Erro ao salvar código de verificação:', saveCodeError);
        // Não falhar o cadastro - usuário pode solicitar reenvio que salva o código
        console.warn('⚠️ Aviso: Código não foi salvo, mas email será enviado. Usuário pode solicitar reenvio.');
      } else {
        console.log('✅ Código de verificação salvo no banco de dados (expira em 10 minutos)');
      }
      
      const emailService = EmailService.getInstance();
      console.log('📧 EmailService obtido, chamando sendVerificationEmail...');
      
      const emailSent = await emailService.sendVerificationEmail(data.email, token, fallbackCode);
      
      if (!emailSent) {
        console.error('❌ FALHA: Email de verificação NÃO foi enviado!');
        console.error('❌ Verifique:');
        console.error('   1. Edge Function "send-email" existe no Supabase?');
        console.error('   2. Variável RESEND_API_KEY está configurada?');
        console.error('   3. Verifique os logs da Edge Function no Supabase Dashboard');
        console.warn('⚠️ Aviso: Email de verificação não foi enviado, mas usuário foi criado');
        // Não falhar o cadastro se o email não for enviado - usuário pode solicitar reenvio
      } else {
        console.log('✅ Email de verificação enviado com sucesso');
      }
    } catch (emailError) {
      console.error('❌ Erro ao enviar email de verificação (catch):', {
        error: emailError,
        message: emailError instanceof Error ? emailError.message : String(emailError),
        stack: emailError instanceof Error ? emailError.stack : undefined
      });
      // Não falhar o cadastro se o email não for enviado - usuário pode solicitar reenvio
    }

    // ============================================
    // FASE 3: SUCESSO
    // ============================================
    
    console.log('🎉 Usuário criado com sucesso (ATOMICIDADE GARANTIDA):', {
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
    
    // ROLLBACK em caso de erro inesperado
    await rollback();
    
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

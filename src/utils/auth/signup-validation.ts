// =====================================================
// VALIDAÇÃO PRÉVIA PARA CADASTRO DE VENDEDOR
// Evita criação de usuários órfãos
// =====================================================

import { supabase } from '../../lib/supabase';

export interface SignupValidationResult {
  isValid: boolean;
  errors: string[];
  warnings: string[];
}

export interface SignupData {
  email: string;
  password: string;
  fullName: string;
  phone: string;
  birthDate: string;
  cpf?: string;
  cnpj?: string;
  endereco_completo: string;
  endereco?: string;
  numero?: string;
  complemento?: string;
  bairro?: string;
  cep: string;
  cidade?: string;
  estado?: string;
  instagram?: string;
  nomeFantasia?: string;
  inscricao_estadual_municipal?: string;
  tipoVendedor: 'PESSOA_FISICA' | 'PESSOA_JURIDICA';
}

/**
 * Valida todos os dados ANTES de criar qualquer registro
 * @param data - Dados do formulário de cadastro
 * @returns Resultado da validação
 */
export async function validateSignupData(data: SignupData): Promise<SignupValidationResult> {
  const errors: string[] = [];
  const warnings: string[] = [];

  try {
    // 1. Validação de email único (só bloqueia se estiver VERIFICADO)
    console.log('🔍 Validando email único:', data.email);
    const { data: existingUser, error: emailError } = await supabase
      .from('users')
      .select('id, email, is_email_verified')
      .eq('email', data.email)
      .single();

    if (emailError && emailError.code !== 'PGRST116') {
      errors.push(`Erro ao verificar email: ${emailError.message}`);
    } else if (existingUser) {
      // Só bloquear se o email estiver VERIFICADO
      if (existingUser.is_email_verified) {
        errors.push('Este email já está cadastrado e verificado no sistema');
      } else {
        // Email não verificado - não bloquear, será limpo no safeCreateUser
        warnings.push('Email não verificado encontrado. Será limpo automaticamente.');
      }
    }

    // 1.5. Validação de telefone único (só bloqueia se email estiver VERIFICADO)
    console.log('🔍 Validando telefone único:', data.phone);
    const cleanPhone = data.phone.replace(/\D/g, '');
    const { data: existingPhone, error: phoneError } = await supabase
      .from('users')
      .select('id, phone, is_email_verified')
      .eq('phone', cleanPhone)
      .single();

    if (phoneError && phoneError.code !== 'PGRST116') {
      errors.push(`Erro ao verificar telefone: ${phoneError.message}`);
    } else if (existingPhone) {
      // Só bloquear se o email do usuário com esse telefone estiver VERIFICADO
      if (existingPhone.is_email_verified) {
        errors.push('Este telefone já está cadastrado no sistema');
      } else {
        // Telefone de usuário não verificado - não bloquear, será limpo no safeCreateUser
        warnings.push('Telefone de usuário não verificado encontrado. Será limpo automaticamente.');
      }
    }

    // 2. Validação de CPF único (se pessoa física)
    if (data.tipoVendedor === 'PESSOA_FISICA' && data.cpf) {
      // IMPORTANTE: Remover formatação antes de buscar no banco
      const cleanCPF = data.cpf.replace(/\D/g, '');
      console.log('🔍 Validando CPF único:', { original: data.cpf, clean: cleanCPF });
      
      if (cleanCPF.length !== 11) {
        errors.push('CPF deve conter 11 dígitos');
      } else {
        try {
          const { data: existingCPF, error: cpfError } = await supabase
            .from('seller_profiles')
            .select('id, cpf')
            .eq('cpf', cleanCPF) // Buscar com número limpo (sem formatação)
            .single();

          if (cpfError && cpfError.code !== 'PGRST116') {
            console.error('❌ Erro ao verificar CPF:', { error: cpfError, cleanCPF });
            // Não bloquear por erro de query, apenas avisar
            if (cpfError.code === '406' || cpfError.message?.includes('406')) {
              console.warn('⚠️ Erro 406 ao verificar CPF - pode ser problema de constraint, continuando...');
            } else {
              errors.push(`Erro ao verificar CPF: ${cpfError.message}`);
            }
          } else if (existingCPF) {
            errors.push('Este CPF já está cadastrado no sistema');
          }
        } catch (err) {
          console.error('❌ Erro inesperado ao verificar CPF:', err);
          // Não bloquear por erro inesperado
        }
      }
    }

    // 3. Validação de CNPJ único (se pessoa jurídica)
    if (data.tipoVendedor === 'PESSOA_JURIDICA' && data.cnpj) {
      // IMPORTANTE: Remover formatação antes de buscar no banco
      const cleanCNPJ = data.cnpj.replace(/\D/g, '');
      console.log('🔍 Validando CNPJ único:', { original: data.cnpj, clean: cleanCNPJ });
      
      if (cleanCNPJ.length !== 14) {
        errors.push('CNPJ deve conter 14 dígitos');
      } else {
        try {
          const { data: existingCNPJ, error: cnpjError } = await supabase
            .from('seller_profiles')
            .select('id, cnpj')
            .eq('cnpj', cleanCNPJ) // Buscar com número limpo (sem formatação)
            .single();

          if (cnpjError && cnpjError.code !== 'PGRST116') {
            console.error('❌ Erro ao verificar CNPJ:', { error: cnpjError, cleanCNPJ });
            // Não bloquear por erro de query, apenas avisar
            if (cnpjError.code === '406' || cnpjError.message?.includes('406')) {
              console.warn('⚠️ Erro 406 ao verificar CNPJ - pode ser problema de constraint, continuando...');
            } else {
              errors.push(`Erro ao verificar CNPJ: ${cnpjError.message}`);
            }
          } else if (existingCNPJ) {
            errors.push('Este CNPJ já está cadastrado no sistema');
          }
        } catch (err) {
          console.error('❌ Erro inesperado ao verificar CNPJ:', err);
          // Não bloquear por erro inesperado
        }
      }
    }
    
    // 3.5. Validação de CPF do responsável legal (para pessoa jurídica)
    if (data.tipoVendedor === 'PESSOA_JURIDICA' && data.cpf) {
      // Para PJ, o CPF é do responsável legal
      const cleanCPFResponsavel = data.cpf.replace(/\D/g, '');
      console.log('🔍 Validando CPF do responsável legal único:', { original: data.cpf, clean: cleanCPFResponsavel });
      
      if (cleanCPFResponsavel.length !== 11) {
        errors.push('CPF do responsável legal deve conter 11 dígitos');
      } else {
        try {
          const { data: existingCPF, error: cpfError } = await supabase
            .from('seller_profiles')
            .select('id, cpf')
            .eq('cpf', cleanCPFResponsavel) // Buscar com número limpo (sem formatação)
            .single();

          if (cpfError && cpfError.code !== 'PGRST116') {
            console.error('❌ Erro ao verificar CPF do responsável:', { error: cpfError, cleanCPFResponsavel });
            // Não bloquear por erro de query, apenas avisar
            if (cpfError.code === '406' || cpfError.message?.includes('406')) {
              console.warn('⚠️ Erro 406 ao verificar CPF do responsável - pode ser problema de constraint, continuando...');
            } else {
              errors.push(`Erro ao verificar CPF do responsável: ${cpfError.message}`);
            }
          } else if (existingCPF) {
            errors.push('Este CPF do responsável legal já está cadastrado no sistema');
          }
        } catch (err) {
          console.error('❌ Erro inesperado ao verificar CPF do responsável:', err);
          // Não bloquear por erro inesperado
        }
      }
    }

    // 4. Validação de dados obrigatórios
    if (!data.email || !data.email.includes('@')) {
      errors.push('Email é obrigatório e deve ser válido');
    }

    if (!data.password || data.password.length < 6) {
      errors.push('Senha deve ter pelo menos 6 caracteres');
    }

    if (!data.fullName || data.fullName.trim().length < 2) {
      errors.push('Nome completo é obrigatório');
    }

    if (!data.phone || data.phone.replace(/\D/g, '').length < 10) {
      errors.push('Telefone é obrigatório e deve ser válido');
    }

    if (!data.birthDate) {
      errors.push('Data de nascimento é obrigatória');
    }

    if (!data.endereco_completo || data.endereco_completo.trim().length < 10) {
      errors.push('Endereço completo é obrigatório');
    }

    if (!data.cep || data.cep.replace(/\D/g, '').length !== 8) {
      errors.push('CEP é obrigatório e deve ter 8 dígitos');
    }

    // 5. Validação de formato de CPF
    if (data.tipoVendedor === 'PESSOA_FISICA' && data.cpf) {
      const cpfDigits = data.cpf.replace(/\D/g, '');
      if (cpfDigits.length !== 11) {
        errors.push('CPF deve ter 11 dígitos');
      } else if (!isValidCPF(cpfDigits)) {
        errors.push('CPF inválido');
      }
    }
    
    // 5.5. Validação de formato de CPF do responsável legal (para pessoa jurídica)
    if (data.tipoVendedor === 'PESSOA_JURIDICA' && data.cpf) {
      const cpfDigits = data.cpf.replace(/\D/g, '');
      if (cpfDigits.length !== 11) {
        errors.push('CPF do responsável legal deve ter 11 dígitos');
      } else if (!isValidCPF(cpfDigits)) {
        errors.push('CPF do responsável legal inválido');
      }
    }

    // 6. Validação de formato de CNPJ
    if (data.tipoVendedor === 'PESSOA_JURIDICA' && data.cnpj) {
      const cnpjDigits = data.cnpj.replace(/\D/g, '');
      if (cnpjDigits.length !== 14) {
        errors.push('CNPJ deve ter 14 dígitos');
      } else if (!isValidCNPJ(cnpjDigits)) {
        errors.push('CNPJ inválido');
      }
    }

    // 7. Validação de idade mínima
    if (data.birthDate) {
      const birthDate = new Date(data.birthDate.split('/').reverse().join('-'));
      const today = new Date();
      const age = today.getFullYear() - birthDate.getFullYear();
      const monthDiff = today.getMonth() - birthDate.getMonth();
      
      if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
        // Ainda não fez aniversário este ano
        if (age < 18) {
          errors.push('É necessário ter pelo menos 18 anos para se cadastrar');
        }
      } else if (age < 18) {
        errors.push('É necessário ter pelo menos 18 anos para se cadastrar');
      }
    }

    // 8. Validação de Instagram (opcional)
    if (data.instagram && data.instagram.trim()) {
      const instagramHandle = data.instagram.replace('@', '').trim();
      if (instagramHandle.length < 3) {
        warnings.push('Handle do Instagram muito curto');
      }
    }

    console.log('✅ Validação concluída:', {
      isValid: errors.length === 0,
      errorsCount: errors.length,
      warningsCount: warnings.length
    });

    return {
      isValid: errors.length === 0,
      errors,
      warnings
    };

  } catch (error) {
    console.error('❌ Erro na validação:', error);
    return {
      isValid: false,
      errors: ['Erro interno na validação. Tente novamente.'],
      warnings: []
    };
  }
}

/**
 * Valida CPF brasileiro
 * Fórmula correta: (soma * 10) % 11, se resto >= 10 então dígito = 0
 */
function isValidCPF(cpf: string): boolean {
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
 * Valida CNPJ brasileiro
 */
function isValidCNPJ(cnpj: string): boolean {
  if (cnpj.length !== 14 || /^(\d)\1{13}$/.test(cnpj)) return false;
  
  let sum = 0;
  let weight = 2;
  for (let i = 11; i >= 0; i--) {
    sum += parseInt(cnpj[i]) * weight;
    weight = weight === 9 ? 2 : weight + 1;
  }
  const digit1 = sum % 11 < 2 ? 0 : 11 - (sum % 11);
  
  sum = 0;
  weight = 2;
  for (let i = 12; i >= 0; i--) {
    sum += parseInt(cnpj[i]) * weight;
    weight = weight === 9 ? 2 : weight + 1;
  }
  const digit2 = sum % 11 < 2 ? 0 : 11 - (sum % 11);
  
  return digit1 === parseInt(cnpj[12]) && digit2 === parseInt(cnpj[13]);
}

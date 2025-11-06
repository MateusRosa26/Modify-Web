// =====================================================
// WIZARD DE CADASTRO DE VENDEDOR - WEB
// Adaptado do seller-signup.tsx (mobile) para web
// Mantém TODA a lógica de negócio, apenas adaptando componentes
// =====================================================

import { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { supabase } from "../../lib/supabase";
import { 
  FiEye, 
  FiEyeOff, 
  FiCheckCircle, 
  FiAlertCircle, 
  FiShield, 
  FiCreditCard,
  FiChevronLeft
} from "react-icons/fi";
import {
  validateEmail,
  validateFullName,
  validatePhone,
  validateCNPJCPF,
  validateRazaoSocial,
  validateStrongPassword,
  validatePasswordConfirmation,
  validateAddress,
  validateCEP,
  validateBirthDateDDMMYYYY,
  formatPhone,
  formatCNPJCPF,
  useValidation
} from "../../utils/validation";
import { useMPOAuth } from "../../utils/use-mp-oauth";
import { safeCreateUser } from "../../utils/auth/safe-signup";
import type { SignupData } from "../../utils/auth/signup-validation";
import "./signup.css";

// Chave para localStorage
const STORAGE_KEY = "seller_signup_progress";

// Função para aplicar máscara de CNPJ/CPF (mantida para compatibilidade)
const applyCNPJCPFMask = (value: string) => {
  return formatCNPJCPF(value);
};

// Função para aplicar máscara de telefone (mantida para compatibilidade)
const applyPhoneMask = (value: string) => {
  return formatPhone(value);
};

// Funções helper para localStorage
const saveProgressToStorage = (data: any, step: number, tipoVendedor: string) => {
  try {
    const progressData = {
      formData: data,
      currentStep: step,
      tipoVendedor,
      savedAt: new Date().toISOString(),
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(progressData));
  } catch (error) {
    console.error("Erro ao salvar progresso:", error);
  }
};

const loadProgressFromStorage = () => {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const progressData = JSON.parse(saved);
      // Limpar dados antigos (mais de 7 dias)
      const savedAt = new Date(progressData.savedAt);
      const daysSince = (Date.now() - savedAt.getTime()) / (1000 * 60 * 60 * 24);
      if (daysSince > 7) {
        localStorage.removeItem(STORAGE_KEY);
        return null;
      }
      return progressData;
    }
  } catch (error) {
    console.error("Erro ao carregar progresso:", error);
  }
  return null;
};


export default function SellerSignUp() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { validateForm } = useValidation();
  const { getMPOAuthURL } = useMPOAuth();
  
  // Estados do formulário
  const [currentStep, setCurrentStep] = useState(1);

  // Carregar progresso salvo do localStorage
  useEffect(() => {
    const saved = loadProgressFromStorage();
    if (saved) {
      console.log("📦 Carregando progresso salvo:", saved);
      setFormData(saved.formData);
      setTipoVendedor(saved.tipoVendedor);
      setCurrentStep(saved.currentStep);
    }
  }, []);

  // Definir step inicial baseado no parâmetro da URL (tem prioridade sobre localStorage)
  useEffect(() => {
    const step = searchParams.get('step');
    if (step) {
      const stepNumber = parseInt(step, 10);
      if (stepNumber >= 1 && stepNumber <= 3) {
        console.log("🎯 Definindo step da URL:", stepNumber);
        setCurrentStep(stepNumber);
      }
    }
  }, [searchParams]);

  const [tipoVendedor, setTipoVendedor] = useState<'PESSOA_FISICA' | 'PESSOA_JURIDICA'>('PESSOA_FISICA');
  const [formData, setFormData] = useState({
    // Passo 1: Email + Senha + Verificação
    email: "",
    password: "",
    confirmPassword: "",
    
    // Passo 2: Dados Completos + Inscrição
    fullName: "",
    phone: "",
    birthDate: "",
    
    // Documentos (condicionais)
    cpf: "",
    cnpj: "",
    razaoSocial: "",
    nomeFantasia: "",
    inscricao_estadual_municipal: "", // Nova campo para inscrição
    
    // Endereço (obrigatório)
    endereco_completo: "",
    cep: "",
    cidade: "",
    estado: "",
    
    // Instagram (opcional - uso interno)
    instagram: "",
  });

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isRegisterLoading, setIsRegisterLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [mercadoPagoAuthorized, setMercadoPagoAuthorized] = useState(false);

  // Verificar status do Mercado Pago quando estiver no passo 3
  useEffect(() => {
    const checkMercadoPagoStatus = async () => {
      if (currentStep === 3) {
        try {
          const { data: { user } } = await supabase.auth.getUser();
          if (user) {
            const { data: userData } = await supabase
              .from('users')
              .select('mp_connected')
              .eq('id', user.id)
              .single();
            
            if (userData?.mp_connected) {
              setMercadoPagoAuthorized(true);
            }
          }
        } catch (error) {
          console.error('Erro ao verificar status do Mercado Pago:', error);
        }
      }
    };
    
    checkMercadoPagoStatus();
  }, [currentStep]);

  // Função para atualizar tipo de vendedor (com salvamento automático)
  const handleTipoVendedorChange = (tipo: 'PESSOA_FISICA' | 'PESSOA_JURIDICA') => {
    setTipoVendedor(tipo);
    saveProgressToStorage(formData, currentStep, tipo);
  };

  // Função para atualizar campos do formulário
  const handleInputChange = (field: string, value: string) => {
    let processedValue = value;

    // Aplicar máscaras
    if (field === 'cpf' || field === 'cnpj') {
      processedValue = applyCNPJCPFMask(value);
    } else if (field === 'phone') {
      processedValue = applyPhoneMask(value);
    } else if (field === 'cep') {
      // Máscara de CEP (limitar a 8 dígitos)
      const numbers = value.replace(/\D/g, '').substring(0, 8);
      if (numbers.length <= 5) {
        processedValue = numbers;
      } else {
        processedValue = numbers.replace(/(\d{5})(\d)/, '$1-$2');
      }
    } else if (field === 'birthDate') {
      // Máscara de data DD/MM/AAAA (limitar a 8 dígitos)
      const numbers = value.replace(/\D/g, '').substring(0, 8);
      if (numbers.length <= 2) {
        processedValue = numbers;
      } else if (numbers.length <= 4) {
        processedValue = numbers.replace(/(\d{2})(\d+)/, '$1/$2');
      } else {
        processedValue = numbers.replace(/(\d{2})(\d{2})(\d+)/, '$1/$2/$3');
      }
    }

    setFormData(prev => {
      const updated = { ...prev, [field]: processedValue };
      // Salvar progresso automaticamente no localStorage
      saveProgressToStorage(updated, currentStep, tipoVendedor);
      return updated;
    });
    
    // Limpar erro do campo quando usuário começa a digitar
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: "" }));
    }
  };

  // Função para buscar CEP
  const fetchCEP = async (cep: string) => {
    const cleanCEP = cep.replace(/\D/g, '');
    if (cleanCEP.length !== 8) return;
    
    try {
      const response = await fetch(`https://viacep.com.br/ws/${cleanCEP}/json/`);
      const data = await response.json();
      
      if (data.erro) {
        showNotification('Erro', 'CEP não encontrado', 'error');
        return;
      }
      
      setFormData(prev => ({
        ...prev,
        endereco_completo: `${data.logradouro}, ${data.bairro}, ${data.localidade} - ${data.uf}`,
        cep: data.cep,
        cidade: data.localidade,
        estado: data.uf
      }));
    } catch (error) {
      showNotification('Erro', 'Erro ao buscar CEP', 'error');
    }
  };

  // Função para notificações web (substitui Alert.alert)
  const showNotification = (title: string, message: string, _type?: 'success' | 'error' | 'info') => {
    // TODO: Implementar sistema de toast/notificações
    // Por enquanto usa alert nativo
    alert(`${title}: ${message}`);
  };

  // Função para validar campos da etapa atual
  const validateCurrentStep = () => {
    let validationFields: Record<string, { value: string; validator: (value: string) => any }> = {};
    
    switch (currentStep) {
      case 1:
        // Passo 1: Email + Senha + Verificação
        validationFields = {
          email: { value: formData.email, validator: validateEmail },
          password: { value: formData.password, validator: validateStrongPassword },
          confirmPassword: { 
            value: formData.confirmPassword, 
            validator: (value: string) => validatePasswordConfirmation(formData.password, value)
          },
        };
        break;
        
      case 2:
        // Passo 2: Dados Completos + Inscrição
        validationFields = {
          fullName: { value: formData.fullName, validator: validateFullName },
          phone: { value: formData.phone, validator: validatePhone },
          birthDate: { value: formData.birthDate, validator: validateBirthDateDDMMYYYY },
          cep: { value: formData.cep, validator: validateCEP },
          endereco_completo: { value: formData.endereco_completo, validator: validateAddress },
        };
        
        // Adicionar validação específica para CPF ou CNPJ
        if (tipoVendedor === 'PESSOA_FISICA') {
          validationFields.cpf = { value: formData.cpf, validator: validateCNPJCPF };
        } else {
          validationFields.cnpj = { value: formData.cnpj, validator: validateCNPJCPF };
          if (formData.nomeFantasia) {
            validationFields.nomeFantasia = { value: formData.nomeFantasia, validator: validateRazaoSocial };
          }
          // Inscrição obrigatória para CNPJ
          if (!formData.inscricao_estadual_municipal) {
            setErrors({ inscricao_estadual_municipal: "Inscrição estadual ou municipal é obrigatória para CNPJ" });
            return false;
          }
        }
        break;
        
      case 3:
        // Passo 3: Mercado Pago
        // TODO: implementar validação
        break;
    }

    const { isValid, errors } = validateForm(validationFields);
    setErrors(errors);
    return isValid;
  };

  // Função para etapa anterior
  const prevStep = () => {
    const newStep = Math.max(currentStep - 1, 1);
    setCurrentStep(newStep);
    saveProgressToStorage(formData, newStep, tipoVendedor);
  };

  // Função para processar cada passo
  const handleStepAction = async () => {
    if (!validateCurrentStep()) {
      showNotification("Erro", "Por favor, corrija os erros no formulário", 'error');
      return;
    }

    setIsRegisterLoading(true);
    
    try {
      if (currentStep === 1) {
        // Passo 1: Criar usuário básico + verificação de email
        await handleStep1();
      } else if (currentStep === 2) {
        // Passo 2: Atualizar dados completos
        await handleStep2();
      } else if (currentStep === 3) {
        // Passo 3: Conectar Mercado Pago
        await handleStep3();
      }
    } catch (err) {
      console.log("Erro inesperado:", err);
      showNotification("Erro", "Erro inesperado ao processar etapa", 'error');
    } finally {
      setIsRegisterLoading(false);
    }
  };

  // Passo 1: Validar email e senha (NÃO cria usuário ainda)
  const handleStep1 = async () => {
    console.log("Passo 1: Validando email e senha (sem criar usuário ainda)");

    // Apenas validar - NÃO criar usuário no banco
    // Os dados já estão sendo salvos no localStorage automaticamente
    
    // Avançar para próxima etapa
    setCurrentStep(2);
    saveProgressToStorage(formData, 2, tipoVendedor);
    
    showNotification(
      "Sucesso!", 
      "Dados validados! Continue preenchendo seus dados pessoais.",
      'success'
    );
  };

  // Passo 2: Validar dados completos e CRIAR USUÁRIO COMPLETO
  const handleStep2 = async () => {
    console.log("Passo 2: Validando dados completos e criando usuário completo");

    setIsRegisterLoading(true);

    try {
      // Verificar se usuário já está autenticado (pode ter voltado após criar)
      const { data: { user } } = await supabase.auth.getUser();
      
      if (user) {
        // Verificar se já existe em public.users
        const { data: existingUser } = await supabase
          .from('users')
          .select('id, is_email_verified')
          .eq('id', user.id)
          .single();
        
        if (existingUser) {
          console.log("✅ Usuário já existe, verificando status...");
          
          if (existingUser.is_email_verified) {
            // Email já verificado, pode ir direto para passo 3
            showNotification(
              "Info", 
              "Sua conta já está criada e verificada. Redirecionando para conexão com Mercado Pago...",
              'success'
            );
            setCurrentStep(3);
            saveProgressToStorage(formData, 3, tipoVendedor);
            localStorage.removeItem(STORAGE_KEY);
            return;
          } else {
            // Email não verificado, redirecionar para página de verificação
            showNotification(
              "Atenção", 
              "Sua conta já foi criada, mas o email ainda não foi verificado. Redirecionando para verificação...",
              'info'
            );
            setTimeout(() => {
              navigate('/seller/verify-email');
            }, 2000);
            return;
          }
        }
      }

      // Preparar dados no formato SignupData
      const signupData: SignupData = {
        email: formData.email,
        password: formData.password,
        fullName: formData.fullName,
        phone: formData.phone,
        birthDate: formData.birthDate,
        cpf: tipoVendedor === 'PESSOA_FISICA' ? formData.cpf : undefined,
        cnpj: tipoVendedor === 'PESSOA_JURIDICA' ? formData.cnpj : undefined,
        endereco_completo: formData.endereco_completo,
        cep: formData.cep,
        cidade: formData.cidade,
        estado: formData.estado,
        instagram: formData.instagram,
        nomeFantasia: formData.nomeFantasia,
        inscricao_estadual_municipal: tipoVendedor === 'PESSOA_JURIDICA' ? formData.inscricao_estadual_municipal : undefined,
        tipoVendedor: tipoVendedor,
      };

      // Usar safeCreateUser com todas as validações e segurança
      const result = await safeCreateUser(signupData, {
        emailRedirectTo: `${window.location.origin}/seller/signup/confirm-email`,
      });

      if (!result.success) {
        // Se o erro for "email já existe", verificar se pode continuar
        if (result.error?.includes('já está cadastrado')) {
          // Tentar fazer login e verificar status
          const { data: { user: authUser } } = await supabase.auth.getUser();
          if (authUser) {
            const { data: userData } = await supabase
              .from('users')
              .select('is_email_verified')
              .eq('id', authUser.id)
              .single();
            
            if (userData?.is_email_verified) {
              showNotification(
                "Info", 
                "Sua conta já está criada e verificada. Redirecionando...",
                'success'
              );
              setCurrentStep(3);
              return;
            } else {
              showNotification(
                "Atenção", 
                "Sua conta já foi criada, mas o email ainda não foi verificado. Redirecionando para verificação...",
                'info'
              );
              setTimeout(() => {
                navigate('/seller/verify-email');
              }, 2000);
              return;
            }
          }
        }
        
        showNotification("Erro", result.error || "Erro ao criar conta", 'error');
        return;
      }

      // Exibir warnings se houver
      if (result.warnings && result.warnings.length > 0) {
        console.warn("⚠️ Avisos:", result.warnings);
      }

      // Sucesso! Usuário criado completamente
      console.log('✅ Usuário criado, verificando se email foi enviado...');
      
      // Verificar se o email foi enviado (pode demorar alguns segundos)
      setTimeout(async () => {
        const { data: { user } } = await supabase.auth.getUser();
        if (user) {
          console.log('📧 Status do email:', {
            email: user.email,
            emailConfirmed: user.email_confirmed_at ? 'Sim' : 'Não',
            confirmationSent: user.email_confirmed_at ? 'Já confirmado' : 'Aguardando confirmação',
          });
        }
      }, 2000);
      
      showNotification(
        "Sucesso!", 
        "Conta criada! Verifique seu email (incluindo a pasta de spam) para confirmar. Depois você poderá conectar com o Mercado Pago.",
        'success'
      );
      
      // Tentar fazer login automaticamente após criar o usuário
      console.log("🔐 Tentando fazer login automático após criação...");
      const { data: signInData, error: signInError } = await supabase.auth.signInWithPassword({
        email: formData.email,
        password: formData.password,
      });
      
      if (signInError) {
        console.warn("⚠️ Não foi possível fazer login automático:", signInError);
        // Não bloquear - usuário pode fazer login manualmente depois
      } else if (signInData?.user) {
        console.log("✅ Login automático realizado com sucesso");
      }
      
      // Redirecionar para página de verificação de email
      setTimeout(() => {
        navigate('/seller/verify-email');
      }, 2000);
      
      // Limpar localStorage após criação bem-sucedida (dados já estão no banco)
      localStorage.removeItem(STORAGE_KEY);

    } catch (err) {
      console.error("❌ Erro inesperado:", err);
      showNotification("Erro", "Erro inesperado ao criar conta", 'error');
    } finally {
      setIsRegisterLoading(false);
    }
  };

  // Passo 3: Conectar Mercado Pago
  const handleStep3 = async () => {
    console.log("Passo 3: Conectando Mercado Pago");
    
    // Verificar se usuário está autenticado
    // No fluxo de CADASTRO, o usuário já deve estar autenticado após o step 2
    const { data: { user }, error: userError } = await supabase.auth.getUser();
    
    if (userError || !user) {
      console.error("❌ Usuário não autenticado no step 3:", userError);
      showNotification(
        "Atenção", 
        "Você precisa estar autenticado para conectar o Mercado Pago. Por favor, faça login primeiro.",
        'error'
      );
      setTimeout(() => {
        navigate('/login');
      }, 2000);
      return;
    }

    console.log("✅ Usuário autenticado:", user.id);

    // Verificar se email foi verificado
    const { data: userData, error: userDataError } = await supabase
      .from('users')
      .select('is_email_verified, mp_connected')
      .eq('id', user.id)
      .single();

    if (userDataError) {
      console.error("❌ Erro ao buscar dados do usuário:", userDataError);
      showNotification(
        "Erro", 
        "Erro ao verificar dados do usuário. Por favor, tente novamente.",
        'error'
      );
      return;
    }

    if (!userData?.is_email_verified) {
      showNotification(
        "Atenção", 
        "Por favor, verifique seu email antes de conectar o Mercado Pago.",
        'error'
      );
      setTimeout(() => {
        navigate('/seller/verify-email');
      }, 2000);
      return;
    }

    if (userData.mp_connected) {
      showNotification(
        "Info", 
        "Mercado Pago já está conectado. Redirecionando para o dashboard...",
        'success'
      );
      setTimeout(() => navigate('/seller-dashboard'), 2000);
      return;
    }
    
    // Obter URL de OAuth do Mercado Pago
    console.log("🔗 Obtendo URL de autorização do Mercado Pago...");
    const mpOAuthURL = await getMPOAuthURL();
    console.log("📡 URL obtida:", mpOAuthURL ? "Sim" : "Não");

    if (mpOAuthURL) {
      // Redirecionar navegador para URL do Mercado Pago
      console.log("🚀 Redirecionando para Mercado Pago...");
      window.location.href = mpOAuthURL;
    } else {
      console.error("❌ Não foi possível obter URL de OAuth");
      showNotification(
        "Erro", 
        "Não foi possível obter a URL de autorização do Mercado Pago. Por favor, tente novamente.",
        'error'
      );
    }
  };

  // Renderizar etapa atual
  const renderStep = () => {
    switch (currentStep) {
      case 1:
        return renderStep1();
      case 2:
        return renderStep2();
      case 3:
        return renderStep3();
      default:
        return null;
    }
  };

  // Renderizar Passo 1: Email e Senha
  const renderStep1 = () => (
    <div className="seller-signup-step">
      <h2 className="step-title">Passo 1: Email e Senha</h2>
      <p className="step-description">Vamos começar criando sua conta de vendedor</p>
      
      {/* E-mail */}
      <div className="form-group">
        <label className="form-label">
          E-mail de Cadastro <span className="required">*</span>
        </label>
        <input
          type="email"
          className={`form-input ${errors.email ? 'error' : ''}`}
          placeholder="exemplo@email.com"
          value={formData.email}
          onChange={(e) => handleInputChange('email', e.target.value)}
        />
        {errors.email && <span className="error-message">{errors.email}</span>}
      </div>

      {/* Senha */}
      <div className="form-group">
        <label className="form-label">
          Senha <span className="required">*</span>
        </label>
        <div className="input-with-icon">
          <input
            type={showPassword ? "text" : "password"}
            className={`form-input ${errors.password ? 'error' : ''}`}
            placeholder="Mínimo 8 caracteres"
            value={formData.password}
            onChange={(e) => handleInputChange('password', e.target.value)}
          />
          <button
            type="button"
            className="input-icon-btn"
            onClick={() => setShowPassword(!showPassword)}
            aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
          >
            {showPassword ? <FiEyeOff /> : <FiEye />}
          </button>
        </div>
        {errors.password && <span className="error-message">{errors.password}</span>}
      </div>

      {/* Confirmar Senha */}
      <div className="form-group">
        <label className="form-label">
          Confirmar Senha <span className="required">*</span>
        </label>
        <div className="input-with-icon">
          <input
            type={showConfirmPassword ? "text" : "password"}
            className={`form-input ${errors.confirmPassword ? 'error' : ''}`}
            placeholder="Digite a senha novamente"
            value={formData.confirmPassword}
            onChange={(e) => handleInputChange('confirmPassword', e.target.value)}
          />
          <button
            type="button"
            className="input-icon-btn"
            onClick={() => setShowConfirmPassword(!showConfirmPassword)}
            aria-label={showConfirmPassword ? "Ocultar senha" : "Mostrar senha"}
          >
            {showConfirmPassword ? <FiEyeOff /> : <FiEye />}
          </button>
        </div>
        {errors.confirmPassword && <span className="error-message">{errors.confirmPassword}</span>}
      </div>
    </div>
  );

  // Renderizar Passo 2: Dados Completos
  const renderStep2 = () => (
    <div className="seller-signup-step">
      <h2 className="step-title">Passo 2: Dados Completos</h2>
      <p className="step-description">Agora vamos completar suas informações</p>

      {/* Tipo de Vendedor */}
      <div className="form-group">
        <label className="form-label">Tipo de Vendedor</label>
        <div className="radio-group">
          <button
            type="button"
            className={`radio-option ${tipoVendedor === 'PESSOA_FISICA' ? 'active' : ''}`}
            onClick={() => handleTipoVendedorChange('PESSOA_FISICA')}
          >
            <span className="radio-title">Pessoa Física (CPF)</span>
            <span className="radio-subtitle">Vendedor individual</span>
          </button>
          
          <button
            type="button"
            className={`radio-option ${tipoVendedor === 'PESSOA_JURIDICA' ? 'active' : ''}`}
            onClick={() => handleTipoVendedorChange('PESSOA_JURIDICA')}
          >
            <span className="radio-title">Pessoa Jurídica (CNPJ)</span>
            <span className="radio-subtitle">Empresa ou MEI</span>
          </button>
        </div>
      </div>

      {/* Nome Completo / Razão Social */}
      <div className="form-group">
        <label className="form-label">
          {tipoVendedor === 'PESSOA_FISICA' ? 'Nome Completo' : 'Razão Social'} <span className="required">*</span>
        </label>
        <input
          type="text"
          className={`form-input ${errors.fullName ? 'error' : ''}`}
          placeholder={tipoVendedor === 'PESSOA_FISICA' ? 'Nome e sobrenome' : 'Razão social da empresa'}
          value={formData.fullName}
          onChange={(e) => handleInputChange('fullName', e.target.value)}
        />
        {errors.fullName && <span className="error-message">{errors.fullName}</span>}
      </div>

      {/* CPF / CNPJ */}
      <div className="form-group">
        <label className="form-label">
          {tipoVendedor === 'PESSOA_FISICA' ? 'CPF' : 'CNPJ'} <span className="required">*</span>
        </label>
        <input
          type="text"
          className={`form-input ${errors.cpf || errors.cnpj ? 'error' : ''}`}
          placeholder={tipoVendedor === 'PESSOA_FISICA' ? '000.000.000-00' : '00.000.000/0000-00'}
          value={tipoVendedor === 'PESSOA_FISICA' ? formData.cpf : formData.cnpj}
          onChange={(e) => handleInputChange(tipoVendedor === 'PESSOA_FISICA' ? 'cpf' : 'cnpj', e.target.value)}
          maxLength={tipoVendedor === 'PESSOA_FISICA' ? 14 : 18}
        />
        {(errors.cpf || errors.cnpj) && <span className="error-message">{errors.cpf || errors.cnpj}</span>}
      </div>

      {/* Nome Fantasia (só para PJ) */}
      {tipoVendedor === 'PESSOA_JURIDICA' && (
        <div className="form-group">
          <label className="form-label">
            Nome Fantasia <span className="optional">(Opcional)</span>
          </label>
          <input
            type="text"
            className="form-input"
            placeholder="Nome fantasia da empresa"
            value={formData.nomeFantasia}
            onChange={(e) => handleInputChange('nomeFantasia', e.target.value)}
          />
        </div>
      )}

      {/* Inscrição Estadual/Municipal (só para CNPJ) */}
      {tipoVendedor === 'PESSOA_JURIDICA' && (
        <div className="form-group">
          <label className="form-label">
            Inscrição Estadual ou Municipal <span className="required">*</span>
          </label>
          <input
            type="text"
            className={`form-input ${errors.inscricao_estadual_municipal ? 'error' : ''}`}
            placeholder="Inscrição estadual ou municipal"
            value={formData.inscricao_estadual_municipal}
            onChange={(e) => handleInputChange('inscricao_estadual_municipal', e.target.value)}
          />
          {errors.inscricao_estadual_municipal && <span className="error-message">{errors.inscricao_estadual_municipal}</span>}
        </div>
      )}

      {/* Telefone */}
      <div className="form-group">
        <label className="form-label">
          Telefone Celular <span className="required">*</span>
        </label>
        <input
          type="tel"
          className={`form-input ${errors.phone ? 'error' : ''}`}
          placeholder="(11) 99999-9999"
          value={formData.phone}
          onChange={(e) => handleInputChange('phone', e.target.value)}
          maxLength={15}
        />
        {errors.phone && <span className="error-message">{errors.phone}</span>}
      </div>

      {/* Data de Nascimento */}
      <div className="form-group">
        <label className="form-label">
          Data de Nascimento <span className="required">*</span>
        </label>
        <input
          type="text"
          className={`form-input ${errors.birthDate ? 'error' : ''}`}
          placeholder="DD/MM/AAAA"
          value={formData.birthDate}
          onChange={(e) => handleInputChange('birthDate', e.target.value)}
          maxLength={10}
        />
        {errors.birthDate && <span className="error-message">{errors.birthDate}</span>}
        <p className="form-hint">Você deve ter pelo menos 18 anos para se cadastrar</p>
      </div>

      {/* CEP */}
      <div className="form-group">
        <label className="form-label">
          CEP <span className="required">*</span>
        </label>
        <div className="input-with-button">
          <input
            type="text"
            className={`form-input ${errors.cep ? 'error' : ''}`}
            placeholder="00000-000"
            value={formData.cep}
            onChange={(e) => handleInputChange('cep', e.target.value)}
            maxLength={9}
          />
          <button
            type="button"
            className="btn-secondary"
            onClick={() => fetchCEP(formData.cep)}
          >
            Buscar
          </button>
        </div>
        {errors.cep && <span className="error-message">{errors.cep}</span>}
      </div>

      {/* Endereço Completo */}
      <div className="form-group">
        <label className="form-label">
          Endereço Completo <span className="required">*</span>
        </label>
        <input
          type="text"
          className={`form-input ${errors.endereco_completo ? 'error' : ''}`}
          placeholder="Endereço completo"
          value={formData.endereco_completo}
          onChange={(e) => handleInputChange('endereco_completo', e.target.value)}
        />
        {errors.endereco_completo && <span className="error-message">{errors.endereco_completo}</span>}
      </div>

      {/* Instagram (opcional) */}
      <div className="form-group">
        <label className="form-label">
          Instagram <span className="optional">(Opcional - uso interno)</span>
        </label>
        <input
          type="text"
          className="form-input"
          placeholder="@seuusuario"
          value={formData.instagram}
          onChange={(e) => handleInputChange('instagram', e.target.value)}
        />
      </div>
    </div>
  );

  // Renderizar Passo 3: Mercado Pago
  const renderStep3 = () => (
    <div className="seller-signup-step">
      <h2 className="step-title">Integração com Mercado Pago</h2>
      
      {/* Explicação dos benefícios */}
      <div className="info-box info-primary">
        <div className="info-header">
          <FiCreditCard className="info-icon" />
          <h3 className="info-title">Receba pagamentos automaticamente</h3>
        </div>
        <p className="info-text">Conecte sua conta do Mercado Pago para:</p>
        <ul className="info-list">
          <li><FiCheckCircle className="check-icon" /> Receber pagamentos automaticamente</li>
          <li><FiCheckCircle className="check-icon" /> Relatórios financeiros integrados</li>
          <li><FiCheckCircle className="check-icon" /> Processamento automático de comissões</li>
          <li><FiCheckCircle className="check-icon" /> Split de pagamentos seguro</li>
        </ul>
      </div>

      {/* Status da autorização */}
      {mercadoPagoAuthorized ? (
        <div className="info-box info-success">
          <div className="info-header">
            <FiCheckCircle className="info-icon" />
            <h3 className="info-title">Mercado Pago Autorizado</h3>
          </div>
          <p className="info-text">Sua conta está conectada e pronta para receber pagamentos!</p>
        </div>
      ) : (
        <div className="info-box info-warning">
          <div className="info-header">
            <FiAlertCircle className="info-icon" />
            <h3 className="info-title">Autorização Necessária</h3>
          </div>
          <p className="info-text">É obrigatório conectar sua conta do Mercado Pago para finalizar o cadastro.</p>
        </div>
      )}

      {/* Informações de segurança */}
      <div className="info-box info-neutral">
        <div className="info-header">
          <FiShield className="info-icon" />
          <h3 className="info-title">Segurança Garantida</h3>
        </div>
        <p className="info-text">
          Suas informações são protegidas com criptografia de ponta a ponta. 
          O Mercado Pago é uma plataforma segura e confiável para processamento de pagamentos.
        </p>
      </div>

      {/* Erro de validação */}
      {errors.mercadoPago && (
        <div className="error-message">{errors.mercadoPago}</div>
      )}
    </div>
  );

  return (
    <div className="seller-signup-container">
      <div className="seller-signup-content">
        {/* Header */}
        <div className="signup-header">
          <h1 className="signup-title">Criar Conta de Vendedor</h1>
          <p className="signup-subtitle">Etapa {currentStep} de 3</p>
        </div>

        {/* Indicador de Progresso */}
        <div className="progress-indicator">
          {[1, 2, 3].map((step) => (
            <div key={step} className="progress-step-wrapper">
              <div className={`progress-step ${step <= currentStep ? 'active' : ''}`}>
                {step}
              </div>
              {step < 3 && (
                <div className={`progress-line ${step < currentStep ? 'active' : ''}`} />
              )}
            </div>
          ))}
        </div>

        {/* Formulário da Etapa Atual */}
        <div className="step-container">
          {renderStep()}
        </div>

        {/* Botões de Navegação */}
        <div className="step-actions">
          {currentStep > 1 && (
            <button
              type="button"
              className="btn-secondary"
              onClick={prevStep}
              disabled={isRegisterLoading}
            >
              <FiChevronLeft /> Anterior
            </button>
          )}
          
          <button
            type="button"
            className="btn-primary"
            onClick={handleStepAction}
            disabled={isRegisterLoading}
          >
            {isRegisterLoading ? (
              <>⏳ {currentStep === 1 ? 'Criando Conta' : currentStep === 2 ? 'Atualizando Dados' : 'Conectando Mercado Pago'}...</>
            ) : (
              <>
                {currentStep === 1 ? 'Criar Conta' : 
                 currentStep === 2 ? 'Atualizar Dados' : 
                 'Conectar Mercado Pago'}
              </>
            )}
          </button>
        </div>

        {/* Link para Login */}
        <div className="signup-footer">
          <span className="footer-text">Já tem uma conta?</span>
          <button
            type="button"
            className="footer-link"
            onClick={() => navigate('/login')}
          >
            Fazer login
          </button>
        </div>
      </div>
    </div>
  );
}


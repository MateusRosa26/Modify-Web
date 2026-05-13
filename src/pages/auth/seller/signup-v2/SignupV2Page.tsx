// =====================================================
// WIZARD DE CADASTRO DE VENDEDOR V2 - WEB
// Usa Edge Function atômica (create-seller-user) em vez de
// signup client-side. Rollback completo no servidor.
// =====================================================

import { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { supabase } from "@lib/supabase";
import { usePageSEO } from "@hooks/seo";
import { PageHelmet } from "@components/seo";
import { KEYWORDS_BY_PAGE } from "@config/seo";
import {
  FiEye,
  FiEyeOff,
  FiCheck,
  FiCheckCircle,
  FiAlertCircle,
  FiShield,
  FiCreditCard,
  FiChevronLeft
} from "react-icons/fi";
import {
  validateEmail,
  validatePhone,
  validateCNPJCPF,
  validateCPF,
  validateRazaoSocial,
  validateStrongPassword,
  validatePasswordConfirmation,
  validateAddress,
  validateCEP,
  validateBirthDateDDMMYYYY,
  formatPhone,
  formatCNPJCPF,
  useValidation
} from "@utils/validation";
import { useMPOAuth } from "@utils/use-mp-oauth";
import { safeCreateSellerV2 } from "@utils/auth/safe-signup-seller-v2";
import { AlertModal } from "@components/common/AlertModal";
import { useAlert } from "@hooks/common/useAlert";
import s from "./styles/SellerSignupV2.module.css";

// Função para aplicar máscara de CNPJ/CPF (mantida para compatibilidade)
const applyCNPJCPFMask = (value: string) => {
  return formatCNPJCPF(value);
};

// Função para aplicar máscara de telefone (mantida para compatibilidade)
const applyPhoneMask = (value: string) => {
  return formatPhone(value);
};


export default function SellerSignUpV2() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { validateForm } = useValidation();
  const { getMPOAuthURL } = useMPOAuth();
  const { alert, showAlert, closeAlert } = useAlert();

  // SEO Meta Tags
  const seoData = usePageSEO({
    title: 'Abrir Loja de Roupas Online Grátis | Vender na Modify',
    description: 'Cadastre sua marca de moda no marketplace Modify. Alcance clientes que buscam moda independente. Transparência, ferramentas completas e suporte dedicado.',
    keywords: KEYWORDS_BY_PAGE.pricing,
    canonical: '/seller/signup-v2',
    noIndex: true,
  });

  // Estados do formulário
  const [currentStep, setCurrentStep] = useState(1);

  // Definir step inicial baseado no parâmetro da URL
  useEffect(() => {
    const step = searchParams.get('step');
    if (step) {
      const stepNumber = parseInt(step, 10);
      if (stepNumber >= 1 && stepNumber <= 3) {
        setCurrentStep(stepNumber);
      }
    }
  }, [searchParams]);

  // Sempre Pessoa Jurídica (CNPJ)
  const getInitialFormData = () => ({
    // Passo 1: Email + Senha + Verificação
    email: "",
    password: "",
    confirmPassword: "",

    // Passo 2: Dados Completos + Inscrição
    fullName: "", // Razão Social
    phone: "",
    birthDate: "",

    // Documentos (sempre CNPJ)
    cpfResponsavel: "", // CPF do responsável legal (obrigatório)
    cnpj: "",
    nomeFantasia: "",
    inscricao_estadual_municipal: "", // Inscrição estadual (opcional)

    // Endereço (separado)
    endereco: "", // Rua, Avenida, etc. (obrigatório)
    numero: "", // Número (obrigatório)
    noNumero: false,
    complemento: "", // Complemento (opcional)
    bairro: "",
    cep: "",
    cidade: "",
    estado: "",

    // Instagram (opcional - uso interno)
    instagram: "",

    // Termos de uso
    acceptedTerms: false,
    // Política de privacidade
    acceptedPrivacy: false,
  });

  const [formData, setFormData] = useState(getInitialFormData());

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isRegisterLoading, setIsRegisterLoading] = useState(false);
  const [isLoadingCEP, setIsLoadingCEP] = useState(false);
  const [lastFetchedCEP, setLastFetchedCEP] = useState<string>('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [mercadoPagoAuthorized, setMercadoPagoAuthorized] = useState(false);
  const [showTermsModal, setShowTermsModal] = useState(false);
  const [termsContent, setTermsContent] = useState<string>('');
  const [showPrivacyModal, setShowPrivacyModal] = useState(false);
  const [privacyContent, setPrivacyContent] = useState<string>('');

  // Carregar termos de uso ao montar o componente
  useEffect(() => {
    fetch('/termosDeUsoVendedor.md')
      .then(response => response.text())
      .then(text => setTermsContent(text))
      .catch(error => {
        console.error('Erro ao carregar termos de uso:', error);
        setTermsContent('Erro ao carregar os termos de uso. Por favor, tente novamente.');
      });
  }, []);

  // Carregar política de privacidade ao montar o componente
  useEffect(() => {
    fetch('/PoliticadePrivacidade.md')
      .then(response => response.text())
      .then(text => setPrivacyContent(text))
      .catch(error => {
        console.error('Erro ao carregar política de privacidade:', error);
        setPrivacyContent('Erro ao carregar a política de privacidade. Por favor, tente novamente.');
      });
  }, []);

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

  // Função para atualizar campos do formulário
  const handleInputChange = (field: string, value: string) => {
    let processedValue = value;
    let shouldFetchCEP = false;

    // Aplicar máscaras
    if (field === 'cnpj' || field === 'cpfResponsavel') {
      processedValue = applyCNPJCPFMask(value);
    } else if (field === 'phone') {
      processedValue = applyPhoneMask(value);
    } else if (field === 'cep') {
      // Normalizar CEP: aceita colar com ou sem hífen/espaços; só dígitos, máx 8
      const numbers = value.replace(/\D/g, '').substring(0, 8);
      if (numbers.length <= 5) {
        processedValue = numbers;
      } else {
        processedValue = `${numbers.slice(0, 5)}-${numbers.slice(5, 8)}`;
      }
      if (numbers.length === 8) {
        shouldFetchCEP = true;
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

    setFormData(prev => ({ ...prev, [field]: processedValue }));

    // Limpar erro do campo quando usuário começa a digitar
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: "" }));
    }

    // Buscar CEP automaticamente quando tiver 8 dígitos
    if (shouldFetchCEP) {
      const cleanCEP = processedValue.replace(/\D/g, '');
      // Evitar buscar novamente se já foi buscado o mesmo CEP
      if (cleanCEP !== lastFetchedCEP && !isLoadingCEP) {
        // Usar setTimeout para dar tempo do estado atualizar e evitar múltiplas chamadas
        setTimeout(() => {
          fetchCEP(processedValue);
        }, 500); // Delay de 500ms para evitar chamadas enquanto usuário ainda está digitando
      }
    }
  };

  // Função para buscar CEP
  const fetchCEP = async (cep: string) => {
    const cleanCEP = cep.replace(/\D/g, '');
    if (cleanCEP.length !== 8) return;

    // Evitar buscar novamente se já foi buscado o mesmo CEP
    if (cleanCEP === lastFetchedCEP && !isLoadingCEP) {
      return;
    }

    setIsLoadingCEP(true);
    setLastFetchedCEP(cleanCEP);

    try {
      const response = await fetch(`https://viacep.com.br/ws/${cleanCEP}/json/`);
      const data = await response.json();

      if (data.erro) {
        setErrors(prev => ({ ...prev, cep: 'CEP não encontrado' }));
        setIsLoadingCEP(false);
        return;
      }

      setFormData(prev => ({
        ...prev,
        endereco: data.logradouro || '',
        bairro: data.bairro || '',
        cep: data.cep,
        cidade: data.localidade,
        estado: data.uf
      }));

      // Limpar erro de CEP se houver
      setErrors(prev => {
        const newErrors = { ...prev };
        delete newErrors.cep;
        return newErrors;
      });
    } catch (error) {
      setErrors(prev => ({ ...prev, cep: 'Erro ao buscar CEP. Tente novamente.' }));
      setLastFetchedCEP(''); // Reset para permitir tentar novamente
    } finally {
      setIsLoadingCEP(false);
    }
  };

  // Função para notificações web (usa modal personalizado)
  const showNotification = (title: string, message: string, type: 'success' | 'error' | 'info' | 'warning' = 'info') => {
    showAlert(title, message, type);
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
          fullName: { value: formData.fullName, validator: validateRazaoSocial },
          phone: { value: formData.phone, validator: validatePhone },
          birthDate: { value: formData.birthDate, validator: validateBirthDateDDMMYYYY },
          cep: { value: formData.cep, validator: validateCEP },
          endereco: { value: formData.endereco, validator: validateAddress },
        };

        // Validação para Pessoa Jurídica (CNPJ)
        validationFields.cnpj = { value: formData.cnpj, validator: validateCNPJCPF };
        // CPF do responsável legal é obrigatório
        validationFields.cpfResponsavel = { value: formData.cpfResponsavel, validator: validateCPF };
        if (formData.nomeFantasia) {
          validationFields.nomeFantasia = { value: formData.nomeFantasia, validator: validateRazaoSocial };
        }
        // Inscrição estadual é opcional (removida validação obrigatória)

        // Validar endereço (obrigatório)
        if (!formData.endereco || formData.endereco.trim() === '') {
          setErrors(prev => ({ ...prev, endereco: "Endereço é obrigatório" }));
          return false;
        }

        // Validar número (obrigatório, ou marcar "Sem número")
        if (!formData.noNumero && !formData.numero?.trim()) {
          setErrors(prev => ({ ...prev, numero: 'Número é obrigatório (ou marque "Sem número")' }));
          return false;
        }

        // Validar bairro (obrigatório)
        if (!formData.bairro?.trim()) {
          setErrors(prev => ({ ...prev, bairro: 'Bairro é obrigatório' }));
          return false;
        }

        // Validar aceite dos termos de uso
        if (!formData.acceptedTerms) {
          setErrors(prev => ({ ...prev, acceptedTerms: "Você deve aceitar os termos de uso para continuar" }));
          return false;
        }

        // Validar aceite da política de privacidade
        if (!formData.acceptedPrivacy) {
          setErrors(prev => ({ ...prev, acceptedPrivacy: "Você deve aceitar a política de privacidade para continuar" }));
          return false;
        }
        break;

      case 3:
        // Passo 3: Mercado Pago
        break;
    }

    const { isValid, errors } = validateForm(validationFields);
    setErrors(errors);
    return isValid;
  };

  // Função para etapa anterior
  const prevStep = () => {
    // Após step 2, a conta já foi criada — não permitir voltar
    if (currentStep === 3) return;
    const newStep = Math.max(currentStep - 1, 1);
    setCurrentStep(newStep);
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
        await handleStep1();
      } else if (currentStep === 2) {
        await handleStep2();
      } else if (currentStep === 3) {
        await handleStep3();
      }
    } catch (err) {
      console.error("Erro inesperado:", err);
      showNotification("Erro", "Erro inesperado ao processar etapa", 'error');
    } finally {
      setIsRegisterLoading(false);
    }
  };

  // Passo 1: Apenas validação local — nada é criado no servidor
  const handleStep1 = async () => {
    // Validação já feita em handleStepAction
    setCurrentStep(2);
  };

  // Passo 2: Criar vendedor via Edge Function atômica
  const handleStep2 = async () => {
    // Validação e loading já controlados por handleStepAction
    try {
      const resolvedNumero = formData.noNumero ? 'S/N' : (formData.numero || '').trim();

      const result = await safeCreateSellerV2({
        email: formData.email,
        password: formData.password,
        fullName: formData.fullName,
        phone: formData.phone,
        cpf: formData.cpfResponsavel,
        birthDate: formData.birthDate,
        cnpj: formData.cnpj,
        nomeFantasia: formData.nomeFantasia,
        inscricaoEstadual: formData.inscricao_estadual_municipal || null,
        instagram: formData.instagram || null,
        endereco: formData.endereco,
        numero: resolvedNumero,
        complemento: formData.complemento || '',
        bairro: formData.bairro,
        cep: formData.cep,
        cidade: formData.cidade,
        estado: formData.estado,
      });

      if (!result.success) {
        showNotification('Erro', result.error || 'Erro ao criar conta.', 'error');
        return;
      }

      showNotification('Sucesso', 'Conta criada com sucesso! Verifique seu email.', 'success');
      setCurrentStep(3);
    } catch (error) {
      showNotification('Erro', 'Erro inesperado. Tente novamente.', 'error');
    }
    // loading controlado por handleStepAction
  };

  // Passo 3: Conectar Mercado Pago
  const handleStep3 = async () => {
    // Verificar se usuário está autenticado
    const { data: { user }, error: userError } = await supabase.auth.getUser();

    if (userError || !user) {
      showNotification(
        "Atenção",
        "Você precisa estar autenticado para conectar o Mercado Pago. Por favor, faça login primeiro.",
        'error'
      );
      navigate('/');
      return;
    }

    // Verificar se email foi verificado
    const { data: userData, error: userDataError } = await supabase
      .from('users')
      .select('is_email_verified, mp_connected')
      .eq('id', user.id)
      .single();

    if (userDataError) {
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
      navigate('/vender/verificar-email');
      return;
    }

    if (userData.mp_connected) {
      showNotification(
        "Info",
        "Mercado Pago já está conectado. Redirecionando para o dashboard...",
        'success'
      );
      navigate('/vendedor');
      return;
    }

    // Obter URL de OAuth do Mercado Pago
    const mpOAuthURL = await getMPOAuthURL();

    if (mpOAuthURL) {
      window.location.href = mpOAuthURL;
    } else {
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
    <div className={s['seller-signup-step']}>
      <h2 className={s['step-title']}>Passo 1: Email e Senha</h2>
      <p className={s['step-description']}>Vamos começar criando sua conta de vendedor</p>

      {/* E-mail */}
      <div className="form-group">
        <label className={s['form-label']} htmlFor="seller-email">
          E-mail de Cadastro <span className="required">*</span>
        </label>
        <input
          id="seller-email"
          type="email"
          className={`${s['form-input']} ${errors.email ? s['form-input-error'] : ''}`}
          placeholder="exemplo@email.com"
          value={formData.email}
          onChange={(e) => handleInputChange('email', e.target.value)}
          required
        />
        {errors.email && <span className="error-message">{errors.email}</span>}
      </div>

      {/* Senha */}
      <div className="form-group">
        <label className={s['form-label']} htmlFor="seller-password">
          Senha <span className="required">*</span>
        </label>
        <div className={s['input-with-icon']}>
          <input
            id="seller-password"
            type={showPassword ? "text" : "password"}
            className={`${s['form-input']} ${errors.password ? s['form-input-error'] : ''}`}
            placeholder="Mínimo 8 caracteres"
            value={formData.password}
            onChange={(e) => handleInputChange('password', e.target.value)}
            required
          />
          <button
            type="button"
            className={s['input-icon-btn']}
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
        <label className={s['form-label']} htmlFor="seller-confirmPassword">
          Confirmar Senha <span className="required">*</span>
        </label>
        <div className={s['input-with-icon']}>
          <input
            id="seller-confirmPassword"
            type={showConfirmPassword ? "text" : "password"}
            className={`${s['form-input']} ${errors.confirmPassword ? s['form-input-error'] : ''}`}
            placeholder="Digite a senha novamente"
            value={formData.confirmPassword}
            onChange={(e) => handleInputChange('confirmPassword', e.target.value)}
            required
          />
          <button
            type="button"
            className={s['input-icon-btn']}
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
    <div className={s['seller-signup-step']}>
      <h2 className={s['step-title']}>Passo 2: Dados Completos</h2>
      <p className={s['step-description']}>Agora vamos completar suas informações</p>

      {/* Card 1: Dados da Empresa */}
      <div className={s['section-card']}>
        <h3 className={s['section-title']}>Dados da Empresa</h3>

        {/* Row 1: Razão Social + Nome Fantasia */}
        <div className={`${s['form-row']} ${s['cols-2']}`}>
          <div className="form-group">
            <label className={s['form-label']} htmlFor="seller-fullName">
              Razão Social <span className="required">*</span>
            </label>
            <input
              id="seller-fullName"
              type="text"
              className={`${s['form-input']} ${errors.fullName ? s['form-input-error'] : ''}`}
              placeholder="Razão social da empresa"
              value={formData.fullName}
              onChange={(e) => handleInputChange('fullName', e.target.value)}
            />
            {errors.fullName && <span className="error-message">{errors.fullName}</span>}
          </div>
          <div className="form-group">
            <label className={s['form-label']} htmlFor="seller-nomeFantasia">
              Nome Fantasia <span className={s['optional']}>(Opcional)</span>
            </label>
            <input
              id="seller-nomeFantasia"
              type="text"
              className={s['form-input']}
              placeholder="Nome fantasia da empresa"
              value={formData.nomeFantasia}
              onChange={(e) => handleInputChange('nomeFantasia', e.target.value)}
            />
          </div>
        </div>

        {/* Row 2: CNPJ + Inscrição Estadual */}
        <div className={`${s['form-row']} ${s['cols-2']}`}>
          <div className="form-group">
            <label className={s['form-label']} htmlFor="seller-cnpj">
              CNPJ <span className="required">*</span>
            </label>
            <input
              id="seller-cnpj"
              type="text"
              className={`${s['form-input']} ${errors.cnpj ? s['form-input-error'] : ''}`}
              placeholder="00.000.000/0000-00"
              value={formData.cnpj}
              onChange={(e) => handleInputChange('cnpj', e.target.value)}
              maxLength={18}
            />
            {errors.cnpj && <span className="error-message">{errors.cnpj}</span>}
          </div>
          <div className="form-group">
            <label className={s['form-label']} htmlFor="seller-inscricao">
              Inscrição Estadual <span className={s['optional']}>(Opcional)</span>
            </label>
            <input
              id="seller-inscricao"
              type="text"
              className={`${s['form-input']} ${errors.inscricao_estadual_municipal ? s['form-input-error'] : ''}`}
              placeholder="Inscrição estadual (opcional)"
              value={formData.inscricao_estadual_municipal}
              onChange={(e) => handleInputChange('inscricao_estadual_municipal', e.target.value)}
            />
            {errors.inscricao_estadual_municipal && <span className="error-message">{errors.inscricao_estadual_municipal}</span>}
          </div>
        </div>

        {/* Row 3: Instagram */}
        <div className={`${s['form-row']} ${s['cols-1']}`}>
          <div className="form-group">
            <label className={s['form-label']} htmlFor="seller-instagram">
              Instagram da Loja <span className={s['optional']}>(Opcional)</span>
            </label>
            <input
              id="seller-instagram"
              type="text"
              className={s['form-input']}
              placeholder="@nomedalojaaqui"
              value={formData.instagram}
              onChange={(e) => handleInputChange('instagram', e.target.value)}
            />
            <p className={s['form-hint']}>O perfil da sua marca no Instagram</p>
          </div>
        </div>
      </div>

      {/* Card 2: Responsável pela Loja */}
      <div className={s['section-card']}>
        <h3 className={s['section-title']}>Responsável pela Loja</h3>

        {/* Row 1: CPF + Telefone */}
        <div className={`${s['form-row']} ${s['cols-2']}`}>
          <div className="form-group">
            <label className={s['form-label']} htmlFor="seller-cpfResponsavel">
              CPF do Responsável <span className="required">*</span>
            </label>
            <input
              id="seller-cpfResponsavel"
              type="text"
              className={`${s['form-input']} ${errors.cpfResponsavel ? s['form-input-error'] : ''}`}
              placeholder="000.000.000-00"
              value={formData.cpfResponsavel}
              onChange={(e) => handleInputChange('cpfResponsavel', e.target.value)}
              maxLength={14}
            />
            {errors.cpfResponsavel && <span className="error-message">{errors.cpfResponsavel}</span>}
          </div>
          <div className="form-group">
            <label className={s['form-label']} htmlFor="seller-phone">
              Telefone Celular <span className="required">*</span>
            </label>
            <input
              id="seller-phone"
              type="tel"
              className={`${s['form-input']} ${errors.phone ? s['form-input-error'] : ''}`}
              placeholder="(11) 99999-9999"
              value={formData.phone}
              onChange={(e) => handleInputChange('phone', e.target.value)}
              maxLength={15}
            />
            {errors.phone && <span className="error-message">{errors.phone}</span>}
          </div>
        </div>

        {/* Row 2: Data de Nascimento + spacer */}
        <div className={`${s['form-row']} ${s['cols-2']}`}>
          <div className="form-group">
            <label className={s['form-label']} htmlFor="seller-birthDate">
              Data de Nascimento <span className="required">*</span>
            </label>
            <input
              id="seller-birthDate"
              type="text"
              className={`${s['form-input']} ${errors.birthDate ? s['form-input-error'] : ''}`}
              placeholder="DD/MM/AAAA"
              value={formData.birthDate}
              onChange={(e) => handleInputChange('birthDate', e.target.value)}
              maxLength={10}
            />
            {errors.birthDate && <span className="error-message">{errors.birthDate}</span>}
            <p className={s['form-hint']}>Você deve ter pelo menos 18 anos para se cadastrar</p>
          </div>
          <div>{/* Grid spacer */}</div>
        </div>
      </div>

      {/* Card 3: Endereço */}
      <div className={s['section-card']}>
        <h3 className={s['section-title']}>Endereço</h3>

        {/* Row 1: CEP com botão Buscar */}
        <div className={`${s['form-row']} ${s['cols-1']}`}>
          <div className="form-group">
            <label className={s['form-label']} htmlFor="seller-cep">
              CEP <span className="required">*</span>
              {isLoadingCEP && <span style={{ marginLeft: '8px', fontSize: '12px', color: '#666' }}>Buscando...</span>}
            </label>
            <div className={s['input-with-button']}>
              <input
                id="seller-cep"
                type="text"
                className={`${s['form-input']} ${errors.cep ? s['form-input-error'] : ''}`}
                placeholder="00000-000"
                value={formData.cep}
                onChange={(e) => handleInputChange('cep', e.target.value)}
                onPaste={(e) => {
                  const pasted = (e.clipboardData?.getData('text') || '').replace(/\D/g, '').substring(0, 8);
                  const formatted = pasted.length <= 5 ? pasted : `${pasted.slice(0, 5)}-${pasted.slice(5, 8)}`;
                  e.preventDefault();
                  handleInputChange('cep', formatted);
                }}
                maxLength={9}
                disabled={isLoadingCEP}
              />
              <button
                type="button"
                className={s['btn-search']}
                onClick={() => fetchCEP(formData.cep)}
                disabled={isLoadingCEP || formData.cep.replace(/\D/g, '').length !== 8}
                title="Buscar CEP manualmente (busca automática ao digitar 8 dígitos)"
              >
                {isLoadingCEP ? 'Buscando...' : 'Buscar'}
              </button>
            </div>
            {errors.cep && <span className="error-message">{errors.cep}</span>}
            {!errors.cep && formData.endereco && (
              <span className="success-message" style={{ fontSize: '12px', color: '#059669', marginTop: '4px', display: 'block' }}>
                Endereço preenchido automaticamente
              </span>
            )}
          </div>
        </div>

        {/* Row 2: Endereço (2fr) + Número (1fr) */}
        <div className={`${s['form-row']} ${s['cols-2-1']}`}>
          <div className="form-group">
            <label className={s['form-label']} htmlFor="seller-endereco">
              Endereço <span className="required">*</span>
            </label>
            <input
              id="seller-endereco"
              type="text"
              className={`${s['form-input']} ${errors.endereco ? s['form-input-error'] : ''}`}
              placeholder="Rua, Avenida, etc."
              value={formData.endereco}
              onChange={(e) => handleInputChange('endereco', e.target.value)}
            />
            {errors.endereco && <span className="error-message">{errors.endereco}</span>}
          </div>
          <div className="form-group">
            <label className={s['form-label']} htmlFor="seller-numero">
              Número <span className="required">*</span>
            </label>
            <input
              id="seller-numero"
              type="text"
              className={`${s['form-input']} ${errors.numero ? s['form-input-error'] : ''}`}
              placeholder="123"
              value={formData.noNumero ? 'S/N' : formData.numero}
              onChange={(e) => handleInputChange('numero', e.target.value)}
              disabled={formData.noNumero}
            />
            <label style={{ fontSize: '0.85rem', marginTop: '0.25rem', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
              <input
                type="checkbox"
                checked={formData.noNumero}
                onChange={(e) => {
                  setFormData(prev => ({ ...prev, noNumero: e.target.checked }));
                  if (errors.numero) setErrors(prev => ({ ...prev, numero: '' }));
                }}
              />
              Sem número (S/N)
            </label>
            {errors.numero && <span className="error-message">{errors.numero}</span>}
          </div>
        </div>

        {/* Row 3: Complemento */}
        <div className={`${s['form-row']} ${s['cols-1']}`}>
          <div className="form-group">
            <label className={s['form-label']} htmlFor="seller-complemento">
              Complemento <span className={s['optional']}>(Opcional)</span>
            </label>
            <input
              id="seller-complemento"
              type="text"
              className={`${s['form-input']} ${errors.complemento ? s['form-input-error'] : ''}`}
              placeholder="Apto, Bloco, etc. (opcional)"
              value={formData.complemento}
              onChange={(e) => handleInputChange('complemento', e.target.value)}
            />
            {errors.complemento && <span className="error-message">{errors.complemento}</span>}
          </div>
        </div>

        {/* Row 4: Bairro */}
        <div className={`${s['form-row']} ${s['cols-1']}`}>
          <div className="form-group">
            <label className={s['form-label']} htmlFor="seller-bairro">
              Bairro <span className="required">*</span>
            </label>
            <input
              id="seller-bairro"
              type="text"
              className={`${s['form-input']} ${errors.bairro ? s['form-input-error'] : ''}`}
              placeholder="Ex: Centro"
              value={formData.bairro}
              onChange={(e) => handleInputChange('bairro', e.target.value)}
            />
            {errors.bairro && <span className="error-message">{errors.bairro}</span>}
          </div>
        </div>
      </div>

      {/* Checkbox de Termos de Uso - OBRIGATÓRIO (fora dos cards) */}
      <div className={s['terms-checkbox-group']}>
        <input
          id="seller-acceptedTerms"
          type="checkbox"
          checked={formData.acceptedTerms}
          onChange={(e) => {
            setFormData(prev => ({ ...prev, acceptedTerms: e.target.checked }));
            if (errors.acceptedTerms) {
              setErrors(prev => ({ ...prev, acceptedTerms: '' }));
            }
          }}
          style={{
            accentColor: errors.acceptedTerms ? '#ef4444' : '#e6a57e'
          }}
          required
        />
        <span className={s['terms-text']} onClick={() => setFormData(prev => ({ ...prev, acceptedTerms: !prev.acceptedTerms }))}>
          Eu aceito os{' '}
          <button
            type="button"
            className={s['terms-link']}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setShowTermsModal(true);
            }}
          >
            Termos de Uso do Vendedor
          </button>
          {' '}<span className="required">*</span>
        </span>
        {errors.acceptedTerms && (
          <span className="error-message">{errors.acceptedTerms}</span>
        )}
      </div>

      {/* Checkbox de Política de Privacidade - OBRIGATÓRIO (fora dos cards) */}
      <div className={s['terms-checkbox-group']}>
        <input
          id="seller-acceptedPrivacy"
          type="checkbox"
          checked={formData.acceptedPrivacy}
          onChange={(e) => {
            setFormData(prev => ({ ...prev, acceptedPrivacy: e.target.checked }));
            if (errors.acceptedPrivacy) {
              setErrors(prev => ({ ...prev, acceptedPrivacy: '' }));
            }
          }}
          style={{
            accentColor: errors.acceptedPrivacy ? '#ef4444' : '#e6a57e'
          }}
          required
        />
        <span className={s['terms-text']} onClick={() => setFormData(prev => ({ ...prev, acceptedPrivacy: !prev.acceptedPrivacy }))}>
          Eu aceito a{' '}
          <button
            type="button"
            className={s['terms-link']}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setShowPrivacyModal(true);
            }}
          >
            Política de Privacidade
          </button>
          {' '}<span className="required">*</span>
        </span>
        {errors.acceptedPrivacy && (
          <span className="error-message">{errors.acceptedPrivacy}</span>
        )}
      </div>
    </div>
  );

  // Renderizar Passo 3: Mercado Pago
  const renderStep3 = () => (
    <div className={s['seller-signup-step']}>
      <h2 className={s['step-title']}>Integração com Mercado Pago</h2>

      {/* Explicação dos benefícios */}
      <div className={`${s['info-box']} ${s['info-primary']}`}>
        <div className={s['info-header']}>
          <FiCreditCard className={s['info-icon']} />
          <h3 className={s['info-title']}>Receba pagamentos automaticamente</h3>
        </div>
        <p className={s['info-text']}>Conecte sua conta do Mercado Pago para:</p>
        <ul className={s['info-list']}>
          <li><FiCheckCircle className={s['check-icon']} /> Receber pagamentos automaticamente</li>
          <li><FiCheckCircle className={s['check-icon']} /> Relatórios financeiros integrados</li>
          <li><FiCheckCircle className={s['check-icon']} /> Processamento automático de comissões</li>
          <li><FiCheckCircle className={s['check-icon']} /> Split de pagamentos seguro</li>
        </ul>
      </div>

      {/* Status da autorização */}
      {mercadoPagoAuthorized ? (
        <div className={`${s['info-box']} ${s['info-success']}`}>
          <div className={s['info-header']}>
            <FiCheckCircle className={s['info-icon']} />
            <h3 className={s['info-title']}>Mercado Pago Autorizado</h3>
          </div>
          <p className={s['info-text']}>Sua conta está conectada e pronta para receber pagamentos!</p>
        </div>
      ) : (
        <div className={`${s['info-box']} ${s['info-warning']}`}>
          <div className={s['info-header']}>
            <FiAlertCircle className={s['info-icon']} />
            <h3 className={s['info-title']}>Autorização Necessária</h3>
          </div>
          <p className={s['info-text']}>É obrigatório conectar sua conta do Mercado Pago para finalizar o cadastro.</p>
        </div>
      )}

      {/* Informações de segurança */}
      <div className={`${s['info-box']} ${s['info-neutral']}`}>
        <div className={s['info-header']}>
          <FiShield className={s['info-icon']} />
          <h3 className={s['info-title']}>Segurança Garantida</h3>
        </div>
        <p className={s['info-text']}>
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
    <>
      <PageHelmet seoData={seoData} />
      <div className={s['seller-signup-container']}>
      <div className={s['seller-signup-content']}>
        {/* Header */}
        <div className={s['signup-header']}>
          <div className={s['signup-title-row']}>
            {currentStep === 1 && (
              <button type="button" className={s['back-arrow']} onClick={() => navigate('/')} disabled={isRegisterLoading} aria-label="Voltar">
                <FiChevronLeft />
              </button>
            )}
            <h1 className={s['signup-title']}>Criar Conta de Vendedor</h1>
          </div>
          <p className={s['signup-subtitle']}>Etapa {currentStep} de 3</p>
        </div>

        {/* Tab Bar Stepper */}
        <div className={s['tab-stepper']}>
          {[
            { step: 1, label: 'Conta' },
            { step: 2, label: 'Dados' },
            { step: 3, label: 'Pagamento' },
          ].map(({ step, label }) => (
            <div key={step} className={`${s['tab-step']} ${
              step < currentStep ? s['tab-step-completed'] :
              step === currentStep ? s['tab-step-active'] :
              s['tab-step-inactive']
            }${step > 1 ? ` ${s['tab-step-separator']}` : ''}`}>
              <span className={s['tab-step-circle']}>
                {step < currentStep ? <FiCheck size={14} /> : step}
              </span>
              <span className={s['tab-step-label']}>{label}</span>
            </div>
          ))}
        </div>

        {/* Formulário da Etapa Atual */}
        <div className={s['step-container']}>
          {renderStep()}
        </div>

        {/* Botões de Navegação */}
        <div className={s['step-actions']}>
          {currentStep > 1 && (
            <button
              type="button"
              className={s['btn-secondary']}
              onClick={prevStep}
              disabled={isRegisterLoading}
            >
              <FiChevronLeft /> Anterior
            </button>
          )}

          <button
            type="button"
            className={s['btn-primary']}
            onClick={handleStepAction}
            disabled={isRegisterLoading}
          >
            {isRegisterLoading ? (
              <>Processando...</>
            ) : (
              <>
                {currentStep === 1 ? 'Próximo' :
                 currentStep === 2 ? 'Criar Conta' :
                 'Conectar Mercado Pago'}
              </>
            )}
          </button>
        </div>

        {/* Link para Login */}
        <div className={s['signup-footer']}>
          <span className={s['footer-text']}>Já tem uma conta?</span>
          <button
            type="button"
            className={s['footer-link']}
            onClick={() => navigate('/')}
          >
            Fazer login
          </button>
        </div>
      </div>

      {/* Modal de Termos de Uso */}
      {showTermsModal && (
        <div
          className="modal-overlay"
          onMouseDown={(e) => { if (e.target === e.currentTarget) setShowTermsModal(false); }}
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.5)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000,
            padding: '1rem'
          }}
        >
          <div
            className="modal-content"
            onMouseDown={(e) => e.stopPropagation()}
            style={{
              backgroundColor: '#fff',
              borderRadius: '12px',
              maxWidth: '800px',
              width: '100%',
              maxHeight: '90vh',
              display: 'flex',
              flexDirection: 'column',
              boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1)'
            }}
          >
            <div className="modal-header" style={{
              padding: '1.5rem',
              borderBottom: '1px solid #e5e7eb',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center'
            }}>
              <h2 style={{ margin: 0, fontSize: '1.5rem', fontWeight: 'bold', color: '#1a1a1a' }}>
                Termos de Uso do Vendedor
              </h2>
              <button
                onClick={() => setShowTermsModal(false)}
                style={{
                  background: 'none',
                  border: 'none',
                  fontSize: '1.5rem',
                  color: '#6b7280',
                  cursor: 'pointer',
                  padding: '0.25rem 0.5rem',
                  borderRadius: '6px',
                  transition: 'all 0.2s ease'
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor = '#f3f4f6';
                  e.currentTarget.style.color = '#374151';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = 'transparent';
                  e.currentTarget.style.color = '#6b7280';
                }}
              >
                ×
              </button>
            </div>
            <div className="modal-body" style={{
              padding: '1.5rem',
              overflowY: 'auto',
              flex: 1
            }}>
              <div style={{
                color: '#343434',
                lineHeight: '1.6',
                fontSize: '14px',
                whiteSpace: 'pre-line'
              }}>
                {termsContent.split('\n').map((line, index) => {
                  // Títulos (linhas que começam com número seguido de parêntese)
                  if (/^\d+\)/.test(line.trim())) {
                    return <h3 key={index} style={{ marginTop: '1.5rem', marginBottom: '0.5rem', fontWeight: 'bold', fontSize: '1.1rem' }}>{line}</h3>;
                  }
                  // Linhas vazias
                  if (line.trim() === '') {
                    return <br key={index} />;
                  }
                  // Texto normal
                  return <p key={index} style={{ marginBottom: '0.75rem', lineHeight: '1.6' }}>{line}</p>;
                })}
              </div>
            </div>
            <div className="modal-footer" style={{
              padding: '1rem 1.5rem',
              borderTop: '1px solid #e5e7eb',
              display: 'flex',
              justifyContent: 'flex-end'
            }}>
              <button
                onClick={() => {
                  setShowTermsModal(false);
                  setFormData(prev => ({ ...prev, acceptedTerms: true }));
                  if (errors.acceptedTerms) {
                    setErrors(prev => ({ ...prev, acceptedTerms: '' }));
                  }
                }}
                style={{
                  backgroundColor: '#e6a57e',
                  color: '#fff',
                  border: 'none',
                  padding: '0.75rem 1.5rem',
                  borderRadius: '8px',
                  cursor: 'pointer',
                  fontSize: '14px',
                  fontWeight: '500',
                  transition: 'background-color 0.2s ease'
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor = '#d4946e';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = '#e6a57e';
                }}
              >
                Aceitar e Fechar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Política de Privacidade */}
      {showPrivacyModal && (
        <div
          className="modal-overlay"
          onMouseDown={(e) => { if (e.target === e.currentTarget) setShowPrivacyModal(false); }}
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.5)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000,
            padding: '1rem'
          }}
        >
          <div
            className="modal-content"
            onMouseDown={(e) => e.stopPropagation()}
            style={{
              backgroundColor: '#fff',
              borderRadius: '12px',
              maxWidth: '800px',
              width: '100%',
              maxHeight: '90vh',
              display: 'flex',
              flexDirection: 'column',
              boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1)'
            }}
          >
            <div style={{
              padding: '1.5rem',
              borderBottom: '1px solid #e5e7eb',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center'
            }}>
              <h2 style={{ margin: 0, fontSize: '1.5rem', fontWeight: 'bold', color: '#1a1a1a' }}>
                Política de Privacidade
              </h2>
              <button
                onClick={() => setShowPrivacyModal(false)}
                style={{
                  background: 'none',
                  border: 'none',
                  fontSize: '1.5rem',
                  color: '#6b7280',
                  cursor: 'pointer',
                  padding: '0.25rem 0.5rem',
                  borderRadius: '6px',
                  transition: 'all 0.2s ease'
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor = '#f3f4f6';
                  e.currentTarget.style.color = '#1a1a1a';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = 'transparent';
                  e.currentTarget.style.color = '#6b7280';
                }}
              >
                ×
              </button>
            </div>
            <div style={{
              padding: '1.5rem',
              overflowY: 'auto',
              flex: 1
            }}>
              <div style={{
                color: '#343434',
                lineHeight: '1.6',
                fontSize: '14px',
                whiteSpace: 'pre-line'
              }}>
                {privacyContent.split('\n').map((line, index) => {
                  // Títulos (linhas que começam com número seguido de parêntese)
                  if (/^\d+\)/.test(line.trim())) {
                    return <h3 key={index} style={{ marginTop: '1.5rem', marginBottom: '0.5rem', fontWeight: 'bold', fontSize: '1.1rem' }}>{line}</h3>;
                  }
                  // Linhas vazias
                  if (line.trim() === '') {
                    return <br key={index} />;
                  }
                  // Texto normal
                  return <p key={index} style={{ marginBottom: '0.75rem', lineHeight: '1.6' }}>{line}</p>;
                })}
              </div>
            </div>
            <div style={{
              padding: '1rem 1.5rem',
              borderTop: '1px solid #e5e7eb',
              display: 'flex',
              justifyContent: 'flex-end',
              gap: '0.75rem'
            }}>
              <button
                type="button"
                onClick={() => {
                  setShowPrivacyModal(false);
                  setFormData(prev => ({ ...prev, acceptedPrivacy: true }));
                  if (errors.acceptedPrivacy) {
                    setErrors(prev => ({ ...prev, acceptedPrivacy: '' }));
                  }
                }}
                style={{
                  backgroundColor: '#e6a57e',
                  color: '#fff',
                  border: 'none',
                  padding: '0.625rem 1.25rem',
                  borderRadius: '6px',
                  cursor: 'pointer',
                  fontSize: '0.875rem',
                  fontWeight: '500',
                  transition: 'all 0.2s ease'
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor = '#d4946e';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = '#e6a57e';
                }}
              >
                Aceitar e Fechar
              </button>
              <button
                type="button"
                onClick={() => setShowPrivacyModal(false)}
                style={{
                  backgroundColor: '#f3f4f6',
                  color: '#374151',
                  border: 'none',
                  padding: '0.625rem 1.25rem',
                  borderRadius: '6px',
                  cursor: 'pointer',
                  fontSize: '0.875rem',
                  fontWeight: '500',
                  transition: 'all 0.2s ease'
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor = '#e5e7eb';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = '#f3f4f6';
                }}
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Alert/Notificação */}
      <AlertModal
        isOpen={alert.isOpen}
        type={alert.type}
        title={alert.title}
        message={alert.message}
        onClose={closeAlert}
        autoClose={false}
      />
    </div>
    </>
  );
}

import React, { useState, useEffect } from 'react';
import { safeCreateUserClient } from '@utils/auth/safe-signup-user';
import type { UserSignupData } from '@utils/auth/safe-signup-user';
import {
  validateEmail,
  validateStrongPassword,
  validatePasswordConfirmation,
  validateName,
  validatePhone,
  validateCEP,
} from '@utils/validation';
import { PasswordStrengthIndicator } from '@components/auth/PasswordStrengthIndicator/PasswordStrengthIndicator';
import s from './UserSignupForm.module.css';

const USER_VERIFY_EMAIL_KEY = 'user_verify_email';

interface UserSignupFormProps {
  onSuccess?: () => void;
  onError?: (error: string) => void;
  isAffiliate?: boolean;
  referralCode?: string;
}

interface FormData {
  email: string;
  password: string;
  confirmPassword: string;
  firstName: string;
  lastName: string;
  phone: string;
  cpf: string;
  birthDate: string;
  gender: string;
  instagram?: string;
  // Endereço
  cep: string;
  address: string;
  number: string;
  complement: string;
  city: string;
  state: string;
  referralCode: string;
  // Termos de uso
  acceptedTerms: boolean;
  // Política de privacidade
  acceptedPrivacy: boolean;
}

export const UserSignupForm: React.FC<UserSignupFormProps> = ({ onSuccess, onError, isAffiliate, referralCode: initialReferralCode }) => {
  const [formData, setFormData] = useState<FormData>({
    email: '',
    password: '',
    confirmPassword: '',
    firstName: '',
    lastName: '',
    phone: '',
    cpf: '',
    birthDate: '',
    gender: '',
    instagram: '',
    cep: '',
    address: '',
    number: '',
    complement: '',
    city: '',
    state: '',
    referralCode: initialReferralCode || '',
    acceptedTerms: false,
    acceptedPrivacy: false,
  });

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [isLoadingCEP, setIsLoadingCEP] = useState(false);
  const [lastFetchedCEP, setLastFetchedCEP] = useState<string>('');
  const [showTermsModal, setShowTermsModal] = useState(false);
  const [termsContent, setTermsContent] = useState<string>('');
  const [showPrivacyModal, setShowPrivacyModal] = useState(false);
  const [privacyContent, setPrivacyContent] = useState<string>('');

  // Carregar termos de uso ao montar o componente
  useEffect(() => {
    fetch('/termosDeUsoUsuario.md')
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

  // Formatar CEP (aceita colar com ou sem hífen; normaliza para só dígitos, máx 8)
  const formatCEP = (value: string) => {
    const numbers = value.replace(/\D/g, '').substring(0, 8);
    if (numbers.length <= 5) return numbers;
    return `${numbers.slice(0, 5)}-${numbers.slice(5, 8)}`;
  };

  // Formatar CPF
  const formatCPF = (value: string) => {
    const numbers = value.replace(/\D/g, '');
    if (numbers.length <= 3) return numbers;
    if (numbers.length <= 6) return `${numbers.slice(0, 3)}.${numbers.slice(3)}`;
    if (numbers.length <= 9) return `${numbers.slice(0, 3)}.${numbers.slice(3, 6)}.${numbers.slice(6)}`;
    return `${numbers.slice(0, 3)}.${numbers.slice(3, 6)}.${numbers.slice(6, 9)}-${numbers.slice(9, 11)}`;
  };

  // Formatar telefone
  const formatPhone = (value: string) => {
    const numbers = value.replace(/\D/g, '');
    if (numbers.length <= 10) {
      return numbers.replace(/(\d{2})(\d{4})(\d{4})/, '($1) $2-$3');
    }
    return numbers.replace(/(\d{2})(\d{5})(\d{4})/, '($1) $2-$3');
  };

  // Buscar CEP via ViaCEP
  const fetchCEP = async (cep: string) => {
    const cleanCEP = cep.replace(/\D/g, '');
    if (cleanCEP.length !== 8) return;

    if (cleanCEP === lastFetchedCEP && !isLoadingCEP) {
      return;
    }

    setIsLoadingCEP(true);
    setLastFetchedCEP(cleanCEP);

    try {
      const response = await fetch(`https://viacep.com.br/ws/${cleanCEP}/json/`);
      const data = await response.json();

      if (data.erro) {
        setErrors((prev) => ({ ...prev, cep: 'CEP não encontrado' }));
        setIsLoadingCEP(false);
        return;
      }

      setFormData((prev) => ({
        ...prev,
        address: data.logradouro || '',
        cep: data.cep || formatCEP(cleanCEP),
        city: data.localidade || '',
        state: data.uf || '',
      }));

      setErrors((prev) => {
        const newErrors = { ...prev };
        delete newErrors.cep;
        return newErrors;
      });
    } catch (_error) {
      setErrors((prev) => ({ ...prev, cep: 'Erro ao buscar CEP. Tente novamente.' }));
      setLastFetchedCEP('');
    } finally {
      setIsLoadingCEP(false);
    }
  };

  const handleInputChange = (field: keyof FormData, value: string | boolean) => {
    // Se for acceptedTerms ou acceptedPrivacy (boolean), tratar diferente
    if ((field === 'acceptedTerms' || field === 'acceptedPrivacy') && typeof value === 'boolean') {
      setFormData((prev) => ({ ...prev, [field]: value }));
      if (errors[field]) {
        setErrors((prev) => {
          const newErrors = { ...prev };
          delete newErrors[field];
          return newErrors;
        });
      }
      return;
    }

    // Para campos string, processar normalmente
    if (typeof value !== 'string') return;

    let processedValue = value;

    // Formatação específica por campo
    if (field === 'cep') {
      processedValue = formatCEP(value);
      setFormData((prev) => ({ ...prev, [field]: processedValue }));

      // Buscar CEP quando tiver 8 dígitos
      const cleanCEP = processedValue.replace(/\D/g, '');
      if (cleanCEP.length === 8 && cleanCEP !== lastFetchedCEP && !isLoadingCEP) {
        setTimeout(() => {
          fetchCEP(processedValue);
        }, 500);
      }
      return;
    }

    if (field === 'cpf') {
      processedValue = formatCPF(value);
    } else if (field === 'phone') {
      processedValue = formatPhone(value);
    }

    setFormData((prev) => ({ ...prev, [field]: processedValue }));

    // Limpar erro do campo quando começar a digitar
    if (errors[field]) {
      setErrors((prev) => {
        const newErrors = { ...prev };
        delete newErrors[field];
        return newErrors;
      });
    }
  };

  const validateForm = (): boolean => {
    const newErrors: Record<string, string> = {};

    // Validações básicas
    const emailValidation = validateEmail(formData.email);
    if (!emailValidation.isValid) {
      newErrors.email = emailValidation.error || 'Email inválido';
    }

    const passwordValidation = validateStrongPassword(formData.password);
    if (!passwordValidation.isValid) {
      newErrors.password = passwordValidation.error || 'Senha inválida';
    }

    const confirmPasswordValidation = validatePasswordConfirmation(
      formData.password,
      formData.confirmPassword
    );
    if (!confirmPasswordValidation.isValid) {
      newErrors.confirmPassword = confirmPasswordValidation.error || 'Senhas não coincidem';
    }

    const firstNameValidation = validateName(formData.firstName, 'Nome');
    if (!firstNameValidation.isValid) {
      newErrors.firstName = firstNameValidation.error || 'Nome inválido';
    }

    const lastNameValidation = validateName(formData.lastName, 'Sobrenome');
    if (!lastNameValidation.isValid) {
      newErrors.lastName = lastNameValidation.error || 'Sobrenome inválido';
    }

    const phoneValidation = validatePhone(formData.phone);
    if (!phoneValidation.isValid) {
      newErrors.phone = phoneValidation.error || 'Telefone inválido';
    }

    // CPF
    const cleanCPF = formData.cpf.replace(/\D/g, '');
    if (cleanCPF.length !== 11) {
      newErrors.cpf = 'CPF deve ter 11 dígitos';
    }

    // Data de nascimento
    if (!formData.birthDate) {
      newErrors.birthDate = 'Data de nascimento é obrigatória';
    } else {
      const birthDate = new Date(formData.birthDate);
      const today = new Date();
      const age = today.getFullYear() - birthDate.getFullYear();
      if (age < 18) {
        newErrors.birthDate = 'Você deve ter pelo menos 18 anos';
      }
    }

    // Endereço
    const cepValidation = validateCEP(formData.cep);
    if (!cepValidation.isValid) {
      newErrors.cep = cepValidation.error || 'CEP inválido';
    }

    if (!formData.address || formData.address.trim().length < 3) {
      newErrors.address = 'Endereço é obrigatório';
    }

    if (!formData.number || formData.number.trim().length === 0) {
      newErrors.number = 'Número é obrigatório';
    }

    if (!formData.city || formData.city.trim().length < 2) {
      newErrors.city = 'Cidade é obrigatória';
    }

    if (!formData.state || formData.state.length !== 2) {
      newErrors.state = 'Estado é obrigatório';
    }

    // Validação de termos de uso
    if (!formData.acceptedTerms) {
      newErrors.acceptedTerms = 'Você deve aceitar os termos de uso para continuar';
    }

    // Validação de política de privacidade
    if (!formData.acceptedPrivacy) {
      newErrors.acceptedPrivacy = 'Você deve aceitar a política de privacidade para continuar';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateForm()) {
      return;
    }

    setLoading(true);
    setErrors({});

    try {
      const cleanCPF = formData.cpf.replace(/\D/g, '');
      const cleanPhone = formData.phone.replace(/\D/g, '');
      const cleanCEP = formData.cep.replace(/\D/g, '');

      // Usar a nova função safeCreateUserClient que segue o fluxo do vendedor
      const signupData: UserSignupData = {
        email: formData.email,
        password: formData.password,
        firstName: formData.firstName,
        lastName: formData.lastName,
        birthDate: formData.birthDate, // Já está em formato YYYY-MM-DD (input type="date")
        phone: cleanPhone,
        cpf: cleanCPF,
        gender: formData.gender || null,
        instagram_handle: formData.instagram?.trim() || null,
        address: formData.address,
        number: formData.number,
        complement: formData.complement || null,
        city: formData.city,
        state: formData.state,
        cep: cleanCEP,
        isAffiliate: isAffiliate || false,
        referralCode: formData.referralCode || undefined,
      };

      const result = await safeCreateUserClient(signupData);

      if (!result.success) {
        setErrors({ general: result.error || 'Erro ao criar conta. Tente novamente.' });
        onError?.(result.error || 'Erro ao criar conta. Tente novamente.');
        return;
      }

      // Salvar email para página de verificação
      localStorage.setItem(USER_VERIFY_EMAIL_KEY, formData.email);

      // Sucesso - redirecionar para verificação de email
      onSuccess?.();
    } catch (error: any) {
      const errorMessage = error.message || 'Erro ao criar conta. Tente novamente.';
      setErrors({ general: errorMessage });
      onError?.(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className={s['user-signup-form']}>
      {errors.general && (
        <div className={s['general-error']}>{errors.general}</div>
      )}

      {/* Card 1: Dados Pessoais */}
      <div className={s['section-card']}>
        <h3 className={s['section-title']}>Dados Pessoais</h3>

        {/* Row 1: Nome | Sobrenome */}
        <div className={`${s['form-row']} ${s['cols-2']}`}>
          <div className="form-group">
            <label htmlFor="firstName" className={s['form-label']}>Nome <span className="required">*</span></label>
            <input
              type="text"
              id="firstName"
              value={formData.firstName}
              onChange={(e) => handleInputChange('firstName', e.target.value)}
              className={`${s['form-input']} ${errors.firstName ? s['form-input-error'] : ''}`}
              placeholder="Seu nome"
              required
            />
            {errors.firstName && <span className="error-message">{errors.firstName}</span>}
          </div>

          <div className="form-group">
            <label htmlFor="lastName" className={s['form-label']}>Sobrenome <span className="required">*</span></label>
            <input
              type="text"
              id="lastName"
              value={formData.lastName}
              onChange={(e) => handleInputChange('lastName', e.target.value)}
              className={`${s['form-input']} ${errors.lastName ? s['form-input-error'] : ''}`}
              placeholder="Seu sobrenome"
              required
            />
            {errors.lastName && <span className="error-message">{errors.lastName}</span>}
          </div>
        </div>

        {/* Row 2: Email */}
        <div className={`${s['form-row']} ${s['cols-1']}`}>
          <div className="form-group">
            <label htmlFor="email" className={s['form-label']}>Email <span className="required">*</span></label>
            <input
              type="email"
              id="email"
              value={formData.email}
              onChange={(e) => handleInputChange('email', e.target.value)}
              className={`${s['form-input']} ${errors.email ? s['form-input-error'] : ''}`}
              placeholder="seu@email.com"
              required
            />
            {errors.email && <span className="error-message">{errors.email}</span>}
          </div>
        </div>

        {/* Row 3: Senha */}
        <div className={`${s['form-row']} ${s['cols-1']}`}>
          <div className="form-group">
            <label htmlFor="password" className={s['form-label']}>Senha <span className="required">*</span></label>
            <input
              type="password"
              id="password"
              value={formData.password}
              onChange={(e) => handleInputChange('password', e.target.value)}
              className={`${s['form-input']} ${errors.password ? s['form-input-error'] : ''}`}
              placeholder="Sua senha"
              required
            />
            {errors.password && <span className="error-message">{errors.password}</span>}
            <PasswordStrengthIndicator password={formData.password} />
          </div>
        </div>

        {/* Row 4: Confirmar Senha */}
        <div className={`${s['form-row']} ${s['cols-1']}`}>
          <div className="form-group">
            <label htmlFor="confirmPassword" className={s['form-label']}>Confirmar Senha <span className="required">*</span></label>
            <input
              type="password"
              id="confirmPassword"
              value={formData.confirmPassword}
              onChange={(e) => handleInputChange('confirmPassword', e.target.value)}
              className={`${s['form-input']} ${errors.confirmPassword ? s['form-input-error'] : ''}`}
              placeholder="Confirme sua senha"
              required
            />
            {errors.confirmPassword && <span className="error-message">{errors.confirmPassword}</span>}
          </div>
        </div>

        {/* Row 5: Telefone | CPF */}
        <div className={`${s['form-row']} ${s['cols-2']}`}>
          <div className="form-group">
            <label htmlFor="phone" className={s['form-label']}>Telefone <span className="required">*</span></label>
            <input
              type="tel"
              id="phone"
              value={formData.phone}
              onChange={(e) => handleInputChange('phone', e.target.value)}
              className={`${s['form-input']} ${errors.phone ? s['form-input-error'] : ''}`}
              placeholder="(00) 00000-0000"
              required
            />
            {errors.phone && <span className="error-message">{errors.phone}</span>}
          </div>

          <div className="form-group">
            <label htmlFor="cpf" className={s['form-label']}>CPF <span className="required">*</span></label>
            <input
              type="text"
              id="cpf"
              value={formData.cpf}
              onChange={(e) => handleInputChange('cpf', e.target.value)}
              className={`${s['form-input']} ${errors.cpf ? s['form-input-error'] : ''}`}
              placeholder="000.000.000-00"
              maxLength={14}
              required
            />
            {errors.cpf && <span className="error-message">{errors.cpf}</span>}
          </div>
        </div>

        {/* Row 6: Data de Nascimento | Gênero */}
        <div className={`${s['form-row']} ${s['cols-2']}`}>
          <div className="form-group">
            <label htmlFor="birthDate" className={s['form-label']}>Data de Nascimento <span className="required">*</span></label>
            <input
              type="date"
              id="birthDate"
              value={formData.birthDate}
              onChange={(e) => handleInputChange('birthDate', e.target.value)}
              className={`${s['form-input']} ${errors.birthDate ? s['form-input-error'] : ''}`}
              required
            />
            {errors.birthDate && <span className="error-message">{errors.birthDate}</span>}
          </div>

          <div className="form-group">
            <label htmlFor="gender" className={s['form-label']}>Gênero</label>
            <select
              id="gender"
              value={formData.gender}
              onChange={(e) => handleInputChange('gender', e.target.value)}
              className={s['form-input']}
            >
              <option value="">Selecione</option>
              <option value="MASCULINO">Masculino</option>
              <option value="FEMININO">Feminino</option>
              <option value="PREFIRO_NAO_INFORMAR">Prefiro não informar</option>
            </select>
          </div>
        </div>

        {/* Row 7: Instagram */}
        <div className={`${s['form-row']} ${s['cols-1']}`}>
          <div className="form-group">
            <label htmlFor="instagram" className={s['form-label']}>
              Instagram <span className={s['optional']}>Opcional</span>
            </label>
            <input
              type="text"
              id="instagram"
              value={formData.instagram || ''}
              onChange={(e) => handleInputChange('instagram', e.target.value)}
              className={s['form-input']}
              placeholder="@seuusuario"
            />
          </div>
        </div>
      </div>

      {/* Card 2: Endereço */}
      <div className={s['section-card']}>
        <h3 className={s['section-title']}>Endereço</h3>

        {/* Row 1: CEP */}
        <div className={`${s['form-row']} ${s['cols-1']}`}>
          <div className="form-group">
            <label htmlFor="cep" className={s['form-label']}>CEP <span className="required">*</span></label>
            <input
              type="text"
              id="cep"
              value={formData.cep}
              onChange={(e) => handleInputChange('cep', e.target.value)}
              onPaste={(e) => {
                const pasted = (e.clipboardData?.getData('text') || '').replace(/\D/g, '').substring(0, 8);
                const formatted = pasted.length <= 5 ? pasted : `${pasted.slice(0, 5)}-${pasted.slice(5, 8)}`;
                e.preventDefault();
                handleInputChange('cep', formatted);
              }}
              className={`${s['form-input']} ${errors.cep ? s['form-input-error'] : ''}`}
              placeholder="00000-000"
              maxLength={9}
              required
            />
            {isLoadingCEP && <span className={s['loading-indicator']}>Buscando...</span>}
            {errors.cep && <span className="error-message">{errors.cep}</span>}
          </div>
        </div>

        {/* Row 2: Endereço */}
        <div className={`${s['form-row']} ${s['cols-1']}`}>
          <div className="form-group">
            <label htmlFor="address" className={s['form-label']}>Endereço <span className="required">*</span></label>
            <input
              type="text"
              id="address"
              value={formData.address}
              onChange={(e) => handleInputChange('address', e.target.value)}
              className={`${s['form-input']} ${errors.address ? s['form-input-error'] : ''}`}
              placeholder="Rua, Avenida, etc."
              required
            />
            {errors.address && <span className="error-message">{errors.address}</span>}
          </div>
        </div>

        {/* Row 3: Número | Complemento */}
        <div className={`${s['form-row']} ${s['cols-2']}`}>
          <div className="form-group">
            <label htmlFor="number" className={s['form-label']}>Número <span className="required">*</span></label>
            <input
              type="text"
              id="number"
              value={formData.number}
              onChange={(e) => handleInputChange('number', e.target.value)}
              className={`${s['form-input']} ${errors.number ? s['form-input-error'] : ''}`}
              placeholder="123"
              required
            />
            {errors.number && <span className="error-message">{errors.number}</span>}
          </div>

          <div className="form-group">
            <label htmlFor="complement" className={s['form-label']}>Complemento</label>
            <input
              type="text"
              id="complement"
              value={formData.complement}
              onChange={(e) => handleInputChange('complement', e.target.value)}
              className={s['form-input']}
              placeholder="Apto, Bloco"
            />
          </div>
        </div>

        {/* Row 4: Cidade | Estado */}
        <div className={`${s['form-row']} ${s['cols-2']}`}>
          <div className="form-group">
            <label htmlFor="city" className={s['form-label']}>Cidade <span className="required">*</span></label>
            <input
              type="text"
              id="city"
              value={formData.city}
              onChange={(e) => handleInputChange('city', e.target.value)}
              className={`${s['form-input']} ${errors.city ? s['form-input-error'] : ''}`}
              placeholder="Sua cidade"
              required
            />
            {errors.city && <span className="error-message">{errors.city}</span>}
          </div>

          <div className="form-group">
            <label htmlFor="state" className={s['form-label']}>Estado <span className="required">*</span></label>
            <input
              type="text"
              id="state"
              value={formData.state}
              onChange={(e) => handleInputChange('state', e.target.value.toUpperCase())}
              className={`${s['form-input']} ${errors.state ? s['form-input-error'] : ''}`}
              placeholder="SP"
              maxLength={2}
              required
            />
            {errors.state && <span className="error-message">{errors.state}</span>}
          </div>
        </div>
      </div>

      {/* Código de indicação */}
      <div className={s['section-card']}>
        <div className={`${s['form-row']} ${s['cols-1']}`}>
          <div className="form-group">
            <label htmlFor="referralCode" className={s['form-label']}>
              Código de indicação <span className={s['optional']}>Opcional</span>
            </label>
            <input
              type="text"
              id="referralCode"
              className={s['form-input']}
              placeholder="Ex: JOAO1234"
              value={formData.referralCode}
              onChange={(e) => handleInputChange('referralCode', e.target.value.toUpperCase())}
            />
          </div>
        </div>
      </div>

      {/* Terms + Privacy checkboxes (outside cards) */}
      <div className={s['terms-section']}>
        {/* Checkbox de Termos de Uso - OBRIGATÓRIO */}
        <div className={s['terms-checkbox-group']}>
          <input
            type="checkbox"
            id="acceptedTerms"
            checked={formData.acceptedTerms}
            onChange={(e) => {
              handleInputChange('acceptedTerms', e.target.checked);
            }}
            style={{
              accentColor: errors.acceptedTerms ? '#ef4444' : '#e6a57e'
            }}
            required
          />
          <span
            className={s['terms-text']}
            onClick={() => handleInputChange('acceptedTerms', !formData.acceptedTerms)}
          >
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
              Termos de Uso do Consumidor
            </button>
            {' '}<span className="required">*</span>
          </span>
          {errors.acceptedTerms && (
            <span className="error-message">{errors.acceptedTerms}</span>
          )}
        </div>

        {/* Checkbox de Política de Privacidade - OBRIGATÓRIO */}
        <div className={s['terms-checkbox-group']}>
          <input
            type="checkbox"
            id="acceptedPrivacy"
            checked={formData.acceptedPrivacy}
            onChange={(e) => {
              handleInputChange('acceptedPrivacy', e.target.checked);
            }}
            style={{
              accentColor: errors.acceptedPrivacy ? '#ef4444' : '#e6a57e'
            }}
            required
          />
          <span
            className={s['terms-text']}
            onClick={() => handleInputChange('acceptedPrivacy', !formData.acceptedPrivacy)}
          >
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

      <button type="submit" disabled={loading} className={`${s['btn-primary']}${loading ? ` ${s['btn-primary--loading']}` : ''}`} data-cta-id="auth-signup-submit">
        {loading ? <><span className={s['btn-spinner']} />Criando conta...</> : 'Criar Conta'}
      </button>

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
                Termos de Uso do Consumidor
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
            <div className="modal-body" style={{
              padding: '1.5rem',
              overflowY: 'auto',
              flex: 1
            }}>
              <pre style={{
                whiteSpace: 'pre-wrap',
                fontFamily: 'inherit',
                fontSize: '0.875rem',
                lineHeight: '1.6',
                color: '#374151',
                margin: 0
              }}>
                {termsContent || 'Carregando termos de uso...'}
              </pre>
            </div>
            <div className="modal-footer" style={{
              padding: '1rem 1.5rem',
              borderTop: '1px solid #e5e7eb',
              display: 'flex',
              justifyContent: 'flex-end',
              gap: '0.75rem'
            }}>
              <button
                type="button"
                onClick={() => {
                  setShowTermsModal(false);
                  handleInputChange('acceptedTerms', true);
                  if (errors.acceptedTerms) {
                    setErrors((prev) => {
                      const newErrors = { ...prev };
                      delete newErrors.acceptedTerms;
                      return newErrors;
                    });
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
                onClick={() => setShowTermsModal(false)}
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
            <div className="modal-header" style={{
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
            <div className="modal-body" style={{
              padding: '1.5rem',
              overflowY: 'auto',
              flex: 1
            }}>
              <pre style={{
                whiteSpace: 'pre-wrap',
                fontFamily: 'inherit',
                fontSize: '0.875rem',
                lineHeight: '1.6',
                color: '#374151',
                margin: 0
              }}>
                {privacyContent || 'Carregando política de privacidade...'}
              </pre>
            </div>
            <div className="modal-footer" style={{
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
                  handleInputChange('acceptedPrivacy', true);
                  if (errors.acceptedPrivacy) {
                    setErrors((prev) => {
                      const newErrors = { ...prev };
                      delete newErrors.acceptedPrivacy;
                      return newErrors;
                    });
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
    </form>
  );
};

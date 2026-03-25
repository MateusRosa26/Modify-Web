import React, { useState, useEffect } from 'react';
import { safeCreateUser } from '@utils/auth/safe-signup';
import type { SignupData } from '@utils/auth/signup-validation';
import {
  validateEmail,
  validateStrongPassword,
  validatePasswordConfirmation,
  validateFullName,
  validatePhone,
  validateCPF,
  validateCNPJCPF
} from '@utils/validation';
import s from './SellerSignupForm.module.css';

interface SellerSignupFormProps {
  onSuccess?: () => void;
  onError?: (error: string) => void;
}

interface FormData {
  fullName: string; // Razão Social
  email: string;
  password: string;
  confirmPassword: string;
  phone: string;
  birthDate: string;
  cpfResponsavel: string; // CPF do responsável legal (obrigatório)
  tipoVendedor: 'PESSOA_JURIDICA';
  cnpj: string;
  nomeFantasia?: string;
  inscricao_estadual_municipal?: string;
  endereco: string;
  numero: string;
  complemento?: string;
  cep?: string;
  acceptedTerms: boolean;
  acceptedPrivacy: boolean;
}

export const SellerSignupForm: React.FC<SellerSignupFormProps> = ({ onSuccess, onError }) => {
  const [formData, setFormData] = useState<FormData>({
    fullName: '', // Razão Social
    email: '',
    password: '',
    confirmPassword: '',
    phone: '',
    birthDate: '',
    cpfResponsavel: '',
    tipoVendedor: 'PESSOA_JURIDICA',
    cnpj: '',
    nomeFantasia: '',
    inscricao_estadual_municipal: '',
    endereco: '',
    numero: '',
    complemento: '',
    cep: '',
    acceptedTerms: false,
    acceptedPrivacy: false
  });
  
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [currentStep, setCurrentStep] = useState(1);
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

  const validateStep = (step: number) => {
    const newErrors: Record<string, string> = {};
    
    if (step === 1) {
      const nameValidation = validateFullName(formData.fullName);
      if (!nameValidation.isValid) {
        newErrors.fullName = nameValidation.error || 'Nome inválido';
      }
      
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
        newErrors.confirmPassword = confirmPasswordValidation.error || 'Confirmação inválida';
      }
    }
    
    if (step === 2) {
      const phoneValidation = validatePhone(formData.phone);
      if (!phoneValidation.isValid) {
        newErrors.phone = phoneValidation.error || 'Telefone inválido';
      }
      
      if (!formData.birthDate) {
        newErrors.birthDate = 'Data de nascimento é obrigatória';
      }
      
      // Validação para Pessoa Jurídica (CNPJ)
      if (!formData.cnpj) {
        newErrors.cnpj = 'CNPJ é obrigatório';
      } else {
        const cnpjValidation = validateCNPJCPF(formData.cnpj);
        if (!cnpjValidation.isValid) {
          newErrors.cnpj = cnpjValidation.error || 'CNPJ inválido';
        }
      }
      
      if (!formData.fullName) {
        newErrors.fullName = 'Razão social é obrigatória';
      }

      // Validar CPF do responsável legal
      if (!formData.cpfResponsavel) {
        newErrors.cpfResponsavel = 'CPF do Responsável é obrigatório';
      } else {
        const cpfResponsavelValidation = validateCPF(formData.cpfResponsavel);
        if (!cpfResponsavelValidation.isValid) {
          newErrors.cpfResponsavel = cpfResponsavelValidation.error || 'CPF do responsável inválido';
        }
      }

      if (!formData.acceptedTerms) {
        newErrors.acceptedTerms = 'Você deve aceitar os termos de uso para continuar';
      }

      if (!formData.acceptedPrivacy) {
        newErrors.acceptedPrivacy = 'Você deve aceitar a política de privacidade para continuar';
      }

      // Validar endereço (obrigatório)
      if (!formData.endereco || formData.endereco.trim() === '') {
        newErrors.endereco = 'Endereço é obrigatório';
      }

      // Validar número (obrigatório)
      if (!formData.numero || formData.numero.trim() === '') {
        newErrors.numero = 'Número é obrigatório';
      }
    }
    
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleNext = () => {
    if (validateStep(currentStep)) {
      setCurrentStep(2);
    }
  };

  const handleBack = () => {
    setCurrentStep(1);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!validateStep(2)) {
      return;
    }
    
    setLoading(true);
    setErrors({});
    
    try {
      // Converter data de nascimento de YYYY-MM-DD (input type="date") para DD/MM/YYYY
      let birthDateFormatted = formData.birthDate;
      if (formData.birthDate && formData.birthDate.includes('-')) {
        const [year, month, day] = formData.birthDate.split('-');
        birthDateFormatted = `${day}/${month}/${year}`;
      }
      
      // Preparar dados no formato SignupData para safeCreateUser
      // IMPORTANTE: O CPF do responsável legal é obrigatório
      if (!formData.cpfResponsavel || formData.cpfResponsavel.trim() === '') {
        setErrors({ cpfResponsavel: "CPF do Responsável é obrigatório" });
        return;
      }

      // Concatenar endereço completo: endereço + número + complemento (se houver)
      const enderecoCompleto = [
        formData.endereco?.trim(),
        formData.numero?.trim(),
        formData.complemento?.trim()
      ]
        .filter(Boolean)
        .join(', ');

      const signupData: SignupData = {
        email: formData.email,
        password: formData.password,
        fullName: formData.fullName,
        phone: formData.phone,
        birthDate: birthDateFormatted, // Formato esperado: DD/MM/YYYY
        // Sempre Pessoa Jurídica - usa o CPF do responsável legal (obrigatório)
        cpf: formData.cpfResponsavel,
        cnpj: formData.cnpj,
        endereco_completo: enderecoCompleto,
        cep: formData.cep || '',
        cidade: '', // Não coletado no formulário atual
        estado: '', // Não coletado no formulário atual
        instagram: '', // Não coletado no formulário atual
        nomeFantasia: formData.nomeFantasia,
        inscricao_estadual_municipal: formData.inscricao_estadual_municipal || undefined,
        tipoVendedor: 'PESSOA_JURIDICA',
      };
      
      // Usar safeCreateUser que envia email de verificação corretamente
      const result = await safeCreateUser(signupData, {
        emailRedirectTo: typeof window !== 'undefined' 
          ? `${window.location.origin}/seller/signup/confirm-email`
          : undefined,
      });
      
      if (!result.success) {
        setErrors({ general: result.error || 'Erro ao criar conta' });
        onError?.(result.error || 'Erro ao criar conta');
      } else {
        // Sucesso - email de verificação foi enviado
        onSuccess?.();
      }
    } catch (error) {
      const errorMessage = error instanceof Error 
        ? error.message 
        : 'Erro inesperado. Tente novamente.';
      setErrors({ general: errorMessage });
      onError?.(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const handleInputChange = (field: keyof FormData, value: string | boolean) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    
    // Limpar erro do campo quando usuário começar a digitar
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: '' }));
    }
  };

  // Função para renderizar markdown simples (converte quebras de linha e formatação básica)
  const renderTermsContent = (text: string) => {
    return text.split('\n').map((line, index) => {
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
    });
  };

  return (
    <form onSubmit={handleSubmit} className={s['seller-signup-form']}>
      <div className={s['form-progress']}>
        <div className={`${s.step} ${currentStep >= 1 ? s.active : ''}`}>1</div>
        <div className={`${s.step} ${currentStep >= 2 ? s.active : ''}`}>2</div>
      </div>
      
      {currentStep === 1 && (
        <div className={s['form-step']}>
          <h3>Dados Pessoais</h3>
          
          <div className="form-group">
            <label htmlFor="fullName">Nome Completo</label>
            <input
              type="text"
              id="fullName"
              value={formData.fullName}
              onChange={(e) => handleInputChange('fullName', e.target.value)}
              className={errors.fullName ? 'error' : ''}
              placeholder="Seu nome completo"
              required
            />
            {errors.fullName && <span className="error-message">{errors.fullName}</span>}
          </div>
          
          <div className="form-group">
            <label htmlFor="email">Email</label>
            <input
              type="email"
              id="email"
              value={formData.email}
              onChange={(e) => handleInputChange('email', e.target.value)}
              className={errors.email ? 'error' : ''}
              placeholder="seu@email.com"
              required
            />
            {errors.email && <span className="error-message">{errors.email}</span>}
          </div>
          
          <div className="form-group">
            <label htmlFor="password">Senha</label>
            <input
              type="password"
              id="password"
              value={formData.password}
              onChange={(e) => handleInputChange('password', e.target.value)}
              className={errors.password ? 'error' : ''}
              placeholder="Mínimo 8 caracteres"
              required
            />
            {errors.password && <span className="error-message">{errors.password}</span>}
          </div>
          
          <div className="form-group">
            <label htmlFor="confirmPassword">Confirmar Senha</label>
            <input
              type="password"
              id="confirmPassword"
              value={formData.confirmPassword}
              onChange={(e) => handleInputChange('confirmPassword', e.target.value)}
              className={errors.confirmPassword ? 'error' : ''}
              placeholder="Confirme sua senha"
              required
            />
            {errors.confirmPassword && <span className="error-message">{errors.confirmPassword}</span>}
          </div>
          
          <button type="button" onClick={handleNext} className={s['next-button']}>
            Próximo
          </button>
        </div>
      )}
      
      {currentStep === 2 && (
        <div className={s['form-step']}>
          <h3>Dados de Vendedor</h3>
          
          <div className="form-group">
            <label htmlFor="phone">Telefone</label>
            <input
              type="tel"
              id="phone"
              value={formData.phone}
              onChange={(e) => handleInputChange('phone', e.target.value)}
              className={errors.phone ? 'error' : ''}
              placeholder="(11) 99999-9999"
              required
            />
            {errors.phone && <span className="error-message">{errors.phone}</span>}
          </div>
          
          <div className="form-group">
            <label htmlFor="birthDate">Data de Nascimento</label>
            <input
              type="date"
              id="birthDate"
              value={formData.birthDate}
              onChange={(e) => handleInputChange('birthDate', e.target.value)}
              className={errors.birthDate ? 'error' : ''}
              required
            />
            {errors.birthDate && <span className="error-message">{errors.birthDate}</span>}
          </div>
          
          <div className="form-group">
            <label htmlFor="fullName">Razão Social</label>
            <input
              type="text"
              id="fullName"
              value={formData.fullName}
              onChange={(e) => handleInputChange('fullName', e.target.value)}
              className={errors.fullName ? 'error' : ''}
              placeholder="Razão social da empresa"
              required
            />
            {errors.fullName && <span className="error-message">{errors.fullName}</span>}
          </div>

          <div className="form-group">
            <label htmlFor="cnpj">CNPJ</label>
            <input
              type="text"
              id="cnpj"
              value={formData.cnpj}
              onChange={(e) => handleInputChange('cnpj', e.target.value)}
              className={errors.cnpj ? 'error' : ''}
              placeholder="00.000.000/0000-00"
              required
            />
            {errors.cnpj && <span className="error-message">{errors.cnpj}</span>}
          </div>

          <div className="form-group">
            <label htmlFor="cpfResponsavel">CPF do Responsável</label>
            <input
              type="text"
              id="cpfResponsavel"
              value={formData.cpfResponsavel}
              onChange={(e) => handleInputChange('cpfResponsavel', e.target.value)}
              className={errors.cpfResponsavel ? 'error' : ''}
              placeholder="000.000.000-00"
              required
            />
            {errors.cpfResponsavel && <span className="error-message">{errors.cpfResponsavel}</span>}
          </div>

          <div className="form-group">
            <label htmlFor="inscricao_estadual_municipal">Inscrição Estadual <span style={{ color: '#666', fontWeight: 'normal' }}>(Opcional)</span></label>
            <input
              type="text"
              id="inscricao_estadual_municipal"
              value={formData.inscricao_estadual_municipal || ''}
              onChange={(e) => handleInputChange('inscricao_estadual_municipal', e.target.value)}
              className={errors.inscricao_estadual_municipal ? 'error' : ''}
              placeholder="Inscrição estadual (opcional)"
            />
            {errors.inscricao_estadual_municipal && <span className="error-message">{errors.inscricao_estadual_municipal}</span>}
          </div>

          <div className="form-group">
            <label htmlFor="cep">CEP</label>
            <input
              type="text"
              id="cep"
              value={formData.cep || ''}
              onChange={(e) => handleInputChange('cep', e.target.value)}
              onPaste={(e) => {
                const pasted = (e.clipboardData?.getData('text') || '').replace(/\D/g, '').substring(0, 8);
                const formatted = pasted.length <= 5 ? pasted : `${pasted.slice(0, 5)}-${pasted.slice(5, 8)}`;
                e.preventDefault();
                handleInputChange('cep', formatted);
              }}
              className={errors.cep ? 'error' : ''}
              placeholder="00000-000"
            />
            {errors.cep && <span className="error-message">{errors.cep}</span>}
          </div>

          <div className="form-group">
            <label htmlFor="endereco">Endereço <span style={{ color: '#ef4444' }}>*</span></label>
            <input
              type="text"
              id="endereco"
              value={formData.endereco}
              onChange={(e) => handleInputChange('endereco', e.target.value)}
              className={errors.endereco ? 'error' : ''}
              placeholder="Rua, Avenida, etc."
              required
            />
            {errors.endereco && <span className="error-message">{errors.endereco}</span>}
          </div>

          <div className="form-group">
            <label htmlFor="numero">Número <span style={{ color: '#ef4444' }}>*</span></label>
            <input
              type="text"
              id="numero"
              value={formData.numero}
              onChange={(e) => handleInputChange('numero', e.target.value)}
              className={errors.numero ? 'error' : ''}
              placeholder="123"
              required
            />
            {errors.numero && <span className="error-message">{errors.numero}</span>}
          </div>

          <div className="form-group">
            <label htmlFor="complemento">Complemento</label>
            <input
              type="text"
              id="complemento"
              value={formData.complemento || ''}
              onChange={(e) => handleInputChange('complemento', e.target.value)}
              className={errors.complemento ? 'error' : ''}
              placeholder="Apto, Bloco, etc. (opcional)"
            />
            {errors.complemento && <span className="error-message">{errors.complemento}</span>}
          </div>
          
          <div className="terms-checkbox-group">
            <input
              type="checkbox"
              checked={formData.acceptedTerms}
              onChange={(e) => handleInputChange('acceptedTerms', e.target.checked)}
              style={{ 
                accentColor: errors.acceptedTerms ? '#ef4444' : '#e6a57e'
              }}
              required
            />
            <span className="terms-text" onClick={() => handleInputChange('acceptedTerms', !formData.acceptedTerms)}>
              Eu aceito os{' '}
              <button
                type="button"
                className="terms-link"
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

          {/* Checkbox de Política de Privacidade - OBRIGATÓRIO */}
          <div className="terms-checkbox-group">
            <input
              type="checkbox"
              checked={formData.acceptedPrivacy}
              onChange={(e) => handleInputChange('acceptedPrivacy', e.target.checked)}
              style={{ 
                accentColor: errors.acceptedPrivacy ? '#ef4444' : '#e6a57e'
              }}
              required
            />
            <span className="terms-text" onClick={() => handleInputChange('acceptedPrivacy', !formData.acceptedPrivacy)}>
              Eu aceito a{' '}
              <button
                type="button"
                className="terms-link"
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
          
          <div className="form-actions">
            <button type="button" onClick={handleBack} className={s['back-button']}>
              Voltar
            </button>
            <button
              type="submit"
              disabled={loading}
              className={s['submit-button']}
            >
              {loading ? 'Criando conta...' : 'Criar Conta'}
            </button>
          </div>
        </div>
      )}
      
      {errors.general && (
        <div className={s['general-error']}>
          {errors.general}
        </div>
      )}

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
                fontSize: '14px'
              }}>
                {renderTermsContent(termsContent)}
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
                  handleInputChange('acceptedTerms', true);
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

import React, { useState, useEffect } from 'react';
import { safeCreateUser } from '../utils/auth/safe-signup';
import type { SignupData } from '../utils/auth/signup-validation';
import { 
  validateEmail, 
  validateStrongPassword, 
  validatePasswordConfirmation,
  validateFullName,
  validatePhone,
  validateCPF,
  validateCNPJCPF
} from '../utils/validation';

interface SellerSignupFormProps {
  onSuccess?: () => void;
  onError?: (error: string) => void;
}

interface FormData {
  fullName: string;
  email: string;
  password: string;
  confirmPassword: string;
  phone: string;
  birthDate: string;
  cpf: string;
  tipoVendedor: 'PESSOA_FISICA' | 'PESSOA_JURIDICA';
  cnpj?: string;
  razaoSocial?: string;
  enderecoCompleto?: string;
  cep?: string;
  acceptedTerms: boolean;
}

export const SellerSignupForm: React.FC<SellerSignupFormProps> = ({ onSuccess, onError }) => {
  const [formData, setFormData] = useState<FormData>({
    fullName: '',
    email: '',
    password: '',
    confirmPassword: '',
    phone: '',
    birthDate: '',
    cpf: '',
    tipoVendedor: 'PESSOA_FISICA',
    cnpj: '',
    razaoSocial: '',
    enderecoCompleto: '',
    cep: '',
    acceptedTerms: false
  });
  
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [currentStep, setCurrentStep] = useState(1);
  const [showTermsModal, setShowTermsModal] = useState(false);
  const [termsContent, setTermsContent] = useState<string>('');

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
      
      if (formData.tipoVendedor === 'PESSOA_FISICA') {
        const cpfValidation = validateCPF(formData.cpf);
        if (!cpfValidation.isValid) {
          newErrors.cpf = cpfValidation.error || 'CPF inválido';
        }
      } else {
        if (!formData.cnpj) {
          newErrors.cnpj = 'CNPJ é obrigatório para pessoa jurídica';
        } else {
          const cnpjValidation = validateCNPJCPF(formData.cnpj);
          if (!cnpjValidation.isValid) {
            newErrors.cnpj = cnpjValidation.error || 'CNPJ inválido';
          }
        }
        
        if (!formData.razaoSocial) {
          newErrors.razaoSocial = 'Razão social é obrigatória';
        }
      }

      if (!formData.acceptedTerms) {
        newErrors.acceptedTerms = 'Você deve aceitar os termos de uso para continuar';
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
      const signupData: SignupData = {
        email: formData.email,
        password: formData.password,
        fullName: formData.fullName,
        phone: formData.phone,
        birthDate: birthDateFormatted, // Formato esperado: DD/MM/YYYY
        cpf: formData.tipoVendedor === 'PESSOA_FISICA' ? formData.cpf : undefined,
        cnpj: formData.tipoVendedor === 'PESSOA_JURIDICA' ? formData.cnpj : undefined,
        endereco_completo: formData.enderecoCompleto || '',
        cep: formData.cep || '',
        cidade: '', // Não coletado no formulário atual
        estado: '', // Não coletado no formulário atual
        instagram: '', // Não coletado no formulário atual
        nomeFantasia: formData.tipoVendedor === 'PESSOA_JURIDICA' ? formData.razaoSocial : undefined,
        inscricao_estadual_municipal: undefined, // Não coletado no formulário atual
        tipoVendedor: formData.tipoVendedor,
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
    <form onSubmit={handleSubmit} className="seller-signup-form">
      <div className="form-progress">
        <div className={`step ${currentStep >= 1 ? 'active' : ''}`}>1</div>
        <div className={`step ${currentStep >= 2 ? 'active' : ''}`}>2</div>
      </div>
      
      {currentStep === 1 && (
        <div className="form-step">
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
          
          <button type="button" onClick={handleNext} className="next-button">
            Próximo
          </button>
        </div>
      )}
      
      {currentStep === 2 && (
        <div className="form-step">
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
            <label>Tipo de Vendedor</label>
            <div className="radio-group">
              <label>
                <input
                  type="radio"
                  name="tipoVendedor"
                  value="PESSOA_FISICA"
                  checked={formData.tipoVendedor === 'PESSOA_FISICA'}
                  onChange={(e) => handleInputChange('tipoVendedor', e.target.value as 'PESSOA_FISICA' | 'PESSOA_JURIDICA')}
                />
                Pessoa Física
              </label>
              <label>
                <input
                  type="radio"
                  name="tipoVendedor"
                  value="PESSOA_JURIDICA"
                  checked={formData.tipoVendedor === 'PESSOA_JURIDICA'}
                  onChange={(e) => handleInputChange('tipoVendedor', e.target.value as 'PESSOA_FISICA' | 'PESSOA_JURIDICA')}
                />
                Pessoa Jurídica
              </label>
            </div>
          </div>
          
          {formData.tipoVendedor === 'PESSOA_FISICA' ? (
            <div className="form-group">
              <label htmlFor="cpf">CPF</label>
              <input
                type="text"
                id="cpf"
                value={formData.cpf}
                onChange={(e) => handleInputChange('cpf', e.target.value)}
                className={errors.cpf ? 'error' : ''}
                placeholder="000.000.000-00"
                required
              />
              {errors.cpf && <span className="error-message">{errors.cpf}</span>}
            </div>
          ) : (
            <>
              <div className="form-group">
                <label htmlFor="cnpj">CNPJ</label>
                <input
                  type="text"
                  id="cnpj"
                  value={formData.cnpj || ''}
                  onChange={(e) => handleInputChange('cnpj', e.target.value)}
                  className={errors.cnpj ? 'error' : ''}
                  placeholder="00.000.000/0000-00"
                  required
                />
                {errors.cnpj && <span className="error-message">{errors.cnpj}</span>}
              </div>
              
              <div className="form-group">
                <label htmlFor="razaoSocial">Razão Social</label>
                <input
                  type="text"
                  id="razaoSocial"
                  value={formData.razaoSocial || ''}
                  onChange={(e) => handleInputChange('razaoSocial', e.target.value)}
                  className={errors.razaoSocial ? 'error' : ''}
                  placeholder="Nome da empresa"
                  required
                />
                {errors.razaoSocial && <span className="error-message">{errors.razaoSocial}</span>}
              </div>
            </>
          )}
          
          <div className="form-group">
            <label style={{ display: 'flex', alignItems: 'flex-start', gap: '8px', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={formData.acceptedTerms}
                onChange={(e) => handleInputChange('acceptedTerms', e.target.checked)}
                style={{ marginTop: '4px', cursor: 'pointer' }}
              />
              <span style={{ fontSize: '14px', lineHeight: '1.5' }}>
                Eu aceito os{' '}
                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    setShowTermsModal(true);
                  }}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: '#e6a57e',
                    textDecoration: 'underline',
                    cursor: 'pointer',
                    padding: 0,
                    fontSize: '14px'
                  }}
                >
                  Termos de Uso do Vendedor
                </button>
              </span>
            </label>
            {errors.acceptedTerms && <span className="error-message">{errors.acceptedTerms}</span>}
          </div>
          
          <div className="form-actions">
            <button type="button" onClick={handleBack} className="back-button">
              Voltar
            </button>
            <button 
              type="submit" 
              disabled={loading}
              className="submit-button"
            >
              {loading ? 'Criando conta...' : 'Criar Conta'}
            </button>
          </div>
        </div>
      )}
      
      {errors.general && (
        <div className="error-message general-error">
          {errors.general}
        </div>
      )}

      {/* Modal de Termos de Uso */}
      {showTermsModal && (
        <div 
          className="modal-overlay" 
          onClick={() => setShowTermsModal(false)}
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
            onClick={(e) => e.stopPropagation()}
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
    </form>
  );
};

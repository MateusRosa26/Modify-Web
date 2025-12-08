import React, { useState, useEffect } from 'react';
import { useAuth } from '../hooks/useAuth';
import { supabase } from '../lib/supabase';
import {
  validateEmail,
  validateStrongPassword,
  validatePasswordConfirmation,
  validateName,
  validatePhone,
  validateCEP,
} from '../utils/validation';
import { PasswordStrengthIndicator } from './PasswordStrengthIndicator';
import './UserSignupForm.css';

interface UserSignupFormProps {
  onSuccess?: () => void;
  onError?: (error: string) => void;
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
  // Endereço
  cep: string;
  address: string;
  number: string;
  complement: string;
  city: string;
  state: string;
}

export const UserSignupForm: React.FC<UserSignupFormProps> = ({ onSuccess, onError }) => {
  const { signUp } = useAuth();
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
    cep: '',
    address: '',
    number: '',
    complement: '',
    city: '',
    state: '',
  });

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [isLoadingCEP, setIsLoadingCEP] = useState(false);
  const [lastFetchedCEP, setLastFetchedCEP] = useState<string>('');

  // Formatar CEP
  const formatCEP = (value: string) => {
    const numbers = value.replace(/\D/g, '');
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
    } catch (error) {
      setErrors((prev) => ({ ...prev, cep: 'Erro ao buscar CEP. Tente novamente.' }));
      setLastFetchedCEP('');
    } finally {
      setIsLoadingCEP(false);
    }
  };

  const handleInputChange = (field: keyof FormData, value: string) => {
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
      // 1. Criar usuário no Auth
      const { data: authData, error: authError } = await supabase.auth.signUp({
        email: formData.email,
        password: formData.password,
        options: {
          data: {
            first_name: formData.firstName,
            last_name: formData.lastName,
          },
        },
      });

      if (authError) {
        throw authError;
      }

      if (!authData.user) {
        throw new Error('Usuário não foi criado');
      }

      const userId = authData.user.id;

      // 2. Criar registro na tabela users
      const cleanCPF = formData.cpf.replace(/\D/g, '');
      const cleanPhone = formData.phone.replace(/\D/g, '');
      const cleanCEP = formData.cep.replace(/\D/g, '');

      const { error: userError } = await supabase.from('users').insert([
        {
          id: userId,
          email: formData.email,
          username: formData.email,
          first_name: formData.firstName,
          last_name: formData.lastName,
          user_type: 'CLIENT',
          phone: cleanPhone,
          cpf: cleanCPF,
          birth_date: formData.birthDate,
          gender: formData.gender || null,
          is_verified: false,
          is_email_verified: false,
          is_active: true,
        },
      ]);

      if (userError) {
        // Se falhar, o usuário ficará órfão no auth.users
        // Isso será limpo posteriormente por processos de limpeza
        throw userError;
      }

      // 3. Criar endereço
      const { error: addressError } = await supabase.from('addresses').insert([
        {
          user_id: userId,
          address_type: 'HOME',
          street_address: `${formData.address}, ${formData.number}`,
          address_line_2: formData.complement || null,
          city: formData.city,
          state: formData.state,
          postal_code: cleanCEP,
          country: 'Brasil',
          is_default: true,
          is_active: true,
        },
      ]);

      if (addressError) {
        console.error('Erro ao criar endereço:', addressError);
        // Não falhar o cadastro se o endereço não for criado
      }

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
    <form onSubmit={handleSubmit} className="user-signup-form">
      <h2>Criar Conta</h2>

      {errors.general && (
        <div className="error-message general-error">{errors.general}</div>
      )}

      {/* Dados Pessoais */}
      <div className="form-section">
        <h3>Dados Pessoais</h3>

        <div className="form-row">
          <div className="form-group">
            <label htmlFor="firstName">Nome *</label>
            <input
              type="text"
              id="firstName"
              value={formData.firstName}
              onChange={(e) => handleInputChange('firstName', e.target.value)}
              className={errors.firstName ? 'error' : ''}
              placeholder="Seu nome"
              required
            />
            {errors.firstName && <span className="error-message">{errors.firstName}</span>}
          </div>

          <div className="form-group">
            <label htmlFor="lastName">Sobrenome *</label>
            <input
              type="text"
              id="lastName"
              value={formData.lastName}
              onChange={(e) => handleInputChange('lastName', e.target.value)}
              className={errors.lastName ? 'error' : ''}
              placeholder="Seu sobrenome"
              required
            />
            {errors.lastName && <span className="error-message">{errors.lastName}</span>}
          </div>
        </div>

        <div className="form-group">
          <label htmlFor="email">Email *</label>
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
          <label htmlFor="password">Senha *</label>
          <input
            type="password"
            id="password"
            value={formData.password}
            onChange={(e) => handleInputChange('password', e.target.value)}
            className={errors.password ? 'error' : ''}
            placeholder="Sua senha"
            required
          />
          {errors.password && <span className="error-message">{errors.password}</span>}
          <PasswordStrengthIndicator password={formData.password} />
        </div>

        <div className="form-group">
          <label htmlFor="confirmPassword">Confirmar Senha *</label>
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

        <div className="form-row">
          <div className="form-group">
            <label htmlFor="phone">Telefone *</label>
            <input
              type="tel"
              id="phone"
              value={formData.phone}
              onChange={(e) => handleInputChange('phone', e.target.value)}
              className={errors.phone ? 'error' : ''}
              placeholder="(00) 00000-0000"
              required
            />
            {errors.phone && <span className="error-message">{errors.phone}</span>}
          </div>

          <div className="form-group">
            <label htmlFor="cpf">CPF *</label>
            <input
              type="text"
              id="cpf"
              value={formData.cpf}
              onChange={(e) => handleInputChange('cpf', e.target.value)}
              className={errors.cpf ? 'error' : ''}
              placeholder="000.000.000-00"
              maxLength={14}
              required
            />
            {errors.cpf && <span className="error-message">{errors.cpf}</span>}
          </div>
        </div>

        <div className="form-row">
          <div className="form-group">
            <label htmlFor="birthDate">Data de Nascimento *</label>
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
            <label htmlFor="gender">Gênero</label>
            <select
              id="gender"
              value={formData.gender}
              onChange={(e) => handleInputChange('gender', e.target.value)}
            >
              <option value="">Selecione</option>
              <option value="MASCULINO">Masculino</option>
              <option value="FEMININO">Feminino</option>
              <option value="PREFIRO_NAO_INFORMAR">Prefiro não informar</option>
            </select>
          </div>
        </div>
      </div>

      {/* Endereço */}
      <div className="form-section">
        <h3>Endereço</h3>

        <div className="form-group">
          <label htmlFor="cep">CEP *</label>
          <input
            type="text"
            id="cep"
            value={formData.cep}
            onChange={(e) => handleInputChange('cep', e.target.value)}
            className={errors.cep ? 'error' : ''}
            placeholder="00000-000"
            maxLength={9}
            required
          />
          {isLoadingCEP && <span className="loading-indicator">Buscando...</span>}
          {errors.cep && <span className="error-message">{errors.cep}</span>}
        </div>

        <div className="form-group">
          <label htmlFor="address">Endereço *</label>
          <input
            type="text"
            id="address"
            value={formData.address}
            onChange={(e) => handleInputChange('address', e.target.value)}
            className={errors.address ? 'error' : ''}
            placeholder="Rua, Avenida, etc."
            required
          />
          {errors.address && <span className="error-message">{errors.address}</span>}
        </div>

        <div className="form-row">
          <div className="form-group">
            <label htmlFor="number">Número *</label>
            <input
              type="text"
              id="number"
              value={formData.number}
              onChange={(e) => handleInputChange('number', e.target.value)}
              className={errors.number ? 'error' : ''}
              placeholder="123"
              required
            />
            {errors.number && <span className="error-message">{errors.number}</span>}
          </div>

          <div className="form-group">
            <label htmlFor="complement">Complemento</label>
            <input
              type="text"
              id="complement"
              value={formData.complement}
              onChange={(e) => handleInputChange('complement', e.target.value)}
              placeholder="Apto, Bloco, etc."
            />
          </div>
        </div>

        <div className="form-row">
          <div className="form-group">
            <label htmlFor="city">Cidade *</label>
            <input
              type="text"
              id="city"
              value={formData.city}
              onChange={(e) => handleInputChange('city', e.target.value)}
              className={errors.city ? 'error' : ''}
              placeholder="Sua cidade"
              required
            />
            {errors.city && <span className="error-message">{errors.city}</span>}
          </div>

          <div className="form-group">
            <label htmlFor="state">Estado *</label>
            <input
              type="text"
              id="state"
              value={formData.state}
              onChange={(e) => handleInputChange('state', e.target.value.toUpperCase())}
              className={errors.state ? 'error' : ''}
              placeholder="SP"
              maxLength={2}
              required
            />
            {errors.state && <span className="error-message">{errors.state}</span>}
          </div>
        </div>
      </div>

      <button type="submit" disabled={loading} className="submit-button">
        {loading ? 'Criando conta...' : 'Criar Conta'}
      </button>
    </form>
  );
};


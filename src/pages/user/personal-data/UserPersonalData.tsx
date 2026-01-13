import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useUserPersonalData } from '@hooks/user/use-user-personal-data';
import { useDeleteAccount } from '@hooks/user/use-delete-account';
import { supabase } from '@lib/supabase';
import { FiArrowLeft, FiSave, FiUser, FiLogOut, FiTrash2 } from 'react-icons/fi';
import './UserPersonalData.css';

export const UserPersonalData: React.FC = () => {
  const navigate = useNavigate();
  const { personalData, isLoading, updatePersonalData } = useUserPersonalData();
  const deleteAccount = useDeleteAccount();

  const [formData, setFormData] = useState({
    first_name: '',
    last_name: '',
    email: '',
    phone: '',
    birth_date: '',
    cpf: '',
    gender: '',
    instagram: '',
    marketing_emails: true,
  });

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Carregar dados quando disponíveis
  useEffect(() => {
    if (personalData) {
      // Formatar data de nascimento para o input (YYYY-MM-DD)
      const birthDate = personalData.birth_date
        ? new Date(personalData.birth_date).toISOString().split('T')[0]
        : '';

      // Formatar telefone
      const formattedPhone = formatPhone(personalData.phone || '');

      // Formatar CPF
      const formattedCPF = personalData.cpf ? formatCPF(personalData.cpf) : '';

      // Formatar Instagram
      const formattedInstagram = personalData.instagram_handle 
        ? formatInstagram(personalData.instagram_handle)
        : '';

      setFormData({
        first_name: personalData.first_name || '',
        last_name: personalData.last_name || '',
        email: personalData.email || '',
        phone: formattedPhone,
        birth_date: birthDate,
        cpf: formattedCPF,
        gender: personalData.gender || '',
        instagram: formattedInstagram,
        marketing_emails: personalData.marketing_emails ?? true,
      });
    }
  }, [personalData]);

  // Formatar telefone (XX) XXXXX-XXXX
  const formatPhone = (value: string) => {
    const cleanValue = value.replace(/\D/g, '');
    if (cleanValue.length <= 2) {
      return cleanValue;
    } else if (cleanValue.length <= 7) {
      return `(${cleanValue.substring(0, 2)}) ${cleanValue.substring(2)}`;
    } else {
      return `(${cleanValue.substring(0, 2)}) ${cleanValue.substring(2, 7)}-${cleanValue.substring(7, 11)}`;
    }
  };

  // Formatar CPF
  const formatCPF = (value: string) => {
    const numbers = value.replace(/\D/g, '');
    if (numbers.length <= 3) return numbers;
    if (numbers.length <= 6) return `${numbers.slice(0, 3)}.${numbers.slice(3)}`;
    if (numbers.length <= 9) return `${numbers.slice(0, 3)}.${numbers.slice(3, 6)}.${numbers.slice(6)}`;
    return `${numbers.slice(0, 3)}.${numbers.slice(3, 6)}.${numbers.slice(6, 9)}-${numbers.slice(9, 11)}`;
  };

  // Formatar Instagram
  const formatInstagram = (value: string) => {
    if (!value) return '';
    // Remove @ se já existir no início
    const cleanValue = value.replace(/^@+/, '');
    return cleanValue ? `@${cleanValue}` : '';
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value, type } = e.target;
    const checked = (e.target as HTMLInputElement).checked;

    if (name === 'phone') {
      setFormData(prev => ({
        ...prev,
        [name]: formatPhone(value),
      }));
    } else if (name === 'instagram') {
      setFormData(prev => ({
        ...prev,
        [name]: formatInstagram(value),
      }));
    } else if (type === 'checkbox') {
      setFormData(prev => ({
        ...prev,
        [name]: checked,
      }));
    } else {
      setFormData(prev => ({
        ...prev,
        [name]: value,
      }));
    }

    // Limpar erro do campo
    if (errors[name]) {
      setErrors(prev => {
        const newErrors = { ...prev };
        delete newErrors[name];
        return newErrors;
      });
    }

    // Limpar mensagem
    if (message) {
      setMessage(null);
    }
  };

  const validateForm = (): boolean => {
    const newErrors: Record<string, string> = {};

    if (!formData.first_name.trim()) {
      newErrors.first_name = 'Nome é obrigatório';
    }

    if (!formData.last_name.trim()) {
      newErrors.last_name = 'Sobrenome é obrigatório';
    }

    if (!formData.phone || formData.phone.replace(/\D/g, '').length < 10) {
      newErrors.phone = 'Telefone inválido';
    }

    if (!formData.birth_date) {
      newErrors.birth_date = 'Data de nascimento é obrigatória';
    } else {
      // Validar se a data não é futura
      const birthDate = new Date(formData.birth_date);
      const today = new Date();
      if (birthDate > today) {
        newErrors.birth_date = 'Data de nascimento não pode ser futura';
      }
      // Validar idade mínima (18 anos)
      const age = today.getFullYear() - birthDate.getFullYear();
      const monthDiff = today.getMonth() - birthDate.getMonth();
      if (age < 18 || (age === 18 && monthDiff < 0) || (age === 18 && monthDiff === 0 && today.getDate() < birthDate.getDate())) {
        newErrors.birth_date = 'Você deve ter pelo menos 18 anos';
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateForm()) {
      return;
    }

    try {
      const cleanPhone = formData.phone.replace(/\D/g, '');
      const cleanInstagram = formData.instagram.replace(/^@+/, '').trim() || null;

      await updatePersonalData.mutateAsync({
        first_name: formData.first_name.trim(),
        last_name: formData.last_name.trim(),
        phone: cleanPhone,
        birth_date: formData.birth_date,
        gender: formData.gender || null,
        instagram_handle: cleanInstagram,
        marketing_emails: formData.marketing_emails,
      });

      setMessage({ type: 'success', text: 'Dados pessoais salvos com sucesso!' });
      
      // Limpar mensagem após 3 segundos
      setTimeout(() => {
        setMessage(null);
      }, 3000);
    } catch (error: any) {
      console.error('Erro ao salvar dados pessoais:', error);
      setMessage({ 
        type: 'error', 
        text: error.message || 'Erro ao salvar dados pessoais. Tente novamente.' 
      });
    }
  };

  const handleLogout = async () => {
    if (!window.confirm('Tem certeza que deseja sair da sua conta?')) {
      return;
    }

    try {
      await supabase.auth.signOut();
      navigate('/');
      window.location.reload(); // Força recarregamento para limpar estado
    } catch (error: any) {
      console.error('Erro ao fazer logout:', error);
      setMessage({ 
        type: 'error', 
        text: 'Erro ao fazer logout. Tente novamente.' 
      });
    }
  };

  const handleDeleteAccount = async () => {
    const confirmMessage = `Tem certeza que deseja deletar sua conta?\n\nEsta ação é IRREVERSÍVEL e irá:\n- Deletar todos os seus dados pessoais\n- Deletar todos os seus pedidos\n- Deletar todos os seus endereços\n- Deletar todos os seus tickets de suporte\n\nDigite "DELETAR" para confirmar:`;
    
    const userInput = window.prompt(confirmMessage);
    
    if (userInput !== 'DELETAR') {
      return;
    }

    if (!window.confirm('Última confirmação: Tem certeza absoluta que deseja deletar sua conta? Esta ação não pode ser desfeita.')) {
      return;
    }

    try {
      await deleteAccount.mutateAsync();
      alert('Sua conta foi deletada com sucesso.');
      navigate('/');
      window.location.reload();
    } catch (error: any) {
      console.error('Erro ao deletar conta:', error);
      setMessage({ 
        type: 'error', 
        text: error.message || 'Erro ao deletar conta. Tente novamente ou entre em contato com o suporte.' 
      });
    }
  };

  if (isLoading) {
    return (
      <div className="user-personal-data">
        <div className="loading-state">
          <div className="loading-spinner"></div>
          <p>Carregando dados pessoais...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="user-personal-data">
      {/* Header */}
      <div className="form-header">
        <button 
          className="btn-back"
          onClick={() => navigate('/user/profile')}
        >
          <FiArrowLeft size={20} />
          Voltar
        </button>
        <h1 className="form-title">Dados Pessoais</h1>
      </div>

      {/* Form */}
      <form onSubmit={handleSubmit} className="personal-data-form">
        {/* Personal Information Section */}
        <div className="form-section">
          <div className="section-header">
            <FiUser size={20} className="section-icon" />
            <h2 className="section-title">Informações Pessoais</h2>
          </div>

          {/* Nome e Sobrenome - 2 colunas */}
          <div className="form-row">
            <div className="form-group">
              <label htmlFor="first_name" className="form-label">
                Nome <span className="required">*</span>
              </label>
              <input
                type="text"
                id="first_name"
                name="first_name"
                value={formData.first_name}
                onChange={handleChange}
                className={`form-input ${errors.first_name ? 'error' : ''}`}
                placeholder="Seu nome"
              />
              {errors.first_name && <span className="error-message">{errors.first_name}</span>}
            </div>

            <div className="form-group">
              <label htmlFor="last_name" className="form-label">
                Sobrenome <span className="required">*</span>
              </label>
              <input
                type="text"
                id="last_name"
                name="last_name"
                value={formData.last_name}
                onChange={handleChange}
                className={`form-input ${errors.last_name ? 'error' : ''}`}
                placeholder="Seu sobrenome"
              />
              {errors.last_name && <span className="error-message">{errors.last_name}</span>}
            </div>
          </div>

          {/* E-mail */}
          <div className="form-group">
            <label htmlFor="email" className="form-label">
              E-mail
            </label>
            <input
              type="email"
              id="email"
              name="email"
              value={formData.email}
              readOnly
              className="form-input readonly"
            />
            <p className="field-hint">
              Para alterar o e-mail, entre em contato com o suporte
            </p>
          </div>

          {/* Telefone e Data de Nascimento - 2 colunas */}
          <div className="form-row">
            <div className="form-group">
              <label htmlFor="phone" className="form-label">
                Telefone <span className="required">*</span>
              </label>
              <input
                type="text"
                id="phone"
                name="phone"
                value={formData.phone}
                onChange={handleChange}
                maxLength={15}
                className={`form-input ${errors.phone ? 'error' : ''}`}
                placeholder="(00) 00000-0000"
              />
              {errors.phone && <span className="error-message">{errors.phone}</span>}
            </div>

            <div className="form-group">
              <label htmlFor="birth_date" className="form-label">
                Data de Nascimento <span className="required">*</span>
              </label>
              <input
                type="date"
                id="birth_date"
                name="birth_date"
                value={formData.birth_date}
                onChange={handleChange}
                className={`form-input ${errors.birth_date ? 'error' : ''}`}
                max={new Date().toISOString().split('T')[0]}
              />
              {errors.birth_date && <span className="error-message">{errors.birth_date}</span>}
            </div>
          </div>

          {/* CPF */}
          <div className="form-group">
            <label htmlFor="cpf" className="form-label">
              CPF
            </label>
            <input
              type="text"
              id="cpf"
              name="cpf"
              value={formData.cpf}
              readOnly
              className="form-input readonly"
              placeholder="000.000.000-00"
            />
            <p className="field-hint">
              CPF não pode ser alterado após o cadastro
            </p>
          </div>

          {/* Gênero e Instagram - 2 colunas */}
          <div className="form-row">
            <div className="form-group">
              <label htmlFor="gender" className="form-label">
                Gênero
              </label>
              <select
                id="gender"
                name="gender"
                value={formData.gender}
                onChange={handleChange}
                className={`form-input ${errors.gender ? 'error' : ''}`}
              >
                <option value="">Selecione</option>
                <option value="MASCULINO">Masculino</option>
                <option value="FEMININO">Feminino</option>
                <option value="PREFIRO_NAO_INFORMAR">Prefiro não informar</option>
              </select>
              {errors.gender && <span className="error-message">{errors.gender}</span>}
            </div>

            <div className="form-group">
              <label htmlFor="instagram" className="form-label">
                Instagram
              </label>
              <input
                type="text"
                id="instagram"
                name="instagram"
                value={formData.instagram}
                onChange={handleChange}
                className={`form-input ${errors.instagram ? 'error' : ''}`}
                placeholder="@seu_instagram"
              />
              {errors.instagram && <span className="error-message">{errors.instagram}</span>}
            </div>
          </div>
        </div>

        {/* Preferences Section */}
        <div className="form-section">
          <div className="form-group checkbox-group">
            <label className="checkbox-label">
              <input
                type="checkbox"
                name="marketing_emails"
                checked={formData.marketing_emails}
                onChange={handleChange}
                className="checkbox-input"
              />
              <span>Receber e-mails promocionais</span>
            </label>
          </div>
        </div>

        {/* Message */}
        {message && (
          <div className={`message ${message.type}`}>
            {message.text}
          </div>
        )}

        {/* Submit Button */}
        <div className="form-actions">
          <button
            type="submit"
            className="btn-submit"
            disabled={updatePersonalData.isPending}
          >
            <FiSave size={18} />
            {updatePersonalData.isPending ? 'Salvando...' : 'Salvar Alterações'}
          </button>
        </div>
      </form>

      {/* Account Actions Section */}
      <div className="account-actions-section">
        <div className="section-header">
          <h2 className="section-title">Ações da Conta</h2>
        </div>

        <div className="account-actions">
          <button
            type="button"
            className="btn-logout"
            onClick={handleLogout}
          >
            <FiLogOut size={18} />
            Sair da Conta
          </button>

          <button
            type="button"
            className="btn-delete-account"
            onClick={handleDeleteAccount}
            disabled={deleteAccount.isPending}
          >
            <FiTrash2 size={18} />
            {deleteAccount.isPending ? 'Deletando...' : 'Deletar Conta'}
          </button>
        </div>

        <div className="account-actions-warning">
          <p className="warning-text">
            <strong>Atenção:</strong> A ação de deletar conta é permanente e não pode ser desfeita. 
            Todos os seus dados serão removidos permanentemente.
          </p>
        </div>
      </div>
    </div>
  );
};


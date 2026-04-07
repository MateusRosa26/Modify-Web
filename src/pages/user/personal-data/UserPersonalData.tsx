import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useUserPersonalData } from '@hooks/user/use-user-personal-data';
import { useDeleteAccount } from '@hooks/user/use-delete-account';
import { useReferralBinding } from '@hooks/referral/use-referral-binding';
import { supabase } from '@lib/supabase';
import { FiSave, FiUser, FiLogOut, FiTrash2, FiChevronDown, FiChevronUp } from 'react-icons/fi';
import s from './UserPersonalData.module.css';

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
    altura_cm: '',
    peso_kg: '',
    busto_cm: '',
    cintura_cm: '',
    quadril_cm: '',
  });

  const [measurementsOpen, setMeasurementsOpen] = useState(false);

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const { binding, isBound, bind, isBinding, bindError } = useReferralBinding();
  const [referralInput, setReferralInput] = useState('');
  const [referralSuccess, setReferralSuccess] = useState(false);

  const handleBindReferral = async () => {
    try {
      setReferralSuccess(false);
      await bind(referralInput);
      setReferralSuccess(true);
      setReferralInput('');
    } catch {
      // error handled by bindError
    }
  };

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

      setFormData({
        first_name: personalData.first_name || '',
        last_name: personalData.last_name || '',
        email: personalData.email || '',
        phone: formattedPhone,
        birth_date: birthDate,
        cpf: formattedCPF,
        gender: personalData.gender || '',
        instagram: personalData.instagram_handle || '',
        marketing_emails: personalData.marketing_emails ?? true,
        altura_cm: personalData.altura_cm != null ? String(personalData.altura_cm) : '',
        peso_kg: personalData.peso_kg != null ? String(personalData.peso_kg) : '',
        busto_cm: personalData.busto_cm != null ? String(personalData.busto_cm) : '',
        cintura_cm: personalData.cintura_cm != null ? String(personalData.cintura_cm) : '',
        quadril_cm: personalData.quadril_cm != null ? String(personalData.quadril_cm) : '',
      });

      // Auto-expand measurements section if any measurement is filled
      if (personalData.altura_cm || personalData.peso_kg || personalData.busto_cm || personalData.cintura_cm || personalData.quadril_cm) {
        setMeasurementsOpen(true);
      }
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

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value, type } = e.target;
    const checked = (e.target as HTMLInputElement).checked;

    if (name === 'phone') {
      setFormData(prev => ({
        ...prev,
        [name]: formatPhone(value),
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

      const parseOptionalNumber = (val: string): number | null => {
        const num = parseFloat(val);
        return isNaN(num) ? null : num;
      };

      await updatePersonalData.mutateAsync({
        first_name: formData.first_name.trim(),
        last_name: formData.last_name.trim(),
        phone: cleanPhone,
        birth_date: formData.birth_date,
        gender: (formData.gender === 'FEMININO' || formData.gender === 'MASCULINO' || formData.gender === 'PREFIRO_NAO_INFORMAR') ? formData.gender : null,
        instagram_handle: formData.instagram?.trim() || null,
        marketing_emails: formData.marketing_emails,
        altura_cm: parseOptionalNumber(formData.altura_cm),
        peso_kg: parseOptionalNumber(formData.peso_kg),
        busto_cm: parseOptionalNumber(formData.busto_cm),
        cintura_cm: parseOptionalNumber(formData.cintura_cm),
        quadril_cm: parseOptionalNumber(formData.quadril_cm),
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
      // 1. Verificar se há uma sessão válida antes de tentar logout
      const { data: { session }, error: sessionError } = await supabase.auth.getSession();

      // 2. Se houver sessão válida, tentar fazer logout no servidor
      if (session && !sessionError) {
        // Tentar logout com escopo global primeiro (para invalidar no servidor)
        const { error: signOutError } = await supabase.auth.signOut({ scope: 'global' });

        // Se der erro 403 (session not found), a sessão já foi invalidada
        // Isso é OK, apenas continuamos com a limpeza local
        if (signOutError && signOutError.status !== 403) {
          console.warn('Aviso ao fazer logout no servidor:', signOutError);
        }
      }

      // 3. Sempre fazer logout local (limpa dados locais mesmo se servidor falhar)
      const { error: localSignOutError } = await supabase.auth.signOut({ scope: 'local' });

      if (localSignOutError && localSignOutError.status !== 403) {
        console.warn('Aviso ao fazer logout local:', localSignOutError);
      }

      // 4. Limpar dados locais manualmente como fallback
      try {
        // Limpar todas as chaves do Supabase do localStorage
        const keys = Object.keys(localStorage);
        keys.forEach(key => {
          if (key.includes('supabase') || key.includes('sb-')) {
            localStorage.removeItem(key);
          }
        });

        // Limpar sessionStorage também
        sessionStorage.clear();
      } catch (clearError) {
        console.warn('Erro ao limpar storage local:', clearError);
      }

      // 5. Navegar e recarregar
      navigate('/');
      setTimeout(() => {
        window.location.reload();
      }, 100);
    } catch (error: any) {
      console.error('Erro ao fazer logout:', error);
      // Mesmo com erro, tentar limpar localmente e redirecionar
      try {
        // Limpar dados do Supabase
        const keys = Object.keys(localStorage);
        keys.forEach(key => {
          if (key.includes('supabase') || key.includes('sb-')) {
            localStorage.removeItem(key);
          }
        });
        sessionStorage.clear();

        navigate('/');
        setTimeout(() => {
          window.location.reload();
        }, 100);
      } catch (clearError) {
        setMessage({
          type: 'error',
          text: 'Erro ao fazer logout. Por favor, limpe os cookies do navegador manualmente.'
        });
      }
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
      <div className={s['user-personal-data']}>
        <div className="loading-state">
          <div className="loading-spinner"></div>
          <p>Carregando dados pessoais...</p>
        </div>
      </div>
    );
  }

  return (
    <div className={s['user-personal-data']}>
      <h1>Dados Pessoais</h1>

      {/* Form */}
      <form onSubmit={handleSubmit} className={s['personal-data-form']}>
        {/* Personal Information Section */}
        <div className={s['form-section']}>
          <div className="section-header">
            <FiUser size={28} className={s['section-icon']} />
            <h2 className="section-title">Informações Pessoais</h2>
          </div>

          {/* Nome e Sobrenome - 2 colunas */}
          <div className={s['form-row']}>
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
                className={`form-input ${errors.first_name ? s['error'] : ''}`}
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
                className={`form-input ${errors.last_name ? s['error'] : ''}`}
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
              className={`form-input ${s['readonly']}`}
            />
            <p className={s['field-hint']}>
              Para alterar o e-mail, entre em contato com o suporte
            </p>
          </div>

          {/* Telefone e Data de Nascimento - 2 colunas */}
          <div className={s['form-row']}>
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
                className={`form-input ${errors.phone ? s['error'] : ''}`}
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
                className={`form-input ${errors.birth_date ? s['error'] : ''}`}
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
              className={`form-input ${s['readonly']}`}
              placeholder="000.000.000-00"
            />
            <p className={s['field-hint']}>
              CPF não pode ser alterado após o cadastro
            </p>
          </div>

          {/* Gênero */}
          <div className="form-group">
            <label htmlFor="gender" className="form-label">
              Gênero
            </label>
            <select
              id="gender"
              name="gender"
              value={formData.gender}
              onChange={handleChange}
              className={`form-input ${errors.gender ? s['error'] : ''}`}
            >
              <option value="">Selecione</option>
              <option value="MASCULINO">Masculino</option>
              <option value="FEMININO">Feminino</option>
              <option value="PREFIRO_NAO_INFORMAR">Prefiro não informar</option>
            </select>
            {errors.gender && <span className="error-message">{errors.gender}</span>}
          </div>

          {/* Instagram */}
          <div className="form-group">
            <label htmlFor="instagram" className="form-label">
              Instagram <span style={{ fontSize: '0.85em', color: '#666', fontWeight: 'normal' }}>(Opcional)</span>
            </label>
            <input
              type="text"
              id="instagram"
              name="instagram"
              value={formData.instagram}
              onChange={handleChange}
              className="form-input"
              placeholder="@seuusuario"
            />
          </div>
        </div>

        {/* Measurements Section */}
        <div className={`${s['form-section']} ${s['measurements-section']}`}>
          <button
            type="button"
            className={s['measurements-toggle']}
            onClick={() => setMeasurementsOpen(!measurementsOpen)}
          >
            <div className="section-header" style={{ marginBottom: 0, paddingBottom: measurementsOpen ? 16 : 0, borderBottom: measurementsOpen ? '1px solid #e2e8f0' : 'none' }}>
              <span className={s['section-icon']} style={{ fontSize: 22 }}>📏</span>
              <h2 className="section-title">Minhas Medidas</h2>
              <span className={s['measurements-chevron']}>
                {measurementsOpen ? <FiChevronUp size={20} /> : <FiChevronDown size={20} />}
              </span>
            </div>
          </button>

          {measurementsOpen && (
            <div className={s['measurements-content']}>
              <p className={s['measurements-hint']}>
                Suas medidas ajudam a encontrar o tamanho ideal. Todas as medidas são opcionais.
              </p>

              <div className={s['form-row']}>
                <div className="form-group">
                  <label htmlFor="altura_cm" className="form-label">
                    Altura (cm)
                  </label>
                  <input
                    type="number"
                    id="altura_cm"
                    name="altura_cm"
                    value={formData.altura_cm}
                    onChange={handleChange}
                    className="form-input"
                    placeholder="170"
                    min="100"
                    max="250"
                    step="1"
                  />
                  <p className={s['field-hint']}>Fique em pé, sem sapatos, e meça do topo da cabeça até o chão.</p>
                </div>

                <div className="form-group">
                  <label htmlFor="peso_kg" className="form-label">
                    Peso (kg)
                  </label>
                  <input
                    type="number"
                    id="peso_kg"
                    name="peso_kg"
                    value={formData.peso_kg}
                    onChange={handleChange}
                    className="form-input"
                    placeholder="65"
                    min="30"
                    max="300"
                    step="0.1"
                  />
                  <p className={s['field-hint']}>Peso aproximado atual, em quilogramas.</p>
                </div>
              </div>

              <div className={s['form-row']}>
                <div className="form-group">
                  <label htmlFor="busto_cm" className="form-label">
                    Busto (cm)
                  </label>
                  <input
                    type="number"
                    id="busto_cm"
                    name="busto_cm"
                    value={formData.busto_cm}
                    onChange={handleChange}
                    className="form-input"
                    placeholder="90"
                    min="50"
                    max="200"
                    step="1"
                  />
                  <p className={s['field-hint']}>Meça ao redor da parte mais larga do peito.</p>
                </div>

                <div className="form-group">
                  <label htmlFor="cintura_cm" className="form-label">
                    Cintura (cm)
                  </label>
                  <input
                    type="number"
                    id="cintura_cm"
                    name="cintura_cm"
                    value={formData.cintura_cm}
                    onChange={handleChange}
                    className="form-input"
                    placeholder="70"
                    min="40"
                    max="200"
                    step="1"
                  />
                  <p className={s['field-hint']}>Meça na parte mais fina da cintura, acima do umbigo.</p>
                </div>
              </div>

              <div className={s['form-row']}>
                <div className="form-group">
                  <label htmlFor="quadril_cm" className="form-label">
                    Quadril (cm)
                  </label>
                  <input
                    type="number"
                    id="quadril_cm"
                    name="quadril_cm"
                    value={formData.quadril_cm}
                    onChange={handleChange}
                    className="form-input"
                    placeholder="95"
                    min="60"
                    max="200"
                    step="1"
                  />
                  <p className={s['field-hint']}>Meça ao redor da parte mais larga do quadril.</p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Preferences Section */}
        <div className={s['form-section']}>
          <div className={`form-group ${s['checkbox-group']}`}>
            <label className={s['checkbox-label']}>
              <input
                type="checkbox"
                name="marketing_emails"
                checked={formData.marketing_emails}
                onChange={handleChange}
                className={s['checkbox-input']}
              />
              <span>Receber e-mails promocionais</span>
            </label>
          </div>
        </div>

        {/* Message */}
        {message && (
          <div className={`${s['message']} ${s[message.type]}`}>
            {message.text}
          </div>
        )}

        {/* Submit Button */}
        <div className="form-actions">
          <button
            type="submit"
            className={s['btn-submit']}
            disabled={updatePersonalData.isPending}
          >
            <FiSave size={18} />
            {updatePersonalData.isPending ? 'Salvando...' : 'Salvar Alterações'}
          </button>
        </div>
      </form>

      {/* Indicação */}
      <div style={{ marginTop: '2rem', padding: '1.5rem', background: '#f9fafb', borderRadius: 12, border: '1px solid #e5e7eb' }}>
        <h3 style={{ fontSize: '1rem', fontWeight: 600, marginBottom: '0.75rem' }}>Indicação</h3>
        {isBound ? (
          <p style={{ fontSize: '0.875rem', color: '#6b7280' }}>
            Você foi indicado por <strong>{binding.affiliateName || binding.affiliateCode || 'um afiliado'}</strong>
          </p>
        ) : (
          <>
            <p style={{ fontSize: '0.875rem', color: '#6b7280', marginBottom: '0.75rem' }}>
              Tem um código de indicação? Vincule sua conta a um afiliado.
            </p>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <input
                type="text"
                placeholder="Ex: JOAO1234"
                value={referralInput}
                onChange={(e) => setReferralInput(e.target.value.toUpperCase())}
                style={{ flex: 1, padding: '0.5rem 0.75rem', border: '1px solid #d1d5db', borderRadius: 6, fontSize: '0.875rem' }}
              />
              <button
                onClick={handleBindReferral}
                disabled={isBinding || !referralInput.trim()}
                style={{ padding: '0.5rem 1rem', background: isBinding ? '#d1d5db' : '#e6a57e', color: 'white', border: 'none', borderRadius: 6, cursor: isBinding ? 'not-allowed' : 'pointer', fontWeight: 500, fontSize: '0.875rem', whiteSpace: 'nowrap' }}
              >
                {isBinding ? 'Vinculando...' : 'Vincular'}
              </button>
            </div>
            {bindError && <p style={{ color: '#dc2626', fontSize: '0.75rem', marginTop: '0.5rem' }}>{bindError instanceof Error ? bindError.message : 'Erro ao vincular'}</p>}
            {referralSuccess && <p style={{ color: '#059669', fontSize: '0.75rem', marginTop: '0.5rem' }}>Vinculado com sucesso!</p>}
          </>
        )}
      </div>

      {/* Account Actions Section */}
      <div className={s['account-actions-section']}>
        <div className="section-header">
          <h2 className="section-title">Ações da Conta</h2>
        </div>

        <div className={s['account-actions']}>
          <button
            type="button"
            className={s['btn-logout']}
            onClick={handleLogout}
          >
            <FiLogOut size={18} />
            Sair da Conta
          </button>

          <button
            type="button"
            className={s['btn-delete-account']}
            onClick={handleDeleteAccount}
            disabled={deleteAccount.isPending}
          >
            <FiTrash2 size={18} />
            {deleteAccount.isPending ? 'Deletando...' : 'Deletar Conta'}
          </button>
        </div>

        <div className={s['account-actions-warning']}>
          <p className={s['warning-text']}>
            <strong>Atenção:</strong> A ação de deletar conta é permanente e não pode ser desfeita.
            Todos os seus dados serão removidos permanentemente.
          </p>
        </div>
      </div>
    </div>
  );
};

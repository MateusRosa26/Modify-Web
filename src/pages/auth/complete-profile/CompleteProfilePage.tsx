import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { supabase } from '@lib/supabase';
import { useAuth } from '@contexts/AuthContext';
import s from './CompleteProfilePage.module.css';

interface LocationState {
  email?: string;
  firstName?: string;
  lastName?: string;
  avatarUrl?: string | null;
}

export const CompleteProfilePage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();
  const state = (location.state as LocationState) || {};

  const [formData, setFormData] = useState({
    first_name: state.firstName || '',
    last_name: state.lastName || '',
    phone: '',
    cpf: '',
    birth_date: '',
    gender: '',
    password: '',
    confirmPassword: '',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [generalError, setGeneralError] = useState('');

  useEffect(() => {
    if (!user) {
      navigate('/entrar', { replace: true });
    }
  }, [user, navigate]);

  const formatPhone = (value: string) => {
    const clean = value.replace(/\D/g, '');
    if (clean.length <= 2) return clean;
    if (clean.length <= 7) return `(${clean.slice(0, 2)}) ${clean.slice(2)}`;
    return `(${clean.slice(0, 2)}) ${clean.slice(2, 7)}-${clean.slice(7, 11)}`;
  };

  const formatCPF = (value: string) => {
    const n = value.replace(/\D/g, '');
    if (n.length <= 3) return n;
    if (n.length <= 6) return `${n.slice(0, 3)}.${n.slice(3)}`;
    if (n.length <= 9) return `${n.slice(0, 3)}.${n.slice(3, 6)}.${n.slice(6)}`;
    return `${n.slice(0, 3)}.${n.slice(3, 6)}.${n.slice(6, 9)}-${n.slice(9, 11)}`;
  };

  const handleChange = (field: string, value: string) => {
    if (field === 'phone') value = formatPhone(value);
    if (field === 'cpf') value = formatCPF(value);
    setFormData(prev => ({ ...prev, [field]: value }));
    setErrors(prev => ({ ...prev, [field]: '' }));
  };

  const validate = () => {
    const errs: Record<string, string> = {};
    if (!formData.first_name.trim()) errs.first_name = 'Nome é obrigatório';
    if (!formData.last_name.trim()) errs.last_name = 'Sobrenome é obrigatório';
    const phoneDigits = formData.phone.replace(/\D/g, '');
    if (phoneDigits.length < 10) errs.phone = 'Telefone inválido';
    const cpfDigits = formData.cpf.replace(/\D/g, '');
    if (cpfDigits.length !== 11) errs.cpf = 'CPF inválido';
    if (!formData.birth_date) errs.birth_date = 'Data de nascimento é obrigatória';
    if (formData.password && formData.password.length < 6) errs.password = 'Mínimo 6 caracteres';
    if (formData.password && formData.password !== formData.confirmPassword) errs.confirmPassword = 'As senhas não conferem';
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate() || !user) return;

    setLoading(true);
    setGeneralError('');

    try {
      const codePrefix = (formData.first_name || 'USER')
        .toUpperCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^A-Z0-9]/g, '')
        .slice(0, 4)
        .padEnd(4, 'X');

      let referralCode = '';
      for (let attempt = 0; attempt < 10; attempt++) {
        const digits = Math.floor(1000 + Math.random() * 9000).toString();
        const candidate = `${codePrefix}${digits}`;
        const { count } = await supabase
          .from('users')
          .select('id', { count: 'exact', head: true })
          .eq('referral_code', candidate);
        if (count === 0) {
          referralCode = candidate;
          break;
        }
      }

      const { error: insertError } = await supabase.from('users').insert({
        id: user.id,
        email: user.email,
        username: user.email,
        first_name: formData.first_name.trim(),
        last_name: formData.last_name.trim(),
        user_type: 'CLIENT',
        phone: formData.phone.replace(/\D/g, ''),
        cpf: formData.cpf.replace(/\D/g, ''),
        birth_date: formData.birth_date,
        gender: formData.gender || null,
        is_verified: false,
        is_email_verified: true,
        is_active: true,
        referral_code: referralCode || null,
      });

      if (insertError) {
        if (insertError.code === '23505') {
          setGeneralError('Esta conta já está cadastrada. Tente fazer login.');
        } else {
          setGeneralError(insertError.message || 'Erro ao completar cadastro.');
        }
        return;
      }

      if (formData.password) {
        await supabase.auth.updateUser({ password: formData.password });
      }

      navigate('/', { replace: true });
    } catch {
      setGeneralError('Erro inesperado. Tente novamente.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={s.container}>
      <div className={s.card}>
        <div className={s.header}>
          <h1 className={s.brand}>MODIFY</h1>
          <p className={s.subtitle}>Complete seu cadastro</p>
          {state.email && <p className={s.email}>{state.email}</p>}
        </div>

        <form onSubmit={handleSubmit} className={s.form}>
          <div className={s.row}>
            <div className={s.field}>
              <label>Nome *</label>
              <input
                type="text"
                value={formData.first_name}
                onChange={e => handleChange('first_name', e.target.value)}
                placeholder="Seu nome"
              />
              {errors.first_name && <span className={s.error}>{errors.first_name}</span>}
            </div>
            <div className={s.field}>
              <label>Sobrenome *</label>
              <input
                type="text"
                value={formData.last_name}
                onChange={e => handleChange('last_name', e.target.value)}
                placeholder="Seu sobrenome"
              />
              {errors.last_name && <span className={s.error}>{errors.last_name}</span>}
            </div>
          </div>

          <div className={s.row}>
            <div className={s.field}>
              <label>Telefone *</label>
              <input
                type="tel"
                value={formData.phone}
                onChange={e => handleChange('phone', e.target.value)}
                placeholder="(11) 99999-9999"
              />
              {errors.phone && <span className={s.error}>{errors.phone}</span>}
            </div>
            <div className={s.field}>
              <label>CPF *</label>
              <input
                type="text"
                value={formData.cpf}
                onChange={e => handleChange('cpf', e.target.value)}
                placeholder="000.000.000-00"
              />
              {errors.cpf && <span className={s.error}>{errors.cpf}</span>}
            </div>
          </div>

          <div className={s.row}>
            <div className={s.field}>
              <label>Data de Nascimento *</label>
              <input
                type="date"
                value={formData.birth_date}
                onChange={e => handleChange('birth_date', e.target.value)}
              />
              {errors.birth_date && <span className={s.error}>{errors.birth_date}</span>}
            </div>
            <div className={s.field}>
              <label>Gênero</label>
              <select
                value={formData.gender}
                onChange={e => handleChange('gender', e.target.value)}
              >
                <option value="">Selecione</option>
                <option value="FEMININO">Feminino</option>
                <option value="MASCULINO">Masculino</option>
                <option value="PREFIRO_NAO_INFORMAR">Prefiro não informar</option>
              </select>
            </div>
          </div>

          <div className={s.passwordSection}>
            <p className={s.passwordHint}>Crie uma senha para também poder entrar com email e senha (opcional)</p>
            <div className={s.row}>
              <div className={s.field}>
                <label>Senha</label>
                <input
                  type="password"
                  value={formData.password}
                  onChange={e => handleChange('password', e.target.value)}
                  placeholder="Mínimo 6 caracteres"
                />
                {errors.password && <span className={s.error}>{errors.password}</span>}
              </div>
              <div className={s.field}>
                <label>Confirmar Senha</label>
                <input
                  type="password"
                  value={formData.confirmPassword}
                  onChange={e => handleChange('confirmPassword', e.target.value)}
                  placeholder="Repita a senha"
                />
                {errors.confirmPassword && <span className={s.error}>{errors.confirmPassword}</span>}
              </div>
            </div>
          </div>

          {generalError && <div className={s.generalError}>{generalError}</div>}

          <button type="submit" disabled={loading} className={s.submitBtn}>
            {loading ? 'Salvando...' : 'Completar Cadastro'}
          </button>
        </form>
      </div>
    </div>
  );
};

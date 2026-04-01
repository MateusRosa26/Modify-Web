import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAffiliateProfile } from '@hooks/referral/use-affiliate-profile';

export const AffiliateSignupPage: React.FC = () => {
  const navigate = useNavigate();
  const { profile, isLoading, tiers, signup, isSigningUp, signupError } = useAffiliateProfile();
  const [pixKey, setPixKey] = useState('');
  const [pixError, setPixError] = useState('');
  const [success, setSuccess] = useState(false);

  // If already signed up, show status
  if (isLoading) {
    return (
      <div style={{ padding: '2rem', textAlign: 'center' }}>
        <p>Carregando...</p>
      </div>
    );
  }

  if (profile) {
    return (
      <div style={{ maxWidth: 600, margin: '0 auto', padding: '2rem' }}>
        <h1 style={{ fontSize: '1.5rem', fontWeight: 600, marginBottom: '1rem' }}>
          Programa de Afiliados
        </h1>
        {profile.status === 'pending' && (
          <div style={{ padding: '1rem', background: '#fef3c7', borderRadius: 8, marginBottom: '1rem' }}>
            <p style={{ fontWeight: 500 }}>Cadastro em analise</p>
            <p style={{ fontSize: '0.875rem', color: '#92400e' }}>
              Seu cadastro esta sendo analisado pela equipe Modify. Voce recebera um email quando for aprovado.
            </p>
          </div>
        )}
        {profile.status === 'approved' && (
          <div style={{ padding: '1rem', background: '#d1fae5', borderRadius: 8, marginBottom: '1rem' }}>
            <p style={{ fontWeight: 500 }}>Cadastro aprovado!</p>
            <p style={{ fontSize: '0.875rem', color: '#065f46' }}>
              Seu codigo de afiliado: <strong>{profile.referral_code}</strong>
            </p>
          </div>
        )}
        {profile.status === 'rejected' && (
          <div style={{ padding: '1rem', background: '#fee2e2', borderRadius: 8, marginBottom: '1rem' }}>
            <p style={{ fontWeight: 500 }}>Cadastro nao aprovado</p>
            <p style={{ fontSize: '0.875rem', color: '#991b1b' }}>
              Infelizmente seu cadastro nao foi aprovado neste momento.
            </p>
          </div>
        )}
        {profile.status === 'suspended' && (
          <div style={{ padding: '1rem', background: '#fee2e2', borderRadius: 8, marginBottom: '1rem' }}>
            <p style={{ fontWeight: 500 }}>Conta suspensa</p>
            <p style={{ fontSize: '0.875rem', color: '#991b1b' }}>
              Sua conta de afiliado foi suspensa. Entre em contato com o suporte.
            </p>
          </div>
        )}
      </div>
    );
  }

  if (success) {
    return (
      <div style={{ maxWidth: 600, margin: '0 auto', padding: '2rem', textAlign: 'center' }}>
        <h1 style={{ fontSize: '1.5rem', fontWeight: 600, marginBottom: '1rem' }}>
          Cadastro enviado!
        </h1>
        <p style={{ marginBottom: '1rem' }}>
          Seu cadastro como afiliado foi enviado para analise. Voce recebera um email quando for aprovado.
        </p>
        <button
          onClick={() => navigate('/user/personal-data')}
          style={{
            padding: '0.75rem 1.5rem',
            background: '#e6a57e',
            color: 'white',
            border: 'none',
            borderRadius: 8,
            cursor: 'pointer',
            fontWeight: 500,
          }}
        >
          Voltar para minha conta
        </button>
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPixError('');

    const trimmed = pixKey.trim();
    if (!trimmed) {
      setPixError('Informe sua chave PIX');
      return;
    }

    try {
      await signup({ pixKey: trimmed });
      setSuccess(true);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erro ao cadastrar';
      setPixError(msg);
    }
  };

  return (
    <div style={{ maxWidth: 600, margin: '0 auto', padding: '2rem' }}>
      <h1 style={{ fontSize: '1.5rem', fontWeight: 600, marginBottom: '0.5rem' }}>
        Quero ser afiliado
      </h1>
      <p style={{ color: '#6b7280', marginBottom: '1.5rem' }}>
        Ganhe comissoes indicando produtos da Modify para seus seguidores e amigos.
      </p>

      {/* Tiers info */}
      {tiers.length > 0 && (
        <div style={{ marginBottom: '1.5rem', padding: '1rem', background: '#f9fafb', borderRadius: 8 }}>
          <h3 style={{ fontSize: '0.875rem', fontWeight: 600, marginBottom: '0.5rem' }}>
            Niveis de comissao
          </h3>
          {tiers.map(tier => (
            <div key={tier.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '0.25rem 0', fontSize: '0.875rem' }}>
              <span>{tier.name}</span>
              <span style={{ fontWeight: 500 }}>{tier.commission_percent}% — a partir de {tier.min_sales_count} vendas</span>
            </div>
          ))}
        </div>
      )}

      <form onSubmit={handleSubmit}>
        <div style={{ marginBottom: '1rem' }}>
          <label style={{ display: 'block', fontWeight: 500, marginBottom: '0.25rem' }}>
            Chave PIX
          </label>
          <p style={{ fontSize: '0.75rem', color: '#6b7280', marginBottom: '0.5rem' }}>
            Usada para receber seus pagamentos de comissao.
          </p>
          <input
            type="text"
            value={pixKey}
            onChange={(e) => setPixKey(e.target.value)}
            placeholder="CPF, email, telefone ou chave aleatoria"
            style={{
              width: '100%',
              padding: '0.625rem 0.75rem',
              border: '1px solid #d1d5db',
              borderRadius: 6,
              fontSize: '0.875rem',
            }}
          />
          {pixError && (
            <p style={{ color: '#dc2626', fontSize: '0.75rem', marginTop: '0.25rem' }}>{pixError}</p>
          )}
          {signupError && (
            <p style={{ color: '#dc2626', fontSize: '0.75rem', marginTop: '0.25rem' }}>
              {signupError instanceof Error ? signupError.message : 'Erro ao cadastrar'}
            </p>
          )}
        </div>

        <button
          type="submit"
          disabled={isSigningUp}
          style={{
            width: '100%',
            padding: '0.75rem',
            background: isSigningUp ? '#d1d5db' : '#e6a57e',
            color: 'white',
            border: 'none',
            borderRadius: 8,
            cursor: isSigningUp ? 'not-allowed' : 'pointer',
            fontWeight: 500,
            fontSize: '0.875rem',
          }}
        >
          {isSigningUp ? 'Cadastrando...' : 'Enviar cadastro'}
        </button>
      </form>
    </div>
  );
};

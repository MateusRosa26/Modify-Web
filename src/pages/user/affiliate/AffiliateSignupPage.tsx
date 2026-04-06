import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAffiliateProfile } from '@hooks/referral/use-affiliate-profile';

export const AffiliateSignupPage: React.FC = () => {
  const navigate = useNavigate();
  const { profile, isLoading, tiers, signup, isSigningUp, isApproved } = useAffiliateProfile();
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState('');

  if (isLoading) {
    return (
      <div style={{ padding: '2rem', textAlign: 'center' }}>
        <p>Carregando...</p>
      </div>
    );
  }

  if (isApproved) {
    return (
      <div style={{ maxWidth: 600, margin: '0 auto', padding: '2rem', textAlign: 'center' }}>
        <h1 style={{ fontSize: '1.5rem', fontWeight: 600, marginBottom: '1rem' }}>Voce ja e afiliado!</h1>
        <button
          onClick={() => navigate('/user/affiliate')}
          style={{ padding: '0.75rem 1.5rem', background: '#e6a57e', color: 'white', border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 500 }}
        >
          Acessar painel de afiliado
        </button>
      </div>
    );
  }

  if (profile) {
    return (
      <div style={{ maxWidth: 600, margin: '0 auto', padding: '2rem' }}>
        <h1 style={{ fontSize: '1.5rem', fontWeight: 600, marginBottom: '1rem' }}>Programa de Afiliados</h1>
        {profile.status === 'pending' && (
          <div style={{ padding: '1rem', background: '#fef3c7', borderRadius: 8 }}>
            <p style={{ fontWeight: 500 }}>Cadastro em analise</p>
            <p style={{ fontSize: '0.875rem', color: '#92400e' }}>
              Seu cadastro esta sendo analisado pela equipe Modify. Voce recebera um email quando for aprovado.
            </p>
          </div>
        )}
        {profile.status === 'rejected' && (
          <div style={{ padding: '1rem', background: '#fee2e2', borderRadius: 8 }}>
            <p style={{ fontWeight: 500 }}>Cadastro nao aprovado</p>
            <p style={{ fontSize: '0.875rem', color: '#991b1b' }}>Infelizmente seu cadastro nao foi aprovado neste momento.</p>
          </div>
        )}
        {profile.status === 'suspended' && (
          <div style={{ padding: '1rem', background: '#fee2e2', borderRadius: 8 }}>
            <p style={{ fontWeight: 500 }}>Conta suspensa</p>
            <p style={{ fontSize: '0.875rem', color: '#991b1b' }}>Sua conta de afiliado foi suspensa. Entre em contato com o suporte.</p>
          </div>
        )}
      </div>
    );
  }

  if (success) {
    return (
      <div style={{ maxWidth: 600, margin: '0 auto', padding: '2rem', textAlign: 'center' }}>
        <h1 style={{ fontSize: '1.5rem', fontWeight: 600, marginBottom: '1rem' }}>Cadastro enviado!</h1>
        <p style={{ marginBottom: '1rem' }}>Seu cadastro como afiliado foi enviado para analise. Voce recebera um email quando for aprovado.</p>
        <button
          onClick={() => navigate('/user/personal-data')}
          style={{ padding: '0.75rem 1.5rem', background: '#e6a57e', color: 'white', border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 500 }}
        >
          Voltar para minha conta
        </button>
      </div>
    );
  }

  const handleSignup = async () => {
    setError('');
    try {
      await signup({});
      setSuccess(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao cadastrar');
    }
  };

  return (
    <div style={{ maxWidth: 600, margin: '0 auto', padding: '2rem' }}>
      <h1 style={{ fontSize: '1.5rem', fontWeight: 600, marginBottom: '0.5rem' }}>Quero ser afiliado</h1>
      <p style={{ color: '#6b7280', marginBottom: '1.5rem' }}>
        Ganhe comissoes indicando produtos da Modify para seus seguidores e amigos.
      </p>

      {tiers.length > 0 && (
        <div style={{ marginBottom: '1.5rem', padding: '1rem', background: '#f9fafb', borderRadius: 8 }}>
          <h3 style={{ fontSize: '0.875rem', fontWeight: 600, marginBottom: '0.5rem' }}>Niveis de comissao</h3>
          {tiers.map(tier => (
            <div key={tier.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '0.25rem 0', fontSize: '0.875rem' }}>
              <span>{tier.name}</span>
              <span style={{ fontWeight: 500 }}>{tier.commission_percent}% — a partir de {tier.min_sales_count} vendas</span>
            </div>
          ))}
        </div>
      )}

      <button
        onClick={handleSignup}
        disabled={isSigningUp}
        style={{
          width: '100%', padding: '0.75rem',
          background: isSigningUp ? '#d1d5db' : '#e6a57e',
          color: 'white', border: 'none', borderRadius: 8,
          cursor: isSigningUp ? 'not-allowed' : 'pointer',
          fontWeight: 500, fontSize: '0.875rem',
        }}
      >
        {isSigningUp ? 'Enviando...' : 'Enviar cadastro de afiliado'}
      </button>
      {error && <p style={{ color: '#dc2626', fontSize: '0.75rem', marginTop: '0.5rem' }}>{error}</p>}

      <p style={{ fontSize: '0.75rem', color: '#9ca3af', marginTop: '1rem', textAlign: 'center' }}>
        Sua chave PIX sera solicitada apos a aprovacao do cadastro.
      </p>
    </div>
  );
};

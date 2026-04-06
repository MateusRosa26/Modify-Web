import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@contexts/AuthContext';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import type { AffiliateTier } from '@hooks/referral/use-affiliate-profile';
import { useAffiliateProfile } from '@hooks/referral/use-affiliate-profile';
import { PageHelmet } from '@components/seo';
import { usePageSEO } from '@hooks/seo';

export const AffiliateLandingPage: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { isLoading: isLoadingProfile, isApproved, isPending, signup, isSigningUp } = useAffiliateProfile();
  const [signupSuccess, setSignupSuccess] = useState(false);
  const [signupError, setSignupError] = useState('');

  const seoData = usePageSEO({
    title: 'Programa de Afiliados | Modify',
    description: 'Indique produtos de moda independente e ganhe comissoes por cada venda. Programa gratuito com comissoes progressivas.',
    canonical: '/afiliados',
  });

  const { data: tiers } = useQuery({
    queryKey: ['affiliate-tiers'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('affiliate_tiers')
        .select('*')
        .order('sort_order');
      if (error) throw error;
      return data as AffiliateTier[];
    },
    staleTime: 5 * 60 * 1000,
  });

  const handleCTA = async () => {
    if (!user) {
      navigate('/user/signup?affiliate=true');
      return;
    }
    setSignupError('');
    try {
      await signup({});
      setSignupSuccess(true);
    } catch (err) {
      setSignupError(err instanceof Error ? err.message : 'Erro ao enviar cadastro');
    }
  };

  return (
    <>
      <PageHelmet seoData={seoData} />
      <div style={{ maxWidth: 800, margin: '0 auto', padding: '3rem 1.5rem' }}>
      {/* Hero */}
      <div style={{ textAlign: 'center', marginBottom: '3rem' }}>
        <h1 style={{ fontSize: '2rem', fontWeight: 700, color: '#1f2937', marginBottom: '0.75rem' }}>
          Programa de Afiliados Modify
        </h1>
        <p style={{ fontSize: '1.125rem', color: '#6b7280', maxWidth: 500, margin: '0 auto 1.5rem' }}>
          Indique produtos de moda independente e ganhe comissoes por cada venda.
        </p>
        {isLoadingProfile ? null : isApproved ? (
          <div style={{ padding: '1rem', background: '#d1fae5', borderRadius: 8, textAlign: 'center' }}>
            <p style={{ fontWeight: 500, color: '#065f46', marginBottom: '0.5rem' }}>Voce ja e afiliado!</p>
            <button onClick={() => navigate('/user/affiliate')} style={{ padding: '0.625rem 1.5rem', background: '#e6a57e', color: 'white', border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 600 }}>
              Acessar painel
            </button>
          </div>
        ) : isPending || signupSuccess ? (
          <div style={{ padding: '1rem', background: '#fef3c7', borderRadius: 8, textAlign: 'center' }}>
            <p style={{ fontWeight: 500, color: '#92400e' }}>Seu cadastro esta em analise.</p>
            <p style={{ fontSize: '0.875rem', color: '#92400e' }}>Voce recebera um email quando for aprovado.</p>
          </div>
        ) : (
          <>
            <button onClick={handleCTA} disabled={isSigningUp} style={{ padding: '0.875rem 2rem', background: isSigningUp ? '#d1d5db' : '#e6a57e', color: 'white', border: 'none', borderRadius: 8, cursor: isSigningUp ? 'not-allowed' : 'pointer', fontWeight: 600, fontSize: '1rem' }}>
              {isSigningUp ? 'Enviando...' : 'Quero ser afiliado'}
            </button>
            {signupError && <p style={{ color: '#dc2626', fontSize: '0.875rem', marginTop: '0.5rem' }}>{signupError}</p>}
          </>
        )}
      </div>

      {/* How it works */}
      <div style={{ marginBottom: '3rem' }}>
        <h2 style={{ fontSize: '1.25rem', fontWeight: 600, marginBottom: '1rem', textAlign: 'center' }}>
          Como funciona
        </h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1.5rem' }}>
          {[
            { step: '1', title: 'Cadastre-se', desc: 'Crie sua conta gratuita de afiliado em menos de 1 minuto.' },
            { step: '2', title: 'Compartilhe', desc: 'Receba seu link exclusivo e divulgue para seus seguidores.' },
            { step: '3', title: 'Ganhe', desc: 'Receba comissao por cada venda feita atraves do seu link.' },
          ].map(item => (
            <div key={item.step} style={{ textAlign: 'center', padding: '1.5rem', background: '#f9fafb', borderRadius: 12 }}>
              <div style={{
                width: 40, height: 40, borderRadius: '50%', background: '#e6a57e', color: 'white',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontWeight: 700, margin: '0 auto 0.75rem',
              }}>
                {item.step}
              </div>
              <h3 style={{ fontWeight: 600, marginBottom: '0.25rem' }}>{item.title}</h3>
              <p style={{ fontSize: '0.875rem', color: '#6b7280' }}>{item.desc}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Tiers */}
      {tiers && tiers.length > 0 && (
        <div style={{ marginBottom: '3rem' }}>
          <h2 style={{ fontSize: '1.25rem', fontWeight: 600, marginBottom: '1rem', textAlign: 'center' }}>
            Niveis de comissao
          </h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '1rem' }}>
            {tiers.map(tier => (
              <div key={tier.id} style={{
                textAlign: 'center', padding: '1.5rem', borderRadius: 12,
                border: '2px solid #e5e7eb', background: 'white',
              }}>
                <h3 style={{ fontWeight: 600, marginBottom: '0.5rem' }}>{tier.name}</h3>
                <div style={{ fontSize: '2rem', fontWeight: 700, color: '#e6a57e' }}>
                  {tier.commission_percent}%
                </div>
                <p style={{ fontSize: '0.75rem', color: '#6b7280', marginTop: '0.25rem' }}>
                  a partir de {tier.min_sales_count} vendas
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Benefits */}
      <div style={{ marginBottom: '3rem' }}>
        <h2 style={{ fontSize: '1.25rem', fontWeight: 600, marginBottom: '1rem', textAlign: 'center' }}>
          Beneficios
        </h2>
        <ul style={{ listStyle: 'none', padding: 0, maxWidth: 500, margin: '0 auto' }}>
          {[
            'Comissoes progressivas — quanto mais vende, mais ganha',
            'Link e codigo exclusivos para compartilhar',
            'Saques via PIX direto na sua conta',
            'Dashboard completo com suas vendas e comissoes',
            'Programa gratuito — sem custos para participar',
          ].map((benefit, i) => (
            <li key={i} style={{ padding: '0.5rem 0', fontSize: '0.875rem', display: 'flex', gap: '0.5rem' }}>
              <span style={{ color: '#e6a57e', fontWeight: 700 }}>✓</span>
              {benefit}
            </li>
          ))}
        </ul>
      </div>

      {/* Bottom CTA */}
      <div style={{ textAlign: 'center' }}>
        {!isApproved && !isPending && !signupSuccess && (
          <button onClick={handleCTA} disabled={isSigningUp} style={{ padding: '0.875rem 2rem', background: isSigningUp ? '#d1d5db' : '#e6a57e', color: 'white', border: 'none', borderRadius: 8, cursor: isSigningUp ? 'not-allowed' : 'pointer', fontWeight: 600, fontSize: '1rem' }}>
            {isSigningUp ? 'Enviando...' : 'Comecar agora'}
          </button>
        )}
      </div>
    </div>
    </>
  );
};

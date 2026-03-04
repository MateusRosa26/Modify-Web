import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSubscriptionPlans } from '@hooks/subscription/use-subscription-plans';
import { useProfile } from '@hooks/profile/use-profile';
import { usePageSEO } from '@hooks/seo';
import { PageHelmet, StructuredData } from '@components/seo';
import { KEYWORDS_BY_PAGE } from '@config/seo';
import { ROUTES } from '@constants/routes';
import { FiArrowLeft } from 'react-icons/fi';
import './PricingPage.css';

export const PricingPage: React.FC = () => {
  const navigate = useNavigate();
  const { data: plans = [], isLoading, error } = useSubscriptionPlans();
  const { profile } = useProfile();
  const [isYearly, setIsYearly] = useState(false);
  
  // SEO Meta Tags
  const seoData = usePageSEO({
    title: 'Planos para Vender Roupas Online | Marketplace Modify',
    description: 'Venda sua moda na Modify. Planos flexíveis para marcas independentes. Alternativa NuvemShop e Shopify com foco em moda. Sem taxa de setup, comissão justa.',
    keywords: KEYWORDS_BY_PAGE.pricing,
    canonical: '/pricing',
  });

  const handleGetStarted = (planSlug: string) => {
    // Redirecionar para signup do seller com o plano selecionado
    navigate(`${ROUTES.SELLER_SIGNUP}?plan=${planSlug}`);
  };

  const handleBack = () => {
    navigate(ROUTES.SELLER_DASHBOARD);
  };

  if (isLoading) {
    return (
      <div className="seller-pricing-page">
        <div className="pricing-page-container">
          <div className="pricing-loading">Carregando planos...</div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="seller-pricing-page">
        <div className="pricing-page-container">
          <div className="pricing-error">Erro ao carregar planos. Tente novamente mais tarde.</div>
        </div>
      </div>
    );
  }

  // Função auxiliar para normalizar o nome do plano (remove acentos, barras, etc)
  // PREMIUM é normalizado para PRO (são tratados como a mesma coisa)
  const normalizePlanName = (name: string): string => {
    let normalized = name.toLowerCase()
      .replace(/[/\s]/g, '') // Remove barras e espaços
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, ''); // Remove acentos
    
    // Normalizar PREMIUM para PRO
    if (normalized === 'premium') {
      normalized = 'pro';
    }
    
    return normalized;
  };

  // Função para converter nome do banco para nome de exibição
  const getDisplayName = (name: string): string => {
    const normalized = normalizePlanName(name);
    if (normalized === 'freegratis' || normalized === 'free') {
      return 'Free';
    }
    if (normalized === 'pro') {
      return 'PRO';
    }
    // Plus mantém o nome original
    return name;
  };

  // Valores anuais customizados (à vista e parcelado)
  const yearlyPrices: Record<string, { cash: number; installment: number }> = {
    'plus': {
      cash: 400.00,
      installment: 478.00
    },
    'pro': {
      cash: 1200.00,
      installment: 1438.00
    }
  };

  // Conteúdo customizado dos planos (copy da imagem)
  const planCopyContent: Record<string, { description: string; features: string[] }> = {
    'free': {
      description: 'Descubra como a Modify pode ser o seu novo canal de vendas',
      features: [
        'Catálogo e perfil da marca',
        'Pagamento e entrega integrados',
        'Gestão de estoque',
        'Dashboard com métricas básicas',
        'Desconto em produtos',
        'Tags visuais para destaque',
        'Suporte',
        'Até 20 produtos ativos*'
      ]
    },
    'freegratis': {
      description: 'Descubra como a Modify pode ser o seu novo canal de vendas',
      features: [
        'Catálogo e perfil da marca',
        'Pagamento e entrega integrados',
        'Gestão de estoque',
        'Dashboard com métricas básicas',
        'Desconto em produtos',
        'Tags visuais para destaque',
        'Suporte',
        'Até 20 produtos ativos*'
      ]
    },
    'plus': {
      description: 'Mais produtos na vitrine e mais vendas no carrinho',
      features: [
        'Tudo do free+',
        'Cupons e promoções',
        'Suporte prioritário',
        'Destaque elevado em buscas e seções',
        'Até 50 produtos ativos'
      ]
    },
    'pro': {
      description: 'O melhor da Modify com insights que viram ações e resultados',
      features: [
        'Tudo do plus+',
        'Dashboard com analytics avançados',
        'Insights personalizados',
        'Marketing para clientes (push notification)',
        'Posicionamento prioritário em toda plataforma',
        'Onboarding 1:1',
        'Produtos ativos ilimitados'
      ]
    }
  };

  // Ordenar planos: Free primeiro, depois Plus, depois Pro
  // PREMIUM é normalizado para PRO antes da ordenação
  const sortedPlans = [...plans].sort((a, b) => {
    const order: Record<string, number> = { 
      'free': 0, 
      'freegratis': 0, // Free/Grátis normalizado
      'plus': 1, 
      'pro': 2
    };
    const aNormalized = normalizePlanName(a.name);
    const bNormalized = normalizePlanName(b.name);
    const aOrder = order[aNormalized] ?? 999;
    const bOrder = order[bNormalized] ?? 999;
    return aOrder - bOrder;
  });

  const pricingFaqSchema = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: [
      {
        '@type': 'Question',
        name: 'Quanto custa vender na Modify?',
        acceptedAnswer: {
          '@type': 'Answer',
          text: 'A Modify oferece planos flexíveis para marcas independentes, sem taxa de setup. Os planos variam em funcionalidades e comissão por venda. Acesse modifybr.com.br/pricing para ver os planos atuais.',
        },
      },
      {
        '@type': 'Question',
        name: 'A Modify é uma boa alternativa à NuvemShop ou Shopify para moda independente?',
        acceptedAnswer: {
          '@type': 'Answer',
          text: 'Sim. Diferente de plataformas genéricas como NuvemShop e Shopify, a Modify é especializada em moda independente brasileira e já tem uma base de compradores ativos que buscam marcas autorais, além de ferramentas específicas para moda como guias de medidas e tags de qualidade.',
        },
      },
      {
        '@type': 'Question',
        name: 'Como criar uma loja na Modify?',
        acceptedAnswer: {
          '@type': 'Answer',
          text: 'Acesse modifybr.com.br/seller/signup, escolha um plano, preencha os dados da sua marca e comece a cadastrar seus produtos. O processo é simples e não requer conhecimento técnico.',
        },
      },
      {
        '@type': 'Question',
        name: 'Quais tipos de produto posso vender na Modify?',
        acceptedAnswer: {
          '@type': 'Answer',
          text: 'A Modify aceita roupas femininas, masculinas e unissex; moda praia (biquínis, maiôs, sungas); moda fitness (leggings, tops, shorts); vestuário casual e social; casacos; saias; vestidos; bolsas; acessórios e calçados de marcas independentes brasileiras.',
        },
      },
    ],
  };

  return (
    <>
      <PageHelmet seoData={seoData} />
      <StructuredData data={pricingFaqSchema} />
      <div className="seller-pricing-page">
        <div className="pricing-page-container">
          {/* Page Header */}
          <div className="pricing-page-header">
            <button 
            className="btn-back"
            onClick={handleBack}
          >
            <FiArrowLeft /> Voltar
          </button>
          <div className="header-content">
            <div className="header-title-group">
              <h1>Planos</h1>
              <p>Escolha o plano ideal para sua loja e comece a vender hoje mesmo</p>
            </div>
          </div>
        </div>

        {/* Billing Toggle - mesma estética do toggle da wishlist (pills, design system) */}
        <div className="billing-toggle-container">
          <div className="billing-toggle" role="tablist" aria-label="Faturamento mensal ou anual">
            <button
              type="button"
              role="tab"
              aria-selected={!isYearly}
              className={`billing-toggle-btn ${!isYearly ? 'active' : ''}`}
              onClick={() => setIsYearly(false)}
            >
              Mensal
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={isYearly}
              className={`billing-toggle-btn ${isYearly ? 'active' : ''}`}
              onClick={() => setIsYearly(true)}
            >
              Anual -33%
            </button>
          </div>
        </div>

        {/* Pricing Cards */}
        <div className="pricing-grid">
          {sortedPlans.map((plan) => {
            const normalizedName = normalizePlanName(plan.name);
            const displayName = getDisplayName(plan.name);
            // Verificar se é o plano PRO para mostrar "Mais Popular"
            const isPopular = normalizedName === 'pro';
            
            // Identificar se este é o plano ativo do vendedor
            // O profile.subscription_plan pode ser 'FREE', 'PLUS', 'PRO' ou 'PREMIUM' (PREMIUM é normalizado para PRO)
            const activePlanName = profile?.subscription_plan 
              ? normalizePlanName(profile.subscription_plan) 
              : null;
            const isCurrentPlan = activePlanName && (
              normalizedName === activePlanName || 
              (normalizedName === 'premium' && (activePlanName === 'pro' || activePlanName === 'premium')) ||
              (normalizedName === 'freegratis' && (activePlanName === 'free' || activePlanName === 'freegratis')) ||
              (normalizedName === 'free' && (activePlanName === 'free' || activePlanName === 'freegratis'))
            );
            
            // Gerar slug a partir do displayName (nome de exibição)
            const planSlug = displayName.toLowerCase();
            
            // Obter conteúdo customizado ou usar do banco como fallback
            const customContent = planCopyContent[normalizedName];
            const currentDescription = customContent?.description || plan.description;
            const currentFeatures = customContent?.features || (plan.features && Array.isArray(plan.features) ? plan.features : []);
            
            return (
              <div 
                key={plan.id} 
                className={`pricing-card ${isPopular ? 'popular' : ''} ${isCurrentPlan ? 'current-active-plan' : ''}`}
              >
                {/* Badge de Taxa no topo direito */}
                <div className="tax-badge">
                  {plan.fee_percent}% DE TAXA
                </div>
                
                {/* Badge "Mais Popular" apenas para PRO */}
                {isPopular && (
                  <div className="popular-badge">Mais Popular</div>
                )}
                
                <div className="pricing-card-header">
                  <h3 className="plan-name">{displayName}</h3>
                  <p className="plan-description">{currentDescription}</p>
                </div>

                <div className="pricing-card-body">
                  <ul className="features-list">
                    {currentFeatures.map((feature, index) => (
                      <li key={index} className="feature-item">
                        <svg 
                          className="check-icon" 
                          width="22" 
                          height="22" 
                          viewBox="0 0 24 24" 
                          fill="none" 
                          stroke="currentColor" 
                          strokeWidth="2"
                        >
                          <polyline points="20 6 9 17 4 12"></polyline>
                        </svg>
                        <span>{feature}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Preço centralizado */}
                <div className="plan-price-section">
                  {isYearly && yearlyPrices[normalizedName] ? (
                    // Plano anual com valores à vista e parcelado
                    <div className="yearly-pricing">
                      <div className="plan-price">
                        <span className="price-amount">
                          R${yearlyPrices[normalizedName].cash.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </span>
                        <span className="price-period">/ANO</span>
                      </div>
                      <div className="installment-price">
                        <span className="installment-label">ou</span>
                        <span className="installment-amount">
                          R${yearlyPrices[normalizedName].installment.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </span>
                        <span className="installment-period">parcelado em até 12x</span>
                      </div>
                    </div>
                  ) : (
                    // Plano mensal ou plano sem valores customizados
                    <div className="plan-price">
                      <span className="price-amount">
                        R${isYearly ? plan.price_yearly.toFixed(2).replace('.', ',') : plan.price_monthly.toFixed(2).replace('.', ',')}
                      </span>
                      <span className="price-period">
                        {isYearly ? '/ANO' : '/MÊS'}
                      </span>
                    </div>
                  )}
                </div>

                <div className="pricing-card-footer">
                  {isCurrentPlan ? (
                    <button
                      className="pricing-button current-plan-button"
                      disabled
                    >
                      Plano Atual
                    </button>
                  ) : (
                    <button
                      className="pricing-button primary"
                      onClick={() => handleGetStarted(planSlug)}
                    >
                      Solicitar Plano
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer Note */}
        <div className="pricing-footer">
          <p className="pricing-disclaimer">
            *Múltiplas cores e tamanhos contam apenas como 1 produto.
          </p>
        </div>
      </div>
    </div>
    </>
  );
};


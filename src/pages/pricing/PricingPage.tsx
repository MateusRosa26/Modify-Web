import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useSubscriptionPlans } from '@hooks/subscription/use-subscription-plans';
import { ROUTES } from '@constants/routes';
import VoltarIcon from '@assets/Icons/Icones Principais/Voltar.svg?url';
import './PricingPage.css';

export const PricingPage: React.FC = () => {
  const navigate = useNavigate();
  const { data: plans = [], isLoading, error } = useSubscriptionPlans();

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

  // Ordenar planos por preço (Free primeiro, depois Plus, depois Pro)
  const sortedPlans = [...plans].sort((a, b) => {
    const order = { 'free': 0, 'plus': 1, 'pro': 2, 'premium': 3 };
    const aOrder = order[a.name.toLowerCase() as keyof typeof order] ?? 999;
    const bOrder = order[b.name.toLowerCase() as keyof typeof order] ?? 999;
    return aOrder - bOrder;
  });

  return (
    <div className="seller-pricing-page">
      <div className="pricing-page-container">
        {/* Page Header */}
        <div className="pricing-page-header">
          <button className="btn-back" onClick={handleBack}>
            <img src={VoltarIcon} alt="Voltar" />
            <span>Voltar</span>
          </button>
          <div className="pricing-header-content">
            <h1 className="pricing-page-title">Planos</h1>
            <p className="pricing-page-subtitle">
              Escolha o plano ideal para sua loja e comece a vender hoje mesmo
            </p>
          </div>
        </div>

        {/* Pricing Cards */}
        <div className="pricing-grid">
          {sortedPlans.map((plan) => {
            const isPopular = plan.is_popular || plan.name.toLowerCase() === 'plus';
            const planSlug = plan.name.toLowerCase().replace(/\s+/g, '-');
            
            return (
              <div 
                key={plan.id} 
                className={`pricing-card ${isPopular ? 'popular' : ''}`}
              >
                {isPopular && (
                  <div className="popular-badge">Mais Popular</div>
                )}
                
                <div className="pricing-card-header">
                  <h3 className="plan-name">{plan.name}</h3>
                  <div className="plan-price">
                    <span className="price-amount">
                      R$ {plan.price_monthly.toFixed(2)}
                    </span>
                    <span className="price-period">/ mês</span>
                  </div>
                  <p className="plan-description">{plan.description}</p>
                </div>

                <div className="pricing-card-body">
                  <ul className="features-list">
                    {plan.features && Array.isArray(plan.features) ? (
                      plan.features.map((feature, index) => (
                        <li key={index} className="feature-item">
                          <svg 
                            className="check-icon" 
                            width="20" 
                            height="20" 
                            viewBox="0 0 24 24" 
                            fill="none" 
                            stroke="currentColor" 
                            strokeWidth="2"
                          >
                            <polyline points="20 6 9 17 4 12"></polyline>
                          </svg>
                          <span>{feature}</span>
                        </li>
                      ))
                    ) : (
                      <li className="feature-item">
                        <svg 
                          className="check-icon" 
                          width="20" 
                          height="20" 
                          viewBox="0 0 24 24" 
                          fill="none" 
                          stroke="currentColor" 
                          strokeWidth="2"
                        >
                          <polyline points="20 6 9 17 4 12"></polyline>
                        </svg>
                        <span>Até {plan.max_products} produtos</span>
                      </li>
                    )}
                    {plan.max_products && (
                      <li className="feature-item">
                        <svg 
                          className="check-icon" 
                          width="20" 
                          height="20" 
                          viewBox="0 0 24 24" 
                          fill="none" 
                          stroke="currentColor" 
                          strokeWidth="2"
                        >
                          <polyline points="20 6 9 17 4 12"></polyline>
                        </svg>
                        <span>Taxa de {plan.fee_percent}% por venda</span>
                      </li>
                    )}
                  </ul>
                </div>

                <div className="pricing-card-footer">
                  <button
                    className={`pricing-button ${isPopular ? 'primary' : 'secondary'}`}
                    onClick={() => handleGetStarted(planSlug)}
                  >
                    {plan.name.toLowerCase() === 'free' ? 'Começar Grátis' : `Assinar ${plan.name}`}
                  </button>
                  {plan.name.toLowerCase() !== 'free' && (
                    <p className="pricing-note">Limites se aplicam</p>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer Note */}
        <div className="pricing-footer">
          <p className="pricing-disclaimer">
            * O uso deve estar em conformidade com nossas políticas. Todos os planos incluem suporte básico.
          </p>
        </div>
      </div>
    </div>
  );
};


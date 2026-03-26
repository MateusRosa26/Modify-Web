import React from 'react';
import { useAnalyticsConsent } from '@hooks/analytics/use-analytics-consent';
import { useAuth } from '@contexts/AuthContext';
import s from './ConsentBanner.module.css';

/**
 * Banner de Consentimento LGPD
 *
 * Exibe um banner de consentimento para coleta de dados conforme a LGPD brasileira.
 * - Se o usuário aceitar: coleta completa de dados pessoais
 * - Se o usuário recusar: coleta 100% anônima (sem dados identificáveis)
 * - Se o usuário estiver logado: não exibe o banner (consentimento implícito via cadastro)
 */
export const ConsentBanner: React.FC = () => {
  const { user } = useAuth();
  const { consent, requestConsent, isLoading } = useAnalyticsConsent();

  // Não exibir banner para usuários logados (consentimento implícito via cadastro)
  if (user) {
    return null;
  }

  // Não exibir banner se o usuário já decidiu
  if (consent !== null) {
    return null;
  }

  const handleAccept = async () => {
    await requestConsent('accept');
  };

  const handleReject = async () => {
    await requestConsent('reject');
  };

  return (
    <div className={s['consent-banner']} role="dialog" aria-labelledby="consent-title" aria-modal="true">
      <div className={s['consent-banner-content']}>
        <div className={s['consent-banner-text']}>
          <h3 id="consent-title" className={s['consent-title']}>
            Consentimento para Coleta de Dados
          </h3>
          <p className={s['consent-description']}>
            Este site coleta dados para melhorar sua experiência, personalizar conteúdo e realizar análises.
            Poderemos usar dados pessoais identificáveis, como endereço IP, localização aproximada e informações
            de navegação, para os fins descritos em nossa{' '}
            <a
              href="/PoliticadePrivacidade.md"
              target="_blank"
              rel="noopener noreferrer"
              className={s['consent-link']}
              aria-label="Abrir Política de Privacidade em nova aba"
            >
              Política de Privacidade
            </a>.
          </p>
          <p className={s['consent-note']}>
            <strong>Importante:</strong> Se você escolher "Não concordo", nenhum dado identificável será coletado —
            apenas dados estritamente anônimos, usados apenas para analytics básicos (sem identificação do usuário).
          </p>
          <p className={s['consent-rights']}>
            Você tem o direito de acessar, corrigir, anonimizar ou excluir seus dados a qualquer momento.
          </p>
        </div>
        <div className={s['consent-banner-actions']}>
          <button
            type="button"
            onClick={handleReject}
            disabled={isLoading}
            className={`${s['consent-button']} ${s['consent-button-reject']}`}
            aria-label="Recusar coleta de dados pessoais"
          >
            Não concordo
          </button>
          <button
            type="button"
            onClick={handleAccept}
            disabled={isLoading}
            className={`${s['consent-button']} ${s['consent-button-accept']}`}
            aria-label="Aceitar coleta de dados pessoais"
          >
            Concordo
          </button>
        </div>
      </div>
    </div>
  );
};

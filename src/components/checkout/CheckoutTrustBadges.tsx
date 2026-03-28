import React from 'react';
import { FiLock, FiShield, FiRefreshCw } from 'react-icons/fi';

export const CheckoutTrustBadges: React.FC = () => (
  <div className="ct-trust" role="complementary" aria-label="Informacoes de seguranca">
    <div className="ct-trust__item">
      <FiLock size={16} />
      <span>Pagamento seguro</span>
    </div>
    <div className="ct-trust__item">
      <FiShield size={16} />
      <span>Dados criptografados</span>
    </div>
    <div className="ct-trust__item">
      <FiRefreshCw size={16} />
      <span>Troca em ate 7 dias</span>
    </div>
  </div>
);

export const CheckoutProcessorBadge: React.FC = () => (
  <p className="ct-payment__security">
    <FiLock size={12} style={{ display: 'inline', verticalAlign: 'middle', marginRight: 4 }} />
    Processado pelo Mercado Pago · PCI DSS
  </p>
);

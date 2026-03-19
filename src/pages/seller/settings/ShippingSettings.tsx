import React, { useState, useEffect } from 'react';
import { useSellerProfile } from '@hooks/seller/use-seller-profile';
import './ShippingSettings.css';

const CARRIERS = [
  { label: 'Correios', value: 'correios' },
  { label: 'Jadlog', value: 'jadlog' },
  { label: 'Loggi', value: 'loggi' },
  { label: 'Azul Cargo', value: 'azul cargo' },
  { label: 'LATAM Cargo', value: 'latam cargo' },
  { label: 'Sequoia', value: 'sequoia' },
  { label: 'J&T Express', value: 'j&t express' },
  { label: 'Buslog', value: 'buslog' },
  { label: 'TNT', value: 'tnt' },
  { label: 'Via Brasil', value: 'via brasil' },
] as const;

export const ShippingSettings: React.FC = () => {
  const { sellerProfile, isLoading, updateSellerProfileAsync, isUpdating } = useSellerProfile();
  const [blocked, setBlocked] = useState<Set<string>>(new Set());
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    if (sellerProfile?.blocked_carriers) {
      setBlocked(new Set(sellerProfile.blocked_carriers));
    }
  }, [sellerProfile?.blocked_carriers]);

  const enabledCount = CARRIERS.length - blocked.size;

  const handleToggle = (carrierValue: string) => {
    setBlocked(prev => {
      const next = new Set(prev);
      if (next.has(carrierValue)) {
        next.delete(carrierValue);
      } else {
        const currentEnabled = CARRIERS.length - prev.size;
        if (currentEnabled <= 1) return prev;
        next.add(carrierValue);
      }
      return next;
    });
    setMessage(null);
  };

  const handleSave = async () => {
    try {
      await updateSellerProfileAsync({ blocked_carriers: Array.from(blocked) });
      setMessage({ type: 'success', text: 'Preferências de frete salvas com sucesso!' });
    } catch {
      setMessage({ type: 'error', text: 'Erro ao salvar preferências. Tente novamente.' });
    }
  };

  if (isLoading) {
    return <div className="shipping-settings"><p>Carregando...</p></div>;
  }

  return (
    <div className="shipping-settings">
      <h1 className="shipping-settings__title">Configurações de Frete</h1>
      <p className="shipping-settings__subtitle">
        Escolha quais transportadoras você aceita para envio dos seus pedidos.
      </p>

      <div className="shipping-settings__warning">
        Se você bloquear muitas transportadoras, alguns compradores podem não ter opção de frete disponível para o endereço deles.
      </div>

      <div className="shipping-settings__list">
        {CARRIERS.map(carrier => {
          const isEnabled = !blocked.has(carrier.value);
          const isLastEnabled = isEnabled && enabledCount <= 1;
          return (
            <div key={carrier.value} className="carrier-row">
              <span className="carrier-row__name">{carrier.label}</span>
              <button
                type="button"
                className={`carrier-row__toggle carrier-row__toggle--${isEnabled ? 'on' : 'off'}${isLastEnabled ? ' carrier-row__toggle--disabled' : ''}`}
                onClick={() => handleToggle(carrier.value)}
                disabled={isLastEnabled}
                title={isLastEnabled ? 'É necessário manter ao menos uma transportadora habilitada' : ''}
              >
                <span className="carrier-row__toggle-knob" />
              </button>
            </div>
          );
        })}
      </div>

      <div className="shipping-settings__actions">
        <button
          className="btn-primary"
          onClick={handleSave}
          disabled={isUpdating}
        >
          {isUpdating ? 'Salvando...' : 'Salvar Preferências'}
        </button>
      </div>

      {message && (
        <div className={`shipping-settings__msg shipping-settings__msg--${message.type}`}>
          {message.text}
        </div>
      )}
    </div>
  );
};

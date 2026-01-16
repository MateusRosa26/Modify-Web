import React, { useState } from 'react';
import { useUserAddresses, type UserAddress } from '@hooks/user/use-user-addresses';
import './CheckoutAddressSection.css';

interface CheckoutAddressSectionProps {
  selectedAddressId: string | null;
  onAddressSelect: (addressId: string) => void;
}

export const CheckoutAddressSection: React.FC<CheckoutAddressSectionProps> = ({
  selectedAddressId,
  onAddressSelect,
}) => {
  const { addresses, isLoading } = useUserAddresses();
  const [showNewAddressForm, setShowNewAddressForm] = useState(false);

  const formatAddress = (address: UserAddress): string => {
    const parts = [
      address.street_address,
      address.address_line_2,
      `${address.city} - ${address.state}`,
      address.postal_code,
    ].filter(Boolean);
    return parts.join(', ');
  };

  if (isLoading) {
    return (
      <div className="checkout-address-section">
        <h3 className="section-title">Endereço de Entrega</h3>
        <p>Carregando endereços...</p>
      </div>
    );
  }

  return (
    <div className="checkout-address-section">
      <h3 className="section-title">Endereço de Entrega</h3>

      {addresses.length === 0 && !showNewAddressForm ? (
        <div className="no-addresses">
          <p>Você ainda não tem endereços cadastrados.</p>
          <button
            className="btn-primary"
            onClick={() => setShowNewAddressForm(true)}
          >
            Adicionar Endereço
          </button>
        </div>
      ) : (
        <>
          <div className="addresses-list">
            {addresses.map((address) => (
              <div
                key={address.id}
                className={`address-card ${selectedAddressId === address.id ? 'selected' : ''}`}
                onClick={() => onAddressSelect(address.id)}
              >
                <div className="address-radio">
                  <input
                    type="radio"
                    name="delivery-address"
                    checked={selectedAddressId === address.id}
                    onChange={() => onAddressSelect(address.id)}
                  />
                </div>
                <div className="address-content">
                  <div className="address-header">
                    <h4>{address.label || address.address_type}</h4>
                    {address.is_default && (
                      <span className="default-badge">Padrão</span>
                    )}
                  </div>
                  <p className="address-text">{formatAddress(address)}</p>
                  {address.recipient_name && (
                    <p className="address-recipient">
                      Recebedor: {address.recipient_name}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>

          {!showNewAddressForm && (
            <button
              className="btn-add-address"
              onClick={() => setShowNewAddressForm(true)}
            >
              + Adicionar Novo Endereço
            </button>
          )}

          {showNewAddressForm && (
            <div className="new-address-note">
              <p>
                Para adicionar um novo endereço, acesse{' '}
                <a href="/user/addresses/new" target="_blank" rel="noopener noreferrer">
                  Meus Endereços
                </a>
                {' '}e depois volte aqui.
              </p>
              <button
                className="btn-secondary"
                onClick={() => setShowNewAddressForm(false)}
              >
                Cancelar
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
};


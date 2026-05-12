import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useUserAddresses } from '@hooks/user/use-user-addresses';
import { AlertModal } from '@components/common/AlertModal';
import { AddressIncompleteBanner, isAddressIncomplete } from '@components/address/AddressIncompleteBanner';
import { FiPlus, FiEdit2, FiTrash2, FiMapPin } from 'react-icons/fi';
import s from './UserAddresses.module.css';

export const UserAddresses: React.FC = () => {
  const navigate = useNavigate();
  const { addresses, isLoading, deleteAddress, setDefaultAddress } = useUserAddresses();
  const [addressToDeleteId, setAddressToDeleteId] = useState<string | null>(null);

  const handleRequestDelete = (addressId: string) => {
    setAddressToDeleteId(addressId);
  };

  const handleConfirmDelete = async () => {
    if (!addressToDeleteId) return;
    setAddressToDeleteId(null);
    try {
      await deleteAddress.mutateAsync(addressToDeleteId);
    } catch (error) {
      console.error('Erro ao deletar endereço:', error);
      alert('Erro ao deletar endereço. Tente novamente.');
    }
  };

  const handleCancelDelete = () => {
    setAddressToDeleteId(null);
  };

  const handleSetDefault = async (addressId: string) => {
    try {
      await setDefaultAddress.mutateAsync(addressId);
    } catch (error) {
      console.error('Erro ao definir endereço padrão:', error);
      alert('Erro ao definir endereço padrão. Tente novamente.');
    }
  };

  if (isLoading) {
    return (
      <div className={s['user-addresses']}>
        <div className="loading-state">
          <div className="loading-spinner"></div>
          <p>Carregando endereços...</p>
        </div>
      </div>
    );
  }

  // Ordenar endereços: padrão primeiro
  const sortedAddresses = [...addresses].sort((a, b) => {
    if (a.is_default) return -1;
    if (b.is_default) return 1;
    return 0;
  });

  return (
    <div className={s['user-addresses']}>
      <h1>Meus Endereços</h1>

      {addresses.length > 0 ? (
        <div className={s['addresses-card']}>
          <div className="section-header">
            <div className={s['section-header-left']}>
              <FiMapPin size={28} className={s['section-icon']} />
              <h2 className="section-title">Endereços Salvos</h2>
            </div>
            <button
              className={s['btn-add-address']}
              onClick={() => navigate('/minha-conta/enderecos/novo')}
            >
              <FiPlus size={18} />
              Adicionar
            </button>
          </div>

          {(() => {
            const defaultAddr = addresses.find((a) => a.is_default) ?? addresses[0];
            return (
              <AddressIncompleteBanner
                show={isAddressIncomplete(defaultAddr)}
                onEdit={() => navigate(`/minha-conta/enderecos/editar/${defaultAddr?.id}`)}
              />
            );
          })()}

          <div className={s['addresses-list']}>
            {sortedAddresses.map((address) => (
              <div key={address.id} className={s['address-item']}>
                <div className={s['address-content']}>
                  <div className={s['address-label-row']}>
                    <h3 className={s['address-label']}>{address.label || 'Endereço'}</h3>
                    {address.is_default ? (
                      <span className={s['default-badge']}>Padrão</span>
                    ) : (
                      <button
                        className={s['btn-set-default']}
                        onClick={() => handleSetDefault(address.id)}
                      >
                        Tornar Padrão
                      </button>
                    )}
                  </div>
                  <div className={s['address-details']}>
                    <p className={s['address-line']}>{address.street_address}</p>
                    {address.address_line_2 && (
                      <p className={s['address-line']}>{address.address_line_2}</p>
                    )}
                    <p className={s['address-line']}>
                      {address.city}, {address.state} — {address.postal_code}
                    </p>
                    {address.recipient_name && (
                      <p className={s['address-recipient']}>Destinatário: {address.recipient_name}</p>
                    )}
                  </div>
                </div>
                <div className={s['address-actions']}>
                  <button
                    className={s['btn-icon']}
                    onClick={() => navigate(`/minha-conta/enderecos/editar/${address.id}`)}
                    title="Editar"
                  >
                    <FiEdit2 size={16} />
                  </button>
                  <button
                    className={`${s['btn-icon']} ${s['btn-icon-danger']}`}
                    onClick={() => handleRequestDelete(address.id)}
                    title="Excluir"
                  >
                    <FiTrash2 size={16} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className={s['empty-card']}>
          <FiMapPin size={48} className={s['empty-icon']} />
          <h2 className={s['empty-title']}>Nenhum endereço cadastrado</h2>
          <p className={s['empty-text']}>Adicione um endereço para facilitar suas compras</p>
          <button
            className={s['btn-add-first']}
            onClick={() => navigate('/minha-conta/enderecos/novo')}
          >
            <FiPlus size={18} />
            Adicionar Endereço
          </button>
        </div>
      )}

      <AlertModal
        isOpen={addressToDeleteId !== null}
        type="warning"
        title="Excluir endereço?"
        message="Tem certeza que deseja excluir este endereço? Esta ação não pode ser desfeita."
        onClose={handleCancelDelete}
        buttonText="Excluir"
        onAction={handleConfirmDelete}
        secondaryButtonText="Cancelar"
        onSecondaryAction={handleCancelDelete}
      />
    </div>
  );
};

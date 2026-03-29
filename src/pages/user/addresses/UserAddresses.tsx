import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useUserAddresses } from '@hooks/user/use-user-addresses';
import { AlertModal } from '@components/common/AlertModal';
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

  const formatAddress = (address: any) => {
    const parts = [
      address.street_address,
      address.address_line_2,
      address.city,
      `${address.state} - ${address.postal_code}`,
      address.country,
    ].filter(Boolean);
    return parts.join(', ');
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
      {addresses.length > 0 && (
        <div className={s['page-actions']}>
          <button
            className={s['btn-add-address']}
            onClick={() => navigate('/minha-conta/enderecos/novo')}
          >
            <FiPlus size={18} />
            Adicionar Endereço
          </button>
        </div>
      )}

      {/* Addresses List */}
      {addresses.length > 0 ? (
        <div className={s['addresses-list']}>
          {sortedAddresses.map((address) => (
            <div
              key={address.id}
              className={s['address-card']}
            >
              <div className={s['address-header']}>
                <div className={s['address-label-section']}>
                  <FiMapPin size={20} className={s['address-icon']} />
                  <div>
                    <h3 className={s['address-label']}>{address.label || 'Endereço'}</h3>
                  </div>
                </div>
                <div className={s['address-header-right']}>
                  {address.is_default ? (
                    <span className={s['default-badge']}>Endereço Padrão</span>
                  ) : (
                    <button
                      className={s['btn-set-default-badge']}
                      onClick={() => handleSetDefault(address.id)}
                      title="Tornar Padrão"
                    >
                      Tornar Padrão
                    </button>
                  )}
                  <div className={s['address-actions']}>
                    <button
                      className={s['btn-icon']}
                      onClick={() => navigate(`/minha-conta/enderecos/editar/${address.id}`)}
                      title="Editar"
                    >
                      <FiEdit2 size={18} />
                    </button>
                    <button
                      className={`${s['btn-icon']} ${s['btn-icon-danger']}`}
                      onClick={() => handleRequestDelete(address.id)}
                      title="Excluir"
                    >
                      <FiTrash2 size={18} />
                    </button>
                  </div>
                </div>
              </div>

              <div className={s['address-details']}>
                <p className={s['address-text']}>{formatAddress(address)}</p>
                {address.recipient_name && (
                  <p className={s['address-recipient']}>Destinatário: {address.recipient_name}</p>
                )}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="empty-state">
          <FiMapPin size={48} className={s['empty-icon']} />
          <h2>Nenhum endereço cadastrado</h2>
          <p>Adicione um endereço para facilitar suas compras</p>
          <button
            className="btn-primary"
            onClick={() => navigate('/minha-conta/enderecos/novo')}
          >
            <FiPlus size={20} />
            Adicionar Endereço
          </button>
        </div>
      )}

      {/* Floating Action Button */}
      {addresses.length > 0 && (
        <button
          className={s.fab}
          onClick={() => navigate('/minha-conta/enderecos/novo')}
          title="Adicionar novo endereço"
        >
          <FiPlus size={24} />
        </button>
      )}

      {/* Modal de confirmação de exclusão de endereço */}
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


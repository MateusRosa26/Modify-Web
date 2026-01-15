import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useUserAddresses } from '@hooks/user/use-user-addresses';
import { FiPlus, FiEdit2, FiTrash2, FiMapPin, FiCheck } from 'react-icons/fi';
import './UserAddresses.css';

export const UserAddresses: React.FC = () => {
  const navigate = useNavigate();
  const { addresses, isLoading, deleteAddress, setDefaultAddress } = useUserAddresses();

  const handleDelete = async (addressId: string) => {
    if (window.confirm('Tem certeza que deseja excluir este endereço?')) {
      try {
        await deleteAddress.mutateAsync(addressId);
      } catch (error) {
        console.error('Erro ao deletar endereço:', error);
        alert('Erro ao deletar endereço. Tente novamente.');
      }
    }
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
      <div className="user-addresses">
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
    <div className="user-addresses">
      <h1>Meus Endereços</h1>
      {addresses.length > 0 && (
        <div className="page-actions">
          <button
            className="btn-add-address"
            onClick={() => navigate('/user/addresses/new')}
          >
            <FiPlus size={18} />
            Adicionar Endereço
          </button>
        </div>
      )}

      {/* Addresses List */}
      {addresses.length > 0 ? (
        <div className="addresses-list">
          {sortedAddresses.map((address) => (
            <div 
              key={address.id} 
              className={`address-card ${address.is_default ? 'address-card-default' : ''}`}
            >
              <div className="address-header">
                <div className="address-label-section">
                  <FiMapPin size={20} className="address-icon" />
                  <div>
                    <h3 className="address-label">{address.label || 'Endereço'}</h3>
                    {address.is_default && (
                      <span className="default-badge">Endereço Padrão</span>
                    )}
                  </div>
                </div>
                <div className="address-actions">
                  <button
                    className="btn-icon"
                    onClick={() => navigate(`/user/addresses/edit/${address.id}`)}
                    title="Editar"
                  >
                    <FiEdit2 size={18} />
                  </button>
                  <button
                    className="btn-icon btn-icon-danger"
                    onClick={() => handleDelete(address.id)}
                    title="Excluir"
                  >
                    <FiTrash2 size={18} />
                  </button>
                </div>
              </div>

              <div className="address-details">
                <p className="address-text">{formatAddress(address)}</p>
                {address.recipient_name && (
                  <p className="address-recipient">Destinatário: {address.recipient_name}</p>
                )}
              </div>

              {!address.is_default && (
                <div className="address-footer">
                  <button
                    className="btn-set-default"
                    onClick={() => handleSetDefault(address.id)}
                  >
                    <FiCheck size={16} />
                    Tornar Padrão
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      ) : (
        <div className="empty-state">
          <FiMapPin size={48} className="empty-icon" />
          <h2>Nenhum endereço cadastrado</h2>
          <p>Adicione um endereço para facilitar suas compras</p>
          <button
            className="btn-primary"
            onClick={() => navigate('/user/addresses/new')}
          >
            <FiPlus size={20} />
            Adicionar Endereço
          </button>
        </div>
      )}

      {/* Floating Action Button */}
      {addresses.length > 0 && (
        <button
          className="fab"
          onClick={() => navigate('/user/addresses/new')}
          title="Adicionar novo endereço"
        >
          <FiPlus size={24} />
        </button>
      )}
    </div>
  );
};


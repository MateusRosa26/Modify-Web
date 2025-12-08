import React, { useState } from 'react';
import { useDiscounts } from '../../../hooks/discounts/useDiscounts';
import { DiscountForm } from '../../discount/DiscountForm/DiscountForm';

interface ProductActionsProps {
  product: {
    id: string;
    name: string;
    price: number;
    sale_price?: number;
    status: string;
    hasDiscount?: boolean;
  };
  onStatusChange?: (productId: string, newStatus: string) => void;
  onDelete?: (productId: string) => void;
  onEdit?: (productId: string) => void;
  isToggling?: boolean;
  isDeleting?: boolean;
  showDiscountActions?: boolean;
}

export const ProductActions: React.FC<ProductActionsProps> = ({
  product,
  onStatusChange,
  onDelete,
  onEdit,
  isToggling = false,
  isDeleting = false,
  showDiscountActions = true
}) => {
  const [showDiscountModal, setShowDiscountModal] = useState(false);
  
  const {
    removeDiscount,
    isRemovingDiscount
  } = useDiscounts();

  const handleToggleStatus = () => {
    if (onStatusChange) {
      // Mapear DISCONTINUED (do banco) para INACTIVE (na UI) e vice-versa
      const isActive = product.status === 'ACTIVE';
      const newStatus = isActive ? 'INACTIVE' : 'ACTIVE';
      onStatusChange(product.id, newStatus);
    }
  };

  const handleDelete = () => {
    if (onDelete && window.confirm(`Tem certeza que deseja deletar "${product.name}"?`)) {
      onDelete(product.id);
    }
  };

  const handleEdit = () => {
    if (onEdit) {
      onEdit(product.id);
    }
  };

  const handleRemoveDiscount = async () => {
    if (window.confirm('Tem certeza que deseja remover o desconto deste produto?')) {
      try {
        await removeDiscount([product.id]);
      } catch (error) {
        console.error('Erro ao remover desconto:', error);
      }
    }
  };

  const handleDiscountSuccess = () => {
    setShowDiscountModal(false);
  };

  const handleDiscountCancel = () => {
    setShowDiscountModal(false);
  };

  return (
    <div className="product-actions">
      {/* Primary Actions */}
      <div className="primary-actions">
        {onEdit && (
          <button
            className="btn-sm btn-outline"
            onClick={handleEdit}
            title="Editar produto"
          >
            ✏️ Editar
          </button>
        )}

        <button
          className="btn-sm btn-outline"
          onClick={handleToggleStatus}
          disabled={isToggling}
          title={product.status === 'ACTIVE' ? 'Desativar produto' : 'Ativar produto'}
        >
          {isToggling ? '⏳' : product.status === 'ACTIVE' ? '⏸️ Desativar' : '▶️ Ativar'}
        </button>
      </div>

      {/* Discount Actions */}
      {showDiscountActions && (
        <div className="discount-actions">
          {product.hasDiscount ? (
            <button
              className="btn-sm btn-danger"
              onClick={handleRemoveDiscount}
              disabled={isRemovingDiscount}
              title="Remover desconto"
            >
              {isRemovingDiscount ? '⏳' : '💰 Remover Desconto'}
            </button>
          ) : (
            <button
              className="btn-sm btn-primary"
              onClick={() => setShowDiscountModal(true)}
              title="Aplicar desconto"
            >
              💰 Aplicar Desconto
            </button>
          )}
        </div>
      )}

      {/* Danger Actions */}
      <div className="danger-actions">
        {onDelete && (
          <button
            className="btn-sm btn-danger"
            onClick={handleDelete}
            disabled={isDeleting}
            title="Deletar produto"
          >
            {isDeleting ? '⏳' : '🗑️ Deletar'}
          </button>
        )}
      </div>

      {/* Discount Modal */}
      {showDiscountModal && (
        <DiscountForm
          productIds={[product.id]}
          onSuccess={handleDiscountSuccess}
          onCancel={handleDiscountCancel}
          isOpen={showDiscountModal}
        />
      )}
    </div>
  );
};

// Componente para ações em lote
interface BulkProductActionsProps {
  selectedProducts: string[];
  onClearSelection: () => void;
  onApplyDiscount: (productIds: string[]) => void;
  onRemoveDiscount: (productIds: string[]) => void;
  onToggleStatus: (productIds: string[], newStatus: string) => void;
  onDelete: (productIds: string[]) => void;
  isProcessing?: boolean;
}

export const BulkProductActions: React.FC<BulkProductActionsProps> = ({
  selectedProducts,
  onClearSelection,
  onRemoveDiscount,
  onToggleStatus,
  onDelete,
  isProcessing = false
}) => {
  const [showDiscountModal, setShowDiscountModal] = useState(false);

  const handleApplyDiscount = () => {
    setShowDiscountModal(true);
  };

  const handleRemoveDiscount = () => {
    if (window.confirm(`Remover desconto de ${selectedProducts.length} produto(s)?`)) {
      onRemoveDiscount(selectedProducts);
    }
  };

  const handleToggleStatus = (newStatus: string) => {
    const action = newStatus === 'ACTIVE' ? 'ativar' : 'desativar';
    if (window.confirm(`${action} ${selectedProducts.length} produto(s)?`)) {
      onToggleStatus(selectedProducts, newStatus);
    }
  };

  const handleDelete = () => {
    if (window.confirm(`Deletar ${selectedProducts.length} produto(s)? Esta ação não pode ser desfeita.`)) {
      onDelete(selectedProducts);
    }
  };

  const handleDiscountSuccess = () => {
    setShowDiscountModal(false);
    onClearSelection();
  };

  const handleDiscountCancel = () => {
    setShowDiscountModal(false);
  };

  if (selectedProducts.length === 0) {
    return null;
  }

  return (
    <div className="bulk-actions">
      <div className="bulk-info">
        <span className="selection-count">
          {selectedProducts.length} produto(s) selecionado(s)
        </span>
        <button
          className="btn-sm btn-outline"
          onClick={onClearSelection}
        >
          ✕ Cancelar
        </button>
      </div>

      <div className="bulk-buttons">
        <button
          className="btn-sm btn-primary"
          onClick={handleApplyDiscount}
          disabled={isProcessing}
        >
          💰 Aplicar Desconto
        </button>

        <button
          className="btn-sm btn-secondary"
          onClick={() => handleToggleStatus('ACTIVE')}
          disabled={isProcessing}
        >
          ▶️ Ativar
        </button>

        <button
          className="btn-sm btn-secondary"
          onClick={() => handleToggleStatus('INACTIVE')}
          disabled={isProcessing}
        >
          ⏸️ Desativar
        </button>

        <button
          className="btn-sm btn-danger"
          onClick={handleRemoveDiscount}
          disabled={isProcessing}
        >
          💰 Remover Desconto
        </button>

        <button
          className="btn-sm btn-danger"
          onClick={handleDelete}
          disabled={isProcessing}
        >
          🗑️ Deletar
        </button>
      </div>

      {/* Discount Modal */}
      {showDiscountModal && (
        <DiscountForm
          productIds={selectedProducts}
          onSuccess={handleDiscountSuccess}
          onCancel={handleDiscountCancel}
          isOpen={showDiscountModal}
        />
      )}
    </div>
  );
};

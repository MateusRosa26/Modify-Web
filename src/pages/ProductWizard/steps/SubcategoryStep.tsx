import React from 'react';
import { useProductSubcategories } from '../../../hooks/product/use-product-categories';

interface StepProps {
  data: any; // Usar WizardData do useProductWizard
  onUpdate: (updates: any) => void;
  onNext: () => void;
  onPrevious: () => void;
  errors: any;
  isLoading: boolean;
}

export const SubcategoryStep: React.FC<StepProps> = ({
  data,
  onUpdate,
  onNext,
  onPrevious,
  errors,
  isLoading
}) => {
  console.log('🔍 SubcategoryStep - data.categoryId:', data.categoryId);
  const { data: subcategories, isLoading: subcategoriesLoading, error: subcategoriesError } = useProductSubcategories(data.categoryId);

  const handleSubcategorySelect = (subcategoryId: string, subcategoryName: string) => {
    onUpdate({ 
      subcategoryId, 
      subcategoryName 
    });
  };

  if (subcategoriesLoading) {
    return (
      <div className="subcategory-step">
        <div className="step-header">
          <h3>Subcategoria</h3>
          <p>Carregando subcategorias...</p>
        </div>
        <div className="loading-spinner">
          <div className="spinner"></div>
        </div>
      </div>
    );
  }

  if (subcategoriesError) {
    return (
      <div className="subcategory-step">
        <div className="step-header">
          <h3>Subcategoria</h3>
          <p>Erro ao carregar subcategorias</p>
        </div>
        <div className="error-message">
          <p>Erro: {subcategoriesError.message}</p>
        </div>
      </div>
    );
  }

  if (!subcategories || subcategories.length === 0) {
    return (
      <div className="subcategory-step">
        <div className="step-header">
          <h3>Subcategoria</h3>
          <p>Nenhuma subcategoria encontrada para esta categoria</p>
        </div>
        <div className="step-tip">
          <div className="tip-icon">ℹ️</div>
          <div className="tip-content">
            <strong>Info:</strong> Esta categoria não possui subcategorias. Você pode prosseguir.
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="subcategory-step">
      <div className="step-header">
        <h3>Subcategoria</h3>
        <p>Qual subcategoria melhor descreve seu produto?</p>
        <p className="step-description">
          Baseado na categoria <strong>{data.categoryName}</strong>, aqui estão as subcategorias disponíveis
        </p>
      </div>

      <div className="subcategory-options">
        {subcategories.map((subcategory) => (
          <div 
            key={subcategory.id}
            className={`subcategory-option ${data.subcategoryId === subcategory.id ? 'selected' : ''}`}
            onClick={() => handleSubcategorySelect(subcategory.id, subcategory.name)}
          >
            <div className="subcategory-icon">
              <span>{subcategory.icon || '📦'}</span>
            </div>
            <div className="subcategory-info">
              <h4>{subcategory.name}</h4>
              {subcategory.description && (
                <p className="subcategory-description">{subcategory.description}</p>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Dica */}
      <div className="step-tip">
        <div className="tip-icon">💡</div>
        <div className="tip-content">
          <strong>Dica:</strong> Escolha a subcategoria mais específica para o seu produto. Isso ajuda os compradores a encontrá-lo mais facilmente.
        </div>
      </div>
    </div>
  );
};



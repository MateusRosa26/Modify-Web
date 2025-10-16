// =====================================================
// PASSO 2: SELEÇÃO DE CATEGORIA
// =====================================================

import React from 'react';
import { useProductCategories } from '../../../hooks/product/use-product-categories';

interface StepProps {
  data: any;
  onUpdate: (updates: any) => void;
  onNext: () => void;
  onPrevious: () => void;
  errors: any;
  isLoading: boolean;
}

export const CategoryStep: React.FC<StepProps> = ({
  data,
  onUpdate,
  onNext,
  onPrevious,
  errors,
  isLoading
}) => {
  console.log('🔍 CategoryStep - data.gender:', data.gender);
  const { data: categories, isLoading: categoriesLoading, error: categoriesError } = useProductCategories(data.gender);

  const handleCategorySelect = (categoryId: string, categoryName: string) => {
    onUpdate({ 
      categoryId, 
      categoryName 
    });
  };

  if (categoriesLoading) {
    return (
      <div className="category-step">
        <div className="step-header">
          <h3>Categoria</h3>
          <p>Carregando categorias...</p>
        </div>
        <div className="loading-spinner">
          <div className="spinner"></div>
        </div>
      </div>
    );
  }

  if (categoriesError) {
    return (
      <div className="category-step">
        <div className="step-header">
          <h3>Categoria</h3>
          <p>Erro ao carregar categorias</p>
        </div>
        <div className="error-message">
          <p>Erro: {categoriesError.message}</p>
        </div>
      </div>
    );
  }


  return (
    <div className="category-step">
      <div className="step-header">
        <h3>Categoria</h3>
        <p>Qual categoria melhor descreve seu produto?</p>
        <p className="step-description">
          Baseado no gênero <strong>{data.gender}</strong>, aqui estão as categorias disponíveis
        </p>
      </div>

      <div className="category-options">
        {categories?.map((category) => (
          <div 
            key={category.id}
            className={`category-option ${data.categoryId === category.id ? 'selected' : ''}`}
            onClick={() => handleCategorySelect(category.id, category.name)}
          >
            <div className="category-icon">
              <span>{category.icon || '📦'}</span>
            </div>
            <div className="category-info">
              <h4>{category.name}</h4>
            </div>
          </div>
        ))}
      </div>

      {/* Dica */}
      <div className="step-tip">
        <div className="tip-icon">💡</div>
        <div className="tip-content">
          <strong>Dica:</strong> Escolha a categoria que melhor representa seu produto. 
          Isso ajuda os clientes a encontrar exatamente o que procuram.
        </div>
      </div>

      {/* Erros */}
      {errors.categoryId && (
        <div className="error-message">
          {errors.categoryId.map((error: string, index: number) => (
            <p key={index}>{error}</p>
          ))}
        </div>
      )}
    </div>
  );
};

import React from 'react';

// Import do ícone de dica
import DicaIcon from '@assets/Icons/Cadastro de Produto/Dica.svg?url';

interface StepProps {
  data: any; // Usar WizardData do useProductWizard
  onUpdate: (updates: any) => void;
  onNext?: () => void;
  onPrevious?: () => void;
  errors: any;
  isLoading?: boolean;
}

export const BasicInfoStep: React.FC<StepProps> = ({
  data,
  onUpdate,
  errors
}) => {
  const handleInputChange = (field: string, value: any) => {
    onUpdate({ [field]: value });
  };

  const handlePriceChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    
    // Remove tudo que não é número
    const cleanValue = value.replace(/\D/g, '');
    
    // Se vazio, define como 0
    if (cleanValue === '') {
      onUpdate({ price: 0 });
      return;
    }
    
    // Converte para número e divide por 100 (centavos para reais)
    const numericValue = parseFloat(cleanValue) / 100;
    onUpdate({ price: numericValue });
  };

  return (
    <div className="basic-info-step">
      <div className="step-header">
        <p className="step-subtitle">Preencha os dados essenciais do seu produto</p>
        <h3>Informações Básicas</h3>
      </div>

      <div className="form-grid">
        {/* Nome do Produto */}
        <div className="form-group full-width">
          <label htmlFor="name" className="form-label">
            Nome do produto *
          </label>
          <input
            type="text"
            id="name"
            className="form-input"
            value={data.name}
            onChange={(e) => handleInputChange('name', e.target.value)}
            placeholder="Ex: Vestido Floral de Verão"
            required
          />
          {errors.name && (
            <div className="form-error">{errors.name.join(', ')}</div>
          )}
        </div>

        {/* Descrição */}
        <div className="form-group full-width">
          <label htmlFor="description" className="form-label">
            Descrição *
          </label>
          <textarea
            id="description"
            className="form-textarea"
            value={data.description}
            onChange={(e) => handleInputChange('description', e.target.value)}
            placeholder="Descreva seu produto com detalhes..."
            rows={4}
            required
          />
          {errors.description && (
            <div className="form-error">{errors.description.join(', ')}</div>
          )}
        </div>

        {/* Preço */}
        <div className="form-group">
          <label htmlFor="price" className="form-label">
            Preço (R$) *
          </label>
          <input
            type="text"
            id="price"
            className="form-input"
            value={data.price ? data.price.toFixed(2).replace('.', ',') : ''}
            onChange={handlePriceChange}
            placeholder="0,00"
            required
          />
          {errors.price && (
            <div className="form-error">{errors.price.join(', ')}</div>
          )}
        </div>


        {/* Cuidados de Conservação */}
        <div className="form-group full-width">
          <label htmlFor="cuidadosConservacao" className="form-label">
            Cuidados de conservação
          </label>
          <textarea
            id="cuidadosConservacao"
            className="form-textarea"
            value={data.cuidadosConservacao || ''}
            onChange={(e) => handleInputChange('cuidadosConservacao', e.target.value)}
            placeholder="Ex: Lavar à mão, não usar alvejante..."
            rows={2}
          />
        </div>

        {/* Tipo de Estampa */}
        <div className="form-group full-width">
          <label htmlFor="tipoEstampa" className="form-label">
            Tipo de estampa
          </label>
          <select
            id="tipoEstampa"
            className="form-select"
            value={data.tipoEstampa || ''}
            onChange={(e) => handleInputChange('tipoEstampa', e.target.value)}
          >
            <option value="">Selecione o tipo de estampa</option>
            <option value="LISA">Lisa (sem estampa)</option>
            <option value="ESTAMPADA">Estampada</option>
            <option value="LISTRADA">Listrada</option>
            <option value="XADREZ">Xadrez</option>
            <option value="PONTO">Ponto</option>
            <option value="OUTRO">Outro</option>
          </select>
        </div>
      </div>


      {/* Dica */}
      <div className="step-tip">
        <div className="tip-icon">
          <img src={DicaIcon} alt="Dica" />
        </div>
        <div className="tip-content">
          <strong>Dica:</strong> Seja específico na descrição e preço. Essas informações ajudam os compradores a entender melhor seu produto.
        </div>
      </div>
    </div>
  );
};

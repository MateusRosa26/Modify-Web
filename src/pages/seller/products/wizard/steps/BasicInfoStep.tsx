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
    // Limitar caracteres conforme o campo
    if (field === 'name' && value.length > 70) {
      return; // Não atualiza se exceder 70 caracteres
    }
    if (field === 'description' && value.length > 500) {
      return; // Não atualiza se exceder 500 caracteres
    }
    if (field === 'cuidadosConservacao' && value.length > 200) {
      return; // Não atualiza se exceder 200 caracteres
    }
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
        <h3>Informações Básicas</h3>
        <p>Preencha os dados essenciais do seu produto</p>
        <p className="step-description">
          Conte mais sobre o produto que você está cadastrando
        </p>
      </div>

      <div className="form-grid">
        {/* Nome do Produto */}
        <div className="form-group full-width">
          <label htmlFor="name" className="form-label">
            Nome do produto * <span style={{ color: '#718096', fontSize: '14px', fontWeight: 'normal' }}>(máximo 70 caracteres)</span>
          </label>
          <input
            type="text"
            id="name"
            className="form-input"
            value={data.name || ''}
            onChange={(e) => handleInputChange('name', e.target.value)}
            placeholder="Ex: Vestido Floral de Verão"
            maxLength={70}
            required
          />
          <div style={{ textAlign: 'right', fontSize: '12px', color: '#718096', marginTop: '4px' }}>
            {(data.name || '').length}/70 caracteres
          </div>
          {errors.name && (
            <div className="form-error">{errors.name.join(', ')}</div>
          )}
        </div>

        {/* Descrição */}
        <div className="form-group full-width">
          <label htmlFor="description" className="form-label">
            Descrição * <span style={{ color: '#718096', fontSize: '14px', fontWeight: 'normal' }}>(máximo 500 caracteres)</span>
          </label>
          <textarea
            id="description"
            className="form-textarea"
            value={data.description || ''}
            onChange={(e) => handleInputChange('description', e.target.value)}
            placeholder="Descreva detalhadamente seu produto, conte sobre tecido, caimento e inspiração da peça!"
            rows={4}
            maxLength={500}
            required
          />
          <div style={{ textAlign: 'right', fontSize: '12px', color: '#718096', marginTop: '4px' }}>
            {(data.description || '').length}/500 caracteres
          </div>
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
            Cuidados de conservação <span style={{ color: '#718096', fontSize: '14px', fontWeight: 'normal' }}>(máximo 200 caracteres)</span>
          </label>
          <textarea
            id="cuidadosConservacao"
            className="form-textarea"
            value={data.cuidadosConservacao || ''}
            onChange={(e) => handleInputChange('cuidadosConservacao', e.target.value)}
            placeholder="Ex: Lavar à mão, não usar alvejante, passar ferro em temperatura baixa..."
            rows={2}
            maxLength={200}
          />
          <div style={{ textAlign: 'right', fontSize: '12px', color: '#718096', marginTop: '4px' }}>
            {(data.cuidadosConservacao || '').length}/200 caracteres
          </div>
        </div>
      </div>


      {/* Dica */}
      <div className="step-tip">
        <div className="tip-icon">
          <img src={DicaIcon} alt="Dica" />
        </div>
        <div className="tip-content">
          <strong>Dica:</strong> Descrições completas ajudam o cliente a decidir e reduzem devoluções.
        </div>
      </div>
    </div>
  );
};

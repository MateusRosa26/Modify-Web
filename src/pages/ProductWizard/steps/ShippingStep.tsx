import React, { useState, useEffect } from 'react';
import type { WizardData } from '../../../types/wizard';
import '../ShippingStep.css';

interface ShippingStepProps {
  data: WizardData;
  onUpdate: (updates: Partial<WizardData>) => void;
  onNext: () => void;
  onPrevious: () => void;
  errors: Record<string, string[]>;
  isLoading: boolean;
}

interface ShippingData {
  weight: number;
  packageLength: number;
  packageWidth: number;
  packageHeight: number;
  packageType: string;
  fragility: string;
  shippingInstructions: string;
}

const PACKAGE_TYPES = [
  { value: 'box', label: 'Caixa', icon: '📦' },
  { value: 'envelope', label: 'Envelope', icon: '✉️' },
  { value: 'bag', label: 'Sacola', icon: '🛍️' },
  { value: 'tube', label: 'Tubo', icon: '🎁' },
  { value: 'flat', label: 'Plano', icon: '📄' }
];

const FRAGILITY_LEVELS = [
  { value: 'fragile', label: 'Frágil', icon: '⚠️', description: 'Requer cuidado especial' },
  { value: 'normal', label: 'Normal', icon: '✅', description: 'Resistente ao manuseio' },
  { value: 'robust', label: 'Robusto', icon: '💪', description: 'Muito resistente' }
];

export const ShippingStep: React.FC<ShippingStepProps> = ({ 
  data, 
  onUpdate, 
  onNext, 
  onPrevious, 
  errors, 
  isLoading 
}) => {
  const [shippingData, setShippingData] = useState<ShippingData>({
    weight: data.shippingData?.weight || 0,
    packageLength: data.shippingData?.packageLength || 0,
    packageWidth: data.shippingData?.packageWidth || 0,
    packageHeight: data.shippingData?.packageHeight || 0,
    packageType: data.shippingData?.packageType || '',
    fragility: data.shippingData?.fragility || '',
    shippingInstructions: data.shippingData?.shippingInstructions || ''
  });

  const [localErrors, setLocalErrors] = useState<Record<string, string>>({});

  // Sincronizar com dados existentes do wizard
  useEffect(() => {
    if (data.shippingData) {
      setShippingData(data.shippingData);
    }
  }, [data.shippingData]);

  // Atualizar dados do wizard quando shippingData mudar
  useEffect(() => {
    onUpdate({ shippingData });
  }, [shippingData, onUpdate]);

  const handleInputChange = (field: keyof ShippingData, value: string | number) => {
    setShippingData(prev => ({
      ...prev,
      [field]: value
    }));

    // Limpar erro local quando usuário começar a digitar
    if (localErrors[field]) {
      setLocalErrors(prev => ({
        ...prev,
        [field]: ''
      }));
    }
  };

  const validateField = (field: keyof ShippingData, value: string | number): string => {
    switch (field) {
      case 'weight':
        if (!value || Number(value) <= 0) return 'Peso deve ser maior que 0';
        if (Number(value) > 50000) return 'Peso máximo: 50kg';
        return '';
      
      case 'packageLength':
      case 'packageWidth':
      case 'packageHeight':
        if (!value || Number(value) <= 0) return 'Dimensão deve ser maior que 0';
        if (Number(value) > 200) return 'Dimensão máxima: 200cm';
        return '';
      
      case 'packageType':
        // Campo opcional - sem validação obrigatória
        return '';
      
      case 'fragility':
        // Campo opcional - sem validação obrigatória
        return '';
      
      default:
        return '';
    }
  };

  const validateAllFields = (): boolean => {
    const newErrors: Record<string, string> = {};
    let isValid = true;

    // Validar apenas campos obrigatórios: dimensões e peso
    const requiredFields: (keyof ShippingData)[] = ['weight', 'packageLength', 'packageWidth', 'packageHeight'];
    
    requiredFields.forEach(field => {
      const error = validateField(field, shippingData[field]);
      if (error) {
        newErrors[field] = error;
        isValid = false;
      }
    });

    setLocalErrors(newErrors);
    return isValid;
  };

  const calculateVolume = (): number => {
    const { packageLength, packageWidth, packageHeight } = shippingData;
    return (packageLength * packageWidth * packageHeight) / 1000000; // Converter para m³
  };

  const calculateVolumetricWeight = (): number => {
    const volume = calculateVolume();
    return volume * 167; // Fator de conversão padrão (kg/m³)
  };

  const volume = calculateVolume();
  const volumetricWeight = calculateVolumetricWeight();

  return (
    <div className="shipping-step">
      <div className="step-header">
        <h2>📦 Informações de Envio</h2>
        <p>Defina as dimensões e características do pacote para cálculo de frete.</p>
      </div>

      <div className="shipping-form">
        {/* Dimensões do Pacote */}
        <div className="form-section">
          <h3>📏 Dimensões do Pacote <span className="required">*</span></h3>
          <p>Informe as dimensões da embalagem em centímetros. <strong>Campo obrigatório.</strong></p>
          
          <div className="dimensions-grid">
            <div className="input-group">
              <label htmlFor="package-length">Comprimento (cm)</label>
              <input
                id="package-length"
                type="number"
                value={shippingData.packageLength || ''}
                onChange={(e) => handleInputChange('packageLength', parseFloat(e.target.value) || 0)}
                min="0"
                max="200"
                step="0.1"
                className={localErrors.packageLength ? 'error' : ''}
                placeholder="Ex: 30"
              />
              {localErrors.packageLength && (
                <span className="error-message">{localErrors.packageLength}</span>
              )}
            </div>

            <div className="input-group">
              <label htmlFor="package-width">Largura (cm)</label>
              <input
                id="package-width"
                type="number"
                value={shippingData.packageWidth || ''}
                onChange={(e) => handleInputChange('packageWidth', parseFloat(e.target.value) || 0)}
                min="0"
                max="200"
                step="0.1"
                className={localErrors.packageWidth ? 'error' : ''}
                placeholder="Ex: 20"
              />
              {localErrors.packageWidth && (
                <span className="error-message">{localErrors.packageWidth}</span>
              )}
            </div>

            <div className="input-group">
              <label htmlFor="package-height">Altura (cm)</label>
              <input
                id="package-height"
                type="number"
                value={shippingData.packageHeight || ''}
                onChange={(e) => handleInputChange('packageHeight', parseFloat(e.target.value) || 0)}
                min="0"
                max="200"
                step="0.1"
                className={localErrors.packageHeight ? 'error' : ''}
                placeholder="Ex: 10"
              />
              {localErrors.packageHeight && (
                <span className="error-message">{localErrors.packageHeight}</span>
              )}
            </div>
          </div>

          {/* Cálculo de Volume */}
          {shippingData.packageLength > 0 && shippingData.packageWidth > 0 && shippingData.packageHeight > 0 && (
            <div className="volume-calculation">
              <div className="calculation-item">
                <span className="label">Volume da Embalagem:</span>
                <span className="value">{volume.toFixed(4)} m³</span>
              </div>
              <div className="calculation-item">
                <span className="label">Peso Volumétrico (teórico):</span>
                <span className="value">{volumetricWeight.toFixed(2)} kg</span>
              </div>
              <div className="calculation-info">
                <small>
                  💡 <strong>Peso Volumétrico:</strong> Cálculo teórico (não é peso real da embalagem). 
                  Transportadoras cobram o maior valor entre peso real e peso volumétrico.
                </small>
              </div>
            </div>
          )}
        </div>

        {/* Peso do Produto */}
        <div className="form-section">
          <h3>⚖️ Peso do Produto <span className="required">*</span></h3>
          <p>Informe o peso aproximado do produto em gramas. <strong>Campo obrigatório.</strong></p>
          
          <div className="input-group">
            <label htmlFor="weight">Peso (gramas)</label>
            <input
              id="weight"
              type="number"
              value={shippingData.weight || ''}
              onChange={(e) => handleInputChange('weight', parseFloat(e.target.value) || 0)}
              min="0"
              max="50000"
              step="1"
              className={localErrors.weight ? 'error' : ''}
              placeholder="Ex: 500"
            />
            {localErrors.weight && (
              <span className="error-message">{localErrors.weight}</span>
            )}
            <small>Máximo: 50kg (50.000g)</small>
          </div>
        </div>

        {/* Tipo de Embalagem */}
        <div className="form-section">
          <h3>📦 Tipo de Embalagem <span className="optional">(Opcional)</span></h3>
          <p>Selecione o tipo de embalagem mais adequado. <em>Campo opcional.</em></p>
          
          <div className="package-types">
            {PACKAGE_TYPES.map(type => (
              <label key={type.value} className={`package-type-option ${shippingData.packageType === type.value ? 'selected' : ''}`}>
                <input
                  type="radio"
                  name="packageType"
                  value={type.value}
                  checked={shippingData.packageType === type.value}
                  onChange={(e) => handleInputChange('packageType', e.target.value)}
                />
                <div className="package-type-content">
                  <span className="icon">{type.icon}</span>
                  <span className="label">{type.label}</span>
                </div>
              </label>
            ))}
          </div>
          {localErrors.packageType && (
            <span className="error-message">{localErrors.packageType}</span>
          )}
        </div>

        {/* Nível de Fragilidade */}
        <div className="form-section">
          <h3>⚠️ Nível de Fragilidade <span className="optional">(Opcional)</span></h3>
          <p>Selecione o nível de cuidado necessário para o envio. <em>Campo opcional.</em></p>
          
          <div className="fragility-levels">
            {FRAGILITY_LEVELS.map(level => (
              <label key={level.value} className={`fragility-option ${shippingData.fragility === level.value ? 'selected' : ''}`}>
                <input
                  type="radio"
                  name="fragility"
                  value={level.value}
                  checked={shippingData.fragility === level.value}
                  onChange={(e) => handleInputChange('fragility', e.target.value)}
                />
                <div className="fragility-content">
                  <span className="icon">{level.icon}</span>
                  <div className="text-content">
                    <span className="label">{level.label}</span>
                    <span className="description">{level.description}</span>
                  </div>
                </div>
              </label>
            ))}
          </div>
          {localErrors.fragility && (
            <span className="error-message">{localErrors.fragility}</span>
          )}
        </div>

        {/* Instruções Especiais */}
        <div className="form-section">
          <h3>📝 Instruções Especiais <span className="optional">(Opcional)</span></h3>
          <p>Adicione instruções especiais para o envio. <em>Campo opcional.</em></p>
          
          <div className="input-group">
            <label htmlFor="shipping-instructions">Instruções de Envio</label>
            <textarea
              id="shipping-instructions"
              value={shippingData.shippingInstructions}
              onChange={(e) => handleInputChange('shippingInstructions', e.target.value)}
              placeholder="Ex: Manter na posição vertical, não dobrar, frágil..."
              rows={3}
              maxLength={500}
            />
            <small>{shippingData.shippingInstructions.length}/500 caracteres</small>
          </div>
        </div>

        {/* Resumo de Cálculo */}
        {shippingData.weight > 0 && shippingData.packageLength > 0 && shippingData.packageWidth > 0 && shippingData.packageHeight > 0 && (
          <div className="shipping-summary">
            <h3>📊 Informações de Envio</h3>
            <div className="summary-content">
              <div className="summary-item">
                <span className="label">Peso do Produto:</span>
                <span className="value">{(shippingData.weight / 1000).toFixed(2)} kg</span>
              </div>
              <div className="summary-item">
                <span className="label">Peso Volumétrico (teórico):</span>
                <span className="value">{volumetricWeight.toFixed(2)} kg</span>
              </div>
              <div className="summary-item">
                <span className="label">Peso para Cálculo de Frete:</span>
                <span className="value">{Math.max(shippingData.weight / 1000, volumetricWeight).toFixed(2)} kg</span>
              </div>
            </div>
            <div className="calculation-explanation">
              <p><strong>Como funciona o cálculo de frete:</strong></p>
              <ul>
                <li>• <strong>Peso do Produto:</strong> Peso real (produto + embalagem)</li>
                <li>• <strong>Peso Volumétrico:</strong> Cálculo teórico baseado no volume ocupado</li>
                <li>• <strong>Peso para Frete:</strong> Transportadora cobra o MAIOR valor entre os dois</li>
                <li>• <strong>Objetivo:</strong> Evitar que produtos leves mas volumosos tenham frete muito barato</li>
              </ul>
              <div className="example-box">
                <p><strong>Exemplo:</strong></p>
                <p>Camiseta (200g) em caixa 30×20×10cm</p>
                <p>Peso Real: 0.2kg | Peso Volumétrico: 1.0kg</p>
                <p>Transportadora cobra: 1.0kg (o maior valor)</p>
              </div>
            </div>
            <p className="disclaimer">
              * O frete será calculado pelo Melhor Envio no momento da compra.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

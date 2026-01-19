import React, { useState, useEffect } from 'react';
import type { WizardData } from '@/types/product/product-wizard.types';
import '../ShippingStep.css';

// Import dos ícones
import DimensoesIcon from '@assets/Icons/Cadastro de Produto/Dimensoes do pacote.svg?url';
import PesoIcon from '@assets/Icons/Cadastro de Produto/Peso do produto.svg?url';
import DicaIcon from '@assets/Icons/Cadastro de Produto/Dica.svg?url';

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
}


export const ShippingStep: React.FC<ShippingStepProps> = ({ 
  data, 
  onUpdate
}) => {
  // Log inicial para debug - EXPANDIR OBJETOS
  console.log('📦 ShippingStep: Dados recebidos', {
    shippingData: data.shippingData,
    shippingData_weight: data.shippingData?.weight,
    shippingData_packageLength: data.shippingData?.packageLength,
    shippingData_packageWidth: data.shippingData?.packageWidth,
    shippingData_packageHeight: data.shippingData?.packageHeight,
    directFields: {
      weight: data.weight,
      packageLength: data.packageLength,
      packageWidth: data.packageWidth,
      packageHeight: data.packageHeight
    },
    tipos: {
      shippingData_weight: typeof data.shippingData?.weight,
      weight: typeof data.weight,
      packageLength: typeof data.packageLength,
      packageWidth: typeof data.packageWidth,
      packageHeight: typeof data.packageHeight
    },
    valoresCompletos: {
      shippingData: JSON.stringify(data.shippingData),
      weight: data.weight,
      packageLength: data.packageLength,
      packageWidth: data.packageWidth,
      packageHeight: data.packageHeight
    }
  });
  console.log('📦 ShippingStep: Dados recebidos (VALORES EXPANDIDOS):', JSON.stringify({
    shippingData: data.shippingData,
    weight: data.weight,
    packageLength: data.packageLength,
    packageWidth: data.packageWidth,
    packageHeight: data.packageHeight
  }, null, 2));

  // Função auxiliar para obter valor numérico (null/undefined vira 0 apenas para exibição)
  const getNumericValue = (value: number | null | undefined): number => {
    return value ?? 0;
  };

  // Inicializar estado com valores do data, priorizando shippingData
  const getInitialShippingData = (): ShippingData => {
    const weight = data.shippingData?.weight ?? data.weight;
    const packageLength = data.shippingData?.packageLength ?? data.packageLength;
    const packageWidth = data.shippingData?.packageWidth ?? data.packageWidth;
    const packageHeight = data.shippingData?.packageHeight ?? data.packageHeight;
    
    console.log('🔢 getInitialShippingData - Valores antes de getNumericValue:', {
      weight,
      packageLength,
      packageWidth,
      packageHeight,
      tipos: {
        weight: typeof weight,
        packageLength: typeof packageLength,
        packageWidth: typeof packageWidth,
        packageHeight: typeof packageHeight
      },
      valoresOriginais: {
        shippingData_weight: data.shippingData?.weight,
        shippingData_packageLength: data.shippingData?.packageLength,
        shippingData_packageWidth: data.shippingData?.packageWidth,
        shippingData_packageHeight: data.shippingData?.packageHeight,
        direct_weight: data.weight,
        direct_packageLength: data.packageLength,
        direct_packageWidth: data.packageWidth,
        direct_packageHeight: data.packageHeight
      }
    });
    
    const result = {
      weight: getNumericValue(weight),
      packageLength: getNumericValue(packageLength),
      packageWidth: getNumericValue(packageWidth),
      packageHeight: getNumericValue(packageHeight)
    };
    
    console.log('🔢 getInitialShippingData - Valores após getNumericValue:', result);
    
    return result;
  };

  const [shippingData, setShippingData] = useState<ShippingData>(getInitialShippingData());

  const [localErrors, setLocalErrors] = useState<Record<string, string>>({});

  // Sincronizar com dados existentes do wizard quando data mudar
  useEffect(() => {
    // Priorizar shippingData, mas usar campos diretos como fallback
    const weight = data.shippingData?.weight ?? data.weight;
    const packageLength = data.shippingData?.packageLength ?? data.packageLength;
    const packageWidth = data.shippingData?.packageWidth ?? data.packageWidth;
    const packageHeight = data.shippingData?.packageHeight ?? data.packageHeight;
    
    // Converter para números (null/undefined vira 0)
    const numericWeight = getNumericValue(weight);
    const numericLength = getNumericValue(packageLength);
    const numericWidth = getNumericValue(packageWidth);
    const numericHeight = getNumericValue(packageHeight);
    
    // Sempre atualizar quando data mudar (garantir que valores do banco sejam carregados)
    // Usar comparação mais robusta que considera null/undefined
    setShippingData(prev => {
      const hasChanged = 
        (prev.weight !== numericWeight) ||
        (prev.packageLength !== numericLength) ||
        (prev.packageWidth !== numericWidth) ||
        (prev.packageHeight !== numericHeight);
      
      if (hasChanged) {
        console.log('🔄 ShippingStep: Atualizando dados de shipping', {
          previous: prev,
          new: {
            weight: numericWeight,
            packageLength: numericLength,
            packageWidth: numericWidth,
            packageHeight: numericHeight
          },
          originalData: {
            shippingData: data.shippingData,
            directFields: {
              weight: data.weight,
              packageLength: data.packageLength,
              packageWidth: data.packageWidth,
              packageHeight: data.packageHeight
            }
          }
        });
        
        return {
          weight: numericWeight,
          packageLength: numericLength,
          packageWidth: numericWidth,
          packageHeight: numericHeight
        };
      }
      return prev;
    });
  }, [data.shippingData, data.weight, data.packageLength, data.packageWidth, data.packageHeight]);

  const handleInputChange = (field: keyof ShippingData, value: string | number) => {
    const numValue = typeof value === 'string' ? (parseFloat(value) || 0) : value;
    
    const newShippingData = {
      ...shippingData,
      [field]: numValue
    };
    
    setShippingData(newShippingData);

    // Atualizar wizard state quando usuário alterar valores
    onUpdate({ 
      shippingData: newShippingData,
      weight: newShippingData.weight,
      packageLength: newShippingData.packageLength,
      packageWidth: newShippingData.packageWidth,
      packageHeight: newShippingData.packageHeight
    });

    // Limpar erro local quando usuário começar a digitar
    if (localErrors[field]) {
      setLocalErrors(prev => ({
        ...prev,
        [field]: ''
      }));
    }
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
        <h3>Informações de Envio</h3>
        <p>Essas informações calculam o frete para seus clientes</p>
      </div>

      <div className="shipping-form">
        {/* Dimensões do Pacote */}
        <div className="form-section">
          <div className="section-title-with-icon">
            <img src={DimensoesIcon} alt="Dimensões" className="section-icon" />
            <h3>Dimensões do Pacote <span className="required">*</span></h3>
          </div>
          <p>Meça a caixa ou envelope que você vai usar (em cm)</p>
          
          <div className="dimensions-grid">
            <div className="input-group">
              <label htmlFor="package-length">Comprimento (cm)</label>
              <input
                id="package-length"
                type="number"
                value={shippingData.packageLength ?? ''}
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
                value={shippingData.packageWidth ?? ''}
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
                value={shippingData.packageHeight ?? ''}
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
          <div className="section-title-with-icon">
            <img src={PesoIcon} alt="Peso" className="section-icon" />
            <h3>Peso do Produto <span className="required">*</span></h3>
          </div>
          <p>Peso com embalagem</p>
          
          <div className="input-group">
            <label htmlFor="weight">Peso (gramas)</label>
            <input
              id="weight"
              type="number"
              value={shippingData.weight ?? ''}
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

      {/* Dica */}
      <div className="step-tip">
        <div className="tip-icon">
          <img src={DicaIcon} alt="Dica" />
        </div>
        <div className="tip-content">
          <strong>Dica: Como medir corretamente</strong>
          <ul style={{ marginTop: '8px', marginBottom: '8px', paddingLeft: '20px' }}>
            <li>Embale o produto como se fosse enviar</li>
            <li>Meça o comprimento, largura e altura da embalagem</li>
            <li>Pese tudo junto (produto+embalagem)</li>
          </ul>
          <p style={{ marginTop: '8px', marginBottom: '0' }}>
            <strong>Exemplo para camiseta:</strong> 25cm x 18cm x 2cm, peso 0,250kg
          </p>
        </div>
      </div>
    </div>
  );
};

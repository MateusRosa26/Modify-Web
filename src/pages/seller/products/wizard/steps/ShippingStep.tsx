import React, { useState, useEffect } from 'react';
import type { WizardData } from '@/types/product/product-wizard.types';
import '../ShippingStep.css';

// Import dos ícones
import DimensoesIcon from '@assets/Icons/Cadastro de Produto/Dimensoes do pacote.svg?url';
import DicaIcon from '@assets/Icons/Cadastro de Produto/Dica.svg?url';
import ACaminhoIcon from '@assets/Icons/Icones Principais/A caminho.svg?url';

interface ShippingStepProps {
  data: WizardData;
  onUpdate: (updates: Partial<WizardData>) => void;
  onNext: () => void;
  onPrevious: () => void;
  errors: Record<string, string[]>;
  isLoading: boolean;
}

interface ShippingData {
  weight: number | null;
  packageLength: number | null;
  packageWidth: number | null;
  packageHeight: number | null;
}


export const ShippingStep: React.FC<ShippingStepProps> = ({ 
  data, 
  onUpdate
}) => {
  // Função auxiliar: converte 0/null/undefined para null (campo vazio), mantém valores reais
  const toNullableNumber = (value: number | null | undefined): number | null => {
    if (value === null || value === undefined || value === 0) return null;
    return value;
  };

  // Inicializar estado com valores do data, priorizando shippingData
  const getInitialShippingData = (): ShippingData => {
    const weight = data.shippingData?.weight ?? data.weight;
    const packageLength = data.shippingData?.packageLength ?? data.packageLength;
    const packageWidth = data.shippingData?.packageWidth ?? data.packageWidth;
    const packageHeight = data.shippingData?.packageHeight ?? data.packageHeight;

    return {
      weight: toNullableNumber(weight),
      packageLength: toNullableNumber(packageLength),
      packageWidth: toNullableNumber(packageWidth),
      packageHeight: toNullableNumber(packageHeight)
    };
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

    const nullableWeight = toNullableNumber(weight);
    const nullableLength = toNullableNumber(packageLength);
    const nullableWidth = toNullableNumber(packageWidth);
    const nullableHeight = toNullableNumber(packageHeight);

    setShippingData(prev => {
      const hasChanged =
        (prev.weight !== nullableWeight) ||
        (prev.packageLength !== nullableLength) ||
        (prev.packageWidth !== nullableWidth) ||
        (prev.packageHeight !== nullableHeight);

      if (hasChanged) {
        return {
          weight: nullableWeight,
          packageLength: nullableLength,
          packageWidth: nullableWidth,
          packageHeight: nullableHeight
        };
      }
      return prev;
    });
  }, [data.shippingData, data.weight, data.packageLength, data.packageWidth, data.packageHeight]);

  const handleInputChange = (field: keyof ShippingData, rawValue: string) => {
    // Permitir campo vazio (usuário apagou tudo) — armazena null
    const numValue = rawValue === '' ? null : parseFloat(rawValue);
    // Ignorar valores inválidos (ex: "abc"), mas aceitar null (vazio)
    if (numValue !== null && isNaN(numValue)) return;

    const newShippingData = {
      ...shippingData,
      [field]: numValue
    };

    setShippingData(newShippingData);

    // Atualizar wizard state — converter null para 0 para manter compatibilidade
    const safeWeight = newShippingData.weight ?? 0;
    const safeLength = newShippingData.packageLength ?? 0;
    const safeWidth = newShippingData.packageWidth ?? 0;
    const safeHeight = newShippingData.packageHeight ?? 0;
    onUpdate({
      shippingData: {
        weight: safeWeight,
        packageLength: safeLength,
        packageWidth: safeWidth,
        packageHeight: safeHeight,
      },
      weight: safeWeight,
      packageLength: safeLength,
      packageWidth: safeWidth,
      packageHeight: safeHeight,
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
    const l = shippingData.packageLength ?? 0;
    const w = shippingData.packageWidth ?? 0;
    const h = shippingData.packageHeight ?? 0;
    return (l * w * h) / 1000000; // Converter para m³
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
        {/* Card único com Dimensões e Peso */}
        <div className="form-section form-section--dimensions">
          <div className="form-section__header">
            <img src={DimensoesIcon} alt="Dimensões" className="form-section__icon" />
            <div className="form-section__header-text">
              <h3>Peso e Dimensões do Pacote <span className="required">*</span></h3>
              <p>Meça a caixa ou envelope que você vai usar (em cm) e informe o peso</p>
            </div>
          </div>
          
          {/* Grid: 4 campos lado a lado */}
          <div className="dimensions-form-grid">
            <div className="input-group">
              <label htmlFor="package-length">Comprimento (cm)</label>
              <input
                id="package-length"
                type="number"
                value={shippingData.packageLength ?? ''}
                onChange={(e) => handleInputChange('packageLength', e.target.value)}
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
                onChange={(e) => handleInputChange('packageWidth', e.target.value)}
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
                onChange={(e) => handleInputChange('packageHeight', e.target.value)}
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

            <div className="input-group">
              <label htmlFor="weight">Peso (gramas) <span className="required">*</span></label>
              <input
                id="weight"
                type="number"
                value={shippingData.weight ?? ''}
                onChange={(e) => handleInputChange('weight', e.target.value)}
                min="0"
                max="50000"
                step="1"
                className={localErrors.weight ? 'error' : ''}
                placeholder="Ex: 500"
              />
              {localErrors.weight && (
                <span className="error-message">{localErrors.weight}</span>
              )}
            </div>
          </div>

          {/* Cálculo de Volume - exibido quando preenchido */}
          {(shippingData.packageLength ?? 0) > 0 && (shippingData.packageWidth ?? 0) > 0 && (shippingData.packageHeight ?? 0) > 0 && (
            <div className="volume-calculation">
              <span className="volume-calculation__label">Volume da embalagem:</span>
              <span className="volume-calculation__value">{volume.toFixed(4)} m³</span>
            </div>
          )}
        </div>

        {/* Resumo de Cálculo */}
        {(shippingData.weight ?? 0) > 0 && (shippingData.packageLength ?? 0) > 0 && (shippingData.packageWidth ?? 0) > 0 && (shippingData.packageHeight ?? 0) > 0 && (
          <div className="shipping-summary">
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
              <img src={ACaminhoIcon} alt="Envio" style={{ width: '24px', height: '24px' }} />
              <h3 style={{ margin: 0 }}>Informações de Envio</h3>
            </div>
            <div className="summary-content">
              <div className="summary-item">
                <span className="label">Peso do Produto:</span>
                <span className="value">{((shippingData.weight ?? 0) / 1000).toFixed(2)} kg</span>
              </div>
              <div className="summary-item">
                <span className="label">Peso para Cálculo de Frete:</span>
                <span className="value">{Math.max((shippingData.weight ?? 0) / 1000, volumetricWeight).toFixed(2)} kg</span>
              </div>
            </div>
            <div className="calculation-explanation">
              <p><strong>Como funciona o cálculo de frete:</strong></p>
              <ul>
                <li>• <strong>Peso do Produto:</strong> Peso real (produto + embalagem)</li>
                <li>• <strong>Peso para Frete:</strong> O sistema calcula automaticamente considerando o peso real e o volume da embalagem</li>
                <li>• <strong>Objetivo:</strong> Garantir que o frete seja calculado corretamente pela transportadora</li>
              </ul>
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
          <ol className="tip-list">
            <li>Embale o produto como se fosse enviar</li>
            <li>Meça o comprimento, largura e altura da embalagem</li>
            <li>Pese tudo junto (produto+embalagem)</li>
          </ol>
          <p style={{ marginTop: '0.5rem', marginBottom: 0 }}>
            <strong>Exemplo para camiseta:</strong> 25cm x 18cm x 2cm, peso 0,250kg
          </p>
        </div>
      </div>
    </div>
  );
};

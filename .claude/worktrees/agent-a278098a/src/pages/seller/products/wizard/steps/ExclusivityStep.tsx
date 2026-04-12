import React, { useState, useEffect } from 'react';

// Import dos ícones
import PecaUnicaIcon from '@assets/Icons/Cadastro de Produto/Peca Unica.svg?url';
import UpcyclingIcon from '@assets/Icons/Cadastro de Produto/upcycling.svg?url';
import ProdutoRegularIcon from '@assets/Icons/Categorias/tshirt.svg?url';

interface StepProps {
  data: any;
  onUpdate: (data: any) => void;
  onNext?: () => void;
  onPrevious?: () => void;
  errors?: any;
  isLoading?: boolean;
}

interface ExclusivityOption {
  type: string;
  displayTag: string;
  description: string;
  isHighlighted: boolean;
  allowRestock: boolean;
  icon: string; // Caminho do ícone SVG
  impact: string;
}

const EXCLUSIVITY_OPTIONS: ExclusivityOption[] = [
  {
    type: 'unique_piece',
    displayTag: 'Peça Única',
    description: 'Apenas uma unidade disponível',
    isHighlighted: true,
    allowRestock: false,
    icon: PecaUnicaIcon,
    impact: 'Estoque máximo: 1'
  },
  {
    type: 'upcycling',
    displayTag: 'Upcycling',
    description: 'Criado a partir de materiais reutilizados',
    isHighlighted: true,
    allowRestock: true,
    icon: UpcyclingIcon,
    impact: 'Materiais sustentáveis'
  }
];

export const ExclusivityStep: React.FC<StepProps> = ({
  data,
  onUpdate
}) => {
  const [selectedExclusivity, setSelectedExclusivity] = useState<string | null>(null);

  // Inicializar com dados existentes
  useEffect(() => {
    if (data.exclusivityType) {
      setSelectedExclusivity(data.exclusivityType);
    } else {
      setSelectedExclusivity(null);
    }
  }, [data.exclusivityType]);

  const handleExclusivitySelect = (exclusivityType: string) => {
    setSelectedExclusivity(exclusivityType);
    
    // Encontrar a opção selecionada
    const selectedOption = EXCLUSIVITY_OPTIONS.find(opt => opt.type === exclusivityType);
    
    if (selectedOption) {
      const updateData: any = {
        exclusivityType: exclusivityType,
        exclusivityDisplayTag: selectedOption.displayTag,
        exclusivityDescription: selectedOption.description,
        exclusivityIsHighlighted: selectedOption.isHighlighted,
        exclusivityAllowRestock: selectedOption.allowRestock
      };

      // Se for "Peça Única", ajustar todas as entradas de estoque para quantidade 1
      if (exclusivityType === 'unique_piece' && data.stockEntries && data.stockEntries.length > 0) {
        const adjustedStockEntries = data.stockEntries.map((entry: any) => ({
          ...entry,
          quantity: 1 // Forçar quantidade 1 para cada variante
        }));
        
        updateData.stockEntries = adjustedStockEntries;
        updateData.totalStock = adjustedStockEntries.length; // Total = número de variantes (cada uma com 1)
      }

      onUpdate(updateData);
    }
  };



  return (
    <div className="exclusivity-step">
      <div className="step-header">
        <h3>Exclusividade (Opcional)</h3>
        <p>Selecione o tipo de exclusividade do produto, se desejar. Isso afetará diretamente o estoque disponível.</p>
      </div>

      <div className="exclusivity-options">
        {/* Opção para não selecionar exclusividade */}
        <div
          className={`exclusivity-option ${selectedExclusivity === null ? 'selected' : ''}`}
          onClick={() => {
            setSelectedExclusivity(null);
            onUpdate({
              exclusivityType: null,
              exclusivityDisplayTag: undefined,
              exclusivityDescription: undefined,
              exclusivityIsHighlighted: undefined,
              exclusivityAllowRestock: undefined
              // Não ajustar estoque ao remover exclusividade - manter valores atuais
            });
          }}
        >
          <div className="exclusivity-icon">
            <img src={ProdutoRegularIcon} alt="Produto Regular" />
          </div>
          <div className="exclusivity-content">
            <h4 className="exclusivity-title">Produto Regular</h4>
            <p className="exclusivity-description">Produto padrão sem tipo de exclusividade específico</p>
            <div className="exclusivity-impact">
              <span className="impact-label">Impacto no estoque:</span>
              <span className="impact-value">Sem restrições especiais</span>
            </div>
          </div>
        </div>

        {EXCLUSIVITY_OPTIONS.map(option => (
          <div
            key={option.type}
            className={`exclusivity-option ${selectedExclusivity === option.type ? 'selected' : ''} ${option.isHighlighted ? 'highlighted' : ''}`}
            onClick={() => handleExclusivitySelect(option.type)}
          >
            <div className="exclusivity-icon">
              <img src={option.icon} alt={option.displayTag} />
            </div>
            <div className="exclusivity-content">
              <h4 className="exclusivity-title">{option.displayTag}</h4>
              <p className="exclusivity-description">{option.description}</p>
              <div className="exclusivity-impact">
                <span className="impact-label">Impacto no estoque:</span>
                <span className="impact-value">{option.impact}</span>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Informações sobre o impacto */}
      {selectedExclusivity && (
        <div className="exclusivity-info">
          <h4>Impacto da Exclusividade</h4>
          <p>
            A exclusividade selecionada afetará diretamente como o estoque será gerenciado 
            e se o produto poderá ser reabastecido no futuro.
          </p>
        </div>
      )}
    </div>
  );
};

import React, { useState, useEffect } from 'react';

interface StepProps {
  data: any;
  onUpdate: (data: any) => void;
  onNext: () => void;
  onPrevious: () => void;
  errors: any;
  isLoading: boolean;
}

interface ExclusivityOption {
  type: string;
  displayTag: string;
  description: string;
  isHighlighted: boolean;
  allowRestock: boolean;
  icon: string;
  impact: string;
}

const EXCLUSIVITY_OPTIONS: ExclusivityOption[] = [
  {
    type: 'open_collection',
    displayTag: 'Coleção Aberta',
    description: 'Produto disponível para todos os vendedores',
    isHighlighted: false,
    allowRestock: true,
    icon: '🌐',
    impact: 'Sem restrições de estoque'
  },
  {
    type: 'drop',
    displayTag: 'Drop Limitado',
    description: 'Edição limitada com quantidade específica - sem reestoque',
    isHighlighted: true,
    allowRestock: false,
    icon: '🔥',
    impact: 'Quantidade limitada - sem reestoque'
  },
  {
    type: 'unique_piece',
    displayTag: 'Peça Única',
    description: 'Apenas uma unidade disponível',
    isHighlighted: true,
    allowRestock: false,
    icon: '💎',
    impact: 'Estoque máximo: 1'
  },
  {
    type: 'upcycling',
    displayTag: 'Upcycling',
    description: 'Criado a partir de materiais reutilizados',
    isHighlighted: true,
    allowRestock: true,
    icon: '♻️',
    impact: 'Materiais sustentáveis'
  }
];

export const ExclusivityStep: React.FC<StepProps> = ({
  data,
  onUpdate,
  onNext,
  onPrevious,
  errors,
  isLoading
}) => {
  const [selectedExclusivity, setSelectedExclusivity] = useState<string | null>(null);

  // Inicializar com dados existentes
  useEffect(() => {
    if (data.exclusivityType) {
      setSelectedExclusivity(data.exclusivityType);
    }
  }, [data.exclusivityType]);

  const handleExclusivitySelect = (exclusivityType: string) => {
    setSelectedExclusivity(exclusivityType);
    
    // Encontrar a opção selecionada
    const selectedOption = EXCLUSIVITY_OPTIONS.find(opt => opt.type === exclusivityType);
    
    if (selectedOption) {
      onUpdate({
        exclusivityType: exclusivityType,
        exclusivityDisplayTag: selectedOption.displayTag,
        exclusivityDescription: selectedOption.description,
        exclusivityIsHighlighted: selectedOption.isHighlighted,
        exclusivityAllowRestock: selectedOption.allowRestock
      });
    }
  };

  const handleNext = () => {
    if (selectedExclusivity) {
      onNext();
    }
  };

  if (isLoading) {
    return (
      <div className="exclusivity-step loading-spinner">
        <div className="spinner"></div>
        <p>Carregando opções de exclusividade...</p>
      </div>
    );
  }

  return (
    <div className="exclusivity-step">
      <div className="step-header">
        <h3>Exclusividade</h3>
        <p>Selecione o tipo de exclusividade do produto. Isso afetará diretamente o estoque disponível.</p>
      </div>

      <div className="exclusivity-options">
        {EXCLUSIVITY_OPTIONS.map(option => (
          <div
            key={option.type}
            className={`exclusivity-option ${selectedExclusivity === option.type ? 'selected' : ''} ${option.isHighlighted ? 'highlighted' : ''}`}
            onClick={() => handleExclusivitySelect(option.type)}
          >
            <div className="exclusivity-icon">{option.icon}</div>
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

      {/* Validação */}
      {!selectedExclusivity && (
        <div className="validation-message">
          <p>Selecione um tipo de exclusividade para continuar</p>
        </div>
      )}

      {/* Informações sobre o impacto */}
      {selectedExclusivity && (
        <div className="exclusivity-info">
          <h4>ℹ️ Impacto da Exclusividade</h4>
          <p>
            A exclusividade selecionada afetará diretamente como o estoque será gerenciado 
            e se o produto poderá ser reabastecido no futuro.
          </p>
        </div>
      )}
    </div>
  );
};

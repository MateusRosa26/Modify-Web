import React, { useEffect, useState } from 'react';
import type { WizardData } from '../../../../../types/wizard';
import { useQualitySystem } from '../../../../../hooks/quality/useQualitySystem';
import type { ProductQualitySelection, QualityParameter } from '../../../../../types/quality-system';
import '../QualityStep.css';

interface QualityStepProps {
  data: WizardData;
  onUpdate: (updates: Partial<WizardData>) => void;
  onNext: () => void;
  onPrevious: () => void;
  errors: Record<string, string[]>;
  isLoading: boolean;
}

export const QualityStep: React.FC<QualityStepProps> = ({ data, onUpdate }) => {
  const {
    selection,
    setSelection,
    showAll,
    setShowAll,
    qualitySystemData,
    isLoading,
    calculateQualityPoints,
    getFabricById,
    getGrammageRuleBySubcategory,
    validatePerformanceSelection,
    validateGrammageSelection,
  } = useQualitySystem({
    categoryId: data.categoryId,
    subcategoryId: data.subcategoryId,
    initialSelection: data.qualitySelection,
  });

  const [localErrors, setLocalErrors] = useState<Record<string, string | null>>({});

  // ✅ CORREÇÃO: Usar useRef para evitar loop infinito com onUpdate
  const onUpdateRef = React.useRef(onUpdate);
  React.useEffect(() => {
    onUpdateRef.current = onUpdate;
  }, [onUpdate]);

  useEffect(() => {
    onUpdateRef.current({ qualitySelection: selection });
  }, [selection]);

  // ✅ CORREÇÃO: Este useEffect é duplicado do hook useQualitySystem - remover para evitar conflito
  // O cálculo já é feito dentro do hook useQualitySystem
  // useEffect(() => {
  //   const calculated = calculateQualityPoints();
  //   if (calculated) {
  //     setSelection(prev => ({
  //       ...prev,
  //       totalPoints: calculated.totalPoints,
  //       finalQualityLevelName: calculated.finalLevelName,
  //       baseQualityLevelName: calculated.baseLevelName,
  //     }));
  //   }
  // }, [selection.fabricId, selection.finishingIds, selection.performanceIds, selection.constructionIds, selection.grammageWeight, calculateQualityPoints, setSelection]);

  const handleFabricSelect = (fabricId: string) => {
    const selectedFabric = getFabricById(fabricId);
    setSelection(prev => ({
      ...prev,
      fabricId,
      qualityLevelId: selectedFabric?.quality_level_id || null,
    }));
  };

  const handleParameterToggle = (type: 'finishing' | 'performance' | 'construction', id: string) => {
    setSelection(prev => {
      const currentIds = prev[`${type}Ids` as keyof ProductQualitySelection] as string[];
      const newIds = currentIds.includes(id)
        ? currentIds.filter(item => item !== id)
        : [...currentIds, id];

      // Validar exclusões mútuas para performance (ainda bloqueia porque são mutuamente exclusivos)
      if (type === 'performance') {
        const validation = validatePerformanceSelection(newIds);
        if (!validation.isValid) {
          setLocalErrors(prev => ({ ...prev, performance: validation.error || null }));
          return prev; // Não atualizar se inválido (mantém bloqueio para exclusões mútuas)
        }
        setLocalErrors(prev => ({ ...prev, performance: null }));
      }

      // Para finishing e construction, permite selecionar todos os checkboxes
      // Os pontos serão limitados automaticamente no cálculo, sem mostrar informações ao usuário
      if (type === 'finishing' || type === 'construction') {
        // Limpa qualquer erro anterior e permite a seleção
        setLocalErrors(prev => ({ ...prev, [type]: null }));
      }

      return {
        ...prev,
        [`${type}Ids`]: newIds,
      };
    });
  };

  const handleGrammageChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setSelection(prev => ({
      ...prev,
      [name]: name === 'grammageWeight' ? parseFloat(value) : value,
    }));
  };

  const grammageRule = getGrammageRuleBySubcategory(data.subcategoryName || null);
  const currentFabric = selection.fabricId ? getFabricById(selection.fabricId) : null;

  const renderFabricDropdown = () => {
    const fabrics = showAll.fabrics ? qualitySystemData?.fabrics || [] : qualitySystemData?.categoryFabricShortlist || [];
    
    return (
      <div className="quality-section">
        <h3>🧵 Seleção do Tecido</h3>
        <p>Escolha o tecido principal do seu produto.</p>
        
        <div className="fabric-dropdown-container">
          <div className="dropdown-header">
            <label htmlFor="fabric-select">Tecido:</label>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => setShowAll(prev => ({ ...prev, fabrics: !prev.fabrics }))}
            >
              {showAll.fabrics ? 'Ver Sugestões' : 'Ver Todos'}
            </button>
          </div>
          
          <select
            id="fabric-select"
            value={selection.fabricId || ''}
            onChange={(e) => handleFabricSelect(e.target.value)}
            className="fabric-select"
          >
            <option value="">Selecione um tecido</option>
            {fabrics.map(fabric => (
              <option key={fabric.id} value={fabric.id}>
                {fabric.display_name} - {fabric.quality_level_name} ({fabric.fabric_type === 'natural' ? 'Natural' : 'Sintético'})
              </option>
            ))}
          </select>
          
          {currentFabric && (
            <div className="fabric-info">
              <p><strong>Descrição:</strong> {currentFabric.description}</p>
              <p><strong>Tipo:</strong> {currentFabric.fabric_type === 'natural' ? '🌿 Natural' : '🧪 Sintético'}</p>
              {currentFabric.has_grammage && <p><strong>Gramatura:</strong> Disponível</p>}
            </div>
          )}
        </div>
      </div>
    );
  };

  const renderParameterCheckboxes = (
    type: 'finishing' | 'performance' | 'construction',
    title: string,
    icon: string
  ) => {
    // Acessar a shortlist de forma type-safe
    let shortlist: QualityParameter[] = [];
    if (qualitySystemData) {
      switch (type) {
        case 'finishing':
          shortlist = qualitySystemData.categoryFinishingShortlist || [];
          break;
        case 'performance':
          shortlist = qualitySystemData.categoryPerformanceShortlist || [];
          break;
        case 'construction':
          shortlist = qualitySystemData.categoryConstructionShortlist || [];
          break;
      }
    }
    const allOptions = qualitySystemData?.[type] || [];
    const optionsToDisplay = showAll[type] ? allOptions : shortlist;
    const selectedIds = selection[`${type}Ids` as keyof ProductQualitySelection] as string[];

    return (
      <div className="quality-section">
        <h3>
          {icon} {title}
        </h3>
        <p>Selecione as características que se aplicam ao seu produto.</p>

        {localErrors[type] && (
          <div className="error-message">
            {localErrors[type]}
          </div>
        )}

        <div className="parameter-checkboxes">
          <div className="checkbox-header">
            <h4>{showAll[type] ? `Todos os ${title}` : 'Sugestões para sua categoria'}</h4>
            {shortlist.length > 0 && allOptions.length > shortlist.length && (
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => setShowAll(prev => ({ ...prev, [type]: !prev[type] }))}
              >
                {showAll[type] ? 'Ver Sugestões' : 'Ver Todos'}
              </button>
            )}
          </div>

          <div className="checkbox-grid">
            {optionsToDisplay.map((parameter: QualityParameter) => (
              <div key={parameter.id} className="checkbox-item">
                <label className="checkbox-label">
                  <input
                    type="checkbox"
                    checked={selectedIds.includes(parameter.id)}
                    onChange={() => handleParameterToggle(type, parameter.id)}
                    className="parameter-checkbox"
                  />
                  <div className="checkbox-content">
                    <div className="parameter-header">
                      <span className="parameter-name">
                        {parameter.icon} {parameter.display_name}
                      </span>
                    </div>
                    <p className="parameter-description">{parameter.description}</p>
                    {parameter.is_specific_to_category && parameter.specific_category && (
                      <span className="specific-category">
                        Específico para: {parameter.specific_category}
                      </span>
                    )}
                  </div>
                </label>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  };

  const renderGrammageSection = () => {
    if (!grammageRule || !grammageRule.is_applicable) {
      return (
        <div className="quality-section">
          <h3>📏 Gramatura</h3>
          <p>Gramatura não é aplicável para este tipo de produto.</p>
        </div>
      );
    }

    return (
      <div className="quality-section">
        <h3>📏 Gramatura - {grammageRule.display_name}</h3>
        <p>Informe o peso do tecido para avaliação de qualidade.</p>
        
        <div className="grammage-rule-info">
          <p><strong>Peso mínimo:</strong> {grammageRule.min_weight} {grammageRule.weight_unit}</p>
        </div>

        <div className="grammage-inputs">
          <div className="input-group">
            <label htmlFor="grammage-weight">Peso do Tecido:</label>
            <input
              id="grammage-weight"
              type="number"
              name="grammageWeight"
              placeholder="Ex: 160"
              value={selection.grammageWeight || ''}
              onChange={handleGrammageChange}
              min="0"
              step="0.1"
              className="grammage-input"
            />
            <span className="input-unit">{grammageRule.weight_unit}</span>
          </div>

          <div className="input-group">
            <label htmlFor="grammage-unit">Unidade:</label>
            <select
              id="grammage-unit"
              name="grammageUnit"
              value={selection.grammageUnit || ''}
              onChange={handleGrammageChange}
              className="grammage-select"
            >
              <option value="">Selecione a unidade</option>
              <option value="GSM">GSM</option>
              <option value="OZ">OZ</option>
            </select>
          </div>
        </div>

        {selection.grammageWeight && selection.grammageUnit && (
          <div className="grammage-result">
            {selection.grammageWeight >= grammageRule.min_weight ? (
              <div className="result-success">
                ✅ Atende ao padrão de qualidade
              </div>
            ) : (
              <div className="result-warning">
                ⚠️ Abaixo do padrão recomendado
              </div>
            )}
          </div>
        )}

        {!validateGrammageSelection(selection.grammageWeight ?? null, selection.grammageUnit ?? null).isValid && (
          <div className="error-message">
            {validateGrammageSelection(selection.grammageWeight ?? null, selection.grammageUnit ?? null).error}
          </div>
        )}
      </div>
    );
  };

  const renderQualitySummary = () => {
    const calculation = calculateQualityPoints();
    if (!calculation) return null;

    return (
      <div className="quality-summary">
        <h3>⭐ Resumo da Qualidade</h3>
        
        <div className="summary-content">
          <div className="summary-item">
            <span className="label">Tecido Base:</span>
            <span className="value">{currentFabric?.display_name || 'Nenhum selecionado'}</span>
          </div>
          
          <div className="summary-item">
            <span className="label">Nível Base:</span>
            <span className="value">{selection.baseQualityLevelName || 'N/A'}</span>
          </div>

          <div className="summary-item">
            <span className="label">Nível Final:</span>
            <span className="value">{selection.finalQualityLevelName || 'N/A'}</span>
          </div>
        </div>
      </div>
    );
  };

  if (isLoading) {
    return (
      <div className="quality-step-container">
        <div className="loading-state">
          <div className="spinner"></div>
          <p>Carregando sistema de qualidade...</p>
        </div>
      </div>
    );
  }

  if (!qualitySystemData) {
    return (
      <div className="quality-step-container">
        <div className="error-state">
          <p>Não foi possível carregar os dados do sistema de qualidade.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="quality-step-container">
      <div className="step-header">
        <h2>Sistema de Qualidade do Produto</h2>
        <p>Defina os atributos de qualidade do seu produto. Este passo é opcional.</p>
      </div>

      {renderFabricDropdown()}
      {renderParameterCheckboxes('finishing', 'Acabamentos', '✨')}
      {renderParameterCheckboxes('performance', 'Performance', '⚡')}
      {renderParameterCheckboxes('construction', 'Construção', '🔧')}
      {renderGrammageSection()}
      {renderQualitySummary()}

    </div>
  );
};

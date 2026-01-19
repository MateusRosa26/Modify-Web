import React, { useEffect, useState } from 'react';
import type { WizardData } from '@/types/product/product-wizard.types';
import { useQualitySystem } from '@hooks/quality/useQualitySystem';
import type { ProductQualitySelection, QualityParameter } from '@/types/product/quality-system.types';
import '../QualityStep.css';

// Import dos ícones
import SelecaoTecidoIcon from '@assets/Icons/Qualidade/Novilho.svg?url';
import AcabamentoIcon from '@assets/Icons/Qualidade/Acabamento.svg?url';
import PerformanceIcon from '@assets/Icons/Qualidade/Performance.svg?url';
import ConfeccaoIcon from '@assets/Icons/Qualidade/thread and needle.svg?url';
import BalancaIcon from '@assets/Icons/Qualidade/Balanca.svg?url';
import TecidoNaturalIcon from '@assets/Icons/Qualidade/Tecido Natural vegetal.svg?url';
import MaterialSinteticoIcon from '@assets/Icons/Qualidade/Material Sintetico.svg?url';

interface QualityStepProps {
  data: WizardData;
  onUpdate: (updates: Partial<WizardData>) => void;
  onNext: () => void;
  onPrevious: () => void;
  errors: Record<string, string[]>;
  isLoading: boolean;
  editingProductId?: string | null; // ID do produto sendo editado
}

export const QualityStep: React.FC<QualityStepProps> = ({ data, onUpdate, editingProductId }) => {
  // ✅ SOLUÇÃO DIRETA: Buscar qualitySelection diretamente do banco de dados quando em modo de edição
  // Isso contorna completamente o problema de timing com updateData e localStorage
  const [localQualitySelection, setLocalQualitySelection] = React.useState<ProductQualitySelection | null>(null);
  const [isLoadingQuality, setIsLoadingQuality] = React.useState(false);
  
  React.useEffect(() => {
    // Verificar se já tem dados válidos em data.qualitySelection
    const hasDataQualitySelection = data.qualitySelection && 
      (data.qualitySelection.fabricId !== null || 
       (Array.isArray(data.qualitySelection.finishingIds) && data.qualitySelection.finishingIds.length > 0) ||
       (Array.isArray(data.qualitySelection.performanceIds) && data.qualitySelection.performanceIds.length > 0) ||
       (Array.isArray(data.qualitySelection.constructionIds) && data.qualitySelection.constructionIds.length > 0));
    
    // Se não tem dados válidos E está em modo de edição, buscar diretamente do banco
    if (!hasDataQualitySelection && editingProductId && !isLoadingQuality) {
      setIsLoadingQuality(true);
      console.warn('🔍 [QualityStep] Buscando qualitySelection diretamente do banco para productId:', editingProductId);
      
      // Usar a mesma lógica do diagnóstico que sabemos que funciona
      const fetchQualityData = async () => {
        try {
          const { supabase } = await import('@lib/supabase');
          
          // 1. Query simples de product_quality
          const { data: qualitySimple, error: qualitySimpleError } = await supabase
            .from('product_quality')
            .select('id, product_id, fabric_id, grammage_weight, grammage_unit')
            .eq('product_id', editingProductId);
          
          if (qualitySimpleError || !qualitySimple || qualitySimple.length === 0) {
            console.warn('⚠️ [QualityStep] Nenhum dado de qualidade encontrado no banco');
            setIsLoadingQuality(false);
            return;
          }
          
          const qualityId = qualitySimple[0].id;
          
          // 2. Buscar finishing
          const { data: finishingData } = await supabase
            .from('product_quality_finishing')
            .select('finishing_id')
            .eq('product_quality_id', qualityId);
          
          // 3. Buscar performance
          const { data: performanceData } = await supabase
            .from('product_quality_performance')
            .select('performance_id')
            .eq('product_quality_id', qualityId);
          
          // 4. Buscar construction
          const { data: constructionData } = await supabase
            .from('product_quality_construction')
            .select('construction_id')
            .eq('product_quality_id', qualityId);
          
          // Montar qualitySelection (mesma lógica do diagnóstico)
          const qualitySelection: ProductQualitySelection = {
            fabricId: qualitySimple[0].fabric_id,
            finishingIds: finishingData?.map(f => f.finishing_id).filter(Boolean) || [],
            performanceIds: performanceData?.map(p => p.performance_id).filter(Boolean) || [],
            constructionIds: constructionData?.map(c => c.construction_id).filter(Boolean) || [],
            grammageWeight: qualitySimple[0].grammage_weight ? Number(qualitySimple[0].grammage_weight) : undefined,
            grammageUnit: qualitySimple[0].grammage_unit as 'GSM' | 'OZ' | undefined,
          };
          
          console.warn('✅ [QualityStep] Dados de qualidade buscados diretamente do banco:', qualitySelection);
          setLocalQualitySelection(qualitySelection);
          // Atualizar o estado do wizard também
          onUpdate({ qualitySelection });
        } catch (error) {
          console.error('❌ [QualityStep] Erro ao buscar qualidade do banco:', error);
        } finally {
          setIsLoadingQuality(false);
        }
      };
      
      fetchQualityData();
    } else if (hasDataQualitySelection) {
      // Se já tem dados válidos em data.qualitySelection, usar eles
      setLocalQualitySelection(null);
    }
  }, [data.qualitySelection, editingProductId, onUpdate, isLoadingQuality]);
  
  // Usar localQualitySelection se disponível, senão usar data.qualitySelection
  const effectiveQualitySelection = localQualitySelection || data.qualitySelection || null;
  
  console.warn('🔍 [QualityStep] Renderizando com data:', {
    qualitySelection: data.qualitySelection,
    localQualitySelection,
    effectiveQualitySelection,
    categoryId: data.categoryId,
    subcategoryId: data.subcategoryId,
    hasQualitySelection: !!effectiveQualitySelection,
    qualitySelectionType: typeof effectiveQualitySelection,
    qualitySelectionKeys: effectiveQualitySelection ? Object.keys(effectiveQualitySelection) : [],
    qualitySelectionStringified: JSON.stringify(effectiveQualitySelection),
    // DETALHES ESPECÍFICOS
    fabricId: effectiveQualitySelection?.fabricId,
    finishingIds: effectiveQualitySelection?.finishingIds,
    performanceIds: effectiveQualitySelection?.performanceIds,
    constructionIds: effectiveQualitySelection?.constructionIds,
    finishingIdsLength: Array.isArray(effectiveQualitySelection?.finishingIds) ? effectiveQualitySelection.finishingIds.length : 0,
    performanceIdsLength: Array.isArray(effectiveQualitySelection?.performanceIds) ? effectiveQualitySelection.performanceIds.length : 0,
    constructionIdsLength: Array.isArray(effectiveQualitySelection?.constructionIds) ? effectiveQualitySelection.constructionIds.length : 0,
  });
  
  const {
    selection,
    setSelection,
    showAll,
    setShowAll,
    qualitySystemData,
    isLoading,
    getFabricById,
    getGrammageRuleBySubcategory,
    validatePerformanceSelection,
    validateGrammageSelection,
  } = useQualitySystem({
    categoryId: data.categoryId,
    subcategoryId: data.subcategoryId,
    initialSelection: effectiveQualitySelection,
  });
  
  // Log detalhado do initialSelection passado para o hook
  React.useEffect(() => {
    console.warn('🔍 [QualityStep] initialSelection passado para useQualitySystem:', {
      qualitySelection: data.qualitySelection,
      localQualitySelection,
      effectiveQualitySelection,
      isNull: effectiveQualitySelection === null,
      isUndefined: effectiveQualitySelection === undefined,
      type: typeof effectiveQualitySelection,
      hasFabricId: effectiveQualitySelection?.fabricId !== null && effectiveQualitySelection?.fabricId !== undefined,
      fabricId: effectiveQualitySelection?.fabricId,
      finishingIdsLength: Array.isArray(effectiveQualitySelection?.finishingIds) ? effectiveQualitySelection.finishingIds.length : 0,
      performanceIdsLength: Array.isArray(effectiveQualitySelection?.performanceIds) ? effectiveQualitySelection.performanceIds.length : 0,
      constructionIdsLength: Array.isArray(effectiveQualitySelection?.constructionIds) ? effectiveQualitySelection.constructionIds.length : 0,
    });
  }, [data.qualitySelection, localQualitySelection, effectiveQualitySelection]);

  console.warn('🔍 [QualityStep] Selection atual do hook:', {
    selection,
    fabricId: selection.fabricId,
    finishingIds: selection.finishingIds,
    performanceIds: selection.performanceIds,
    constructionIds: selection.constructionIds,
    grammageWeight: selection.grammageWeight,
    grammageUnit: selection.grammageUnit,
    selectionStringified: JSON.stringify(selection)
  });
  
  // Log quando data.qualitySelection mudar
  React.useEffect(() => {
    console.warn('🔍 [QualityStep] data.qualitySelection mudou:', {
      qualitySelection: data.qualitySelection,
      localQualitySelection,
      effectiveQualitySelection,
      stringified: JSON.stringify(effectiveQualitySelection)
    });
  }, [data.qualitySelection, localQualitySelection, effectiveQualitySelection]);

  const [localErrors, setLocalErrors] = useState<Record<string, string | null>>({});

  // ✅ CORREÇÃO: Usar useRef para evitar loop infinito com onUpdate
  const onUpdateRef = React.useRef(onUpdate);
  React.useEffect(() => {
    onUpdateRef.current = onUpdate;
  }, [onUpdate]);

  // ✅ CORREÇÃO CRÍTICA: Não sobrescrever qualitySelection se ele já tem dados válidos e selection está vazio
  // Isso evita que o useEffect sobrescreva os dados corretos que vieram do prepareProductForEdit
  useEffect(() => {
    // Verificar se selection tem dados válidos
    const selectionHasData = selection.fabricId !== null || 
      (Array.isArray(selection.finishingIds) && selection.finishingIds.length > 0) ||
      (Array.isArray(selection.performanceIds) && selection.performanceIds.length > 0) ||
      (Array.isArray(selection.constructionIds) && selection.constructionIds.length > 0);
    
    // Verificar se data.qualitySelection tem dados válidos
    const dataHasData = data.qualitySelection && (
      data.qualitySelection.fabricId !== null || 
      (Array.isArray(data.qualitySelection.finishingIds) && data.qualitySelection.finishingIds.length > 0) ||
      (Array.isArray(data.qualitySelection.performanceIds) && data.qualitySelection.performanceIds.length > 0) ||
      (Array.isArray(data.qualitySelection.constructionIds) && data.qualitySelection.constructionIds.length > 0)
    );
    
    // Se selection está vazio mas data.qualitySelection tem dados, não sobrescrever
    // Isso significa que os dados ainda estão sendo carregados pelo useQualitySystem
    if (!selectionHasData && dataHasData) {
      console.warn('⏭️ [QualityStep] Ignorando updateData - selection vazio mas data.qualitySelection tem dados (aguardando sincronização)');
      return;
    }
    
    // Caso contrário, atualizar normalmente
    console.warn('🔄 [QualityStep] Atualizando qualitySelection no estado:', {
      selectionHasData,
      dataHasData,
      selection,
      dataQualitySelection: data.qualitySelection
    });
    onUpdateRef.current({ qualitySelection: selection });
  }, [selection, data.qualitySelection]);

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
        <div className="section-title-with-icon">
          <img src={SelecaoTecidoIcon} alt="Seleção do Tecido" className="section-icon" />
          <h3>Seleção do Tecido</h3>
        </div>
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
                {fabric.display_name} ({fabric.fabric_type === 'natural' ? 'Natural' : 'Sintético'})
              </option>
            ))}
          </select>
          
          {currentFabric && (
            <div className="fabric-info">
              <p><strong>Descrição:</strong> {currentFabric.description}</p>
              <p className="fabric-type">
                <strong>Tipo:</strong> 
                {currentFabric.fabric_type === 'natural' ? (
                  <>
                    <img src={TecidoNaturalIcon} alt="Natural" className="fabric-type-icon" />
                    Natural
                  </>
                ) : (
                  <>
                    <img src={MaterialSinteticoIcon} alt="Sintético" className="fabric-type-icon" />
                    Sintético
                  </>
                )}
              </p>
              {currentFabric.has_grammage && <p><strong>Gramatura:</strong> Disponível</p>}
            </div>
          )}
        </div>
      </div>
    );
  };

  const renderParameterCheckboxes = (
    type: 'finishing' | 'performance' | 'construction',
    title: string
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

    // Mapear ícones
    const iconMap: { [key: string]: string } = {
      'finishing': AcabamentoIcon,
      'performance': PerformanceIcon,
      'construction': ConfeccaoIcon,
    };

    return (
      <div className="quality-section">
        <div className="section-title-with-icon">
          <img src={iconMap[type]} alt={title} className="section-icon" />
          <h3>{title}</h3>
        </div>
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
                        {parameter.display_name}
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
          <div className="section-title-with-icon">
            <img src={BalancaIcon} alt="Gramatura" className="section-icon" />
            <h3>Gramatura</h3>
          </div>
          <p>Gramatura não é aplicável para este tipo de produto.</p>
        </div>
      );
    }

    return (
      <div className="quality-section">
        <div className="section-title-with-icon">
          <img src={BalancaIcon} alt="Gramatura" className="section-icon" />
          <h3>Gramatura - {grammageRule.display_name}</h3>
        </div>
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
                Atende ao padrão de qualidade
              </div>
            ) : (
              <div className="result-warning">
                Abaixo do padrão recomendado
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

  // Renderizar resumo da qualidade
  const renderQualitySummary = () => {
    const selectedFabric = selection.fabricId ? getFabricById(selection.fabricId) : null;
    const finishingCount = selection.finishingIds?.length || 0;
    const performanceCount = selection.performanceIds?.length || 0;
    const constructionCount = selection.constructionIds?.length || 0;
    const hasGrammage = selection.grammageWeight && selection.grammageUnit;

    return (
      <div className="quality-summary">
        <h4>Resumo da Qualidade</h4>
        <div className="summary-list">
          <div className="summary-item">
            <strong>Tecido:</strong> {selectedFabric ? selectedFabric.display_name : 'Não selecionado'}
          </div>
          <div className="summary-item">
            <strong>Acabamentos:</strong> {finishingCount > 0 ? `${finishingCount} selecionado${finishingCount > 1 ? 's' : ''}` : 'Nenhum selecionado'}
          </div>
          <div className="summary-item">
            <strong>Performance:</strong> {performanceCount > 0 ? `${performanceCount} selecionado${performanceCount > 1 ? 's' : ''}` : 'Nenhum selecionado'}
          </div>
          <div className="summary-item">
            <strong>Confeção:</strong> {constructionCount > 0 ? `${constructionCount} selecionado${constructionCount > 1 ? 's' : ''}` : 'Nenhum selecionado'}
          </div>
          <div className="summary-item">
            <strong>Peso:</strong> {hasGrammage ? `${selection.grammageWeight} ${selection.grammageUnit}` : 'Não selecionado'}
          </div>
        </div>
        <p className="summary-disclaimer">
          Todos os campos são opcionais. Em caso de dúvidas, consulte o seu fabricante. Os dados poderão ser editados posteriormente.
        </p>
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
        <h3>Sistema de Qualidade</h3>
        <p>Destaque a qualidade do seu produto com selos que educam e inspiram confiança nos compradores. Preenchimento opcional</p>
      </div>

      {renderFabricDropdown()}
      {renderParameterCheckboxes('finishing', 'Acabamentos')}
      {renderParameterCheckboxes('performance', 'Performance')}
      {renderParameterCheckboxes('construction', 'Confeção')}
      {renderGrammageSection()}

      {/* Resumo da Qualidade */}
      {renderQualitySummary()}

    </div>
  );
};

import React, { useEffect, useState } from 'react';
import type { WizardData } from '@/types/product/product-wizard.types';
import { useQualitySystem } from '@hooks/quality/useQualitySystem';
import type { ProductQualitySelection, QualityParameter } from '@/types/product/quality-system.types';
import { groupFabricsByType, getFabricTypeCategory, FABRIC_TYPE_ORDER } from '@utils/fabric-type-mapping';
import { meetsGrammageForPoints } from '@utils/grammage-clothing-type';
import '../QualityStep.css';

// Import dos ícones
import SelecaoTecidoIcon from '@assets/Icons/Qualidade/Novilho.svg?url';
import AcabamentoIcon from '@assets/Icons/Qualidade/Acabamento.svg?url';
import PerformanceIcon from '@assets/Icons/Qualidade/Performance.svg?url';
import ConfeccaoIcon from '@assets/Icons/Qualidade/thread and needle.svg?url';
import BalancaIcon from '@assets/Icons/Qualidade/Balanca.svg?url';
import TecidoNaturalVegetalIcon from '@assets/Icons/Qualidade/Tecido Natural vegetal.svg?url';
import TecidoNaturalAnimalIcon from '@assets/Icons/Qualidade/tecido natural animal.svg?url';
import CeluloseRegeneradaIcon from '@assets/Icons/Qualidade/Celulose regenerada.svg?url';
import MaterialSinteticoIcon from '@assets/Icons/Qualidade/Material Sintetico.svg?url';

interface QualityStepProps {
  data: WizardData;
  onUpdate: (updates: Partial<WizardData>) => void;
  onNext: () => void;
  onPrevious: () => void;
  errors: Record<string, string[]>;
  isLoading: boolean;
  editingProductId?: string | null; // ID do produto sendo editado
  /** Atualiza ref no pai com a seleção atual (para submit usar valor mais recente ao duplicar e editar) */
  onQualitySelectionRefUpdate?: (selection: ProductQualitySelection | null) => void;
}

export const QualityStep: React.FC<QualityStepProps> = ({ data, onUpdate, editingProductId, onQualitySelectionRefUpdate }) => {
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
    
    console.log('🔍 QualityStep - Verificando qualitySelection:', {
      hasQualitySelection: !!data.qualitySelection,
      qualitySelection: data.qualitySelection,
      hasDataQualitySelection,
      editingProductId,
      fabricId: data.qualitySelection?.fabricId,
      finishingIds: data.qualitySelection?.finishingIds?.length || 0,
      performanceIds: data.qualitySelection?.performanceIds?.length || 0,
      constructionIds: data.qualitySelection?.constructionIds?.length || 0,
      grammageWeight: data.qualitySelection?.grammageWeight,
      grammageUnit: data.qualitySelection?.grammageUnit
    });
    
    // ✅ CORREÇÃO: Se tem dados válidos em data.qualitySelection, usar eles (duplicação ou edição já carregada)
    // Não buscar do banco se já temos os dados
    if (hasDataQualitySelection) {
      console.log('✅ QualityStep - Usando qualitySelection dos dados (duplicação ou edição):', data.qualitySelection);
      setLocalQualitySelection(null); // Usar data.qualitySelection diretamente
      return; // Não buscar do banco
    }
    
    // Se não tem dados válidos E está em modo de edição, buscar diretamente do banco
    if (!hasDataQualitySelection && editingProductId && !isLoadingQuality) {
      setIsLoadingQuality(true);
      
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
          
          setLocalQualitySelection(qualitySelection);
          // Atualizar o estado do wizard também
          onUpdate({ qualitySelection });
        } catch (error) {
          console.error('Erro ao buscar qualidade do banco:', error);
        } finally {
          setIsLoadingQuality(false);
        }
      };
      
      fetchQualityData();
    } else {
      // ✅ CORREÇÃO: Se não há dados e não está em edição, pode ser duplicação ainda carregando
      // Garantir que localQualitySelection seja null para usar data.qualitySelection quando chegar
      console.log('⚠️ QualityStep - Sem dados de qualidade ainda, aguardando carregamento:', {
        hasQualitySelection: !!data.qualitySelection,
        editingProductId,
        isLoadingQuality
      });
      setLocalQualitySelection(null);
    }
  }, [data.qualitySelection, editingProductId, onUpdate, isLoadingQuality]);
  
  // Usar localQualitySelection se disponível, senão usar data.qualitySelection
  const effectiveQualitySelection = localQualitySelection || data.qualitySelection || null;
  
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
    subcategoryName: data.subcategoryName,
    initialSelection: effectiveQualitySelection,
  });

  // Manter ref no pai atualizada com a seleção atual (submit usa essa ref para evitar state desatualizado)
  React.useEffect(() => {
    const hasData = selection.fabricId !== null || (selection.finishingIds?.length ?? 0) > 0 || (selection.performanceIds?.length ?? 0) > 0 || (selection.constructionIds?.length ?? 0) > 0;
    onQualitySelectionRefUpdate?.(hasData ? selection : null);
  }, [selection, onQualitySelectionRefUpdate]);
  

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
    
    // ✅ CORREÇÃO: Se selection está vazio mas data.qualitySelection tem dados, não sobrescrever
    // Isso é importante para duplicação onde os dados vêm do localStorage
    // Isso significa que os dados ainda estão sendo carregados pelo useQualitySystem
    if (!selectionHasData && dataHasData) {
      console.log('⚠️ QualityStep - Selection vazio mas data.qualitySelection tem dados, não sobrescrevendo');
      return;
    }
    
    // ✅ CORREÇÃO: Se selection tem dados válidos, atualizar o wizard
    // Mas só se for diferente do que já está em data.qualitySelection (para evitar loops)
    if (selectionHasData) {
      const selectionString = JSON.stringify({
        fabricId: selection.fabricId,
        finishingIds: [...(selection.finishingIds || [])].sort(),
        performanceIds: [...(selection.performanceIds || [])].sort(),
        constructionIds: [...(selection.constructionIds || [])].sort(),
        grammageWeight: selection.grammageWeight,
        grammageUnit: selection.grammageUnit,
        totalPoints: selection.totalPoints,
        finalQualityLevelName: selection.finalQualityLevelName,
      });
      
      const dataString = dataHasData ? JSON.stringify({
        fabricId: data.qualitySelection!.fabricId,
        finishingIds: [...(data.qualitySelection!.finishingIds || [])].sort(),
        performanceIds: [...(data.qualitySelection!.performanceIds || [])].sort(),
        constructionIds: [...(data.qualitySelection!.constructionIds || [])].sort(),
        grammageWeight: data.qualitySelection!.grammageWeight,
        grammageUnit: data.qualitySelection!.grammageUnit,
        totalPoints: data.qualitySelection!.totalPoints,
        finalQualityLevelName: data.qualitySelection!.finalQualityLevelName,
      }) : '';
      
      // Só atualizar se for diferente (inclui totalPoints/finalQualityLevelName para sincronizar após recálculo no hook)
      if (selectionString !== dataString) {
        console.log('✅ QualityStep - Atualizando qualitySelection no wizard:', selection);
        onUpdateRef.current({ qualitySelection: selection });
      }
    } else {
      // Se não há dados em selection, atualizar com o que está em data (pode ser null)
      onUpdateRef.current({ qualitySelection: selection });
    }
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
    onUpdate({ qualityParamsUnchangedFromDuplicate: false });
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
    onUpdate({ qualityParamsUnchangedFromDuplicate: false });
    const { name, value } = e.target;
    setSelection(prev => ({
      ...prev,
      [name]:
        name === 'grammageWeight'
          ? value === '' || value === undefined
            ? undefined
            : (() => {
                const n = parseFloat(value);
                return Number.isFinite(n) ? n : undefined;
              })()
          : value,
    }));
  };

  const grammageRule = getGrammageRuleBySubcategory(data.subcategoryName || null);
  const currentFabric = selection.fabricId ? getFabricById(selection.fabricId) : null;

  const renderFabricDropdown = () => {
    const fabrics = showAll.fabrics ? qualitySystemData?.fabrics || [] : qualitySystemData?.categoryFabricShortlist || [];
    const groupedFabrics = groupFabricsByType(
      fabrics.map(f => ({ ...f, fabric_type: f.fabric_type || null }))
    );
    
    return (
      <div className="quality-section">
        <div className="section-title-with-icon">
          <img src={SelecaoTecidoIcon} alt="Seleção do Tecido" className="section-icon" />
          <h3>Seleção do Tecido</h3>
        </div>
        <p>Escolha o tecido principal do seu produto.</p>
        
        <div className="fabric-dropdown-container">
          <div className="fabric-dropdown-header">
            <h4>{showAll.fabrics ? 'Todos os Tecidos' : 'Sugestões para sua categoria'}</h4>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => setShowAll(prev => ({ ...prev, fabrics: !prev.fabrics }))}
            >
              {showAll.fabrics ? 'Ver Sugestões' : 'Ver Todos'}
            </button>
          </div>
          
          <select
            id="fabric-select"
            aria-label="Selecione um tecido"
            value={selection.fabricId || ''}
            onChange={(e) => handleFabricSelect(e.target.value)}
            className="fabric-select"
          >
            <option value="">Selecione um tecido</option>
            {FABRIC_TYPE_ORDER.map(type => {
              const typeFabrics = groupedFabrics[type] || [];
              if (typeFabrics.length === 0) return null;
              return (
                <optgroup key={type} label={type}>
                  {typeFabrics.map(fabric => (
                    <option key={fabric.id} value={fabric.id}>
                      {fabric.display_name}
                    </option>
                  ))}
                </optgroup>
              );
            })}
          </select>
          
          {currentFabric && (
            <div className="fabric-info fabric-info--unified">
              <div className="fabric-info__item">
                <span className="fabric-info__label">Descrição</span>
                <span className="fabric-info__value">{currentFabric.description}</span>
              </div>
              <div className="fabric-info__item">
                <span className="fabric-info__label">Tipo</span>
                <span className="fabric-info__value fabric-type">
                  {(() => {
                    const fabricCategory = getFabricTypeCategory({
                      id: currentFabric.id,
                      name: currentFabric.name,
                      display_name: currentFabric.display_name,
                      fabric_type: currentFabric.fabric_type,
                    });
                    const iconMap = {
                      'Sintéticos': MaterialSinteticoIcon,
                      'Celulose Regenerada': CeluloseRegeneradaIcon,
                      'Natural - Vegetal': TecidoNaturalVegetalIcon,
                      'Natural - Animal': TecidoNaturalAnimalIcon,
                    };
                    const iconSrc = iconMap[fabricCategory] || MaterialSinteticoIcon;
                    const isCelulose = fabricCategory === 'Celulose Regenerada';
                    return (
                      <>
                        <span className={isCelulose ? 'fabric-type-icon-wrap fabric-type-icon-wrap--celulose' : undefined}>
                          <img
                            src={iconSrc}
                            alt={fabricCategory}
                            className={`fabric-type-icon${isCelulose ? ' fabric-type-icon--celulose' : ''}`}
                          />
                        </span>
                        {fabricCategory}
                      </>
                    );
                  })()}
                </span>
              </div>
              {currentFabric.has_grammage && (
                <div className="fabric-info__item">
                  <span className="fabric-info__label">Gramatura</span>
                  <span className="fabric-info__value">Disponível</span>
                </div>
              )}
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
                className="btn btn-primary btn-sm"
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
          <p>
            {grammageRule.clothing_type === 'calca_jeans' ? (
              <><strong>Acima de:</strong> {grammageRule.min_weight} {grammageRule.weight_unit}</>
            ) : (
              <><strong>Peso mínimo:</strong> {grammageRule.min_weight} {grammageRule.weight_unit}</>
            )}
          </p>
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

        {selection.grammageWeight != null && selection.grammageUnit && (
          <div className="grammage-result">
            {meetsGrammageForPoints(selection.grammageWeight, selection.grammageUnit, grammageRule) ? (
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
      <div className="quality-summary quality-summary--unified">
        <div className="quality-summary__item">
          <span className="quality-summary__label">Tecido</span>
          <span className="quality-summary__value">{selectedFabric ? selectedFabric.display_name : 'Não selecionado'}</span>
        </div>
        <div className="quality-summary__item">
          <span className="quality-summary__label">Acabamentos</span>
          <span className="quality-summary__value">{finishingCount > 0 ? `${finishingCount} selecionado${finishingCount > 1 ? 's' : ''}` : 'Nenhum selecionado'}</span>
        </div>
        <div className="quality-summary__item">
          <span className="quality-summary__label">Performance</span>
          <span className="quality-summary__value">{performanceCount > 0 ? `${performanceCount} selecionado${performanceCount > 1 ? 's' : ''}` : 'Nenhum selecionado'}</span>
        </div>
        <div className="quality-summary__item">
          <span className="quality-summary__label">Confeção</span>
          <span className="quality-summary__value">{constructionCount > 0 ? `${constructionCount} selecionado${constructionCount > 1 ? 's' : ''}` : 'Nenhum selecionado'}</span>
        </div>
        <div className="quality-summary__item">
          <span className="quality-summary__label">Peso</span>
          <span className="quality-summary__value">{hasGrammage ? `${selection.grammageWeight} ${selection.grammageUnit}` : 'Não selecionado'}</span>
        </div>
        <p className="quality-summary__disclaimer">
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

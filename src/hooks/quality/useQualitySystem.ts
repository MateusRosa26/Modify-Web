import { useState, useEffect, useCallback, useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '../../lib/supabase';
import type {
  QualitySystemData,
  ProductQualitySelection,
  QualityLevel,
  Fabric,
  QualityParameter,
  GrammageRule,
  QualityCalculation
} from '@/types/product/quality-system.types';

interface UseQualitySystemProps {
  categoryId: string | null;
  subcategoryId: string | null;
  initialSelection?: ProductQualitySelection | null;
}

export function useQualitySystem({ categoryId, subcategoryId, initialSelection }: UseQualitySystemProps) {
  // Inicializar com initialSelection se disponível, caso contrário usar objeto vazio
  const getInitialSelection = (): ProductQualitySelection => {
    if (initialSelection && typeof initialSelection === 'object') {
      // Garantir que arrays sejam sempre arrays válidos
      const finishingIds = Array.isArray(initialSelection.finishingIds) 
        ? initialSelection.finishingIds 
        : [];
      const performanceIds = Array.isArray(initialSelection.performanceIds) 
        ? initialSelection.performanceIds 
        : [];
      const constructionIds = Array.isArray(initialSelection.constructionIds) 
        ? initialSelection.constructionIds 
        : [];
      
      return {
        fabricId: initialSelection.fabricId ?? null,
        finishingIds: finishingIds,
        performanceIds: performanceIds,
        constructionIds: constructionIds,
        grammageWeight: initialSelection.grammageWeight ?? undefined,
        grammageUnit: initialSelection.grammageUnit ?? undefined,
      };
    }
    return {
      fabricId: null,
      finishingIds: [],
      performanceIds: [],
      constructionIds: [],
    };
  };

  const [selection, setSelection] = useState<ProductQualitySelection>(() => {
    const initial = getInitialSelection();
    console.warn('🔍 [useQualitySystem] Estado inicial criado:', {
      initial,
      initialSelection,
      hasInitialSelection: !!initialSelection,
      fabricId: initial.fabricId,
      finishingIds: initial.finishingIds,
      finishingIdsLength: Array.isArray(initial.finishingIds) ? initial.finishingIds.length : 0,
      performanceIds: initial.performanceIds,
      performanceIdsLength: Array.isArray(initial.performanceIds) ? initial.performanceIds.length : 0,
      constructionIds: initial.constructionIds,
      constructionIdsLength: Array.isArray(initial.constructionIds) ? initial.constructionIds.length : 0,
      initialStringified: JSON.stringify(initial),
      initialSelectionStringified: initialSelection ? JSON.stringify(initialSelection) : 'null/undefined'
    });
    return initial;
  });
  
  const [showAll, setShowAll] = useState({
    fabrics: false,
    finishing: false,
    performance: false,
    construction: false,
  });

  // Sincronizar selection com initialSelection quando ele mudar (importante para edição de produto)
  // Usar useRef para rastrear o valor anterior e evitar atualizações desnecessárias
  // Inicializar com a string do initialSelection atual para detectar mudanças na primeira renderização
  const getInitialSelectionString = (sel: ProductQualitySelection | null | undefined): string => {
    if (!sel || typeof sel !== 'object') return 'null';
    return JSON.stringify({
      fabricId: sel.fabricId ?? null,
      finishingIds: [...(Array.isArray(sel.finishingIds) ? sel.finishingIds : [])].sort(),
      performanceIds: [...(Array.isArray(sel.performanceIds) ? sel.performanceIds : [])].sort(),
      constructionIds: [...(Array.isArray(sel.constructionIds) ? sel.constructionIds : [])].sort(),
      grammageWeight: sel.grammageWeight ?? undefined,
      grammageUnit: sel.grammageUnit ?? undefined,
    });
  };
  
  const prevInitialSelectionRef = useRef<string | null>(null); // Inicializar como null para forçar primeira atualização
  
  useEffect(() => {
    // Criar uma string normalizada do initialSelection para comparação
    const currentSelectionString = getInitialSelectionString(initialSelection);
    
    // Armazenar valor anterior antes de atualizar (para usar depois)
    const prevSelectionString = prevInitialSelectionRef.current;
    
    // Verificar se é a primeira vez (prevInitialSelectionRef.current é null ou "null")
    const isFirstTime = prevSelectionString === null || prevSelectionString === 'null';
    
    // Verificar se initialSelection tem dados válidos
    const hasValidData = initialSelection !== null && 
      initialSelection !== undefined && 
      typeof initialSelection === 'object' &&
      (initialSelection.fabricId !== null || 
       (Array.isArray(initialSelection.finishingIds) && initialSelection.finishingIds.length > 0) ||
       (Array.isArray(initialSelection.performanceIds) && initialSelection.performanceIds.length > 0) ||
       (Array.isArray(initialSelection.constructionIds) && initialSelection.constructionIds.length > 0));
    
    // Verificar se está transitando de null/empty para dados válidos
    const wasNull = prevSelectionString === null || prevSelectionString === 'null';
    const transitioningFromNull = wasNull && hasValidData;
    
    // ✅ CORREÇÃO: Se está transitando de null para dados válidos, SEMPRE atualizar
    // Se não é a primeira vez E não está transitando E a string não mudou, não fazer nada
    if (!isFirstTime && !transitioningFromNull && prevSelectionString === currentSelectionString) {
      console.warn('⏭️ [useQualitySystem] initialSelection não mudou (mesma string), ignorando', {
        prev: prevSelectionString,
        current: currentSelectionString,
        isFirstTime,
        transitioningFromNull,
        hasValidData,
      });
      return;
    }
    
    console.warn('🔄 [useQualitySystem] initialSelection mudou de string ou transitando:', {
      prev: prevSelectionString,
      current: currentSelectionString,
      isFirstTime: isFirstTime,
      transitioningFromNull,
      hasValidData,
      initialSelection,
      initialSelectionType: typeof initialSelection,
      initialSelectionIsNull: initialSelection === null,
      initialSelectionIsUndefined: initialSelection === undefined,
    });
    
    // Atualizar referência ANTES de processar (para evitar loops)
    prevInitialSelectionRef.current = currentSelectionString;
    
    console.warn('🔍 [useQualitySystem] initialSelection mudou:', {
      initialSelection,
      type: typeof initialSelection,
      isNull: initialSelection === null,
      isUndefined: initialSelection === undefined,
      isObject: typeof initialSelection === 'object',
      keys: initialSelection ? Object.keys(initialSelection) : [],
      stringified: currentSelectionString,
      fabricId: initialSelection?.fabricId,
      finishingIds: initialSelection?.finishingIds,
      performanceIds: initialSelection?.performanceIds,
      constructionIds: initialSelection?.constructionIds,
    });
    
    // Se initialSelection é null ou undefined, resetar para estado vazio
    if (initialSelection === null || initialSelection === undefined) {
      console.warn('⚠️ [useQualitySystem] initialSelection é null/undefined, resetando para estado vazio');
      setSelection(prev => {
        // Só resetar se realmente estiver diferente do estado vazio
        if (prev.fabricId !== null || 
            (prev.finishingIds && prev.finishingIds.length > 0) ||
            (prev.performanceIds && prev.performanceIds.length > 0) ||
            (prev.constructionIds && prev.constructionIds.length > 0) ||
            prev.grammageWeight !== undefined ||
            prev.grammageUnit !== undefined) {
          console.warn('🔄 [useQualitySystem] Resetando selection para estado vazio');
          return {
            fabricId: null,
            finishingIds: [],
            performanceIds: [],
            constructionIds: [],
            // Manter campos calculados
            totalPoints: prev.totalPoints,
            finalQualityLevelName: prev.finalQualityLevelName,
            baseQualityLevelName: prev.baseQualityLevelName,
          };
        }
        return prev;
      });
      return;
    }
    
    // Verificar se initialSelection é um objeto válido
    if (typeof initialSelection !== 'object') {
      console.warn('⚠️ [useQualitySystem] initialSelection não é um objeto:', typeof initialSelection);
      return;
    }
    
    // ✅ CORREÇÃO CRÍTICA: Sempre atualizar quando initialSelection mudar de null para objeto ou quando objeto mudar
    // hasValidData já foi verificado acima, então usar diretamente
    
    console.warn('✅ [useQualitySystem] Atualizando selection com initialSelection:', {
      isFirstTime,
      transitioningFromNull,
      hasValidData,
      fabricId: initialSelection.fabricId,
      finishingIds: initialSelection.finishingIds,
      performanceIds: initialSelection.performanceIds,
      constructionIds: initialSelection.constructionIds,
      prevRef: prevSelectionString,
      currentString: currentSelectionString,
    });
    
    setSelection(prev => {
      // Normalizar arrays
      const initFinishing = Array.isArray(initialSelection.finishingIds) ? initialSelection.finishingIds : [];
      const initPerformance = Array.isArray(initialSelection.performanceIds) ? initialSelection.performanceIds : [];
      const initConstruction = Array.isArray(initialSelection.constructionIds) ? initialSelection.constructionIds : [];
      
      const newSelection = {
        fabricId: initialSelection.fabricId ?? null,
        finishingIds: [...initFinishing], // Criar nova cópia do array
        performanceIds: [...initPerformance], // Criar nova cópia do array
        constructionIds: [...initConstruction], // Criar nova cópia do array
        grammageWeight: initialSelection.grammageWeight ?? undefined,
        grammageUnit: initialSelection.grammageUnit ?? undefined,
        // Manter campos calculados se já existirem
        totalPoints: prev.totalPoints,
        finalQualityLevelName: prev.finalQualityLevelName,
        baseQualityLevelName: prev.baseQualityLevelName,
      };
      
      // ✅ CORREÇÃO: Se prevInitialSelectionRef.current era null ou "null" (primeira vez) OU se há dados válidos,
      // sempre atualizar, mesmo que a comparação diga que não há mudanças
      // Isso garante que quando initialSelection chega depois do primeiro render, ele será aplicado
      // NOTA: prevInitialSelectionRef.current já foi atualizado acima, então precisamos verificar o valor anterior
      // Mas como já atualizamos, vamos usar uma verificação diferente: se há dados válidos, sempre atualizar
      // OU se está transitando de null para válido
      const shouldForceUpdate = hasValidData || transitioningFromNull;
      
      // Verificar se realmente há mudanças antes de atualizar (mas só se não for primeira vez ou não tiver dados válidos)
      if (!shouldForceUpdate) {
        const hasChanges = 
          prev.fabricId !== newSelection.fabricId ||
          JSON.stringify([...(prev.finishingIds || [])].sort()) !== JSON.stringify(newSelection.finishingIds.sort()) ||
          JSON.stringify([...(prev.performanceIds || [])].sort()) !== JSON.stringify(newSelection.performanceIds.sort()) ||
          JSON.stringify([...(prev.constructionIds || [])].sort()) !== JSON.stringify(newSelection.constructionIds.sort()) ||
          prev.grammageWeight !== newSelection.grammageWeight ||
          prev.grammageUnit !== newSelection.grammageUnit;
        
        if (!hasChanges) {
          console.warn('⏭️ [useQualitySystem] Sem mudanças reais detectadas, mantendo selection anterior');
          return prev;
        }
      }
      
      console.warn('✅ [useQualitySystem] Novo selection criado:', {
        isFirstTime,
        shouldForceUpdate,
        hasValidData,
        prev: {
          fabricId: prev.fabricId,
          finishingIds: prev.finishingIds,
          performanceIds: prev.performanceIds,
          constructionIds: prev.constructionIds,
        },
        newSelection: {
          fabricId: newSelection.fabricId,
          finishingIds: newSelection.finishingIds,
          performanceIds: newSelection.performanceIds,
          constructionIds: newSelection.constructionIds,
          grammageWeight: newSelection.grammageWeight,
          grammageUnit: newSelection.grammageUnit,
        },
      });
      
      return newSelection;
    });
  }, [initialSelection]);

  // Fetch all quality system data
  const { data: qualitySystemData, isLoading: isLoadingQualityData } = useQuery<QualitySystemData>({
    queryKey: ['qualitySystemData'],
    queryFn: async () => {
      try {
        const { data: qualityLevels, error: qlError } = await supabase
          .from('quality_levels')
          .select('*')
          .eq('is_active', true);
        if (qlError) throw qlError;

        const { data: fabrics, error: fError } = await supabase
          .from('fabric_matrix')
          .select('*, quality_levels(name)')
          .eq('is_active', true);
        if (fError) throw fError;
        
        const mappedFabrics = fabrics.map(f => ({
          ...f,
          quality_level_name: (f.quality_levels as unknown as { name: string }).name,
        }));

        const { data: finishing, error: finError } = await supabase
          .from('quality_finishing')
          .select('*')
          .eq('is_active', true);
        if (finError) throw finError;

        const { data: performance, error: perfError } = await supabase
          .from('quality_performance')
          .select('*')
          .eq('is_active', true);
        if (perfError) throw perfError;

        const { data: construction, error: constError } = await supabase
          .from('quality_construction')
          .select('*')
          .eq('is_active', true);
        if (constError) throw constError;

        const { data: grammageRules, error: grError } = await supabase
          .from('quality_grammage_rules')
          .select('*')
          .eq('is_applicable', true);
        if (grError) throw grError;

        return {
          qualityLevels: qualityLevels as QualityLevel[],
          fabrics: mappedFabrics as Fabric[],
          finishing: finishing as QualityParameter[],
          performance: performance as QualityParameter[],
          construction: construction as QualityParameter[],
          grammageRules: grammageRules as GrammageRule[],
          categoryFabricShortlist: [],
          categoryFinishingShortlist: [],
          categoryPerformanceShortlist: [],
          categoryConstructionShortlist: [],
        };
      } catch (error) {
        console.error('Error fetching quality system data:', error);
        throw error;
      }
    },
  });

  // Fetch category-specific shortlists
  const { data: categoryShortlists, isLoading: isLoadingShortlists } = useQuery({
    queryKey: ['categoryShortlists', categoryId],
    queryFn: async () => {
      if (!categoryId) return null;

      try {
        const { data: fabricShortlist, error: fsError } = await supabase
          .from('category_fabric_shortlist')
          .select('fabric_id, fabric_matrix(*, quality_levels(name))')
          .eq('category_id', categoryId)
          .eq('is_active', true)
          .order('priority');
        if (fsError) throw fsError;
        
        const mappedFabricShortlist = fabricShortlist.map(item => ({
          ...(item.fabric_matrix as unknown as Fabric),
          quality_level_name: (item.fabric_matrix as unknown as { quality_levels: { name: string } }).quality_levels.name,
        }));

        const { data: finishingShortlist, error: fisError } = await supabase
          .from('category_finishing_shortlist')
          .select('finishing_id, quality_finishing(*)')
          .eq('category_id', categoryId)
          .eq('is_active', true)
          .order('priority');
        if (fisError) throw fisError;
        const mappedFinishingShortlist = finishingShortlist.map(item => item.quality_finishing as unknown as QualityParameter);

        const { data: performanceShortlist, error: psError } = await supabase
          .from('category_performance_shortlist')
          .select('performance_id, quality_performance(*)')
          .eq('category_id', categoryId)
          .eq('is_active', true)
          .order('priority');
        if (psError) throw psError;
        const mappedPerformanceShortlist = performanceShortlist.map(item => item.quality_performance as unknown as QualityParameter);

        const { data: constructionShortlist, error: csError } = await supabase
          .from('category_construction_shortlist')
          .select('construction_id, quality_construction(*)')
          .eq('category_id', categoryId)
          .eq('is_active', true)
          .order('priority');
        if (csError) throw csError;
        const mappedConstructionShortlist = constructionShortlist.map(item => item.quality_construction as unknown as QualityParameter);

        return {
          categoryFabricShortlist: mappedFabricShortlist,
          categoryFinishingShortlist: mappedFinishingShortlist,
          categoryPerformanceShortlist: mappedPerformanceShortlist,
          categoryConstructionShortlist: mappedConstructionShortlist,
        };
      } catch (error) {
        console.error('Error fetching category shortlists:', error);
        throw error;
      }
    },
    enabled: !!categoryId,
  });

  const allData = qualitySystemData ? { ...qualitySystemData, ...categoryShortlists } : null;

  const getQualityLevelById = useCallback((id: string | null) => {
    return allData?.qualityLevels.find(level => level.id === id);
  }, [allData]);

  const getFabricById = useCallback((id: string | null) => {
    return allData?.fabrics.find(fabric => fabric.id === id);
  }, [allData]);

  const getQualityParameterById = useCallback((type: 'finishing' | 'performance' | 'construction', id: string) => {
    if (!allData) return null;
    switch (type) {
      case 'finishing': return allData.finishing.find(p => p.id === id);
      case 'performance': return allData.performance.find(p => p.id === id);
      case 'construction': return allData.construction.find(p => p.id === id);
      default: return null;
    }
  }, [allData]);

  const getGrammageRuleBySubcategory = useCallback((subcategoryId: string | null) => {
    if (!subcategoryId || !allData) return null;
    return allData.grammageRules.find(rule => rule.clothing_type === subcategoryId);
  }, [allData, subcategoryId]);

  const calculateQualityPoints = useCallback((): QualityCalculation | null => {
    if (!allData || !selection.fabricId) return null;

    const selectedFabric = getFabricById(selection.fabricId);
    if (!selectedFabric) return null;

    const baseLevel = getQualityLevelById(selectedFabric.quality_level_id);
    if (!baseLevel) return null;

    let finishingPoints = 0;
    for (const id of selection.finishingIds) {
      finishingPoints += getQualityParameterById('finishing', id)?.points || 0;
    }
    finishingPoints = Math.min(finishingPoints, 2.0);

    let performancePoints = 0;
    for (const id of selection.performanceIds) {
      performancePoints += getQualityParameterById('performance', id)?.points || 0;
    }
    performancePoints = Math.min(performancePoints, 2.0);

    let constructionPoints = 0;
    for (const id of selection.constructionIds) {
      constructionPoints += getQualityParameterById('construction', id)?.points || 0;
    }
    constructionPoints = Math.min(constructionPoints, 3.0);

    let grammagePoints = 0;
    const grammageRule = getGrammageRuleBySubcategory(subcategoryId);
    if (grammageRule && selection.grammageWeight !== null && selection.grammageWeight !== undefined) {
      if (selection.grammageWeight >= grammageRule.min_weight) {
        grammagePoints = grammageRule.points;
      }
    }
    grammagePoints = Math.min(grammagePoints, 1.0);

    const totalPoints = finishingPoints + performancePoints + constructionPoints + grammagePoints;

    let finalLevelName = baseLevel.display_name;
    if (totalPoints >= 7) finalLevelName = getQualityLevelById(allData.qualityLevels.find(ql => ql.name === 'luxo')?.id || '')?.display_name || 'Luxo';
    else if (totalPoints >= 5) finalLevelName = getQualityLevelById(allData.qualityLevels.find(ql => ql.name === 'alta_qualidade')?.id || '')?.display_name || 'Alta Qualidade';
    else if (totalPoints >= 3) finalLevelName = getQualityLevelById(allData.qualityLevels.find(ql => ql.name === 'premium')?.id || '')?.display_name || 'Premium';
    else if (totalPoints >= 1) finalLevelName = getQualityLevelById(allData.qualityLevels.find(ql => ql.name === 'qualidade')?.id || '')?.display_name || 'Qualidade';
    else finalLevelName = getQualityLevelById(allData.qualityLevels.find(ql => ql.name === 'basico')?.id || '')?.display_name || 'Básico';

    return {
      baseLevelName: baseLevel.display_name,
      finishingPoints,
      performancePoints,
      constructionPoints,
      grammagePoints,
      totalPoints,
      finalLevelName,
    };
  }, [allData, selection, getFabricById, getQualityLevelById, getQualityParameterById, getGrammageRuleBySubcategory, subcategoryId]);

  // ✅ CORREÇÃO: Remover loop infinito - não incluir calculateQualityPoints nas dependências
  // Recalcular apenas quando as seleções mudarem, não quando a função mudar
  useEffect(() => {
    const calculated = calculateQualityPoints();
    if (calculated) {
      setSelection(prev => {
        // ✅ Evitar atualização desnecessária se os valores não mudaram
        if (
          prev.totalPoints === calculated.totalPoints &&
          prev.finalQualityLevelName === calculated.finalLevelName &&
          prev.baseQualityLevelName === calculated.baseLevelName
        ) {
          return prev;
        }
        
        return {
          ...prev,
          totalPoints: calculated.totalPoints,
          finalQualityLevelName: calculated.finalLevelName,
          baseQualityLevelName: calculated.baseLevelName,
        };
      });
    }
  }, [selection.fabricId, selection.finishingIds, selection.performanceIds, selection.constructionIds, selection.grammageWeight]);

  const validatePerformanceSelection = useCallback((selectedIds: string[]): { isValid: boolean; error?: string } => {
    const impermeavel = selectedIds.some(id => getQualityParameterById('performance', id)?.name === 'impermeavel');
    const resistenteAgua = selectedIds.some(id => getQualityParameterById('performance', id)?.name === 'resistente_agua');

    if (impermeavel && resistenteAgua) {
      return {
        isValid: false,
        error: 'Impermeável e Resistente à Água são mutuamente exclusivos',
      };
    }
    return { isValid: true };
  }, [getQualityParameterById]);

  const validateFinishingSelection = useCallback((selectedIds: string[]): { isValid: boolean; error?: string } => {
    let currentPoints = 0;
    for (const id of selectedIds) {
      currentPoints += getQualityParameterById('finishing', id)?.points || 0;
    }
    if (currentPoints > 2.0) {
      return {
        isValid: false,
        error: `Pontos de acabamento excedem o máximo permitido (2.0). Pontos atuais: ${currentPoints}`,
      };
    }
    return { isValid: true };
  }, [getQualityParameterById]);

  const validateConstructionSelection = useCallback((selectedIds: string[]): { isValid: boolean; error?: string } => {
    let currentPoints = 0;
    for (const id of selectedIds) {
      currentPoints += getQualityParameterById('construction', id)?.points || 0;
    }
    if (currentPoints > 3.0) {
      return {
        isValid: false,
        error: `Pontos de construção excedem o máximo permitido (3.0). Pontos atuais: ${currentPoints}`,
      };
    }
    return { isValid: true };
  }, [getQualityParameterById]);

  const validateGrammageSelection = useCallback((weight: number | null, unit: 'GSM' | 'OZ' | null): { isValid: boolean; error?: string } => {
    const rule = getGrammageRuleBySubcategory(subcategoryId);
    if (rule && rule.is_applicable && weight !== null && unit !== null) {
      if (weight < rule.min_weight || unit !== rule.weight_unit) {
        return {
          isValid: false,
          error: `A gramatura deve ser de pelo menos ${rule.min_weight} ${rule.weight_unit} para esta subcategoria.`,
        };
      }
    }
    return { isValid: true };
  }, [getGrammageRuleBySubcategory, subcategoryId]);

  const isLoading = isLoadingQualityData || isLoadingShortlists;

  return {
    selection,
    setSelection,
    showAll,
    setShowAll,
    qualitySystemData: allData,
    isLoading,
    calculateQualityPoints,
    getQualityLevelById,
    getFabricById,
    getQualityParameterById,
    getGrammageRuleBySubcategory,
    validatePerformanceSelection,
    validateFinishingSelection,
    validateConstructionSelection,
    validateGrammageSelection,
  };
}
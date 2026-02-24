import { useState, useEffect, useCallback, useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '../../lib/supabase';
import { mapSubcategoryNameToClothingType, meetsGrammageForPoints } from '@/utils/grammage-clothing-type';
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
  subcategoryName?: string | null;
  initialSelection?: ProductQualitySelection | null;
}

export function useQualitySystem({ categoryId, subcategoryName, initialSelection }: UseQualitySystemProps) {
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
    return getInitialSelection();
  });
  
  const [showAll, setShowAll] = useState({
    // Expandir automaticamente quando há tecido pré-selecionado (edição/duplicação)
    fabrics: initialSelection?.fabricId != null,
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
    
    console.log('🔍 useQualitySystem - Sincronizando initialSelection:', {
      isFirstTime,
      hasValidData,
      transitioningFromNull,
      prevSelectionString: prevSelectionString?.substring(0, 50),
      currentSelectionString: currentSelectionString?.substring(0, 50),
      initialSelection: initialSelection ? {
        fabricId: initialSelection.fabricId,
        finishingIds: initialSelection.finishingIds?.length || 0,
        performanceIds: initialSelection.performanceIds?.length || 0,
        constructionIds: initialSelection.constructionIds?.length || 0,
      } : null
    });
    
    // ✅ CORREÇÃO: Se está transitando de null para dados válidos, SEMPRE atualizar
    // Se não é a primeira vez E não está transitando E a string não mudou, não fazer nada
    if (!isFirstTime && !transitioningFromNull && prevSelectionString === currentSelectionString) {
      console.log('⏭️ useQualitySystem - Pulando atualização (sem mudanças)');
      return;
    }
    
    // Atualizar referência ANTES de processar (para evitar loops)
    prevInitialSelectionRef.current = currentSelectionString;
    
    // Se initialSelection é null ou undefined, resetar para estado vazio
    if (initialSelection === null || initialSelection === undefined) {
      setSelection(prev => {
        // Só resetar se realmente estiver diferente do estado vazio
        if (prev.fabricId !== null || 
            (prev.finishingIds && prev.finishingIds.length > 0) ||
            (prev.performanceIds && prev.performanceIds.length > 0) ||
            (prev.constructionIds && prev.constructionIds.length > 0) ||
            prev.grammageWeight !== undefined ||
            prev.grammageUnit !== undefined) {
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
      return;
    }
    
    setSelection(prev => {
      // Não sobrescrever se o usuário já trocou o tecido: initialSelection pode estar desatualizado (ex.: duplicou, trocou tecido, wizard ainda não atualizou)
      if (prev.fabricId !== null && initialSelection.fabricId != null && prev.fabricId !== initialSelection.fabricId) {
        return prev;
      }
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

  /** Resolve grammage rule by subcategory name (maps to clothing_type slug used in DB). */
  const getGrammageRuleBySubcategory = useCallback((subcategoryNameArg?: string | null) => {
    const name = subcategoryNameArg ?? subcategoryName ?? null;
    if (!name || !allData) return null;
    const slug = mapSubcategoryNameToClothingType(name);
    if (!slug) return null;
    return allData.grammageRules.find(rule => rule.clothing_type === slug) ?? null;
  }, [allData, subcategoryName]);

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
    const grammageRule = getGrammageRuleBySubcategory(subcategoryName);
    const hasValidGrammage =
      Number.isFinite(selection.grammageWeight) &&
      selection.grammageUnit != null &&
      selection.grammageUnit !== '';
    if (
      grammageRule &&
      hasValidGrammage &&
      meetsGrammageForPoints(selection.grammageWeight!, selection.grammageUnit, grammageRule)
    ) {
      grammagePoints = grammageRule.points;
    }
    grammagePoints = Math.min(grammagePoints, 1.0);

    const totalPoints = finishingPoints + performancePoints + constructionPoints + grammagePoints;

    // Regras de ascenção a partir do nível base do tecido
    // Ordem canônica dos níveis
    const LEVEL_ORDER = ['basico', 'qualidade', 'premium', 'alta_qualidade', 'luxo'] as const;

    // Nome do nível base (do tecido)
    const baseNameRaw = (baseLevel as any).name as string | undefined;
    const baseName =
      baseNameRaw ||
      baseLevel.display_name.toLowerCase().replace(/\s+/g, '_');

    const baseIndexRaw = LEVEL_ORDER.indexOf(baseName as (typeof LEVEL_ORDER)[number]);
    const baseIndex = baseIndexRaw === -1 ? 0 : baseIndexRaw;

    // Regra de ascenção:
    // - Subir 2 níveis: total >= 6 e pelo menos 3 pontos vindos de confecção
    // - Senão, subir 1 nível: total >= 4 e pelo menos 2 pontos vindos de (confecção + performance)
    // - Caso contrário: permanece no nível base
    let deltaLevels = 0;
    const perfPlusConstruction = performancePoints + constructionPoints;

    if (totalPoints >= 6 && constructionPoints >= 3) {
      deltaLevels = 2;
    } else if (totalPoints >= 4 && perfPlusConstruction >= 2) {
      deltaLevels = 1;
    }

    const targetIndex = Math.min(baseIndex + deltaLevels, LEVEL_ORDER.length - 1);
    const finalNameKey = LEVEL_ORDER[targetIndex];

    const finalLevel =
      getQualityLevelById(allData.qualityLevels.find(ql => ql.name === finalNameKey)?.id || '') ||
      baseLevel;

    const finalLevelName = finalLevel.display_name;

    return {
      baseLevelName: baseLevel.display_name,
      finishingPoints,
      performancePoints,
      constructionPoints,
      grammagePoints,
      totalPoints,
      finalLevelName,
    };
  }, [allData, selection, getFabricById, getQualityLevelById, getQualityParameterById, getGrammageRuleBySubcategory, subcategoryName]);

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
    const rule = getGrammageRuleBySubcategory(subcategoryName);
    const hasValidWeight = weight != null && Number.isFinite(weight) && unit != null && unit !== '';
    if (rule && rule.is_applicable && hasValidWeight) {
      const meets = meetsGrammageForPoints(weight, unit, rule);
      if (!meets) {
        const msg =
          rule.clothing_type === 'calca_jeans'
            ? `A gramatura deve ser acima de ${rule.min_weight} ${rule.weight_unit} para esta subcategoria.`
            : `A gramatura deve ser de pelo menos ${rule.min_weight} ${rule.weight_unit} para esta subcategoria.`;
        return { isValid: false, error: msg };
      }
    }
    return { isValid: true };
  }, [getGrammageRuleBySubcategory, subcategoryName]);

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
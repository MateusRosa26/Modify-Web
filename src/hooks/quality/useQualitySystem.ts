import { useState, useEffect, useCallback } from 'react';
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
  const [selection, setSelection] = useState<ProductQualitySelection>(
    initialSelection || {
      fabricId: null,
      finishingIds: [],
      performanceIds: [],
      constructionIds: [],
    }
  );
  
  const [showAll, setShowAll] = useState({
    fabrics: false,
    finishing: false,
    performance: false,
    construction: false,
  });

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
// HOOK PARA SISTEMA DE QUALIDADE
// =====================================================

import { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';

interface Fabric {
  id: string;
  name: string;
  description?: string;
  points: number;
}

interface QualityOption {
  id: string;
  name: string;
  description?: string;
  points: number;
}

interface GrammageRule {
  id: string;
  clothing_type: string;
  display_name: string;
  min_weight: number;
  weight_unit: string;
  points: number;
  is_applicable: boolean;
}

// Função para mapear nome da subcategoria para clothing_type
function mapSubcategoryToClothingType(subcategoryName: string): string | null {
  const name = subcategoryName.toLowerCase().trim();
  
  // Mapeamento de subcategorias para clothing_type baseado nos nomes reais
  if (name === 'camiseta' || name.includes('camiseta')) {
    return 'camiseta';
  }
  if (name === 'manga longa' || name.includes('manga longa')) {
    return 'manga_longa';
  }
  if (name === 'moletom' || name.includes('moletom')) {
    // Verificar se é casaco ou calça baseado no contexto
    if (name.includes('casaco') || name.includes('jaqueta')) {
      return 'casaco_moletom';
    }
    if (name.includes('calça') || name.includes('calca')) {
      return 'calca_moletom';
    }
    // Se for só "Moletom", assumir que é casaco
    return 'casaco_moletom';
  }
  if (name === 'jeans' || name.includes('jeans')) {
    // Verificar se é calça jeans
    if (name.includes('calça') || name.includes('calca')) {
      return 'calca_jeans';
    }
    // Se for só "Jeans", assumir que é calça
    return 'calca_jeans';
  }
  if (name.includes('lã') || name.includes('merino') || name.includes('la_merino')) {
    // Para lã merino, mapear como camiseta (mais comum)
    return 'camiseta';
  }
  
  // Se não encontrar mapeamento, retorna null (sem gramatura)
  return null;
}

export function useQualitySystem(categoryId?: string, subcategoryId?: string) {
  const [fabrics, setFabrics] = useState<Fabric[]>([]);
  const [allFabrics, setAllFabrics] = useState<Fabric[]>([]);
  const [finishing, setFinishing] = useState<QualityOption[]>([]);
  const [allFinishing, setAllFinishing] = useState<QualityOption[]>([]);
  const [performance, setPerformance] = useState<QualityOption[]>([]);
  const [allPerformance, setAllPerformance] = useState<QualityOption[]>([]);
  const [construction, setConstruction] = useState<QualityOption[]>([]);
  const [allConstruction, setAllConstruction] = useState<QualityOption[]>([]);
  const [grammageRules, setGrammageRules] = useState<GrammageRule[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!categoryId) {
      setLoading(false);
      return;
    }

    const loadQualityData = async () => {
      try {
        setLoading(true);
        setError(null);

        // Carregar tecidos - USAR SHORTLIST POR CATEGORIA
        let fabricsData = [];
        let fabricsError = null;

        if (categoryId) {
          // Buscar shortlist de tecidos para a categoria
          const { data: shortlistData, error: shortlistError } = await supabase
            .from('category_fabric_shortlist')
            .select(`
              fabric_id,
              priority,
              fabric_matrix (
                id,
                name,
                display_name,
                description,
                quality_level_id,
                fabric_type,
                has_grammage
              )
            `)
            .eq('category_id', categoryId)
            .eq('is_active', true)
            .order('priority');

          if (shortlistError) {
            fabricsError = shortlistError;
          } else if (shortlistData && shortlistData.length > 0) {
            // Usar shortlist da categoria
            fabricsData = shortlistData.map(item => item.fabric_matrix).filter(Boolean);
          } else {
            // Fallback: todos os tecidos se não houver shortlist
            const { data: allFabricsData, error: allFabricsError } = await supabase
              .from('fabric_matrix')
              .select('*')
              .eq('is_active', true)
              .order('display_name');
            
            fabricsData = allFabricsData || [];
            fabricsError = allFabricsError;
          }
        } else {
          // Se não tem categoria, carregar todos os tecidos
          const { data: allFabricsData, error: allFabricsError } = await supabase
            .from('fabric_matrix')
            .select('*')
            .eq('is_active', true)
            .order('display_name');
          
          fabricsData = allFabricsData || [];
          fabricsError = allFabricsError;
        }

        if (fabricsError) throw fabricsError;

        // Carregar acabamentos - USAR SHORTLIST POR CATEGORIA
        let finishingData = [];
        let finishingError = null;

        if (categoryId) {
          const { data: finishingShortlistData, error: finishingShortlistError } = await supabase
            .from('category_finishing_shortlist')
            .select(`
              finishing_id,
              priority,
              quality_finishing (
                id,
                name,
                display_name,
                description,
                points
              )
            `)
            .eq('category_id', categoryId)
            .eq('is_active', true)
            .order('priority');

          if (finishingShortlistError) {
            finishingError = finishingShortlistError;
          } else if (finishingShortlistData && finishingShortlistData.length > 0) {
            finishingData = finishingShortlistData.map(item => item.quality_finishing).filter(Boolean);
          } else {
            const { data: allFinishingData, error: allFinishingError } = await supabase
              .from('quality_finishing')
              .select('*')
              .eq('is_active', true)
              .order('name');
            
            finishingData = allFinishingData || [];
            finishingError = allFinishingError;
          }
        } else {
          const { data: allFinishingData, error: allFinishingError } = await supabase
            .from('quality_finishing')
            .select('*')
            .eq('is_active', true)
            .order('name');
          
          finishingData = allFinishingData || [];
          finishingError = allFinishingError;
        }

        if (finishingError) throw finishingError;

        // Carregar performance - USAR SHORTLIST POR CATEGORIA
        let performanceData = [];
        let performanceError = null;

        if (categoryId) {
          const { data: performanceShortlistData, error: performanceShortlistError } = await supabase
            .from('category_performance_shortlist')
            .select(`
              performance_id,
              priority,
              quality_performance (
                id,
                name,
                display_name,
                description,
                points
              )
            `)
            .eq('category_id', categoryId)
            .eq('is_active', true)
            .order('priority');

          if (performanceShortlistError) {
            performanceError = performanceShortlistError;
          } else if (performanceShortlistData && performanceShortlistData.length > 0) {
            performanceData = performanceShortlistData.map(item => item.quality_performance).filter(Boolean);
          } else {
            const { data: allPerformanceData, error: allPerformanceError } = await supabase
              .from('quality_performance')
              .select('*')
              .eq('is_active', true)
              .order('name');
            
            performanceData = allPerformanceData || [];
            performanceError = allPerformanceError;
          }
        } else {
          const { data: allPerformanceData, error: allPerformanceError } = await supabase
            .from('quality_performance')
            .select('*')
            .eq('is_active', true)
            .order('name');
          
          performanceData = allPerformanceData || [];
          performanceError = allPerformanceError;
        }

        if (performanceError) throw performanceError;

        // Carregar confecção - USAR SHORTLIST POR CATEGORIA
        let constructionData = [];
        let constructionError = null;

        if (categoryId) {
          const { data: constructionShortlistData, error: constructionShortlistError } = await supabase
            .from('category_construction_shortlist')
            .select(`
              construction_id,
              priority,
              quality_construction (
                id,
                name,
                display_name,
                description,
                points
              )
            `)
            .eq('category_id', categoryId)
            .eq('is_active', true)
            .order('priority');

          if (constructionShortlistError) {
            constructionError = constructionShortlistError;
          } else if (constructionShortlistData && constructionShortlistData.length > 0) {
            constructionData = constructionShortlistData.map(item => item.quality_construction).filter(Boolean);
          } else {
            const { data: allConstructionData, error: allConstructionError } = await supabase
              .from('quality_construction')
              .select('*')
              .eq('is_active', true)
              .order('name');
            
            constructionData = allConstructionData || [];
            constructionError = allConstructionError;
          }
        } else {
          const { data: allConstructionData, error: allConstructionError } = await supabase
            .from('quality_construction')
            .select('*')
            .eq('is_active', true)
            .order('name');
          
          constructionData = allConstructionData || [];
          constructionError = allConstructionError;
        }

        if (constructionError) throw constructionError;

        // Carregar regras de gramatura baseadas no tipo de roupa
        let grammageData = [];
        let grammageError = null;

        if (subcategoryId) {
          // Buscar nome da subcategoria para mapear com clothing_type
          const { data: subcategoryData, error: subcategoryError } = await supabase
            .from('product_subcategories')
            .select('name')
            .eq('id', subcategoryId)
            .single();

          if (subcategoryError) {
            grammageError = subcategoryError;
          } else if (subcategoryData) {
            // Mapear nome da subcategoria para clothing_type
            const clothingType = mapSubcategoryToClothingType(subcategoryData.name);
            console.log('🔍 Mapeamento de gramatura:', {
              subcategoryName: subcategoryData.name,
              clothingType: clothingType
            });
            
            if (clothingType) {
              const { data: rulesData, error: rulesError } = await supabase
                .from('quality_grammage_rules')
                .select('*')
                .eq('clothing_type', clothingType)
                .eq('is_applicable', true);
              
              console.log('📊 Regras de gramatura encontradas:', {
                clothingType,
                rulesCount: rulesData?.length || 0,
                rules: rulesData
              });
              
              grammageData = rulesData || [];
              grammageError = rulesError;
            } else {
              console.log('⚠️ Nenhum mapeamento encontrado para:', subcategoryData.name);
            }
          }
        }

        if (grammageError) throw grammageError;

        // Atualizar estados
        setFabrics(fabricsData || []);
        setAllFabrics(fabricsData || []);
        setFinishing(finishingData || []);
        setAllFinishing(finishingData || []);
        setPerformance(performanceData || []);
        setAllPerformance(performanceData || []);
        setConstruction(constructionData || []);
        setAllConstruction(constructionData || []);
        setGrammageRules(grammageData || []);

      } catch (err) {
        console.error('Erro ao carregar sistema de qualidade:', err);
        setError(err instanceof Error ? err.message : 'Erro desconhecido');
      } finally {
        setLoading(false);
      }
    };

    loadQualityData();
  }, [categoryId, subcategoryId]);

  // Função para carregar todos os tecidos
  const loadAllFabrics = async () => {
    try {
      const { data: allFabricsData, error: allFabricsError } = await supabase
        .from('fabric_matrix')
        .select('*')
        .eq('is_active', true)
        .order('display_name');
      
      if (allFabricsError) throw allFabricsError;
      setAllFabrics(allFabricsData || []);
    } catch (err) {
      console.error('Erro ao carregar todos os tecidos:', err);
    }
  };

  // Função para carregar todos os acabamentos
  const loadAllFinishing = async () => {
    try {
      const { data: allFinishingData, error: allFinishingError } = await supabase
        .from('quality_finishing')
        .select('*')
        .eq('is_active', true)
        .order('name');
      
      if (allFinishingError) throw allFinishingError;
      setAllFinishing(allFinishingData || []);
    } catch (err) {
      console.error('Erro ao carregar todos os acabamentos:', err);
    }
  };

  // Função para carregar toda a performance
  const loadAllPerformance = async () => {
    try {
      const { data: allPerformanceData, error: allPerformanceError } = await supabase
        .from('quality_performance')
        .select('*')
        .eq('is_active', true)
        .order('name');
      
      if (allPerformanceError) throw allPerformanceError;
      setAllPerformance(allPerformanceData || []);
    } catch (err) {
      console.error('Erro ao carregar toda a performance:', err);
    }
  };

  // Função para carregar toda a confecção
  const loadAllConstruction = async () => {
    try {
      const { data: allConstructionData, error: allConstructionError } = await supabase
        .from('quality_construction')
        .select('*')
        .eq('is_active', true)
        .order('name');
      
      if (allConstructionError) throw allConstructionError;
      setAllConstruction(allConstructionData || []);
    } catch (err) {
      console.error('Erro ao carregar toda a confecção:', err);
    }
  };

  return {
    fabrics,
    allFabrics,
    finishing,
    allFinishing,
    performance,
    allPerformance,
    construction,
    allConstruction,
    grammageRules,
    loading,
    error,
    loadAllFabrics,
    loadAllFinishing,
    loadAllPerformance,
    loadAllConstruction
  };
}

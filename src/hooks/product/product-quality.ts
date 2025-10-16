import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../../lib/supabase';

export interface ProductQuality {
  id: string;
  quality_level: string;
  fabric_name: string;
  quality_points: number;
}

export interface QualityLevel {
  id: string;
  name: string;
  description: string;
  points: number;
}

export interface Fabric {
  id: string;
  name: string;
  description: string;
}

export function useProductQuality(productIds: string[]) {
  const [qualityData, setQualityData] = useState<Map<string, ProductQuality>>(new Map());
  const [qualityLevels, setQualityLevels] = useState<QualityLevel[]>([]);
  const [fabrics, setFabrics] = useState<Fabric[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const fetchQualityData = useCallback(async () => {
    if (productIds.length === 0) return;

    setIsLoading(true);
    setError(null);

    try {
      // Buscar dados de qualidade dos produtos
      const { data: qualityData, error: qualityError } = await supabase
        .from('product_quality')
        .select(`
          product_id,
          quality_level_id,
          fabric_id,
          quality_points,
          quality_levels!inner(
            id,
            name,
            description,
            points
          ),
          fabric_matrix!inner(
            id,
            name,
            description
          )
        `)
        .in('product_id', productIds);

      if (qualityError) throw qualityError;

      // Processar dados de qualidade
      const qualityMap = new Map<string, ProductQuality>();
      if (qualityData) {
        qualityData.forEach(item => {
          qualityMap.set(item.product_id, {
            id: item.product_id,
            quality_level: (item.quality_levels as any).name,
            fabric_name: (item.fabric_matrix as any).name,
            quality_points: item.quality_points || (item.quality_levels as any).points
          });
        });
      }

      setQualityData(qualityMap);

      // Buscar todos os níveis de qualidade disponíveis
      const { data: levelsData, error: levelsError } = await supabase
        .from('quality_levels')
        .select('*')
        .order('points', { ascending: true });

      if (levelsError) throw levelsError;
      setQualityLevels(levelsData || []);

      // Buscar todos os tecidos disponíveis
      const { data: fabricsData, error: fabricsError } = await supabase
        .from('fabric_matrix')
        .select('*')
        .order('name', { ascending: true });

      if (fabricsError) throw fabricsError;
      setFabrics(fabricsData || []);

    } catch (err) {
      console.error('Erro ao buscar dados de qualidade:', err);
      setError(err instanceof Error ? err : new Error('Erro desconhecido'));
    } finally {
      setIsLoading(false);
    }
  }, [productIds]);

  const getProductQuality = useCallback((productId: string): ProductQuality | null => {
    return qualityData.get(productId) || null;
  }, [qualityData]);

  useEffect(() => {
    fetchQualityData();
  }, [fetchQualityData]);

  return {
    qualityData,
    qualityLevels,
    fabrics,
    getProductQuality,
    isLoading,
    error,
    refetch: fetchQualityData
  };
}

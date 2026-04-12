import { useQuery } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';

export interface SellerTag {
  id: string;
  label: string;
  value: string;
  color: string;
  background_color: string;
}

/**
 * Busca todas as tags de estilo cadastradas na tabela seller_tags.
 * Usado no dropdown "Estilos" do header do marketplace para listar todos os estilos disponíveis.
 */
export function useAllStyleTags() {
  const { data: tags = [], isLoading, error } = useQuery({
    queryKey: ['all-style-tags'],
    queryFn: async (): Promise<SellerTag[]> => {
      const { data, error: tagsError } = await supabase
        .from('seller_tags')
        .select('id, label, value, color, background_color')
        .order('label', { ascending: true });

      if (tagsError) {
        console.error('Erro ao buscar tags de estilo:', tagsError);
        throw new Error(`Erro ao buscar tags: ${tagsError.message}`);
      }

      return (data || []) as SellerTag[];
    },
    staleTime: 10 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
    refetchOnWindowFocus: false,
  });

  return {
    tags,
    isLoading,
    error,
  };
}

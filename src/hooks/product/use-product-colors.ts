import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import { getStandardColors, getSellerCustomColors } from '@lib/colors';

// Definir interfaces localmente para evitar problemas de importação
export interface ColorOption {
  id: string;
  name: string;
  displayName: string;
  hexCode: string;
  category: 'standard' | 'custom' | 'product';
  isCustom: boolean;
  isAvailable: boolean;
  sellerId?: string;
  sortOrder: number;
  colorGroup?: string | null;
}

export interface StandardColor {
  id: string;
  name: string;
  hex_code: string;
  is_active: boolean;
  is_system_default: boolean;
  created_at: string;
  color_group?: string | null;
  sort_order?: number;
  display_name?: string | null;
}

export interface CustomColor {
  id: string;
  seller_id: string;
  name: string;
  hex_code: string;
  is_active: boolean;
  created_at: string;
  sort_order?: number;
  display_name?: string | null;
}

export interface ColorMatrix {
  [sizeName: string]: string[]; // Tamanho -> Array de IDs de cores
}

export interface ProductColorsData {
  availableColors: ColorOption[];
  selectedColors: string[];
  colorMatrix: ColorMatrix;
  hasColors: boolean;
}

export function useProductColors(sellerId?: string) {
  const queryClient = useQueryClient();

  // Buscar cores disponíveis (padrão + customizadas)
  const colorsQuery = useQuery({
    queryKey: ['product-colors', sellerId],
    queryFn: async (): Promise<ProductColorsData> => {
      try {
        // Buscar cores padrão
        const standardColors = await getStandardColors();
        
        // Buscar cores customizadas se sellerId fornecido
        let customColors: CustomColor[] = [];
        if (sellerId) {
          try {
            customColors = await getSellerCustomColors(sellerId);
          } catch (error: any) {
            // Se der erro 409 ou outro erro ao buscar cores customizadas, logar mas continuar
            console.warn('Aviso ao buscar cores customizadas:', error);
            // Continuar com cores padrão apenas
            customColors = [];
          }
        }

        // Mapear cores padrão
        const standardColorOptions: ColorOption[] = standardColors.map(color => ({
          id: color.id,
          name: color.name,
          displayName: color.display_name || color.name,
          hexCode: color.hex_code,
          category: 'standard' as const,
          isCustom: false,
          isAvailable: color.is_active,
          sortOrder: color.sort_order ?? 0,
          colorGroup: color.color_group ?? null,
        }));

        // Mapear cores customizadas
        const customColorOptions: ColorOption[] = customColors.map(color => ({
          id: color.id,
          name: color.name,
          displayName: color.display_name || color.name,
          hexCode: color.hex_code,
          category: 'custom' as const,
          isCustom: true,
          isAvailable: color.is_active,
          sellerId: color.seller_id,
          sortOrder: 9999,
          colorGroup: null,
        }));

        // Combinar e ordenar
        const availableColors = [...standardColorOptions, ...customColorOptions]
          .sort((a, b) => a.sortOrder - b.sortOrder);

        return {
          availableColors,
          selectedColors: [],
          colorMatrix: {},
          hasColors: availableColors.length > 0
        };
      } catch (error) {
        console.error('Erro ao buscar cores:', error);
        return {
          availableColors: [],
          selectedColors: [],
          colorMatrix: {},
          hasColors: false
        };
      }
    },
    staleTime: 5 * 60 * 1000, // 5 minutos
  });

  // Mutação para criar cor customizada
  const createCustomColorMutation = useMutation({
    mutationFn: async ({ name, hexCode }: { name: string; hexCode: string }) => {
      if (!sellerId) {
        throw new Error('Seller ID é obrigatório para criar cores customizadas');
      }

      const trimmedName = name.trim();
      
      // Verificar se já existe uma cor com o mesmo nome para este vendedor
      const { data: existingColor, error: checkError } = await supabase
        .from('seller_custom_colors')
        .select('id, name')
        .eq('seller_id', sellerId)
        .eq('name', trimmedName)
        .maybeSingle();

      if (checkError && checkError.code !== 'PGRST116') { // PGRST116 = no rows returned
        console.error('Erro ao verificar cor existente:', checkError);
        throw checkError;
      }

      if (existingColor) {
        throw new Error(`Já existe uma cor com o nome "${trimmedName}" para este vendedor. Por favor, escolha outro nome.`);
      }

      const { data, error } = await supabase
        .from('seller_custom_colors')
        .insert({
          seller_id: sellerId,
          name: trimmedName,
          hex_code: hexCode.toUpperCase(),
          is_active: true
        })
        .select()
        .single();

      if (error) {
        console.error('Erro ao criar cor customizada:', error);
        
        // Tratar erro de constraint UNIQUE de forma mais amigável
        if (error.code === '23505' || error.message?.includes('unique') || error.message?.includes('duplicate')) {
          throw new Error(`Já existe uma cor com o nome "${trimmedName}" para este vendedor. Por favor, escolha outro nome.`);
        }
        
        throw error;
      }

      return data;
    },
    onSuccess: () => {
      // Invalidar cache de cores
      queryClient.invalidateQueries({ queryKey: ['product-colors', sellerId] });
    }
  });

  // Mutação para atualizar cor customizada
  const updateCustomColorMutation = useMutation({
    mutationFn: async ({ id, name, hexCode }: { id: string; name: string; hexCode: string }) => {
      const { data, error } = await supabase
        .from('seller_custom_colors')
        .update({
          name: name.trim(),
          hex_code: hexCode.toUpperCase()
        })
        .eq('id', id)
        .select()
        .single();

      if (error) {
        console.error('Erro ao atualizar cor customizada:', error);
        throw error;
      }

      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['product-colors', sellerId] });
    }
  });

  // Mutação para deletar cor customizada (HARD DELETE)
  const deleteCustomColorMutation = useMutation({
    mutationFn: async (colorId: string) => {
      if (!sellerId) {
        throw new Error('Seller ID é obrigatório para deletar cores customizadas');
      }

      console.log('🗑️ Deletando cor:', colorId, 'do seller:', sellerId);

      const { error } = await supabase
        .from('seller_custom_colors')
        .delete() // HARD DELETE - remove fisicamente do banco
        .eq('id', colorId)
        .eq('seller_id', sellerId); // Proteção extra: só deleta cores do próprio vendedor

      if (error) {
        console.error('Erro ao deletar cor customizada:', error);
        throw error;
      }

      console.log('✅ Cor deletada com sucesso do banco de dados');
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['product-colors', sellerId] });
    }
  });

  return {
    // Dados
    colorsData: colorsQuery.data,
    isLoading: colorsQuery.isLoading,
    error: colorsQuery.error,
    
    // Mutações
    createCustomColor: createCustomColorMutation.mutateAsync,
    updateCustomColor: updateCustomColorMutation.mutateAsync,
    deleteCustomColor: deleteCustomColorMutation.mutateAsync,
    
    // Estados das mutações
    isCreatingColor: createCustomColorMutation.isPending,
    isUpdatingColor: updateCustomColorMutation.isPending,
    isDeletingColor: deleteCustomColorMutation.isPending,
    
    // Erros das mutações
    createColorError: createCustomColorMutation.error,
    updateColorError: updateCustomColorMutation.error,
    deleteColorError: deleteCustomColorMutation.error,
  };
}

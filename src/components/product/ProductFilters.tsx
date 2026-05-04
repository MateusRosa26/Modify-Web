import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
// import { useProductCategories } from '@hooks/product/use-product-categories'; // Not used currently
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import { useDebounce } from '@hooks/utils/useDebounce';
import { 
  FILTER_SECTION_KEYS, 
  FILTER_SECTION_ICONS, 
  FILTER_ICONS,
  PRICE_RANGE_CONFIG
} from './ProductFilters.constants';
import { useExpandedSections } from './ProductFilters.hooks';
import { sortSizesAscending, groupSizesByType } from '@utils/sortSizes';
import type { SizeGroup } from '@utils/sortSizes';
import { getColorDisplayName } from '@lib/colors';
import './ProductFilters.css';

const FILTER_COLOR_GROUP_LABELS: Record<string, string> = {
  'preto': 'Preto', 'branco': 'Branco & Off-white', 'cinza': 'Cinza & Grafite',
  'bege-nude': 'Bege & Nude', 'marrom-terrosos': 'Marrom & Terrosos',
  'azul-marinho': 'Azul Marinho', 'azul': 'Azul', 'verde': 'Verde',
  'amarelo-laranja': 'Amarelo & Laranja', 'vermelho': 'Vermelho & Coral',
  'vinho-roxo': 'Vinho & Roxo', 'rosa': 'Rosa', 'metalicos': 'Dourado & Prata',
};
const FILTER_COLOR_GROUP_ORDER = ['preto','branco','cinza','bege-nude','marrom-terrosos','azul-marinho','azul','verde','amarelo-laranja','vermelho','vinho-roxo','rosa','metalicos'];

export type SortOrder = 
  | 'price_asc' 
  | 'price_desc' 
  | 'rating_desc' 
  | 'sales_desc' 
  | 'discount_desc' 
  | 'newest' 
  | 'trending';

export interface ProductFiltersData {
  gender?: 'FEMININO' | 'MASCULINO' | 'UNISEX' | null;
  brandIds?: string[];
  minPrice?: number;
  maxPrice?: number;
  priceRanges?: string[]; // IDs das faixas de preço selecionadas
  categoryIds?: string[];
  subcategoryIds?: string[];
  sizes?: string[];
  colors?: string[];
  qualityLevels?: string[];
  fabricIds?: string[];
  sortOrder?: SortOrder; // Ordenação dos produtos
  // Filtros de seção
  section?: 'trending' | 'new' | 'promotions';
}

interface ProductFiltersProps {
  filters: ProductFiltersData;
  onFiltersChange: (filters: ProductFiltersData) => void;
  /** Oculta o filtro de marca (ex.: na página da loja do vendedor) */
  hideBrandFilter?: boolean;
  /** 'sheet' = começa expandido e oculta o cabeçalho interno (para uso em bottom sheet) */
  variant?: 'sheet';
  /** Quando fornecido, restringe todos os filtros aos produtos deste vendedor */
  sellerId?: string;
  // Props opcionais para restringir universo (campanhas):
  availableCategories?: string[];
  availableStoreIds?: string[];
  priceFloor?: number;
  priceCeil?: number;
  availableGenders?: string[];
}

interface Brand {
  id: string;
  brand_name: string;
}

interface SizesData {
  sizes: string[];
  footwearSizes: string[];
}

export const ProductFilters: React.FC<ProductFiltersProps> = ({ filters, onFiltersChange, hideBrandFilter = false, variant, sellerId, availableCategories, availableStoreIds, priceFloor, priceCeil, availableGenders }) => {
  const [localFilters, setLocalFilters] = useState<ProductFiltersData>(filters);
  const [isCollapsed, setIsCollapsed] = useState(variant !== 'sheet'); // sheet = sempre expandido
  const [brandSearch, setBrandSearch] = useState('');
  
  // Hook para gerenciar seções expandidas/colapsadas
  const { toggleSection, isExpanded } = useExpandedSections();
  
  // Debounce da busca de marcas para otimizar performance
  const debouncedBrandSearch = useDebounce(brandSearch, 300);

  // Buscar categorias - apenas categorias que têm produtos ativos e em estoque
  const { data: categories = [] } = useQuery({
    queryKey: ['product-categories-with-products', sellerId],
    queryFn: async () => {
      // Primeiro, buscar IDs únicos de categorias que têm produtos ativos
      let catQuery = supabase
        .from('products')
        .select('category_id')
        .eq('status', 'ACTIVE')
        .eq('is_in_stock', true)
        .not('category_id', 'is', null);
      if (sellerId) catQuery = catQuery.eq('seller_id', sellerId);
      const { data: productsData, error: productsError } = await catQuery;

      if (productsError) {
        console.error('Erro ao buscar categorias de produtos:', productsError);
        return [];
      }

      // Contar produtos por categoria
      const countByCategory = (productsData || []).reduce((acc: Record<string, number>, p: any) => {
        if (p.category_id) acc[p.category_id] = (acc[p.category_id] || 0) + 1;
        return acc;
      }, {});
      const categoryIds = Object.keys(countByCategory);

      if (categoryIds.length === 0) {
        return [];
      }

      // Buscar informações completas das categorias
      const { data, error } = await supabase
        .from('product_categories')
        .select('*')
        .in('id', categoryIds)
        .eq('is_active', true)
        .order('sort_order', { ascending: true });

      if (error) {
        console.error('Erro ao buscar categorias:', error);
        return [];
      }

      return (data || []).map((cat: any) => ({ ...cat, count: countByCategory[cat.id] || 0 }));
    },
    staleTime: 5 * 60 * 1000,
  });

  // Buscar subcategorias baseadas nas categorias selecionadas - apenas as que têm produtos ativos
  const { data: subcategories = [] } = useQuery({
    queryKey: ['product-subcategories-multiple', localFilters.categoryIds, sellerId],
    queryFn: async () => {
      if (!localFilters.categoryIds || localFilters.categoryIds.length === 0) {
        return [];
      }

      // Primeiro, buscar IDs únicos de subcategorias que têm produtos ativos nas categorias selecionadas
      let subQuery = supabase
        .from('products')
        .select('subcategory_id')
        .eq('status', 'ACTIVE')
        .eq('is_in_stock', true)
        .in('category_id', localFilters.categoryIds)
        .not('subcategory_id', 'is', null);
      if (sellerId) subQuery = subQuery.eq('seller_id', sellerId);
      const { data: productsData, error: productsError } = await subQuery;

      if (productsError) {
        console.error('Erro ao buscar subcategorias de produtos:', productsError);
        return [];
      }

      // Contar produtos por subcategoria
      const countBySubcategory = (productsData || []).reduce((acc: Record<string, number>, p: any) => {
        if (p.subcategory_id) acc[p.subcategory_id] = (acc[p.subcategory_id] || 0) + 1;
        return acc;
      }, {});
      const subcategoryIds = Object.keys(countBySubcategory);

      if (subcategoryIds.length === 0) {
        return [];
      }

      // Buscar informações completas das subcategorias
      const { data, error } = await supabase
        .from('product_subcategories')
        .select('*')
        .in('id', subcategoryIds)
        .in('category_id', localFilters.categoryIds)
        .eq('is_active', true)
        .order('sort_order', { ascending: true });

      if (error) {
        console.error('Erro ao buscar subcategorias:', error);
        return [];
      }

      return (data || []).map((sub: any) => ({ ...sub, count: countBySubcategory[sub.id] || 0 }));
    },
    enabled: !!localFilters.categoryIds && localFilters.categoryIds.length > 0,
    staleTime: 5 * 60 * 1000,
  });

  // Buscar marcas disponíveis - apenas marcas que têm produtos ativos e em estoque
  const { data: brands = [] } = useQuery({
    queryKey: ['product-brands-with-products'],
    queryFn: async (): Promise<Brand[]> => {
      // Primeiro, buscar IDs únicos de vendedores (marcas) que têm produtos ativos
      const { data: productsData, error: productsError } = await supabase
        .from('products')
        .select('seller_id')
        .eq('status', 'ACTIVE')
        .eq('is_in_stock', true)
        .not('seller_id', 'is', null);

      if (productsError) {
        console.error('Erro ao buscar marcas de produtos:', productsError);
        return [];
      }

      // Extrair IDs únicos de vendedores
      const sellerIds = [...new Set(
        (productsData || [])
          .map((p: any) => p.seller_id)
          .filter((id: any) => id !== null)
      )];

      if (sellerIds.length === 0) {
        return [];
      }

      // Buscar informações das marcas (seller_profiles)
      const { data, error } = await supabase
        .from('seller_profiles')
        .select('id, brand_name')
        .in('id', sellerIds)
        .eq('is_active', true)
        .not('brand_name', 'is', null)
        .order('brand_name', { ascending: true });

      if (error) {
        console.error('Erro ao buscar marcas:', error);
        return [];
      }

      return (data || []).filter((b: Brand) => b.brand_name) as Brand[];
    },
    staleTime: 10 * 60 * 1000, // 10 minutos
  });

  // Filtrar marcas baseado na busca (com debounce) e availableStoreIds
  const filteredBrands = useMemo(() => {
    let result = brands;
    if (availableStoreIds) {
      result = result.filter(brand => availableStoreIds.includes(brand.id));
    }
    if (!debouncedBrandSearch.trim()) {
      return result;
    }

    const searchLower = debouncedBrandSearch.toLowerCase().trim();
    return result.filter(brand => {
      if (!brand?.brand_name) return false;
      return brand.brand_name.toLowerCase().includes(searchLower);
    });
  }, [brands, debouncedBrandSearch, availableStoreIds]);

  // Verificar se não há resultados na busca
  const hasNoBrandResults = debouncedBrandSearch.trim() && filteredBrands.length === 0;

  // Buscar níveis de qualidade disponíveis
  const { data: qualityLevels = [], isLoading: isLoadingQuality } = useQuery({
    queryKey: ['quality-levels'],
    queryFn: async (): Promise<Array<{ id: string; name: string; display_name: string }>> => {
      try {
        console.log('🔍 Buscando níveis de qualidade...');
        
        // Tentar diferentes combinações de query para lidar com possíveis diferenças na estrutura da tabela
        let data: any = null;
        let error: any = null;

        // Tentativa 1: Com is_active e order por name
        let query = supabase
          .from('quality_levels')
          .select('*')
          .eq('is_active', true)
          .order('name', { ascending: true });
        
        const result1 = await query;
        data = result1.data;
        error = result1.error;

        // Tentativa 2: Sem is_active, mas com order por name
        if (error) {
          console.log('⚠️ Tentativa 1 falhou, tentando sem filtro is_active...');
          query = supabase
            .from('quality_levels')
            .select('*')
            .order('name', { ascending: true });
          
          const result2 = await query;
          data = result2.data;
          error = result2.error;
        }

        // Tentativa 3: Sem order
        if (error) {
          console.log('⚠️ Tentativa 2 falhou, tentando sem order...');
          query = supabase
            .from('quality_levels')
            .select('*');
          
          const result3 = await query;
          data = result3.data;
          error = result3.error;
        }

        // Tentativa 4: Apenas campos específicos, sem order
        if (error) {
          console.log('⚠️ Tentativa 3 falhou, tentando com campos específicos...');
          query = supabase
            .from('quality_levels')
            .select('id, name, display_name');
          
          const result4 = await query;
          data = result4.data;
          error = result4.error;
        }

        if (error) {
          console.error('❌ Erro ao buscar níveis de qualidade após todas as tentativas:', error);
          return [];
        }

        if (!data || data.length === 0) {
          console.log('⚠️ Nenhum nível de qualidade encontrado');
          return [];
        }

        const levels = data.map((level: any) => ({
          id: level.id,
          name: level.name,
          display_name: level.display_name || level.name,
        }));

        console.log(`✅ Níveis de qualidade encontrados: ${levels.length}`, levels);
        return levels;
      } catch (error) {
        console.error('❌ Erro geral ao buscar níveis de qualidade:', error);
        return [];
      }
    },
    staleTime: 10 * 60 * 1000,
  });

  // Buscar materiais (tecidos) disponíveis - apenas os que têm pelo menos 1 produto ativo
  const { data: availableFabrics = [], isLoading: isLoadingFabrics } = useQuery({
    queryKey: ['product-fabrics', sellerId],
    queryFn: async (): Promise<Array<{ id: string; name: string; display_name: string; fabric_type: string | null }>> => {
      try {
        // Primeiro, buscar IDs de produtos ativos e em estoque
        let fabricsProdQuery = supabase
          .from('products')
          .select('id')
          .eq('status', 'ACTIVE')
          .eq('is_in_stock', true)
          .limit(10000);
        if (sellerId) fabricsProdQuery = fabricsProdQuery.eq('seller_id', sellerId);
        const { data: productsData, error: productsError } = await fabricsProdQuery;

        if (productsError) {
          console.error('❌ Erro ao buscar produtos para materiais:', productsError);
          return [];
        }

        const productIds = (productsData || []).map((p: any) => p.id);

        if (productIds.length === 0) {
          return [];
        }

        // Buscar fabric_id dos produtos que têm material cadastrado
        let allFabricData: any[] = [];
        const chunkSize = 1000;
        
        for (let i = 0; i < productIds.length; i += chunkSize) {
          const productIdsChunk = productIds.slice(i, i + chunkSize);
          
          const { data: fabricData, error: fabricError } = await supabase
            .from('product_quality')
            .select('fabric_id')
            .in('product_id', productIdsChunk)
            .not('fabric_id', 'is', null);

          if (fabricError) {
            console.error('Erro ao buscar materiais:', fabricError);
            continue;
          }

          if (fabricData && fabricData.length > 0) {
            allFabricData = [...allFabricData, ...fabricData];
          }
        }

        const fabricIds = [...new Set(
          allFabricData
            .map((f: any) => f.fabric_id)
            .filter((id: any) => id !== null)
        )];

        if (fabricIds.length === 0) {
          return [];
        }

        // Buscar informações completas dos materiais encontrados (incluindo fabric_type)
        const { data, error } = await supabase
          .from('fabric_matrix')
          .select('id, name, display_name, fabric_type')
          .in('id', fabricIds)
          .eq('is_active', true)
          .order('name', { ascending: true });

        if (error) {
          // Tentar sem filtro is_active
          const { data: dataWithoutFilter, error: errorWithoutFilter } = await supabase
            .from('fabric_matrix')
            .select('id, name, display_name, fabric_type')
            .in('id', fabricIds)
            .order('name', { ascending: true });

          if (errorWithoutFilter) {
            console.error('❌ Erro ao buscar materiais:', errorWithoutFilter);
            return [];
          }

          const fabrics = (dataWithoutFilter || []).map((fabric: any) => ({
            id: fabric.id,
            name: fabric.name,
            display_name: fabric.display_name || fabric.name,
            fabric_type: fabric.fabric_type || null,
          }));

          return fabrics;
        }

        const fabrics = (data || []).map((fabric: any) => ({
          id: fabric.id,
          name: fabric.name,
          display_name: fabric.display_name || fabric.name,
          fabric_type: fabric.fabric_type || null,
        }));

        return fabrics;
      } catch (error) {
        console.error('❌ Erro geral ao buscar materiais:', error);
        return [];
      }
    },
    staleTime: 10 * 60 * 1000,
  });

  // Buscar tamanhos únicos dos produtos, com detecção de categoria para calçados
  const { data: sizesData } = useQuery<SizesData>({
    queryKey: ['product-sizes', sellerId],
    queryFn: async (): Promise<SizesData> => {
      let sizesQuery = supabase
        .from('products')
        .select('size_data, category_id')
        .eq('status', 'ACTIVE')
        .eq('is_in_stock', true)
        .not('size_data', 'is', null);
      if (sellerId) sizesQuery = sizesQuery.eq('seller_id', sellerId);
      const { data, error } = await sizesQuery;

      if (error) {
        console.error('Erro ao buscar tamanhos:', error);
        return { sizes: [], footwearSizes: [] };
      }

      // Detectar categorias de calçado para classificar tamanhos numéricos corretamente
      const categoryIds = [...new Set((data || []).map((p: any) => p.category_id).filter(Boolean))];
      const footwearCategoryIds = new Set<string>();
      if (categoryIds.length > 0) {
        const { data: cats } = await supabase
          .from('product_categories')
          .select('id, name')
          .in('id', categoryIds);
        const FOOTWEAR_TERMS = /calcad|sapato|tenis|bota|sandal|chinelo/i;
        (cats || []).forEach((cat: any) => {
          if (FOOTWEAR_TERMS.test(cat.name || '')) footwearCategoryIds.add(cat.id);
        });
      }

      const sizesSet = new Set<string>();
      const footwearSizesSet = new Set<string>();
      (data || []).forEach((product: any) => {
        if (product.size_data && Array.isArray(product.size_data)) {
          const isFootwear = footwearCategoryIds.has(product.category_id);
          product.size_data.forEach((size: string) => {
            if (size) {
              sizesSet.add(size);
              if (isFootwear) footwearSizesSet.add(size);
            }
          });
        }
      });

      return {
        sizes: sortSizesAscending(Array.from(sizesSet)),
        footwearSizes: Array.from(footwearSizesSet),
      };
    },
    staleTime: 10 * 60 * 1000,
  });

  const availableSizes = sizesData?.sizes ?? [];
  const sizeGroups = useMemo<SizeGroup[]>(
    () => groupSizesByType(availableSizes, new Set(sizesData?.footwearSizes ?? [])),
    [sizesData]
  );

  // Buscar cores únicas dos produtos (com nomes)
  const { data: availableColors = [] } = useQuery({
    queryKey: ['product-colors-with-names', sellerId],
    queryFn: async (): Promise<Array<{ id: string; name: string; hex_code: string; color_group: string | null }>> => {
      // Buscar todos os produtos com cores (sem limite)
      let allProducts: any[] = [];
      let from = 0;
      const pageSize = 1000;
      let hasMore = true;

      while (hasMore) {
        let colorsQuery = supabase
          .from('products')
          .select('color_data')
          .eq('status', 'ACTIVE')
          .eq('is_in_stock', true)
          .not('color_data', 'is', null)
          .range(from, from + pageSize - 1);
        if (sellerId) colorsQuery = colorsQuery.eq('seller_id', sellerId);
        const { data: productsData, error: productsError } = await colorsQuery;

        if (productsError) {
          console.error('Erro ao buscar cores dos produtos:', productsError);
          break;
        }

        if (!productsData || productsData.length === 0) {
          hasMore = false;
        } else {
          allProducts = [...allProducts, ...productsData];
          from += pageSize;
          // Se retornou menos que pageSize, não há mais dados
          if (productsData.length < pageSize) {
            hasMore = false;
          }
        }
      }

      // Coletar cores de ambos os formatos: IDs e nomes
      const colorIdsSet = new Set<string>();
      const colorNamesSet = new Set<string>();
      
      allProducts.forEach((product: any) => {
        if (!product.color_data) return;
        
        // Formato 1: Array de IDs UUIDs
        if (Array.isArray(product.color_data)) {
          product.color_data.forEach((colorId: string) => {
            if (colorId && typeof colorId === 'string') {
              colorIdsSet.add(colorId);
            }
          });
        }
        // Formato 2: Objeto com propriedade colors contendo nomes
        else if (typeof product.color_data === 'object' && product.color_data.colors) {
          if (Array.isArray(product.color_data.colors)) {
            product.color_data.colors.forEach((colorName: string) => {
              if (colorName && typeof colorName === 'string') {
                colorNamesSet.add(colorName.toLowerCase().trim());
              }
            });
          }
        }
      });

      const colorNames = Array.from(colorNamesSet);

      // Buscar TODAS as cores padrão de uma vez (mais eficiente)
      const standardColorMapById = new Map<string, string>();
      const standardColorMapByName = new Map<string, string>();
      const standardColorMetaById = new Map<string, { hex_code: string; color_group: string | null }>();

      const { data: allStandardColors, error: allStandardError } = await supabase
        .from('standard_colors')
        .select('id, name, hex_code, color_group, sort_order, display_name')
        .eq('is_active', true)
        .order('color_group', { ascending: true, nullsFirst: false })
        .order('sort_order', { ascending: true });

      if (!allStandardError && allStandardColors) {
        allStandardColors.forEach((color: any) => {
          const normalizedName = color.name.toLowerCase();
          standardColorMapById.set(color.id, color.name);
          standardColorMapByName.set(normalizedName, color.id);
          standardColorMetaById.set(color.id, { hex_code: color.hex_code || '#808080', color_group: color.color_group || null });
        });
      }

      // Fazer match dos nomes de cores dos produtos com as cores padrão
      if (colorNames.length > 0) {
        colorNames.forEach((productColorName) => {
          // Busca exata
          if (standardColorMapByName.has(productColorName)) {
            return; // Já está mapeado
          }
          
          // Busca parcial (caso o nome do produto seja uma variação)
          standardColorMapByName.forEach((id, name) => {
            if (name === productColorName || 
                name.includes(productColorName) ||
                productColorName.includes(name)) {
              standardColorMapByName.set(productColorName, id);
            }
          });
        });
      }

      // Buscar TODAS as cores customizadas de uma vez (mais eficiente)
      const customColorMapById = new Map<string, string>();
      const customColorMapByName = new Map<string, string>();
      
      const { data: allCustomColors, error: allCustomError } = await supabase
        .from('seller_custom_colors')
        .select('id, name')
        .eq('is_active', true);

      if (!allCustomError && allCustomColors) {
        allCustomColors.forEach((color: any) => {
          const normalizedName = color.name.toLowerCase();
          customColorMapById.set(color.id, color.name);
          customColorMapByName.set(normalizedName, color.id);
        });
      }

      // Fazer match dos nomes de cores dos produtos com as cores customizadas
      if (colorNames.length > 0) {
        colorNames.forEach((productColorName) => {
          // Busca exata
          if (customColorMapByName.has(productColorName)) {
            return; // Já está mapeado
          }
          
          // Busca parcial
          customColorMapByName.forEach((id, name) => {
            if (name === productColorName || 
                name.includes(productColorName) ||
                productColorName.includes(name)) {
              customColorMapByName.set(productColorName, id);
            }
          });
        });
      }

      // Combinar todos os mapas - APENAS cores que estão nos produtos
      const finalColorMap = new Map<string, { id: string; name: string; hex_code: string; color_group: string | null }>();

      // Adicionar cores encontradas por ID (apenas as que estão nos produtos)
      colorIdsSet.forEach((colorId) => {
        // Verificar se está nas cores padrão
        if (standardColorMapById.has(colorId)) {
          const meta = standardColorMetaById.get(colorId);
          finalColorMap.set(colorId, { id: colorId, name: standardColorMapById.get(colorId)!, hex_code: meta?.hex_code || '#808080', color_group: meta?.color_group || null });
        }
        // Verificar se está nas cores customizadas
        else if (customColorMapById.has(colorId)) {
          finalColorMap.set(colorId, { id: colorId, name: customColorMapById.get(colorId)!, hex_code: '#808080', color_group: null });
        }
      });

      // Adicionar cores encontradas por nome (formato objeto) - apenas as que estão nos produtos
      colorNames.forEach((colorName) => {
        // Tentar encontrar ID correspondente (busca exata e parcial)
        let colorId = standardColorMapByName.get(colorName) || customColorMapByName.get(colorName);

        // Se não encontrou exato, tentar busca parcial
        if (!colorId) {
          standardColorMapByName.forEach((id, name) => {
            if (name.includes(colorName) || colorName.includes(name)) {
              colorId = id;
            }
          });
          if (!colorId) {
            customColorMapByName.forEach((id, name) => {
              if (name.includes(colorName) || colorName.includes(name)) {
                colorId = id;
              }
            });
          }
        }

        // Apenas adicionar se encontrou um ID válido
        if (colorId && !finalColorMap.has(colorId)) {
          const colorNameFromId = standardColorMapById.get(colorId) || customColorMapById.get(colorId);
          if (colorNameFromId) {
            const meta = standardColorMetaById.get(colorId);
            finalColorMap.set(colorId, { id: colorId, name: colorNameFromId, hex_code: meta?.hex_code || '#808080', color_group: meta?.color_group || null });
          }
        } else if (!colorId) {
          const normalizedName = colorName.charAt(0).toUpperCase() + colorName.slice(1);
          finalColorMap.set(colorName, { id: colorName, name: normalizedName, hex_code: '#808080', color_group: null });
        }
      });

      // Retornar array de objetos com id, name, hex_code e color_group
      const colors = Array.from(finalColorMap.values())
        .filter(color => color.name && color.name.trim() !== '')
        .sort((a, b) => a.name.localeCompare(b.name));

      return colors;
    },
    staleTime: 10 * 60 * 1000,
  });

  // Sincronizar filtros locais com props
  useEffect(() => {
    setLocalFilters(filters);
  }, [filters]);

  const handleFilterChange = (key: keyof ProductFiltersData, value: any) => {
    const newFilters = { ...localFilters };
    if (value === undefined || value === null) {
      // Remover a propriedade se o valor for undefined/null
      delete newFilters[key];
    } else {
      // Adicionar/atualizar a propriedade
      newFilters[key] = value;
    }
    setLocalFilters(newFilters);
    onFiltersChange(newFilters);
  };

  const handleGenderChange = (gender: 'FEMININO' | 'MASCULINO' | 'UNISEX' | null) => {
    handleFilterChange('gender', gender);
  };

  const handleBrandToggle = (brandId: string) => {
    const currentBrands = localFilters.brandIds || [];
    const newBrands = currentBrands.includes(brandId)
      ? currentBrands.filter(id => id !== brandId)
      : [...currentBrands, brandId];
    handleFilterChange('brandIds', newBrands.length > 0 ? newBrands : undefined);
  };

  const handleCategoryToggle = (categoryId: string) => {
    const currentCategories = localFilters.categoryIds || [];
    const isRemoving = currentCategories.includes(categoryId);
    const newCategories = isRemoving
      ? currentCategories.filter(id => id !== categoryId)
      : [...currentCategories, categoryId];
    
    // Se estiver removendo uma categoria, limpar subcategorias
    // Se estiver adicionando, manter as subcategorias existentes
    if (isRemoving) {
      // Limpar subcategorias quando uma categoria é removida
      const newFilters = { ...localFilters, categoryIds: newCategories.length > 0 ? newCategories : undefined, subcategoryIds: undefined };
      setLocalFilters(newFilters);
      onFiltersChange(newFilters);
    } else {
      handleFilterChange('categoryIds', newCategories.length > 0 ? newCategories : undefined);
    }
  };

  const handleSubcategoryToggle = (subcategoryId: string) => {
    const currentSubcategories = localFilters.subcategoryIds || [];
    const newSubcategories = currentSubcategories.includes(subcategoryId)
      ? currentSubcategories.filter(id => id !== subcategoryId)
      : [...currentSubcategories, subcategoryId];
    handleFilterChange('subcategoryIds', newSubcategories.length > 0 ? newSubcategories : undefined);
  };

  const handleSizeToggle = (size: string) => {
    const currentSizes = localFilters.sizes || [];
    const newSizes = currentSizes.includes(size)
      ? currentSizes.filter(s => s !== size)
      : [...currentSizes, size];
    handleFilterChange('sizes', newSizes.length > 0 ? newSizes : undefined);
  };

  const handleColorToggle = (color: string) => {
    const currentColors = localFilters.colors || [];
    const newColors = currentColors.includes(color)
      ? currentColors.filter(c => c !== color)
      : [...currentColors, color];
    handleFilterChange('colors', newColors.length > 0 ? newColors : undefined);
  };

  const handleQualityLevelToggle = (qualityLevelId: string) => {
    const currentLevels = localFilters.qualityLevels || [];
    const newLevels = currentLevels.includes(qualityLevelId)
      ? currentLevels.filter(id => id !== qualityLevelId)
      : [...currentLevels, qualityLevelId];
    handleFilterChange('qualityLevels', newLevels.length > 0 ? newLevels : undefined);
  };

  const handleFabricToggle = (fabricId: string) => {
    const currentFabrics = localFilters.fabricIds || [];
    const newFabrics = currentFabrics.includes(fabricId)
      ? currentFabrics.filter(id => id !== fabricId)
      : [...currentFabrics, fabricId];
    handleFilterChange('fabricIds', newFabrics.length > 0 ? newFabrics : undefined);
  };

  const handlePriceRangeToggle = (rangeId: string) => {
    const currentRanges = localFilters.priceRanges ?? [];
    const isSelected = currentRanges.includes(rangeId);

    const newFilters = { ...localFilters };
    if (isSelected) {
      const updated = currentRanges.filter(id => id !== rangeId);
      if (updated.length > 0) {
        newFilters.priceRanges = updated;
      } else {
        delete newFilters.priceRanges;
      }
    } else {
      newFilters.priceRanges = [...currentRanges, rangeId];
      // Limpar inputs manuais ao selecionar faixa predefinida
      delete newFilters.minPrice;
      delete newFilters.maxPrice;
      setMinPriceInput('');
      setMaxPriceInput('');
      setPriceErrors({});
    }
    setLocalFilters(newFilters);
    onFiltersChange(newFilters);
  };

  // Funções helper para formatação e parsing de moeda
  const formatCurrencyInput = useCallback((value: number | undefined): string => {
    if (value === undefined || value === null || isNaN(value)) return '';
    
    // Se for número inteiro, retornar sem decimais
    if (value % 1 === 0) {
      return value.toString();
    }
    
    // Se tiver decimais, formatar com vírgula (padrão brasileiro)
    return value.toFixed(2).replace('.', ',');
  }, []);

  const parseCurrencyInput = useCallback((value: string): number | undefined => {
    if (!value || value.trim() === '') return undefined;
    
    // Remover espaços
    let cleaned = value.trim();
    
    // Verificar se o usuário digitou vírgula ou ponto (decimais)
    const lastComma = cleaned.lastIndexOf(',');
    const lastDot = cleaned.lastIndexOf('.');
    const hasDecimalSeparator = lastComma !== -1 || lastDot !== -1;
    
    if (hasDecimalSeparator) {
      // Usuário digitou decimais - processar
      if (lastComma > lastDot) {
        // Vírgula é o separador decimal (formato brasileiro)
        const beforeComma = cleaned.substring(0, lastComma).replace(/[,.]/g, '');
        const afterComma = cleaned.substring(lastComma + 1).replace(/[,.]/g, '');
        cleaned = beforeComma + '.' + afterComma;
      } else if (lastDot > lastComma) {
        // Ponto é o separador decimal
        const beforeDot = cleaned.substring(0, lastDot).replace(/[,.]/g, '');
        const afterDot = cleaned.substring(lastDot + 1).replace(/[,.]/g, '');
        cleaned = beforeDot + '.' + afterDot;
      }
    } else {
      // Sem separador decimal, apenas números inteiros
      cleaned = cleaned.replace(/[^\d]/g, '');
    }
    
    if (cleaned === '' || cleaned === '.') return undefined;
    
    const parsed = parseFloat(cleaned);
    if (isNaN(parsed)) return undefined;
    
    // Retornar o valor (mantém decimais se o usuário digitou)
    return parsed;
  }, []);

  // Estado para erros de validação
  const [priceErrors, setPriceErrors] = useState<{ min?: boolean; max?: boolean }>({});
  
  // Estados locais para valores dos inputs (permitir digitação livre)
  const [minPriceInput, setMinPriceInput] = useState<string>('');
  const [maxPriceInput, setMaxPriceInput] = useState<string>('');

  // Sincronizar inputs locais com filtros quando mudarem externamente
  // Usar useRef para evitar loops infinitos quando o usuário está digitando
  const isUserTyping = useRef({ min: false, max: false });
  
  useEffect(() => {
    if (!isUserTyping.current.min && localFilters.minPrice !== undefined) {
      setMinPriceInput(formatCurrencyInput(localFilters.minPrice));
    } else if (!isUserTyping.current.min && localFilters.minPrice === undefined) {
      setMinPriceInput('');
    }
  }, [localFilters.minPrice, formatCurrencyInput]);

  useEffect(() => {
    if (!isUserTyping.current.max && localFilters.maxPrice !== undefined) {
      setMaxPriceInput(formatCurrencyInput(localFilters.maxPrice));
    } else if (!isUserTyping.current.max && localFilters.maxPrice === undefined) {
      setMaxPriceInput('');
    }
  }, [localFilters.maxPrice, formatCurrencyInput]);

  const handlePriceChange = useCallback((type: 'min' | 'max', value: string) => {
    // Marcar que o usuário está digitando
    isUserTyping.current[type] = true;
    
    // Atualizar estado local imediatamente para permitir digitação livre
    if (type === 'min') {
      setMinPriceInput(value);
    } else {
      setMaxPriceInput(value);
    }

    const numValue = parseCurrencyInput(value);
    
    // Se o valor estiver vazio, limpar o filtro
    if (numValue === undefined) {
      if (type === 'min') {
        setPriceErrors(prev => ({ ...prev, min: false }));
        handleFilterChange('minPrice', undefined);
      } else {
        setPriceErrors(prev => ({ ...prev, max: false }));
        handleFilterChange('maxPrice', undefined);
      }
      isUserTyping.current[type] = false;
      return;
    }
    
    // Validação básica
    if (numValue < 0) {
      setPriceErrors(prev => ({ ...prev, [type]: true }));
      isUserTyping.current[type] = false;
      return;
    }

    // Validação de range
    if (type === 'min') {
      if (localFilters.maxPrice !== undefined && numValue > localFilters.maxPrice) {
        setPriceErrors(prev => ({ ...prev, min: true }));
        isUserTyping.current[type] = false;
        return;
      }
      setPriceErrors(prev => ({ ...prev, min: false }));
      // Ao digitar preço manual, limpar faixas predefinidas atomicamente
      const newFilters = { ...localFilters, minPrice: numValue };
      delete newFilters.priceRanges;
      setLocalFilters(newFilters);
      onFiltersChange(newFilters);
    } else {
      if (localFilters.minPrice !== undefined && numValue < localFilters.minPrice) {
        setPriceErrors(prev => ({ ...prev, max: true }));
        isUserTyping.current[type] = false;
        return;
      }
      setPriceErrors(prev => ({ ...prev, max: false }));
      // Ao digitar preço manual, limpar faixas predefinidas atomicamente
      const newFilters = { ...localFilters, maxPrice: numValue };
      delete newFilters.priceRanges;
      setLocalFilters(newFilters);
      onFiltersChange(newFilters);
    }
    
    isUserTyping.current[type] = false;
  }, [localFilters.minPrice, localFilters.maxPrice, parseCurrencyInput, handleFilterChange]);

  // Handler para quando o campo perde o foco - formatar o valor apenas se necessário
  const handlePriceBlur = useCallback((type: 'min' | 'max') => {
    isUserTyping.current[type] = false;
    
    if (type === 'min') {
      const numValue = parseCurrencyInput(minPriceInput);
      if (numValue !== undefined) {
        // Só formatar se o valor tiver decimais ou se o input estiver vazio
        // Se for inteiro e o usuário digitou inteiro, manter como está
        const hasDecimals = minPriceInput.includes(',') || minPriceInput.includes('.');
        if (hasDecimals || numValue % 1 !== 0) {
          setMinPriceInput(formatCurrencyInput(numValue));
        }
      }
    } else {
      const numValue = parseCurrencyInput(maxPriceInput);
      if (numValue !== undefined) {
        const hasDecimals = maxPriceInput.includes(',') || maxPriceInput.includes('.');
        if (hasDecimals || numValue % 1 !== 0) {
          setMaxPriceInput(formatCurrencyInput(numValue));
        }
      }
    }
  }, [minPriceInput, maxPriceInput, parseCurrencyInput, formatCurrencyInput]);

  const clearFilters = () => {
    // Limpar TODOS os filtros, incluindo a seção
    const emptyFilters: ProductFiltersData = {};
    setLocalFilters(emptyFilters);
    onFiltersChange(emptyFilters);
    // Limpar também os inputs de preço
    setMinPriceInput('');
    setMaxPriceInput('');
    setPriceErrors({});
    // Limpar busca de marcas
    setBrandSearch('');
  };

  // Função helper para formatar nomes de cores (overrides como Mostarda→Amarelo + capitalizar)
  const formatColorName = useCallback((colorName: string): string => {
    if (!colorName) return '';
    const displayName = getColorDisplayName(colorName);
    return displayName
      .split(' ')
      .map(word => {
        if (!word) return '';
        return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
      })
      .join(' ');
  }, []);


  // Função helper para obter label de um filtro
  const getFilterLabel = useCallback((filterKey: string, filterValue: any): string => {
    switch (filterKey) {
      case 'gender': {
        const genderLabels: Record<string, string> = {
          FEMININO: 'Feminino',
          MASCULINO: 'Masculino',
          UNISEX: 'Unissex',
        };
        return genderLabels[filterValue] || filterValue;
      }
      
      case 'minPrice':
        return `Mín: R$ ${formatCurrencyInput(filterValue)}`;
      
      case 'maxPrice':
        return `Máx: R$ ${formatCurrencyInput(filterValue)}`;
      
      case 'priceRanges':
        if (Array.isArray(filterValue)) {
          const rangeLabels = filterValue
            .map(id => PRICE_RANGE_CONFIG.find(r => r.id === id)?.label)
            .filter(Boolean);
          return rangeLabels.length > 0 ? rangeLabels.join(', ') : '';
        }
        return '';
      
      case 'categoryIds':
        if (Array.isArray(filterValue)) {
          const categoryNames = filterValue
            .map(id => categories.find(c => c.id === id)?.name)
            .filter(Boolean);
          return categoryNames.length > 0 ? categoryNames.join(', ') : '';
        }
        return '';
      
      case 'subcategoryIds':
        if (Array.isArray(filterValue)) {
          const subcategoryNames = filterValue
            .map(id => subcategories.find(s => s.id === id)?.name)
            .filter(Boolean);
          return subcategoryNames.length > 0 ? subcategoryNames.join(', ') : '';
        }
        return '';
      
      case 'brandIds':
        if (Array.isArray(filterValue)) {
          const brandNames = filterValue
            .map(id => brands.find(b => b.id === id)?.brand_name)
            .filter(Boolean);
          return brandNames.length > 0 ? brandNames.join(', ') : '';
        }
        return '';
      
      case 'sizes':
        if (Array.isArray(filterValue)) {
          return filterValue.join(', ');
        }
        return '';
      
      case 'colors':
        if (Array.isArray(filterValue)) {
          const colorNames = filterValue
            .map(id => {
              const color = availableColors.find(c => c.id === id);
              return color ? formatColorName(color.name) : null;
            })
            .filter(Boolean);
          return colorNames.length > 0 ? colorNames.join(', ') : '';
        }
        return '';
      
      case 'qualityLevels':
        if (Array.isArray(filterValue)) {
          const qualityNames = filterValue
            .map(id => qualityLevels.find(q => q.id === id)?.display_name || qualityLevels.find(q => q.id === id)?.name)
            .filter(Boolean);
          return qualityNames.length > 0 ? qualityNames.join(', ') : '';
        }
        return '';
      
      case 'fabricIds':
        if (Array.isArray(filterValue)) {
          const fabricNames = filterValue
            .map(id => availableFabrics.find(f => f.id === id)?.display_name || availableFabrics.find(f => f.id === id)?.name)
            .filter(Boolean);
          return fabricNames.length > 0 ? fabricNames.join(', ') : '';
        }
        return '';
      
      default:
        return String(filterValue || '');
    }
  }, [categories, subcategories, brands, availableColors, qualityLevels, availableFabrics, formatCurrencyInput, formatColorName]);

  // Calcular chips ativos usando useMemo
  const activeFilterChips = useMemo(() => {
    const chips: Array<{ key: string; label: string; value: any; filterKey: keyof ProductFiltersData }> = [];
    
    if (localFilters.gender) {
      chips.push({
        key: 'gender',
        label: getFilterLabel('gender', localFilters.gender),
        value: localFilters.gender,
        filterKey: 'gender',
      });
    }
    
    if (localFilters.minPrice !== undefined) {
      chips.push({
        key: 'minPrice',
        label: getFilterLabel('minPrice', localFilters.minPrice),
        value: localFilters.minPrice,
        filterKey: 'minPrice',
      });
    }
    
    if (localFilters.maxPrice !== undefined) {
      chips.push({
        key: 'maxPrice',
        label: getFilterLabel('maxPrice', localFilters.maxPrice),
        value: localFilters.maxPrice,
        filterKey: 'maxPrice',
      });
    }
    
    if (localFilters.priceRanges && localFilters.priceRanges.length > 0) {
      localFilters.priceRanges.forEach((rangeId) => {
        chips.push({
          key: `price-range-${rangeId}`,
          label: getFilterLabel('priceRanges', [rangeId]),
          value: rangeId,
          filterKey: 'priceRanges',
        });
      });
    }
    
    if (localFilters.categoryIds && localFilters.categoryIds.length > 0) {
      localFilters.categoryIds.forEach((id) => {
        chips.push({
          key: `category-${id}`,
          label: getFilterLabel('categoryIds', [id]),
          value: id,
          filterKey: 'categoryIds',
        });
      });
    }
    
    if (localFilters.subcategoryIds && localFilters.subcategoryIds.length > 0) {
      localFilters.subcategoryIds.forEach((id) => {
        chips.push({
          key: `subcategory-${id}`,
          label: getFilterLabel('subcategoryIds', [id]),
          value: id,
          filterKey: 'subcategoryIds',
        });
      });
    }
    
    if (!hideBrandFilter && localFilters.brandIds && localFilters.brandIds.length > 0) {
      localFilters.brandIds.forEach((id) => {
        chips.push({
          key: `brand-${id}`,
          label: getFilterLabel('brandIds', [id]),
          value: id,
          filterKey: 'brandIds',
        });
      });
    }
    
    if (localFilters.sizes && localFilters.sizes.length > 0) {
      localFilters.sizes.forEach((size) => {
        chips.push({
          key: `size-${size}`,
          label: size,
          value: size,
          filterKey: 'sizes',
        });
      });
    }
    
    if (localFilters.colors && localFilters.colors.length > 0) {
      localFilters.colors.forEach((colorId) => {
        chips.push({
          key: `color-${colorId}`,
          label: getFilterLabel('colors', [colorId]),
          value: colorId,
          filterKey: 'colors',
        });
      });
    }
    
    if (localFilters.qualityLevels && localFilters.qualityLevels.length > 0) {
      localFilters.qualityLevels.forEach((qualityLevelId) => {
        chips.push({
          key: `quality-${qualityLevelId}`,
          label: getFilterLabel('qualityLevels', [qualityLevelId]),
          value: qualityLevelId,
          filterKey: 'qualityLevels',
        });
      });
    }
    
    if (localFilters.fabricIds && localFilters.fabricIds.length > 0) {
      localFilters.fabricIds.forEach((fabricId) => {
        chips.push({
          key: `fabric-${fabricId}`,
          label: getFilterLabel('fabricIds', [fabricId]),
          value: fabricId,
          filterKey: 'fabricIds',
        });
      });
    }
    
    return chips;
  }, [localFilters, getFilterLabel, hideBrandFilter]);

  // Função para remover um filtro específico
  const removeFilter = useCallback((filterKey: keyof ProductFiltersData, value?: any) => {
    const newFilters = { ...localFilters };
    
    if (filterKey === 'gender' || filterKey === 'minPrice' || filterKey === 'maxPrice') {
      delete newFilters[filterKey];
      if (filterKey === 'minPrice') {
        setMinPriceInput('');
        setPriceErrors(prev => ({ ...prev, min: false }));
      }
      if (filterKey === 'maxPrice') {
        setMaxPriceInput('');
        setPriceErrors(prev => ({ ...prev, max: false }));
      }
    } else if (filterKey === 'priceRanges' || Array.isArray(newFilters[filterKey])) {
      const currentArray = newFilters[filterKey] as any[];
      if (value !== undefined) {
        const filteredArray = currentArray.filter(item => item !== value);
        if (filteredArray.length === 0) {
          delete newFilters[filterKey];
        } else {
          (newFilters[filterKey] as any[]) = filteredArray;
        }
        
        // Se remover categoria, limpar subcategorias também
        if (filterKey === 'categoryIds') {
          delete newFilters.subcategoryIds;
        }
      } else {
        delete newFilters[filterKey];
      }
    }
    
    setLocalFilters(newFilters);
    onFiltersChange(newFilters);
  }, [localFilters, onFiltersChange]);

  const hasActiveFilters = 
    localFilters.gender ||
    (!hideBrandFilter && localFilters.brandIds && localFilters.brandIds.length > 0) ||
    localFilters.minPrice !== undefined ||
    localFilters.maxPrice !== undefined ||
    (localFilters.priceRanges && localFilters.priceRanges.length > 0) ||
    (localFilters.categoryIds && localFilters.categoryIds.length > 0) ||
    (localFilters.subcategoryIds && localFilters.subcategoryIds.length > 0) ||
    (localFilters.sizes && localFilters.sizes.length > 0) ||
    (localFilters.colors && localFilters.colors.length > 0) ||
    (localFilters.qualityLevels && localFilters.qualityLevels.length > 0) ||
    (localFilters.fabricIds && localFilters.fabricIds.length > 0);

  // Contar número de filtros ativos
  const activeFiltersCount = useMemo(() => {
    let count = 0;
    if (localFilters.gender) count++;
    if (!hideBrandFilter && localFilters.brandIds && localFilters.brandIds.length > 0) count++;
    if (localFilters.minPrice !== undefined) count++;
    if (localFilters.maxPrice !== undefined) count++;
    if (localFilters.priceRanges && localFilters.priceRanges.length > 0) count++;
    if (localFilters.categoryIds && localFilters.categoryIds.length > 0) count++;
    if (localFilters.subcategoryIds && localFilters.subcategoryIds.length > 0) count++;
    if (localFilters.sizes && localFilters.sizes.length > 0) count++;
    if (localFilters.colors && localFilters.colors.length > 0) count++;
    if (localFilters.qualityLevels && localFilters.qualityLevels.length > 0) count++;
    if (localFilters.fabricIds && localFilters.fabricIds.length > 0) count++;
    return count;
  }, [localFilters, hideBrandFilter]);

  // Ordem fixa das categorias conforme especificação
  const categoryOrder = [
    'Camisetas e Tops',
    'Blusas e Camisas',
    'Calcas',
    'Shorts e Bermudas',
    'Saias',
    'Vestidos',
    'Praia',
    'Casacos e Jaquetas',
    'Macacoes',
    'Calcados',
    'Bolsas e Acessorios',
    'Intima e Homewear'
  ];

  // Função helper para normalizar strings (remover acentos, espaços extras, etc)
  const normalizeString = useCallback((str: string): string => {
    return str
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '') // Remove acentos
      .trim()
      .replace(/\s+/g, ' '); // Normaliza espaços
  }, []);

  // Ordem fixa dos tipos de materiais (subseções)
  const fabricTypeOrder = [
    'Sintéticos',
    'Celulose regenerada',
    'Natural - Vegetal',
    'Natural - Animal'
  ];

  // Ordem fixa dos materiais dentro de cada seção (conforme o guia)
  const materialOrderBySection: Record<string, string[]> = {
    'Sintéticos': [
      'Poliéster',
      'Couro sintético',
      'Acrílico',
      'Polipropileno',
      'Poliamida',
      'Poliamida 6.6'
    ],
    'Celulose regenerada': [
      'Acetato',
      'Viscose',
      'Lyocell',
      'Modal'
    ],
    'Natural - Vegetal': [
      'Algodão Comum',
      'Algodão Penteado',
      'Cânhamo',
      'Algodão Egípcio',
      'Algodão Pima',
      'Linho'
    ],
    'Natural - Animal': [
      'Lã Comum',
      'Lã Merino',
      'Couro Legítimo',
      'Cashmere',
      'Vicuña',
      'Seda'
    ]
  };

  // Função para ordenar materiais dentro de uma seção específica
  const sortMaterialsInSection = useCallback((fabrics: Array<{ id: string; name: string; display_name: string; fabric_type: string | null }>, sectionName: string): Array<{ id: string; name: string; display_name: string; fabric_type: string | null }> => {
    const order = materialOrderBySection[sectionName];
    if (!order || order.length === 0) {
      // Se não houver ordem definida, ordenar alfabeticamente
      return [...fabrics].sort((a, b) => {
        const nameA = (a.display_name || a.name || '').toLowerCase();
        const nameB = (b.display_name || b.name || '').toLowerCase();
        return nameA.localeCompare(nameB);
      });
    }

    // Criar um mapa de índice para ordenação rápida
    const orderMap = new Map<string, number>();
    order.forEach((materialName, index) => {
      const normalizedName = normalizeString(materialName);
      orderMap.set(normalizedName, index);
    });

    return [...fabrics].sort((a, b) => {
      const nameA = a.display_name || a.name || '';
      const nameB = b.display_name || b.name || '';
      const normalizedA = normalizeString(nameA);
      const normalizedB = normalizeString(nameB);

      // Tentar encontrar correspondência exata primeiro
      let indexA = orderMap.get(normalizedA);
      let indexB = orderMap.get(normalizedB);

      // Se não encontrou correspondência exata, tentar correspondência parcial
      if (indexA === undefined) {
        for (const [orderName, index] of orderMap.entries()) {
          if (normalizedA.includes(orderName) || orderName.includes(normalizedA)) {
            indexA = index;
            break;
          }
        }
      }

      if (indexB === undefined) {
        for (const [orderName, index] of orderMap.entries()) {
          if (normalizedB.includes(orderName) || orderName.includes(normalizedB)) {
            indexB = index;
            break;
          }
        }
      }

      // Se ambos têm índice, ordenar por índice
      if (indexA !== undefined && indexB !== undefined) {
        return indexA - indexB;
      }

      // Se apenas A tem índice, A vem primeiro
      if (indexA !== undefined) {
        return -1;
      }

      // Se apenas B tem índice, B vem primeiro
      if (indexB !== undefined) {
        return 1;
      }

      // Se nenhum tem índice, ordenar alfabeticamente
      return normalizedA.localeCompare(normalizedB);
    });
  }, [normalizeString]);

  // Mapeamento direto dos valores do banco de dados para os nomes das subseções
  const fabricTypeMapping: Record<string, string> = {
    // Mapeamento direto (case-insensitive)
    'synthetic': 'Sintéticos',
    'sinteticos': 'Sintéticos',
    'sintético': 'Sintéticos',
    'sintéticos': 'Sintéticos',
    'celulose': 'Celulose regenerada',
    'celulose regenerada': 'Celulose regenerada',
    'celulose_regenerada': 'Celulose regenerada',
    'regenerated cellulose': 'Celulose regenerada',
    'natural - vegetal': 'Natural - Vegetal',
    'natural_vegetal': 'Natural - Vegetal',
    'natural - animal': 'Natural - Animal',
    'natural_animal': 'Natural - Animal',
  };

  // Palavras-chave para identificar materiais sintéticos
  const syntheticKeywords = [
    'poliéster', 'poliester', 'polyester',
    'poliamida', 'polyamide', 'nylon',
    'acrílico', 'acrilico', 'acrylic',
    'polipropileno', 'polypropylene',
    'couro sintético', 'couro sintetico', 'synthetic leather', 'faux leather',
    'elastano', 'spandex', 'lycra'
  ];

  // Palavras-chave para identificar materiais de celulose regenerada
  const celluloseKeywords = [
    'viscose', 'rayon',
    'modal',
    'lyocell', 'tencel', 'lyocel',
    'acetato', 'acetate',
    'bambu', 'bamboo',
    'celulose', 'cellulose', 'regenerated cellulose'
  ];

  // Palavras-chave para identificar materiais vegetais
  const vegetalKeywords = [
    'algodão', 'algodao', 'cotton',
    'linho', 'linen',
    'cânhamo', 'canhamo', 'hemp',
    'pima', 'egípcio', 'egipcio', 'egipto', 'egyptian',
    'penteado', 'combed'
  ];

  // Palavras-chave para identificar materiais animais
  const animalKeywords = [
    'lã', 'la', 'wool', 'merino',
    'couro', 'leather',
    'cashmere', 'caxemira',
    'seda', 'silk',
    'vicuña', 'vicuna', 'vicunha',
    'camel', 'camelo',
    'mohair', 'angora'
  ];

  // Função para determinar se um material sintético é "Sintéticos" ou "Celulose regenerada" baseado no nome
  const determineSyntheticSubtype = useCallback((fabricName: string, fabricDisplayName: string): 'Sintéticos' | 'Celulose regenerada' | null => {
    const name = (fabricDisplayName || fabricName || '').toLowerCase().trim();
    const normalizedName = normalizeString(name);
    
    // Verificar palavras-chave de celulose regenerada primeiro (mais específico)
    for (const keyword of celluloseKeywords) {
      const normalizedKeyword = normalizeString(keyword);
      const keywordLower = keyword.toLowerCase();
      
      // Verificar se a palavra-chave está no nome (case-insensitive)
      if (normalizedName.includes(normalizedKeyword) || 
          name.includes(keywordLower) ||
          normalizedName === normalizedKeyword ||
          name === keywordLower) {
        return 'Celulose regenerada';
      }
    }
    
    // Verificar palavras-chave de materiais sintéticos
    for (const keyword of syntheticKeywords) {
      const normalizedKeyword = normalizeString(keyword);
      const keywordLower = keyword.toLowerCase();
      
      if (normalizedName.includes(normalizedKeyword) || 
          name.includes(keywordLower) ||
          normalizedName === normalizedKeyword ||
          name === keywordLower) {
        return 'Sintéticos';
      }
    }
    
    // Se não encontrou nenhuma palavra-chave, retornar null (será tratado depois)
    return null;
  }, [normalizeString]);

  // Função para determinar se um material natural é vegetal ou animal baseado no nome
  const determineNaturalSubtype = useCallback((fabricName: string, fabricDisplayName: string): 'Natural - Vegetal' | 'Natural - Animal' | null => {
    const name = (fabricDisplayName || fabricName || '').toLowerCase();
    const normalizedName = normalizeString(name);
    
    // Verificar palavras-chave de materiais animais (prioridade maior)
    for (const keyword of animalKeywords) {
      const normalizedKeyword = normalizeString(keyword);
      if (normalizedName.includes(normalizedKeyword) || name.includes(keyword.toLowerCase())) {
        return 'Natural - Animal';
      }
    }
    
    // Verificar palavras-chave de materiais vegetais
    for (const keyword of vegetalKeywords) {
      const normalizedKeyword = normalizeString(keyword);
      if (normalizedName.includes(normalizedKeyword) || name.includes(keyword.toLowerCase())) {
        return 'Natural - Vegetal';
      }
    }
    
    // Se não encontrou nenhuma palavra-chave, retornar null (será tratado depois)
    return null;
  }, [normalizeString]);

  // Função helper para agrupar materiais por tipo
  const groupFabricsByType = useCallback((fabrics: Array<{ id: string; name: string; display_name: string; fabric_type: string | null }>) => {
    const grouped: Record<string, Array<{ id: string; name: string; display_name: string; fabric_type: string | null }>> = {};
    
    fabrics.forEach(fabric => {
      const fabricType = (fabric.fabric_type || '').trim();
      
      // Primeiro, tentar mapeamento direto (case-insensitive)
      let matchedType: string | null = null;
      const lowerType = fabricType.toLowerCase();
      
      // Verificar mapeamento direto
      if (fabricTypeMapping[lowerType]) {
        matchedType = fabricTypeMapping[lowerType];
      } else {
        // Tentar correspondência flexível com normalização
        const normalizedType = normalizeString(fabricType);
        
        for (const [dbType, sectionName] of Object.entries(fabricTypeMapping)) {
          const normalizedDbType = normalizeString(dbType);
          if (normalizedType === normalizedDbType || 
              normalizedType.includes(normalizedDbType) || 
              normalizedDbType.includes(normalizedType)) {
            matchedType = sectionName;
            break;
          }
        }
        
        // Se ainda não encontrou, tentar correspondência com os nomes das subseções
        if (!matchedType) {
          for (const orderType of fabricTypeOrder) {
            const normalizedOrderType = normalizeString(orderType);
            if (normalizedType === normalizedOrderType || 
                normalizedType.includes(normalizedOrderType) || 
                normalizedOrderType.includes(normalizedType)) {
              matchedType = orderType;
              break;
            }
          }
        }
      }
      
      // PRIORIDADE 1: Verificar SEMPRE pelo nome do material para identificar celulose regenerada e sintéticos
      // Isso deve acontecer ANTES de verificar se é natural, pois alguns materiais podem ter fabric_type="natural"
      // mas na verdade são celulose regenerada (ex: Lyocell, Modal)
      // IMPORTANTE: Esta verificação tem prioridade absoluta e sobrescreve qualquer tipo já mapeado
      const syntheticSubtype = determineSyntheticSubtype(fabric.name, fabric.display_name);
      
      if (syntheticSubtype) {
        // Se encontrou celulose regenerada ou sintético pelo nome, usar esse (tem prioridade absoluta)
        matchedType = syntheticSubtype;
      } else {
        // Se não encontrou sintético/celulose, verificar se é natural
        const lowerFabricType = fabricType.toLowerCase();
        const normalizedFabricType = normalizeString(fabricType);
        
        // Se o fabric_type é "natural" ou similar, analisar o nome do material
        if (lowerFabricType === 'natural' || 
            normalizedFabricType.includes('natural') ||
            (!matchedType && (lowerFabricType === '' || lowerFabricType === 'null'))) {
          
          const naturalSubtype = determineNaturalSubtype(fabric.name, fabric.display_name);
          
          if (naturalSubtype) {
            matchedType = naturalSubtype;
          } else if (!matchedType) {
            // Se não conseguiu determinar e não tinha tipo mapeado, assumir Vegetal como padrão
            matchedType = 'Natural - Vegetal';
          }
        }
        
        // Se ainda não encontrou tipo e o fabric_type é "synthetic" ou similar, tentar verificar sintéticos genéricos
        if (!matchedType) {
          const lowerFabricType = fabricType.toLowerCase();
          const normalizedFabricType = normalizeString(fabricType);
          
          if (lowerFabricType === 'synthetic' || 
              normalizedFabricType.includes('synthetic') ||
              normalizedFabricType.includes('sintetico')) {
            
            const hasSyntheticKeyword = syntheticKeywords.some(keyword => {
              const normalizedKeyword = normalizeString(keyword);
              const name = (fabric.display_name || fabric.name || '').toLowerCase();
              const normalizedName = normalizeString(name);
              return normalizedName.includes(normalizedKeyword) || name.includes(keyword.toLowerCase());
            });
            
            if (hasSyntheticKeyword) {
              matchedType = 'Sintéticos';
            }
          }
        }
      }
      
      // Se não encontrou correspondência, usar o tipo original ou "Outros"
      const typeKey = matchedType || fabricType || 'Outros';
      
      if (!grouped[typeKey]) {
        grouped[typeKey] = [];
      }
      grouped[typeKey].push(fabric);
    });
    
    // Ordenar os materiais dentro de cada grupo pela ordem fixa do guia
    Object.keys(grouped).forEach(type => {
      grouped[type] = sortMaterialsInSection(grouped[type], type);
    });
    
    return grouped;
  }, [normalizeString, determineNaturalSubtype, determineSyntheticSubtype, sortMaterialsInSection]);

  // Ordem fixa dos níveis de qualidade
  // Ordem desejada: Basico, qualidade, premium, alta qualidade, luxo
  const qualityLevelOrder = [
    'basico',           // Index 0
    'qualidade',        // Index 1
    'premium',          // Index 2
    'alta_qualidade',   // Index 3 - depois do premium
    'luxo'              // Index 4
  ];

  // Função helper para ordenar níveis de qualidade pela ordem fixa
  const sortQualityLevelsByFixedOrder = useCallback((levels: any[]) => {
    if (!levels || levels.length === 0) return levels;
    
    // Função auxiliar para normalizar e comparar (remove acentos, underscores, espaços, hífens)
    const normalizeForComparison = (str: string) => {
      return str
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '') // Remove acentos
        .replace(/[_\s-]/g, '') // Remove underscores, espaços e hífens
        .trim();
    };
    
    const sorted = [...levels].sort((a, b) => {
      // Usar o name (que vem do banco) para correspondência, pois é mais confiável
      const aName = (a.name || '').toLowerCase().trim();
      const bName = (b.name || '').toLowerCase().trim();
      
      // Buscar correspondência direta pelo name do banco
      let indexA = -1;
      let indexB = -1;
      
      // Mapear names do banco para índices da ordem
      const nameToIndex: Record<string, number> = {
        'basico': 0,
        'qualidade': 1,
        'premium': 2,
        'alta_qualidade': 3,
        'luxo': 4
      };
      
      // Verificar correspondência exata primeiro
      if (Object.hasOwn(nameToIndex, aName)) {
        indexA = nameToIndex[aName];
      } else {
        // Se não encontrou exato, tentar normalizado
        const aNameNormalized = normalizeForComparison(aName);
        for (let i = 0; i < qualityLevelOrder.length; i++) {
          const normalizedOrder = normalizeForComparison(qualityLevelOrder[i]);
          if (aNameNormalized === normalizedOrder || 
              aNameNormalized.includes(normalizedOrder) || 
              normalizedOrder.includes(aNameNormalized)) {
            indexA = i;
            break;
          }
        }
      }
      
      if (Object.hasOwn(nameToIndex, bName)) {
        indexB = nameToIndex[bName];
      } else {
        // Se não encontrou exato, tentar normalizado
        const bNameNormalized = normalizeForComparison(bName);
        for (let i = 0; i < qualityLevelOrder.length; i++) {
          const normalizedOrder = normalizeForComparison(qualityLevelOrder[i]);
          if (bNameNormalized === normalizedOrder || 
              bNameNormalized.includes(normalizedOrder) || 
              normalizedOrder.includes(bNameNormalized)) {
            indexB = i;
            break;
          }
        }
      }
      
      // Se ambas estão na ordem fixa, ordenar por índice
      if (indexA !== -1 && indexB !== -1) {
        return indexA - indexB;
      }
      // Se apenas A está na ordem fixa, A vem primeiro
      if (indexA !== -1) return -1;
      // Se apenas B está na ordem fixa, B vem primeiro
      if (indexB !== -1) return 1;
      // Se nenhuma está na ordem fixa, manter ordem original
      return 0;
    });
    
    return sorted;
  }, []);

  // Função helper para ordenar categorias pela ordem fixa
  const sortCategoriesByFixedOrder = useCallback((categories: any[]) => {
    return [...categories].sort((a, b) => {
      const categoryNameA = normalizeString(a.name || '');
      const categoryNameB = normalizeString(b.name || '');
      
      // Buscar correspondência exata primeiro
      const indexA = categoryOrder.findIndex(orderName => {
        const normalizedOrder = normalizeString(orderName);
        return categoryNameA === normalizedOrder || 
               categoryNameA.includes(normalizedOrder) || 
               normalizedOrder.includes(categoryNameA);
      });
      
      const indexB = categoryOrder.findIndex(orderName => {
        const normalizedOrder = normalizeString(orderName);
        return categoryNameB === normalizedOrder || 
               categoryNameB.includes(normalizedOrder) || 
               normalizedOrder.includes(categoryNameB);
      });
      
      // Se ambas estão na ordem fixa, ordenar por índice
      if (indexA !== -1 && indexB !== -1) {
        return indexA - indexB;
      }
      // Se apenas A está na ordem fixa, A vem primeiro
      if (indexA !== -1) return -1;
      // Se apenas B está na ordem fixa, B vem primeiro
      if (indexB !== -1) return 1;
      // Se nenhuma está na ordem fixa, manter ordem original
      return 0;
    });
  }, [normalizeString]);

  // Função helper para agrupar itens por letra inicial (usada apenas para marcas)
  const groupByFirstLetter = useCallback(<T extends { name?: string; brand_name?: string }>(
    items: T[],
    getName: (item: T) => string
  ): Record<string, T[]> => {
    const grouped: Record<string, T[]> = {};
    
    items.forEach(item => {
      const name = getName(item);
      if (!name) return;
      
      const firstLetter = name.charAt(0).toUpperCase();
      // Se não for letra, agrupar em "#"
      const key = /[A-Za-z]/.test(firstLetter) ? firstLetter : '#';
      
      if (!grouped[key]) {
        grouped[key] = [];
      }
      grouped[key].push(item);
    });
    
    // Ordenar grupos alfabeticamente
    return Object.keys(grouped)
      .sort((a, b) => {
        if (a === '#') return 1;
        if (b === '#') return -1;
        return a.localeCompare(b);
      })
      .reduce((acc, key) => {
        acc[key] = grouped[key].sort((a, b) => 
          getName(a).localeCompare(getName(b))
        );
        return acc;
      }, {} as Record<string, T[]>);
  }, []);

  // Função helper para renderizar header de seção colapsável
  const renderSectionHeader = useCallback((sectionKey: string, title: string) => {
    const expanded = isExpanded(sectionKey);
    const IconComponent = FILTER_SECTION_ICONS[sectionKey as keyof typeof FILTER_SECTION_ICONS];
    return (
      <div 
        className="filter-section-header"
        onClick={() => toggleSection(sectionKey)}
        role="button"
        tabIndex={0}
        aria-expanded={expanded}
        aria-label={`${expanded ? 'Colapsar' : 'Expandir'} seção ${title}`}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            toggleSection(sectionKey);
          }
        }}
      >
        <h3 className="filter-title">
          {IconComponent && <IconComponent size={16} aria-hidden="true" />}
          {title}
        </h3>
        <button
          className={`filter-section-toggle ${expanded ? 'expanded' : ''}`}
          onClick={(e) => {
            e.stopPropagation();
            toggleSection(sectionKey);
          }}
          aria-label={`${expanded ? 'Colapsar' : 'Expandir'} ${title}`}
          aria-expanded={expanded}
        >
          <FILTER_ICONS.CHEVRON_DOWN size={18} aria-hidden="true" />
        </button>
      </div>
    );
  }, [isExpanded, toggleSection]);

  return (
    <div className="product-filters">
      {variant !== 'sheet' && <div className={`filters-header ${!hasActiveFilters ? 'filters-header--title-centered' : ''}`}>
        <h2 className="filters-title">
          Filtros
          {hasActiveFilters && activeFiltersCount > 0 && (
            <span className="active-filters-badge">{activeFiltersCount}</span>
          )}
        </h2>
        <div className="filters-header-actions">
          {hasActiveFilters && (
            <button
              className="clear-filters"
              onClick={clearFilters}
              aria-label="Limpar todos os filtros"
              data-cta-id="category-filter-clear"
            >
              <FILTER_ICONS.CLEAR size={16} aria-hidden="true" />
              Limpar filtros
            </button>
          )}
          <button 
            className="filters-toggle-mobile" 
            onClick={() => setIsCollapsed(!isCollapsed)}
            aria-label={isCollapsed ? "Expandir filtros" : "Colapsar filtros"}
            aria-expanded={!isCollapsed}
          >
            <svg 
              width="20" 
              height="20" 
              viewBox="0 0 24 24" 
              fill="none" 
              stroke="currentColor" 
              strokeWidth="2"
              aria-hidden="true"
              style={{ 
                transform: isCollapsed ? 'rotate(0deg)' : 'rotate(180deg)',
                transition: 'transform 0.3s ease'
              }}
            >
              <path d="M6 9l6 6 6-6" />
            </svg>
          </button>
        </div>
      </div>}

      {/* Chips de filtros ativos */}
      {activeFilterChips.length > 0 && (
        <div className="active-filters-chips">
          {activeFilterChips.map((chip) => (
            <div key={chip.key} className="filter-chip">
              <span className="filter-chip-label">{chip.label}</span>
              <button
                className="filter-chip-remove"
                onClick={() => removeFilter(chip.filterKey, chip.value)}
                aria-label={`Remover filtro ${chip.label}`}
                type="button"
              >
                <FILTER_ICONS.CLEAR size={14} aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>
      )}

      <div className={`filters-content ${isCollapsed ? 'filters-collapsed' : ''}`}>
          {/* Filtro de Gênero */}
          <div className="filter-section">
            {renderSectionHeader(FILTER_SECTION_KEYS.GENDER, 'Gênero')}
            <div className={`filter-section-content ${!isExpanded(FILTER_SECTION_KEYS.GENDER) ? 'collapsed' : ''}`}>
              <div className="filter-options">
              <label className="filter-option">
                <input
                  type="radio"
                  name="gender"
                  checked={localFilters.gender === null || localFilters.gender === undefined}
                  onChange={() => handleGenderChange(null)}
                />
                <span>Todos</span>
              </label>
              {(!availableGenders || availableGenders.includes('UNISEX')) && (
                <label className="filter-option">
                  <input
                    type="radio"
                    name="gender"
                    checked={localFilters.gender === 'UNISEX'}
                    onChange={() => handleGenderChange('UNISEX')}
                  />
                  <span>Unissex</span>
                </label>
              )}
              {(!availableGenders || availableGenders.includes('FEMININO')) && (
                <label className="filter-option">
                  <input
                    type="radio"
                    name="gender"
                    checked={localFilters.gender === 'FEMININO'}
                    onChange={() => handleGenderChange('FEMININO')}
                  />
                  <span>Feminino</span>
                </label>
              )}
              {(!availableGenders || availableGenders.includes('MASCULINO')) && (
                <label className="filter-option">
                  <input
                    type="radio"
                    name="gender"
                    checked={localFilters.gender === 'MASCULINO'}
                    onChange={() => handleGenderChange('MASCULINO')}
                  />
                  <span>Masculino</span>
                </label>
              )}
              </div>
            </div>
          </div>

          {/* Filtro de Preço */}
          <div className="filter-section">
            {renderSectionHeader(FILTER_SECTION_KEYS.PRICE, 'Preço')}
            <div className={`filter-section-content ${!isExpanded(FILTER_SECTION_KEYS.PRICE) ? 'collapsed' : ''}`}>
              {/* Faixas de preço */}
              <div className="price-range-grid">
                {PRICE_RANGE_CONFIG.map((range) => (
                  <label
                    key={range.id}
                    className={`price-range-pill${localFilters.priceRanges?.includes(range.id) ? ' selected' : ''}`}
                  >
                    <input
                      type="checkbox"
                      checked={localFilters.priceRanges?.includes(range.id) || false}
                      onChange={() => handlePriceRangeToggle(range.id)}
                    />
                    <span>{range.label}</span>
                  </label>
                ))}
              </div>
              
              {/* Inputs de preço */}
              <div className="price-inputs" style={{ marginTop: '1rem' }}>
                <div className="price-input-wrapper">
                  <span className="price-input-prefix">R$</span>
                  <input
                    type="text"
                    className={`price-input ${priceErrors.min ? 'price-input-error' : ''}`}
                    placeholder={priceFloor !== undefined ? String(priceFloor) : 'Mínimo'}
                    value={minPriceInput}
                    onChange={(e) => handlePriceChange('min', e.target.value)}
                    onBlur={() => handlePriceBlur('min')}
                    aria-label="Preço mínimo"
                    aria-invalid={priceErrors.min}
                  />
                  {priceErrors.min && (
                    <span className="price-input-error-message" role="alert">
                      Valor inválido ou maior que o máximo
                    </span>
                  )}
                </div>
                <span className="price-input-separator">até</span>
                <div className="price-input-wrapper">
                  <span className="price-input-prefix">R$</span>
                  <input
                    type="text"
                    className={`price-input ${priceErrors.max ? 'price-input-error' : ''}`}
                    placeholder={priceCeil !== undefined ? String(priceCeil) : 'Máximo'}
                    value={maxPriceInput}
                    onChange={(e) => handlePriceChange('max', e.target.value)}
                    onBlur={() => handlePriceBlur('max')}
                    aria-label="Preço máximo"
                    aria-invalid={priceErrors.max}
                  />
                  {priceErrors.max && (
                    <span className="price-input-error-message" role="alert">
                      Valor inválido ou menor que o mínimo
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Filtro de Categoria */}
          <div className="filter-section">
            {renderSectionHeader(FILTER_SECTION_KEYS.CATEGORY, 'Categoria')}
            <div className={`filter-section-content ${!isExpanded(FILTER_SECTION_KEYS.CATEGORY) ? 'collapsed' : ''}`}>
              <div className="filter-checkboxes">
              {categories.length === 0 ? (
                <p style={{ fontSize: '0.875rem', color: '#666', margin: 0 }}>Carregando categorias...</p>
              ) : (
                sortCategoriesByFixedOrder(
                  availableCategories
                    ? categories.filter((c: any) => availableCategories.includes(c.id))
                    : categories
                ).map((category: any) => (
                  <label key={category.id} className="filter-checkbox">
                    <input
                      type="checkbox"
                      checked={localFilters.categoryIds?.includes(category.id) || false}
                      onChange={() => handleCategoryToggle(category.id)}
                    />
                    <span>{category.name}<span className="filter-count">{category.count}</span></span>
                  </label>
                ))
              )}
              </div>
            </div>
          </div>

          {/* Filtro de Subcategoria — sempre visível; mensagem quando nenhuma categoria selecionada */}
          <div className="filter-section">
            {renderSectionHeader(FILTER_SECTION_KEYS.SUBCATEGORY, 'Subcategoria')}
            <div className={`filter-section-content ${!isExpanded(FILTER_SECTION_KEYS.SUBCATEGORY) ? 'collapsed' : ''}`}>
              {!localFilters.categoryIds || localFilters.categoryIds.length === 0 ? (
                <p className="filter-subcategory-placeholder">Selecione uma categoria primeiro</p>
              ) : subcategories.length > 0 ? (
                <div className="filter-checkboxes">
                  {subcategories.map((subcategory: any) => (
                    <label key={subcategory.id} className="filter-checkbox">
                      <input
                        type="checkbox"
                        checked={localFilters.subcategoryIds?.includes(subcategory.id) || false}
                        onChange={() => handleSubcategoryToggle(subcategory.id)}
                      />
                      <span>{subcategory.name}<span className="filter-count">{subcategory.count}</span></span>
                    </label>
                  ))}
                </div>
              ) : (
                <p className="filter-subcategory-placeholder">Nenhuma subcategoria encontrada para a(s) categoria(s) selecionada(s).</p>
              )}
            </div>
          </div>

          {/* Filtro de Marca (oculto na página da loja do vendedor) */}
          {!hideBrandFilter && (
            <div className="filter-section">
              {renderSectionHeader(FILTER_SECTION_KEYS.BRAND, 'Marca')}
              <div className={`filter-section-content ${!isExpanded(FILTER_SECTION_KEYS.BRAND) ? 'collapsed' : ''}`}>
                {/* Input de busca de marcas */}
                <div className="filter-search-wrapper">
                  <FILTER_ICONS.SEARCH className="filter-search-icon" size={16} aria-hidden="true" />
                  <input
                    type="text"
                    className="filter-search-input"
                    placeholder="Buscar marca..."
                    value={brandSearch}
                    onChange={(e) => setBrandSearch(e.target.value)}
                    aria-label="Buscar marca"
                  />
                  {brandSearch && (
                    <button
                      className="filter-search-clear"
                      onClick={() => setBrandSearch('')}
                      aria-label="Limpar busca"
                      type="button"
                    >
                      <FILTER_ICONS.CLEAR size={14} aria-hidden="true" />
                    </button>
                  )}
                </div>
                
                {/* Lista de marcas filtradas */}
                <div className="filter-checkboxes filter-checkboxes-scrollable">
                  {hasNoBrandResults ? (
                    <p className="filter-no-results">
                      Nenhuma marca encontrada para "{debouncedBrandSearch}"
                    </p>
                  ) : (() => {
                    const groupedBrands = groupByFirstLetter(filteredBrands, (b) => b.brand_name || '');
                    const hasMultipleGroups = Object.keys(groupedBrands).length > 1;
                    
                    return Object.entries(groupedBrands).map(([letter, items]) => (
                      <div key={letter} className="filter-group">
                        {hasMultipleGroups && (
                          <div className="filter-group-header" aria-label={`Marcas começando com ${letter}`}>
                            {letter}
                          </div>
                        )}
                        {items.map((brand) => (
                          <label key={brand.id} className="filter-checkbox">
                            <input
                              type="checkbox"
                              checked={localFilters.brandIds?.includes(brand.id) || false}
                              onChange={() => handleBrandToggle(brand.id)}
                            />
                            <span>{brand.brand_name}</span>
                          </label>
                        ))}
                      </div>
                    ));
                  })()}
                </div>
              </div>
            </div>
          )}

          {/* Filtro de Tamanho */}
          {availableSizes.length > 0 && (
            <div className="filter-section">
              {renderSectionHeader(FILTER_SECTION_KEYS.SIZE, 'Tamanho')}
              <div className={`filter-section-content ${!isExpanded(FILTER_SECTION_KEYS.SIZE) ? 'collapsed' : ''}`}>
                <div className="filter-sizes-grouped">
                  {sizeGroups.map((group) => (
                    <div key={group.key} className="filter-size-group">
                      <span className="filter-size-group-label">{group.label}</span>
                      <div className="filter-sizes">
                        {group.sizes.map((size) => (
                          <label key={size} className="filter-checkbox">
                            <input
                              type="checkbox"
                              checked={localFilters.sizes?.includes(size) || false}
                              onChange={() => handleSizeToggle(size)}
                            />
                            <span>{size}</span>
                          </label>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Filtro de Cor */}
          {availableColors.length > 0 && (
            <div className="filter-section">
              {renderSectionHeader(FILTER_SECTION_KEYS.COLOR, 'Cor')}
              <div className={`filter-section-content ${!isExpanded(FILTER_SECTION_KEYS.COLOR) ? 'collapsed' : ''}`}>
                {(() => {
                  const grouped: Record<string, typeof availableColors> = {};
                  const ungrouped: typeof availableColors = [];

                  availableColors.forEach(color => {
                    const group = color.color_group;
                    if (group) {
                      if (!grouped[group]) grouped[group] = [];
                      grouped[group].push(color);
                    } else {
                      ungrouped.push(color);
                    }
                  });

                  return (
                    <>
                      {FILTER_COLOR_GROUP_ORDER.map(group => {
                        const colors = grouped[group];
                        if (!colors?.length) return null;
                        return (
                          <div key={group} className="filter-color-group">
                            <span className="filter-color-group__label">{FILTER_COLOR_GROUP_LABELS[group]}</span>
                            <div className="filter-color-group__swatches">
                              {colors.map(color => (
                                <label key={color.id} className={`filter-color-swatch ${(localFilters.colors || []).includes(color.id) ? 'active' : ''}`}>
                                  <input
                                    type="checkbox"
                                    className="sr-only"
                                    checked={(localFilters.colors || []).includes(color.id)}
                                    onChange={() => handleColorToggle(color.id)}
                                  />
                                  <span
                                    className="swatch-circle"
                                    style={{ backgroundColor: color.hex_code || '#808080' }}
                                    title={getColorDisplayName(color.name)}
                                  />
                                </label>
                              ))}
                            </div>
                          </div>
                        );
                      })}
                      {ungrouped.length > 0 && (
                        <div className="filter-color-group">
                          <span className="filter-color-group__label">Outras</span>
                          <div className="filter-color-group__swatches">
                            {ungrouped.map(color => (
                              <label key={color.id} className={`filter-color-swatch ${(localFilters.colors || []).includes(color.id) ? 'active' : ''}`}>
                                <input
                                  type="checkbox"
                                  className="sr-only"
                                  checked={(localFilters.colors || []).includes(color.id)}
                                  onChange={() => handleColorToggle(color.id)}
                                />
                                <span
                                  className="swatch-circle"
                                  style={{ backgroundColor: color.hex_code || '#808080' }}
                                  title={getColorDisplayName(color.name)}
                                />
                              </label>
                            ))}
                          </div>
                        </div>
                      )}
                    </>
                  );
                })()}
              </div>
            </div>
          )}

          {/* Filtro de Materiais */}
          {availableFabrics.length > 0 && (
            <div className="filter-section">
              {renderSectionHeader(FILTER_SECTION_KEYS.MATERIAL, 'Material')}
              <div className={`filter-section-content ${!isExpanded(FILTER_SECTION_KEYS.MATERIAL) ? 'collapsed' : ''}`}>
                {isLoadingFabrics ? (
                  <p style={{ fontSize: '0.875rem', color: '#666', margin: 0 }}>Carregando materiais...</p>
                ) : availableFabrics.length === 0 ? (
                  <p style={{ fontSize: '0.875rem', color: '#666', margin: 0 }}>Nenhum material disponível</p>
                ) : (() => {
                  const groupedFabrics = groupFabricsByType(availableFabrics);

                  // Renderizar apenas os tipos na ordem fixa (apenas os que têm materiais)
                  return fabricTypeOrder.map(typeName => {
                    const fabricsInType = groupedFabrics[typeName] || [];

                    // Se não houver materiais neste tipo, não renderizar
                    if (fabricsInType.length === 0) return null;

                    return (
                      <div key={typeName} className="filter-material-subsection">
                        <div className="filter-material-subsection-header">
                          {typeName}
                        </div>
                        <div className="filter-checkboxes">
                          {fabricsInType.map((fabric) => (
                            <label key={fabric.id} className="filter-checkbox">
                              <input
                                type="checkbox"
                                checked={localFilters.fabricIds?.includes(fabric.id) || false}
                                onChange={() => handleFabricToggle(fabric.id)}
                              />
                              <span>{fabric.display_name || fabric.name}</span>
                            </label>
                          ))}
                        </div>
                      </div>
                    );
                  }).filter(Boolean);
                })()}
              </div>
            </div>
          )}

          {/* Filtro de Qualidade */}
          <div className="filter-section">
            {renderSectionHeader(FILTER_SECTION_KEYS.QUALITY, 'Qualidade')}
            <div className={`filter-section-content ${!isExpanded(FILTER_SECTION_KEYS.QUALITY) ? 'collapsed' : ''}`}>
              <div className="filter-checkboxes filter-checkboxes--no-scroll">
                {isLoadingQuality ? (
                  <p style={{ fontSize: '0.875rem', color: '#666', margin: 0 }}>Carregando níveis de qualidade...</p>
                ) : qualityLevels.length === 0 ? (
                  <p style={{ fontSize: '0.875rem', color: '#666', margin: 0 }}>Nenhum nível de qualidade disponível</p>
                ) : (
                  sortQualityLevelsByFixedOrder(qualityLevels).map((level) => (
                    <label key={level.id} className="filter-checkbox">
                      <input
                        type="checkbox"
                        checked={localFilters.qualityLevels?.includes(level.id) || false}
                        onChange={() => handleQualityLevelToggle(level.id)}
                      />
                      <span>{level.display_name || level.name}</span>
                    </label>
                  ))
                )}
              </div>
            </div>
          </div>
      </div>
    </div>
  );
};


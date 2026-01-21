import React, { useState, useEffect } from 'react';
// import { useProductCategories } from '@hooks/product/use-product-categories'; // Not used currently
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import './ProductFilters.css';

export interface ProductFiltersData {
  gender?: 'FEMININO' | 'MASCULINO' | 'UNISEX' | null;
  brandIds?: string[];
  minPrice?: number;
  maxPrice?: number;
  categoryIds?: string[];
  subcategoryIds?: string[];
  sizes?: string[];
  colors?: string[];
  // Filtros de seção
  section?: 'trending' | 'new' | 'promotions';
}

interface ProductFiltersProps {
  filters: ProductFiltersData;
  onFiltersChange: (filters: ProductFiltersData) => void;
}

interface Brand {
  id: string;
  brand_name: string;
}

export const ProductFilters: React.FC<ProductFiltersProps> = ({ filters, onFiltersChange }) => {
  const [localFilters, setLocalFilters] = useState<ProductFiltersData>(filters);
  const [isCollapsed, setIsCollapsed] = useState(true); // Começa colapsado no mobile

  // Buscar categorias - apenas categorias que têm produtos ativos e em estoque
  const { data: categories = [] } = useQuery({
    queryKey: ['product-categories-with-products'],
    queryFn: async () => {
      // Primeiro, buscar IDs únicos de categorias que têm produtos ativos
      const { data: productsData, error: productsError } = await supabase
        .from('products')
        .select('category_id')
        .eq('status', 'ACTIVE')
        .eq('is_in_stock', true)
        .not('category_id', 'is', null);

      if (productsError) {
        console.error('Erro ao buscar categorias de produtos:', productsError);
        return [];
      }

      // Extrair IDs únicos de categorias
      const categoryIds = [...new Set(
        (productsData || [])
          .map((p: any) => p.category_id)
          .filter((id: any) => id !== null)
      )];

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

      return data || [];
    },
    staleTime: 5 * 60 * 1000,
  });

  // Buscar subcategorias baseadas nas categorias selecionadas - apenas as que têm produtos ativos
  const { data: subcategories = [] } = useQuery({
    queryKey: ['product-subcategories-multiple', localFilters.categoryIds],
    queryFn: async () => {
      if (!localFilters.categoryIds || localFilters.categoryIds.length === 0) {
        return [];
      }

      // Primeiro, buscar IDs únicos de subcategorias que têm produtos ativos nas categorias selecionadas
      const { data: productsData, error: productsError } = await supabase
        .from('products')
        .select('subcategory_id')
        .eq('status', 'ACTIVE')
        .eq('is_in_stock', true)
        .in('category_id', localFilters.categoryIds)
        .not('subcategory_id', 'is', null);

      if (productsError) {
        console.error('Erro ao buscar subcategorias de produtos:', productsError);
        return [];
      }

      // Extrair IDs únicos de subcategorias
      const subcategoryIds = [...new Set(
        (productsData || [])
          .map((p: any) => p.subcategory_id)
          .filter((id: any) => id !== null)
      )];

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

      return data || [];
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

  // Buscar tamanhos únicos dos produtos
  const { data: availableSizes = [] } = useQuery({
    queryKey: ['product-sizes'],
    queryFn: async (): Promise<string[]> => {
      const { data, error } = await supabase
        .from('products')
        .select('size_data')
        .eq('status', 'ACTIVE')
        .eq('is_in_stock', true)
        .not('size_data', 'is', null);

      if (error) {
        console.error('Erro ao buscar tamanhos:', error);
        return [];
      }

      const sizesSet = new Set<string>();
      (data || []).forEach((product: any) => {
        if (product.size_data && Array.isArray(product.size_data)) {
          product.size_data.forEach((size: string) => {
            if (size) sizesSet.add(size);
          });
        }
      });

      return Array.from(sizesSet).sort();
    },
    staleTime: 10 * 60 * 1000,
  });

  // Buscar cores únicas dos produtos (com nomes)
  const { data: availableColors = [] } = useQuery({
    queryKey: ['product-colors-with-names'],
    queryFn: async (): Promise<Array<{ id: string; name: string }>> => {
      // Buscar todos os produtos com cores (sem limite)
      let allProducts: any[] = [];
      let from = 0;
      const pageSize = 1000;
      let hasMore = true;

      while (hasMore) {
        const { data: productsData, error: productsError } = await supabase
          .from('products')
          .select('color_data')
          .eq('status', 'ACTIVE')
          .eq('is_in_stock', true)
          .not('color_data', 'is', null)
          .range(from, from + pageSize - 1);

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
      
      const { data: allStandardColors, error: allStandardError } = await supabase
        .from('standard_colors')
        .select('id, name')
        .eq('is_active', true);

      if (!allStandardError && allStandardColors) {
        allStandardColors.forEach((color: any) => {
          const normalizedName = color.name.toLowerCase();
          standardColorMapById.set(color.id, color.name);
          standardColorMapByName.set(normalizedName, color.id);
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
      const finalColorMap = new Map<string, { id: string; name: string }>();
      
      // Adicionar cores encontradas por ID (apenas as que estão nos produtos)
      colorIdsSet.forEach((colorId) => {
        // Verificar se está nas cores padrão
        if (standardColorMapById.has(colorId)) {
          finalColorMap.set(colorId, { id: colorId, name: standardColorMapById.get(colorId)! });
        }
        // Verificar se está nas cores customizadas
        else if (customColorMapById.has(colorId)) {
          finalColorMap.set(colorId, { id: colorId, name: customColorMapById.get(colorId)! });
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
          // Buscar o nome da cor
          const colorNameFromId = standardColorMapById.get(colorId) || customColorMapById.get(colorId);
          if (colorNameFromId) {
            finalColorMap.set(colorId, { id: colorId, name: colorNameFromId });
          }
        } else if (!colorId) {
          // Se não encontrou ID, usar o nome como ID (para compatibilidade)
          // Apenas se o nome realmente veio de um produto
          const normalizedName = colorName.charAt(0).toUpperCase() + colorName.slice(1);
          finalColorMap.set(colorName, { id: colorName, name: normalizedName });
        }
      });

      // Retornar array de objetos com id e name, ordenado por nome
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

  const handlePriceChange = (type: 'min' | 'max', value: string) => {
    const numValue = value === '' ? undefined : Number(value);
    if (type === 'min') {
      handleFilterChange('minPrice', numValue);
    } else {
      handleFilterChange('maxPrice', numValue);
    }
  };

  const clearFilters = () => {
    // Limpar TODOS os filtros, incluindo a seção
    const emptyFilters: ProductFiltersData = {};
    setLocalFilters(emptyFilters);
    onFiltersChange(emptyFilters);
  };

  const hasActiveFilters = 
    localFilters.section ||
    localFilters.gender ||
    (localFilters.brandIds && localFilters.brandIds.length > 0) ||
    localFilters.minPrice !== undefined ||
    localFilters.maxPrice !== undefined ||
    (localFilters.categoryIds && localFilters.categoryIds.length > 0) ||
    (localFilters.subcategoryIds && localFilters.subcategoryIds.length > 0) ||
    (localFilters.sizes && localFilters.sizes.length > 0) ||
    (localFilters.colors && localFilters.colors.length > 0);

  return (
    <div className="product-filters">
      <div className="filters-header">
        <h2 className="filters-title">
          Filtros
          {hasActiveFilters && <span className="active-filters-badge"></span>}
        </h2>
        <div className="filters-header-actions">
          {hasActiveFilters && (
            <button className="clear-filters" onClick={clearFilters}>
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
              style={{ 
                transform: isCollapsed ? 'rotate(0deg)' : 'rotate(180deg)',
                transition: 'transform 0.3s ease'
              }}
            >
              <path d="M6 9l6 6 6-6" />
            </svg>
          </button>
        </div>
      </div>

      <div className={`filters-content ${isCollapsed ? 'filters-collapsed' : ''}`}>
          {/* Filtro de Seção */}
          <div className="filter-section">
            <h3 className="filter-title">Seção</h3>
            <div className="filter-options">
              <label className="filter-option">
                <input
                  type="radio"
                  name="section"
                  checked={!localFilters.section}
                  onChange={() => handleFilterChange('section', undefined)}
                />
                <span>Todas</span>
              </label>
              <label className="filter-option">
                <input
                  type="radio"
                  name="section"
                  checked={localFilters.section === 'trending'}
                  onChange={() => handleFilterChange('section', 'trending')}
                />
                <span>Em Alta</span>
              </label>
              <label className="filter-option">
                <input
                  type="radio"
                  name="section"
                  checked={localFilters.section === 'new'}
                  onChange={() => handleFilterChange('section', 'new')}
                />
                <span>Novidades</span>
              </label>
              <label className="filter-option">
                <input
                  type="radio"
                  name="section"
                  checked={localFilters.section === 'promotions'}
                  onChange={() => handleFilterChange('section', 'promotions')}
                />
                <span>Promoções</span>
              </label>
            </div>
          </div>

          {/* Filtro de Gênero */}
          <div className="filter-section">
            <h3 className="filter-title">Gênero</h3>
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
              <label className="filter-option">
                <input
                  type="radio"
                  name="gender"
                  checked={localFilters.gender === 'UNISEX'}
                  onChange={() => handleGenderChange('UNISEX')}
                />
                <span>Unissex</span>
              </label>
              <label className="filter-option">
                <input
                  type="radio"
                  name="gender"
                  checked={localFilters.gender === 'FEMININO'}
                  onChange={() => handleGenderChange('FEMININO')}
                />
                <span>Feminino</span>
              </label>
              <label className="filter-option">
                <input
                  type="radio"
                  name="gender"
                  checked={localFilters.gender === 'MASCULINO'}
                  onChange={() => handleGenderChange('MASCULINO')}
                />
                <span>Masculino</span>
              </label>
            </div>
          </div>

          {/* Filtro de Preço */}
          <div className="filter-section">
            <h3 className="filter-title">Preço</h3>
            <div className="price-inputs">
              <input
                type="number"
                placeholder="Mínimo"
                value={localFilters.minPrice || ''}
                onChange={(e) => handlePriceChange('min', e.target.value)}
                min="0"
                step="0.01"
              />
              <span>até</span>
              <input
                type="number"
                placeholder="Máximo"
                value={localFilters.maxPrice || ''}
                onChange={(e) => handlePriceChange('max', e.target.value)}
                min="0"
                step="0.01"
              />
            </div>
          </div>

          {/* Filtro de Categoria */}
          <div className="filter-section">
            <h3 className="filter-title">Categoria</h3>
            <div className="filter-checkboxes">
              {categories.length === 0 ? (
                <p style={{ fontSize: '0.875rem', color: '#666', margin: 0 }}>Carregando categorias...</p>
              ) : (
                categories.map((category: any) => (
                  <label key={category.id} className="filter-checkbox">
                    <input
                      type="checkbox"
                      checked={localFilters.categoryIds?.includes(category.id) || false}
                      onChange={() => handleCategoryToggle(category.id)}
                    />
                    <span>{category.name}</span>
                  </label>
                ))
              )}
            </div>
          </div>

          {/* Filtro de Subcategoria */}
          {localFilters.categoryIds && localFilters.categoryIds.length > 0 && subcategories.length > 0 && (
            <div className="filter-section">
              <h3 className="filter-title">Subcategoria</h3>
              <div className="filter-checkboxes">
                {subcategories.map((subcategory: any) => (
                  <label key={subcategory.id} className="filter-checkbox">
                    <input
                      type="checkbox"
                      checked={localFilters.subcategoryIds?.includes(subcategory.id) || false}
                      onChange={() => handleSubcategoryToggle(subcategory.id)}
                    />
                    <span>{subcategory.name}</span>
                  </label>
                ))}
              </div>
            </div>
          )}

          {/* Filtro de Marca */}
          <div className="filter-section">
            <h3 className="filter-title">Marca</h3>
            <div className="filter-checkboxes filter-checkboxes-scrollable">
              {brands.map((brand) => (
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
          </div>

          {/* Filtro de Tamanho */}
          {availableSizes.length > 0 && (
            <div className="filter-section">
              <h3 className="filter-title">Tamanho</h3>
              <div className="filter-checkboxes filter-sizes">
                {availableSizes.map((size) => (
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
          )}

          {/* Filtro de Cor */}
          {availableColors.length > 0 && (
            <div className="filter-section">
              <h3 className="filter-title">Cor</h3>
              <div className="filter-checkboxes filter-colors">
                {availableColors.map((color) => (
                  <label key={color.id} className="filter-checkbox">
                    <input
                      type="checkbox"
                      checked={localFilters.colors?.includes(color.id) || false}
                      onChange={() => handleColorToggle(color.id)}
                    />
                    <span>{color.name}</span>
                  </label>
                ))}
              </div>
            </div>
          )}
      </div>
    </div>
  );
};


import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import { useProductCategories } from '@hooks/product/use-product-categories';
import { ROUTES } from '@constants/routes';
import './MarketplaceNavigation.css';

interface Brand {
  id: string;
  brand_name: string;
}

interface Category {
  id: string;
  name: string;
  slug: string;
}

export const MarketplaceNavigation: React.FC = () => {
  const navigate = useNavigate();
  const [activeDropdown, setActiveDropdown] = useState<string | null>(null);
  const [selectedGender, setSelectedGender] = useState<string>('FEMININO');
  const [dropdownPosition, setDropdownPosition] = useState<{ top: number; left: number } | null>(null);
  const brandsRef = useRef<HTMLDivElement>(null);
  const categoriesRef = useRef<HTMLDivElement>(null);
  const genderRef = useRef<HTMLDivElement>(null);

  // Buscar todas as lojas (marcas) ativas
  const { data: brands = [] } = useQuery({
    queryKey: ['marketplace-brands'],
    queryFn: async (): Promise<Brand[]> => {
      const { data, error } = await supabase
        .from('seller_profiles')
        .select('id, brand_name')
        .eq('is_active', true)
        .not('brand_name', 'is', null)
        .order('brand_name', { ascending: true });

      if (error) {
        console.error('Erro ao buscar marcas:', error);
        return [];
      }

      return (data || []) as Brand[];
    },
    staleTime: 10 * 60 * 1000,
  });

  // Buscar categorias baseado no gênero selecionado
  const { data: categories = [] } = useProductCategories(selectedGender);


  const handleDropdownEnter = (dropdown: string, ref: React.RefObject<HTMLDivElement>) => {
    if (ref.current) {
      const rect = ref.current.getBoundingClientRect();
      setDropdownPosition({
        top: rect.bottom + window.scrollY + 4,
        left: rect.left + window.scrollX,
      });
    }
    setActiveDropdown(dropdown);
  };

  const handleDropdownLeave = () => {
    setActiveDropdown(null);
    setDropdownPosition(null);
  };

  const handlePromocoesClick = () => {
    navigate(`${ROUTES.EXPLORE_PRODUCTS}?sort=discount_desc`);
  };

  const handleRecomendadosClick = () => {
    navigate(`${ROUTES.EXPLORE_PRODUCTS}?sort=trending`);
  };

  const handleMarcaClick = (brandId: string) => {
    navigate(`/explore/products?brandIds=${brandId}`);
    setActiveDropdown(null);
  };

  const handleGenderChange = (gender: string) => {
    setSelectedGender(gender);
    navigate(`/explore/products?gender=${gender}`);
    setActiveDropdown(null);
  };

  const handleCategoryClick = (categorySlug: string) => {
    navigate(`/category/${categorySlug}`);
    setActiveDropdown(null);
  };

  const handleStyleClick = (style: string) => {
    // Por enquanto, navegar para explore com busca por estilo
    // Isso pode ser expandido quando houver suporte a filtros de estilo/tags
    navigate(`/explore/products?search=${encodeURIComponent(style)}`);
  };

  const styles = [
    { name: 'Praia', value: 'praia' },
    { name: 'Academia', value: 'academia' },
    { name: 'Streetwear', value: 'streetwear' },
  ];

  return (
    <nav className="marketplace-navigation">
      <div className="marketplace-nav-container">
        <button
          className="marketplace-nav-item"
          onClick={handlePromocoesClick}
        >
          Promoções
        </button>

        <button
          className="marketplace-nav-item"
          onClick={handleRecomendadosClick}
        >
          Recomendados
        </button>

        <div 
          className="marketplace-nav-item-dropdown" 
          ref={brandsRef}
          onMouseEnter={() => handleDropdownEnter('brands', brandsRef)}
          onMouseLeave={handleDropdownLeave}
        >
          <button
            className="marketplace-nav-item"
            aria-expanded={activeDropdown === 'brands'}
          >
            Marcas
            <svg
              width="12"
              height="12"
              viewBox="0 0 12 12"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              className={`dropdown-arrow ${activeDropdown === 'brands' ? 'open' : ''}`}
            >
              <path d="M3 4.5L6 7.5L9 4.5" />
            </svg>
          </button>
          {activeDropdown === 'brands' && dropdownPosition && (
            <div 
              className="marketplace-dropdown marketplace-dropdown-brands"
              style={{
                position: 'fixed',
                top: `${dropdownPosition.top}px`,
                left: `${dropdownPosition.left}px`,
              }}
            >
              <div className="marketplace-dropdown-content">
                {brands.length > 0 ? (
                  brands.map((brand) => (
                    <button
                      key={brand.id}
                      className="marketplace-dropdown-item"
                      onClick={() => handleMarcaClick(brand.id)}
                    >
                      {brand.brand_name}
                    </button>
                  ))
                ) : (
                  <div className="marketplace-dropdown-empty">Nenhuma marca encontrada</div>
                )}
              </div>
            </div>
          )}
        </div>

        <div 
          className="marketplace-nav-item-dropdown" 
          ref={genderRef}
          onMouseEnter={() => handleDropdownEnter('gender', genderRef)}
          onMouseLeave={handleDropdownLeave}
        >
          <button
            className="marketplace-nav-item"
            aria-expanded={activeDropdown === 'gender'}
          >
            Gênero
            <svg
              width="12"
              height="12"
              viewBox="0 0 12 12"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              className={`dropdown-arrow ${activeDropdown === 'gender' ? 'open' : ''}`}
            >
              <path d="M3 4.5L6 7.5L9 4.5" />
            </svg>
          </button>
          {activeDropdown === 'gender' && dropdownPosition && (
            <div 
              className="marketplace-dropdown"
              style={{
                position: 'fixed',
                top: `${dropdownPosition.top}px`,
                left: `${dropdownPosition.left}px`,
              }}
            >
              <div className="marketplace-dropdown-content">
                <button
                  className={`marketplace-dropdown-item ${selectedGender === 'FEMININO' ? 'active' : ''}`}
                  onClick={() => handleGenderChange('FEMININO')}
                >
                  Feminino
                </button>
                <button
                  className={`marketplace-dropdown-item ${selectedGender === 'MASCULINO' ? 'active' : ''}`}
                  onClick={() => handleGenderChange('MASCULINO')}
                >
                  Masculino
                </button>
                <button
                  className={`marketplace-dropdown-item ${selectedGender === 'UNISEX' ? 'active' : ''}`}
                  onClick={() => handleGenderChange('UNISEX')}
                >
                  Unissex
                </button>
              </div>
            </div>
          )}
        </div>

        <div 
          className="marketplace-nav-item-dropdown" 
          ref={categoriesRef}
          onMouseEnter={() => handleDropdownEnter('categories', categoriesRef)}
          onMouseLeave={handleDropdownLeave}
        >
          <button
            className="marketplace-nav-item"
            aria-expanded={activeDropdown === 'categories'}
          >
            Categorias
            <svg
              width="12"
              height="12"
              viewBox="0 0 12 12"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              className={`dropdown-arrow ${activeDropdown === 'categories' ? 'open' : ''}`}
            >
              <path d="M3 4.5L6 7.5L9 4.5" />
            </svg>
          </button>
          {activeDropdown === 'categories' && dropdownPosition && (
            <div 
              className="marketplace-dropdown"
              style={{
                position: 'fixed',
                top: `${dropdownPosition.top}px`,
                left: `${dropdownPosition.left}px`,
              }}
            >
              <div className="marketplace-dropdown-content">
                {categories.length > 0 ? (
                  categories.map((category) => (
                    <button
                      key={category.id}
                      className="marketplace-dropdown-item"
                      onClick={() => handleCategoryClick(category.slug)}
                    >
                      {category.name}
                    </button>
                  ))
                ) : (
                  <div className="marketplace-dropdown-empty">Nenhuma categoria encontrada</div>
                )}
              </div>
            </div>
          )}
        </div>

        {styles.map((style) => (
          <button
            key={style.value}
            className="marketplace-nav-item"
            onClick={() => handleStyleClick(style.value)}
          >
            {style.name}
          </button>
        ))}
      </div>
    </nav>
  );
};

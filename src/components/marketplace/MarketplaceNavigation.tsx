import React, { useState, useRef, useCallback, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import { useProductCategories } from '@hooks/product/use-product-categories';
import { useStoreTagsFilter } from '@hooks/store/use-store-tags-filter';
import { getSellerIdsWithActiveProducts } from '@utils/seller-active-stores';
import { getStyleTagDisplayLabel } from '@/data/style-tooltips';
import { buildStoreUrl, buildCategoryUrl, ALL_GENDERS_SLUG } from '@utils/url';
import { ROUTES } from '@constants/routes';
import s from './MarketplaceNavigation.module.css';

const DROPDOWN_CLOSE_DELAY_MS = 280;
/** Faixa (px) em que o painel sobrepõe o botão para evitar "vão" ao mover o mouse de baixo para cima */
const DROPDOWN_OVERLAP_PX = 10;
/** Categorias ocultas no dropdown da nav (não exibidas na lista) */
const HIDDEN_CATEGORY_NAMES = ['Moda Pet', 'Infantil'];
/** Ordem desejada das categorias no dropdown (Tipos de Roupa) */
const CATEGORY_DISPLAY_ORDER = [
  'Camisetas e Tops',
  'Blusas e Camisas',
  'Calças',
  'Shorts e Bermudas',
  'Saias',
  'Vestidos',
  'Praia',
  'Casacos e Jaquetas',
  'Macacões',
  'Calçados',
  'Bolsas e Acessórios',
  'Íntima e Homewear',
];

interface Brand {
  id: string;
  slug: string | null;
  brand_name: string;
}

export const MarketplaceNavigation: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const searchParams = new URLSearchParams(location.search);

  // Active states derivados da URL — sem estado manual
  const isRecomendadosActive = location.pathname === ROUTES.TRENDS;
  const isPromocoesActive    = location.pathname === ROUTES.PROMOTIONS;
  const isNovidadesActive    = location.pathname === ROUTES.NEWS;
  const isMasculinoActive    = location.pathname.startsWith('/moda-masculina');
  const isFemininoActive     = location.pathname.startsWith('/moda-feminina');
  const isCategoriasActive   = location.pathname.startsWith('/moda/') || location.pathname === '/moda';
  const isMarcasActive       = location.pathname.startsWith('/loja/');
  const isEstilosActive      = location.pathname.startsWith('/lojas');

  // Categorias mostram todos os gêneros (UNISEX = compartilhado)
  const selectedGender = 'FEMININO';

  const [activeDropdown, setActiveDropdown] = useState<string | null>(null);
  const [dropdownPosition, setDropdownPosition] = useState<{ top: number; left: number } | null>(null);
  const brandsRef = useRef<HTMLDivElement>(null);
  const categoriesRef = useRef<HTMLDivElement>(null);
  const stylesRef = useRef<HTMLDivElement>(null);
  const closeTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  /** Tags de estilo que têm pelo menos 1 loja cadastrada usando essa tag */
  const { tags: styleTags = [] } = useStoreTagsFilter();

  useEffect(() => {
    return () => {
      if (closeTimeoutRef.current) clearTimeout(closeTimeoutRef.current);
    };
  }, []);

  // Buscar apenas lojas com produtos ativos em estoque (mesmo critério das páginas de listagem)
  const { data: brands = [] } = useQuery({
    queryKey: ['marketplace-brands'],
    queryFn: async (): Promise<Brand[]> => {
      const sellerIds = await getSellerIdsWithActiveProducts();
      if (sellerIds.length === 0) return [];

      const { data, error } = await supabase
        .from('seller_profiles')
        .select('id, slug, brand_name')
        .eq('is_active', true)
        .eq('is_accepting_orders', true)
        .in('id', sellerIds)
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

  // Buscar categorias baseado no gênero selecionado (apenas com pelo menos 1 produto ativo)
  const { data: categories = [] } = useProductCategories(selectedGender, { onlyWithProducts: true });


  const cancelCloseTimeout = useCallback(() => {
    if (closeTimeoutRef.current) {
      clearTimeout(closeTimeoutRef.current);
      closeTimeoutRef.current = null;
    }
  }, []);

  const scheduleClose = useCallback(() => {
    cancelCloseTimeout();
    closeTimeoutRef.current = setTimeout(() => {
      setActiveDropdown(null);
      setDropdownPosition(null);
      closeTimeoutRef.current = null;
    }, DROPDOWN_CLOSE_DELAY_MS);
  }, [cancelCloseTimeout]);

  const handleDropdownEnter = (dropdown: string, ref: React.RefObject<HTMLDivElement | null>) => {
    cancelCloseTimeout();
    if (ref.current) {
      const rect = ref.current.getBoundingClientRect();
      const headerWrapper = ref.current.closest('[data-header-sticky]');
      const headerBottom = headerWrapper
        ? (headerWrapper as HTMLElement).getBoundingClientRect().bottom
        : rect.bottom - DROPDOWN_OVERLAP_PX;
      // -1px sobrepõe a borda da nav para integração visual sem divisão
      const top = headerWrapper ? headerBottom - 1 : headerBottom;
      setDropdownPosition({ top, left: rect.left });
    }
    setActiveDropdown(dropdown);
  };

  const handleDropdownLeave = () => {
    scheduleClose();
  };

  const handleDropdownPanelEnter = () => {
    cancelCloseTimeout();
  };

  const handleDropdownPanelLeave = () => {
    scheduleClose();
  };

  const handlePromocoesClick = () => {
    navigate(`${ROUTES.PROMOTIONS}`);
  };

  const handleRecomendadosClick = () => {
    navigate(ROUTES.TRENDS);
  };

  const handleMarcaClick = (brand: { id: string; slug?: string | null }) => {
    navigate(buildStoreUrl(brand.slug || brand.id));
    setActiveDropdown(null);
  };

  const handleGenderChange = (gender: string) => {
    const genderSlug = gender === 'MASCULINO' ? 'moda-masculina' : 'moda-feminina';
    navigate(`/${genderSlug}`);
    setActiveDropdown(null);
  };

  const handleCategoryClick = (categorySlug: string) => {
    navigate(buildCategoryUrl(ALL_GENDERS_SLUG, categorySlug));
    setActiveDropdown(null);
  };

  const handleStyleClick = (styleValue: string) => {
    navigate(`${ROUTES.STORES}?tags=${encodeURIComponent(styleValue)}`);
    setActiveDropdown(null);
  };

  return (
    <nav className={s['marketplace-navigation']}>
      <div className={s['marketplace-nav-container']}>
        <button
          className={`${s['marketplace-nav-item']}${isRecomendadosActive ? ` ${s['active']}` : ''}`}
          onClick={handleRecomendadosClick}
        >
          Recomendados
        </button>

        <button
          className={`${s['marketplace-nav-item']}${isPromocoesActive ? ` ${s['active']}` : ''}`}
          onClick={handlePromocoesClick}
        >
          Promoções
        </button>

        <button
          className={`${s['marketplace-nav-item']}${isMasculinoActive ? ` ${s['active']}` : ''}`}
          onClick={() => handleGenderChange('MASCULINO')}
        >
          Masculino
        </button>
        <button
          className={`${s['marketplace-nav-item']}${isFemininoActive ? ` ${s['active']}` : ''}`}
          onClick={() => handleGenderChange('FEMININO')}
        >
          Feminino
        </button>

        <div
          className={s['marketplace-nav-item-dropdown']}
          ref={categoriesRef}
          onMouseEnter={() => handleDropdownEnter('categories', categoriesRef)}
          onMouseLeave={handleDropdownLeave}
        >
          <button
            className={`${s['marketplace-nav-item']}${isCategoriasActive ? ` ${s['active']}` : ''}`}
            aria-expanded={activeDropdown === 'categories'}
            onMouseEnter={handleDropdownPanelEnter}
          >
            Categorias
            <svg
              width="12"
              height="12"
              viewBox="0 0 12 12"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              className={`${s['dropdown-arrow']} ${activeDropdown === 'categories' ? s['open'] : ''}`}
            >
              <path d="M3 4.5L6 7.5L9 4.5" />
            </svg>
          </button>
          {activeDropdown === 'categories' && dropdownPosition && (
            <div
              className={s['marketplace-dropdown']}
              style={{
                position: 'fixed',
                top: `${dropdownPosition.top}px`,
                left: `${dropdownPosition.left}px`,
              }}
              onMouseEnter={handleDropdownPanelEnter}
              onMouseLeave={handleDropdownPanelLeave}
            >
              <div className={s['marketplace-dropdown-content']}>
                {(() => {
                  const visibleCategories = categories
                    .filter((c) => !HIDDEN_CATEGORY_NAMES.includes(c.name))
                    .sort((a, b) => {
                      const i = CATEGORY_DISPLAY_ORDER.indexOf(a.name);
                      const j = CATEGORY_DISPLAY_ORDER.indexOf(b.name);
                      const orderA = i === -1 ? CATEGORY_DISPLAY_ORDER.length : i;
                      const orderB = j === -1 ? CATEGORY_DISPLAY_ORDER.length : j;
                      return orderA - orderB;
                    });
                  return visibleCategories.length > 0 ? (
                    visibleCategories.map((category) => (
                      <button
                        key={category.id}
                        className={s['marketplace-dropdown-item']}
                        onClick={() => handleCategoryClick(category.slug)}
                      >
                        {category.name}
                      </button>
                    ))
                  ) : (
                    <div className={s['marketplace-dropdown-empty']}>Nenhuma categoria encontrada</div>
                  );
                })()}
              </div>
            </div>
          )}
        </div>

        <div
          className={s['marketplace-nav-item-dropdown']}
          ref={brandsRef}
          onMouseEnter={() => handleDropdownEnter('brands', brandsRef)}
          onMouseLeave={handleDropdownLeave}
        >
          <button
            className={`${s['marketplace-nav-item']}${isMarcasActive ? ` ${s['active']}` : ''}`}
            aria-expanded={activeDropdown === 'brands'}
            onMouseEnter={handleDropdownPanelEnter}
          >
            Marcas
            <svg
              width="12"
              height="12"
              viewBox="0 0 12 12"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              className={`${s['dropdown-arrow']} ${activeDropdown === 'brands' ? s['open'] : ''}`}
            >
              <path d="M3 4.5L6 7.5L9 4.5" />
            </svg>
          </button>
          {activeDropdown === 'brands' && dropdownPosition && (
            <div
              className={`${s['marketplace-dropdown']} ${s['marketplace-dropdown-brands']}`}
              style={{
                position: 'fixed',
                top: `${dropdownPosition.top}px`,
                left: `${dropdownPosition.left}px`,
              }}
              onMouseEnter={handleDropdownPanelEnter}
              onMouseLeave={handleDropdownPanelLeave}
            >
              <div className={s['marketplace-dropdown-content']}>
                {brands.length > 0 ? (
                  brands.map((brand) => (
                    <button
                      key={brand.id}
                      className={s['marketplace-dropdown-item']}
                      onClick={() => handleMarcaClick(brand)}
                    >
                      {brand.brand_name}
                    </button>
                  ))
                ) : (
                  <div className={s['marketplace-dropdown-empty']}>Nenhuma marca encontrada</div>
                )}
              </div>
            </div>
          )}
        </div>

        <div
          className={s['marketplace-nav-item-dropdown']}
          ref={stylesRef}
          onMouseEnter={() => handleDropdownEnter('styles', stylesRef)}
          onMouseLeave={handleDropdownLeave}
        >
          <button
            className={`${s['marketplace-nav-item']}${isEstilosActive ? ` ${s['active']}` : ''}`}
            aria-expanded={activeDropdown === 'styles'}
            onMouseEnter={handleDropdownPanelEnter}
          >
            Estilos
            <svg
              width="12"
              height="12"
              viewBox="0 0 12 12"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              className={`${s['dropdown-arrow']} ${activeDropdown === 'styles' ? s['open'] : ''}`}
            >
              <path d="M3 4.5L6 7.5L9 4.5" />
            </svg>
          </button>
          {activeDropdown === 'styles' && dropdownPosition && (
            <div
              className={`${s['marketplace-dropdown']} ${s['marketplace-dropdown-brands']}`}
              style={{
                position: 'fixed',
                top: `${dropdownPosition.top}px`,
                left: `${dropdownPosition.left}px`,
              }}
              onMouseEnter={handleDropdownPanelEnter}
              onMouseLeave={handleDropdownPanelLeave}
            >
              <div className={s['marketplace-dropdown-content']}>
                {styleTags.length > 0 ? (
                  styleTags.map((tag) => (
                    <button
                      key={tag.id}
                      className={s['marketplace-dropdown-item']}
                      onClick={() => handleStyleClick(tag.value)}
                    >
                      {getStyleTagDisplayLabel(tag.label)}
                    </button>
                  ))
                ) : (
                  <div className={s['marketplace-dropdown-empty']}>Nenhum estilo encontrado</div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </nav>
  );
};

import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import { useSellerProducts } from '@hooks/product/useSellerProducts';
import type { ProductFilters } from '@hooks/product/useSellerProducts';
import { useSellerProfile } from '@hooks/seller/use-seller-profile';
import { useDiscounts } from '@hooks/discounts/useDiscounts';
import { formatCurrency, formatPercentage } from '@utils/formatters';
import { FiArrowLeft, FiEye, FiShoppingBag, FiHeart, FiShoppingCart, FiX, FiPlus, FiSearch } from 'react-icons/fi';
import { getColorHexByName, getColorDisplayName } from '@lib/colors';
import s from './MyProducts.module.css';

// Imports dos ícones
import VisitasIcon from '@assets/Icons/Dashboard/visitas.svg?url';
import PriceTagIcon from '@assets/Icons/Icones Principais/Price tag.svg?url';
import LupaIcon from '@assets/Icons/Icones Principais/Lupa.svg?url';
import CabideIcon from '@assets/Icons/Outros Icones/Cabide.svg?url';
import DimensoesPacoteIcon from '@assets/Icons/Cadastro de Produto/Dimensoes do pacote.svg?url';
import FecharIcon from '@assets/Icons/Icones Principais/Fechar.svg?url';
import PecaUnicaIcon from '@assets/Icons/Cadastro de Produto/Peca Unica.svg?url';
import UpcyclingIcon from '@assets/Icons/Cadastro de Produto/upcycling.svg?url';

// Gêneros - ENUM do banco de dados
const GENDERS = [
  { value: 'UNISEX', label: 'Unissex' },
  { value: 'FEMININO', label: 'Feminino' },
  { value: 'MASCULINO', label: 'Masculino' }
];

export const MyProducts: React.FC = () => {
  const navigate = useNavigate();
  
  const [filters, setFilters] = useState<ProductFilters>({
    status: 'ACTIVE',
    sortBy: 'name',
    sortOrder: 'desc'
  });
  const [searchTerm, setSearchTerm] = useState('');
  const [debouncedSearchTerm, setDebouncedSearchTerm] = useState('');
  const [selectedProducts, setSelectedProducts] = useState<string[]>([]);
  const [showDiscountModal, setShowDiscountModal] = useState(false);
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [selectedSubcategories, setSelectedSubcategories] = useState<string[]>([]);
  const [selectedGenders, setSelectedGenders] = useState<string[]>([]);
  const [showCategoryFilter, setShowCategoryFilter] = useState(false);
  const [showSubcategoryFilter, setShowSubcategoryFilter] = useState(false);
  const [showGenderFilter, setShowGenderFilter] = useState(false);
  const [showDuplicateModal, setShowDuplicateModal] = useState(false);
  const [productToDuplicate, setProductToDuplicate] = useState<any>(null);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [productToDelete, setProductToDelete] = useState<string | null>(null);
  const [shippingErrorProductId, setShippingErrorProductId] = useState<string | null>(null);

  const {
    products = [],
    stats,
    isLoading,
    error,
    refetch,
    toggleProductStatus,
    deleteProduct,
    prepareProductDuplication,
    prepareProductForEdit,
    isToggling,
    isDeleting,
    isDuplicating,
    isPreparingEdit
  } = useSellerProducts(filters);

  const { sellerProfile } = useSellerProfile();
  const canPublish = sellerProfile?.approval_status === 'approved';

  const {
    applyDiscount,
    removeDiscount,
    isApplyingDiscount,
    isRemovingDiscount
  } = useDiscounts();

  // Buscar categorias do banco
  const { data: allCategories = [] } = useQuery({
    queryKey: ['product-categories-all'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('product_categories')
        .select('id, name, slug, gender')
        .eq('is_active', true)
        .order('sort_order', { ascending: true });
      if (error) throw error;
      return data || [];
    },
    staleTime: 5 * 60 * 1000,
  });

  // Buscar subcategorias de múltiplas categorias
  const { data: allSubcategories = [] } = useQuery({
    queryKey: ['subcategories-multiple', selectedCategories],
    queryFn: async () => {
      if (selectedCategories.length === 0) return [];

      const { data, error } = await supabase
        .from('product_subcategories')
        .select('*')
        .in('category_id', selectedCategories)
        .eq('is_active', true)
        .order('sort_order', { ascending: true });

      if (error) {
        console.error('Erro ao carregar subcategorias:', error);
        throw error;
      }

      return data || [];
    },
    enabled: selectedCategories.length > 0,
    staleTime: 5 * 60 * 1000,
  });

  // Agrupar subcategorias por categoria
  const subcategoriesByCategory = React.useMemo(() => {
    if (selectedCategories.length === 0) return [];
    
    return selectedCategories.map(categoryId => {
      const category = allCategories.find(cat => cat.id === categoryId);
      const subcategories = allSubcategories.filter(sub => sub.category_id === categoryId);
      
      return {
        categoryId,
        categoryName: category?.name || 'Categoria',
        subcategories
      };
    }).filter(group => group.subcategories.length > 0); // Só mostrar categorias que têm subcategorias
  }, [selectedCategories, allCategories, allSubcategories]);

  // Fechar dropdowns ao clicar fora
  React.useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as HTMLElement;
      if (!target.closest('[data-filter-group]')) {
        setShowCategoryFilter(false);
        setShowSubcategoryFilter(false);
        setShowGenderFilter(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Atualizar filtros quando categorias, subcategorias ou gêneros mudarem
  useEffect(() => {
    setFilters(prev => ({
      ...prev,
      categoryIds: selectedCategories.length > 0 ? selectedCategories : undefined,
      subcategoryIds: selectedSubcategories.length > 0 ? selectedSubcategories : undefined,
      genders: selectedGenders.length > 0 ? selectedGenders : undefined,
    }));
  }, [selectedCategories, selectedSubcategories, selectedGenders]);

  // Debounce para o campo de busca - delay de 500ms
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearchTerm(searchTerm);
    }, 500); // 500ms de delay

    return () => {
      clearTimeout(timer);
    };
  }, [searchTerm]);

  // Atualizar filtros quando o termo de busca com debounce mudar
  useEffect(() => {
    setFilters(prev => ({
      ...prev,
      search: debouncedSearchTerm || undefined,
    }));
  }, [debouncedSearchTerm]);

  // Os produtos já vêm filtrados do hook, então não precisamos filtrar novamente
  const filteredProducts = products;

  const handleFilterChange = (newFilters: Partial<ProductFilters>) => {
    setFilters(prev => ({ ...prev, ...newFilters }));
  };

  const handleSearch = (term: string) => {
    setSearchTerm(term);
    // A atualização dos filtros será feita pelo useEffect com debounce
  };

  const handleSelectProduct = (productId: string) => {
    setSelectedProducts(prev =>
      prev.includes(productId)
        ? prev.filter(id => id !== productId)
        : [...prev, productId]
    );
  };

  const handleSelectAll = () => {
    if (selectedProducts.length === filteredProducts.length) {
      setSelectedProducts([]);
    } else {
      setSelectedProducts(filteredProducts.map(p => p.id));
    }
  };

  const handleToggleStatus = async (productId: string, currentStatus: string) => {
    // Alternar entre ACTIVE e INACTIVE (DISCONTINUED no banco). ARCHIVED pode ser restaurado para ACTIVE.
    if (currentStatus !== 'ACTIVE' && currentStatus !== 'INACTIVE' && currentStatus !== 'DISCONTINUED' && currentStatus !== 'ARCHIVED') {
      return;
    }
    // Seller não aprovado: bloqueia transições que tornam produto público (RLS já bloqueia,
    // mas evita request inútil e erro confuso na UI).
    const wouldGoActive = currentStatus !== 'ACTIVE';
    if (wouldGoActive && !canPublish) {
      return;
    }
    try {
      // Produto arquivado: restaurar diretamente para ACTIVE (sem verificar shipping)
      if (currentStatus === 'ARCHIVED') {
        setShippingErrorProductId(null);
        await toggleProductStatus({ productId, status: 'ACTIVE' });
        return;
      }

      const newStatus = currentStatus === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';

      if (newStatus === 'ACTIVE') {
        const { data: prod } = await supabase
          .from('products')
          .select('weight, package_length, package_width, package_height')
          .eq('id', productId)
          .single();

        const hasShipping =
          prod &&
          prod.weight > 0 &&
          prod.package_length > 0 &&
          prod.package_width > 0 &&
          prod.package_height > 0;

        if (!hasShipping) {
          setShippingErrorProductId(productId);
          return;
        }
      }

      setShippingErrorProductId(null);
      await toggleProductStatus({ productId, status: newStatus });
    } catch (error) {
      console.error('Erro ao alterar status:', error);
    }
  };

  const handleDeleteProduct = (productId: string) => {
    setProductToDelete(productId);
    setShowDeleteModal(true);
  };

  const confirmDeleteProduct = async () => {
    if (!productToDelete) return;
    
    try {
      await deleteProduct(productToDelete);
      setShowDeleteModal(false);
      setProductToDelete(null);
    } catch (error) {
      console.error('Erro ao deletar produto:', error);
    }
  };

  const handleEditProduct = async (productId: string) => {
    console.log('🔵 MyProducts: handleEditProduct chamado com productId:', productId);
    console.log('🔵 MyProducts: prepareProductForEdit é:', typeof prepareProductForEdit, prepareProductForEdit);
    
    try {
      console.log('🔵 MyProducts: Chamando prepareProductForEdit...');
      const result = await prepareProductForEdit({ productId });
      console.log('🔵 MyProducts: prepareProductForEdit retornou:', result);
      
      // Redirecionar para página de edição (URL com ID mantém modo edição mesmo após refresh)
      navigate(`/vendedor/produtos/editar/${productId}`);
    } catch (error) {
      console.error('❌ MyProducts: Erro ao preparar produto para edição:', error);
      alert('Erro ao carregar produto para edição. Tente novamente.');
    }
  };

  const handleApplyDiscount = async (discountData: any) => {
    try {
      await applyDiscount({
        ...discountData,
        products: selectedProducts
      });
      setSelectedProducts([]);
      setShowDiscountModal(false);
    } catch (error) {
      console.error('Erro ao aplicar desconto:', error);
    }
  };

  const handleRemoveDiscount = async (productIds: string[]) => {
    try {
      await removeDiscount(productIds);
      setSelectedProducts([]);
    } catch (error) {
      console.error('Erro ao remover desconto:', error);
    }
  };

  const toggleCategory = (category: string) => {
    setSelectedCategories(prev => {
      const isRemoving = prev.includes(category);
      const newCategories = isRemoving
        ? prev.filter(c => c !== category)
        : [...prev, category];
      
      // Se estiver removendo a categoria, também remover todas as subcategorias dessa categoria
      if (isRemoving) {
        const subcategoriesToRemove = allSubcategories
          .filter(sub => sub.category_id === category)
          .map(sub => sub.id);
        
        if (subcategoriesToRemove.length > 0) {
          setSelectedSubcategories(prevSubs =>
            prevSubs.filter(subId => !subcategoriesToRemove.includes(subId))
          );
        }
      }
      
      return newCategories;
    });
  };

  const toggleSubcategory = (subcategory: string) => {
    setSelectedSubcategories(prev =>
      prev.includes(subcategory)
        ? prev.filter(s => s !== subcategory)
        : [...prev, subcategory]
    );
  };

  const toggleGender = (gender: string) => {
    setSelectedGenders(prev =>
      prev.includes(gender)
        ? prev.filter(g => g !== gender)
        : [...prev, gender]
    );
  };

  const openCategoryFilter = () => {
    setShowSubcategoryFilter(false);
    setShowGenderFilter(false);
    setShowCategoryFilter(prev => !prev);
  };

  const openSubcategoryFilter = () => {
    setShowCategoryFilter(false);
    setShowGenderFilter(false);
    setShowSubcategoryFilter(prev => !prev);
  };

  const openGenderFilter = () => {
    setShowCategoryFilter(false);
    setShowSubcategoryFilter(false);
    setShowGenderFilter(prev => !prev);
  };

  if (isLoading) {
    return (
      <div className={s['my-products-loading']} style={{ 
      padding: '4rem 2rem', 
      textAlign: 'center', 
      minHeight: '100vh',
      backgroundColor: '#f5f5f5',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center'
    }}>
        <div className="loading-spinner" style={{
          width: '50px',
          height: '50px',
          border: '4px solid #f3f3f3',
          borderTop: '4px solid #e6a57e',
          borderRadius: '50%',
          animation: 'spin 1s linear infinite',
          marginBottom: '1rem'
        }}></div>
        <h2 style={{ color: '#1a1a1a', marginTop: '1rem' }}>Carregando seus produtos...</h2>
        <style>{`
          @keyframes spin {
            0% { transform: rotate(0deg); }
            100% { transform: rotate(360deg); }
          }
        `}</style>
      </div>
    );
  }

  if (error) {
    return (
      <div className={s['my-products-error']} style={{ padding: '2rem', textAlign: 'center' }}>
        <h2>Erro ao carregar produtos</h2>
        <p>{error?.message || 'Erro desconhecido'}</p>
        <button onClick={() => refetch?.()} className="btn-primary">
          Tentar novamente
        </button>
      </div>
    );
  }

  return (
    <div className={s['my-products']}>
      {/* Header */}
      <div className={s['my-products-header']}>
        <button 
          className="btn-back"
          onClick={() => navigate('/vendedor')}
        >
          <FiArrowLeft /> Voltar
        </button>
        <div className="header-content">
          <div className="header-title-group">
            <h1>Meus Produtos</h1>
          </div>
        </div>
        <div className="header-actions">
          <button
            className={s['btn-new-product']}
            onClick={() => {
              navigate('/vendedor/produtos/novo');
            }}
          >
            <FiPlus /> Novo Produto
          </button>
        </div>
      </div>

      {/* Stats Cards */}
      {stats && (
        <div className={s['stats-grid']}>
          <div className={s['stat-card']}>
            <div className={s['stat-icon']}>
              <img src={DimensoesPacoteIcon} alt="Produtos" style={{ width: '100%', height: '100%' }} />
            </div>
            <div className={s['stat-content']}>
              <h3><span className={s['stat-label-full']}>Total de Produtos</span><span className={s['stat-label-short']}>Produtos</span></h3>
              <p className={s['stat-value']}>{stats.totalProducts}</p>
            </div>
          </div>

          <div className={s['stat-card']}>
            <div className={s['stat-icon']}>
              <img src={PriceTagIcon} alt="Descontos" style={{ width: '100%', height: '100%' }} />
            </div>
            <div className={s['stat-content']}>
              <h3>Descontos</h3>
              <p className={s['stat-value']}>{stats.productsWithDiscount}</p>
            </div>
          </div>

          <div className={s['stat-card']}>
            <div className={s['stat-icon']}>
              <img src={VisitasIcon} alt="Visualizações" style={{ width: '100%', height: '100%' }} />
            </div>
            <div className={s['stat-content']}>
              <h3><span className={s['stat-label-full']}>Visualizações</span><span className={s['stat-label-short']}>Visitas</span></h3>
              <p className={s['stat-value']}>{stats.totalViews}</p>
            </div>
          </div>

          <div className={s['stat-card']}>
            <div className={s['stat-icon']}>
              <FiHeart size={28} style={{ color: '#e6a57e' }} />
            </div>
            <div className={s['stat-content']}>
              <h3>Favoritos</h3>
              <p className={s['stat-value']}>{stats.totalFavorites}</p>
            </div>
          </div>

          <div className={s['stat-card']}>
            <div className={s['stat-icon']}>
              <FiShoppingBag size={28} style={{ color: '#e6a57e' }} />
            </div>
            <div className={s['stat-content']}>
              <h3>Vendas</h3>
              <p className={s['stat-value']}>{stats.totalSales}</p>
            </div>
          </div>

          <div className={s['stat-card']}>
            <div className={s['stat-icon']}>
              <FiShoppingCart size={28} style={{ color: '#e6a57e' }} />
            </div>
            <div className={s['stat-content']}>
              <h3><span className={s['stat-label-full']}>Adições ao Carrinho</span><span className={s['stat-label-short']}>Carrinhos</span></h3>
              <p className={s['stat-value']}>{stats.totalCartAdditions}</p>
            </div>
          </div>
        </div>
      )}

      {/* Filters and Search - cada coluna: rótulo em cima, controle embaixo */}
      <div className={s['filters-section']}>
        <div className={s['filters-grid']}>
          {/* Coluna 1: Buscar */}
          <div className={s['filter-cell']}>
            <div className={`${s['filter-group']} ${s['search-filter-group']}`} data-filter-group>
              <div className={s['search-input-container']}>
                <img src={LupaIcon} alt="" className={s['search-icon']} />
                <input
                  type="text"
                  placeholder="Buscar produtos..."
                  value={searchTerm}
                  onChange={(e) => handleSearch(e.target.value)}
                  className={s['search-input']}
                />
              </div>
            </div>
          </div>
          {/* Coluna 2: Status */}
          <div className={s['filter-cell']}>
            <label className={s['filter-label']}>Status</label>
            <div className={s['filter-group']} data-filter-group>
              <select
              value={filters.status || ''}
              onChange={(e) => handleFilterChange({ status: e.target.value as any })}
              onFocus={() => {
                setShowCategoryFilter(false);
                setShowSubcategoryFilter(false);
                setShowGenderFilter(false);
              }}
              className={s['filter-select']}
            >
              <option value="">Todos</option>
              <option value="ACTIVE">Ativos</option>
              <option value="INACTIVE">Inativos</option>
              <option value="DRAFT">Rascunho</option>
              <option value="ARCHIVED">Arquivados</option>
              <option value="SOLD_OUT">Esgotados</option>
            </select>
            </div>
          </div>
          {/* Coluna 3: Gênero */}
          <div className={s['filter-cell']}>
            <label className={s['filter-label']}>Gênero</label>
            <div className={s['filter-group']} data-filter-group style={{ position: 'relative' }}>
              <button
              className={s['filter-select']}
              onClick={(e) => {
                e.stopPropagation();
                openGenderFilter();
              }}
              style={{ cursor: 'pointer', textAlign: 'left', display: 'flex', justifyContent: 'space-between', alignItems: 'center', position: 'relative' }}
            >
              <span>{selectedGenders.length > 0 ? `${selectedGenders.length} selecionado(s)` : 'Todos'}</span>
              <svg style={{ position: 'absolute', right: '0.75rem', pointerEvents: 'none' }} width="12" height="12" viewBox="0 0 12 12" fill="none">
                <path d="M2 4L6 8L10 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </button>
            {showGenderFilter && (
              <div className={s['multi-select-dropdown']} style={{ position: 'absolute', top: '100%', left: 0, zIndex: 1000, background: '#fff', border: '1px solid #d1d5db', borderRadius: '6px', marginTop: '4px', minWidth: '200px', maxHeight: '300px', overflowY: 'auto', boxShadow: '0 4px 6px rgba(0,0,0,0.1)' }}>
                {GENDERS.map(gender => (
                  <label key={gender.value} style={{ display: 'flex', alignItems: 'center', padding: '8px 12px', cursor: 'pointer', transition: 'background 0.2s' }} onMouseEnter={(e) => e.currentTarget.style.background = '#f9fafb'} onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}>
                    <input
                      type="checkbox"
                      checked={selectedGenders.includes(gender.value)}
                      onChange={() => toggleGender(gender.value)}
                      style={{ marginRight: '8px' }}
                    />
                    <span style={{ fontSize: '14px' }}>{gender.label}</span>
                  </label>
                ))}
              </div>
            )}
            </div>
          </div>
          {/* Coluna 4: Categoria */}
          <div className={s['filter-cell']}>
            <label className={s['filter-label']}>Categoria</label>
            <div className={s['filter-group']} data-filter-group style={{ position: 'relative' }}>
              <button
              className={s['filter-select']}
              onClick={(e) => {
                e.stopPropagation();
                openCategoryFilter();
              }}
              style={{ cursor: 'pointer', textAlign: 'left', display: 'flex', justifyContent: 'space-between', alignItems: 'center', position: 'relative' }}
            >
              <span>{selectedCategories.length > 0 ? `${selectedCategories.length} selecionada(s)` : 'Todas'}</span>
              <svg style={{ position: 'absolute', right: '0.75rem', pointerEvents: 'none' }} width="12" height="12" viewBox="0 0 12 12" fill="none">
                <path d="M2 4L6 8L10 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </button>
            {showCategoryFilter && (
              <div className={s['multi-select-dropdown']} style={{ position: 'absolute', top: '100%', left: 0, zIndex: 1000, background: '#fff', border: '1px solid #d1d5db', borderRadius: '6px', marginTop: '4px', minWidth: '200px', maxHeight: '300px', overflowY: 'auto', boxShadow: '0 4px 6px rgba(0,0,0,0.1)' }}>
                {allCategories.map(category => (
                  <label key={category.id} style={{ display: 'flex', alignItems: 'center', padding: '8px 12px', cursor: 'pointer', transition: 'background 0.2s' }} onMouseEnter={(e) => e.currentTarget.style.background = '#f9fafb'} onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}>
                    <input
                      type="checkbox"
                      checked={selectedCategories.includes(category.id)}
                      onChange={() => toggleCategory(category.id)}
                      style={{ marginRight: '8px' }}
                    />
                    <span style={{ fontSize: '14px' }}>{category.name}</span>
                  </label>
                ))}
              </div>
            )}
            </div>
          </div>
          {/* Coluna 5: Subcategoria */}
          <div className={s['filter-cell']}>
            <label className={s['filter-label']}>Subcategoria</label>
            <div className={s['filter-group']} data-filter-group style={{ position: 'relative' }}>
              <button
              className={s['filter-select']}
              onClick={(e) => {
                e.stopPropagation();
                openSubcategoryFilter();
              }}
              style={{ cursor: 'pointer', textAlign: 'left', display: 'flex', justifyContent: 'space-between', alignItems: 'center', position: 'relative' }}
            >
              <span>{selectedSubcategories.length > 0 ? `${selectedSubcategories.length} selecionada(s)` : 'Todas'}</span>
              <svg style={{ position: 'absolute', right: '0.75rem', pointerEvents: 'none' }} width="12" height="12" viewBox="0 0 12 12" fill="none">
                <path d="M2 4L6 8L10 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </button>
            {showSubcategoryFilter && (
              <div className={s['multi-select-dropdown']} style={{ position: 'absolute', top: '100%', left: 0, zIndex: 1000, background: '#fff', border: '1px solid #d1d5db', borderRadius: '6px', marginTop: '4px', minWidth: '250px', maxHeight: '400px', overflowY: 'auto', boxShadow: '0 4px 6px rgba(0,0,0,0.1)' }}>
                {subcategoriesByCategory.length > 0 ? (
                  subcategoriesByCategory.map((group, groupIndex) => (
                    <div key={group.categoryId}>
                      {/* Header da Categoria */}
                      <div style={{ 
                        padding: '8px 12px', 
                        background: '#f9fafb', 
                        borderTop: groupIndex > 0 ? '1px solid #e5e7eb' : 'none',
                        position: 'sticky',
                        top: 0,
                        zIndex: 1
                      }}>
                        <span style={{ fontSize: '13px', fontWeight: 600, color: '#6b7280', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                          {group.categoryName}
                        </span>
                      </div>
                      
                      {/* Subcategorias */}
                      {group.subcategories.map(subcategory => (
                        <label 
                          key={subcategory.id} 
                          style={{ 
                            display: 'flex', 
                            alignItems: 'center', 
                            padding: '8px 12px 8px 24px', 
                            cursor: 'pointer', 
                            transition: 'background 0.2s' 
                          }} 
                          onMouseEnter={(e) => e.currentTarget.style.background = '#f9fafb'} 
                          onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
                        >
                          <input
                            type="checkbox"
                            checked={selectedSubcategories.includes(subcategory.id)}
                            onChange={() => toggleSubcategory(subcategory.id)}
                            style={{ marginRight: '8px' }}
                          />
                          <span style={{ fontSize: '14px', color: '#374151' }}>{subcategory.name}</span>
                        </label>
                      ))}
                    </div>
                  ))
                ) : (
                  <div style={{ padding: '16px', textAlign: 'center', color: '#9ca3af', fontSize: '14px' }}>
                    {selectedCategories.length === 0 
                      ? 'Selecione uma categoria primeiro' 
                      : 'Nenhuma subcategoria disponível'}
                  </div>
                )}
              </div>
            )}
            </div>
          </div>
          {/* Coluna 6: Ordenar por */}
          <div className={s['filter-cell']}>
            <label className={s['filter-label']}>Ordenar por</label>
            <div className={s['filter-group']} data-filter-group>
              <select
              value={filters.sortBy || 'name'}
              onChange={(e) => handleFilterChange({ sortBy: e.target.value as any })}
              onFocus={() => {
                setShowCategoryFilter(false);
                setShowSubcategoryFilter(false);
                setShowGenderFilter(false);
              }}
              className={s['filter-select']}
            >
              <option value="name">Nome</option>
              <option value="created_at">Data de criação</option>
              <option value="price">Preço</option>
              <option value="sales_count">Vendas</option>
              <option value="views_count">Visualizações</option>
            </select>
            </div>
          </div>
          {/* Coluna 7: Ordem */}
          <div className={s['filter-cell']}>
            <label className={s['filter-label']}>Ordem</label>
            <div className={s['filter-group']} data-filter-group>
              <select
              value={filters.sortOrder || 'desc'}
              onChange={(e) => handleFilterChange({ sortOrder: e.target.value as any })}
              onFocus={() => {
                setShowCategoryFilter(false);
                setShowSubcategoryFilter(false);
                setShowGenderFilter(false);
              }}
              className={s['filter-select']}
            >
              <option value="desc">Decrescente</option>
              <option value="asc">Crescente</option>
            </select>
            </div>
          </div>
        </div>
      </div>

      {/* Products Section with Integrated Actions */}
      <div className={s['products-section']} style={{ paddingTop: 0 }}>
        <div className={s['products-header']}>
          <div className={s['products-header-left']}>
            <h3>Produtos ({filteredProducts.length})</h3>
            {filteredProducts.length > 0 && (
              <label className={s['select-all']}>
                <input
                  type="checkbox"
                  checked={selectedProducts.length === filteredProducts.length && filteredProducts.length > 0}
                  onChange={handleSelectAll}
                />
                Selecionar todos
              </label>
            )}
          </div>
          
          <div className={s['products-header-right']}>
            {selectedProducts.length > 0 && (
              <div className={s['selection-info']}>
                <span>{selectedProducts.length} produto(s) selecionado(s)</span>
              </div>
            )}
            <div className={s['products-actions']}>
              <button
                className="btn-secondary"
                onClick={() => setShowDiscountModal(true)}
                disabled={isApplyingDiscount || selectedProducts.length === 0}
                title={selectedProducts.length === 0 ? 'Selecione produtos para aplicar desconto' : ''}
              >
                {isApplyingDiscount ? 'Aplicando...' : 'Aplicar Desconto'}
              </button>
              <button
                className="btn-danger"
                onClick={() => handleRemoveDiscount(selectedProducts)}
                disabled={isRemovingDiscount || selectedProducts.length === 0}
                title={selectedProducts.length === 0 ? 'Selecione produtos para remover desconto' : ''}
              >
                {isRemovingDiscount ? 'Removendo...' : 'Remover Desconto'}
              </button>
              {selectedProducts.length > 0 && (
                <button
                  className="btn-outline"
                  onClick={() => setSelectedProducts([])}
                >
                  Cancelar
                </button>
              )}
            </div>
          </div>
        </div>

        {filteredProducts.length === 0 ? (
          <div className={s['products-empty']}>
            <div className={s['products-empty-icon']}>
              <img src={CabideIcon} alt="" className={s['products-empty-cabide']} />
            </div>
            <h3 className={s['products-empty-title']}>
              {searchTerm || filters.status !== 'ACTIVE'
                ? 'Nenhum produto encontrado'
                : 'Sua vitrine está vazia'}
            </h3>
            <p className={s['products-empty-desc']}>
              {searchTerm || filters.status !== 'ACTIVE'
                ? 'Nenhum produto corresponde aos filtros selecionados. Tente ajustar a busca ou os filtros.'
                : 'Cadastre seu primeiro produto e comece a vender na Modify.'}
            </p>
            {searchTerm || filters.status !== 'ACTIVE' ? (
              <button
                className={s['products-empty-btn-secondary']}
                onClick={() => { setSearchTerm(''); setFilters(prev => ({ ...prev, status: 'ACTIVE' })); }}
                type="button"
              >
                <FiSearch /> Limpar filtros
              </button>
            ) : (
              <button
                className={s['products-empty-btn']}
                onClick={() => navigate('/vendedor/produtos/novo')}
                type="button"
              >
                <FiPlus /> Criar primeiro produto
              </button>
            )}
          </div>
        ) : (
          <div className={s['products-grid']}>
            {filteredProducts.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                isSelected={selectedProducts.includes(product.id)}
                onSelect={() => handleSelectProduct(product.id)}
                onToggleStatus={() => handleToggleStatus(product.id, product.status)}
                onDelete={() => handleDeleteProduct(product.id)}
                onDuplicate={() => {
                  setProductToDuplicate(product);
                  setShowDuplicateModal(true);
                }}
                onEdit={() => handleEditProduct(product.id)}
                onRemoveDiscount={() => handleRemoveDiscount([product.id])}
                isToggling={isToggling}
                isDeleting={isDeleting}
                isPreparingEdit={isPreparingEdit}
                shippingError={shippingErrorProductId === product.id
                  ? 'Preencha as dimensões e peso do pacote antes de publicar.'
                  : undefined}
                canActivate={canPublish}
              />
            ))}
          </div>
        )}
      </div>

      {/* Discount Modal */}
      {showDiscountModal && (
        <DiscountModal
          selectedProducts={selectedProducts}
          minProductPrice={Math.min(
            ...filteredProducts
              .filter(p => selectedProducts.includes(p.id))
              .map(p => p.price)
          )}
          onApply={handleApplyDiscount}
          onClose={() => setShowDiscountModal(false)}
          isApplying={isApplyingDiscount}
        />
      )}

      {/* Duplicate Product Modal */}
      {showDuplicateModal && productToDuplicate && (
        <DuplicateProductModal
          product={productToDuplicate}
          onDuplicate={async (newName, copyImages, newPrice, copyStock) => {
            try {
              await prepareProductDuplication({
                productId: productToDuplicate.id,
                newName,
                copyImages,
                copyStock,
                newPrice,
              });
              setShowDuplicateModal(false);
              setProductToDuplicate(null);
              // Redirecionar para página de criação
              navigate('/vendedor/produtos/novo');
            } catch (error) {
              console.error('Erro ao preparar duplicação:', error);
              alert('Erro ao preparar duplicação. Tente novamente.');
            }
          }}
          onClose={() => {
            setShowDuplicateModal(false);
            setProductToDuplicate(null);
          }}
          isDuplicating={isDuplicating}
        />
      )}

      {/* Delete Confirmation Modal */}
      {showDeleteModal && (
        <DeleteConfirmModal
          onConfirm={confirmDeleteProduct}
          onClose={() => {
            setShowDeleteModal(false);
            setProductToDelete(null);
          }}
          isDeleting={isDeleting}
        />
      )}
    </div>
  );
};

// Componente ProductCard
interface ProductCardProps {
  product: any;
  isSelected: boolean;
  onSelect: () => void;
  onToggleStatus: () => void;
  onDelete: () => void;
  onDuplicate: () => void;
  onEdit: () => void;
  onRemoveDiscount: () => void;
  isToggling: boolean;
  isDeleting: boolean;
  isPreparingEdit: boolean;
  shippingError?: string;
  canActivate: boolean;
}

const ProductCard: React.FC<ProductCardProps> = ({
  product,
  isSelected,
  onSelect,
  onToggleStatus,
  onDelete,
  onDuplicate,
  onEdit,
  onRemoveDiscount,
  isToggling,
  isDeleting,
  isPreparingEdit,
  shippingError,
  canActivate
}) => {
  // Função helper para processar cores do produto
  const getProductColors = () => {
    const colorsMap = new Map<string, { name: string; hex: string }>();
    
    // Primeiro, tentar extrair cores únicas do inventory (mais confiável)
    if (product.inventory && Array.isArray(product.inventory)) {
      product.inventory.forEach((inv: any) => {
        // Verificar se tem color_name ou IDs de cores
        const hasColorName = inv.color_name && inv.color_name.trim();
        const hasStandardColor = inv.standard_color_id && inv.standard_colors;
        const hasCustomColor = inv.seller_custom_color_id && inv.seller_custom_colors;
        
        if (hasColorName || hasStandardColor || hasCustomColor) {
          let colorName = '';
          let hex = '#808080'; // Fallback padrão
          
          // Prioridade 1: standard_colors com hex_code
          // Supabase pode retornar como objeto ou array
          if (hasStandardColor && inv.standard_colors) {
            const standardColor = Array.isArray(inv.standard_colors) 
              ? inv.standard_colors[0] 
              : inv.standard_colors;
            
            if (standardColor) {
              colorName = standardColor.name || inv.color_name || 'Cor';
              hex = standardColor.hex_code || getColorHexByName(colorName);
            }
          }
          // Prioridade 2: seller_custom_colors com hex_code
          else if (hasCustomColor && inv.seller_custom_colors) {
            const customColor = Array.isArray(inv.seller_custom_colors) 
              ? inv.seller_custom_colors[0] 
              : inv.seller_custom_colors;
            
            if (customColor) {
              colorName = customColor.name || inv.color_name || 'Cor';
              hex = customColor.hex_code || getColorHexByName(colorName);
            }
          }
          // Prioridade 3: usar color_name diretamente
          else if (hasColorName) {
            colorName = inv.color_name.trim();
            hex = getColorHexByName(colorName);
          }
          
          if (colorName && !colorsMap.has(colorName)) {
            colorsMap.set(colorName, { name: colorName, hex });
          }
        }
      });
    }
    
    // Se já encontrou cores no inventory, retornar elas
    if (colorsMap.size > 0) {
      return Array.from(colorsMap.values());
    }
    
    // Caso contrário, tentar usar color_data
    if (!product.color_data) return [];
    
    let colorData = product.color_data;
    
    // Se color_data é uma string JSON, fazer parse
    if (typeof colorData === 'string') {
      try {
        colorData = JSON.parse(colorData);
      } catch (e) {
        console.warn('Erro ao parsear color_data:', e);
        return [];
      }
    }
    
    // Se não é array, retornar vazio
    if (!Array.isArray(colorData)) return [];
    
    // Processar cores - pode ser array de IDs ou nomes
    colorData.forEach((color: any) => {
      // Se é um objeto com nome e hex
      if (typeof color === 'object' && color.name) {
        const colorName = color.name.trim();
        if (!colorName) return;
        
        if (!colorsMap.has(colorName)) {
          colorsMap.set(colorName, {
            name: colorName,
            hex: color.hex || getColorHexByName(colorName)
          });
        }
        return;
      }
      
      // Se é uma string (nome da cor ou ID)
      if (typeof color === 'string') {
        const colorName = color.trim();
        if (!colorName) return;
        
        // Tentar buscar do inventory se disponível
        const inventoryColor = product.inventory?.find((inv: any) => 
          inv.color_name === colorName || 
          inv.standard_color_id === colorName || 
          inv.seller_custom_color_id === colorName
        );
        
        if (inventoryColor) {
          const standardColor = Array.isArray(inventoryColor.standard_colors) 
            ? inventoryColor.standard_colors[0] 
            : inventoryColor.standard_colors;
          const customColor = Array.isArray(inventoryColor.seller_custom_colors) 
            ? inventoryColor.seller_custom_colors[0] 
            : inventoryColor.seller_custom_colors;
          
          const foundColorName = inventoryColor.color_name?.trim() || 
                                 standardColor?.name ||
                                 customColor?.name ||
                                 colorName;
          const foundHex = standardColor?.hex_code || 
                          customColor?.hex_code ||
                          getColorHexByName(foundColorName);
          if (!colorsMap.has(foundColorName)) {
            colorsMap.set(foundColorName, { name: foundColorName, hex: foundHex });
          }
        } else {
          // Se não encontrou no inventory, tratar como nome da cor
          if (!colorsMap.has(colorName)) {
            colorsMap.set(colorName, {
              name: colorName,
              hex: getColorHexByName(colorName)
            });
          }
        }
      }
    });
    
    return Array.from(colorsMap.values());
  };

  const productColors = getProductColors();
  
  // Debug temporário para verificar se as cores estão sendo encontradas
  if (productColors.length > 0) {
    console.log('🎨 Cores encontradas para produto:', product.name, {
      cores: productColors,
      inventory: product.inventory?.length || 0,
      temInventory: !!product.inventory,
      sampleInventory: product.inventory?.[0]
    });
  }
  
  // Debug temporário para verificar se as cores estão sendo encontradas
  if (productColors.length > 0) {
    console.log('🎨 Cores encontradas para produto:', product.name, {
      cores: productColors,
      inventory: product.inventory?.length || 0,
      temInventory: !!product.inventory
    });
  }

  return (
    <div className={`${s['product-card']}${isSelected ? ` ${s.selected}` : ''}`}>
      <div className={s['product-checkbox']}>
        <input
          type="checkbox"
          checked={isSelected}
          onChange={onSelect}
        />
      </div>

      {/* Wrapper: Imagem ao lado de preços+badge em coluna */}
      <div className={s['product-image-wrapper']}>
        <div className={s['product-image']}>
          {product.images && product.images.length > 0 ? (
            <img
              src={product.images.find((img: any) => img.is_primary)?.image || product.images[0].image}
              alt={product.images.find((img: any) => img.is_primary)?.alt_text || product.images[0].alt_text || product.name}
            />
          ) : (
            <div className={s['no-image']} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <img src={CabideIcon} alt="" style={{ width: '48px', height: '48px', opacity: 0.3 }} />
            </div>
          )}
        </div>
        
        {/* Coluna com preços e badge */}
        <div className={s['product-price-badge-column']}>
          <div className={s['product-pricing']}>
            {product.hasDiscount ? (
              <>
                <div className={s['product-pricing-discount']}>
                  <span className="sale-price">{formatCurrency(product.currentPrice)}</span>
                  <span className="original-price">{formatCurrency(product.originalPrice)}</span>
                </div>
                <button 
                  className={s['remove-discount-icon']}
                  onClick={(e) => {
                    e.stopPropagation();
                    onRemoveDiscount();
                  }}
                  title="Remover desconto"
                >
                  <FiX size={20} />
                </button>
              </>
            ) : (
              <span className="regular-price">{formatCurrency(product.price)}</span>
            )}
          </div>
          
          {product.hasDiscount && product.discount_valid_until && (
            <div className={s['discount-validity']}>
              <span className={s['discount-validity-text']}>
                Válido até {new Date(product.discount_valid_until).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' })}
              </span>
            </div>
          )}
          
          {product.hasDiscount && (
            <div className={s['discount-badge-wrapper']}>
              <span className={s['discount-badge']}>
                -{formatPercentage(product.discountPercentage || 0)}
              </span>
            </div>
          )}
        </div>
      </div>

      <div className={s['product-info']}>
        <h4 className={s['product-name']}>{product.name}</h4>
        <p className={s['product-description']}>{product.description}</p>

        {/* Opções de cor: swatches em linha (igual ao marketplace) */}
        {productColors.length > 0 && (
          <div className={s['product-color-options']} aria-label="Opções de cor">
            {productColors.map((color: any, index: number) => (
              <span
                key={`${color.name}-${index}`}
                className={`${s['product-color-swatch']}${index === 0 ? ` ${s.selected}` : ''}`}
                style={{ backgroundColor: color.hex }}
                title={getColorDisplayName(color.name)}
                aria-label={`Cor ${getColorDisplayName(color.name)}`}
              />
            ))}
          </div>
        )}

        {/* Ordem: Métricas, depois badges de status */}
        <div className={s['product-stats']}>
          {/* Grid 2x2 com todas as métricas */}
          <div className={s['product-stats-metrics-grid']}>
            <span className={s['views-count']}>
              <FiEye size={14} />
              {product.viewsThisMonth} visualizações
            </span>
            <span className={s['sales-count']}>
              <FiShoppingBag size={14} />
              {product.salesThisMonth} vendas
            </span>
            <span className={s['favorites-count']}>
              <FiHeart size={14} />
              {product.totalFavorites || 0} favoritos
            </span>
            <span className={s['cart-additions-count']}>
              <FiShoppingCart size={14} />
              {product.cartAdditionsThisMonth || 0} carrinhos
            </span>
          </div>
          
          {/* Exclusividade (mantém na mesma estrutura) */}
          {(product.exclusivityType === 'unique_piece' || product.exclusivityType === 'upcycling') && (
            <div className={s['product-stats-row-exclusivity']}>
              {product.exclusivityType === 'unique_piece' && (
                <span className={s['exclusivity-info']}>
                  <img src={PecaUnicaIcon} alt="Peça única" />
                  Peça única
                </span>
              )}
              {product.exclusivityType === 'upcycling' && (
                <span className={s['exclusivity-info']}>
                  <img src={UpcyclingIcon} alt="Upcycling" />
                  Upcycling
                </span>
              )}
            </div>
          )}
          
          {/* Segunda fileira: Badges (status primeiro, depois estoque, depois qualidade) */}
          <div className={s['product-stats-row-status']}>
            <span className={`status-badge ${product.status === 'ACTIVE' ? s['status-active'] : product.status === 'DRAFT' ? s['status-draft'] : product.status === 'DISCONTINUED' ? s['status-discontinued'] : product.status === 'ARCHIVED' ? s['status-archived'] : product.status === 'SOLD_OUT' ? s['status-sold_out'] : ''}`}>
              {product.status === 'ACTIVE' ? 'Ativo' :
               product.status === 'DISCONTINUED' ? 'Inativo' :
               product.status === 'DRAFT' ? 'Rascunho' :
               product.status === 'ARCHIVED' ? 'Arquivado' :
               product.status === 'SOLD_OUT' ? 'Esgotado' : product.status}
            </span>
            <span className={`${s['stock-status']} ${product.stockStatus === 'out_of_stock' ? s['out_of_stock'] : product.stockStatus === 'low_stock' ? s['low_stock'] : s['in_stock']}`}>
              {product.stockStatus === 'out_of_stock' ? (
                'Sem estoque'
              ) : product.stockStatus === 'low_stock' ? (
                'Estoque baixo'
              ) : (
                'Em estoque'
              )}
            </span>
            {/* Badge de qualidade ocultada */}
          </div>
        </div>
      </div>

      <div className={s['product-actions']}>
        <button
          className="btn-sm btn-outline"
          onClick={(e) => {
            console.log('🔵 ProductCard: Botão Editar clicado, chamando onEdit');
            e.preventDefault();
            e.stopPropagation();
            onEdit();
          }}
          disabled={isPreparingEdit}
          style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}
        >
          {isPreparingEdit ? 'Carregando...' : 'Editar'}
        </button>
        <button
          className="btn-sm btn-outline"
          onClick={onDuplicate}
          style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}
        >
          Duplicar
        </button>
        {(product.status === 'ACTIVE' || product.status === 'INACTIVE' || product.status === 'DISCONTINUED' || product.status === 'ARCHIVED') && (() => {
          const wouldGoActive = product.status !== 'ACTIVE';
          const disabled = isToggling || (wouldGoActive && !canActivate);
          const title = wouldGoActive && !canActivate ? 'Aguardando aprovação da loja' : undefined;
          return (
            <button
              className="btn-sm btn-outline"
              onClick={onToggleStatus}
              disabled={disabled}
              title={title}
              style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}
            >
              {product.status === 'ACTIVE' ? 'Ocultar' : product.status === 'ARCHIVED' ? 'Restaurar' : 'Mostrar'}
            </button>
          );
        })()}

        <button
          className="btn-sm btn-danger"
          onClick={onDelete}
          disabled={isDeleting}
        >
          Deletar
        </button>
      </div>
      {shippingError && (
        <p style={{ color: '#e53e3e', fontSize: '0.75rem', marginTop: '0.5rem', padding: '0 0.25rem' }}>
          ⚠️ {shippingError}
        </p>
      )}
    </div>
  );
};

// Componente DuplicateProductModal
interface DuplicateProductModalProps {
  product: any;
  onDuplicate: (newName: string, copyImages: boolean, newPrice: number, copyStock: boolean) => Promise<void>;
  onClose: () => void;
  isDuplicating: boolean;
}

const DuplicateProductModal: React.FC<DuplicateProductModalProps> = ({
  product,
  onDuplicate,
  onClose,
  isDuplicating
}) => {
  const [newName, setNewName] = useState(product.name || '');
  const [newPrice, setNewPrice] = useState<string>(
    product.price != null ? String(Number(product.price).toFixed(2)).replace('.', ',') : ''
  );
  const [copyImages, setCopyImages] = useState(true);
  const [copyStock, setCopyStock] = useState(true);
  const [priceError, setPriceError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!newName.trim()) {
      alert('Por favor, informe um nome para o produto duplicado.');
      return;
    }

    const parsedPrice = parseFloat(newPrice.replace(',', '.'));
    if (isNaN(parsedPrice) || parsedPrice <= 0) {
      setPriceError('Informe um preço válido maior que zero.');
      return;
    }
    setPriceError('');

    await onDuplicate(newName.trim(), copyImages, parsedPrice, copyStock);
  };

  return (
    <div className="modal-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal-content" onMouseDown={(e) => e.stopPropagation()} style={{ maxWidth: '500px' }}>
        <div className="modal-header">
          <h3 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            Duplicar Produto
          </h3>
          <button className="modal-close" onClick={onClose}>
            <img src={FecharIcon} alt="Fechar" style={{ width: '20px', height: '20px' }} />
          </button>
        </div>

        <div className="modal-body">
          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label>Nome do Produto:</label>
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Digite o nome do produto duplicado"
                required
                disabled={isDuplicating}
                style={{ width: '100%', padding: '0.5rem', fontSize: '14px' }}
              />
            </div>

            <div className="form-group">
              <label>Preço (R$):</label>
              <input
                type="text"
                inputMode="decimal"
                value={newPrice}
                onChange={(e) => {
                  const v = e.target.value.replace(/[^\d,]/g, '');
                  setNewPrice(v);
                  setPriceError('');
                }}
                placeholder="Ex: 99,90"
                required
                disabled={isDuplicating}
                style={{ width: '100%', padding: '0.5rem', fontSize: '14px', borderColor: priceError ? '#e53e3e' : undefined }}
              />
              {priceError && <p style={{ fontSize: '12px', color: '#e53e3e', marginTop: '0.25rem' }}>{priceError}</p>}
            </div>

            <div className={`form-group ${s['checkbox-form-group']}`}>
              <label className={s['checkbox-label-modal']} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={copyImages}
                  onChange={(e) => setCopyImages(e.target.checked)}
                  disabled={isDuplicating}
                />
                <span style={{ whiteSpace: 'nowrap' }}>Duplicar fotos do produto</span>
              </label>
              <p style={{ fontSize: '12px', color: '#666', marginTop: '0.25rem', marginLeft: '1.5rem' }}>
                Se marcado, as fotos serão copiadas. Se desmarcado, apenas as informações do produto serão duplicadas.
              </p>
            </div>

            <div className="form-group checkbox-form-group">
              <label className="checkbox-label-modal" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={copyStock}
                  onChange={(e) => setCopyStock(e.target.checked)}
                  disabled={isDuplicating}
                />
                <span style={{ whiteSpace: 'nowrap' }}>Duplicar estoque do produto</span>
              </label>
              <p style={{ fontSize: '12px', color: '#666', marginTop: '0.25rem', marginLeft: '1.5rem' }}>
                Se marcado, as quantidades de estoque serão copiadas. Se desmarcado, o estoque começará zerado.
              </p>
            </div>

            <div className="modal-footer" style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end', marginTop: '1.5rem' }}>
              <button
                type="button"
                className="btn-outline"
                onClick={onClose}
                disabled={isDuplicating}
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="btn-primary"
                disabled={isDuplicating || !newName.trim()}
              >
                {isDuplicating ? 'Duplicando...' : 'Duplicar Produto'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

// Componente DiscountModal
interface DiscountModalProps {
  selectedProducts: string[];
  minProductPrice?: number;
  onApply: (data: any) => void;
  onClose: () => void;
  isApplying: boolean;
}

const DiscountModal: React.FC<DiscountModalProps> = ({
  selectedProducts,
  minProductPrice,
  onApply,
  onClose,
  isApplying
}) => {
  const [discountType, setDiscountType] = useState<'percentage' | 'fixed_amount'>('percentage');
  const [discountValue, setDiscountValue] = useState('');
  const [validUntil, setValidUntil] = useState('');

  const numericValue = parseFloat(discountValue);
  const fixedAmountError =
    discountType === 'fixed_amount' &&
    discountValue !== '' &&
    minProductPrice !== undefined &&
    isFinite(minProductPrice) &&
    numericValue >= minProductPrice
      ? `O desconto (R$ ${numericValue.toFixed(2)}) não pode ser igual ou maior que o menor preço selecionado (R$ ${minProductPrice.toFixed(2)})`
      : null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!discountValue || fixedAmountError) return;

    onApply({
      type: discountType,
      value: numericValue,
      validUntil: validUntil || undefined,
      products: selectedProducts
    });
  };

  return (
    <div className="modal-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal-content" onMouseDown={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <img src={PriceTagIcon} alt="" style={{ width: '20px', height: '20px' }} />
            Aplicar Desconto
          </h3>
          <button className="modal-close" onClick={onClose}>
            <img src={FecharIcon} alt="Fechar" style={{ width: '20px', height: '20px' }} />
          </button>
        </div>

        <div className="modal-body">
          <form onSubmit={handleSubmit}>
            <div className={s['discount-info']}>
              <span className={s['discount-info-text']}>
                {selectedProducts.length} {selectedProducts.length === 1 ? 'produto selecionado' : 'produtos selecionados'}
              </span>
            </div>

            <div className="form-group">
              <label className="form-label">Tipo de desconto</label>
              <div className={s['radio-group']}>
                <label className={`${s['radio-option']}${discountType === 'percentage' ? ` ${s.active}` : ''}`}>
                  <input
                    type="radio"
                    value="percentage"
                    checked={discountType === 'percentage'}
                    onChange={(e) => setDiscountType(e.target.value as any)}
                  />
                  <span>Porcentagem</span>
                </label>
                <label className={`${s['radio-option']}${discountType === 'fixed_amount' ? ` ${s.active}` : ''}`}>
                  <input
                    type="radio"
                    value="fixed_amount"
                    checked={discountType === 'fixed_amount'}
                    onChange={(e) => setDiscountType(e.target.value as any)}
                  />
                  <span>Valor fixo</span>
                </label>
              </div>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="discount-value">
                {discountType === 'percentage' ? 'Porcentagem' : 'Valor'}
              </label>
              <div className={s['input-with-suffix']}>
                <input
                  id="discount-value"
                  type="number"
                  value={discountValue}
                  onChange={(e) => setDiscountValue(e.target.value)}
                  placeholder={discountType === 'percentage' ? '20' : '50.00'}
                  min="0"
                  max={discountType === 'percentage' ? '90' : undefined}
                  step={discountType === 'percentage' ? '1' : '0.01'}
                  required
                />
                <span className={s['input-suffix']}>{discountType === 'percentage' ? '%' : 'R$'}</span>
              </div>
              {fixedAmountError && (
                <p style={{ color: '#e53e3e', fontSize: '0.8rem', marginTop: '0.25rem' }}>
                  {fixedAmountError}
                </p>
              )}
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="valid-until">
                Válido até <span className={s.optional}>(opcional)</span>
              </label>
              <input
                id="valid-until"
                type="date"
                value={validUntil}
                onChange={(e) => setValidUntil(e.target.value)}
                min={new Date().toISOString().split('T')[0]}
              />
            </div>

            <div className="modal-actions">
              <button
                type="button"
                className={`btn-outline ${s['modal-btn-cancel']}`}
                onClick={onClose}
                disabled={isApplying}
              >
                Cancelar
              </button>
              <button
                type="submit"
                className={`btn-primary ${s['modal-btn-submit']}`}
                disabled={isApplying || !discountValue || !!fixedAmountError}
              >
                {isApplying ? 'Aplicando...' : 'Aplicar Desconto'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

// Componente DeleteConfirmModal
interface DeleteConfirmModalProps {
  onConfirm: () => void;
  onClose: () => void;
  isDeleting: boolean;
}

const DeleteConfirmModal: React.FC<DeleteConfirmModalProps> = ({
  onConfirm,
  onClose,
  isDeleting
}) => {
  return (
    <div className="modal-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal-content" onMouseDown={(e) => e.stopPropagation()} style={{ maxWidth: '450px' }}>
        <div className="modal-header">
          <h3>Confirmar Exclusão</h3>
          <button className="modal-close" onClick={onClose}>
            <img src={FecharIcon} alt="Fechar" style={{ width: '20px', height: '20px' }} />
          </button>
        </div>

        <div className="modal-body">
          <p style={{ 
            fontSize: '1rem', 
            color: '#374151', 
            lineHeight: '1.6',
            margin: '0 0 1.5rem 0'
          }}>
            Tem certeza que deseja deletar este produto? Esta ação não pode ser desfeita.
          </p>

          <div className="modal-actions" style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' }}>
            <button
              type="button"
              className="btn-outline"
              onClick={onClose}
              disabled={isDeleting}
            >
              Cancelar
            </button>
            <button
              type="button"
              className="btn-danger"
              onClick={onConfirm}
              disabled={isDeleting}
            >
              {isDeleting ? 'Deletando...' : 'Deletar Produto'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

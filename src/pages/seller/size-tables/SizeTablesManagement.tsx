import React, { useState, useMemo, useRef, useLayoutEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSellerSizeTables, type UnifiedSizeTable } from '@hooks/size-tables/useSellerSizeTables';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import { useAuthSupabase } from '@hooks/auth/use-auth-supabase';
import { CreateSizeTableModal } from '@components/product-wizard/CreateSizeTableModal';
import { FiPlus, FiEdit2, FiTrash2, FiSearch, FiArrowLeft, FiAlertCircle, FiLayers } from 'react-icons/fi';
import s from './SizeTablesManagement.module.css';

export const SizeTablesManagement: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuthSupabase();
  const {
    tables,
    isLoading,
    error,
    refetch,
    deleteTable,
    sellerProfileId
  } = useSellerSizeTables();

  // Buscar categorias que têm pelo menos 1 produto
  const { data: categories = [] } = useQuery({
    queryKey: ['categories-with-products'],
    queryFn: async () => {
      // Buscar categorias distintas que têm produtos
      const { data: productsData, error: productsError } = await supabase
        .from('products')
        .select('category_id')
        .not('category_id', 'is', null);

      if (productsError) {
        console.error('Erro ao buscar produtos:', productsError);
        throw productsError;
      }

      // Extrair IDs únicos de categorias
      const categoryIds = [...new Set(
        (productsData || [])
          .map(p => p.category_id)
          .filter((id): id is string => !!id)
      )];

      if (categoryIds.length === 0) {
        return [];
      }

      // Buscar informações das categorias
      const { data: categoriesData, error: categoriesError } = await supabase
        .from('product_categories')
        .select('*')
        .in('id', categoryIds)
        .eq('is_active', true)
        .order('sort_order', { ascending: true });

      if (categoriesError) {
        console.error('Erro ao buscar categorias:', categoriesError);
        throw categoriesError;
      }

      // Filtrar categorias ocultas (Infantil e Moda Pet)
      const HIDDEN_CATEGORIES = ['Infantil', 'Moda Pet', 'moda pet'];
      const filteredCategories = (categoriesData || []).filter(category => {
        const categoryName = category.name?.toLowerCase().trim() || '';
        return !HIDDEN_CATEGORIES.some(hidden => 
          categoryName === hidden.toLowerCase().trim()
        );
      });

      // Ordem customizada das categorias
      const CATEGORY_ORDER = [
        'Camisetas e Tops',
        'Blusas e Camisas',
        'Calças',
        'Calcas',
        'Shorts e Bermudas',
        'Saias',
        'Vestidos',
        'Praia',
        'Casacos e Jaquetas',
        'Macacões',
        'Macacoes',
        'Calçados',
        'Calcados',
        'Bolsas e Acessórios',
        'Bolsas e Acessorios',
        'Íntima e Homewear',
        'Intima e Homewear'
      ];
      
      // Ordenar categorias conforme a ordem customizada
      const sortedCategories = [...filteredCategories].sort((a, b) => {
        const indexA = CATEGORY_ORDER.findIndex(
          name => name.toLowerCase() === a.name.toLowerCase()
        );
        const indexB = CATEGORY_ORDER.findIndex(
          name => name.toLowerCase() === b.name.toLowerCase()
        );
        
        // Se ambas estão na lista de ordem, ordena pela posição
        if (indexA !== -1 && indexB !== -1) {
          return indexA - indexB;
        }
        
        // Se apenas A está na lista, vem primeiro
        if (indexA !== -1) return -1;
        
        // Se apenas B está na lista, vem primeiro
        if (indexB !== -1) return 1;
        
        // Se nenhuma está na lista, mantém ordem original
        return 0;
      });

      return sortedCategories;
    },
    staleTime: 5 * 60 * 1000, // 5 minutos
  });

  // Estados
  const [searchTerm, setSearchTerm] = useState('');
  const [filterCategory, setFilterCategory] = useState<string>('');
  const [filterSubcategory, setFilterSubcategory] = useState<string>('');
  const [filterGender, setFilterGender] = useState<'all' | 'MASCULINO' | 'FEMININO' | 'UNISEX'>('all');
  const [filterActive, setFilterActive] = useState<'all' | 'active' | 'inactive'>('all');
  
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingTable, setEditingTable] = useState<UnifiedSizeTable | null>(null);
  const [tableToDelete, setTableToDelete] = useState<UnifiedSizeTable | null>(null);
  const [errorModal, setErrorModal] = useState<{ show: boolean; message: string }>({ show: false, message: '' });

  // Buscar estatísticas de uso das tabelas
  const { data: tableUsageStats } = useQuery({
    queryKey: ['size-tables-usage-stats', tables.map(t => t.id).join(','), sellerProfileId, user?.id],
    queryFn: async () => {
      if (tables.length === 0 || !user) {
        return {
          tablesInUse: [],
          totalProductsUsingTables: 0,
          productsUsingCustomTables: 0,
          productsUsingDefaultTables: 0
        };
      }

      // Mapear tabelas personalizadas do vendedor (created_by não é null)
      const customTableIds = new Set<string>();
      
      tables.forEach(table => {
        if (table.created_by) {
          customTableIds.add(table.id);
        }
      });
      
      // Buscar todas as tabelas que estão sendo usadas para verificar se são personalizadas
      // Isso inclui tabelas que não estão na lista do vendedor (tabelas padrão do sistema)
      const allUsedTableIds = new Set<string>();
      
      // Primeiro, coletar todos os IDs de tabelas que estão sendo usadas
      // (será preenchido durante as queries abaixo)
      
      // Mapa para armazenar se uma tabela é personalizada (será preenchido depois)
      const tableCustomMap = new Map<string, boolean>();
      
      // Função para verificar se uma tabela é personalizada
      const checkIfCustomTable = (tableId: string): boolean => {
        // Se já está no mapa, retorna
        if (tableCustomMap.has(tableId)) {
          return tableCustomMap.get(tableId) || false;
        }
        
        // Se está na lista de tabelas personalizadas do vendedor, é personalizada
        if (customTableIds.has(tableId)) {
          tableCustomMap.set(tableId, true);
          return true;
        }
        
        // Por padrão, assume que não é personalizada (será verificado depois)
        return false;
      };


      // Primeiro, buscar TODOS os produtos do vendedor para ver quais tabelas estão usando
      // (não apenas produtos que usam tabelas do vendedor)
      // Usar sellerProfileId se disponível, caso contrário usar user.id
      const sellerIdToUse = sellerProfileId || user.id;
      
      const { data: allSellerProducts, error: productsError } = await supabase
        .from('products')
        .select('id, size_chart_id, subcategory_size_chart_id')
        .eq('seller_id', sellerIdToUse)
        .eq('status', 'ACTIVE');
      
      if (productsError) {
        console.error('Erro ao buscar produtos:', productsError);
        // Continuar mesmo com erro, mas retornar array vazio
      }
      
      const allSellerProductIds = (allSellerProducts || []).map((p: any) => p.id);

      const tablesInUse = new Set<string>();
      const uniqueProductsUsingTables = new Set<string>();
      const productsUsingCustomTables = new Set<string>();
      const productsUsingDefaultTables = new Set<string>();

      // Armazenar dados coletados para processar depois
      const productTableMappings: Array<{ productId: string; tableId: string; tableType: 'category' | 'subcategory' }> = [];

      // Processar produtos que usam tabelas de categoria (tabela products)
      if (allSellerProducts) {
        allSellerProducts.forEach((product: any) => {
          if (product.size_chart_id) {
            tablesInUse.add(product.size_chart_id);
            uniqueProductsUsingTables.add(product.id);
            allUsedTableIds.add(product.size_chart_id);
            productTableMappings.push({
              productId: product.id,
              tableId: product.size_chart_id,
              tableType: 'category'
            });
          }
          
          if (product.subcategory_size_chart_id) {
            tablesInUse.add(product.subcategory_size_chart_id);
            uniqueProductsUsingTables.add(product.id);
            allUsedTableIds.add(product.subcategory_size_chart_id);
            productTableMappings.push({
              productId: product.id,
              tableId: product.subcategory_size_chart_id,
              tableType: 'subcategory'
            });
          }
        });
      }

      // Também verificar no inventory (product_inventory) - fonte mais confiável
      // Buscar inventory de TODOS os produtos do vendedor (não apenas os que usam tabelas do vendedor)
      if (allSellerProductIds.length > 0) {
        // Buscar items com size_table_id não nulo
        const { data: inventoryWithCategory, error: inventoryCategoryError } = await supabase
          .from('product_inventory')
          .select('product_id, size_table_id, subcategory_size_table_id')
          .in('product_id', allSellerProductIds)
          .eq('is_active', true)
          .not('size_table_id', 'is', null);
        
        // Buscar items com subcategory_size_table_id não nulo
        const { data: inventoryWithSubcategory, error: inventorySubcategoryError } = await supabase
          .from('product_inventory')
          .select('product_id, size_table_id, subcategory_size_table_id')
          .in('product_id', allSellerProductIds)
          .eq('is_active', true)
          .not('subcategory_size_table_id', 'is', null);
        
        // Combinar resultados
        const allInventory: any[] = [];
        if (!inventoryCategoryError && inventoryWithCategory) {
          allInventory.push(...inventoryWithCategory);
        }
        if (!inventorySubcategoryError && inventoryWithSubcategory) {
          // Adicionar apenas items que não estão na lista de category
          inventoryWithSubcategory.forEach((item: any) => {
            if (!allInventory.find(i => i.product_id === item.product_id && i.size_table_id === item.size_table_id && i.subcategory_size_table_id === item.subcategory_size_table_id)) {
              allInventory.push(item);
            }
          });
        }
        
        if (inventoryCategoryError || inventorySubcategoryError) {
          console.warn('Aviso ao buscar inventory:', inventoryCategoryError || inventorySubcategoryError);
        }

        if (allInventory && allInventory.length > 0) {
          allInventory.forEach((item: any) => {
            if (item.size_table_id) {
              tablesInUse.add(item.size_table_id);
              uniqueProductsUsingTables.add(item.product_id);
              allUsedTableIds.add(item.size_table_id);
              productTableMappings.push({
                productId: item.product_id,
                tableId: item.size_table_id,
                tableType: 'category'
              });
            }
            
            if (item.subcategory_size_table_id) {
              tablesInUse.add(item.subcategory_size_table_id);
              uniqueProductsUsingTables.add(item.product_id);
              allUsedTableIds.add(item.subcategory_size_table_id);
              productTableMappings.push({
                productId: item.product_id,
                tableId: item.subcategory_size_table_id,
                tableType: 'subcategory'
              });
            }
          });
        }
      }

      // Agora buscar informações de todas as tabelas usadas para verificar se são personalizadas
      const usedTableIdsArray = Array.from(allUsedTableIds);
      
      // Buscar todas as tabelas usadas (podem incluir tabelas que não estão na lista do vendedor)
      // Tentar buscar em ambas as tabelas (category e subcategory) para cobrir todos os casos
      if (usedTableIdsArray.length > 0) {
        // Buscar em category_size_tables
        const { data: categoryTablesData } = await supabase
          .from('category_size_tables')
          .select('id, created_by')
          .in('id', usedTableIdsArray);
        
        categoryTablesData?.forEach((table: any) => {
          tableCustomMap.set(table.id, !!table.created_by);
        });
        
        // Buscar em subcategory_size_tables (pode haver IDs que não foram encontrados na categoria)
        const foundCategoryIds = new Set(categoryTablesData?.map((t: any) => t.id) || []);
        const notFoundIds = usedTableIdsArray.filter(id => !foundCategoryIds.has(id));
        
        if (notFoundIds.length > 0) {
          const { data: subcategoryTablesData } = await supabase
            .from('subcategory_size_tables')
            .select('id, created_by')
            .in('id', notFoundIds);
          
          subcategoryTablesData?.forEach((table: any) => {
            tableCustomMap.set(table.id, !!table.created_by);
          });
        }
      }

      // Agora classificar produtos por tipo de tabela usando os mapeamentos coletados
      productTableMappings.forEach(({ productId, tableId }) => {
        const isCustom = tableCustomMap.get(tableId) || checkIfCustomTable(tableId);
        if (isCustom) {
          productsUsingCustomTables.add(productId);
        } else {
          productsUsingDefaultTables.add(productId);
        }
      });

      return {
        tablesInUse: Array.from(tablesInUse),
        totalProductsUsingTables: uniqueProductsUsingTables.size,
        productsUsingCustomTables: productsUsingCustomTables.size,
        productsUsingDefaultTables: productsUsingDefaultTables.size
      };
    },
    enabled: tables.length > 0 && !!user,
    staleTime: 2 * 60 * 1000, // 2 minutos
  });

  // Calcular estatísticas
  const stats = useMemo(() => {
    const tablesInUseIds = tableUsageStats?.tablesInUse || [];
    const tablesInUse = tables.filter(t => tablesInUseIds.includes(t.id));
    const tablesNotInUse = tables.filter(t => !tablesInUseIds.includes(t.id));
    
    // Buscar total de produtos do vendedor para calcular produtos sem tabela personalizada
    const totalProducts = tableUsageStats?.totalProductsUsingTables || 0;
    const productsWithCustomTables = tableUsageStats?.productsUsingCustomTables || 0;
    const productsWithoutCustomTables = totalProducts - productsWithCustomTables;
    
    return {
      total: tables.length,
      inUse: tablesInUse.length,
      notInUse: tablesNotInUse.length,
      totalProductsUsingTables: totalProducts,
      productsWithoutCustomTables: productsWithoutCustomTables
    };
  }, [tables, tableUsageStats]);

  // Buscar subcategorias que têm pelo menos 1 produto (apenas quando categoria está selecionada)
  const { data: subcategories = [] } = useQuery({
    queryKey: ['subcategories-with-products', filterCategory],
    queryFn: async () => {
      if (!filterCategory) {
        return [];
      }

      // Buscar produtos que têm subcategoria e pertencem à categoria selecionada
      const { data: productsData, error: productsError } = await supabase
        .from('products')
        .select('subcategory_id')
        .eq('category_id', filterCategory)
        .not('subcategory_id', 'is', null);

      if (productsError) {
        console.error('Erro ao buscar produtos para subcategorias:', productsError);
        throw productsError;
      }

      // Extrair IDs únicos de subcategorias
      const subcategoryIds = [...new Set(
        (productsData || [])
          .map(p => p.subcategory_id)
          .filter((id): id is string => !!id)
      )];

      if (subcategoryIds.length === 0) {
        return [];
      }

      // Buscar informações das subcategorias da categoria selecionada
      const { data: subcategoriesData, error: subcategoriesError } = await supabase
        .from('product_subcategories')
        .select('*')
        .in('id', subcategoryIds)
        .eq('category_id', filterCategory)
        .eq('is_active', true)
        .order('name', { ascending: true });

      if (subcategoriesError) {
        console.error('Erro ao buscar subcategorias:', subcategoriesError);
        throw subcategoriesError;
      }

      // Função auxiliar para verificar se é "Outros" (com variações)
      const isOutros = (name: string): boolean => {
        const normalized = name.toLowerCase().trim();
        return normalized === 'outros' || normalized === 'outro' || normalized === 'outras' || normalized === 'outra';
      };
      
      // Ordenar alfabeticamente, mas com "Outros" sempre por último
      const sorted = (subcategoriesData || []).sort((a, b) => {
        const nameA = a.name?.toLowerCase().trim() || '';
        const nameB = b.name?.toLowerCase().trim() || '';
        
        const aIsOutros = isOutros(a.name || '');
        const bIsOutros = isOutros(b.name || '');
        
        // Se ambas são "Outros", manter ordem original
        if (aIsOutros && bIsOutros) return 0;
        
        // Se A é "Outros", vai para o final
        if (aIsOutros) return 1;
        
        // Se B é "Outros", vai para o final
        if (bIsOutros) return -1;
        
        // Ordenação alfabética normal
        return nameA.localeCompare(nameB, 'pt-BR');
      });

      return sorted;
    },
    enabled: !!filterCategory, // Só executar quando há categoria selecionada
    staleTime: 5 * 60 * 1000, // 5 minutos
  });

  // Filtros aplicados
  const filteredTables = useMemo(() => {
    let filtered = [...tables];

    // Filtro de busca
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      filtered = filtered.filter(table =>
        table.name?.toLowerCase().includes(term) ||
        table.description?.toLowerCase().includes(term) ||
        table.category_name?.toLowerCase().includes(term) ||
        table.subcategory_name?.toLowerCase().includes(term)
      );
    }

    // Filtro de categoria
    if (filterCategory) {
      filtered = filtered.filter(table => table.category_id === filterCategory);
    }

    // Filtro de subcategoria
    if (filterSubcategory) {
      filtered = filtered.filter(table => 
        table.table_type === 'subcategory' && 
        table.subcategory_id === filterSubcategory
      );
    }

    // Filtro de gênero
    if (filterGender !== 'all') {
      filtered = filtered.filter(table => table.gender === filterGender);
    }

    // Filtro de ativo
    if (filterActive === 'active') {
      filtered = filtered.filter(table => table.is_active);
    } else if (filterActive === 'inactive') {
      filtered = filtered.filter(table => !table.is_active);
    }

    return filtered;
  }, [tables, searchTerm, filterCategory, filterSubcategory, filterGender, filterActive]);

  // Refs para medir overflow da lista de tamanhos em cada card (mostrar "+N" só quando não couber)
  const sizeListRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const [overflowedSizeListIds, setOverflowedSizeListIds] = useState<Record<string, boolean>>({});

  useLayoutEffect(() => {
    const refs = sizeListRefs.current;
    const ids = new Set(filteredTables.map(t => t.id));
    const observers: ResizeObserver[] = [];

    const checkOverflow = (el: HTMLDivElement, id: string) => {
      const overflowed = el.scrollWidth > el.clientWidth;
      setOverflowedSizeListIds(prev => (prev[id] === overflowed ? prev : { ...prev, [id]: overflowed }));
    };

    ids.forEach(id => {
      const el = refs[id];
      if (!el) return;
      checkOverflow(el, id);
      const ro = new ResizeObserver(() => checkOverflow(el, id));
      ro.observe(el);
      observers.push(ro);
    });

    // Limpar estado de overflow para tabelas que saíram da lista
    setOverflowedSizeListIds(prev => {
      const next = { ...prev };
      let changed = false;
      Object.keys(next).forEach(k => {
        if (!ids.has(k)) { delete next[k]; changed = true; }
      });
      return changed ? next : prev;
    });

    return () => observers.forEach(ro => ro.disconnect());
  }, [filteredTables]);

  // Subcategorias já vêm filtradas pela query (apenas da categoria selecionada e com produtos)
  const filteredSubcategories = subcategories;

  // Handlers
  const handleCreateTable = () => {
    setEditingTable(null);
    setShowCreateModal(true);
  };

  const handleEditTable = (table: UnifiedSizeTable) => {
    setEditingTable(table);
    setShowCreateModal(true);
  };

  const handleDeleteTable = (table: UnifiedSizeTable) => {
    console.log('🗑️ SizeTablesManagement: Botão deletar clicado para tabela:', table);
    setTableToDelete(table);
  };

  const confirmDeleteTable = async () => {
    if (!tableToDelete) return;
    
    try {
      await deleteTable.mutateAsync({
        id: tableToDelete.id,
        tableType: tableToDelete.table_type
      });
      setEditingTable(null);
      setTableToDelete(null);
      
      // Forçar refetch explícito para atualizar a lista e estatísticas
      await refetch();
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Erro ao deletar tabela. Tente novamente.';
      setErrorModal({ show: true, message: errorMessage });
      setTableToDelete(null);
    }
  };

  const cancelDeleteTable = () => {
    console.log('❌ SizeTablesManagement: Usuário cancelou a deleção');
    setTableToDelete(null);
  };

  // const handleToggleActive = async (table: UnifiedSizeTable) => { // Not used currently
  //   try {
  //     await updateTable.mutateAsync({
  //       id: table.id,
  //       tableType: table.table_type,
  //       updates: {
  //         is_active: !table.is_active
  //       }
  //     });
  //   } catch (error) {
  //     console.error('Erro ao atualizar status:', error);
  //     alert('Erro ao atualizar status. Tente novamente.');
  //   }
  // };

  const handleTableCreated = () => {
    setShowCreateModal(false);
    setEditingTable(null);
    refetch();
  };


  if (isLoading) {
    return (
      <div className={s['size-tables-management']}>
        <div className={s['loading-container']}>
          <div className="loading-spinner"></div>
          <p>Carregando tabelas de tamanho...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className={s['size-tables-management']}>
        <div className={s['error-container']}>
          <p>Erro ao carregar tabelas: {error instanceof Error ? error.message : 'Erro desconhecido'}</p>
          <button onClick={() => refetch()} className="btn-primary">Tentar novamente</button>
        </div>
      </div>
    );
  }

  return (
    <div className={s['size-tables-management']}>
      <div className={s['page-header']}>
        <button 
          className="btn-back"
          onClick={() => navigate('/vendedor')}
        >
          <FiArrowLeft /> Voltar
        </button>
        <div className="header-content">
          <div className="header-title-group">
            <h1>Tabelas de Tamanho</h1>
            <p>Gerencie suas tabelas de medidas e ajude seus clientes a encontrar o caimento perfeito</p>
          </div>
        </div>
        <div className="header-actions">
          <button onClick={handleCreateTable} className={s['btn-new-table']}>
            <FiPlus /> Nova Tabela
          </button>
        </div>
      </div>

      {/* Estatísticas */}
      <div className={s['stats-section']}>
        <div className={s['stat-card']}>
          <div className={s['stat-label']}>Total de Tabelas</div>
          <div className={s['stat-value']}>{stats.total}</div>
        </div>
        <div className={s['stat-card']}>
          <div className={s['stat-label']}>Tabelas em Uso</div>
          <div className={s['stat-value']}>{stats.inUse}</div>
        </div>
        <div className={s['stat-card']}>
          <div className={s['stat-label']}>Tabelas não Utilizadas</div>
          <div className={s['stat-value']}>{stats.notInUse}</div>
        </div>
        <div className={s['stat-card']}>
          <div className={s['stat-label']}>Produtos usando Tabelas</div>
          <div className={s['stat-value']}>{stats.totalProductsUsingTables}</div>
        </div>
        <div className={s['stat-card']}>
          <div className={s['stat-label']}>Produtos sem Tabela Personalizada</div>
          <div className={s['stat-value']}>{stats.productsWithoutCustomTables}</div>
        </div>
      </div>

      {/* Filtros */}
      <div className={s['filters-section']}>
        <div className={s['filters-grid']}>
          {/* Busca */}
          <div className={s['filter-group']}>
            <div className={s['search-input-wrapper']}>
              <FiSearch size={18} className={s['search-icon']} />
              <input
                type="text"
                placeholder="Nome, descrição, categoria..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className={s['search-input']}
              />
            </div>
          </div>

          {/* Status */}
          <div className={s['filter-group']}>
            <label>Status</label>
            <select
              value={filterActive}
              onChange={(e) => setFilterActive(e.target.value as any)}
              className={s['filter-select']}
            >
              <option value="all">Todos</option>
              <option value="active">Ativas</option>
              <option value="inactive">Inativas</option>
            </select>
          </div>

          {/* Gênero */}
          <div className={s['filter-group']}>
            <label>Gênero</label>
            <select
              value={filterGender}
              onChange={(e) => setFilterGender(e.target.value as any)}
              className={s['filter-select']}
            >
              <option value="all">Todos</option>
              <option value="MASCULINO">Masculino</option>
              <option value="FEMININO">Feminino</option>
              <option value="UNISEX">Unissex</option>
            </select>
          </div>

          {/* Categoria */}
          <div className={s['filter-group']}>
            <label>Categoria</label>
            <select
              value={filterCategory}
              onChange={(e) => {
                setFilterCategory(e.target.value);
                setFilterSubcategory(''); // Reset subcategoria quando categoria muda
              }}
              className={s['filter-select']}
            >
              <option value="">Todas</option>
              {categories.map(cat => (
                <option key={cat.id} value={cat.id}>{cat.name}</option>
              ))}
            </select>
          </div>

          {/* Subcategoria */}
          <div className={s['filter-group']}>
            <label>Subcategoria</label>
            <select
              value={filterSubcategory}
              onChange={(e) => setFilterSubcategory(e.target.value)}
              className={s['filter-select']}
              disabled={!filterCategory}
            >
              <option value="">Todas</option>
              {filteredSubcategories.map(sub => (
                <option key={sub.id} value={sub.id}>{sub.name}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Lista de Tabelas */}
      <div className={s['tables-section']}>
        {filteredTables.length === 0 ? (
          <div className={s['tables-empty']}>
            <div className={s['tables-empty-icon']} aria-hidden>
              <FiLayers />
            </div>
            {tables.length === 0 ? (
              <>
                <h3 className={s['tables-empty-title']}>Nenhuma tabela de tamanho</h3>
                <p className={s['tables-empty-desc']}>
                  Crie tabelas de medidas para ajudar seus clientes a escolher o tamanho certo.
                </p>
                <button onClick={handleCreateTable} className={s['tables-empty-btn']} type="button">
                  <FiPlus /> Criar primeira tabela
                </button>
              </>
            ) : (
              <>
                <h3 className={s['tables-empty-title']}>Nenhuma tabela encontrada</h3>
                <p className={s['tables-empty-desc']}>
                  Nenhuma tabela corresponde aos filtros selecionados. Tente ajustar a busca.
                </p>
              </>
            )}
          </div>
        ) : (
          <div className={s['tables-grid']}>
            {filteredTables.map(table => (
              <div key={table.id} className={`${s['table-card']}${!table.is_active ? ` ${s.inactive}` : ''}`}>
                <div className={s['table-card-header']}>
                  <div>
                    <h3>{table.name}</h3>
                  </div>
                  <div className={s['table-actions']}>
                    <button
                      onClick={() => handleEditTable(table)}
                      className={s['btn-icon']}
                      title="Editar"
                    >
                      <FiEdit2 size={18} />
                    </button>
                    <button
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        handleDeleteTable(table);
                      }}
                      className={`${s['btn-icon']} btn-danger`}
                      title="Deletar"
                      disabled={deleteTable.isPending}
                    >
                      {deleteTable.isPending ? (
                        <div className={s['loading-spinner-small']}></div>
                      ) : (
                        <FiTrash2 size={18} />
                      )}
                    </button>
                  </div>
                </div>

                <div className={s['table-info']}>
                  <div className={s['info-row']}>
                    <span className={s['info-label']}>Tipo de tabela:</span>
                    <span className={s['info-value']}>
                      {table.table_type === 'category' ? 'Categoria' : 'Subcategoria'}
                    </span>
                  </div>
                  <div className={s['info-row']}>
                    <span className={s['info-label']}>Categoria:</span>
                    <span className={s['info-value']}>{table.category_name}</span>
                  </div>
                  {table.subcategory_name && (
                    <div className={s['info-row']}>
                      <span className={s['info-label']}>Subcategoria:</span>
                      <span className={s['info-value']}>{table.subcategory_name}</span>
                    </div>
                  )}
                  <div className={s['info-row']}>
                    <span className={s['info-label']}>Tamanhos:</span>
                    <span className={s['info-value']}>{table.sizes.length} tamanho(s)</span>
                  </div>
                </div>

                {/* Preview dos tamanhos */}
                {table.sizes.length > 0 && (
                  <div className={s['table-sizes-preview']}>
                    <div className={s['sizes-preview-header']}>
                      <span>Tamanhos:</span>
                      <span className={s['sizes-count']}>{table.sizes.length}</span>
                    </div>
                    <div
                      className={s['sizes-list']}
                      ref={el => { sizeListRefs.current[table.id] = el; }}
                    >
                      {table.sizes.slice(0, 5).map((size, idx) => (
                        <span key={idx} className={s['size-tag']}>
                          {size.size || `Tamanho ${idx + 1}`}
                        </span>
                      ))}
                      {table.sizes.length > 5 && overflowedSizeListIds[table.id] && (
                        <span className={s['size-tag-more']}>+{table.sizes.length - 5}</span>
                      )}
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Modal de Criação/Edição */}
      {showCreateModal && sellerProfileId && (
        <CreateSizeTableModal
          isOpen={showCreateModal}
          onClose={() => {
            setShowCreateModal(false);
            setEditingTable(null);
          }}
          onTableCreated={handleTableCreated}
          sellerId={sellerProfileId}
          categoryId={editingTable?.category_id || filterCategory || ''}
          subcategoryId={editingTable?.subcategory_id || filterSubcategory || null}
          gender={editingTable?.gender || 'UNISEX'}
          templateTable={editingTable ? {
            id: editingTable.id,
            name: editingTable.name,
            description: editingTable.description,
            sizes: editingTable.sizes
          } : null}
          editingTableId={editingTable?.id || null}
          editingTableType={editingTable?.table_type || null}
        />
      )}

      {/* Modal de Confirmação de Exclusão */}
      {tableToDelete && (
        <div 
          className="modal-overlay"
          onMouseDown={(e) => { if (e.target === e.currentTarget) cancelDeleteTable(); }}
        >
          <div 
            className="modal-content"
            onMouseDown={(e) => e.stopPropagation()}
            style={{ maxWidth: '450px' }}
          >
            <div className="modal-header">
              <h3>Confirmar Exclusão</h3>
              <button 
                className="modal-close" 
                onClick={cancelDeleteTable}
                type="button"
                aria-label="Fechar modal"
                disabled={deleteTable.isPending}
              >
                ×
              </button>
            </div>
            <div className="modal-body">
              <p style={{ 
                fontSize: '1rem', 
                color: '#374151', 
                lineHeight: '1.6',
                margin: '0 0 1.5rem 0'
              }}>
                Tem certeza que deseja deletar a tabela <strong>"{tableToDelete.name}"</strong>? Esta ação não pode ser desfeita.
              </p>
              <div className="modal-actions" style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  className="btn-outline"
                  onClick={cancelDeleteTable}
                  disabled={deleteTable.isPending}
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  className="btn-danger"
                  onClick={confirmDeleteTable}
                  disabled={deleteTable.isPending}
                >
                  {deleteTable.isPending ? 'Deletando...' : 'Deletar'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Erro - Tabela em uso */}
      {errorModal.show && (
        <div 
          className="modal-overlay"
          onMouseDown={(e) => { if (e.target === e.currentTarget) setErrorModal({ show: false, message: '' }); }}
        >
          <div 
            className={`modal-content ${s['modal-warning']}`}
            onMouseDown={(e) => e.stopPropagation()}
            style={{ maxWidth: '500px' }}
          >
            <div className="modal-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <FiAlertCircle size={24} style={{ color: '#F59E0B' }} />
                <h3>Aviso</h3>
              </div>
              <button 
                className="modal-close" 
                onClick={() => setErrorModal({ show: false, message: '' })}
                type="button"
                aria-label="Fechar modal"
              >
                ×
              </button>
            </div>
            <div className="modal-body">
              <p style={{ 
                fontSize: '1rem', 
                color: '#374151', 
                lineHeight: '1.6',
                margin: '0 0 1.5rem 0'
              }}>
                {errorModal.message}
              </p>
              <div className="modal-actions" style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => setErrorModal({ show: false, message: '' })}
                >
                  Entendi
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};


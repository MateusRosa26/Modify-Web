import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSellerSizeTables, type UnifiedSizeTable } from '@hooks/size-tables/useSellerSizeTables';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import { CreateSizeTableModal } from '@components/product-wizard/CreateSizeTableModal';
import { FiPlus, FiEdit2, FiTrash2, FiSearch, FiArrowLeft, FiAlertCircle } from 'react-icons/fi';
import './SizeTablesManagement.css';

export const SizeTablesManagement: React.FC = () => {
  const navigate = useNavigate();
  const {
    tables,
    isLoading,
    error,
    refetch,
    updateTable,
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

    console.log('✅ SizeTablesManagement: Usuário confirmou a deleção');
    
    try {
      console.log('🔄 SizeTablesManagement: Chamando deleteTable.mutateAsync...');
      await deleteTable.mutateAsync({
        id: tableToDelete.id,
        tableType: tableToDelete.table_type
      });
      console.log('✅ SizeTablesManagement: Deleção concluída com sucesso');
      setEditingTable(null);
      setTableToDelete(null);
      
      // Forçar refetch explícito para atualizar a lista
      console.log('🔄 SizeTablesManagement: Forçando refetch da lista...');
      const result = await refetch();
      console.log('✅ SizeTablesManagement: Lista atualizada', {
        totalTabelas: result.data?.length || 0,
        dados: result.data
      });
    } catch (error) {
      console.error('❌ SizeTablesManagement: Erro ao deletar tabela:', error);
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
      <div className="size-tables-management">
        <div className="loading-container">
          <div className="loading-spinner"></div>
          <p>Carregando tabelas de tamanho...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="size-tables-management">
        <div className="error-container">
          <p>Erro ao carregar tabelas: {error instanceof Error ? error.message : 'Erro desconhecido'}</p>
          <button onClick={() => refetch()} className="btn-primary">Tentar novamente</button>
        </div>
      </div>
    );
  }

  return (
    <div className="size-tables-management">
      <div className="page-header">
        <button 
          className="btn-back"
          onClick={() => navigate('/area-do-vendedor')}
        >
          <FiArrowLeft /> Voltar
        </button>
        <div className="header-content">
          <div className="header-title-group">
            <h1>Tabelas de Tamanho</h1>
            <p>Gerencie suas tabelas de medidas para categorias e subcategorias</p>
          </div>
        </div>
        <div className="header-actions">
          <button onClick={handleCreateTable} className="btn-primary">
            <FiPlus size={20} />
            Nova Tabela
          </button>
        </div>
      </div>

      {/* Estatísticas */}
      <div className="stats-section">
        <div className="stat-card">
          <div className="stat-value">{tables.length}</div>
          <div className="stat-label">Total de Tabelas</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">{tables.filter(t => t.is_active).length}</div>
          <div className="stat-label">Tabelas Ativas</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">{tables.filter(t => t.table_type === 'category').length}</div>
          <div className="stat-label">Tabelas de Categoria</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">{tables.filter(t => t.table_type === 'subcategory').length}</div>
          <div className="stat-label">Tabelas de Subcategoria</div>
        </div>
      </div>

      {/* Filtros */}
      <div className="filters-section">
        <div className="filters-grid">
          {/* Busca */}
          <div className="filter-group">
            <div className="search-input-wrapper">
              <FiSearch size={18} className="search-icon" />
              <input
                type="text"
                placeholder="Nome, descrição, categoria..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="search-input"
              />
            </div>
          </div>

          {/* Status */}
          <div className="filter-group">
            <label>Status</label>
            <select
              value={filterActive}
              onChange={(e) => setFilterActive(e.target.value as any)}
              className="filter-select"
            >
              <option value="all">Todos</option>
              <option value="active">Ativas</option>
              <option value="inactive">Inativas</option>
            </select>
          </div>

          {/* Gênero */}
          <div className="filter-group">
            <label>Gênero</label>
            <select
              value={filterGender}
              onChange={(e) => setFilterGender(e.target.value as any)}
              className="filter-select"
            >
              <option value="all">Todos</option>
              <option value="MASCULINO">Masculino</option>
              <option value="FEMININO">Feminino</option>
              <option value="UNISEX">Unissex</option>
            </select>
          </div>

          {/* Categoria */}
          <div className="filter-group">
            <label>Categoria</label>
            <select
              value={filterCategory}
              onChange={(e) => {
                setFilterCategory(e.target.value);
                setFilterSubcategory(''); // Reset subcategoria quando categoria muda
              }}
              className="filter-select"
            >
              <option value="">Todas</option>
              {categories.map(cat => (
                <option key={cat.id} value={cat.id}>{cat.name}</option>
              ))}
            </select>
          </div>

          {/* Subcategoria */}
          <div className="filter-group">
            <label>Subcategoria</label>
            <select
              value={filterSubcategory}
              onChange={(e) => setFilterSubcategory(e.target.value)}
              className="filter-select"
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
      <div className="tables-section">
        {filteredTables.length === 0 ? (
          <div className="empty-state">
            <p>{tables.length === 0 ? 'Você ainda não criou nenhuma tabela de tamanho.' : 'Nenhuma tabela encontrada com os filtros aplicados.'}</p>
            {tables.length === 0 && (
              <button onClick={handleCreateTable} className="btn-primary">
                <FiPlus size={20} />
                Criar Primeira Tabela
              </button>
            )}
          </div>
        ) : (
          <div className="tables-grid">
            {filteredTables.map(table => (
              <div key={table.id} className={`table-card ${!table.is_active ? 'inactive' : ''}`}>
                <div className="table-card-header">
                  <div>
                    <h3>{table.name}</h3>
                    <div className="table-badges">
                      <span className={`badge badge-gender-${table.gender.toLowerCase()}`}>
                        {table.gender.charAt(0).toUpperCase() + table.gender.slice(1).toLowerCase()}
                      </span>
                      {table.category_name && (
                        <span className="badge badge-category">
                          {table.category_name}
                        </span>
                      )}
                      {table.subcategory_name && (
                        <span className="badge badge-subcategory">
                          {table.subcategory_name}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="table-actions">
                    <button
                      onClick={() => handleEditTable(table)}
                      className="btn-icon"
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
                      className="btn-icon btn-danger"
                      title="Deletar"
                      disabled={deleteTable.isPending}
                    >
                      {deleteTable.isPending ? (
                        <div className="loading-spinner-small"></div>
                      ) : (
                        <FiTrash2 size={18} />
                      )}
                    </button>
                  </div>
                </div>

                {table.description && (
                  <p className="table-description">{table.description}</p>
                )}

                <div className="table-info">
                  <div className="info-row">
                    <span className="info-label">Tipo de tabela:</span>
                    <span className="info-value">
                      {table.table_type === 'category' ? 'Categoria' : 'Subcategoria'}
                    </span>
                  </div>
                  <div className="info-row">
                    <span className="info-label">Categoria:</span>
                    <span className="info-value">{table.category_name}</span>
                  </div>
                  {table.subcategory_name && (
                    <div className="info-row">
                      <span className="info-label">Subcategoria:</span>
                      <span className="info-value">{table.subcategory_name}</span>
                    </div>
                  )}
                  <div className="info-row">
                    <span className="info-label">Tamanhos:</span>
                    <span className="info-value">{table.sizes.length} tamanho(s)</span>
                  </div>
                </div>

                {/* Preview dos tamanhos */}
                {table.sizes.length > 0 && (
                  <div className="table-sizes-preview">
                    <div className="sizes-preview-header">
                      <span>Tamanhos:</span>
                      <span className="sizes-count">{table.sizes.length}</span>
                    </div>
                    <div className="sizes-list">
                      {table.sizes.slice(0, 5).map((size, idx) => (
                        <span key={idx} className="size-tag">
                          {size.size || `Tamanho ${idx + 1}`}
                        </span>
                      ))}
                      {table.sizes.length > 5 && (
                        <span className="size-tag-more">+{table.sizes.length - 5}</span>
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
          onClick={cancelDeleteTable}
        >
          <div 
            className="modal-content"
            onClick={(e) => e.stopPropagation()}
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
          onClick={() => setErrorModal({ show: false, message: '' })}
        >
          <div 
            className="modal-content modal-warning"
            onClick={(e) => e.stopPropagation()}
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


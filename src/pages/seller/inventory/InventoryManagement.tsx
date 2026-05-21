import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStockManagement } from '@hooks/inventory/use-stock-management';
import { useSellerProfile } from '@hooks/seller/use-seller-profile';
import { formatCurrency, toTitleCase } from '@utils/formatters';
import { deriveVariantSku } from '@utils/product/derive-variant-sku';
import { FiPackage, FiSearch, FiDownload, FiRefreshCw, FiArrowLeft, FiPlus } from 'react-icons/fi';
import s from './InventoryManagement.module.css';

interface ProductInventoryItem {
  id: string;
  productId: string;
  productName: string;
  productSku?: string | null;
  categoryName: string;
  subcategoryName: string;
  productStatus: string; // Status do produto (ACTIVE, DISCONTINUED, SOLD_OUT, DRAFT, ARCHIVED)
  sizeId: string | null;
  colorId: string | null;
  sizeName: string;
  colorName: string;
  quantity: number;
  reservedQuantity: number;
  availableQuantity: number;
  isActive: boolean;
  lastUpdated: string;
  sku?: string | null;
}

// ─── SkuCell: inline-edit component ─────────────────────────────────────────
// Exported for unit testing only — not part of the public module surface.

export interface SkuCellProps {
  row: { id: string; sku?: string | null; sizeName: string; colorName: string };
  productSku?: string | null;
  onSave: (newSku: string) => Promise<void>;
}

export function SkuCell({ row, productSku, onSave }: SkuCellProps) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(row.sku ?? '');
  const stored = row.sku ?? null;
  const derived = !stored ? deriveVariantSku(productSku ?? null, row.sizeName, row.colorName) : null;
  const displayed = stored ?? derived ?? '—';

  if (!editing) {
    return (
      <span
        role="button"
        tabIndex={0}
        className={s['sku-cell-display']}
        title="Clique para editar o SKU"
        onClick={() => { setEditing(true); setValue(row.sku ?? ''); }}
        onKeyDown={(e) => { if (e.key === 'Enter') { setEditing(true); setValue(row.sku ?? ''); } }}
      >
        {displayed}
        {!stored && derived && <small className={s['sku-derived-label']}> (derivado)</small>}
      </span>
    );
  }

  return (
    <input
      autoFocus
      className={s['sku-input']}
      value={value}
      onChange={(e) => setValue(e.target.value)}
      onBlur={async () => {
        try {
          await onSave(value);
          setEditing(false);
        } catch (err) {
          console.error('[SkuCell] update failed:', err);
          // Reverte o input pro valor anterior
          setValue(row.sku ?? '');
          setEditing(false);
          // TODO: trocar por toast quando padronizarmos o sistema de notificações.
          alert('Erro ao salvar SKU. Tente novamente.');
        }
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter') (e.currentTarget as HTMLInputElement).blur();
        if (e.key === 'Escape') { setValue(row.sku ?? ''); setEditing(false); }
      }}
    />
  );
}

export const InventoryManagement: React.FC = () => {
  const navigate = useNavigate();
  const [searchTerm, setSearchTerm] = useState('');
  const [filterLowStock, setFilterLowStock] = useState(false);
  const [filterStatus, setFilterStatus] = useState<string>('all'); // 'all' | 'ACTIVE' | 'DISCONTINUED' | 'SOLD_OUT' | 'DRAFT' | 'ARCHIVED'
  const [filterCategory, setFilterCategory] = useState<string>('all'); // 'all' | categoryName
  const [filterSubcategory, setFilterSubcategory] = useState<string>('all'); // 'all' | subcategoryName
  const [sortBy, setSortBy] = useState<string>('productName'); // 'productName' | 'categoryName' | 'quantity' | 'availableQuantity' | 'lastUpdated'
  const [sortOrder, setSortOrder] = useState<string>('asc'); // 'asc' | 'desc'
  const [editingItem, setEditingItem] = useState<string | null>(null);
  const [editQuantity, setEditQuantity] = useState<number>(0);
  const [stockReport, setStockReport] = useState<any>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const cancelEditRef = useRef(false);

  // Obter sellerId do vendedor logado
  const { sellerProfile } = useSellerProfile();
  const sellerId = sellerProfile?.id;

  // Log para debug
  useEffect(() => {
    console.log('🔍 [INVENTORY PAGE] sellerProfile:', sellerProfile);
    console.log('🔍 [INVENTORY PAGE] sellerId:', sellerId);
  }, [sellerProfile, sellerId]);

  // Passar sellerId para filtrar apenas produtos do vendedor logado
  const {
    inventory,
    isLoading,
    error,
    updateStock,
    updateSku,
    exportStock,
    getStockReport,
    refreshInventory
  } = useStockManagement(sellerId);

  // Log para debug do inventory
  useEffect(() => {
    if (inventory.length > 0) {
      console.log('📦 [INVENTORY PAGE] Inventory carregado:', inventory.length, 'itens');
      // Verificar se há produtos de outros vendedores
      const productIds = [...new Set(inventory.map(item => item.productId))];
      console.log('📦 [INVENTORY PAGE] Product IDs no inventory:', productIds);
    }
  }, [inventory]);

  // Carregar relatório ao montar
  useEffect(() => {
    const loadReport = async () => {
      if (inventory.length > 0) {
        const report = await getStockReport();
        setStockReport(report);
      }
    };
    loadReport();
  }, [inventory, getStockReport]);

  // Extrair categorias únicas do inventário
  const availableCategories = useMemo(() => {
    const categories = new Set<string>();
    inventory.forEach(item => {
      if (item.categoryName && item.categoryName !== 'Sem categoria') {
        categories.add(item.categoryName);
      }
    });
    return Array.from(categories).sort((a, b) => a.localeCompare(b, 'pt-BR', { sensitivity: 'base' }));
  }, [inventory]);

  // Extrair subcategorias únicas do inventário (filtradas pela categoria selecionada)
  const availableSubcategories = useMemo(() => {
    const subcategories = new Set<string>();
    inventory.forEach(item => {
      if (item.subcategoryName && (filterCategory === 'all' || item.categoryName === filterCategory)) {
        subcategories.add(item.subcategoryName);
      }
    });
    return Array.from(subcategories).sort((a, b) => a.localeCompare(b, 'pt-BR', { sensitivity: 'base' }));
  }, [inventory, filterCategory]);

  // Filtrar inventário
  const filteredInventory = inventory.filter(item => {
    const matchesSearch = item.productName.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         item.sizeName.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         item.colorName.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesStatus = filterStatus === 'all' || item.productStatus === filterStatus;
    const matchesCategory = filterCategory === 'all' || item.categoryName === filterCategory;
    const matchesSubcategory = filterSubcategory === 'all' || item.subcategoryName === filterSubcategory;

    if (filterLowStock) {
      return matchesSearch && matchesStatus && matchesCategory && matchesSubcategory && item.availableQuantity <= 5;
    }

    return matchesSearch && matchesStatus && matchesCategory && matchesSubcategory;
  });

  // Agrupar por produto
  const groupedInventory = filteredInventory.reduce((acc, item) => {
    if (!acc[item.productId]) {
      acc[item.productId] = {
        productId: item.productId,
        productName: item.productName,
        categoryName: item.categoryName,
        subcategoryName: item.subcategoryName,
        items: []
      };
    }
    acc[item.productId].items.push(item);
    return acc;
  }, {} as Record<string, { productId: string; productName: string; categoryName: string; subcategoryName: string; items: ProductInventoryItem[] }>);

  // Ordenar grupos de produtos
  const sortedGroupedInventory = useMemo(() => {
    const groups = Object.values(groupedInventory);
    
    groups.sort((a, b) => {
      let comparison = 0;
      
      switch (sortBy) {
        case 'productName':
          comparison = a.productName.localeCompare(b.productName, 'pt-BR', { sensitivity: 'base' });
          break;
        case 'categoryName':
          comparison = a.categoryName.localeCompare(b.categoryName, 'pt-BR', { sensitivity: 'base' });
          if (comparison === 0) {
            comparison = a.productName.localeCompare(b.productName, 'pt-BR', { sensitivity: 'base' });
          }
          break;
        case 'quantity': {
          const totalQuantityA = a.items.reduce((sum, item) => sum + item.quantity, 0);
          const totalQuantityB = b.items.reduce((sum, item) => sum + item.quantity, 0);
          comparison = totalQuantityA - totalQuantityB;
          break;
        }
        case 'availableQuantity': {
          const totalAvailableA = a.items.reduce((sum, item) => sum + item.availableQuantity, 0);
          const totalAvailableB = b.items.reduce((sum, item) => sum + item.availableQuantity, 0);
          comparison = totalAvailableA - totalAvailableB;
          break;
        }
        case 'lastUpdated': {
          const lastUpdatedA = Math.max(...a.items.map(item => new Date(item.lastUpdated).getTime()));
          const lastUpdatedB = Math.max(...b.items.map(item => new Date(item.lastUpdated).getTime()));
          comparison = lastUpdatedA - lastUpdatedB;
          break;
        }
        default:
          comparison = a.productName.localeCompare(b.productName, 'pt-BR', { sensitivity: 'base' });
      }
      
      return sortOrder === 'asc' ? comparison : -comparison;
    });
    
    return groups;
  }, [groupedInventory, sortBy, sortOrder]);

  // Detectar SKUs duplicados (apenas SKUs explicitamente definidos, não derivados)
  const duplicateSkus = useMemo(() => {
    const counts = new Map<string, number>();
    for (const row of inventory) {
      if (row.sku) counts.set(row.sku, (counts.get(row.sku) ?? 0) + 1);
    }
    return Array.from(counts.entries()).filter(([, c]) => c > 1).map(([sku]) => sku);
  }, [inventory]);

  // Iniciar edição
  const handleStartEdit = (item: ProductInventoryItem) => {
    cancelEditRef.current = false;
    setEditingItem(item.id);
    setEditQuantity(item.quantity);
  };

  // Cancelar edição
  const handleCancelEdit = () => {
    cancelEditRef.current = true;
    setEditingItem(null);
    setEditQuantity(0);
    setSaveError(null);
  };

  // Salvar edição
  const handleSaveEdit = async (item: ProductInventoryItem) => {
    if (editQuantity < 0) {
      setSaveError('A quantidade não pode ser negativa');
      return;
    }

    if (editQuantity === item.quantity) {
      // Não há mudança, apenas cancelar edição
      setEditingItem(null);
      setEditQuantity(0);
      setSaveError(null);
      return;
    }

    setIsSaving(true);
    setSaveError(null);

    try {
      console.log('Salvando estoque:', {
        inventoryId: item.id,
        productId: item.productId,
        quantity: editQuantity,
        previousQuantity: item.quantity
      });

      await updateStock({
        productId: item.productId,
        inventoryId: item.id, // Usar ID direto do inventory item
        quantity: editQuantity,
        reason: 'Atualização manual pelo vendedor'
      });

      setEditingItem(null);
      setEditQuantity(0);
      setSaveError(null);
    } catch (error: any) {
      console.error('Erro ao atualizar estoque:', error);
      setSaveError(error?.message || 'Erro ao atualizar estoque. Tente novamente.');
    } finally {
      setIsSaving(false);
    }
  };

  // Exportar CSV (compatível com Excel pt-BR)
  const handleExport = async () => {
    try {
      const csv = await exportStock();
      if (!csv) return;
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const link = document.createElement('a');
      const url = URL.createObjectURL(blob);
      link.setAttribute('href', url);
      link.setAttribute('download', `estoque_${new Date().toISOString().split('T')[0]}.csv`);
      link.style.visibility = 'hidden';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Erro ao exportar:', error);
      alert('Erro ao exportar estoque. Tente novamente.');
    }
  };


  if (isLoading) {
    return (
      <div className={s['inventory-loading']}>
        <div className="loading-spinner"></div>
        <p>Carregando estoque...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className={s['inventory-error']}>
        <h2>Erro ao carregar estoque</h2>
        <p>{error}</p>
        <button onClick={refreshInventory} className={s['btn-retry']}>
          <FiRefreshCw /> Tentar novamente
        </button>
      </div>
    );
  }

  return (
    <div className={s['inventory-management']}>
      {/* Header */}
      <div className={s['inventory-header']}>
          <button 
            className="btn-back"
            onClick={() => navigate('/vendedor')}
          >
            <FiArrowLeft /> Voltar
          </button>
          <div className="header-content">
            <div className="header-title-group">
              <h1>Gestão de Estoque</h1>
              <p>Gerencie o estoque dos seus produtos de forma eficiente</p>
            </div>
          </div>
          <div className="header-actions">
            <button onClick={refreshInventory} className={s['btn-icon']} title="Atualizar">
              <FiRefreshCw />
            </button>
            <button onClick={handleExport} className={s['btn-icon']} title="Exportar CSV">
              <FiDownload />
            </button>
          </div>
        </div>

        {/* Cards de resumo */}
        {stockReport && (
        <div className={s['inventory-stats-section']}>
          <div className={s['stat-card']}>
            <div className={s['stat-label']}>Valor em Estoque</div>
            <div className={`${s['stat-value']} ${s['stock-value-amount']}`}>{formatCurrency(stockReport.stockValue)}</div>
          </div>
          <div className={s['stat-card']}>
            <div className={s['stat-label']}>Total de Produtos</div>
            <div className={s['stat-value']}>{stockReport.totalProducts}</div>
          </div>
          <div className={s['stat-card']}>
            <div className={s['stat-label']}>Produtos Ativos</div>
            <div className={s['stat-value']}>{stockReport.activeProducts}</div>
          </div>
          <div className={s['stat-card']}>
            <div className={s['stat-label']}>Estoque Total</div>
            <div className={s['stat-value']}>{stockReport.totalStock}</div>
          </div>
          <div className={`${s['stat-card']} ${s.success}`}>
            <div className={s['stat-label']}>Disponível</div>
            <div className={s['stat-value']}>{stockReport.availableStock}</div>
          </div>
          <div className={`${s['stat-card']} ${s.warning}`}>
            <div className={s['stat-label']}>Estoque Baixo</div>
            <div className={s['stat-value']}>{stockReport.lowStockItems}</div>
          </div>
          <div className={`${s['stat-card']} ${s.danger}`}>
            <div className={s['stat-label']}>Sem Estoque</div>
            <div className={s['stat-value']}>{stockReport.outOfStockItems}</div>
          </div>
        </div>
        )}

        {/* Aviso de SKUs duplicados */}
        {duplicateSkus.length > 0 && (
          <div className={s['duplicate-warning']}>
            Atenção: variantes com SKUs duplicados: <strong>{duplicateSkus.join(', ')}</strong>.
            Recomendado revisar para evitar conflitos na sua logística.
          </div>
        )}

        {/* Filtros */}
        <div className={s['inventory-filters']}>
        <div className={s['search-box']}>
          <FiSearch className={s['search-icon']} />
          <input
            type="text"
            placeholder="Buscar por produto, tamanho ou cor..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className={s['search-input']}
          />
        </div>
        <select
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value)}
          className={s['status-filter-select']}
        >
          <option value="all">Todos os status</option>
          <option value="ACTIVE">Ativo</option>
          <option value="DISCONTINUED">Inativo</option>
          <option value="SOLD_OUT">Esgotado</option>
          <option value="DRAFT">Rascunho</option>
          <option value="ARCHIVED">Arquivado</option>
        </select>
        <select
          value={filterCategory}
          onChange={(e) => { setFilterCategory(e.target.value); setFilterSubcategory('all'); }}
          className={s['category-filter-select']}
        >
          <option value="all">Todas as categorias</option>
          {availableCategories.map(category => (
            <option key={category} value={category}>
              {toTitleCase(category)}
            </option>
          ))}
        </select>
        {availableSubcategories.length > 0 && (
          <select
            value={filterSubcategory}
            onChange={(e) => setFilterSubcategory(e.target.value)}
            className={s['category-filter-select']}
          >
            <option value="all">Todas as subcategorias</option>
            {availableSubcategories.map(sub => (
              <option key={sub} value={sub}>
                {toTitleCase(sub)}
              </option>
            ))}
          </select>
        )}
        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value)}
          className={s['sort-filter-select']}
        >
          <option value="productName">Nome</option>
          <option value="categoryName">Categoria</option>
          <option value="quantity">Quantidade total</option>
          <option value="availableQuantity">Quantidade disponível</option>
          <option value="lastUpdated">Data de atualização</option>
        </select>
        <select
          value={sortOrder}
          onChange={(e) => setSortOrder(e.target.value)}
          className={s['sort-filter-select']}
        >
          <option value="asc">Crescente</option>
          <option value="desc">Decrescente</option>
        </select>
        <label className={s['filter-checkbox']}>
          <input
            type="checkbox"
            checked={filterLowStock}
            onChange={(e) => setFilterLowStock(e.target.checked)}
          />
          <span>Mostrar apenas estoque baixo (≤ 5)</span>
        </label>
        </div>

        {/* Lista de produtos */}
        <div className={s['inventory-list']}>
        {sortedGroupedInventory.map((group) => (
          <div key={group.productId} className={s['product-group']}>
            <div className={s['product-group-header']}>
              <h3>{group.productName}</h3>
              <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                <span className={s['product-variants-count']}>
                  {group.items.length} {group.items.length === 1 ? 'variação' : 'variações'}
                </span>
                <span className={s['inventory-total-qty']}>
                  {group.items.reduce((sum, item) => sum + item.quantity, 0)} un. total
                </span>
                <span className={s['category-badge']}>
                  {toTitleCase(group.categoryName) || 'Sem categoria'}
                </span>
                {group.subcategoryName && (
                  <span className={s['subcategory-badge']}>
                    {toTitleCase(group.subcategoryName)}
                  </span>
                )}
              </div>
            </div>
            <div className={s['inventory-table']}>
              <table>
                <thead>
                  <tr>
                    <th>Variante</th>
                    <th>SKU</th>
                    <th>Quantidade</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {group.items.map((item) => (
                    <tr
                      key={item.id}
                      className={
                        item.availableQuantity === 0
                          ? 'out-of-stock'
                          : item.availableQuantity <= 5
                          ? 'low-stock'
                          : ''
                      }
                    >
                      <td>
                        <span className={s['variant-badge']}>
                          {item.sizeName} / {item.colorName}
                        </span>
                      </td>
                      <td>
                        <SkuCell
                          row={item}
                          productSku={item.productSku ?? null}
                          onSave={(newSku) => updateSku(item.id, newSku)}
                        />
                      </td>
                      <td>
                        {editingItem === item.id ? (
                          <div className={s['quantity-edit-wrapper']}>
                            <input
                              type="number"
                              min="0"
                              step="1"
                              value={editQuantity}
                              onChange={(e) => {
                                const value = parseInt(e.target.value) || 0;
                                setEditQuantity(value);
                                setSaveError(null);
                              }}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  handleSaveEdit(item);
                                } else if (e.key === 'Escape') {
                                  handleCancelEdit();
                                }
                              }}
                              onBlur={() => {
                                // Usar setTimeout para garantir que o onClick do botão cancelar seja processado primeiro
                                setTimeout(() => {
                                  if (!cancelEditRef.current && editingItem === item.id) {
                                    handleSaveEdit(item);
                                  }
                                  cancelEditRef.current = false;
                                }, 0);
                              }}
                              className={s['quantity-input']}
                              autoFocus
                              disabled={isSaving}
                            />
                            {saveError && editingItem === item.id && (
                              <span className={s['error-message-small']}>{saveError}</span>
                            )}
                          </div>
                        ) : (
                          <span 
                            className={s['quantity-value']}
                            onClick={() => handleStartEdit(item)}
                            title="Clique para editar a quantidade"
                          >
                            {item.quantity}
                          </span>
                        )}
                      </td>
                      <td>
                        {item.availableQuantity === 0 ? (
                          <span className={`status-badge ${s.danger}`}>Sem estoque</span>
                        ) : item.availableQuantity <= 5 ? (
                          <span className={`status-badge ${s.warning}`}>Estoque baixo</span>
                        ) : (
                          <span className={`status-badge ${s.success}`}>Em estoque</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ))}

        {filteredInventory.length === 0 && (
          <div className={s['inventory-empty']}>
            <div className={s['inventory-empty-icon']}>
              <FiPackage />
            </div>
            {inventory.length === 0 ? (
              <>
                <h3 className={s['inventory-empty-title']}>Seu estoque está vazio</h3>
                <p className={s['inventory-empty-desc']}>
                  Cadastre seus produtos para começar a gerenciar o estoque.
                </p>
                <button
                  className={s['inventory-empty-btn']}
                  onClick={() => navigate('/vendedor/produtos/novo')}
                  type="button"
                >
                  <FiPlus /> Cadastrar produto
                </button>
              </>
            ) : (
              <>
                <h3 className={s['inventory-empty-title']}>Nenhum item encontrado</h3>
                <p className={s['inventory-empty-desc']}>
                  Nenhum item corresponde aos filtros selecionados. Tente ajustar a busca.
                </p>
                {(searchTerm || filterLowStock) && (
                  <button
                    onClick={() => { setSearchTerm(''); setFilterLowStock(false); }}
                    className={s['inventory-empty-btn-secondary']}
                    type="button"
                  >
                    <FiSearch /> Limpar filtros
                  </button>
                )}
              </>
            )}
          </div>
        )}
        </div>
    </div>
  );
};


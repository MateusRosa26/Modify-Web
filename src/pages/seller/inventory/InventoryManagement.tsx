import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStockManagement } from '@hooks/inventory/use-stock-management';
import { formatCurrency } from '@utils/formatters';
import { FiPackage, FiSearch, FiDownload, FiUpload, FiRefreshCw, FiAlertTriangle, FiEdit2, FiSave, FiX, FiArrowLeft } from 'react-icons/fi';
import './InventoryManagement.css';

interface ProductInventoryItem {
  id: string;
  productId: string;
  productName: string;
  sizeId: string | null;
  colorId: string | null;
  sizeName: string;
  colorName: string;
  quantity: number;
  reservedQuantity: number;
  availableQuantity: number;
  isActive: boolean;
  lastUpdated: string;
}

export const InventoryManagement: React.FC = () => {
  const navigate = useNavigate();
  const [searchTerm, setSearchTerm] = useState('');
  const [filterLowStock, setFilterLowStock] = useState(false);
  const [editingItem, setEditingItem] = useState<string | null>(null);
  const [editQuantity, setEditQuantity] = useState<number>(0);
  const [stockReport, setStockReport] = useState<any>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  // A política RLS já filtra automaticamente pelo auth.uid()
  // Não precisamos passar sellerId, a política "sellers_manage_own_inventory" já faz isso
  const {
    inventory,
    isLoading,
    error,
    updateStock,
    bulkUpdateStock,
    exportStock,
    importStock,
    getStockReport,
    getLowStockItems,
    refreshInventory
  } = useStockManagement();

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

  // Filtrar inventário
  const filteredInventory = inventory.filter(item => {
    const matchesSearch = item.productName.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         item.sizeName.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         item.colorName.toLowerCase().includes(searchTerm.toLowerCase());
    
    if (filterLowStock) {
      return matchesSearch && item.availableQuantity <= 5;
    }
    
    return matchesSearch;
  });

  // Agrupar por produto
  const groupedInventory = filteredInventory.reduce((acc, item) => {
    if (!acc[item.productId]) {
      acc[item.productId] = {
        productId: item.productId,
        productName: item.productName,
        items: []
      };
    }
    acc[item.productId].items.push(item);
    return acc;
  }, {} as Record<string, { productId: string; productName: string; items: ProductInventoryItem[] }>);

  // Iniciar edição
  const handleStartEdit = (item: ProductInventoryItem) => {
    setEditingItem(item.id);
    setEditQuantity(item.quantity);
  };

  // Cancelar edição
  const handleCancelEdit = () => {
    setEditingItem(null);
    setEditQuantity(0);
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

  // Exportar CSV
  const handleExport = async () => {
    try {
      const csv = await exportStock();
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const link = document.createElement('a');
      const url = URL.createObjectURL(blob);
      link.setAttribute('href', url);
      link.setAttribute('download', `estoque_${new Date().toISOString().split('T')[0]}.csv`);
      link.style.visibility = 'hidden';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (error) {
      console.error('Erro ao exportar:', error);
      alert('Erro ao exportar estoque. Tente novamente.');
    }
  };

  // Importar CSV
  const handleImport = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (e) => {
      const csv = e.target?.result as string;
      try {
        await importStock(csv);
        alert('Estoque importado com sucesso!');
        await refreshInventory();
      } catch (error) {
        console.error('Erro ao importar:', error);
        alert('Erro ao importar estoque. Verifique o formato do arquivo.');
      }
    };
    reader.readAsText(file);
  };

  if (isLoading) {
    return (
      <div className="inventory-loading">
        <div className="loading-spinner"></div>
        <p>Carregando estoque...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="inventory-error">
        <h2>Erro ao carregar estoque</h2>
        <p>{error}</p>
        <button onClick={refreshInventory} className="btn-retry">
          <FiRefreshCw /> Tentar novamente
        </button>
      </div>
    );
  }

  return (
    <div className="inventory-management">
      <div className="inventory-container">
        {/* Header */}
        <div className="inventory-header">
          <button 
            className="btn-back"
            onClick={() => navigate('/area-do-vendedor')}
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
            <button onClick={refreshInventory} className="btn-icon" title="Atualizar">
              <FiRefreshCw />
            </button>
            <button onClick={handleExport} className="btn-icon" title="Exportar CSV">
              <FiDownload />
            </button>
            <label className="btn-icon" title="Importar CSV">
              <FiUpload />
              <input
                type="file"
                accept=".csv"
                onChange={handleImport}
                style={{ display: 'none' }}
              />
            </label>
          </div>
        </div>

        {/* Cards de resumo */}
        {stockReport && (
        <div className="inventory-stats-section">
          <div className="stat-card">
            <div className="stat-label">Valor em Estoque</div>
            <div className="stat-value stock-value-amount">{formatCurrency(stockReport.stockValue)}</div>
          </div>
          <div className="stat-card">
            <div className="stat-label">Total de Produtos</div>
            <div className="stat-value">{stockReport.totalProducts}</div>
          </div>
          <div className="stat-card">
            <div className="stat-label">Produtos Ativos</div>
            <div className="stat-value">{stockReport.activeProducts}</div>
          </div>
          <div className="stat-card">
            <div className="stat-label">Estoque Total</div>
            <div className="stat-value">{stockReport.totalStock}</div>
          </div>
          <div className="stat-card success">
            <div className="stat-label">Disponível</div>
            <div className="stat-value">{stockReport.availableStock}</div>
          </div>
          <div className="stat-card warning">
            <div className="stat-label">Estoque Baixo</div>
            <div className="stat-value">{stockReport.lowStockItems}</div>
          </div>
          <div className="stat-card danger">
            <div className="stat-label">Sem Estoque</div>
            <div className="stat-value">{stockReport.outOfStockItems}</div>
          </div>
        </div>
        )}

        {/* Filtros */}
        <div className="inventory-filters">
        <div className="search-box">
          <FiSearch className="search-icon" />
          <input
            type="text"
            placeholder="Buscar por produto, tamanho ou cor..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="search-input"
          />
        </div>
        <label className="filter-checkbox">
          <input
            type="checkbox"
            checked={filterLowStock}
            onChange={(e) => setFilterLowStock(e.target.checked)}
          />
          <span>Mostrar apenas estoque baixo (≤ 5)</span>
        </label>
        </div>

        {/* Lista de produtos */}
        <div className="inventory-list">
        {Object.values(groupedInventory).map((group) => (
          <div key={group.productId} className="product-group">
            <div className="product-group-header">
              <h3>{group.productName}</h3>
              <span className="product-variants-count">
                {group.items.length} {group.items.length === 1 ? 'variação' : 'variações'}
              </span>
            </div>
            <div className="inventory-table">
              <table>
                <thead>
                  <tr>
                    <th>Variante</th>
                    <th>Tamanho</th>
                    <th>Cor</th>
                    <th>Quantidade Total</th>
                    <th>Reservado</th>
                    <th>Disponível</th>
                    <th>Status</th>
                    <th>Ações</th>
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
                        <span className="variant-badge">
                          {item.sizeName} / {item.colorName}
                        </span>
                      </td>
                      <td>{item.sizeName}</td>
                      <td>
                        <span className="color-badge" style={{ backgroundColor: item.colorName === 'N/A' ? '#ccc' : item.colorName }}>
                          {item.colorName}
                        </span>
                      </td>
                      <td>
                        {editingItem === item.id ? (
                          <div className="quantity-edit-wrapper">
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
                              className="quantity-input"
                              autoFocus
                              disabled={isSaving}
                            />
                            {saveError && editingItem === item.id && (
                              <span className="error-message-small">{saveError}</span>
                            )}
                          </div>
                        ) : (
                          <span className="quantity-value">{item.quantity}</span>
                        )}
                      </td>
                      <td>{item.reservedQuantity}</td>
                      <td>
                        <span className={`available-quantity ${item.availableQuantity <= 5 ? 'warning' : ''}`}>
                          {item.availableQuantity}
                        </span>
                      </td>
                      <td>
                        {item.availableQuantity === 0 ? (
                          <span className="status-badge danger">Sem estoque</span>
                        ) : item.availableQuantity <= 5 ? (
                          <span className="status-badge warning">Estoque baixo</span>
                        ) : (
                          <span className="status-badge success">Em estoque</span>
                        )}
                      </td>
                      <td>
                        {editingItem === item.id ? (
                          <div className="edit-actions">
                            <button
                              onClick={() => handleSaveEdit(item)}
                              className="btn-save"
                              title="Salvar"
                              disabled={isSaving}
                            >
                              {isSaving ? (
                                <div className="spinner-small"></div>
                              ) : (
                                <FiSave />
                              )}
                            </button>
                            <button
                              onClick={handleCancelEdit}
                              className="btn-cancel"
                              title="Cancelar"
                              disabled={isSaving}
                            >
                              <FiX />
                            </button>
                          </div>
                        ) : (
                          <button
                            onClick={() => handleStartEdit(item)}
                            className="btn-edit"
                            title="Clique para editar a quantidade de estoque"
                          >
                            <FiEdit2 />
                            <span className="btn-edit-text">Editar</span>
                          </button>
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
          <div className="empty-state">
            <FiPackage size={48} />
            <p>Nenhum item encontrado</p>
            {filterLowStock && (
              <button
                onClick={() => setFilterLowStock(false)}
                className="btn-clear-filter"
              >
                Limpar filtro
              </button>
            )}
          </div>
        )}
        </div>
      </div>
    </div>
  );
};


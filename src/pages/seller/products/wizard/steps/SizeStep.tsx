import React, { useState, useEffect, useRef } from 'react';
import { useProductSizeTables } from '@hooks/size-tables/useProductSizeTables';
import CreateSizeTableModal from '@components/product-wizard/CreateSizeTableModal/CreateSizeTableModal';

interface StepProps {
  data: any;
  onUpdate: (data: any) => void;
  onNext: () => void;
  onPrevious: () => void;
  errors: any;
  isLoading: boolean;
}

export const SizeStep: React.FC<StepProps> = ({
  data,
  onUpdate
}) => {
  const [selectedTable, setSelectedTable] = useState<string | null>(data.selectedSizeTable || null);
  const [selectedSizes, setSelectedSizes] = useState<string[]>(data.selectedSizes || []);
  const [showCreateModal, setShowCreateModal] = useState(false);
  // ID da tabela recém-criada aguardando o cache do React Query atualizar
  const [pendingTableId, setPendingTableId] = useState<string | null>(null);
  
  // Refs para rastrear mudanças de categoria/subcategoria
  const prevCategoryRef = useRef<string | null>(data.categoryId);
  const prevSubcategoryRef = useRef<string | null>(data.subcategoryId);

  // Buscar tabelas de tamanho
  const { data: sizeTablesData, isLoading: loadingTables, error } = useProductSizeTables(
    data.subcategoryId,
    data.categoryId,
    data.gender,
    data.sellerId || undefined
  );

  // Resetar seleções quando categoria/subcategoria mudar (mas não na montagem inicial)
  useEffect(() => {
    const categoryChanged = prevCategoryRef.current !== data.categoryId;
    const subcategoryChanged = prevSubcategoryRef.current !== data.subcategoryId;
    
    // Só resetar se realmente mudou (não na primeira renderização)
    if ((categoryChanged || subcategoryChanged) && (prevCategoryRef.current !== null || prevSubcategoryRef.current !== null)) {
      setSelectedTable(null);
      setSelectedSizes([]);
      onUpdate({
        selectedSizeTable: null,
        selectedSizeTableType: undefined,
        selectedSizes: []
      });
    }
    
    // Atualizar refs
    prevCategoryRef.current = data.categoryId;
    prevSubcategoryRef.current = data.subcategoryId;
  }, [data.categoryId, data.subcategoryId, onUpdate]);

  // Sincronizar estado local quando dados do wizard mudarem (importante para edição)
  useEffect(() => {
    if (data.selectedSizes && Array.isArray(data.selectedSizes) && data.selectedSizes.length > 0) {
      setSelectedSizes(data.selectedSizes);
    }
    if (data.selectedSizeTable) {
      setSelectedTable(data.selectedSizeTable);
    }
  }, [data.selectedSizes, data.selectedSizeTable]);

  // Atualizar tabela selecionada quando dados mudarem
  useEffect(() => {
    // Se não há tabelas carregadas ainda, não fazer nada
    if (!sizeTablesData) {
      return;
    }

    const allTables = [...sizeTablesData.subcategoryTables, ...sizeTablesData.categoryTables];
    
    // Se já tem seleção no data, verificar se ainda é válida
    if (data.selectedSizeTable) {
      const tableExists = allTables.some(t => t.id === data.selectedSizeTable);
      
      if (tableExists) {
        // Tabela ainda existe, usar ela
        setSelectedTable(data.selectedSizeTable);
        return;
      } else {
        // Tabela não encontrada nas tabelas disponíveis.
        // Se temos dados de inventário existentes (modo edição), pode ser um problema de timing
        // do cache do React Query. Preservar dados para evitar apagar o estoque do produto.
        const hasExistingInventory = data.stockEntries && data.stockEntries.length > 0;
        if (hasExistingInventory) {
          // Manter a seleção atual — a tabela pode ser carregada no próximo tick
          return;
        }
        // Sem inventário existente: categoria/subcategoria mudou, resetar
        setSelectedTable(null);
        setSelectedSizes([]);
        onUpdate({
          selectedSizeTable: null,
          selectedSizeTableType: undefined,
          selectedSizes: []
        });
        return;
      }
    }
    
    // Se não há tabela selecionada E há tabelas disponíveis, selecionar automaticamente
    if (sizeTablesData.hasTables && !selectedTable) {
      // Prioridade: subcategoria > categoria
      if (sizeTablesData.subcategoryTables.length > 0) {
        const firstTable = sizeTablesData.subcategoryTables[0];
        setSelectedTable(firstTable.id);
        onUpdate({
          selectedSizeTable: firstTable.id,
          selectedSizeTableType: 'subcategory',
          selectedSizes: []
        });
      } else if (sizeTablesData.categoryTables.length > 0) {
        const firstTable = sizeTablesData.categoryTables[0];
        setSelectedTable(firstTable.id);
        onUpdate({
          selectedSizeTable: firstTable.id,
          selectedSizeTableType: 'category',
          selectedSizes: []
        });
      }
    }
  }, [sizeTablesData, selectedTable, data.selectedSizeTable, onUpdate]);

  // Selecionar automaticamente a tabela recém-criada quando o cache do React Query atualizar
  useEffect(() => {
    if (!pendingTableId || !sizeTablesData) return;
    const allTables = [...sizeTablesData.subcategoryTables, ...sizeTablesData.categoryTables];
    const found = allTables.find(t => t.id === pendingTableId);
    if (found) {
      handleTableChange(pendingTableId);
      setPendingTableId(null);
    }
  }, [pendingTableId, sizeTablesData]);

  // Atualizar tamanhos selecionados quando tabela mudar
  // IMPORTANTE: Não resetar se já há tamanhos selecionados (vindo da edição)
  useEffect(() => {
    if (selectedTable && sizeTablesData) {
      const allTables = [...sizeTablesData.subcategoryTables, ...sizeTablesData.categoryTables];
      const table = allTables.find(t => t.id === selectedTable);
      if (table && selectedSizes.length === 0) {
        // Só resetar se não há tamanhos selecionados (evitar resetar dados de edição)
        // Não fazer nada se já há tamanhos selecionados
      }
    }
  }, [selectedTable, sizeTablesData, selectedSizes.length]);

  const handleTableChange = (tableId: string) => {
    if (!sizeTablesData) return; // Proteção: não executar se dados não carregaram
    
    const isSubcategory = sizeTablesData.subcategoryTables.some(t => t.id === tableId);
    const tableType = isSubcategory ? 'subcategory' : 'category';
    setSelectedTable(tableId);
    setSelectedSizes([]); // Resetar seleções
    
    // Atualizar dados automaticamente
    onUpdate({
      selectedSizeTable: tableId,
      selectedSizeTableType: tableType,
      selectedSizes: []
    });
  };

  const handleSizeToggle = (size: string) => {
    const newSelectedSizes = selectedSizes.includes(size) 
      ? selectedSizes.filter(s => s !== size)
      : [...selectedSizes, size];
    
    setSelectedSizes(newSelectedSizes);
    
    // Atualizar dados automaticamente
    onUpdate({
      selectedSizeTable: selectedTable,
      selectedSizes: newSelectedSizes
    });
  };


  // Se não há tabelas disponíveis, pular o passo
  if (sizeTablesData && !sizeTablesData.hasTables) {
    return (
      <div className="size-step">
      <div className="step-header">
        <h3>Tamanhos</h3>
        <p>Este produto não possui tabela de tamanhos disponível</p>
      </div>

        <div className="no-sizes-message">
          <div className="message-icon">📏</div>
          <h4>Produto sem tamanho</h4>
          <p>Este tipo de produto não requer seleção de tamanhos.</p>
        </div>

      </div>
    );
  }

  if (loadingTables) {
    return (
      <div className="size-step">
        <div className="step-header">
          <h3>Tamanhos</h3>
          <p>Carregando tabelas de tamanho disponíveis...</p>
        </div>
        <div className="loading-spinner">
          <div className="spinner"></div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="size-step">
        <div className="step-header">
          <h3>Tamanhos</h3>
          <p>Erro ao carregar tabelas de tamanho</p>
        </div>
        <div className="error-message">
          <p>Erro: {error.message}</p>
        </div>
      </div>
    );
  }

  const allTables = [...(sizeTablesData?.subcategoryTables || []), ...(sizeTablesData?.categoryTables || [])];
  const currentTable = allTables.find(t => t.id === selectedTable);

  return (
    <div className="size-step">
      <div className="step-header">
        <h3>Tamanhos</h3>
        <p>Selecione os tamanhos disponíveis para este produto</p>
      </div>

      {/* Botão para criar nova tabela */}
      {data.sellerId && (
        <div className="create-table-section" style={{ marginBottom: '1.5rem' }}>
          <button 
            className="btn-primary" 
            onClick={() => setShowCreateModal(true)}
            style={{ padding: '0.75rem 1.5rem' }}
          >
            + Criar Nova Tabela
          </button>
        </div>
      )}

      {/* Seleção de tabela (se múltiplas disponíveis) */}
      {allTables.length > 1 && (
        <div className="table-selection">
          <h4>Escolha a tabela de tamanhos:</h4>
          <div className="table-options">
            {allTables.map(table => (
              <label key={table.id} className="table-option">
                <input
                  type="radio"
                  name="sizeTable"
                  value={table.id}
                  checked={selectedTable === table.id}
                  onChange={() => handleTableChange(table.id)}
                />
                <div className="table-info">
                  <span className="table-name">{table.name}</span>
                  {table.description && (
                    <span className="table-description">{table.description}</span>
                  )}
                  <span className="table-type">
                    {table.is_custom ? 'Tabela customizada' : 'Tabela padrão'}
                  </span>
                </div>
              </label>
            ))}
          </div>
        </div>
      )}

      {/* Seleção de tamanhos */}
      {currentTable && (
        <div className="sizes-selection">
          <h4>Tamanhos disponíveis:</h4>
          <div className="sizes-grid">
            {currentTable.sizes.map((size: any, index: number) => {
              // Extrair o nome do tamanho corretamente
              const sizeName = typeof size === 'string' ? size : 
                              size.name || 
                              size.size || 
                              size.displayName || 
                              `Tamanho ${index + 1}`;
              
              // Extrair medidas se disponíveis
              const measurements = size.measurements || size.measures || size.dimensions;
              const measurementsArray = measurements ? 
                (typeof measurements === 'string' ? 
                 // Se for string, quebrar por vírgula e limpar
                 measurements.split(',').map(m => m.trim()).filter(m => m.length > 0) :
                 // Se for objeto, mapear as chaves
                 Object.entries(measurements).map(([key, value]) => {
                   const keyMap: {[key: string]: string} = {
                     'bust': 'Busto',
                     'chest': 'Peito', 
                     'waist': 'Cintura',
                     'hip': 'Quadril',
                     'torax': 'Torax',
                     'comprimento': 'Comprimento',
                     'ombro': 'Ombro a Ombro'
                   };
                   return `${keyMap[key] || key}: ${value}`;
                 })) : 
                [];
              
              return (
                <label key={index} className="size-option">
                  <input
                    type="checkbox"
                    checked={selectedSizes.includes(sizeName)}
                    onChange={() => handleSizeToggle(sizeName)}
                  />
                  <div className="size-info">
                    <span className="size-name">{sizeName}</span>
                    {measurementsArray.length > 0 && (
                      <div className="size-measurements">
                        {measurementsArray.map((measurement, idx) => (
                          <div key={idx} className="measurement-line">{measurement}</div>
                        ))}
                      </div>
                    )}
                  </div>
                </label>
              );
            })}
          </div>
        </div>
      )}

      {/* Validação */}
      {selectedSizes.length === 0 && (
        <div className="validation-message">
          <p>Selecione pelo menos um tamanho para continuar</p>
        </div>
      )}

      {/* Modal de criação de tabela */}
      {showCreateModal && data.sellerId && data.categoryId && data.gender && (
        <CreateSizeTableModal
          isOpen={showCreateModal}
          onClose={() => setShowCreateModal(false)}
          onTableCreated={(tableId) => {
            setShowCreateModal(false);
            // Aguardar o React Query atualizar o cache antes de selecionar a tabela
            setPendingTableId(tableId);
          }}
          sellerId={data.sellerId}
          categoryId={data.categoryId}
          subcategoryId={data.subcategoryId}
          gender={data.gender}
          templateTable={currentTable ? {
            id: currentTable.id,
            name: currentTable.name,
            description: currentTable.description,
            sizes: currentTable.sizes
          } : null}
        />
      )}

    </div>
  );
};


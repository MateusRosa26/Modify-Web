import React, { useState, useEffect } from 'react';
import { useProductSizeTables } from '../../../hooks/size-tables/useProductSizeTables';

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
  onUpdate,
  onNext,
  onPrevious,
  errors,
  isLoading
}) => {
  const [selectedTable, setSelectedTable] = useState<string | null>(data.selectedSizeTable || null);
  const [selectedSizes, setSelectedSizes] = useState<string[]>(data.selectedSizes || []);

  // Buscar tabelas de tamanho
  const { data: sizeTablesData, isLoading: loadingTables, error } = useProductSizeTables(
    data.subcategoryId,
    data.categoryId,
    data.gender
  );

  // Atualizar tabela selecionada quando dados mudarem
  useEffect(() => {
    if (sizeTablesData?.hasTables && !selectedTable) {
      // Prioridade: subcategoria > categoria
      if (sizeTablesData.subcategoryTables.length > 0) {
        setSelectedTable(sizeTablesData.subcategoryTables[0].id);
      } else if (sizeTablesData.categoryTables.length > 0) {
        setSelectedTable(sizeTablesData.categoryTables[0].id);
      }
    }
  }, [sizeTablesData, selectedTable]);

  // Atualizar tamanhos selecionados quando tabela mudar
  useEffect(() => {
    if (selectedTable && sizeTablesData) {
      const allTables = [...sizeTablesData.subcategoryTables, ...sizeTablesData.categoryTables];
      const table = allTables.find(t => t.id === selectedTable);
      if (table) {
        // Resetar seleções quando trocar de tabela
        setSelectedSizes([]);
      }
    }
  }, [selectedTable, sizeTablesData]);

  const handleTableChange = (tableId: string) => {
    setSelectedTable(tableId);
    setSelectedSizes([]); // Resetar seleções
    
    // Atualizar dados automaticamente
    onUpdate({
      selectedSizeTable: tableId,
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

  const handleNext = () => {
    if (selectedSizes.length > 0) {
      onNext();
    }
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

    </div>
  );
};


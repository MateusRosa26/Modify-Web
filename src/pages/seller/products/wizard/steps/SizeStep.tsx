import React, { useState, useEffect, useRef } from 'react';
import { useProductSizeTables } from '@hooks/size-tables/useProductSizeTables';
import CreateSizeTableModal from '@components/product-wizard/CreateSizeTableModal/CreateSizeTableModal';
import { SizeChip } from '@components/ui/SizeChip';

// Label amigável por gênero da tabela (exibido na badge)
const GENDER_LABELS: Record<string, string> = {
  FEMININO: 'Feminino',
  MASCULINO: 'Masculino',
  UNISEX: 'Unissex',
};

// Cor da badge por gênero
const GENDER_BADGE_COLORS: Record<string, { bg: string; fg: string }> = {
  FEMININO: { bg: '#fce7f3', fg: '#be185d' },
  MASCULINO: { bg: '#dbeafe', fg: '#1d4ed8' },
  UNISEX: { bg: '#e5e7eb', fg: '#374151' },
};

const GenderBadge: React.FC<{ gender?: string }> = ({ gender }) => {
  if (!gender) return null;
  const label = GENDER_LABELS[gender] || gender;
  const colors = GENDER_BADGE_COLORS[gender] || GENDER_BADGE_COLORS.UNISEX;
  return (
    <span
      className="table-gender-badge"
      style={{ backgroundColor: colors.bg, color: colors.fg }}
      title={`Tabela de tamanhos para: ${label}`}
    >
      {label}
    </span>
  );
};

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
    data.primaryGender,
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
        selectedSizeTableName: undefined,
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
      const matchedTable = allTables.find(t => t.id === data.selectedSizeTable);

      if (matchedTable) {
        // Tabela ainda existe, usar ela e sincronizar o nome
        setSelectedTable(data.selectedSizeTable);
        if (!data.selectedSizeTableName || data.selectedSizeTableName !== matchedTable.name) {
          onUpdate({ selectedSizeTableName: matchedTable.name });
        }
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
          selectedSizeTableName: undefined,
          selectedSizes: []
        });
        return;
      }
    }
    
    // Se não há tabela selecionada, auto-selecionar entre as tabelas VISÍVEIS
    // (do gênero do produto + UNISEX). Assim um produto F escolhe uma tabela F por
    // padrão, e não uma M que também existe na categoria.
    if (!selectedTable) {
      const productGenders: string[] = (data.genders && data.genders.length > 0)
        ? data.genders
        : (data.primaryGender ? [data.primaryGender] : []);
      const visibleForGender = (t: { gender: string }) =>
        t.gender === 'UNISEX' || productGenders.includes(t.gender);
      const visibleSub = sizeTablesData.subcategoryTables.filter(visibleForGender);
      const visibleCat = sizeTablesData.categoryTables.filter(visibleForGender);

      // Prioridade: subcategoria > categoria
      if (visibleSub.length > 0) {
        const firstTable = visibleSub[0];
        setSelectedTable(firstTable.id);
        onUpdate({
          selectedSizeTable: firstTable.id,
          selectedSizeTableType: 'subcategory',
          selectedSizeTableName: firstTable.name,
          selectedSizes: []
        });
      } else if (visibleCat.length > 0) {
        const firstTable = visibleCat[0];
        setSelectedTable(firstTable.id);
        onUpdate({
          selectedSizeTable: firstTable.id,
          selectedSizeTableType: 'category',
          selectedSizeTableName: firstTable.name,
          selectedSizes: []
        });
      }
    }
  }, [sizeTablesData, selectedTable, data.selectedSizeTable, data.genders, data.primaryGender, onUpdate]);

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

    const allTables = [...sizeTablesData.subcategoryTables, ...sizeTablesData.categoryTables];
    const table = allTables.find(t => t.id === tableId);
    const isSubcategory = sizeTablesData.subcategoryTables.some(t => t.id === tableId);
    const tableType = isSubcategory ? 'subcategory' : 'category';
    setSelectedTable(tableId);
    setSelectedSizes([]); // Resetar seleções

    // Atualizar dados automaticamente (incluir nome da tabela para exibição em outros componentes)
    onUpdate({
      selectedSizeTable: tableId,
      selectedSizeTableType: tableType,
      selectedSizeTableName: table?.name || '',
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


  // Se categoria ou gênero ainda não foram selecionados, mostrar mensagem informativa
  if (!data.categoryId || !data.primaryGender) {
    return (
      <div className="size-step">
        <div className="step-header">
          <h3>Tamanhos</h3>
          <p>Selecione o gênero e a categoria primeiro para ver as tabelas de tamanho disponíveis.</p>
        </div>
      </div>
    );
  }

  // Se está carregando (query habilitada e em andamento)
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

  // Tabelas exibidas como opção: as do(s) gênero(s) do produto + UNISEX.
  // A tabela já selecionada é SEMPRE mantida, mesmo que seu gênero seja desmarcado
  // (ex.: produto F+M usando tabela F → ao tirar F, a tabela continua disponível).
  // Fallback para primaryGender cobre produtos legados sem o array `genders`.
  const productGenders: string[] = (data.genders && data.genders.length > 0)
    ? data.genders
    : (data.primaryGender ? [data.primaryGender] : []);
  const visibleTables = allTables.filter(
    t => t.id === selectedTable || t.gender === 'UNISEX' || productGenders.includes(t.gender)
  );

  // Se não há nenhuma tabela aplicável ao gênero do produto (e nada selecionado),
  // o passo é opcional. Usamos as tabelas visíveis (não o hasTables bruto) porque a
  // query agora traz tabelas de todos os gêneros da categoria.
  if (sizeTablesData && visibleTables.length === 0 && !currentTable) {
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
      {visibleTables.length > 1 && (
        <div className="table-selection">
          <h4>Escolha a tabela de tamanhos:</h4>
          <div className="table-options">
            {visibleTables.map(table => (
              <label key={table.id} className="table-option">
                <input
                  type="radio"
                  name="sizeTable"
                  value={table.id}
                  checked={selectedTable === table.id}
                  onChange={() => handleTableChange(table.id)}
                />
                <div className="table-info">
                  <span className="table-name">
                    {table.name}
                    <GenderBadge gender={table.gender} />
                  </span>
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

      {/* Nome da tabela selecionada (sempre visível) */}
      {currentTable && (
        <div className="selected-table-info" style={{ marginBottom: '1rem' }}>
          <span style={{ fontSize: '0.95rem', color: '#6b7280', display: 'inline-flex', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
            <span>
              Tabela: <strong style={{ color: '#374151' }}>{currentTable.name}</strong>
              {currentTable.is_custom && (
                <span style={{ marginLeft: '0.5rem', fontSize: '0.8rem', color: '#9ca3af' }}>(customizada)</span>
              )}
            </span>
            <GenderBadge gender={currentTable.gender} />
          </span>
        </div>
      )}

      {/* Seleção de tamanhos */}
      {currentTable && (
        <div className="sizes-selection">
          <div className="sizes-selection-header">
            <h4>Tamanhos disponíveis:</h4>
            <div className="sizes-quick-actions">
              <button
                type="button"
                className="btn-link"
                onClick={() => {
                  const allSizes = currentTable.sizes.map((s: any, index: number) =>
                    typeof s === 'string' ? s : s.name || s.size || s.displayName || `Tamanho ${index + 1}`
                  ).filter(Boolean);
                  setSelectedSizes(allSizes);
                  onUpdate({ selectedSizeTable: selectedTable, selectedSizes: allSizes });
                }}
              >
                Selecionar todos
              </button>
              <span className="separator">·</span>
              <button
                type="button"
                className="btn-link"
                onClick={() => {
                  setSelectedSizes([]);
                  onUpdate({ selectedSizeTable: selectedTable, selectedSizes: [] });
                }}
              >
                Limpar
              </button>
            </div>
          </div>
          <div className="sizes-chips">
            {currentTable.sizes.map((size: any, index: number) => {
              const sizeName = typeof size === 'string' ? size :
                size.name || size.size || size.displayName || `Tamanho ${index + 1}`;
              return (
                <SizeChip
                  key={sizeName}
                  size={sizeName}
                  isSelected={selectedSizes.includes(sizeName)}
                  onClick={handleSizeToggle}
                />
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
      {showCreateModal && data.sellerId && data.categoryId && data.primaryGender && (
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
          gender={data.primaryGender}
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


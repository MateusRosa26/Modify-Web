import React, { useState, useEffect, useRef } from 'react';
import { useProductColors } from '@hooks/product/use-product-colors';
import ResumoEstoqueIcon from '@assets/Icons/Cadastro de Produto/Resumo do estoque.svg?url';

interface StepProps {
  data: any;
  onUpdate: (data: any) => void;
  onNext: () => void;
  onPrevious: () => void;
  errors: any;
  isLoading: boolean;
}

interface StockEntry {
  sizeName: string;
  colorId: string;
  colorName: string;
  colorHex: string;
  quantity: number;
}

export const StockStep: React.FC<StepProps> = ({
  data,
  onUpdate
}) => {
  const [stockEntries, setStockEntries] = useState<StockEntry[]>([]);
  const [totalStock, setTotalStock] = useState(0);
  const previousExclusivityType = useRef<string | null | undefined>(data.exclusivityType);

  // Buscar informações das cores
  const { colorsData } = useProductColors(data.sellerId);

  // Ajustar estoque quando exclusividade muda para "peça única"
  useEffect(() => {
    // Verificar se a exclusividade mudou para "peça única"
    const changedToUniquePiece = 
      previousExclusivityType.current !== 'unique_piece' && 
      data.exclusivityType === 'unique_piece';
    
    // Se mudou para "peça única" e já existem entradas de estoque nos dados, ajustar todas para quantidade 1
    if (changedToUniquePiece && data.stockEntries && data.stockEntries.length > 0) {
      const hasInvalidQuantities = data.stockEntries.some((entry: any) => entry.quantity !== 1);
      
      if (hasInvalidQuantities) {
        console.log('🔍 StockStep - Ajustando estoque para Peça Única (quantidade 1 por variante)');
        const adjustedEntries = data.stockEntries.map((entry: any) => ({
          ...entry,
          quantity: 1 // Forçar quantidade 1 para cada variante
        }));
        
        setStockEntries(adjustedEntries);
        
        // Atualizar dados automaticamente
        onUpdate({
          stockEntries: adjustedEntries,
          totalStock: adjustedEntries.length // Total = número de variantes (cada uma com 1)
        });
      }
    }
    
    // Atualizar referência da exclusividade anterior
    previousExclusivityType.current = data.exclusivityType;
  }, [data.exclusivityType, data.stockEntries, onUpdate]); // Executar quando exclusividade ou stockEntries mudarem

  // Inicializar entradas de estoque baseadas nos tamanhos e cores selecionados
  useEffect(() => {
    console.log('🔍 StockStep - Debug data:', {
      selectedSizes: data.selectedSizes,
      selectedColors: data.selectedColors,
      colorMatrix: data.colorMatrix,
      hasColorsData: !!colorsData?.availableColors,
      exclusivityType: data.exclusivityType,
      existingStockEntries: data.stockEntries
    });

    // Se já existem dados de estoque, usar eles (mas ajustar se for peça única)
    if (data.stockEntries && data.stockEntries.length > 0) {
      console.log('🔍 StockStep - Usando dados existentes de estoque');
      
      // Se for "Peça Única", garantir que todas as quantidades sejam 1
      if (data.exclusivityType === 'unique_piece') {
        const adjustedEntries = data.stockEntries.map((entry: any) => ({
          ...entry,
          quantity: 1 // Forçar quantidade 1 para cada variante
        }));
        setStockEntries(adjustedEntries);
      } else {
        setStockEntries(data.stockEntries);
      }
      return;
    }

    // Caso contrário, inicializar com base nos tamanhos e cores
    if (data.selectedSizes && data.selectedSizes.length > 0 && data.selectedColors && data.selectedColors.length > 0 && colorsData?.availableColors) {
      const entries: StockEntry[] = [];
      
      // Verificar se é "Peça Única" - quantidade fixa em 1
      const isUniquePiece = data.exclusivityType === 'unique_piece';
      
      // Se existe colorMatrix, usar ela. Senão, criar combinações de todas as cores para todos os tamanhos
      if (data.colorMatrix && Object.keys(data.colorMatrix).length > 0) {
        console.log('🔍 StockStep - Usando colorMatrix existente');
        // Usar colorMatrix existente
        data.selectedSizes.forEach((sizeName: string) => {
          const colorsForSize = data.colorMatrix[sizeName] || [];
          console.log(`🔍 StockStep - Tamanho ${sizeName}: cores`, colorsForSize);
          colorsForSize.forEach((colorId: string) => {
            // Buscar informações reais da cor
            const colorInfo = colorsData.availableColors.find(c => c.id === colorId);
            const colorName = colorInfo?.displayName || `Cor ${colorId.slice(0, 6)}`;
            const colorHex = colorInfo?.hexCode || '#000000';
            
            entries.push({
              sizeName,
              colorId,
              colorName,
              colorHex,
              quantity: isUniquePiece ? 1 : 0 // Peça Única = 1, outros = 0
            });
          });
        });
      } else {
        console.log('🔍 StockStep - Usando fallback: todas as cores para todos os tamanhos');
        // Fallback: criar combinações de todas as cores para todos os tamanhos
        data.selectedSizes.forEach((sizeName: string) => {
          data.selectedColors.forEach((colorId: string) => {
            // Buscar informações reais da cor
            const colorInfo = colorsData.availableColors.find(c => c.id === colorId);
            const colorName = colorInfo?.displayName || `Cor ${colorId.slice(0, 6)}`;
            const colorHex = colorInfo?.hexCode || '#000000';
            
            entries.push({
              sizeName,
              colorId,
              colorName,
              colorHex,
              quantity: isUniquePiece ? 1 : 0 // Peça Única = 1, outros = 0
            });
          });
        });
      }
      
      // ✅ TAREFA 1.2: Filtrar duplicatas (sizeName + colorName)
      const uniqueEntries = entries.filter((entry, index, self) => {
        const key = `${entry.sizeName.trim().toLowerCase()}|${entry.colorName.trim().toLowerCase()}`;
        return index === self.findIndex(e => 
          `${e.sizeName.trim().toLowerCase()}|${e.colorName.trim().toLowerCase()}` === key
        );
      });

      if (uniqueEntries.length !== entries.length) {
        console.warn(
          `⚠️ StockStep - Duplicatas removidas: ${entries.length - uniqueEntries.length} entradas duplicadas foram filtradas`
        );
      }
      
      console.log('🔍 StockStep - Entradas criadas (sem duplicatas):', uniqueEntries);
      setStockEntries(uniqueEntries);
      
      // Se for "Peça Única", atualizar dados automaticamente
      if (data.exclusivityType === 'unique_piece') {
        // Total = número de variantes (cada uma com 1)
        onUpdate({
          stockEntries: uniqueEntries,
          totalStock: uniqueEntries.length
        });
      }
    } else {
      console.log('🔍 StockStep - Condições não atendidas para criar entradas');
    }
  }, [data.selectedSizes, data.selectedColors, data.colorMatrix, data.stockEntries, colorsData?.availableColors, data.exclusivityType, onUpdate]);

  // Calcular estoque total
  useEffect(() => {
    const total = stockEntries.reduce((sum, entry) => sum + entry.quantity, 0);
    setTotalStock(total);
  }, [stockEntries]);

  const handleQuantityChange = (index: number, quantity: number) => {
    // Se for "Peça Única", não permitir alterações
    if (data.exclusivityType === 'unique_piece') {
      return; // Não faz nada - quantidade fica fixa em 1
    }
    
    const newEntries = [...stockEntries];
    newEntries[index].quantity = Math.max(0, quantity);
    setStockEntries(newEntries);
    
    // Atualizar dados automaticamente
    onUpdate({
      stockEntries: newEntries,
      totalStock: newEntries.reduce((sum, entry) => sum + entry.quantity, 0)
    });
  };


  if (false) { // Removed isLoading parameter
    return (
      <div className="stock-step loading-spinner">
        <div className="spinner"></div>
        <p>Carregando configuração de estoque...</p>
      </div>
    );
  }

  // Se não há tamanhos ou cores selecionados
  if (!data.selectedSizes || data.selectedSizes.length === 0 || !data.selectedColors || data.selectedColors.length === 0) {
    return (
      <div className="stock-step">
        <div className="step-header">
          <h3>Estoque</h3>
          <p>Configure as quantidades de estoque para cada combinação de tamanho e cor.</p>
        </div>
        
        <div className="no-stock-message">
          <div className="message-icon">📦</div>
          <h4>Configure tamanhos e cores primeiro</h4>
          <p>Selecione tamanhos e cores nos passos anteriores para configurar o estoque.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="stock-step">
      <div className="step-header">
        <h3>Estoque</h3>
        <p>Configure as quantidades de estoque para cada combinação de tamanho e cor.</p>
      </div>

      {/* Resumo do estoque */}
      <div className="stock-summary">
        <div className="summary-card">
          <div className="summary-icon">
            <img src={ResumoEstoqueIcon} alt="Resumo do Estoque" />
          </div>
          <div className="summary-content">
            <h4>Resumo do Estoque</h4>
            <div className="summary-stats">
              <div className="stat">
                <span className="stat-label">Total de peças:</span>
                <span className="stat-value">{totalStock}</span>
              </div>
              <div className="stat">
                <span className="stat-label">Combinações:</span>
                <span className="stat-value">{stockEntries.length}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Configuração de estoque */}
      <div className="stock-configuration">
        <h4>Configurar Quantidades</h4>
        <div className="stock-grid">
          {stockEntries.map((entry, index) => (
            <div key={`${entry.sizeName}-${entry.colorId}`} className="stock-entry">
              <div className="entry-info">
                <div className="size-info">
                  <span className="size-label">Tamanho:</span>
                  <span className="size-value">{entry.sizeName}</span>
                </div>
                <div className="color-info">
                  <div 
                    className="color-preview" 
                    style={{ backgroundColor: entry.colorHex }}
                  ></div>
                  <span className="color-name">{entry.colorName}</span>
                </div>
              </div>
              
              <div className="quantity-control">
                <label htmlFor={`quantity-${index}`}>
                  Quantidade:
                  {data.exclusivityType === 'unique_piece' && (
                    <span className="unique-piece-badge">(Peça Única)</span>
                  )}
                </label>
                <div className="quantity-input-group">
                  <button
                    type="button"
                    className="quantity-btn decrease"
                    onClick={() => handleQuantityChange(index, entry.quantity - 1)}
                    disabled={entry.quantity <= 0 || data.exclusivityType === 'unique_piece'}
                  >
                    -
                  </button>
                  <input
                    type="number"
                    id={`quantity-${index}`}
                    className={`quantity-input ${data.exclusivityType === 'unique_piece' ? 'disabled' : ''}`}
                    value={entry.quantity}
                    onChange={(e) => handleQuantityChange(index, parseInt(e.target.value) || 0)}
                    min="0"
                    max="999"
                    disabled={data.exclusivityType === 'unique_piece'}
                    readOnly={data.exclusivityType === 'unique_piece'}
                  />
                  <button
                    type="button"
                    className="quantity-btn increase"
                    onClick={() => handleQuantityChange(index, entry.quantity + 1)}
                    disabled={data.exclusivityType === 'unique_piece'}
                  >
                    +
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Validação */}
      {totalStock === 0 && (
        <div className="validation-message">
          <p>Defina pelo menos uma quantidade de estoque para continuar</p>
        </div>
      )}

      {/* Informações sobre exclusividade */}
      {data.exclusivityType && (
        <div className="exclusivity-impact">
          <h4>ℹ️ Impacto da Exclusividade</h4>
          <p>
            A exclusividade selecionada ({data.exclusivityDisplayTag}) pode afetar 
            as regras de estoque e reabastecimento.
          </p>
        </div>
      )}
    </div>
  );
};

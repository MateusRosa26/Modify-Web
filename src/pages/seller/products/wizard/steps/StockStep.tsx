import React, { useState, useEffect } from 'react';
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

  // Buscar informações das cores
  const { colorsData } = useProductColors(data.sellerId);

  // Inicializar entradas de estoque baseadas nos tamanhos e cores selecionados
  useEffect(() => {
    // Garantir que selectedSizes e selectedColors sejam arrays
    const selectedSizes = (() => {
      const sizeData = data.selectedSizes;
      if (!sizeData) return [];
      if (Array.isArray(sizeData)) return sizeData;
      if (typeof sizeData === 'string') {
        try {
          return JSON.parse(sizeData);
        } catch (e) {
          console.warn('Erro ao parsear selectedSizes:', e);
          return [];
        }
      }
      return [];
    })();

    const selectedColors = (() => {
      const colorData = data.selectedColors;
      if (!colorData) return [];
      if (Array.isArray(colorData)) return colorData;
      if (typeof colorData === 'string') {
        try {
          return JSON.parse(colorData);
        } catch (e) {
          console.warn('Erro ao parsear selectedColors:', e);
          return [];
        }
      }
      return [];
    })();

    console.log('🔍 StockStep - Debug data:', {
      selectedSizes,
      selectedColors,
      colorMatrix: data.colorMatrix,
      hasColorsData: !!colorsData?.availableColors,
      existingStockEntries: data.stockEntries
    });

    // Verificar se há tamanhos e cores selecionados
    if (!selectedSizes || selectedSizes.length === 0 || !selectedColors || selectedColors.length === 0 || !colorsData?.availableColors) {
      console.log('🔍 StockStep - Condições não atendidas para criar entradas');
      setStockEntries([]);
      return;
    }

    // Criar mapa das entradas existentes para preservar quantidades
    const existingEntriesMap = new Map<string, StockEntry>();
    if (data.stockEntries && data.stockEntries.length > 0) {
      data.stockEntries.forEach((entry: StockEntry) => {
        const key = `${entry.sizeName.trim().toLowerCase()}|${entry.colorId}`;
        existingEntriesMap.set(key, entry);
      });
      console.log('🔍 StockStep - Entradas existentes encontradas:', existingEntriesMap.size);
    }

    // Criar novas entradas baseadas nos tamanhos e cores atuais
    const entries: StockEntry[] = [];
    
    // Verificar se colorMatrix está completo (tem todas as combinações)
    // Se colorMatrix existe mas está incompleto (não tem todas as combinações), usar fallback
    const hasCompleteColorMatrix = data.colorMatrix && Object.keys(data.colorMatrix).length > 0;
    let isColorMatrixComplete = false;
    
    if (hasCompleteColorMatrix) {
      // Verificar se colorMatrix tem todas as combinações esperadas
      const expectedCombinations = selectedSizes.length * selectedColors.length;
      let actualCombinations = 0;
      
      selectedSizes.forEach((sizeName: string) => {
        const colorsForSize = data.colorMatrix[sizeName] || [];
        actualCombinations += colorsForSize.length;
      });
      
      isColorMatrixComplete = actualCombinations === expectedCombinations;
      console.log('🔍 StockStep - Verificação colorMatrix:', {
        expectedCombinations,
        actualCombinations,
        isColorMatrixComplete,
        colorMatrixKeys: Object.keys(data.colorMatrix),
        colorMatrixContent: data.colorMatrix
      });
    }
    
    // Se existe colorMatrix completo, usar ela. Senão, criar combinações de todas as cores para todos os tamanhos
    if (hasCompleteColorMatrix && isColorMatrixComplete) {
      console.log('🔍 StockStep - Usando colorMatrix existente (completo)');
      // Usar colorMatrix existente
      selectedSizes.forEach((sizeName: string) => {
        const colorsForSize = data.colorMatrix[sizeName] || [];
        console.log(`🔍 StockStep - Tamanho ${sizeName}: cores`, colorsForSize);
        colorsForSize.forEach((colorId: string) => {
          // Verificar se já existe esta combinação
          const key = `${sizeName.trim().toLowerCase()}|${colorId}`;
          const existingEntry = existingEntriesMap.get(key);
          
          if (existingEntry) {
            // Preservar entrada existente com quantidade
            entries.push(existingEntry);
          } else {
            // Criar nova entrada
            const colorInfo = colorsData.availableColors.find(c => c.id === colorId);
            const colorName = colorInfo?.displayName || `Cor ${colorId.slice(0, 6)}`;
            const colorHex = colorInfo?.hexCode || '#000000';
            
            entries.push({
              sizeName,
              colorId,
              colorName,
              colorHex,
              quantity: 0
            });
          }
        });
      });
    } else {
      console.log('🔍 StockStep - Usando fallback: todas as cores para todos os tamanhos', {
        reason: hasCompleteColorMatrix ? 'colorMatrix incompleto' : 'colorMatrix não existe',
        selectedSizesCount: selectedSizes?.length || 0,
        selectedColorsCount: selectedColors?.length || 0
      });
      // Fallback: criar combinações de todas as cores para todos os tamanhos
      // Isso garante que todas as combinações sejam criadas, independente do colorMatrix
      // IMPORTANTE: Sempre usar este fallback para garantir que todas as combinações sejam criadas
      if (!selectedSizes || selectedSizes.length === 0) {
        console.error('❌ StockStep - ERRO: selectedSizes está vazio no fallback!');
      }
      if (!selectedColors || selectedColors.length === 0) {
        console.error('❌ StockStep - ERRO: selectedColors está vazio no fallback!');
      }
      if (!colorsData?.availableColors || colorsData.availableColors.length === 0) {
        console.error('❌ StockStep - ERRO: colorsData.availableColors está vazio no fallback!');
      }
      
      selectedSizes.forEach((sizeName: string) => {
        selectedColors.forEach((colorId: string) => {
          // Verificar se já existe esta combinação
          const key = `${sizeName.trim().toLowerCase()}|${colorId}`;
          const existingEntry = existingEntriesMap.get(key);
          
          if (existingEntry) {
            // Preservar entrada existente com quantidade
            entries.push(existingEntry);
            console.log(`✅ StockStep - Preservando entrada existente: ${sizeName}/${existingEntry.colorName}`);
          } else {
            // Criar nova entrada
            const colorInfo = colorsData.availableColors.find(c => c.id === colorId);
            if (!colorInfo) {
              console.error(`❌ StockStep - ERRO: Cor não encontrada no colorsData! colorId: ${colorId}`);
              return; // Pular esta cor se não for encontrada
            }
            const colorName = colorInfo.displayName || `Cor ${colorId.slice(0, 6)}`;
            const colorHex = colorInfo.hexCode || '#000000';
            
            entries.push({
              sizeName,
              colorId,
              colorName,
              colorHex,
              quantity: 0
            });
            console.log(`✅ StockStep - Criando nova entrada: ${sizeName}/${colorName}`);
          }
        });
      });
      
      console.log(`🔍 StockStep - Total de entradas criadas no fallback: ${entries.length}`);
      console.log(`🔍 StockStep - Esperado: ${selectedSizes.length * selectedColors.length} combinações`);
    }
    
    // ✅ Filtrar duplicatas (sizeName + colorId)
    const uniqueEntries = entries.filter((entry, index, self) => {
      const key = `${entry.sizeName.trim().toLowerCase()}|${entry.colorId}`;
      return index === self.findIndex(e => 
        `${e.sizeName.trim().toLowerCase()}|${e.colorId}` === key
      );
    });

    if (uniqueEntries.length !== entries.length) {
      console.warn(
        `⚠️ StockStep - Duplicatas removidas: ${entries.length - uniqueEntries.length} entradas duplicadas foram filtradas`
      );
    }
    
    console.log('🔍 StockStep - Entradas finais (preservando quantidades existentes):', uniqueEntries.length);
    console.log('🔍 StockStep - Detalhes das entradas finais:', uniqueEntries.map(e => `${e.sizeName}/${e.colorName}`));
    
    if (uniqueEntries.length === 0) {
      console.error('❌ StockStep - ERRO: Nenhuma entrada foi criada!');
      console.error('❌ StockStep - Debug completo:', {
        selectedSizes,
        selectedColors,
        colorMatrix: data.colorMatrix,
        colorsDataAvailable: !!colorsData?.availableColors,
        colorsDataCount: colorsData?.availableColors?.length || 0,
        entriesCreated: entries.length
      });
    }
    
    setStockEntries(uniqueEntries);
    
    // Atualizar dados do wizard com as novas entradas
    onUpdate({
      stockEntries: uniqueEntries,
      totalStock: uniqueEntries.reduce((sum, entry) => sum + entry.quantity, 0)
    });
  }, [data.selectedSizes, data.selectedColors, data.colorMatrix, colorsData?.availableColors, onUpdate]);

  // Calcular estoque total
  useEffect(() => {
    const total = stockEntries.reduce((sum, entry) => sum + entry.quantity, 0);
    setTotalStock(total);
  }, [stockEntries]);

  const handleQuantityChange = (index: number, quantity: number) => {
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

  // Garantir que selectedSizes e selectedColors sejam arrays (mesma lógica do useEffect)
  const selectedSizes = (() => {
    const sizeData = data.selectedSizes;
    if (!sizeData) return [];
    if (Array.isArray(sizeData)) return sizeData;
    if (typeof sizeData === 'string') {
      try {
        return JSON.parse(sizeData);
      } catch (e) {
        return [];
      }
    }
    return [];
  })();

  const selectedColors = (() => {
    const colorData = data.selectedColors;
    if (!colorData) return [];
    if (Array.isArray(colorData)) return colorData;
    if (typeof colorData === 'string') {
      try {
        return JSON.parse(colorData);
      } catch (e) {
        return [];
      }
    }
    return [];
  })();

  // Se não há tamanhos ou cores selecionados
  if (!selectedSizes || selectedSizes.length === 0 || !selectedColors || selectedColors.length === 0) {
    return (
      <div className="stock-step">
        <div className="step-header">
          <h3>Estoque</h3>
          <p>Configure as quantidades de estoque para cada combinação de tamanho e cor.</p>
        </div>
        
        <div className="no-stock-message">
          <div className="message-icon">
            <img src={ResumoEstoqueIcon} alt="Estoque" />
          </div>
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

      {/* Resumo do estoque - Linha separada */}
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

      {/* Configuração de estoque - Agrupado por cor */}
      <div className="stock-configuration">
        <h4>Configurar Quantidades</h4>
        {(() => {
          // Agrupar entradas por cor
          const groupedByColor = stockEntries.reduce((acc, entry, originalIndex) => {
            if (!acc[entry.colorId]) {
              acc[entry.colorId] = {
                colorId: entry.colorId,
                colorName: entry.colorName,
                colorHex: entry.colorHex,
                entries: []
              };
            }
            acc[entry.colorId].entries.push({ ...entry, originalIndex });
            return acc;
          }, {} as Record<string, { colorId: string; colorName: string; colorHex: string; entries: Array<StockEntry & { originalIndex: number }> }>);

          // Ordenar cores por nome
          const sortedColors = Object.values(groupedByColor).sort((a, b) => 
            a.colorName.localeCompare(b.colorName)
          );

          return (
            <div className="stock-groups">
              {sortedColors.map((colorGroup) => {
                // Ordenar tamanhos dentro de cada cor (do menor para o maior)
                const sortedEntries = colorGroup.entries.sort((a, b) => {
                  // Mapear tamanhos comuns para valores numéricos para ordenação correta
                  const sizeOrder: Record<string, number> = {
                    'PP': 0, 'P': 1, 'M': 2, 'G': 3, 'GG': 4, 'XG': 5, 'XXG': 6,
                    'XS': 0, 'S': 1, 'L': 3, 'XL': 4, 'XXL': 5, 'XXXL': 6,
                    '36': 36, '38': 38, '40': 40, '42': 42, '44': 44, '46': 46, '48': 48, '50': 50, '52': 52
                  };
                  
                  // Tentar encontrar no mapeamento primeiro
                  const aOrder = sizeOrder[a.sizeName.toUpperCase()];
                  const bOrder = sizeOrder[b.sizeName.toUpperCase()];
                  
                  if (aOrder !== undefined && bOrder !== undefined) {
                    return aOrder - bOrder; // Ordem crescente (menor para maior)
                  }
                  
                  // Se não estiver no mapeamento, tentar como número
                  const aNum = parseInt(a.sizeName);
                  const bNum = parseInt(b.sizeName);
                  if (!isNaN(aNum) && !isNaN(bNum)) {
                    return aNum - bNum; // Ordem crescente (menor para maior)
                  }
                  
                  // Fallback: ordenação alfabética
                  return a.sizeName.localeCompare(b.sizeName);
                });

                return (
                  <div key={colorGroup.colorId} className="stock-color-group">
                    <div className="color-group-header">
                      <div 
                        className="color-group-preview" 
                        style={{ backgroundColor: colorGroup.colorHex }}
                      ></div>
                      <h5 className="color-group-name">{colorGroup.colorName}</h5>
                    </div>
                    <div className="stock-grid">
                      {sortedEntries.map((entry) => {
                        const index = entry.originalIndex;
                        return (
                          <div key={`${entry.sizeName}-${entry.colorId}`} className="stock-entry">
                            <div className="entry-info">
                              <div className="size-info">
                                <span className="size-label">Tamanho:</span>
                                <span className="size-value">{entry.sizeName}</span>
                              </div>
                            </div>
                            
                            <div className="quantity-control">
                              <label htmlFor={`quantity-${index}`}>
                                Quantidade:
                              </label>
                              <div className="quantity-input-group">
                                <button
                                  type="button"
                                  className="quantity-btn decrease"
                                  onClick={() => handleQuantityChange(index, entry.quantity - 1)}
                                  disabled={entry.quantity <= 0}
                                >
                                  -
                                </button>
                                <input
                                  type="number"
                                  id={`quantity-${index}`}
                                  className="quantity-input"
                                  value={entry.quantity}
                                  onChange={(e) => handleQuantityChange(index, parseInt(e.target.value) || 0)}
                                  min="0"
                                  max="999"
                                />
                                <button
                                  type="button"
                                  className="quantity-btn increase"
                                  onClick={() => handleQuantityChange(index, entry.quantity + 1)}
                                >
                                  +
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          );
        })()}
      </div>

      {/* Validação */}
      {totalStock === 0 && (
        <div className="validation-message">
          <p>Defina pelo menos uma quantidade de estoque para continuar</p>
        </div>
      )}
    </div>
  );
};

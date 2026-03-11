import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useProductColors } from '@hooks/product/use-product-colors';
import { getColorDisplayName } from '@lib/colors';
import { sortSizesAscending } from '@utils/sortSizes';
import { supabase } from '@lib/supabase';
import { ColorChip } from '@components/ui/ColorChip';

const COLOR_GROUP_LABELS: Record<string, string> = {
  'preto': 'Preto',
  'branco': 'Branco & Off-white',
  'cinza': 'Cinza & Grafite',
  'bege-nude': 'Bege & Nude',
  'marrom-terrosos': 'Marrom & Terrosos',
  'azul-marinho': 'Azul Marinho',
  'azul': 'Azul',
  'verde': 'Verde',
  'amarelo-laranja': 'Amarelo & Laranja',
  'vermelho': 'Vermelho & Coral',
  'vinho-roxo': 'Vinho & Roxo',
  'rosa': 'Rosa',
  'metalicos': 'Dourado & Prata',
};
const COLOR_GROUP_ORDER = ['preto','branco','cinza','bege-nude','marrom-terrosos','azul-marinho','azul','verde','amarelo-laranja','vermelho','vinho-roxo','rosa','metalicos'];

const QUICK_PALETTE = [
  '#000000', '#FFFFFF', '#6B7280', '#D1D5DB',
  '#EF4444', '#F97316', '#EAB308', '#22C55E',
  '#3B82F6', '#8B5CF6', '#EC4899', '#14B8A6',
  '#78350F', '#BE123C', '#1E3A5F', '#4A7C59',
];

interface StepProps {
  data: any;
  onUpdate: (data: any) => void;
  onNext?: () => void;
  onPrevious?: () => void;
  errors?: any;
  isLoading?: boolean;
}

export const ColorStep: React.FC<StepProps> = ({
  data,
  onUpdate,
  onNext,
  onPrevious
}) => {
  const [selectedColors, setSelectedColors] = useState<string[]>(data.selectedColors || []);
  const [colorMatrix, setColorMatrix] = useState<{[sizeName: string]: string[]}>(data.colorMatrix || {});
  const [showCreateColor, setShowCreateColor] = useState(false);
  const [newColorName, setNewColorName] = useState('');
  const [newColorHex, setNewColorHex] = useState('#000000');
  const [colorInUseModal, setColorInUseModal] = useState<{ show: boolean; colorName: string }>({ show: false, colorName: '' });
  const [createErrorMessage, setCreateErrorMessage] = useState('');
  const matrixContainerRef = useRef<HTMLDivElement>(null);

  // Quebra de página por resolução: mobile 2, tablet 4, desktop ≥5 cores por tabela
  const getColumnsPerPage = (width: number): number => {
    if (width < 768) return 2;   // mobile
    if (width < 1024) return 4;  // tablet
    return 5;                    // desktop (pelo menos 5 cores antes da quebra)
  };
  const [columnsPerPage, setColumnsPerPage] = useState(() => getColumnsPerPage(typeof window !== 'undefined' ? window.innerWidth : 1024));

  useEffect(() => {
    const update = () => setColumnsPerPage(getColumnsPerPage(window.innerWidth));
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);

  // Hook para gerenciar cores (usando sellerId do wizard)
  const {
    colorsData,
    isLoading: loadingColors,
    error: colorsError,
    createCustomColor,
    deleteCustomColor,
    isCreatingColor,
    isDeletingColor,
    createColorError
  } = useProductColors(data.sellerId);

  // Verificar se sellerId está disponível
  useEffect(() => {
    if (!data.sellerId) {
      console.warn('⚠️ ColorStep - sellerId não está disponível:', data);
    }
  }, [data.sellerId]);

  // Sincronizar estado local quando dados do wizard mudarem (importante para edição)
  // Usar useRef para rastrear se já sincronizou para evitar loops
  const hasSyncedRef = useRef(false);
  const isUserEditingRef = useRef(false);
  
  useEffect(() => {
    // Só sincronizar uma vez quando os dados forem carregados inicialmente
    // Não sincronizar se o usuário já começou a editar (para permitir remoção de cores)
    if (!hasSyncedRef.current && !isUserEditingRef.current) {
      if (data.selectedColors && Array.isArray(data.selectedColors) && data.selectedColors.length > 0) {
        console.log('🎨 ColorStep - Sincronizando cores selecionadas (inicial):', data.selectedColors);
        setSelectedColors(data.selectedColors);
        hasSyncedRef.current = true;
      }
      if (data.colorMatrix && Object.keys(data.colorMatrix).length > 0) {
        console.log('🎨 ColorStep - Sincronizando matriz de cores (inicial):', data.colorMatrix);
        setColorMatrix(data.colorMatrix);
        hasSyncedRef.current = true;
      }
    }
  }, [data.selectedColors, data.colorMatrix]);

  // Inicializar matriz de cores quando tamanhos mudarem
  // Só atualizar automaticamente se o usuário não estiver editando manualmente
  useEffect(() => {
    if (data.selectedSizes && data.selectedSizes.length > 0 && selectedColors.length > 0 && !isUserEditingRef.current) {
      const initialMatrix: {[sizeName: string]: string[]} = {};
      let needsUpdate = false;
      
      data.selectedSizes.forEach((size: string) => {
        // Se já existe dados para este tamanho, verificar se está completo
        if (data.colorMatrix?.[size] && Array.isArray(data.colorMatrix[size])) {
          const existingColors = data.colorMatrix[size];
          // Verificar se todas as cores selecionadas estão presentes
          const missingColors = selectedColors.filter(colorId => !existingColors.includes(colorId));
          
          if (missingColors.length > 0) {
            // Adicionar cores faltantes
            initialMatrix[size] = [...existingColors, ...missingColors];
            needsUpdate = true;
            console.log(`🎨 ColorStep - Adicionando cores faltantes para tamanho ${size}:`, missingColors);
          } else {
            // Manter cores existentes
            initialMatrix[size] = [...existingColors];
          }
        } else {
          // Preencher automaticamente com todas as cores selecionadas
          initialMatrix[size] = [...selectedColors];
          needsUpdate = true;
          console.log(`🎨 ColorStep - Inicializando tamanho ${size} com todas as cores:`, selectedColors);
        }
      });
      
      // Verificar se há tamanhos novos que não estão no colorMatrix
      const existingSizes = Object.keys(data.colorMatrix || {});
      const newSizes = data.selectedSizes.filter((size: string) => !existingSizes.includes(size));
      if (newSizes.length > 0) {
        newSizes.forEach((size: string) => {
          initialMatrix[size] = [...selectedColors];
          needsUpdate = true;
          console.log(`🎨 ColorStep - Adicionando novo tamanho ${size} com todas as cores:`, selectedColors);
        });
      }
      
      if (needsUpdate || Object.keys(initialMatrix).length !== Object.keys(data.colorMatrix || {}).length) {
        setColorMatrix(initialMatrix);
        // Atualizar dados do wizard
        onUpdate({
          selectedColors: selectedColors,
          colorMatrix: initialMatrix
        });
      }
    }
  }, [data.selectedSizes, selectedColors, data.colorMatrix, onUpdate]);

  const handleColorToggle = (colorId: string) => {
    // Marcar que o usuário está editando para evitar re-sincronização
    isUserEditingRef.current = true;
    
    const newSelectedColors = selectedColors.includes(colorId) 
      ? selectedColors.filter(id => id !== colorId)
      : [...selectedColors, colorId];
    
    setSelectedColors(newSelectedColors);
    
    // Atualizar matriz: se adicionando cor, adicionar a todos os tamanhos
    // Se removendo cor, remover de todos os tamanhos
    const newColorMatrix = { ...colorMatrix };
    Object.keys(newColorMatrix).forEach(sizeName => {
      if (newSelectedColors.includes(colorId)) {
        // Adicionando cor: adicionar a todos os tamanhos se não estiver
        if (!newColorMatrix[sizeName].includes(colorId)) {
          newColorMatrix[sizeName] = [...newColorMatrix[sizeName], colorId];
        }
      } else {
        // Removendo cor: remover de todos os tamanhos
        newColorMatrix[sizeName] = newColorMatrix[sizeName].filter(id => id !== colorId);
      }
    });
    
    setColorMatrix(newColorMatrix);
    
    // Manter colorVariants em sync com selectedColors para o save persistir corretamente
    const availableColorsList = colorsData?.availableColors || [];
    const newColorVariants = newSelectedColors
      .map((id) => {
        const c = availableColorsList.find((co: { id: string }) => co.id === id);
        return c ? { name: c.name, hex: c.hexCode, image: null } : null;
      })
      .filter(Boolean) as Array<{ name: string; hex: string; image: null }>;

    // Remover do estoque (stockEntries) as linhas da cor que foi desmarcada, para o save
    // apagar no banco e a cor não aparecer em outros mapeamentos
    const isRemovingColor = !newSelectedColors.includes(colorId);
    const newStockEntries = isRemovingColor && Array.isArray(data.stockEntries)
      ? data.stockEntries.filter((e: any) => e.colorId !== colorId)
      : data.stockEntries;

    onUpdate({
      selectedColors: newSelectedColors,
      colorMatrix: newColorMatrix,
      colorVariants: newColorVariants,
      ...(isRemovingColor && newStockEntries !== undefined && { stockEntries: newStockEntries })
    });
  };

  const handleSizeColorToggle = (sizeName: string, colorId: string) => {
    // Marcar que o usuário está editando para evitar re-sincronização
    isUserEditingRef.current = true;
    
    // Permitir tanto adicionar quanto remover combinações
    const newColorMatrix = {
      ...colorMatrix,
      [sizeName]: colorMatrix[sizeName]?.includes(colorId)
        ? colorMatrix[sizeName].filter(id => id !== colorId)
        : [...(colorMatrix[sizeName] || []), colorId]
    };
    
    setColorMatrix(newColorMatrix);
    
    // Atualizar dados automaticamente
    onUpdate({
      selectedColors: selectedColors,
      colorMatrix: newColorMatrix
    });
  };

  const handleCreateColor = async () => {
    if (!newColorName.trim() || !newColorHex) return;

    if (!data.sellerId) {
      console.error('Erro: Seller ID não está disponível');
      setCreateErrorMessage('Não foi possível identificar o vendedor. Por favor, recarregue a página.');
      return;
    }

    try {
      await createCustomColor({
        name: newColorName.trim(),
        hexCode: newColorHex
      });

      setNewColorName('');
      setNewColorHex('#000000');
      setShowCreateColor(false);
      setCreateErrorMessage('');
    } catch (error: any) {
      console.error('Erro ao criar cor:', error);
      const errorMessage = error?.message || error?.error?.message || 'Erro ao criar cor. Tente novamente.';
      setCreateErrorMessage(errorMessage);
    }
  };

  const handleDeleteColor = async (colorId: string) => {
    try {
      // Verificar se a cor está sendo usada em produtos ATIVOS (não arquivados)
      // Usar inner join para excluir automaticamente entradas com produtos deletados
      const { data: inventoryUsages, error: checkError } = await supabase
        .from('product_inventory')
        .select('id, product:products!inner(id, status)')
        .eq('seller_custom_color_id', colorId);

      if (checkError) {
        console.error('Erro ao verificar uso da cor:', checkError);
      }

      // Filtrar apenas produtos não arquivados (Supabase pode retornar product como objeto ou array)
      const activeUsages = (inventoryUsages || []).filter(inv => {
        const raw = inv.product;
        const product = Array.isArray(raw) ? raw[0] : raw;
        const typed = product as { id: string; status: string } | null | undefined;
        return typed && typed.status !== 'ARCHIVED';
      });

      if (activeUsages.length > 0) {
        // Buscar o nome da cor para exibir no modal
        const availableColorsList = colorsData?.availableColors || [];
        const color = availableColorsList.find((c: any) => c.id === colorId);
        setColorInUseModal({ show: true, colorName: color?.name || 'esta cor' });
        return;
      }

      await deleteCustomColor(colorId);
      const newSelectedColors = selectedColors.filter(id => id !== colorId);
      const newColorMatrix = { ...colorMatrix };
      Object.keys(newColorMatrix).forEach(size => {
        newColorMatrix[size] = newColorMatrix[size].filter(id => id !== colorId);
      });
      setSelectedColors(newSelectedColors);
      setColorMatrix(newColorMatrix);
      const availableColorsList = colorsData?.availableColors || [];
      const newColorVariants = newSelectedColors
        .map((id) => {
          const c = availableColorsList.find((co: { id: string }) => co.id === id);
          return c ? { name: c.name, hex: c.hexCode, image: null } : null;
        })
        .filter(Boolean) as Array<{ name: string; hex: string; image: null }>;
      const newStockEntries = Array.isArray(data.stockEntries)
        ? data.stockEntries.filter((e: any) => e.colorId !== colorId)
        : data.stockEntries;
      onUpdate({
        selectedColors: newSelectedColors,
        colorMatrix: newColorMatrix,
        colorVariants: newColorVariants,
        ...(newStockEntries !== undefined && { stockEntries: newStockEntries })
      });
    } catch (error) {
      console.error('Erro ao deletar cor:', error);
    }
  };


  // Se não há cores disponíveis
  if (colorsData && !colorsData.hasColors) {
    return (
      <div className="color-step">
        <div className="step-header">
          <h3>Cores</h3>
          <p>Nenhuma cor disponível no sistema</p>
        </div>

        <div className="no-colors-message">
          <div className="message-icon">🎨</div>
          <h4>Nenhuma cor disponível</h4>
          <p>Entre em contato com o suporte para configurar cores no sistema.</p>
        </div>

        <div className="step-navigation">
          <button 
            type="button" 
            className="btn-secondary"
            onClick={onPrevious}
          >
            ← Anterior
          </button>
          <button 
            type="button" 
            className="btn-primary"
            onClick={onNext}
          >
            Pular passo →
          </button>
        </div>
      </div>
    );
  }

  if (loadingColors) {
    return (
      <div className="color-step">
        <div className="step-header">
          <h3>Cores</h3>
          <p>Carregando cores disponíveis...</p>
        </div>
        <div className="loading-spinner">
          <div className="spinner"></div>
        </div>
      </div>
    );
  }

  if (colorsError) {
    return (
      <div className="color-step">
        <div className="step-header">
          <h3>Cores</h3>
          <p>Erro ao carregar cores</p>
        </div>
        <div className="error-message">
          <p>Erro: {colorsError.message}</p>
        </div>
      </div>
    );
  }

  const availableColors = colorsData?.availableColors || [];

  // Debug: verificar se cores estão carregando
  console.log('🎨 ColorStep - Debug:', {
    hasColorsData: !!colorsData,
    availableColorsCount: availableColors.length,
    selectedColorsCount: selectedColors.length,
    selectedColors: selectedColors,
    sellerId: data.sellerId,
    loadingColors,
    colorsError: colorsError ? (typeof colorsError === 'object' && colorsError !== null && 'message' in colorsError ? (colorsError as any).message : String(colorsError)) : undefined
  });

  return (
    <div className="color-step">
      <div className="step-header">
        <h3>Cores</h3>
        <p>Selecione as cores disponíveis para este produto</p>
      </div>

      {/* Bandeja de seleção */}
      {selectedColors.length > 0 && (
        <div className="color-selection-tray">
          <span>{selectedColors.length} {selectedColors.length === 1 ? 'cor selecionada' : 'cores selecionadas'}</span>
          <div className="tray-swatches">
            {selectedColors.map(id => {
              const c = availableColors.find(x => x.id === id);
              return c ? (
                <span
                  key={id}
                  className="tray-swatch"
                  style={{ backgroundColor: c.hexCode }}
                  title={c.displayName}
                />
              ) : null;
            })}
          </div>
        </div>
      )}

      {/* Cores padrão agrupadas por família */}
      {(() => {
        const standardColors = availableColors.filter(c => !c.isCustom);
        const customColors = availableColors.filter(c => c.isCustom);

        const groupedColors: Record<string, typeof standardColors> = {};
        standardColors.forEach(color => {
          const group = color.colorGroup || 'outros';
          if (!groupedColors[group]) groupedColors[group] = [];
          groupedColors[group].push(color);
        });

        return (
          <>
            {COLOR_GROUP_ORDER.map(group => {
              const colors = groupedColors[group];
              if (!colors?.length) return null;
              return (
                <div key={group} className="color-group">
                  <span className="color-group__label">{COLOR_GROUP_LABELS[group]}</span>
                  <div className="color-group__chips">
                    {colors.map(color => (
                      <ColorChip
                        key={color.id}
                        id={color.id}
                        hexCode={color.hexCode}
                        displayName={color.displayName}
                        isSelected={selectedColors.includes(color.id)}
                        onClick={handleColorToggle}
                      />
                    ))}
                  </div>
                </div>
              );
            })}

            {/* Cores customizadas do vendedor */}
            <div className="color-group color-group--custom">
              <div className="color-group__header">
                <span className="color-group__label">Minhas Cores</span>
                <button
                  type="button"
                  className="btn-create-color"
                  onClick={() => { setShowCreateColor(true); setCreateErrorMessage(''); }}
                >
                  + Criar
                </button>
              </div>
              <div className="color-group__chips">
                {customColors.map(color => (
                  <ColorChip
                    key={color.id}
                    id={color.id}
                    hexCode={color.hexCode}
                    displayName={color.displayName}
                    isSelected={selectedColors.includes(color.id)}
                    onClick={handleColorToggle}
                    isDeletable={true}
                    onDelete={handleDeleteColor}
                  />
                ))}
              </div>
            </div>
          </>
        );
      })()}

      {/* Matriz tamanho x cor – quebra em várias tabelas quando muitas cores */}
      {selectedColors.length > 0 && data.selectedSizes && data.selectedSizes.length > 0 && (
        <div className="color-matrix" ref={matrixContainerRef}>
          <h4>Configure por combinação de tamanho e cor</h4>
          <p className="matrix-description">
            Marque as combinações conforme desejar.
          </p>
          {(() => {
            const SIZE_COL = 120;
            const COLOR_COL = 100;
            const COLOR_COL_SINGLE = 200;
            const chunks: string[][] = [];
            for (let i = 0; i < selectedColors.length; i += columnsPerPage) {
              chunks.push(selectedColors.slice(i, i + columnsPerPage));
            }
            return chunks.map((colorChunk, chunkIndex) => {
              const colorColWidth = colorChunk.length === 1 ? COLOR_COL_SINGLE : COLOR_COL;
              const tableWidth = SIZE_COL + colorChunk.length * colorColWidth;
              return (
                <div
                  key={chunkIndex}
                  className="matrix-table-wrapper"
                  style={{
                    '--color-columns': colorChunk.length,
                    '--color-column-width': `${colorColWidth}px`
                  } as React.CSSProperties}
                >
                  <div
                    className="matrix-table"
                    style={{
                      width: tableWidth,
                      minWidth: tableWidth,
                      maxWidth: tableWidth
                    }}
                  >
                    <div className="matrix-header">
                      <div className="size-column">Tamanho</div>
                      {colorChunk.map(colorId => {
                        const color = availableColors.find(c => c.id === colorId);
                        return color ? (
                          <div key={colorId} className="color-column">
                            <div className="color-preview" style={{ backgroundColor: color.hexCode }}></div>
                            <span className="color-name">{getColorDisplayName(color.displayName)}</span>
                          </div>
                        ) : null;
                      })}
                    </div>
                    {sortSizesAscending(data.selectedSizes).map((size: string) => (
                      <div key={size} className="matrix-row">
                        <div className="size-column">{size}</div>
                        {colorChunk.map(colorId => (
                          <div key={colorId} className="color-column">
                            <input
                              type="checkbox"
                              checked={colorMatrix[size]?.includes(colorId) || false}
                              onChange={() => handleSizeColorToggle(size, colorId)}
                            />
                          </div>
                        ))}
                      </div>
                    ))}
                  </div>
                </div>
              );
            });
          })()}
        </div>
      )}

      {/* Validação */}
      {selectedColors.length === 0 && (
        <div className="validation-message">
          <p>Selecione pelo menos uma cor para continuar</p>
        </div>
      )}

      {/* Modal: criar cor customizada */}
      {showCreateColor && createPortal(
        <div
          className="custom-color-modal-overlay"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) {
              setShowCreateColor(false);
              setNewColorName('');
              setNewColorHex('#000000');
              setCreateErrorMessage('');
            }
          }}
        >
          <div className="custom-color-modal" onMouseDown={(e) => e.stopPropagation()}>
            <div className="custom-color-modal-header">
              <h3>Nova cor customizada</h3>
              <button
                type="button"
                className="custom-color-modal-close"
                onClick={() => {
                  setShowCreateColor(false);
                  setNewColorName('');
                  setNewColorHex('#000000');
                  setCreateErrorMessage('');
                }}
                aria-label="Fechar"
              >
                ✕
              </button>
            </div>

            {/* Preview da cor com o nome */}
            <div className="custom-color-preview-large" style={{ backgroundColor: newColorHex }}>
              <span className="custom-color-preview-label">
                {newColorName.trim() || 'Prévia da cor'}
              </span>
            </div>

            {/* Paleta de cores rápidas */}
            <div className="custom-color-quick-palette">
              <p>Cores rápidas:</p>
              <div className="quick-palette-grid">
                {QUICK_PALETTE.map(hex => (
                  <button
                    key={hex}
                    type="button"
                    className={`quick-palette-color ${newColorHex.toUpperCase() === hex.toUpperCase() ? 'selected' : ''}`}
                    style={{ backgroundColor: hex }}
                    onClick={() => setNewColorHex(hex)}
                    title={hex}
                  />
                ))}
              </div>
            </div>

            <div className="custom-color-inputs">
              <div className="form-group">
                <label htmlFor="colorModalName">Nome da cor:</label>
                <input
                  type="text"
                  id="colorModalName"
                  value={newColorName}
                  onChange={(e) => setNewColorName(e.target.value)}
                  placeholder="Ex: Azul Marinho"
                  maxLength={50}
                  autoFocus
                />
              </div>

              <div className="form-group">
                <label htmlFor="colorModalHex">Cor (hex):</label>
                <div className="color-input-group">
                  <input
                    type="color"
                    id="colorModalHex"
                    value={newColorHex}
                    onChange={(e) => setNewColorHex(e.target.value)}
                    className="color-picker"
                  />
                  <input
                    type="text"
                    value={newColorHex}
                    onChange={(e) => setNewColorHex(e.target.value)}
                    placeholder="#000000"
                    className="hex-input"
                    maxLength={7}
                  />
                </div>
              </div>
            </div>

            {(createErrorMessage || createColorError) && (
              <div className="form-error">
                {createErrorMessage || (createColorError instanceof Error
                  ? createColorError.message
                  : 'Erro ao criar cor. Verifique se o nome já existe ou tente novamente.')}
              </div>
            )}

            <div className="custom-color-modal-actions">
              <button
                type="button"
                className="btn-secondary"
                onClick={() => {
                  setShowCreateColor(false);
                  setNewColorName('');
                  setNewColorHex('#000000');
                  setCreateErrorMessage('');
                }}
              >
                Cancelar
              </button>
              <button
                type="button"
                className="btn-primary"
                onClick={handleCreateColor}
                disabled={!newColorName.trim() || isCreatingColor}
              >
                {isCreatingColor ? 'Criando...' : 'Criar cor'}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Modal: cor custom em uso */}
      {colorInUseModal.show && (
        <div
          className="alert-modal-overlay"
          onMouseDown={(e) => { if (e.target === e.currentTarget) setColorInUseModal({ show: false, colorName: '' }); }}
        >
          <div className="alert-modal-content alert-modal-warning" onMouseDown={(e) => e.stopPropagation()}>
            <button
              className="alert-modal-close"
              onClick={() => setColorInUseModal({ show: false, colorName: '' })}
              aria-label="Fechar"
              type="button"
            >
              ✕
            </button>
            <div className="alert-modal-icon-wrapper">
              <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ color: '#f59e0b' }}>
                <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
              </svg>
            </div>
            <div className="alert-modal-text">
              <h3 className="alert-modal-title">Cor em uso</h3>
              <p className="alert-modal-message">
                A cor <strong>"{colorInUseModal.colorName}"</strong> está sendo utilizada em produtos do seu inventário e não pode ser excluída.
                Para removê-la, primeiro edite os produtos que a utilizam e troque a cor.
              </p>
            </div>
            <div className="alert-modal-buttons">
              <button
                type="button"
                className="alert-modal-button"
                onClick={() => setColorInUseModal({ show: false, colorName: '' })}
              >
                Entendido
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

import React, { useState, useRef, useCallback } from 'react';
import { compressProductImage, needsCompression, formatFileSize } from '@utils/image-compressor';
import { useProductColors } from '@hooks/product/use-product-colors';
import s from './ImageUploadStep.module.css';

// Import dos ícones
import DicaIcon from '@assets/Icons/Cadastro de Produto/Dica.svg?url';
import ImagensProdutoIcon from '@assets/Icons/Cadastro de Produto/Imagens do produto.svg?url';

interface StepProps {
  data: any;
  onUpdate: (data: any) => void;
  onNext?: () => void;
  onPrevious?: () => void;
  errors?: any;
  isLoading?: boolean;
}

interface UploadedImage {
  id: string; // ID temporário local
  file: File;
  preview: string;
  isMain: boolean;
  colorId?: string;
  colorName?: string;
}

interface ColorInfo {
  id: string;
  name: string;
  hex: string;
}

export const ImageUploadStep: React.FC<StepProps> = ({
  data,
  onUpdate
}) => {
  // Estado local - sincronizar com dados do wizard
  const [uploadedImages, setUploadedImages] = useState<UploadedImage[]>(
    data.productImages || []
  );
  const [dragActive, setDragActive] = useState(false);
  const [isCompressing, setIsCompressing] = useState(false);
  const [compressionProgress, setCompressionProgress] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Pill de cor ativa: 'default' ou colorId
  const [activePill, setActivePill] = useState<string>('default');

  // Ordem das imagens por cor: { default: [0,1,2,3], colorId: [2,0,1,3] }
  const [colorImageOrder, setColorImageOrder] = useState<Record<string, number[]>>(
    data.colorImageOrder || {}
  );

  // Drag-and-drop reorder state
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);

  // Buscar cores disponíveis
  const { colorsData } = useProductColors(data.sellerId);

  // Resolver cores selecionadas com nome e hex
  const selectedColorInfos: ColorInfo[] = React.useMemo(() => {
    if (!data.selectedColors || !Array.isArray(data.selectedColors) || data.selectedColors.length === 0) {
      return [];
    }
    if (!colorsData?.availableColors) return [];

    return data.selectedColors
      .map((colorId: string) => {
        const color = colorsData.availableColors.find((c: any) => c.id === colorId);
        if (!color) return null;
        return { id: color.id, name: color.displayName || color.name, hex: color.hexCode };
      })
      .filter(Boolean) as ColorInfo[];
  }, [data.selectedColors, colorsData]);

  // Obter a ordem atual das imagens para a pill ativa
  const getCurrentOrder = useCallback((): number[] => {
    const imageCount = uploadedImages.length;
    if (imageCount === 0) return [];

    const defaultOrder = Array.from({ length: imageCount }, (_, i) => i);

    if (activePill === 'default') {
      return colorImageOrder['default'] || defaultOrder;
    }

    return colorImageOrder[activePill] || colorImageOrder['default'] || defaultOrder;
  }, [activePill, colorImageOrder, uploadedImages.length]);

  // Imagens ordenadas conforme a pill ativa
  const orderedImages = React.useMemo(() => {
    const order = getCurrentOrder();
    return order
      .filter(idx => idx < uploadedImages.length)
      .map(idx => ({ ...uploadedImages[idx], originalIndex: idx }));
  }, [getCurrentOrder, uploadedImages]);

  // Sincronizar estado local com dados do wizard quando mudarem
  React.useEffect(() => {
    if (data.productImages) {
      setUploadedImages(data.productImages);
    }
  }, [data.productImages]);

  // Sincronizar colorImageOrder do wizard
  React.useEffect(() => {
    if (data.colorImageOrder) {
      setColorImageOrder(data.colorImageOrder);
    }
  }, [data.colorImageOrder]);

  // Carregar imagens duplicadas se existirem (apenas uma vez)
  const hasLoadedDuplicationImages = React.useRef(false);

  React.useEffect(() => {
    let imagesToLoad = data.duplicationImages;

    if ((!imagesToLoad || imagesToLoad.length === 0) && !hasLoadedDuplicationImages.current) {
      const localStorageImages = localStorage.getItem('product_duplication_images');
      if (localStorageImages) {
        try {
          imagesToLoad = JSON.parse(localStorageImages);
        } catch (error) {
          console.error('Erro ao parsear imagens do localStorage:', error);
        }
      }
    }

    if (
      imagesToLoad &&
      Array.isArray(imagesToLoad) &&
      imagesToLoad.length > 0 &&
      uploadedImages.length === 0 &&
      !hasLoadedDuplicationImages.current
    ) {
      hasLoadedDuplicationImages.current = true;

      const loadDuplicationImages = async () => {
        const loadedImages: UploadedImage[] = [];

        let primaryIndex = -1;
        for (let i = 0; i < imagesToLoad.length; i++) {
          if (imagesToLoad[i].isPrimary === true) {
            primaryIndex = i;
            break;
          }
        }
        if (primaryIndex === -1) primaryIndex = 0;

        for (let i = 0; i < imagesToLoad.length; i++) {
          const imgData = imagesToLoad[i];
          try {
            if (!imgData.url || typeof imgData.url !== 'string') continue;

            const response = await fetch(imgData.url);
            if (!response.ok) continue;

            const blob = await response.blob();
            const file = new File([blob], `copied_${Date.now()}_${i}.jpg`, { type: blob.type || 'image/jpeg' });
            const preview = URL.createObjectURL(file);
            const isMain = i === primaryIndex;

            loadedImages.push({
              id: `temp_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
              file,
              preview,
              isMain,
            });
          } catch (error) {
            console.error(`Erro ao carregar imagem duplicada ${i + 1}:`, error);
          }
        }

        if (loadedImages.length > 0) {
          setUploadedImages(loadedImages);
          onUpdate({ productImages: loadedImages });
          onUpdate({ duplicationImages: undefined });
          localStorage.removeItem('product_duplication_images');
        }
      };

      loadDuplicationImages();
    }
  }, [data.duplicationImages, uploadedImages.length, onUpdate]);

  const MAX_IMAGES = 3 + 2 * selectedColorInfos.length;
  const MIN_IMAGES = 2;

  const canProceed = uploadedImages.length >= MIN_IMAGES && uploadedImages.length <= MAX_IMAGES;

  // Preparar imagem localmente (sem upload para o banco)
  const handleImageUpload = async (files: FileList) => {
    const fileArray = Array.from(files);
    setIsCompressing(true);

    const newImages: UploadedImage[] = [];
    const currentImagesCount = uploadedImages.length;
    const hasExistingMain = uploadedImages.some(img => img.isMain);

    for (let i = 0; i < fileArray.length; i++) {
      const file = fileArray[i];

      if (currentImagesCount + newImages.length >= MAX_IMAGES) {
        alert(`Maximo de ${MAX_IMAGES} imagens atingido`);
        break;
      }

      try {
        if (!file.type.startsWith('image/')) {
          alert('Por favor, selecione apenas arquivos de imagem');
          continue;
        }

        const maxSize = 50 * 1024 * 1024;
        if (file.size > maxSize) {
          alert(`Arquivo muito grande: ${formatFileSize(file.size)}. Maximo permitido: 50MB`);
          continue;
        }

        setCompressionProgress(`Processando imagem ${i + 1} de ${fileArray.length}...`);

        let processedFile = file;

        if (needsCompression(file, 2)) {
          try {
            const result = await compressProductImage(file, {
              maxSizeMB: 2,
              maxWidthOrHeight: 2048,
              quality: 0.85
            });
            processedFile = result.compressedFile;
            if (!processedFile.type || !processedFile.type.startsWith('image/')) {
              throw new Error('Tipo MIME perdido na compressao');
            }
          } catch {
            processedFile = file;
          }
        }

        let finalFile = processedFile;
        if (!processedFile.type || !processedFile.type.startsWith('image/')) {
          const ext = file.name.split('.').pop()?.toLowerCase();
          const mimeType = ext === 'png' ? 'image/png' :
                          ext === 'jpg' || ext === 'jpeg' ? 'image/jpeg' :
                          ext === 'webp' ? 'image/webp' :
                          ext === 'gif' ? 'image/gif' : 'image/jpeg';
          finalFile = new File([processedFile], processedFile.name, { type: mimeType, lastModified: Date.now() });
        }

        const preview = URL.createObjectURL(finalFile);
        const isMain = !hasExistingMain && newImages.length === 0 && currentImagesCount === 0;

        newImages.push({
          id: `temp_${Date.now()}_${i}_${Math.random().toString(36).substr(2, 9)}`,
          file: finalFile,
          preview,
          isMain,
        });
      } catch (error) {
        console.error(`Erro ao processar imagem ${i + 1}:`, error);
      }
    }

    if (newImages.length > 0) {
      setUploadedImages(prev => {
        const updatedImages = [...prev, ...newImages];
        // Atualizar ordem default para incluir novas imagens
        const newDefaultOrder = Array.from({ length: updatedImages.length }, (_, i) => i);
        const newColorImageOrder = { ...colorImageOrder, default: newDefaultOrder };
        setColorImageOrder(newColorImageOrder);
        onUpdate({ productImages: updatedImages, colorImageOrder: newColorImageOrder });
        return updatedImages;
      });
    } else if (fileArray.length > 0) {
      alert('Nenhuma imagem pode ser processada. Verifique se os arquivos sao imagens validas.');
    }

    setIsCompressing(false);
    setCompressionProgress('');
  };

  // Remover imagem
  const handleRemoveImage = (imageId: string) => {
    const imageToRemove = uploadedImages.find(img => img.id === imageId);
    if (imageToRemove && imageToRemove.preview.startsWith('blob:')) {
      URL.revokeObjectURL(imageToRemove.preview);
    }

    setUploadedImages(prev => {
      const removedIndex = prev.findIndex(img => img.id === imageId);
      const updatedImages = prev.filter(img => img.id !== imageId);

      // Recalcular todas as ordens removendo o indice e ajustando
      const newColorImageOrder: Record<string, number[]> = {};
      for (const [key, order] of Object.entries(colorImageOrder)) {
        newColorImageOrder[key] = order
          .filter(idx => idx !== removedIndex)
          .map(idx => idx > removedIndex ? idx - 1 : idx);
      }

      // Garantir default atualizado
      if (!newColorImageOrder['default']) {
        newColorImageOrder['default'] = Array.from({ length: updatedImages.length }, (_, i) => i);
      }

      setColorImageOrder(newColorImageOrder);
      onUpdate({ productImages: updatedImages, colorImageOrder: newColorImageOrder });
      return updatedImages;
    });
  };

  // Definir imagem principal (sempre na ordem default, posicao 1)
  const handleSetMainImage = (imageId: string) => {
    setUploadedImages(prev => {
      const updatedImages = prev.map(img => ({
        ...img,
        isMain: img.id === imageId
      }));
      onUpdate({ productImages: updatedImages });
      return updatedImages;
    });
  };

  // --- Drag-and-drop para reordenar ---
  const handleReorderDragStart = (e: React.DragEvent, index: number) => {
    setDraggedIndex(index);
    e.dataTransfer.effectAllowed = 'move';
    // Necessario para Firefox
    e.dataTransfer.setData('text/plain', String(index));
  };

  const handleReorderDragOver = (e: React.DragEvent, index: number) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    setDragOverIndex(index);
  };

  const handleReorderDrop = (e: React.DragEvent, dropIndex: number) => {
    e.preventDefault();
    if (draggedIndex === null || draggedIndex === dropIndex) {
      setDraggedIndex(null);
      setDragOverIndex(null);
      return;
    }

    const currentOrder = getCurrentOrder();
    const newOrder = [...currentOrder];
    const [movedItem] = newOrder.splice(draggedIndex, 1);
    newOrder.splice(dropIndex, 0, movedItem);

    const newColorImageOrder = { ...colorImageOrder, [activePill]: newOrder };
    setColorImageOrder(newColorImageOrder);
    onUpdate({ colorImageOrder: newColorImageOrder });

    setDraggedIndex(null);
    setDragOverIndex(null);
  };

  const handleReorderDragEnd = () => {
    setDraggedIndex(null);
    setDragOverIndex(null);
  };

  // File drop handlers (para upload)
  const handleFileDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleFileDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleImageUpload(e.dataTransfer.files);
    }
  };

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      handleImageUpload(e.target.files);
    }
  };

  const handleUploadAreaClick = () => {
    if (fileInputRef.current) {
      fileInputRef.current.click();
    }
  };

  // Verificar se uma pill de cor tem ordem customizada
  const hasCustomOrder = (pillId: string): boolean => {
    if (pillId === 'default') return false;
    const order = colorImageOrder[pillId];
    if (!order) return false;
    const defaultOrder = colorImageOrder['default'] || Array.from({ length: uploadedImages.length }, (_, i) => i);
    return JSON.stringify(order) !== JSON.stringify(defaultOrder);
  };

  return (
    <div className={s['image-upload-step']}>
      {/* Cabecalho */}
      <div className="step-header">
        <h3>Fotos do Produto</h3>
        <p className={s['step-subtitle']}>Selecione suas melhores imagens para destacar seu produto</p>
      </div>

      {/* Card unico com requisitos e dicas */}
      <div className={s['info-card-unified']}>
        <div className={s['info-card-unified__item']}>
          <span className={s['info-card-unified__label']}>Quantidade</span>
          <span className={s['info-card-unified__value']}>
            Min. {MIN_IMAGES} / Max. {MAX_IMAGES} fotos
          </span>
        </div>
        <div className={s['info-card-unified__item']}>
          <span className={s['info-card-unified__label']}>Ordenar</span>
          <span className={s['info-card-unified__value']}>Segure e arraste para mudar a ordem</span>
        </div>
        <div className={s['info-card-unified__item']}>
          <span className={s['info-card-unified__label']}>Limite por arquivo</span>
          <span className={s['info-card-unified__value']}>50MB por imagem</span>
        </div>
      </div>

      {/* Indicador de Compressao */}
      {isCompressing && (
        <div className={s['compression-indicator']}>
          <div className={s['compression-indicator__spinner']} />
          <span className={s['compression-indicator__text']}>
            {compressionProgress || 'Otimizando imagens...'}
          </span>
        </div>
      )}

      {/* Area de Upload */}
      <div
        className={`${s['upload-area']}${dragActive ? ` ${s['drag-active']}` : ''}`}
        onClick={handleUploadAreaClick}
        onDragEnter={handleFileDrag}
        onDragLeave={handleFileDrag}
        onDragOver={handleFileDrag}
        onDrop={handleFileDrop}
      >
        <div className={s['upload-content']}>
          <div className={s['upload-icon']}>
            <img src={ImagensProdutoIcon} alt="Upload de Imagens" />
          </div>
          <h4>Arraste e solte suas imagens aqui</h4>
          <p>ou clique para selecionar arquivos</p>
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept="image/*"
            onChange={handleFileInput}
            className={s['file-input']}
            style={{ display: 'none' }}
          />
        </div>
      </div>

      {/* Secao de ordenacao com pills */}
      {uploadedImages.length > 0 && (
        <div className={s['reorder-section']}>
          <div className={s['reorder-header']}>
            <span className={s['reorder-title']}>Ordem do carrossel</span>
            {selectedColorInfos.length > 0 && (
              <span className={s['reorder-hint']}>Selecione uma cor para personalizar a ordem</span>
            )}
          </div>

          {/* Pills */}
          <div className={s['pills-row']}>
            <button
              type="button"
              className={`${s['pill']} ${activePill === 'default' ? s['pill--active'] : ''}`}
              onClick={() => setActivePill('default')}
            >
              Padrao
            </button>
            {selectedColorInfos.map((color) => (
              <button
                key={color.id}
                type="button"
                className={`${s['pill']} ${activePill === color.id ? s['pill--active'] : ''} ${hasCustomOrder(color.id) ? s['pill--customized'] : ''}`}
                onClick={() => setActivePill(color.id)}
              >
                <span
                  className={s['pill-color-dot']}
                  style={{ backgroundColor: color.hex }}
                />
                {color.name}
              </button>
            ))}
          </div>

          {/* Grid de imagens arrastáveis */}
          <div className={s['reorder-grid']}>
            {orderedImages.map((image, displayIndex) => (
              <div
                key={image.id}
                className={`${s['reorder-item']} ${image.isMain && activePill === 'default' ? s['reorder-item--cover'] : ''} ${draggedIndex === displayIndex ? s['reorder-item--dragging'] : ''} ${dragOverIndex === displayIndex ? s['reorder-item--drag-over'] : ''}`}
                draggable
                onDragStart={(e) => handleReorderDragStart(e, displayIndex)}
                onDragOver={(e) => handleReorderDragOver(e, displayIndex)}
                onDrop={(e) => handleReorderDrop(e, displayIndex)}
                onDragEnd={handleReorderDragEnd}
              >
                {/* Grip handle - indicador visual de arrastar */}
                <div className={s['drag-handle']}>
                  <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
                    <circle cx="5" cy="3" r="1.5" />
                    <circle cx="11" cy="3" r="1.5" />
                    <circle cx="5" cy="8" r="1.5" />
                    <circle cx="11" cy="8" r="1.5" />
                    <circle cx="5" cy="13" r="1.5" />
                    <circle cx="11" cy="13" r="1.5" />
                  </svg>
                </div>

                {/* Badge de posicao */}
                <div className={`${s['position-badge']} ${displayIndex === 0 ? s['position-badge--first'] : ''}`}>
                  {displayIndex + 1}
                </div>

                {/* Imagem */}
                <div className={s['reorder-image-wrapper']}>
                  <img src={image.preview} alt={`Produto ${displayIndex + 1}`} />

                  {/* Overlay de capa */}
                  {activePill === 'default' && (
                    <div
                      className={`${s['cover-overlay']} ${image.isMain ? s['cover-overlay--active'] : ''}`}
                      onClick={() => handleSetMainImage(image.id)}
                    >
                      {image.isMain ? (
                        <span className={s['cover-label']}>Capa</span>
                      ) : (
                        <span className={s['cover-label-hover']}>Definir como capa</span>
                      )}
                    </div>
                  )}
                </div>

                {/* Botao remover */}
                {activePill === 'default' && (
                  <button
                    type="button"
                    className={s['remove-btn']}
                    onClick={() => handleRemoveImage(image.id)}
                    title="Remover imagem"
                  >
                    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                      <line x1="3" y1="3" x2="11" y2="11" />
                      <line x1="11" y1="3" x2="3" y2="11" />
                    </svg>
                  </button>
                )}
              </div>
            ))}
          </div>

          <p className={s['reorder-instruction']}>
            {activePill === 'default'
              ? 'Segure e arraste para reordenar. Clique na foto para defini-la como capa.'
              : 'Segure e arraste para definir a ordem quando o comprador selecionar esta cor.'}
          </p>
        </div>
      )}

      {/* Validacao */}
      {!canProceed && uploadedImages.length > 0 && (
        <div className="validation-message">
          {uploadedImages.length < MIN_IMAGES ? (
            <p>
              Adicione pelo menos {MIN_IMAGES} imagens para continuar.
              Atual: {uploadedImages.length} imagens.
            </p>
          ) : (
            <p>
              Voce tem {uploadedImages.length} fotos, mas o limite para{' '}
              {selectedColorInfos.length === 0
                ? 'produtos sem cor'
                : `${selectedColorInfos.length} ${selectedColorInfos.length === 1 ? 'cor' : 'cores'}`}{' '}
              e {MAX_IMAGES} (3 + 2 por cor selecionada).
              Remova {uploadedImages.length - MAX_IMAGES}{' '}
              {uploadedImages.length - MAX_IMAGES === 1 ? 'foto' : 'fotos'} ou adicione mais cores no passo anterior.
            </p>
          )}
        </div>
      )}

      {/* Dicas visuais */}
      <div className="step-tip">
        <div className="tip-icon">
          <img src={DicaIcon} alt="Dica" />
        </div>
        <div className="tip-content">
          <strong>Dicas para fotos que vendem</strong>
          <ul className={s['tip-list']}>
            <li>Use luz natural ou ambiente bem iluminado</li>
            <li>Mostre detalhes, texturas e acabamentos</li>
            <li>Fotos nitidas vendem mais (min. 600x800px)</li>
          </ul>
        </div>
      </div>
    </div>
  );
};

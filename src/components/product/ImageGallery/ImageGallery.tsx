import React, { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { getOptimizedImageUrl, IMAGE_SIZES } from '@utils/image-transform';
import s from './ImageGallery.module.css';

export interface ProductImage {
  id: string;
  image: string;
  alt_text?: string | null;
  is_primary: boolean;
  order?: number | null;
}

export interface ImageGalleryProps {
  images: ProductImage[];
  productName: string;
  initialImageIndex?: number;
  selectedColor?: string;
  colorImageOrder?: Record<string, number[]> | null;
}

export const ImageGallery: React.FC<ImageGalleryProps> = ({
  images,
  productName,
  initialImageIndex = 0,
  selectedColor,
  colorImageOrder
}) => {
  const [selectedIndex, setSelectedIndex] = useState(initialImageIndex);
  const [isFullscreenOpen, setIsFullscreenOpen] = useState(false);
  const [isZoomed, setIsZoomed] = useState(false);
  const [zoomLevel, setZoomLevel] = useState(1);
  const [imagePosition, setImagePosition] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });

  // Ordenar imagens: principal primeiro, depois por order (ordem base)
  const baseImages = React.useMemo(() => {
    return [...images].sort((a, b) => {
      if (a.is_primary && !b.is_primary) return -1;
      if (!a.is_primary && b.is_primary) return 1;
      return (a.order || 0) - (b.order || 0);
    });
  }, [images]);

  // Aplicar reordenacao por cor se disponivel
  const sortedImages = React.useMemo(() => {
    if (!selectedColor || !colorImageOrder || typeof colorImageOrder !== 'object') {
      return baseImages;
    }

    // Procurar a ordem para a cor selecionada
    // colorImageOrder pode ter IDs de cor como chaves
    // Precisamos encontrar a chave que corresponde a cor selecionada
    let orderArray: number[] | undefined;

    // Tentar match direto pelo nome da cor ou ID
    for (const [key, order] of Object.entries(colorImageOrder)) {
      if (key === selectedColor || key === 'default') {
        if (key === selectedColor) {
          orderArray = order as number[];
          break;
        }
      }
    }

    // Se nao encontrou ordem especifica para a cor, tentar default
    if (!orderArray) {
      const defaultOrder = colorImageOrder['default'] as number[] | undefined;
      if (defaultOrder) {
        orderArray = defaultOrder;
      }
    }

    if (!orderArray || !Array.isArray(orderArray)) {
      return baseImages;
    }

    // Reordenar baseImages conforme o array de indices
    // O array contem indices referentes a posicao original das imagens
    const reordered: ProductImage[] = [];
    for (const idx of orderArray) {
      if (idx >= 0 && idx < baseImages.length) {
        reordered.push(baseImages[idx]);
      }
    }

    // Adicionar imagens que nao estao no array (retrocompatibilidade)
    for (const img of baseImages) {
      if (!reordered.includes(img)) {
        reordered.push(img);
      }
    }

    return reordered;
  }, [baseImages, selectedColor, colorImageOrder]);

  // Resetar para primeira imagem quando a cor muda
  useEffect(() => {
    setSelectedIndex(0);
  }, [selectedColor]);

  // Atualizar indice selecionado quando initialImageIndex mudar
  useEffect(() => {
    if (!selectedColor && initialImageIndex >= 0 && initialImageIndex < sortedImages.length) {
      setSelectedIndex(initialImageIndex);
    }
  }, [initialImageIndex, sortedImages.length, selectedColor]);

  const selectedImage = sortedImages[selectedIndex] || sortedImages[0];

  // Reset zoom quando trocar de imagem
  useEffect(() => {
    setIsZoomed(false);
    setZoomLevel(1);
    setImagePosition({ x: 0, y: 0 });
  }, [selectedIndex]);

  // Navegacao por setas (fullscreen)
  const handlePrevious = useCallback((e?: React.MouseEvent) => {
    e?.stopPropagation();
    setSelectedIndex((prev) => (prev > 0 ? prev - 1 : sortedImages.length - 1));
  }, [sortedImages.length]);

  const handleNext = useCallback((e?: React.MouseEvent) => {
    e?.stopPropagation();
    setSelectedIndex((prev) => (prev < sortedImages.length - 1 ? prev + 1 : 0));
  }, [sortedImages.length]);

  // Toggle Zoom (clique simples) — centraliza no ponto clicado
  const handleImageZoomClick = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    if (isZoomed) {
      setIsZoomed(false);
      setZoomLevel(1);
      setImagePosition({ x: 0, y: 0 });
    } else {
      const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
      const clickX = e.clientX - rect.left - rect.width / 2;
      const clickY = e.clientY - rect.top - rect.height / 2;
      setImagePosition({ x: -clickX, y: -clickY });
      setIsZoomed(true);
      setZoomLevel(2);
    }
  }, [isZoomed]);

  // Zoom com scroll
  const handleWheel = useCallback((e: React.WheelEvent) => {
    if (!isFullscreenOpen) return;

    e.preventDefault();
    e.stopPropagation();

    const delta = e.deltaY > 0 ? -0.25 : 0.25;
    const newZoom = Math.min(Math.max(1, zoomLevel + delta), 4);

    setZoomLevel(newZoom);
    setIsZoomed(newZoom > 1);

    if (newZoom === 1) {
      setImagePosition({ x: 0, y: 0 });
    }
  }, [zoomLevel, isFullscreenOpen]);

  // Drag da imagem quando esta com zoom
  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    if (isZoomed) {
      e.preventDefault();
      setIsDragging(true);
      setDragStart({ x: e.clientX - imagePosition.x, y: e.clientY - imagePosition.y });
    }
  }, [isZoomed, imagePosition]);

  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    if (isDragging && isZoomed) {
      setImagePosition({
        x: e.clientX - dragStart.x,
        y: e.clientY - dragStart.y
      });
    }
  }, [isDragging, isZoomed, dragStart]);

  const handleMouseUp = useCallback(() => {
    setIsDragging(false);
  }, []);

  // Navegacao por teclado (fullscreen)
  useEffect(() => {
    if (!isFullscreenOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') {
        handlePrevious();
      } else if (e.key === 'ArrowRight') {
        handleNext();
      } else if (e.key === 'Escape') {
        setIsFullscreenOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isFullscreenOpen, handlePrevious, handleNext]);

  // Prevenir scroll do body quando modal aberto
  useEffect(() => {
    if (isFullscreenOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isFullscreenOpen]);

  // Abrir fullscreen ao clicar na imagem principal
  const handleMainImageClick = () => {
    setIsFullscreenOpen(true);
  };

  // Fechar fullscreen ao clicar no overlay
  const handleOverlayClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.target === e.currentTarget && !isZoomed) {
      setIsFullscreenOpen(false);
    }
  };

  if (sortedImages.length === 0) {
    return (
      <div className={s['image-gallery']}>
        <div className={s['no-image-placeholder']}>Sem imagem disponivel</div>
      </div>
    );
  }

  return (
    <>
      <div className={s['image-gallery']}>
        {/* Thumbnails */}
        <div className={s['thumbnails']}>
          {sortedImages.map((img, index) => (
            <button
              key={img.id}
              className={`${s['thumbnail']} ${selectedIndex === index ? s['active'] : ''}`}
              onClick={() => setSelectedIndex(index)}
              aria-label={`Ver imagem ${index + 1} de ${sortedImages.length}`}
              type="button"
            >
              <img
                src={getOptimizedImageUrl(img.image, IMAGE_SIZES.productDetailThumb)}
                alt={img.alt_text || `${productName} - Imagem ${index + 1}`}
                width={80}
                height={106}
                loading="lazy"
                decoding="async"
              />
            </button>
          ))}
        </div>

        {/* Main Image */}
        <div className={s['main-image-wrapper']}>
          <div
            className={s['main-image']}
            onClick={handleMainImageClick}
          >
            {selectedImage && (
              <img
                src={getOptimizedImageUrl(selectedImage.image, IMAGE_SIZES.productDetail)}
                alt={selectedImage.alt_text || productName}
                width={600}
                height={800}
                loading="eager"
                fetchPriority="high"
                decoding="async"
              />
            )}
          </div>
        </div>
      </div>

      {/* Fullscreen Modal - Portal no body para ficar acima de TUDO (header, nav, etc.) */}
      {isFullscreenOpen &&
        createPortal(
          <div className={s['fullscreen-modal']} onClick={handleOverlayClick} role="dialog" aria-modal="true" aria-label="Visualizacao em tela cheia da imagem">
            <button
              className={s['fullscreen-close']}
              onClick={() => setIsFullscreenOpen(false)}
              aria-label="Fechar visualizacao em tela cheia"
              type="button"
            >
              &#x2715;
            </button>

            <button
              className={`${s['fullscreen-nav']} ${s['fullscreen-prev']}`}
              onClick={handlePrevious}
              aria-label="Imagem anterior"
              type="button"
              disabled={sortedImages.length <= 1}
            >
              &#x2039;
            </button>

            <button
              className={`${s['fullscreen-nav']} ${s['fullscreen-next']}`}
              onClick={handleNext}
              aria-label="Proxima imagem"
              type="button"
              disabled={sortedImages.length <= 1}
            >
              &#x203A;
            </button>

            <div className={s['fullscreen-indicator']}>
              {selectedIndex + 1} / {sortedImages.length}
            </div>

            <div
              className={`${s['fullscreen-image-wrapper']} ${isZoomed ? s['zoomed'] : ''}`}
              onClick={handleImageZoomClick}
              onWheel={handleWheel}
              onMouseDown={handleMouseDown}
              onMouseMove={handleMouseMove}
              onMouseUp={handleMouseUp}
              onMouseLeave={handleMouseUp}
            >
              <img
                src={selectedImage.image}
                alt={selectedImage.alt_text || productName}
                className={`${s['fullscreen-image']} ${isZoomed ? s['zoomed'] : ''}`}
                decoding="async"
                style={{
                  transform: `scale(${zoomLevel}) translate(${imagePosition.x / zoomLevel}px, ${imagePosition.y / zoomLevel}px)`,
                  cursor: isZoomed ? 'move' : 'zoom-in',
                  transition: isDragging ? 'none' : 'transform 0.2s ease'
                }}
                draggable={false}
              />
            </div>

            {sortedImages.length > 1 && (
              <div className={s['fullscreen-thumbnails']}>
                {sortedImages.map((img, index) => (
                  <button
                    key={img.id}
                    className={`${s['fullscreen-thumbnail']} ${selectedIndex === index ? s['active'] : ''}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedIndex(index);
                    }}
                    aria-label={`Ver imagem ${index + 1}`}
                    type="button"
                  >
                    <img
                      src={getOptimizedImageUrl(img.image, IMAGE_SIZES.productDetailThumb)}
                      alt={img.alt_text || `${productName} - ${index + 1}`}
                      width={60}
                      height={80}
                      loading="lazy"
                      decoding="async"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>,
          document.body
        )}
    </>
  );
};

import React, { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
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
}

export const ImageGallery: React.FC<ImageGalleryProps> = ({
  images,
  productName,
  initialImageIndex = 0
}) => {
  const [selectedIndex, setSelectedIndex] = useState(initialImageIndex);
  const [isFullscreenOpen, setIsFullscreenOpen] = useState(false);
  const [isZoomed, setIsZoomed] = useState(false);
  const [zoomLevel, setZoomLevel] = useState(1);
  const [imagePosition, setImagePosition] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });

  // Ordenar imagens: principal primeiro, depois por order
  const sortedImages = React.useMemo(() => {
    return [...images].sort((a, b) => {
      if (a.is_primary && !b.is_primary) return -1;
      if (!a.is_primary && b.is_primary) return 1;
      return (a.order || 0) - (b.order || 0);
    });
  }, [images]);

  // Atualizar índice selecionado quando initialImageIndex mudar
  useEffect(() => {
    if (initialImageIndex >= 0 && initialImageIndex < sortedImages.length) {
      setSelectedIndex(initialImageIndex);
    }
  }, [initialImageIndex, sortedImages.length]);

  const selectedImage = sortedImages[selectedIndex] || sortedImages[0];

  // Reset zoom quando trocar de imagem
  useEffect(() => {
    setIsZoomed(false);
    setZoomLevel(1);
    setImagePosition({ x: 0, y: 0 });
  }, [selectedIndex]);

  // Navegação por setas (fullscreen)
  const handlePrevious = useCallback((e?: React.MouseEvent) => {
    e?.stopPropagation();
    setSelectedIndex((prev) => (prev > 0 ? prev - 1 : sortedImages.length - 1));
  }, [sortedImages.length]);

  const handleNext = useCallback((e?: React.MouseEvent) => {
    e?.stopPropagation();
    setSelectedIndex((prev) => (prev < sortedImages.length - 1 ? prev + 1 : 0));
  }, [sortedImages.length]);

  // Toggle Zoom (clique simples)
  const handleImageZoomClick = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    if (isZoomed) {
      setIsZoomed(false);
      setZoomLevel(1);
      setImagePosition({ x: 0, y: 0 });
    } else {
      setIsZoomed(true);
      setZoomLevel(2);
    }
  }, [isZoomed]);

  // Zoom com scroll
  const handleWheel = useCallback((e: React.WheelEvent) => {
    if (!isFullscreenOpen) return;
    
    e.preventDefault();
    e.stopPropagation();
    
    const delta = e.deltaY * -0.0005; // Sensibilidade muito reduzida
    const newZoom = Math.min(Math.max(1, zoomLevel + delta), 4);
    
    setZoomLevel(newZoom);
    setIsZoomed(newZoom > 1);
    
    if (newZoom === 1) {
      setImagePosition({ x: 0, y: 0 });
    }
  }, [zoomLevel, isFullscreenOpen]);

  // Drag da imagem quando está com zoom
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

  // Navegação por teclado (fullscreen)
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
        <div className={s['no-image-placeholder']}>Sem imagem disponível</div>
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
              <img src={img.image} alt={img.alt_text || `${productName} - Imagem ${index + 1}`} loading="lazy" />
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
                src={selectedImage.image}
                alt={selectedImage.alt_text || productName}
                loading="eager"
              />
            )}
          </div>
        </div>
      </div>

      {/* Fullscreen Modal - Portal no body para ficar acima de TUDO (header, nav, etc.) */}
      {isFullscreenOpen &&
        createPortal(
          <div className={s['fullscreen-modal']} onClick={handleOverlayClick} role="dialog" aria-modal="true" aria-label="Visualização em tela cheia da imagem">
            <button
              className={s['fullscreen-close']}
              onClick={() => setIsFullscreenOpen(false)}
              aria-label="Fechar visualização em tela cheia"
              type="button"
            >
              ✕
            </button>

            <button
              className={`${s['fullscreen-nav']} ${s['fullscreen-prev']}`}
              onClick={handlePrevious}
              aria-label="Imagem anterior"
              type="button"
              disabled={sortedImages.length <= 1}
            >
              ‹
            </button>

            <button
              className={`${s['fullscreen-nav']} ${s['fullscreen-next']}`}
              onClick={handleNext}
              aria-label="Próxima imagem"
              type="button"
              disabled={sortedImages.length <= 1}
            >
              ›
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
                style={{
                  transform: `scale(${zoomLevel}) translate(${imagePosition.x / zoomLevel}px, ${imagePosition.y / zoomLevel}px)`,
                  cursor: isZoomed ? 'move' : 'zoom-in'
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
                      src={img.image}
                      alt={img.alt_text || `${productName} - ${index + 1}`}
                      loading="lazy"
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

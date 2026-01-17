import React, { useState, useEffect, useCallback } from 'react';
import './ImageGallery.css';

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
  discountPercentage?: number;
  initialImageIndex?: number;
}

export const ImageGallery: React.FC<ImageGalleryProps> = ({
  images,
  productName,
  discountPercentage,
  initialImageIndex = 0
}) => {
  const [selectedIndex, setSelectedIndex] = useState(initialImageIndex);
  const [isFullscreenOpen, setIsFullscreenOpen] = useState(false);

  // Ordenar imagens por order
  const sortedImages = React.useMemo(() => {
    return [...images].sort((a, b) => (a.order || 0) - (b.order || 0));
  }, [images]);

  // Atualizar índice selecionado quando initialImageIndex mudar
  useEffect(() => {
    if (initialImageIndex >= 0 && initialImageIndex < sortedImages.length) {
      setSelectedIndex(initialImageIndex);
    }
  }, [initialImageIndex, sortedImages.length]);

  const selectedImage = sortedImages[selectedIndex] || sortedImages[0];

  // Navegação por setas (fullscreen)
  const handlePrevious = useCallback(() => {
    setSelectedIndex((prev) => (prev > 0 ? prev - 1 : sortedImages.length - 1));
  }, [sortedImages.length]);

  const handleNext = useCallback(() => {
    setSelectedIndex((prev) => (prev < sortedImages.length - 1 ? prev + 1 : 0));
  }, [sortedImages.length]);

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

  // Abrir fullscreen ao clicar na imagem principal
  const handleImageClick = () => {
    setIsFullscreenOpen(true);
  };

  // Fechar fullscreen ao clicar no overlay
  const handleOverlayClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.target === e.currentTarget) {
      setIsFullscreenOpen(false);
    }
  };

  if (sortedImages.length === 0) {
    return (
      <div className="image-gallery">
        <div className="no-image-placeholder">Sem imagem disponível</div>
      </div>
    );
  }

  return (
    <>
      <div className="image-gallery">
        {/* Thumbnails */}
        <div className="thumbnails">
          {sortedImages.map((img, index) => (
            <button
              key={img.id}
              className={`thumbnail ${selectedIndex === index ? 'active' : ''}`}
              onClick={() => setSelectedIndex(index)}
              aria-label={`Ver imagem ${index + 1} de ${sortedImages.length}`}
              type="button"
            >
              <img src={img.image} alt={img.alt_text || `${productName} - Imagem ${index + 1}`} loading="lazy" />
            </button>
          ))}
        </div>

        {/* Main Image */}
        <div className="main-image-wrapper">
          <div
            className="main-image"
            onClick={handleImageClick}
          >
            {selectedImage && (
              <img
                src={selectedImage.image}
                alt={selectedImage.alt_text || productName}
                loading="eager"
              />
            )}
          </div>
          
          {discountPercentage && discountPercentage > 0 && (
            <div className="discount-tag">-{discountPercentage}%</div>
          )}
        </div>
      </div>

      {/* Fullscreen Modal */}
      {isFullscreenOpen && (
        <div className="fullscreen-modal" onClick={handleOverlayClick}>
          <button
            className="fullscreen-close"
            onClick={() => setIsFullscreenOpen(false)}
            aria-label="Fechar visualização em tela cheia"
            type="button"
          >
            ✕
          </button>
          
          <button
            className="fullscreen-nav fullscreen-prev"
            onClick={handlePrevious}
            aria-label="Imagem anterior"
            type="button"
          >
            ‹
          </button>
          
          <button
            className="fullscreen-nav fullscreen-next"
            onClick={handleNext}
            aria-label="Próxima imagem"
            type="button"
          >
            ›
          </button>

          <div className="fullscreen-image-wrapper">
            <img
              src={selectedImage.image}
              alt={selectedImage.alt_text || productName}
              className="fullscreen-image"
            />
          </div>

          <div className="fullscreen-indicator">
            {selectedIndex + 1} / {sortedImages.length}
          </div>
        </div>
      )}
    </>
  );
};

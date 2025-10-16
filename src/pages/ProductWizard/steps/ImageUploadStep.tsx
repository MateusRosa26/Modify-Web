import React, { useState, useEffect } from 'react';
import { useImageUpload } from '../../../hooks/use-image-upload';
import { useAuthSupabase } from '../../../hooks/use-auth-supabase';

interface StepProps {
  data: any;
  onUpdate: (data: any) => void;
  onNext: () => void;
  onPrevious: () => void;
  errors: any;
  isLoading: boolean;
}

interface UploadedImage {
  id: string;
  file: File;
  preview: string;
  isMain: boolean;
  colorId?: string;
  colorName?: string;
}

export const ImageUploadStep: React.FC<StepProps> = ({
  data,
  onUpdate,
  onNext,
  onPrevious,
  errors,
  isLoading
}) => {
  const { user } = useAuthSupabase();
  const [uploadedImages, setUploadedImages] = useState<UploadedImage[]>([]);
  const [dragActive, setDragActive] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);

  // Configurar hook de upload
  const imageUpload = useImageUpload({
    userType: 'seller',
    area: 'products',
    entityId: data.productId || 'temp', // Será atualizado quando produto for criado
    maxImages: calculateMaxImages(),
    compressionLevel: 'high',
    securityLevel: 'high',
  });

  // Calcular máximo de imagens baseado nas cores selecionadas
  function calculateMaxImages(): number {
    const baseImages = 3; // Mínimo obrigatório
    const colorsCount = data.selectedColors?.length || 0;
    return baseImages + colorsCount;
  }

  // Calcular mínimo de imagens
  function calculateMinImages(): number {
    return 3; // Mínimo obrigatório
  }

  // Verificar se pode prosseguir
  const canProceed = uploadedImages.length >= calculateMinImages() && 
                    uploadedImages.length <= calculateMaxImages();

  // Upload de imagem
  const handleImageUpload = async (files: FileList) => {
    const fileArray = Array.from(files);
    
    for (const file of fileArray) {
      if (uploadedImages.length >= calculateMaxImages()) {
        alert(`Máximo de ${calculateMaxImages()} imagens atingido`);
        break;
      }

      try {
        setUploadProgress(0);
        
        // Upload da imagem
        const result = await imageUpload.uploadImage(file);
        
        if (result.success && result.image) {
          const newImage: UploadedImage = {
            id: result.image.id,
            file: file,
            preview: result.image.webpUrl,
            isMain: uploadedImages.length === 0, // Primeira imagem é principal
          };

          setUploadedImages(prev => [...prev, newImage]);
          
          // Atualizar dados do wizard
          onUpdate({
            productImages: [...uploadedImages, newImage]
          });
        } else {
          alert(`Erro no upload: ${result.errors.join(', ')}`);
        }
      } catch (error) {
        console.error('Erro no upload:', error);
        alert('Erro no upload da imagem');
      }
    }
  };

  // Remover imagem
  const handleRemoveImage = async (imageId: string) => {
    try {
      await imageUpload.deleteImage(imageId);
      setUploadedImages(prev => prev.filter(img => img.id !== imageId));
      
      // Atualizar dados do wizard
      const updatedImages = uploadedImages.filter(img => img.id !== imageId);
      onUpdate({
        productImages: updatedImages
      });
    } catch (error) {
      console.error('Erro ao remover imagem:', error);
      alert('Erro ao remover imagem');
    }
  };

  // Definir imagem principal
  const handleSetMainImage = (imageId: string) => {
    setUploadedImages(prev => 
      prev.map(img => ({
        ...img,
        isMain: img.id === imageId
      }))
    );
  };

  // Drag and drop handlers
  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleImageUpload(e.dataTransfer.files);
    }
  };

  // File input handler
  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      handleImageUpload(e.target.files);
    }
  };

  // Próximo passo
  const handleNext = () => {
    if (canProceed) {
      onNext();
    } else {
      alert(`Adicione pelo menos ${calculateMinImages()} imagens para continuar`);
    }
  };

  if (isLoading) {
    return (
      <div className="image-upload-step loading-spinner">
        <div className="spinner"></div>
        <p>Carregando sistema de upload...</p>
      </div>
    );
  }

  return (
    <div className="image-upload-step">
      <div className="step-header">
        <h3>Imagens do Produto</h3>
        <p>
          Adicione imagens do seu produto. Mínimo: {calculateMinImages()} imagens, 
          Máximo: {calculateMaxImages()} imagens ({calculateMaxImages() - calculateMinImages()} por cor selecionada).
        </p>
      </div>

      {/* Área de Upload */}
      <div 
        className={`upload-area ${dragActive ? 'drag-active' : ''}`}
        onDragEnter={handleDrag}
        onDragLeave={handleDrag}
        onDragOver={handleDrag}
        onDrop={handleDrop}
      >
        <div className="upload-content">
          <div className="upload-icon">📸</div>
          <h4>Arraste e solte suas imagens aqui</h4>
          <p>ou clique para selecionar arquivos</p>
          <input
            type="file"
            multiple
            accept="image/*"
            onChange={handleFileInput}
            className="file-input"
          />
        </div>
      </div>

      {/* Progress Bar */}
      {uploadProgress > 0 && uploadProgress < 100 && (
        <div className="upload-progress">
          <div className="progress-bar">
            <div 
              className="progress-fill" 
              style={{ width: `${uploadProgress}%` }}
            />
          </div>
          <span>Uploading... {uploadProgress}%</span>
        </div>
      )}

      {/* Galeria de Imagens */}
      {uploadedImages.length > 0 && (
        <div className="image-gallery">
          <h4>Imagens Adicionadas ({uploadedImages.length}/{calculateMaxImages()})</h4>
          <div className="gallery-grid">
            {uploadedImages.map((image, index) => (
              <div key={image.id} className="image-item">
                <div className="image-preview">
                  <img src={image.preview} alt={`Produto ${index + 1}`} />
                  {image.isMain && (
                    <div className="main-badge">Principal</div>
                  )}
                </div>
                <div className="image-actions">
                  <button
                    type="button"
                    className="btn-secondary small"
                    onClick={() => handleSetMainImage(image.id)}
                    disabled={image.isMain}
                  >
                    {image.isMain ? 'Principal' : 'Definir como Principal'}
                  </button>
                  <button
                    type="button"
                    className="btn-danger small"
                    onClick={() => handleRemoveImage(image.id)}
                  >
                    Remover
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Validação */}
      {!canProceed && uploadedImages.length > 0 && (
        <div className="validation-message">
          <p>
            Adicione pelo menos {calculateMinImages()} imagens para continuar. 
            Atual: {uploadedImages.length} imagens.
          </p>
        </div>
      )}

      {/* Informações sobre cores */}
      {data.selectedColors && data.selectedColors.length > 0 && (
        <div className="color-info">
          <h4>Imagens por Cor:</h4>
          <p>
            Você selecionou {data.selectedColors.length} cor(es). 
            Pode adicionar até {data.selectedColors.length} imagem(ns) adicional(is) 
            para mostrar as variações de cor.
          </p>
        </div>
      )}
    </div>
  );
};

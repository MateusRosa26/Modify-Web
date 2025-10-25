import React, { useState, useRef } from 'react';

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

export const ImageUploadStep: React.FC<StepProps> = ({
  data,
  onUpdate,
  onNext,
  onPrevious,
  errors,
  isLoading
}) => {
  const [uploadedImages, setUploadedImages] = useState<UploadedImage[]>([]);
  const [dragActive, setDragActive] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Sincronizar com dados existentes do wizard
  React.useEffect(() => {
    if (data.productImages && data.productImages.length > 0) {
      // Verificar se há múltiplas imagens principais (problema a ser corrigido)
      const mainImagesCount = data.productImages.filter(img => img.isMain).length;
      
      if (mainImagesCount > 1) {
        // Corrigir: apenas a primeira imagem principal deve ser principal
        const correctedImages = data.productImages.map((img, index) => ({
          ...img,
          isMain: index === 0 // Apenas a primeira imagem é principal
        }));
        
        setUploadedImages(correctedImages);
        onUpdate({
          productImages: correctedImages
        });
      } else {
        // Não há problema, apenas sincronizar
        setUploadedImages(data.productImages);
      }
    }
  }, [data.productImages, onUpdate]);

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

  // Função para corrigir múltiplas imagens principais
  const fixMultipleMainImages = (images: UploadedImage[]): UploadedImage[] => {
    const mainImages = images.filter(img => img.isMain);
    
    if (mainImages.length > 1) {
      // Se houver múltiplas principais, manter apenas a primeira
      return images.map((img, index) => ({
        ...img,
        isMain: index === 0
      }));
    }
    
    return images;
  };

  // Verificar se pode prosseguir
  const canProceed = uploadedImages.length >= calculateMinImages() && 
                    uploadedImages.length <= calculateMaxImages();

  // Preparar imagem localmente (sem upload para o banco)
  const handleImageUpload = async (files: FileList) => {
    const fileArray = Array.from(files);
    
    for (const file of fileArray) {
      if (uploadedImages.length >= calculateMaxImages()) {
        alert(`Máximo de ${calculateMaxImages()} imagens atingido`);
        break;
      }

      try {
        // Validar tipo de arquivo
        if (!file.type.startsWith('image/')) {
          alert('Por favor, selecione apenas arquivos de imagem');
          continue;
        }

        // Validar tamanho (máximo 10MB)
        if (file.size > 10 * 1024 * 1024) {
          alert('Arquivo muito grande. Máximo permitido: 10MB');
          continue;
        }

        // Criar preview local
        const preview = URL.createObjectURL(file);
        
        const newImage: UploadedImage = {
          id: `temp_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`, // ID temporário
          file: file,
          preview: preview,
          isMain: uploadedImages.length === 0, // Apenas a primeira imagem é principal por padrão
        };

        setUploadedImages(prev => {
          // Se esta é a primeira imagem, ela será principal
          // Se não é a primeira, todas as outras devem ser secundárias
          const updatedImages = [...prev, newImage].map((img, index) => ({
            ...img,
            isMain: index === 0 // Apenas a primeira imagem (índice 0) é principal
          }));
          
          // Atualizar dados do wizard
          onUpdate({
            productImages: updatedImages
          });
          return updatedImages;
        });
      } catch (error) {
        console.error('Erro ao processar imagem:', error);
        alert('Erro ao processar a imagem');
      }
    }
  };

  // Remover imagem (apenas localmente)
  const handleRemoveImage = (imageId: string) => {
    try {
      // Encontrar a imagem para limpar o URL do objeto
      const imageToRemove = uploadedImages.find(img => img.id === imageId);
      if (imageToRemove) {
        URL.revokeObjectURL(imageToRemove.preview);
      }
      
      setUploadedImages(prev => {
        const updatedImages = prev.filter(img => img.id !== imageId);
        
        // Se a imagem removida era principal, definir a primeira restante como principal
        if (imageToRemove?.isMain && updatedImages.length > 0) {
          const correctedImages = updatedImages.map((img, index) => ({
            ...img,
            isMain: index === 0 // Primeira imagem restante será principal
          }));
          
          onUpdate({
            productImages: correctedImages
          });
          return correctedImages;
        }
        
        // Atualizar dados do wizard
        onUpdate({
          productImages: updatedImages
        });
        return updatedImages;
      });
    } catch (error) {
      console.error('Erro ao remover imagem:', error);
      alert('Erro ao remover imagem');
    }
  };

  // Definir imagem principal (apenas uma pode ser principal)
  const handleSetMainImage = (imageId: string) => {
    setUploadedImages(prev => {
      const updatedImages = prev.map(img => ({
        ...img,
        isMain: img.id === imageId // Apenas a imagem selecionada será principal
      }));
      
      // Garantir que apenas uma imagem seja principal
      const mainImages = updatedImages.filter(img => img.isMain);
      if (mainImages.length > 1) {
        // Se houver múltiplas principais, manter apenas a selecionada
        const correctedImages = updatedImages.map(img => ({
          ...img,
          isMain: img.id === imageId
        }));
        
        onUpdate({
          productImages: correctedImages
        });
        
        return correctedImages;
      }
      
      // Atualizar dados do wizard
      onUpdate({
        productImages: updatedImages
      });
      
      return updatedImages;
    });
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

  // Handler para clique na área de upload
  const handleUploadAreaClick = () => {
    if (fileInputRef.current) {
      fileInputRef.current.click();
    }
  };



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
        onClick={handleUploadAreaClick}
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
            ref={fileInputRef}
            type="file"
            multiple
            accept="image/*"
            onChange={handleFileInput}
            className="file-input"
            style={{ display: 'none' }}
          />
        </div>
      </div>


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
                    className={`btn-secondary small ${image.isMain ? 'active' : ''}`}
                    onClick={() => handleSetMainImage(image.id)}
                  >
                    {image.isMain ? '✓ Principal' : 'Definir como Principal'}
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

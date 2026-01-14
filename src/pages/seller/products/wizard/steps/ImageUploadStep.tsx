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
  onUpdate
}) => {
  // Estado local - sincronizar com dados do wizard
  const [uploadedImages, setUploadedImages] = useState<UploadedImage[]>(
    data.productImages || []
  );
  const [dragActive, setDragActive] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Sincronizar estado local com dados do wizard quando mudarem
  React.useEffect(() => {
    if (data.productImages) {
      // Sempre sincronizar quando os dados do wizard mudarem
      setUploadedImages(data.productImages);
      console.log('🔄 ImageUploadStep - Sincronizando imagens:', data.productImages.length);
    }
  }, [data.productImages]);

  // Carregar imagens duplicadas se existirem (apenas uma vez)
  const hasLoadedDuplicationImages = React.useRef(false);
  
  React.useEffect(() => {
    if (
      data.duplicationImages && 
      Array.isArray(data.duplicationImages) && 
      data.duplicationImages.length > 0 && 
      uploadedImages.length === 0 &&
      !hasLoadedDuplicationImages.current
    ) {
      hasLoadedDuplicationImages.current = true;
      
      const loadDuplicationImages = async () => {
        const loadedImages: UploadedImage[] = [];
        
        for (let i = 0; i < data.duplicationImages.length; i++) {
          const imgData = data.duplicationImages[i];
          try {
            // Baixar imagem da URL
            const response = await fetch(imgData.url);
            if (!response.ok) {
              console.warn(`Erro ao baixar imagem ${i + 1}:`, response.statusText);
              continue;
            }
            
            const blob = await response.blob();
            const file = new File([blob], `copied_${Date.now()}_${i}.jpg`, { type: blob.type || 'image/jpeg' });
            
            // Criar preview
            const preview = URL.createObjectURL(file);
            
            loadedImages.push({
              id: `temp_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
              file: file,
              preview: preview,
              isMain: i === 0 || imgData.isPrimary || false, // Primeira imagem ou marcada como principal
            });
          } catch (error) {
            console.error(`Erro ao carregar imagem duplicada ${i + 1}:`, error);
          }
        }
        
        if (loadedImages.length > 0) {
          setUploadedImages(loadedImages);
          onUpdate({ productImages: loadedImages });
          // Limpar duplicationImages após carregar
          onUpdate({ duplicationImages: undefined });
        }
      };
      
      loadDuplicationImages();
    }
  }, [data.duplicationImages]); // Executar apenas quando duplicationImages mudar

  // NÃO revogar URLs de blob aqui - elas são necessárias no PreviewStep
  // As URLs serão revogadas apenas quando o produto for criado ou o wizard cancelado
  // Removido o cleanup que estava revogando as URLs prematuramente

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
          const updatedImages = [...prev, newImage];
          console.log(`✅ Imagem adicionada ao estado. Total agora: ${updatedImages.length}`);
          console.log('📋 Todas as imagens no estado:', updatedImages.map((img, idx) => ({
            index: idx,
            id: img.id,
            hasFile: !!img.file,
            isMain: img.isMain,
            fileName: img.file?.name
          })));
          // Atualizar wizard
          onUpdate({ productImages: updatedImages });
          return updatedImages;
        });
      } catch (error) {
        console.error('Erro ao processar imagem:', error);
        alert('Erro ao processar a imagem');
      }
    }
  };

  // Remover imagem
  const handleRemoveImage = (imageId: string) => {
    const imageToRemove = uploadedImages.find(img => img.id === imageId);
    if (imageToRemove && imageToRemove.preview.startsWith('blob:')) {
      URL.revokeObjectURL(imageToRemove.preview);
    }
    
    setUploadedImages(prev => {
      const updatedImages = prev.filter(img => img.id !== imageId);
      onUpdate({ productImages: updatedImages });
      return updatedImages;
    });
  };

  // Definir imagem principal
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
      console.log(`📤 Arquivos selecionados: ${e.target.files.length}`);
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

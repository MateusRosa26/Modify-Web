import React, { useState, useRef } from 'react';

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

  // Calcular máximo de imagens (fixo em 4)
  function calculateMaxImages(): number {
    return 4; // Máximo fixo de 4 imagens
  }

  // Calcular mínimo de imagens
  function calculateMinImages(): number {
    return 3; // Mínimo obrigatório de 3 imagens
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
        <h3>Fotos do Produto</h3>
        <p>Selecione suas melhores imagens</p>
        <p className="step-description">
          Escolha uma como foto de capa
        </p>
        <p className="step-description" style={{ marginTop: '8px' }}>
          Mínimo: {calculateMinImages()} fotos, Máximo: {calculateMaxImages()} fotos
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
          <div className="upload-icon">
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

      {/* Dica */}
      <div className="step-tip">
        <div className="tip-icon">
          <img src={DicaIcon} alt="Dica" />
        </div>
        <div className="tip-content">
          <strong>Dica: Sobre suas imagens</strong>
          <ul style={{ marginTop: '8px', marginBottom: '0', paddingLeft: '20px' }}>
            <li>Você pode adicionar uma imagem extra para cada variação de cor</li>
            <li>Use luz natural ou ambiente bem iluminado</li>
            <li>Mostre detalhes, texturas e acabamentos</li>
            <li>Fotos nítidas vendem mais (Mínimo 600x800px)</li>
          </ul>
        </div>
      </div>

    </div>
  );
};

import React, { useState, useRef } from 'react';
import { compressProductImage, needsCompression, formatFileSize } from '@utils/image-compressor';
import './ImageUploadStep.css';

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
  const [isCompressing, setIsCompressing] = useState(false);
  const [compressionProgress, setCompressionProgress] = useState('');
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
    // ✅ CORREÇÃO: Verificar primeiro se há imagens no wizard state
    let imagesToLoad = data.duplicationImages;
    
    console.log('🔍 ImageUploadStep - Verificando imagens:', {
      duplicationImages: data.duplicationImages?.length || 0,
      uploadedImages: uploadedImages.length,
      hasLoaded: hasLoadedDuplicationImages.current
    });
    
    // Se não há imagens no wizard state, verificar localStorage
    if ((!imagesToLoad || imagesToLoad.length === 0) && !hasLoadedDuplicationImages.current) {
      const localStorageImages = localStorage.getItem('product_duplication_images');
      if (localStorageImages) {
        try {
          imagesToLoad = JSON.parse(localStorageImages);
          console.log('📦 Imagens encontradas no localStorage:', imagesToLoad.length, imagesToLoad);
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
      
      console.log('🚀 Iniciando carregamento de imagens de edição:', imagesToLoad.length);
      
      const loadDuplicationImages = async () => {
        const loadedImages: UploadedImage[] = [];
        
        // ✅ CORREÇÃO: Encontrar qual imagem deve ser principal ANTES de processar
        // Priorizar a que já está marcada como principal no banco, senão usar a primeira
        let primaryIndex = -1;
        for (let i = 0; i < imagesToLoad.length; i++) {
          if (imagesToLoad[i].isPrimary === true) {
            primaryIndex = i;
            break; // Usar a primeira que encontrar marcada como principal
          }
        }
        // Se nenhuma estiver marcada como principal, usar a primeira
        if (primaryIndex === -1) {
          primaryIndex = 0;
        }
        
        console.log(`🎯 Imagem principal definida: índice ${primaryIndex}`);
        
        for (let i = 0; i < imagesToLoad.length; i++) {
          const imgData = imagesToLoad[i];
          try {
            // Validar URL
            if (!imgData.url || typeof imgData.url !== 'string') {
              console.warn(`⚠️ Imagem ${i + 1} sem URL válida:`, imgData);
              continue;
            }
            
            console.log(`📥 Baixando imagem ${i + 1}/${imagesToLoad.length}:`, imgData.url);
            
            // Baixar imagem da URL
            const response = await fetch(imgData.url);
            if (!response.ok) {
              console.warn(`❌ Erro ao baixar imagem ${i + 1}:`, response.status, response.statusText);
              continue;
            }
            
            const blob = await response.blob();
            const file = new File([blob], `copied_${Date.now()}_${i}.jpg`, { type: blob.type || 'image/jpeg' });
            
            // Criar preview
            const preview = URL.createObjectURL(file);
            
            // ✅ CORREÇÃO: Marcar como principal apenas se for o índice definido
            const isMain = i === primaryIndex;
            
            loadedImages.push({
              id: `temp_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
              file: file,
              preview: preview,
              isMain: isMain,
            });
            
            console.log(`✅ Imagem ${i + 1} carregada com sucesso${isMain ? ' (PRINCIPAL)' : ''}`);
          } catch (error) {
            console.error(`❌ Erro ao carregar imagem duplicada ${i + 1}:`, error);
          }
        }
        
        if (loadedImages.length > 0) {
          setUploadedImages(loadedImages);
          onUpdate({ productImages: loadedImages });
          // Limpar duplicationImages após carregar
          onUpdate({ duplicationImages: undefined });
          // Limpar localStorage após carregar
          localStorage.removeItem('product_duplication_images');
          console.log('✅ Imagens de edição carregadas com sucesso:', {
            total: loadedImages.length,
            principais: loadedImages.filter(img => img.isMain).length
          });
        } else {
          console.warn('⚠️ Nenhuma imagem foi carregada com sucesso');
        }
      };
      
      loadDuplicationImages();
    }
  }, [data.duplicationImages, uploadedImages.length, onUpdate]); // Executar quando duplicationImages mudar ou quando não há imagens carregadas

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
    console.log('🚀 handleImageUpload chamado com', files.length, 'arquivo(s)');
    const fileArray = Array.from(files);
    console.log('📋 Arquivos a processar:', fileArray.map(f => ({ name: f.name, size: f.size, type: f.type })));
    setIsCompressing(true);
    
    // ✅ CORREÇÃO: Processar todas as imagens primeiro, depois adicionar ao estado de uma vez
    // Isso garante que apenas a primeira imagem seja marcada como principal
    const newImages: UploadedImage[] = [];
    const currentImagesCount = uploadedImages.length;
    const hasExistingMain = uploadedImages.some(img => img.isMain);
    console.log('📊 Estado atual:', { currentImagesCount, hasExistingMain });
    
    for (let i = 0; i < fileArray.length; i++) {
      const file = fileArray[i];
      
      if (currentImagesCount + newImages.length >= calculateMaxImages()) {
        alert(`Máximo de ${calculateMaxImages()} imagens atingido`);
        break;
      }

      try {
        // Validar tipo de arquivo
        if (!file.type.startsWith('image/')) {
          alert('Por favor, selecione apenas arquivos de imagem');
          continue;
        }

        // Validar tamanho máximo (50MB - limite do bucket)
        const maxSize = 50 * 1024 * 1024; // 50MB
        if (file.size > maxSize) {
          alert(`Arquivo muito grande: ${formatFileSize(file.size)}. Máximo permitido: 50MB`);
          continue;
        }

        setCompressionProgress(`Processando imagem ${i + 1} de ${fileArray.length}...`);

        let processedFile = file;
        let originalSize = file.size;
        
        // Comprimir se necessário (> 2MB)
        if (needsCompression(file, 2)) {
          console.log(`🗜️ Comprimindo ${file.name} (${formatFileSize(file.size)}) - Tipo: ${file.type}`);
          
          try {
            const result = await compressProductImage(file, {
              maxSizeMB: 2,
              maxWidthOrHeight: 2048,
              quality: 0.85
            });
            
            processedFile = result.compressedFile;
            console.log(`✅ Comprimido: ${formatFileSize(originalSize)} → ${formatFileSize(result.compressedSize)} (${result.compressionRatio.toFixed(1)}% redução)`);
            console.log(`🔍 Tipo MIME após compressão: ${processedFile.type}`);
            
            // VALIDAÇÃO CRÍTICA: Verificar se o tipo MIME está correto
            if (!processedFile.type || !processedFile.type.startsWith('image/')) {
              console.error('❌ Tipo MIME inválido após compressão!', processedFile.type);
              throw new Error('Tipo MIME perdido na compressão');
            }
          } catch (compressionError) {
            console.warn('⚠️ Falha na compressão, usando arquivo original:', compressionError);
            // Continuar com arquivo original se compressão falhar
            processedFile = file;
          }
        } else {
          console.log(`✅ Arquivo já está otimizado (${formatFileSize(file.size)}) - Tipo: ${file.type}`);
          processedFile = file;
        }

        // VALIDAÇÃO FINAL antes de adicionar ao estado
        console.log('🔍 VALIDAÇÃO FINAL antes de adicionar ao estado:', {
          fileName: processedFile.name,
          fileType: processedFile.type,
          fileSize: processedFile.size,
          isValidType: processedFile.type && processedFile.type.startsWith('image/')
        });
        
        // Se o tipo estiver vazio, criar novo File com tipo correto
        let finalFile = processedFile;
        if (!processedFile.type || !processedFile.type.startsWith('image/')) {
          console.warn('⚠️ Tipo MIME vazio ou inválido! Recriando File...');
          
          // Detectar tipo pela extensão
          const ext = file.name.split('.').pop()?.toLowerCase();
          const mimeType = ext === 'png' ? 'image/png' : 
                          ext === 'jpg' || ext === 'jpeg' ? 'image/jpeg' :
                          ext === 'webp' ? 'image/webp' :
                          ext === 'gif' ? 'image/gif' : 'image/jpeg';
          
          finalFile = new File([processedFile], processedFile.name, {
            type: mimeType,
            lastModified: Date.now()
          });
          
          console.log('✅ File recriado com tipo:', finalFile.type);
        }
        
        // Criar preview local
        const preview = URL.createObjectURL(finalFile);
        
        // ✅ CORREÇÃO: Apenas a primeira imagem do batch será principal
        // Se já existe uma imagem principal nas imagens existentes, nenhuma nova será principal
        // Se não existe imagem principal, apenas a primeira do batch será principal
        const isMain = !hasExistingMain && newImages.length === 0 && currentImagesCount === 0;
        
        const newImage: UploadedImage = {
          id: `temp_${Date.now()}_${i}_${Math.random().toString(36).substr(2, 9)}`,
          file: finalFile,
          preview: preview,
          isMain: isMain,
        };

        newImages.push(newImage);
        console.log(`📸 Imagem ${i + 1}/${fileArray.length} processada: ${file.name} (Principal: ${isMain})`);
      } catch (error) {
        console.error(`❌ Erro ao processar imagem ${i + 1} (${file.name}):`, error);
        // Continuar processando outras imagens mesmo se uma falhar
        // Não mostrar alert para cada erro individual para não interromper o fluxo
      }
    }
    
    // ✅ CORREÇÃO: Adicionar todas as novas imagens ao estado de uma vez
    if (newImages.length > 0) {
      console.log(`📦 Preparando para adicionar ${newImages.length} imagem(ns) ao estado`);
      setUploadedImages(prev => {
        const updatedImages = [...prev, ...newImages];
        console.log(`✅ ${newImages.length} imagem(ns) adicionada(s) ao estado. Total agora: ${updatedImages.length}`);
        console.log('📋 Todas as imagens no estado:', updatedImages.map((img, idx) => ({
          index: idx,
          id: img.id,
          hasFile: !!img.file,
          isMain: img.isMain,
          fileName: img.file?.name,
          size: formatFileSize(img.file?.size || 0)
        })));
        // Atualizar wizard
        onUpdate({ productImages: updatedImages });
        return updatedImages;
      });
    } else {
      console.warn('⚠️ Nenhuma imagem foi processada com sucesso. Verifique os erros acima.');
      if (fileArray.length > 0) {
        alert('Nenhuma imagem pôde ser processada. Verifique se os arquivos são imagens válidas.');
      }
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
        <h3>Fotos do Produto</h3>
        <p>Selecione suas melhores imagens</p>
        <p className="step-description">
          Escolha uma como foto de capa
        </p>
        <p className="step-description" style={{ marginTop: '8px' }}>
          Mínimo: {calculateMinImages()} fotos, Máximo: {calculateMaxImages()} fotos
        </p>
        <div style={{ 
          marginTop: '0.75rem',
          padding: '0.75rem 1rem',
          background: '#f0fdf4',
          border: '1px solid #86efac',
          borderRadius: '8px'
        }}>
          <p style={{ fontSize: '0.875rem', color: '#166534', margin: 0 }}>
            <img src={DicaIcon} alt="Dica" style={{ width: '18px', height: '18px', verticalAlign: 'middle', marginRight: '0.5rem' }} />
            <strong>Compressão automática:</strong> Imagens acima de 2MB são otimizadas mantendo 85% da qualidade.
          </p>
          <p style={{ fontSize: '0.75rem', color: '#16a34a', margin: '0.25rem 0 0 0' }}>
            <span style={{ color: '#059669', fontWeight: 600, fontSize: '16px', marginRight: '0.5rem' }}>✓</span>
            <strong>Limite: 50MB por arquivo</strong> (não é compartilhado entre as imagens)
          </p>
        </div>
      </div>

      {/* Indicador de Compressão */}
      {isCompressing && (
        <div style={{
          padding: '1rem',
          background: '#f0f9ff',
          border: '1px solid #0ea5e9',
          borderRadius: '8px',
          marginBottom: '1rem',
          display: 'flex',
          alignItems: 'center',
          gap: '0.75rem'
        }}>
          <div style={{
            width: '24px',
            height: '24px',
            border: '3px solid #0ea5e9',
            borderTopColor: 'transparent',
            borderRadius: '50%',
            animation: 'spin 1s linear infinite'
          }}></div>
          <span style={{ color: '#0369a1', fontWeight: 500 }}>
            {compressionProgress || 'Otimizando imagens...'}
          </span>
        </div>
      )}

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
          {/* Indicador de Imagens - Linha separada */}
          <div className="images-indicator">
            <div className="indicator-content">
              <div className="indicator-left">
                <h4 className="indicator-title">
                  Imagens Adicionadas ({uploadedImages.length}/{calculateMaxImages()})
                </h4>
                <p className="indicator-subtitle">
                  {uploadedImages.reduce((total, img) => total + (img.file?.size || 0), 0) > 0 && (
                    <>
                      Tamanho total: {formatFileSize(uploadedImages.reduce((total, img) => total + (img.file?.size || 0), 0))}
                      {' '}• Limite: 50MB por imagem
                    </>
                  )}
                </p>
              </div>
              <div className="indicator-right">
                {uploadedImages.filter(img => (img.file?.size || 0) > 2 * 1024 * 1024).length > 0 && (
                  <span className="optimized-badge">
                    ✨ {uploadedImages.filter(img => (img.file?.size || 0) > 2 * 1024 * 1024).length} imagem(ns) otimizada(s)
                  </span>
                )}
              </div>
            </div>
          </div>
          
          {/* Grid de Imagens - Linha separada abaixo do indicador */}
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

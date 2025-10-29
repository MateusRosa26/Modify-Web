import React, { useState } from 'react';
import type { WizardData } from '../../../types/wizard';
import { useProductCreation } from '../../../hooks/product/product-creation';
import '../../ProductWizard.css';

interface PreviewStepProps {
  data: WizardData;
  onUpdate: (updates: Partial<WizardData>) => void;
  onNext: () => void;
  onPrevious: () => void;
  errors: Record<string, string[]>;
  isLoading: boolean;
}

interface ProductPreview {
  name: string;
  description: string;
  price: number;
  category: string;
  subcategory: string;
  gender: string;
  images: Array<{
    id: string;
    preview: string;
    isMain: boolean;
  }>;
  sizes: string[];
  colors: string[];
  stock: number;
  exclusivity: {
    type: string;
    displayTag: string;
    description: string;
  };
  quality: {
    fabric: string;
    level: string;
  };
  shipping: {
    weight: number;
    dimensions: string;
    packageType: string;
    fragility: string;
  };
}

export const PreviewStep: React.FC<PreviewStepProps> = ({ 
  data, 
  onPrevious
}) => {
  const { createProductWithInventory } = useProductCreation();
  const [publishAction, setPublishAction] = useState<'draft' | 'publish' | 'schedule'>('draft');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [scheduleDate, setScheduleDate] = useState<string>('');
  const [scheduleTime, setScheduleTime] = useState<string>('');

  // Construir preview do produto
  const productPreview: ProductPreview = {
    name: data.name,
    description: data.description,
    price: data.price,
    category: data.categoryName || 'N/A',
    subcategory: data.subcategoryName || 'N/A',
    gender: data.gender || 'N/A',
    images: data.productImages || [],
    sizes: data.selectedSizes || [],
    colors: data.selectedColors || [],
    stock: data.totalStock || 0,
    exclusivity: {
      type: data.exclusivityType || 'N/A',
      displayTag: data.exclusivityDisplayTag || 'N/A',
      description: data.exclusivityDescription || 'N/A'
    },
    quality: {
      fabric: data.qualitySelection?.fabricId || 'N/A',
      level: data.qualitySelection?.finalQualityLevelName || 'N/A'
    },
    shipping: {
      weight: data.shippingData?.weight || 0,
      dimensions: data.shippingData ? 
        `${data.shippingData.packageLength}×${data.shippingData.packageWidth}×${data.shippingData.packageHeight}cm` : 
        'N/A',
      packageType: data.shippingData?.packageType || 'N/A',
      fragility: data.shippingData?.fragility || 'N/A'
    }
  };

  const handlePublishAction = (action: 'draft' | 'publish' | 'schedule') => {
    setPublishAction(action);
  };

  const handleSubmit = async () => {
    setIsSubmitting(true);
    setSubmitError(null);

    try {
      // Validar postagem agendada
      if (publishAction === 'schedule') {
        if (!scheduleDate || !scheduleTime) {
          setSubmitError('Por favor, selecione data e hora para a postagem agendada.');
          return;
        }
        
        const scheduleDateTime = new Date(`${scheduleDate}T${scheduleTime}`);
        const now = new Date();
        
        if (scheduleDateTime <= now) {
          setSubmitError('A data e hora da postagem agendada devem ser futuras.');
          return;
        }
      }

      // Mapear dados do wizard para ProductData
      const productStatus: 'DRAFT' | 'ACTIVE' | 'SOLD_OUT' | 'DISCONTINUED' | 'ARCHIVED' = 
        publishAction === 'draft' ? 'DRAFT' : 
        publishAction === 'publish' ? 'ACTIVE' : 'DRAFT';

      const productData = {
        name: data.name,
        description: data.description,
        price: data.price,
        categoryId: data.categoryId!,
        subcategoryId: data.subcategoryId ?? undefined,
        sellerId: data.sellerId!,
        images: data.productImages?.map(img => img.preview) || [],
        isActive: publishAction === 'publish',
        gender: data.gender ?? undefined,
        cuidadosConservacao: data.cuidadosConservacao,
        tipoEstampa: data.tipoEstampa,
        selectedSizes: data.selectedSizes,
        selectedColors: data.selectedColors,
        weight: data.shippingData?.weight,
        packageLength: data.shippingData?.packageLength,
        packageWidth: data.shippingData?.packageWidth,
        packageHeight: data.shippingData?.packageHeight,
        packageType: data.shippingData?.packageType,
        fragility: data.shippingData?.fragility,
        exclusivityType: data.exclusivityType as any,
        status: productStatus,
        publishDate: publishAction === 'publish' ? new Date() : 
                     publishAction === 'schedule' ? new Date(`${scheduleDate}T${scheduleTime}`) : undefined
      };

      // Mapear estoque
      const inventoryItems = data.stockEntries?.map(entry => ({
        sizeId: entry.sizeName,
        colorId: entry.colorId,
        quantity: entry.quantity,
        isActive: true
      })) || [];

      // Mapear exclusividade
      const exclusivityData = data.exclusivityType ? {
        exclusivityType: data.exclusivityType as any,
        displayTag: data.exclusivityDisplayTag || '',
        isHighlighted: data.exclusivityIsHighlighted || false,
        allowRestock: data.exclusivityAllowRestock || false,
        maxQuantity: data.exclusivityType === 'unique_piece' ? 1 : undefined,
        deliveryDays: data.exclusivityType === 'on_demand' ? 14 : undefined
      } : undefined;

      console.log('Salvando produto:', { productData, inventoryItems, exclusivityData });

      // Criar produto no banco
      const result = await createProductWithInventory(
        productData,
        inventoryItems,
        exclusivityData
      );

      if (result.success) {
        const messages = {
          'draft': 'salvo como rascunho',
          'publish': 'publicado',
          'schedule': 'agendado para publicação'
        };
        
        alert(`Produto ${messages[publishAction]} com sucesso! ID: ${result.productId}`);
        
        // Redirecionar para dashboard
        setTimeout(() => {
          window.location.href = '/seller-dashboard';
        }, 2000);
      } else {
        setSubmitError(result.error || 'Erro ao salvar produto');
      }
      
    } catch (error) {
      console.error('Erro ao salvar produto:', error);
      setSubmitError('Erro ao salvar o produto. Tente novamente.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="step-content">
      <div className="step-header">
        <h2>Passo 12: Preview e Confirmação</h2>
        <p>Revise os dados do seu produto antes de salvar</p>
      </div>

      <div className="preview-container">
        <div className="preview-section">
          <h3>Informações Básicas</h3>
          <div className="preview-grid">
            <div className="preview-item">
              <span className="label">Nome:</span>
              <span className="value">{productPreview.name}</span>
            </div>
            <div className="preview-item">
              <span className="label">Preço:</span>
              <span className="value">R$ {productPreview.price.toFixed(2)}</span>
            </div>
            <div className="preview-item">
              <span className="label">Categoria:</span>
              <span className="value">{productPreview.category}</span>
            </div>
            <div className="preview-item">
              <span className="label">Subcategoria:</span>
              <span className="value">{productPreview.subcategory}</span>
            </div>
            <div className="preview-item">
              <span className="label">Gênero:</span>
              <span className="value">{productPreview.gender}</span>
            </div>
            <div className="preview-item">
              <span className="label">Descrição:</span>
              <span className="value">{productPreview.description}</span>
            </div>
          </div>
        </div>

        <div className="preview-section">
          <h3>Imagens ({productPreview.images.length})</h3>
          <div className="images-preview">
            {productPreview.images.slice(0, 6).map((image, index) => (
              <div key={image.id} className="image-preview">
                <img src={image.preview} alt={`Produto ${index + 1}`} />
                <div className="image-info">
                  <span className="image-type">{image.isMain ? 'Principal' : 'Secundária'}</span>
                </div>
              </div>
            ))}
            {productPreview.images.length > 6 && (
              <div className="image-preview more-images">
                <div className="more-count">+{productPreview.images.length - 6}</div>
                <div className="image-info">
                  <span className="image-type">Mais imagens</span>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="preview-section">
          <h3>Especificações</h3>
          <div className="preview-grid">
            <div className="preview-item">
              <span className="label">Tamanhos:</span>
              <span className="value">{productPreview.sizes.join(', ')}</span>
            </div>
            <div className="preview-item">
              <span className="label">Cores:</span>
              <span className="value">{productPreview.colors.join(', ')}</span>
            </div>
            <div className="preview-item">
              <span className="label">Estoque Total:</span>
              <span className="value">{productPreview.stock} unidades</span>
            </div>
          </div>
        </div>

        {productPreview.exclusivity.type !== 'N/A' && (
          <div className="preview-section">
            <h3>Exclusividade</h3>
            <div className="preview-grid">
              <div className="preview-item">
                <span className="label">Tipo:</span>
                <span className="value">{productPreview.exclusivity.type}</span>
              </div>
              <div className="preview-item">
                <span className="label">Tag:</span>
                <span className="value">{productPreview.exclusivity.displayTag}</span>
              </div>
            </div>
          </div>
        )}

        {data.qualitySelection && (
          <div className="preview-section">
            <h3>Sistema de Qualidade</h3>
            <div className="preview-grid">
              <div className="preview-item">
                <span className="label">Tecido:</span>
                <span className="value">{productPreview.quality.fabric}</span>
              </div>
              <div className="preview-item">
                <span className="label">Nível Final:</span>
                <span className="value">{productPreview.quality.level}</span>
              </div>
            </div>
          </div>
        )}

        {data.shippingData && (
          <div className="preview-section">
            <h3>Medidas de Envio</h3>
            <div className="preview-grid">
              <div className="preview-item">
                <span className="label">Peso:</span>
                <span className="value">{(productPreview.shipping.weight / 1000).toFixed(2)} kg</span>
              </div>
              <div className="preview-item">
                <span className="label">Dimensões:</span>
                <span className="value">{productPreview.shipping.dimensions}</span>
              </div>
              <div className="preview-item">
                <span className="label">Tipo de Embalagem:</span>
                <span className="value">{productPreview.shipping.packageType}</span>
              </div>
              <div className="preview-item">
                <span className="label">Fragilidade:</span>
                <span className="value">{productPreview.shipping.fragility}</span>
              </div>
            </div>
          </div>
        )}

        <div className="preview-section">
          <h3>Ações de Publicação</h3>
          <div className="publish-actions">
            <div className="action-options">
              <label className={`action-option ${publishAction === 'draft' ? 'selected' : ''}`}>
                <input
                  type="radio"
                  name="publishAction"
                  value="draft"
                  checked={publishAction === 'draft'}
                  onChange={() => handlePublishAction('draft')}
                />
                <div className="action-content">
                  <span className="icon">💾</span>
                  <div className="text">
                    <span className="title">Salvar como Rascunho</span>
                    <span className="description">Salva o produto para editar depois</span>
                  </div>
                </div>
              </label>

              <label className={`action-option ${publishAction === 'publish' ? 'selected' : ''}`}>
                <input
                  type="radio"
                  name="publishAction"
                  value="publish"
                  checked={publishAction === 'publish'}
                  onChange={() => handlePublishAction('publish')}
                />
                <div className="action-content">
                  <span className="icon">🚀</span>
                  <div className="text">
                    <span className="title">Publicar Agora</span>
                    <span className="description">Torna o produto visível para clientes</span>
                  </div>
                </div>
              </label>

              <label className={`action-option ${publishAction === 'schedule' ? 'selected' : ''}`}>
                <input
                  type="radio"
                  name="publishAction"
                  value="schedule"
                  checked={publishAction === 'schedule'}
                  onChange={() => handlePublishAction('schedule')}
                />
                <div className="action-content">
                  <span className="icon">⏰</span>
                  <div className="text">
                    <span className="title">Agendar Publicação</span>
                    <span className="description">Define quando o produto será publicado</span>
                  </div>
                </div>
              </label>
            </div>

            {publishAction === 'schedule' && (
              <div className="schedule-options">
                <div className="form-group">
                  <label htmlFor="scheduleDate">Data de Publicação:</label>
                  <input
                    type="date"
                    id="scheduleDate"
                    value={scheduleDate}
                    onChange={(e) => setScheduleDate(e.target.value)}
                    min={new Date().toISOString().split('T')[0]}
                    className="form-input"
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="scheduleTime">Hora de Publicação:</label>
                  <input
                    type="time"
                    id="scheduleTime"
                    value={scheduleTime}
                    onChange={(e) => setScheduleTime(e.target.value)}
                    className="form-input"
                  />
                </div>
              </div>
            )}

            {submitError && (
              <div className="error-message">
                <p>{submitError}</p>
              </div>
            )}

            <div className="action-buttons">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={onPrevious}
                disabled={isSubmitting}
              >
                Anterior
              </button>

              <button
                type="button"
                className="btn btn-primary"
                onClick={handleSubmit}
                disabled={isSubmitting}
              >
                {isSubmitting ? (
                  <>
                    <span className="spinner"></span>
                    {publishAction === 'draft' ? 'Salvando...' : 
                     publishAction === 'publish' ? 'Publicando...' : 'Agendando...'}
                  </>
                ) : (
                  <>
                    {publishAction === 'draft' ? '💾 Salvar Rascunho' : 
                     publishAction === 'publish' ? '🚀 Publicar Produto' : '⏰ Agendar Publicação'}
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

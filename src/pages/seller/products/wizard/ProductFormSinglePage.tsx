// =====================================================
// NOVO FORMULÁRIO DE PRODUTO - 1 PÁGINA ÚNICA
// Refatoração do wizard de 12 steps para scroll único
// =====================================================

import React, { useState, useEffect, useRef } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useProductWizard } from '@hooks/product-wizard/useProductWizard';
import { useProductCreation } from '@hooks/product/product-creation';
import { uploadProductImages } from '@utils/product-image-upload';
import { supabase } from '@lib/supabase';
import { GenderStep } from './steps/GenderStep';
import { CategoryStep } from './steps/CategoryStep';
import { SubcategoryStep } from './steps/SubcategoryStep';
import { BasicInfoStep } from './steps/BasicInfoStep';
import { ImageUploadStep } from './steps/ImageUploadStep';
import { ShippingStep } from './steps/ShippingStep';
import { SizeStep } from './steps/SizeStep';
import { ColorStep } from './steps/ColorStep';
import { StockStep } from './steps/StockStep';
import { ExclusivityStep } from './steps/ExclusivityStep';
import { QualityStep } from './steps/QualityStep';
import './ProductFormSinglePage.css';

const queryClient = new QueryClient();

// Definição das seções para o menu lateral
const SECTIONS = [
  { id: 'gender', label: 'Gênero', icon: '📋', required: true },
  { id: 'category', label: 'Categoria', icon: '📁', required: true },
  { id: 'subcategory', label: 'Subcategoria', icon: '📂', required: true },
  { id: 'name-description', label: 'Nome e Descrição', icon: '📝', required: true },
  { id: 'photos', label: 'Fotos e Vídeo', icon: '📸', required: true },
  { id: 'prices', label: 'Preços', icon: '💰', required: true },
  { id: 'dimensions', label: 'Peso e Dimensões', icon: '📏', required: false },
  { id: 'variations', label: 'Variações', icon: '🎨', required: false },
  { id: 'stock', label: 'Estoque', icon: '📦', required: false },
  { id: 'exclusivity', label: 'Exclusividade', icon: '⭐', required: false },
  { id: 'quality', label: 'Qualidade', icon: '✨', required: false },
];

export const ProductFormSinglePage: React.FC = () => {
  const {
    state,
    updateData,
    resetWizard,
    isStepValid
  } = useProductWizard();

  const { createProductWithInventory, updateProductWithInventory } = useProductCreation();
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [editingProductId, setEditingProductId] = useState<string | null>(null);

  const [activeSection, setActiveSection] = useState<string>('gender');
  const [completedSections, setCompletedSections] = useState<Set<string>>(new Set());
  const sectionRefs = useRef<Record<string, HTMLDivElement | null>>({});

  // Carregar dados de duplicação ou edição do localStorage se existirem
  useEffect(() => {
    // Verificar primeiro se há dados de edição
    const editData = localStorage.getItem('product_edit_data');
    if (editData) {
      try {
        const data = JSON.parse(editData);
        
        // Limpar localStorage após carregar
        localStorage.removeItem('product_edit_data');
        
        // Extrair ID do produto sendo editado
        const productId = data.editingProductId;
        if (productId) {
          setEditingProductId(productId);
        }
        
        // Preparar dados para o wizard (remover campos auxiliares)
        const { editingProductId, originalImages, duplicationImages, ...wizardData } = data;
        
        // Preencher wizard com os dados do produto
        updateData(wizardData);
        
        // Se há imagens, armazenar para o ImageUploadStep processar
        if (originalImages && originalImages.length > 0) {
          updateData({ 
            duplicationImages: originalImages.map((img: any) => ({
              url: img.image || img.image_url,
              isPrimary: img.is_primary || false,
              order: img.order || 0,
              imageType: img.image_type
            }))
          });
        }
      } catch (error) {
        console.error('Erro ao carregar dados de edição:', error);
      }
      return; // Não processar duplicação se já processou edição
    }
    
    // Verificar dados de duplicação
    const duplicationData = localStorage.getItem('product_duplication_data');
    if (duplicationData) {
      try {
        const data = JSON.parse(duplicationData);
        
        // Limpar localStorage após carregar
        localStorage.removeItem('product_duplication_data');
        
        // Preparar dados para o wizard (remover campos auxiliares)
        const { copyImages, originalImages, duplicationImages, ...wizardData } = data;
        
        // Preencher wizard com os dados duplicados
        updateData(wizardData);
        
        // Se há imagens para copiar, armazenar para o ImageUploadStep processar
        if (copyImages && originalImages && originalImages.length > 0) {
          updateData({ 
            duplicationImages: originalImages.map((img: any) => ({
              url: img.image,
              isPrimary: img.is_primary,
              order: img.order || 0,
              imageType: img.image_type
            }))
          });
        }
      } catch (error) {
        console.error('Erro ao carregar dados de duplicação:', error);
      }
    }
  }, []); // Executar apenas uma vez ao montar

  // Verificar seções completas
  useEffect(() => {
    const completed = new Set<string>();
    
    if (state.data.gender) completed.add('gender');
    if (state.data.categoryId) completed.add('category');
    if (state.data.subcategoryId) completed.add('subcategory');
    if (state.data.name && state.data.description) completed.add('name-description');
    if (state.data.images && state.data.images.length > 0) completed.add('photos');
    if (state.data.price && state.data.price > 0) completed.add('prices');
    if (state.data.weight && state.data.packageLength) completed.add('dimensions');
    if (state.data.selectedSizes && state.data.selectedSizes.length > 0) completed.add('variations');
    if (state.data.inventory && state.data.inventory.length > 0) completed.add('stock');
    if (state.data.exclusivityType) completed.add('exclusivity');
    if (state.data.qualityLevel) completed.add('quality');
    
    setCompletedSections(completed);
  }, [state.data]);

  // Scroll suave para seção
  const scrollToSection = (sectionId: string) => {
    const element = sectionRefs.current[sectionId];
    if (element) {
      element.scrollIntoView({ behavior: 'smooth', block: 'start' });
      setActiveSection(sectionId);
    }
  };

  // Detectar seção ativa durante scroll
  useEffect(() => {
    const handleScroll = () => {
      const scrollPosition = window.scrollY + 200; // Offset para header fixo
      
      for (const section of SECTIONS) {
        const element = sectionRefs.current[section.id];
        if (element) {
          const { offsetTop, offsetHeight } = element;
          if (scrollPosition >= offsetTop && scrollPosition < offsetTop + offsetHeight) {
            setActiveSection(section.id);
            break;
          }
        }
      }
    };

    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const handleCancel = () => {
    if (confirm('Tem certeza que deseja cancelar? Todos os dados serão perdidos.')) {
      resetWizard();
      window.history.back();
    }
  };

  // Função base para salvar produto (reutilizável para rascunho e publicação)
  const saveProduct = async (status: 'DRAFT' | 'ACTIVE', requireFullValidation: boolean = false) => {
    setIsSaving(true);
    setSaveError(null);
    setSaveSuccess(false);

    try {
      // Validar sellerId
      if (!state.data.sellerId) {
        setSaveError('Erro: Vendedor não identificado. Por favor, faça login novamente.');
        setIsSaving(false);
        return;
      }

      // Validar campos obrigatórios básicos
      if (!state.data.name || !state.data.description || !state.data.price || !state.data.categoryId) {
        setSaveError('Por favor, preencha todos os campos obrigatórios: Nome, Descrição, Preço e Categoria.');
        setIsSaving(false);
        return;
      }

      // Validações mais rigorosas para publicação
      if (status === 'ACTIVE') {
        // Validar imagens (mínimo 3) - obrigatório para publicação
        if (!state.data.productImages || state.data.productImages.length < 3) {
          setSaveError('É necessário pelo menos 3 imagens para publicar o produto.');
          setIsSaving(false);
          return;
        }

        // Validações adicionais apenas se requireFullValidation for true
        if (requireFullValidation) {
          // Validar que há estoque se necessário
          if (!state.data.stockEntries || state.data.stockEntries.length === 0) {
            setSaveError('É necessário adicionar pelo menos um item de estoque para publicar o produto.');
            setIsSaving(false);
            return;
          }

          // Validar que há estoque disponível
          const hasStock = state.data.stockEntries.some(entry => entry.quantity > 0);
          if (!hasStock) {
            setSaveError('É necessário ter pelo menos um item com estoque disponível para publicar o produto.');
            setIsSaving(false);
            return;
          }
        }
      }

      // Mapear dados do wizard para ProductData
      const productData = {
        name: state.data.name,
        description: state.data.description,
        price: state.data.price,
        categoryId: state.data.categoryId,
        subcategoryId: state.data.subcategoryId ?? undefined,
        sellerId: state.data.sellerId,
        images: [], // Não usado - imagens serão salvas em product_images separadamente
        isActive: status === 'ACTIVE', // true para ACTIVE, false para DRAFT
        gender: state.data.gender ?? undefined,
        cuidadosConservacao: state.data.cuidadosConservacao,
        selectedSizes: state.data.selectedSizes,
        selectedColors: state.data.selectedColors,
        sizeTableId: state.data.selectedSizeTableType === 'category' ? state.data.selectedSizeTable : undefined,
        subcategorySizeTableId: state.data.selectedSizeTableType === 'subcategory' ? state.data.selectedSizeTable : undefined,
        weight: state.data.weight,
        packageLength: state.data.packageLength,
        packageWidth: state.data.packageWidth,
        packageHeight: state.data.packageHeight,
        exclusivityType: state.data.exclusivityType as any,
        status: status,
      };

      // Mapear estoque
      const inventoryItems = state.data.stockEntries?.map(entry => ({
        sizeName: entry.sizeName,
        colorId: entry.colorId,
        colorName: entry.colorName,
        // CORRIGIDO: Se tem colorHex É uma cor customizada
        isCustomColor: !!entry.colorHex,
        sizeTableId: productData.sizeTableId,
        subcategorySizeTableId: productData.subcategorySizeTableId,
        quantity: entry.quantity,
        isActive: true
      })) || [];

      console.log('📦 Itens de estoque mapeados:', inventoryItems.length);
      console.log('📋 Detalhes do estoque:', inventoryItems);

      // Mapear exclusividade
      const exclusivityData = state.data.exclusivityType ? {
        exclusivityType: state.data.exclusivityType as any,
        displayTag: state.data.exclusivityDisplayTag || '',
        isHighlighted: state.data.exclusivityIsHighlighted || false,
        allowRestock: state.data.exclusivityAllowRestock || false,
        maxQuantity: state.data.exclusivityType === 'unique_piece' ? 1 : undefined,
        deliveryDays: state.data.exclusivityType === 'on_demand' ? 14 : undefined
      } : undefined;

      console.log('💾 Salvando produto:', { productData, inventoryItems, exclusivityData, isEditing: !!editingProductId, status });

      // Criar ou atualizar produto no banco
      const result = editingProductId
        ? await updateProductWithInventory(
            editingProductId,
            productData,
            inventoryItems,
            exclusivityData
          )
        : await createProductWithInventory(
            productData,
            inventoryItems,
            exclusivityData
          );

      console.log('✅ Resultado da criação do produto:', result);

      if (result.success && result.productId) {
        console.log(`✅ Produto ${editingProductId ? 'atualizado' : 'criado'} com sucesso! ID: ${result.productId}`);
        // Fazer upload das imagens
        if (state.data.productImages && state.data.productImages.length > 0) {
          try {
            console.log('📸 Iniciando upload de imagens...');
            console.log(`📊 Total de imagens no estado: ${state.data.productImages.length}`);
            console.log('📋 Imagens no estado:', state.data.productImages.map((img, idx) => ({
              index: idx,
              id: img.id,
              hasFile: !!img.file,
              isMain: img.isMain,
              preview: img.preview?.substring(0, 50) + '...'
            })));
            
            // Se estiver editando, deletar imagens antigas que não estão mais na lista
            if (editingProductId) {
              // Buscar imagens atuais do produto
              const { data: existingImages } = await supabase
                .from('product_images')
                .select('id')
                .eq('product_id', result.productId);
              
              // Identificar IDs das imagens que devem ser mantidas (imagens que têm ID do banco e não têm file novo)
              const keptImageIds = state.data.productImages
                .filter(img => {
                  // Se tem file, é nova ou foi alterada
                  // Se não tem file mas tem preview que é URL (não blob), é imagem existente
                  return !img.file && img.preview && !img.preview.startsWith('blob:');
                })
                .map(img => {
                  // Tentar extrair ID do preview se for URL do banco
                  // Ou usar o ID se já estiver no formato correto
                  return img.id && img.id.startsWith && !img.id.startsWith('temp_') ? img.id : null;
                })
                .filter(id => id !== null) as string[];
              
              // Deletar imagens que não estão mais na lista
              if (existingImages && existingImages.length > 0) {
                const imagesToDelete = existingImages
                  .filter(img => !keptImageIds.includes(img.id))
                  .map(img => img.id);
                
                if (imagesToDelete.length > 0) {
                  console.log(`🗑️ Deletando ${imagesToDelete.length} imagens antigas...`);
                  await supabase
                    .from('product_images')
                    .delete()
                    .in('id', imagesToDelete);
                }
              }
            }
            
            // Filtrar apenas imagens novas (que têm file) para fazer upload
            const newImageFiles = state.data.productImages
              .filter(img => img.file !== null && img.file !== undefined)
              .map(img => ({
                id: img.id,
                file: img.file!,
                preview: img.preview,
                isMain: img.isMain,
                colorId: img.colorId,
                colorName: img.colorName,
              }));
            
            console.log(`🔍 Imagens filtradas com file: ${newImageFiles.length} de ${state.data.productImages.length}`);
            console.log('📋 Imagens que serão enviadas:', newImageFiles.map((img, idx) => ({
              index: idx,
              isMain: img.isMain,
              fileName: img.file.name
            })));
            
            // Fazer upload apenas das imagens novas
            if (newImageFiles.length > 0) {
              const uploadedImages = await uploadProductImages(
                newImageFiles,
                result.productId,
                state.data.sellerId!
              );
              
              console.log(`✅ ${uploadedImages.length} imagens novas enviadas com sucesso`);
            } else {
              console.log('ℹ️ Nenhuma imagem nova para fazer upload (todas já existem)');
            }
          } catch (imageError: any) {
            console.error('Erro ao fazer upload de imagens:', imageError);
            // Não falhar o salvamento se apenas o upload de imagens falhar
            const errorMessage = editingProductId 
              ? 'Produto atualizado, mas houve erro ao fazer upload de algumas imagens. Você pode adicioná-las depois.'
              : 'Produto criado, mas houve erro ao fazer upload de algumas imagens. Você pode adicioná-las depois.';
            setSaveError(errorMessage);
          }
        }

        setSaveSuccess(true);
        const successMessage = status === 'ACTIVE' 
          ? 'Produto publicado com sucesso!'
          : 'Produto salvo como rascunho com sucesso!';
        
        // Mostrar mensagem de sucesso e aguardar confirmação do usuário
        alert(successMessage + '\n\nClique em OK para ver seus produtos.');
        
        // Redirecionar para lista de produtos
        window.location.href = '/seller/products';
      } else {
        // Erro ao criar produto
        console.error('❌ Erro ao criar produto:', result.error);
        const errorMsg = result.error || 'Erro ao salvar produto. Por favor, tente novamente.';
        setSaveError(errorMsg);
        alert('❌ Erro ao criar produto:\n\n' + errorMsg);
      }
    } catch (error: any) {
      console.error('Erro ao salvar produto:', error);
      setSaveError(error.message || 'Erro inesperado ao salvar produto. Por favor, tente novamente.');
    } finally {
      setIsSaving(false);
    }
  };

  // Handler para salvar como rascunho
  const handleSaveDraft = async () => {
    await saveProduct('DRAFT', false);
  };

  // Handler para publicar produto
  const handlePublish = async () => {
    await saveProduct('ACTIVE', true);
  };

  const handleBackToSite = () => {
    window.history.back();
  };

  // Calcular progresso
  const completedCount = completedSections.size;
  const totalRequired = SECTIONS.filter(s => s.required).length;
  const progress = Math.round((completedCount / totalRequired) * 100);

  return (
    <QueryClientProvider client={queryClient}>
      <div className="product-form-single-page">
        {/* Header Fixo */}
        <header className="form-header-fixed">
          <div className="form-header-content">
            <button 
              onClick={handleBackToSite}
              className="btn-back"
            >
              ← Voltar
            </button>
            <h1 className="form-header-title">Novo Produto</h1>
            
            {saveError && (
              <div className="save-error-message" style={{ 
                color: '#ef4444', 
                fontSize: '14px', 
                padding: '8px 16px',
                background: '#fee2e2',
                borderRadius: '8px',
                marginRight: '12px'
              }}>
                {saveError}
              </div>
            )}
            {saveSuccess && (
              <div className="save-success-message" style={{ 
                color: '#059669', 
                fontSize: '14px', 
                padding: '8px 16px',
                background: '#d1fae5',
                borderRadius: '8px',
                marginRight: '12px'
              }}>
                Produto salvo com sucesso!
              </div>
            )}
            <div className="form-header-actions">
              <button 
                onClick={handleCancel}
                className="btn btn-secondary"
                disabled={isSaving}
              >
                Cancelar
              </button>
              <button 
                onClick={handleSaveDraft}
                className="btn btn-secondary"
                disabled={isSaving}
              >
                {isSaving ? 'Salvando...' : 'Salvar Rascunho'}
              </button>
              <button 
                onClick={handlePublish}
                className="btn btn-primary"
                disabled={isSaving}
              >
                {isSaving ? 'Publicando...' : 'Publicar Produto'}
              </button>
            </div>
          </div>
        </header>

        <div className="form-layout">
          {/* Menu Lateral Fixo */}
          <aside className="form-sidebar">
            <div className="sidebar-content">
              <div className="sidebar-progress">
                <div className="progress-info">
                  <span className="progress-text">{completedCount} de {totalRequired} seções</span>
                  <div className="progress-bar-mini">
                    <div 
                      className="progress-bar-fill"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                </div>
              </div>

              <nav className="sidebar-nav">
                <ul className="sidebar-nav-list">
                  {SECTIONS.map((section) => {
                    const isCompleted = completedSections.has(section.id);
                    const isActive = activeSection === section.id;
                    
                    return (
                      <li key={section.id}>
                        <button
                          onClick={() => scrollToSection(section.id)}
                          className={`sidebar-nav-item ${isActive ? 'active' : ''} ${isCompleted ? 'completed' : ''}`}
                        >
                          <span className="nav-icon">{section.icon}</span>
                          <span className="nav-label">{section.label}</span>
                          {isCompleted && <span className="nav-check">✓</span>}
                          {section.required && <span className="nav-required">*</span>}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </nav>
            </div>
          </aside>

          {/* Conteúdo Principal */}
          <main className="form-main-content">
            {/* Seção: Gênero */}
            <section 
              id="gender"
              ref={(el) => (sectionRefs.current['gender'] = el)}
              className="form-section"
            >
              <div className="section-header">
                <h2 className="section-title">📋 Gênero</h2>
                <p className="section-description">Para quem é este produto?</p>
              </div>
              <div className="section-content">
                <GenderStep
                  data={state.data}
                  onUpdate={updateData}
                  onNext={() => {}}
                  onPrevious={() => {}}
                  errors={state.errors}
                  isLoading={false}
                />
              </div>
            </section>

            {/* Seção: Categoria */}
            <section 
              id="category"
              ref={(el) => (sectionRefs.current['category'] = el)}
              className="form-section"
            >
              <div className="section-header">
                <h2 className="section-title">📁 Categoria</h2>
                <p className="section-description">Selecione a categoria do produto</p>
              </div>
              <div className="section-content">
                <CategoryStep
                  data={state.data}
                  onUpdate={updateData}
                  onNext={() => {}}
                  onPrevious={() => {}}
                  errors={state.errors}
                  isLoading={false}
                />
              </div>
            </section>

            {/* Seção: Subcategoria */}
            <section 
              id="subcategory"
              ref={(el) => (sectionRefs.current['subcategory'] = el)}
              className="form-section"
            >
              <div className="section-header">
                <h2 className="section-title">📂 Subcategoria</h2>
                <p className="section-description">Selecione a subcategoria do produto</p>
              </div>
              <div className="section-content">
                <SubcategoryStep
                  data={state.data}
                  onUpdate={updateData}
                  onNext={() => {}}
                  onPrevious={() => {}}
                  errors={state.errors}
                  isLoading={false}
                />
              </div>
            </section>

            {/* Seção: Nome e Descrição */}
            <section 
              id="name-description"
              ref={(el) => (sectionRefs.current['name-description'] = el)}
              className="form-section"
            >
              <div className="section-header">
                <h2 className="section-title">📝 Nome e Descrição</h2>
                <p className="section-description">Informações básicas do produto</p>
              </div>
              <div className="section-content">
                <BasicInfoStep
                  data={state.data}
                  onUpdate={updateData}
                  onNext={() => {}}
                  onPrevious={() => {}}
                  errors={state.errors}
                  isLoading={false}
                />
              </div>
            </section>

            {/* Seção: Fotos e Vídeo */}
            <section 
              id="photos"
              ref={(el) => (sectionRefs.current['photos'] = el)}
              className="form-section"
            >
              <div className="section-header">
                <h2 className="section-title">📸 Fotos e Vídeo</h2>
                <p className="section-description">Adicione imagens do produto</p>
              </div>
              <div className="section-content">
                <ImageUploadStep
                  data={state.data}
                  onUpdate={updateData}
                  onNext={() => {}}
                  onPrevious={() => {}}
                  errors={state.errors}
                  isLoading={false}
                />
              </div>
            </section>

            {/* Seção: Preços */}
            <section 
              id="prices"
              ref={(el) => (sectionRefs.current['prices'] = el)}
              className="form-section"
            >
              <div className="section-header">
                <h2 className="section-title">💰 Preços</h2>
                <p className="section-description">Defina o preço de venda</p>
              </div>
              <div className="section-content">
                {/* Preço já está no BasicInfoStep, vamos extrair para seção separada depois */}
                <div className="price-section">
                  <label className="form-label">
                    Preço de venda (R$) *
                  </label>
                  <input
                    type="text"
                    className="form-input"
                    value={state.data.price ? state.data.price.toFixed(2).replace('.', ',') : ''}
                    onChange={(e) => {
                      const value = e.target.value.replace(/\D/g, '');
                      const numericValue = value === '' ? 0 : parseFloat(value) / 100;
                      updateData({ price: numericValue });
                    }}
                    placeholder="0,00"
                  />
                  {state.errors.price && (
                    <div className="form-error">{state.errors.price.join(', ')}</div>
                  )}
                </div>
              </div>
            </section>

            {/* Seção: Peso e Dimensões */}
            <section 
              id="dimensions"
              ref={(el) => (sectionRefs.current['dimensions'] = el)}
              className="form-section"
            >
              <div className="section-header">
                <h2 className="section-title">📏 Peso e Dimensões</h2>
                <p className="section-description">Informações para cálculo de frete</p>
              </div>
              <div className="section-content">
                <ShippingStep
                  data={state.data}
                  onUpdate={updateData}
                  onNext={() => {}}
                  onPrevious={() => {}}
                  errors={state.errors}
                  isLoading={false}
                />
              </div>
            </section>

            {/* Seção: Variações (Tamanhos e Cores) */}
            <section 
              id="variations"
              ref={(el) => (sectionRefs.current['variations'] = el)}
              className="form-section"
            >
              <div className="section-header">
                <h2 className="section-title">🎨 Variações</h2>
                <p className="section-description">Tamanhos e cores disponíveis</p>
              </div>
              <div className="section-content">
                <div className="variations-grid">
                  <div className="variation-item">
                    <h3>Tamanhos</h3>
                    <SizeStep
                      data={state.data}
                      onUpdate={updateData}
                      onNext={() => {}}
                      onPrevious={() => {}}
                      errors={state.errors}
                      isLoading={false}
                    />
                  </div>
                  <div className="variation-item">
                    <h3>Cores</h3>
                    <ColorStep
                      data={state.data}
                      onUpdate={updateData}
                      onNext={() => {}}
                      onPrevious={() => {}}
                      errors={state.errors}
                      isLoading={false}
                    />
                  </div>
                </div>
              </div>
            </section>

            {/* Seção: Estoque */}
            <section 
              id="stock"
              ref={(el) => (sectionRefs.current['stock'] = el)}
              className="form-section"
            >
              <div className="section-header">
                <h2 className="section-title">📦 Estoque</h2>
                <p className="section-description">Controle de estoque por variação</p>
              </div>
              <div className="section-content">
                <StockStep
                  data={state.data}
                  onUpdate={updateData}
                  onNext={() => {}}
                  onPrevious={() => {}}
                  errors={state.errors}
                  isLoading={false}
                />
              </div>
            </section>

            {/* Seção: Exclusividade */}
            <section 
              id="exclusivity"
              ref={(el) => (sectionRefs.current['exclusivity'] = el)}
              className="form-section"
            >
              <div className="section-header">
                <h2 className="section-title">⭐ Exclusividade</h2>
                <p className="section-description">Tipo de exclusividade do produto</p>
              </div>
              <div className="section-content">
                <ExclusivityStep
                  data={state.data}
                  onUpdate={updateData}
                  onNext={() => {}}
                  onPrevious={() => {}}
                  errors={state.errors}
                  isLoading={false}
                />
              </div>
            </section>

            {/* Seção: Qualidade */}
            <section 
              id="quality"
              ref={(el) => (sectionRefs.current['quality'] = el)}
              className="form-section"
            >
              <div className="section-header">
                <h2 className="section-title">✨ Qualidade (Beta)</h2>
                <p className="section-description">Nível de qualidade e características</p>
              </div>
              <div className="section-content">
                <QualityStep
                  data={state.data}
                  onUpdate={updateData}
                  onNext={() => {}}
                  onPrevious={() => {}}
                  errors={state.errors}
                  isLoading={false}
                />
              </div>
            </section>
          </main>
        </div>

        {/* Footer Fixo */}
        <footer className="form-footer-fixed">
          <div className="form-footer-content">
            <button 
              onClick={handleCancel}
              className="btn btn-secondary"
              disabled={isSaving}
            >
              Cancelar
            </button>
            <button 
              onClick={handleSaveDraft}
              className="btn btn-secondary"
              disabled={isSaving}
            >
              {isSaving ? 'Salvando...' : 'Salvar Rascunho'}
            </button>
            <button 
              onClick={handlePublish}
              className="btn btn-primary"
              disabled={isSaving}
            >
              {isSaving ? 'Publicando...' : 'Publicar Produto'}
            </button>
          </div>
        </footer>
      </div>
    </QueryClientProvider>
  );
};


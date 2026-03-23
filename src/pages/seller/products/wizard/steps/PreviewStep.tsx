import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import type { WizardData } from '@/types/product/product-wizard.types';
import { useProductCreation } from '@hooks/product/product-creation';
import { uploadProductImages } from '@utils/product-image-upload';
import { mapSubcategoryNameToClothingType, meetsGrammageForPoints } from '@utils/grammage-clothing-type';
import { supabase } from '@lib/supabase';
import { useProductColors } from '@hooks/product/use-product-colors';
import { getColorDisplayName } from '@lib/colors';
import { useQualitySystem } from '@hooks/quality/useQualitySystem';
import { AlertModal } from '@components/common/AlertModal';
import s from '../ProductWizard.module.css';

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
  quality: {
    fabric: string;
    finishing: string[];
    performance: string[];
    construction: string[];
  };
  shipping: {
    weight: number;
    dimensions: string;
  };
}

export const PreviewStep: React.FC<PreviewStepProps> = ({ 
  data, 
  onPrevious
}) => {
  const navigate = useNavigate();
  const { createProductWithInventory } = useProductCreation();
  const { colorsData } = useProductColors(data.sellerId || undefined);
  const { getFabricById, getQualityParameterById } = useQualitySystem({
    categoryId: data.categoryId,
    subcategoryName: data.subcategoryName,
    initialSelection: data.qualitySelection || null,
  });
  const [publishAction, setPublishAction] = useState<'draft' | 'publish' | 'schedule'>('draft');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [scheduleDate, setScheduleDate] = useState<string>('');
  const [scheduleTime, setScheduleTime] = useState<string>('');
  const [successModal, setSuccessModal] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    type: 'success' | 'warning';
  }>({ isOpen: false, title: '', message: '', type: 'success' });

  // Buscar nome do tecido
  const fabricName = useMemo(() => {
    if (!data.qualitySelection?.fabricId) return 'N/A';
    const fabric = getFabricById(data.qualitySelection.fabricId);
    return fabric?.display_name || fabric?.name || data.qualitySelection.fabricId;
  }, [data.qualitySelection?.fabricId, getFabricById]);

  // Buscar nomes dos parâmetros de qualidade selecionados
  const finishingNames = useMemo(() => {
    if (!data.qualitySelection?.finishingIds || data.qualitySelection.finishingIds.length === 0) return [];
    return data.qualitySelection.finishingIds
      .map(id => {
        const param = getQualityParameterById('finishing', id);
        return param?.display_name || param?.name || id;
      })
      .filter(Boolean);
  }, [data.qualitySelection?.finishingIds, getQualityParameterById]);

  const performanceNames = useMemo(() => {
    if (!data.qualitySelection?.performanceIds || data.qualitySelection.performanceIds.length === 0) return [];
    return data.qualitySelection.performanceIds
      .map(id => {
        const param = getQualityParameterById('performance', id);
        return param?.display_name || param?.name || id;
      })
      .filter(Boolean);
  }, [data.qualitySelection?.performanceIds, getQualityParameterById]);

  const constructionNames = useMemo(() => {
    if (!data.qualitySelection?.constructionIds || data.qualitySelection.constructionIds.length === 0) return [];
    return data.qualitySelection.constructionIds
      .map(id => {
        const param = getQualityParameterById('construction', id);
        return param?.display_name || param?.name || id;
      })
      .filter(Boolean);
  }, [data.qualitySelection?.constructionIds, getQualityParameterById]);

  // Buscar nomes das cores com seus hex codes
  const colorDisplayList = useMemo(() => {
    if (!data.selectedColors || data.selectedColors.length === 0) return [];
    
    return data.selectedColors.map(colorId => {
      const colorInfo = colorsData?.availableColors?.find(c => c.id === colorId);
      if (colorInfo) {
        return {
          id: colorId,
          name: colorInfo.displayName || colorInfo.name,
          hex: colorInfo.hexCode,
        };
      }
      // Fallback: tentar pegar do stockEntries
      const stockEntry = data.stockEntries?.find(e => e.colorId === colorId);
      if (stockEntry) {
        return {
          id: colorId,
          name: stockEntry.colorName || colorId,
          hex: stockEntry.colorHex || '#000000',
        };
      }
      return {
        id: colorId,
        name: colorId,
        hex: '#000000',
      };
    });
  }, [data.selectedColors, data.stockEntries, colorsData?.availableColors]);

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
    quality: {
      fabric: fabricName,
      finishing: finishingNames,
      performance: performanceNames,
      construction: constructionNames,
    },
    shipping: {
      weight: data.shippingData?.weight || 0,
      dimensions: data.shippingData ? 
        `${data.shippingData.packageLength}×${data.shippingData.packageWidth}×${data.shippingData.packageHeight}cm` : 
        'N/A'
    }
  };

  const handlePublishAction = (action: 'draft' | 'publish' | 'schedule') => {
    setPublishAction(action);
  };

  const handleSubmit = async () => {
    setIsSubmitting(true);
    setSubmitError(null);

    try {
      // ✅ VALIDAÇÃO: Verificar se sellerId existe
      if (!data.sellerId) {
        console.error('❌ Erro: sellerId não encontrado nos dados do wizard');
        console.error('📦 Dados completos:', data);
        setSubmitError('Erro: Vendedor não identificado. Por favor, faça login novamente e tente criar o produto.');
        setIsSubmitting(false);
        return;
      }
      
      console.log('✅ SellerId encontrado:', data.sellerId);

      // Validar imagens antes de criar produto (mínimo 2)
      if (!data.productImages || data.productImages.length < 2) {
        setSubmitError('É necessário pelo menos 2 imagens para criar o produto.');
        setIsSubmitting(false);
        return;
      }

      // Validar postagem agendada
      if (publishAction === 'schedule') {
        if (!scheduleDate || !scheduleTime) {
          setSubmitError('Por favor, selecione data e hora para a postagem agendada.');
          setIsSubmitting(false);
          return;
        }
        
        const scheduleDateTime = new Date(`${scheduleDate}T${scheduleTime}`);
        const now = new Date();
        
        if (scheduleDateTime <= now) {
          setSubmitError('A data e hora da postagem agendada devem ser futuras.');
          setIsSubmitting(false);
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
        images: [], // Não usado mais - imagens serão salvas em product_images separadamente
        isActive: publishAction === 'publish',
        gender: data.gender ?? undefined,
        cuidadosConservacao: data.cuidadosConservacao,
        selectedSizes: data.selectedSizes,
        selectedColors: data.selectedColors,
        sizeTableId: data.selectedSizeTableType === 'category' ? data.selectedSizeTable : undefined,
        subcategorySizeTableId: data.selectedSizeTableType === 'subcategory' ? data.selectedSizeTable : undefined,
        weight: data.shippingData?.weight,
        packageLength: data.shippingData?.packageLength,
        packageWidth: data.shippingData?.packageWidth,
        packageHeight: data.shippingData?.packageHeight,
        status: productStatus,
        publishDate: publishAction === 'publish' ? new Date() : 
                     publishAction === 'schedule' ? new Date(`${scheduleDate}T${scheduleTime}`) : undefined
      };

      // Mapear estoque
      // Importante: sizeName é STRING ("P", "M", "G"), não UUID
      // colorId é UUID de standard_colors OU seller_custom_colors
      // Precisamos diferenciar para salvar no campo correto
      
      // Verificar cores que não foram encontradas no colorsData
      const missingColorIds = data.stockEntries?.filter(entry => {
        if (!entry.colorId) return false;
        const colorInfo = colorsData?.availableColors?.find(c => c.id === entry.colorId);
        return !colorInfo;
      }).map(e => e.colorId) || [];
      
      // Se houver cores não encontradas, verificar diretamente no banco
      const customColorIds = new Set<string>();
      if (missingColorIds.length > 0 && data.sellerId) {
        try {
          // Verificar se são cores customizadas do vendedor
          const { data: customColors } = await supabase
            .from('seller_custom_colors')
            .select('id')
            .eq('seller_id', data.sellerId)
            .in('id', missingColorIds)
            .eq('is_active', true);
          
          if (customColors) {
            customColors.forEach(c => customColorIds.add(c.id));
          }
        } catch (error) {
          console.error('Erro ao verificar cores customizadas:', error);
        }
      }
      
      const inventoryItemsRaw = data.stockEntries?.map(entry => {
        // Verificar se a cor é customizada ou padrão
        const colorInfo = colorsData?.availableColors?.find(c => c.id === entry.colorId);
        
        // Se não encontrou no colorsData, verificar no Set de cores customizadas do banco
        let isCustomColor = colorInfo?.isCustom ?? false;
        if (!colorInfo && entry.colorId && customColorIds.has(entry.colorId)) {
          isCustomColor = true;
        }
        
        // Se ainda não encontrou, assumir padrão (mais seguro)
        // Mas logar warning para monitoramento
        if (!colorInfo && entry.colorId && !customColorIds.has(entry.colorId)) {
          console.warn(`⚠️ Cor ${entry.colorId} não encontrada. Assumindo padrão (standard_colors).`);
        }
        
        // Garantir que quantity seja um número válido
        const quantity = typeof entry.quantity === 'number' 
          ? entry.quantity 
          : (parseInt(String(entry.quantity || 0)) || 0);
        
        return {
          sizeName: entry.sizeName,  // String do nome do tamanho
          colorId: entry.colorId,     // UUID da cor
          colorName: entry.colorName, // Nome da cor para display
          isCustomColor: isCustomColor, // Flag para diferenciar standard vs custom
          sizeTableId: productData.sizeTableId,
          subcategorySizeTableId: productData.subcategorySizeTableId,
          quantity: quantity, // Garantir que seja número
          isActive: true
        };
      }) || [];

      // ✅ TAREFA 1.3: Filtrar duplicatas (melhorado para considerar sizeTableId e colorId)
      // Criar chave única baseada em: size_table_id/subcategory_size_table_id + size_name + color_id
      const inventoryItems = inventoryItemsRaw.filter((item, index, self) => {
        const sizeKey = item.sizeTableId || item.subcategorySizeTableId || item.sizeName?.trim().toLowerCase() || '';
        const colorKey = item.colorId || item.colorName?.trim().toLowerCase() || '';
        const key = `${sizeKey}|${colorKey}`;
        return index === self.findIndex(i => {
          const iSizeKey = i.sizeTableId || i.subcategorySizeTableId || i.sizeName?.trim().toLowerCase() || '';
          const iColorKey = i.colorId || i.colorName?.trim().toLowerCase() || '';
          return `${iSizeKey}|${iColorKey}` === key;
        });
      });

      if (inventoryItems.length !== inventoryItemsRaw.length) {
        console.warn(
          `⚠️ PreviewStep - Duplicatas removidas: ${inventoryItemsRaw.length - inventoryItems.length} itens duplicados foram filtrados antes de salvar`
        );
      }

      console.log('Salvando produto:', { productData, inventoryItems });

      // Criar produto no banco
      const result = await createProductWithInventory(
        productData,
        inventoryItems
      );

      if (result.success && result.productId) {
        let hadWarning = false;

        // Fazer upload das imagens se houver
        if (data.productImages && data.productImages.length > 0) {
          try {
            console.log('📸 Iniciando upload de imagens...');
            
            // Preparar imagens com File objects
            const imageFiles = data.productImages.map(img => ({
              id: img.id,
              file: img.file,
              preview: img.preview,
              isMain: img.isMain,
              colorId: img.colorId,
              colorName: img.colorName,
            }));
            
            // Upload para Storage + salvar em product_images
            // A função uploadProductImages já faz tudo: upload + salvar no banco
            const uploadedImages = await uploadProductImages(
              imageFiles,
              result.productId,
              data.sellerId!
            );
            
            console.log(`✅ ${uploadedImages.length} imagens enviadas com sucesso`);
            
            // Verificar se todas as imagens foram enviadas com sucesso
            if (uploadedImages.length !== data.productImages.length) {
              console.warn(`⚠️ Aviso: ${data.productImages.length - uploadedImages.length} imagem(ns) não foram enviadas com sucesso`);
            }
            
            console.log('✅ Todas as imagens processadas');
          } catch (imageError) {
            console.error('❌ Erro ao fazer upload de imagens:', imageError);
            // Não falhar o produto por causa das imagens, mas logar o erro
            hadWarning = true;
            setSuccessModal({
              isOpen: true,
              title: 'Produto criado com ressalva',
              message: 'Produto criado com sucesso, mas houve um erro ao fazer upload das imagens. Você pode adicionar imagens depois editando o produto.',
              type: 'warning',
            });
          }
        }

        // Salvar qualidade se existir seleção
        if (data.qualitySelection && data.qualitySelection.fabricId) {
          try {
            console.log('⭐ Iniciando salvamento de qualidade...');

            // Buscar quality_level_id pelo nome (finalQualityLevelName é o display_name, mas precisamos do name para buscar)
            let qualityLevelId: string | null = null;
            if (data.qualitySelection.finalQualityLevelName) {
              // Mapear display_name para name
              const nameMap: Record<string, string> = {
                'Básico': 'basico',
                'Qualidade': 'qualidade',
                'Premium': 'premium',
                'Alta Qualidade': 'alta_qualidade',
                'Luxo': 'luxo'
              };
              
              const levelName = nameMap[data.qualitySelection.finalQualityLevelName] || data.qualitySelection.finalQualityLevelName.toLowerCase();
              
              const { data: qualityLevel } = await supabase
                .from('quality_levels')
                .select('id')
                .eq('name', levelName)
                .eq('is_active', true)
                .single();

              if (qualityLevel) {
                qualityLevelId = qualityLevel.id;
              } else {
                console.warn(`⚠️ Nível de qualidade "${levelName}" não encontrado`);
              }
            }

            // Se não encontrou pelo nome, buscar o primeiro ativo como fallback
            if (!qualityLevelId) {
              const { data: defaultLevel } = await supabase
                .from('quality_levels')
                .select('id')
                .eq('is_active', true)
                .order('name', { ascending: true })
                .limit(1)
                .single();

              if (defaultLevel) {
                qualityLevelId = defaultLevel.id;
                console.warn(`⚠️ Usando nível de qualidade padrão como fallback`);
              }
            }

            if (!qualityLevelId) {
              throw new Error('Não foi possível encontrar um nível de qualidade válido');
            }

            // Calcular pontos REAIS buscando do banco
            // Cada finishing/performance/construction tem seu próprio valor de pontos
            let finishingPoints = 0;
            if (data.qualitySelection.finishingIds && data.qualitySelection.finishingIds.length > 0) {
              const { data: finishingParams } = await supabase
                .from('quality_finishing')
                .select('points')
                .in('id', data.qualitySelection.finishingIds)
                .eq('is_active', true);
              
              if (finishingParams) {
                finishingPoints = finishingParams.reduce((sum, p) => sum + (p.points || 0), 0);
                finishingPoints = Math.min(finishingPoints, 2.0); // Máximo permitido
              }
            }

            let performancePoints = 0;
            if (data.qualitySelection.performanceIds && data.qualitySelection.performanceIds.length > 0) {
              const { data: performanceParams } = await supabase
                .from('quality_performance')
                .select('points')
                .in('id', data.qualitySelection.performanceIds)
                .eq('is_active', true);
              
              if (performanceParams) {
                performancePoints = performanceParams.reduce((sum, p) => sum + (p.points || 0), 0);
                performancePoints = Math.min(performancePoints, 2.0); // Máximo permitido
              }
            }

            let constructionPoints = 0;
            if (data.qualitySelection.constructionIds && data.qualitySelection.constructionIds.length > 0) {
              const { data: constructionParams } = await supabase
                .from('quality_construction')
                .select('points')
                .in('id', data.qualitySelection.constructionIds)
                .eq('is_active', true);
              
              if (constructionParams) {
                constructionPoints = constructionParams.reduce((sum, p) => sum + (p.points || 0), 0);
                constructionPoints = Math.min(constructionPoints, 3.0); // Máximo permitido
              }
            }

            // Calcular grammage points baseado na regra da subcategoria (clothing_type no banco é slug, ex.: camiseta)
            let grammagePoints = 0;
            const grammageSlug = mapSubcategoryNameToClothingType(data.subcategoryName ?? null);
            const hasValidGrammage =
              Number.isFinite(data.qualitySelection.grammageWeight) &&
              data.qualitySelection.grammageUnit &&
              grammageSlug;
            if (hasValidGrammage) {
              const { data: grammageRule } = await supabase
                .from('quality_grammage_rules')
                .select('clothing_type, min_weight, points, weight_unit')
                .eq('clothing_type', grammageSlug)
                .eq('is_applicable', true)
                .single();
              
              if (grammageRule && meetsGrammageForPoints(data.qualitySelection.grammageWeight!, data.qualitySelection.grammageUnit!, grammageRule)) {
                grammagePoints = grammageRule.points || 0;
                grammagePoints = Math.min(grammagePoints, 1.0); // Máximo permitido
              }
            }

            // Total dos pontos
            const totalPoints = finishingPoints + performancePoints + constructionPoints + grammagePoints;
            
            console.log(`📊 Pontos calculados: finishing=${finishingPoints}, performance=${performancePoints}, construction=${constructionPoints}, grammage=${grammagePoints}, total=${totalPoints}`);

            // Criar registro principal de qualidade
            const { data: productQuality, error: qualityError } = await supabase
              .from('product_quality')
              .insert({
                product_id: result.productId,
                quality_level_id: qualityLevelId,
                fabric_id: data.qualitySelection.fabricId,
                finishing_points: finishingPoints,
                performance_points: performancePoints,
                construction_points: constructionPoints,
                grammage_points: grammagePoints,
                grammage_weight: Number.isFinite(data.qualitySelection.grammageWeight) ? data.qualitySelection.grammageWeight : null,
                grammage_unit: data.qualitySelection.grammageUnit && Number.isFinite(data.qualitySelection.grammageWeight) ? data.qualitySelection.grammageUnit : null,
                total_points: totalPoints,
                is_verified: false,
                created_at: new Date().toISOString(),
                updated_at: new Date().toISOString()
              })
              .select()
              .single();

            if (qualityError) throw qualityError;

            // Salvar relações de finishing
            if (data.qualitySelection.finishingIds && data.qualitySelection.finishingIds.length > 0) {
              const finishingData = data.qualitySelection.finishingIds.map(finishingId => ({
                product_quality_id: productQuality.id,
                finishing_id: finishingId,
                created_at: new Date().toISOString()
              }));

              const { error: finishingError } = await supabase
                .from('product_quality_finishing')
                .insert(finishingData);

              if (finishingError) {
                console.error('❌ Erro ao salvar finishing:', finishingError);
              } else {
                console.log(`✅ ${finishingData.length} finishing salvo(s)`);
              }
            }

            // Salvar relações de performance
            if (data.qualitySelection.performanceIds && data.qualitySelection.performanceIds.length > 0) {
              const performanceData = data.qualitySelection.performanceIds.map(performanceId => ({
                product_quality_id: productQuality.id,
                performance_id: performanceId,
                created_at: new Date().toISOString()
              }));

              const { error: performanceError } = await supabase
                .from('product_quality_performance')
                .insert(performanceData);

              if (performanceError) {
                console.error('❌ Erro ao salvar performance:', performanceError);
              } else {
                console.log(`✅ ${performanceData.length} performance salvo(s)`);
              }
            }

            // Salvar relações de construction
            if (data.qualitySelection.constructionIds && data.qualitySelection.constructionIds.length > 0) {
              const constructionData = data.qualitySelection.constructionIds.map(constructionId => ({
                product_quality_id: productQuality.id,
                construction_id: constructionId,
                created_at: new Date().toISOString()
              }));

              const { error: constructionError } = await supabase
                .from('product_quality_construction')
                .insert(constructionData);

              if (constructionError) {
                console.error('❌ Erro ao salvar construction:', constructionError);
              } else {
                console.log(`✅ ${constructionData.length} construction salvo(s)`);
              }
            }

            console.log('✅ Qualidade salva com sucesso');
          } catch (qualityError) {
            console.error('❌ Erro ao salvar qualidade:', qualityError);
            // Não bloquear criação do produto se qualidade falhar
            hadWarning = true;
            setSuccessModal({
              isOpen: true,
              title: 'Produto criado com ressalva',
              message: 'Produto criado com sucesso, mas houve um erro ao salvar informações de qualidade. Você pode adicionar depois editando o produto.',
              type: 'warning',
            });
          }
        }
        
        if (!hadWarning) {
          const statusLabels: Record<string, string> = {
            'draft': 'salvo como rascunho',
            'publish': 'publicado',
            'schedule': 'agendado para publicação',
          };

          setSuccessModal({
            isOpen: true,
            title: 'Produto criado com sucesso!',
            message: `"${data.name}" foi ${statusLabels[publishAction]}.`,
            type: 'success',
          });
        }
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
    <div className={s['step-content']}>
      <div className={s['step-header']}>
        <h3>Preview e Confirmação</h3>
        <p>Revise os dados do seu produto antes de salvar</p>
      </div>

      <div className={s['preview-container']}>
        <div className={s['preview-section']}>
          <h3>Informações Básicas</h3>
          <div className={s['preview-grid']}>
            <div className={s['preview-item']}>
              <span className={s.label}>Nome:</span>
              <span className={s.value}>{productPreview.name}</span>
            </div>
            <div className={s['preview-item']}>
              <span className={s.label}>Preço:</span>
              <span className={s.value}>R$ {productPreview.price.toFixed(2)}</span>
            </div>
            <div className={s['preview-item']}>
              <span className={s.label}>Categoria:</span>
              <span className={s.value}>{productPreview.category}</span>
            </div>
            <div className={s['preview-item']}>
              <span className={s.label}>Subcategoria:</span>
              <span className={s.value}>{productPreview.subcategory}</span>
            </div>
            <div className={s['preview-item']}>
              <span className={s.label}>Gênero:</span>
              <span className={s.value}>{productPreview.gender}</span>
            </div>
            <div className={s['preview-item']}>
              <span className={s.label}>Descrição:</span>
              <span className={s.value}>{productPreview.description}</span>
            </div>
          </div>
        </div>

        <div className={s['preview-section']}>
          <h3>Imagens ({productPreview.images.length})</h3>
          <div className={s['images-preview']}>
            {productPreview.images.slice(0, 6).map((image, index) => (
              <div key={image.id} className={s['image-preview']}>
                <img src={image.preview} alt={`Produto ${index + 1}`} />
                <div className={s['image-info']}>
                  <span className={s['image-type']}>{image.isMain ? 'Principal' : 'Secundária'}</span>
                </div>
              </div>
            ))}
            {productPreview.images.length > 6 && (
              <div className={`${s['image-preview']} ${s['more-images']}`}>
                <div className={s['more-count']}>+{productPreview.images.length - 6}</div>
                <div className={s['image-info']}>
                  <span className={s['image-type']}>Mais imagens</span>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className={s['preview-section']}>
          <h3>Especificações</h3>
          <div className={s['preview-grid']}>
            <div className={s['preview-item']}>
              <span className={s.label}>Tamanhos:</span>
              <span className={s.value}>{productPreview.sizes.join(', ')}</span>
            </div>
            <div className={s['preview-item']}>
              <span className={s.label}>Cores:</span>
              <div className={s.value}>
                <div className={s['colors-preview']} style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
                  {colorDisplayList.length > 0 ? (
                    colorDisplayList.map((color) => (
                      <div
                        key={color.id}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '6px',
                          padding: '4px 8px',
                          borderRadius: '4px',
                          backgroundColor: '#f5f5f5',
                        }}
                      >
                        <span
                          style={{
                            display: 'inline-block',
                            width: '16px',
                            height: '16px',
                            borderRadius: '50%',
                            backgroundColor: color.hex,
                            border: '1px solid #ddd',
                            flexShrink: 0,
                          }}
                          title={getColorDisplayName(color.name)}
                        />
                        <span>{getColorDisplayName(color.name)}</span>
                      </div>
                    ))
                  ) : (
                    <span>Nenhuma cor selecionada</span>
                  )}
                </div>
              </div>
            </div>
            <div className={s['preview-item']}>
              <span className={s.label}>Estoque Total:</span>
              <span className={s.value}>{productPreview.stock} unidades</span>
            </div>
          </div>
        </div>

        {data.qualitySelection && (
          <div className={s['preview-section']}>
            <h3>Sistema de Qualidade</h3>
            <div className={s['preview-grid']}>
              {productPreview.quality.fabric !== 'N/A' && (
                <div className={s['preview-item']}>
                  <span className={s.label}>Tecido:</span>
                  <span className={s.value}>{productPreview.quality.fabric}</span>
                </div>
              )}
              {productPreview.quality.finishing.length > 0 && (
                <div className={s['preview-item']}>
                  <span className={s.label}>Acabamentos:</span>
                  <span className={s.value}>{productPreview.quality.finishing.join(', ')}</span>
                </div>
              )}
              {productPreview.quality.performance.length > 0 && (
                <div className={s['preview-item']}>
                  <span className={s.label}>Performance:</span>
                  <span className={s.value}>{productPreview.quality.performance.join(', ')}</span>
                </div>
              )}
              {productPreview.quality.construction.length > 0 && (
                <div className={s['preview-item']}>
                  <span className={s.label}>Confecção:</span>
                  <span className={s.value}>{productPreview.quality.construction.join(', ')}</span>
                </div>
              )}
            </div>
          </div>
        )}

        {data.shippingData && (
          <div className={s['preview-section']}>
            <h3>Medidas de Envio</h3>
            <div className={s['preview-grid']}>
              <div className={s['preview-item']}>
                <span className={s.label}>Peso:</span>
                <span className={s.value}>{(productPreview.shipping.weight / 1000).toFixed(2)} kg</span>
              </div>
              <div className={s['preview-item']}>
                <span className={s.label}>Dimensões:</span>
                <span className={s.value}>{productPreview.shipping.dimensions}</span>
              </div>
            </div>
          </div>
        )}

        <div className={s['preview-section']}>
          <h3>Ações de Publicação</h3>
          <div className={s['publish-actions']}>
            <div className={s['action-options']}>
              <label className={`${s['action-option']}${publishAction === s.draft ? s.selected : ''}`}>
                <input
                  type="radio"
                  name="publishAction"
                  value="draft"
                  checked={publishAction === 'draft'}
                  onChange={() => handlePublishAction('draft')}
                />
                <div className={s['action-content']}>
                  <span className={s.icon}>💾</span>
                  <div className={s.text}>
                    <span className={s.title}>Salvar como Rascunho</span>
                    <span className={s.description}>Salva o produto para editar depois</span>
                  </div>
                </div>
              </label>

              <label className={`${s['action-option']}${publishAction === s.publish ? s.selected : ''}`}>
                <input
                  type="radio"
                  name="publishAction"
                  value="publish"
                  checked={publishAction === 'publish'}
                  onChange={() => handlePublishAction('publish')}
                />
                <div className={s['action-content']}>
                  <span className={s.icon}>🚀</span>
                  <div className={s.text}>
                    <span className={s.title}>Publicar Agora</span>
                    <span className={s.description}>Torna o produto visível para clientes</span>
                  </div>
                </div>
              </label>

              <label className={`${s['action-option']}${publishAction === s.schedule ? s.selected : ''}`}>
                <input
                  type="radio"
                  name="publishAction"
                  value="schedule"
                  checked={publishAction === 'schedule'}
                  onChange={() => handlePublishAction('schedule')}
                />
                <div className={s['action-content']}>
                  <span className={s.icon}>⏰</span>
                  <div className={s.text}>
                    <span className={s.title}>Agendar Publicação</span>
                    <span className={s.description}>Define quando o produto será publicado</span>
                  </div>
                </div>
              </label>
            </div>

            {publishAction === 'schedule' && (
              <div className={s['schedule-options']}>
                <div className={s['form-group']}>
                  <label htmlFor="scheduleDate">Data de Publicação:</label>
                  <input
                    type="date"
                    id="scheduleDate"
                    value={scheduleDate}
                    onChange={(e) => setScheduleDate(e.target.value)}
                    min={new Date().toISOString().split('T')[0]}
                    className={s['form-input']}
                  />
                </div>
                <div className={s['form-group']}>
                  <label htmlFor="scheduleTime">Hora de Publicação:</label>
                  <input
                    type="time"
                    id="scheduleTime"
                    value={scheduleTime}
                    onChange={(e) => setScheduleTime(e.target.value)}
                    className={s['form-input']}
                  />
                </div>
              </div>
            )}

            {submitError && (
              <div className={s['error-message']}>
                <p>{submitError}</p>
              </div>
            )}

            <div className={s['action-buttons']}>
              <button
                type="button"
                className={`${s.btn} ${s['btn-secondary']}`}
                onClick={onPrevious}
                disabled={isSubmitting}
              >
                Anterior
              </button>

              <button
                type="button"
                className={`${s.btn} ${s['btn-primary']}`}
                onClick={handleSubmit}
                disabled={isSubmitting}
              >
                {isSubmitting ? (
                  <>
                    <span className={s.spinner}></span>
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

      {/* Modal de sucesso / aviso após criação do produto */}
      <AlertModal
        isOpen={successModal.isOpen}
        type={successModal.type}
        title={successModal.title}
        message={successModal.message}
        onClose={() => {
          setSuccessModal(prev => ({ ...prev, isOpen: false }));
          navigate('/seller/products');
        }}
        buttonText="Ver meus produtos"
        onAction={() => {
          setSuccessModal(prev => ({ ...prev, isOpen: false }));
          navigate('/seller/products');
        }}
        secondaryButtonText="Criar outro produto"
        onSecondaryAction={() => {
          window.location.reload();
        }}
      />
    </div>
  );
};

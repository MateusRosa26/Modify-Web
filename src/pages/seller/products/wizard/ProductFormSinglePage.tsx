// =====================================================
// NOVO FORMULÁRIO DE PRODUTO - 1 PÁGINA ÚNICA
// Refatoração do wizard de 12 steps para scroll único
// =====================================================

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useLocation } from 'react-router-dom';
import { useProductWizard } from '@hooks/product-wizard/useProductWizard';
import { useProductCreation } from '@hooks/product/product-creation';
import { useSellerProducts } from '@hooks/product/useSellerProducts';
import { useSellerProfile } from '@hooks/seller/use-seller-profile';
import { uploadProductImages } from '@utils/product-image-upload';
import { mapSubcategoryNameToClothingType, meetsGrammageForPoints } from '@utils/grammage-clothing-type';
import { supabase } from '@lib/supabase';
import { AlertModal } from '@components/common/AlertModal';
import type { AlertType } from '@components/common/AlertModal';
import {
  FiUser,
  FiFolder,
  FiFolderPlus,
  FiFileText,
  FiImage,
  FiMaximize2,
  FiGrid,
  FiPackage,
  FiStar,
  FiShield,
} from 'react-icons/fi';
import { GenderStep } from './steps/GenderStep';
import { CategoryStep } from './steps/CategoryStep';
import { SubcategoryStep } from './steps/SubcategoryStep';
import { BasicInfoStep } from './steps/BasicInfoStep';
import { ImageUploadStep } from './steps/ImageUploadStep';
import { ShippingStep } from './steps/ShippingStep';
import { SizeStep } from './steps/SizeStep';
import { ColorStep } from './steps/ColorStep';
import { StockStep } from './steps/StockStep';
import { QualityStep } from './steps/QualityStep';
import { useProductSizeTables } from '@hooks/size-tables/useProductSizeTables';
import { useProductSubcategories } from '@hooks/product/use-product-categories';
import { QualityDiagnostics } from '@components/diagnostics/QualityDiagnostics';
import type { ProductQualitySelection } from '@/types/product/quality-system.types';
import { getEditRouteContext } from './edit-route-context';
import { decideImageDeletes } from './image-save-flow';
import './ProductWizard.css';          // Estilos-base dos steps (cores, tamanhos, estoque, etc.)
import './ProductFormSinglePage.css'; // Overrides responsivos — carrega depois, maior especificidade

// Definição das seções para o menu lateral
// SECTIONS será definido dinamicamente baseado na existência de tabelas de medidas
// As seções obrigatórias base são definidas aqui, mas "variations" será dinâmico
const BASE_SECTIONS = [
  { id: 'gender', label: 'Gênero', icon: FiUser, required: true },
  { id: 'category', label: 'Categoria', icon: FiFolder, required: true },
  { id: 'subcategory', label: 'Subcategoria', icon: FiFolderPlus, required: true },
  { id: 'name-description', label: 'Nome e Descrição', icon: FiFileText, required: true },
  { id: 'variations', label: 'Variações', icon: FiGrid, required: true }, // Obrigatório: pelo menos 1 cor
  { id: 'stock', label: 'Estoque', icon: FiPackage, required: true }, // Agora obrigatório
  { id: 'photos', label: 'Fotos', icon: FiImage, required: true },
  { id: 'dimensions', label: 'Peso e Dimensões', icon: FiMaximize2, required: true }, // Agora obrigatório
  { id: 'quality', label: 'Qualidade', icon: FiStar, required: false },
];

export const ProductFormSinglePage: React.FC = () => {
  const {
    state,
    updateData,
    resetWizard
  } = useProductWizard();

  const { createProductWithInventory, updateProductWithInventory } = useProductCreation();
  const { prepareProductForEdit } = useSellerProducts({ status: 'ACTIVE', sortBy: 'name', sortOrder: 'desc' });
  const { sellerProfile } = useSellerProfile();
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const { productId: productIdFromParams } = useParams<{ productId?: string }>();
  const location = useLocation();
  // Detectar rota de edição pelo pathname (mais confiável que params no primeiro render)
  // Suporta tanto /vendedor/produtos/editar/:id quanto /admin/produtos/editar/:id
  const { isAdminEditRoute, isEditRoute, productIdFromUrl } = getEditRouteContext(
    location.pathname,
    productIdFromParams,
  );
  // Destino da navegação ao sair do wizard (Salvar/Sucesso): admin volta pra lista admin.
  const exitPath = isAdminEditRoute ? '/admin/produtos' : '/vendedor/produtos';
  const canPublish = isAdminEditRoute || sellerProfile?.approval_status === 'approved';

  // Verificar se há tabelas de medidas para determinar se "Variações" é obrigatório
  const { data: sizeTablesData } = useProductSizeTables(
    state.data.subcategoryId || null,
    state.data.categoryId || null,
    state.data.primaryGender || null,
    state.data.sellerId || undefined
  );

  // "Variações" só exige tamanho se existir tabela aplicável ao(s) gênero(s) do produto
  // (+ UNISEX). A query traz tabelas de todos os gêneros da categoria, então filtramos
  // aqui para manter o mesmo critério do SizeStep e não exigir tamanho sem tabela visível.
  const effectiveGenders = (state.data.genders && state.data.genders.length > 0)
    ? state.data.genders
    : (state.data.primaryGender ? [state.data.primaryGender] : []);
  const hasSizeTables = !!sizeTablesData && [
    ...sizeTablesData.subcategoryTables,
    ...sizeTablesData.categoryTables,
  ].some(t => t.gender === 'UNISEX' || effectiveGenders.includes(t.gender));

  // Subcategorias disponíveis para a categoria selecionada (usado na validação ao salvar)
  const { data: subcategoriesForValidation } = useProductSubcategories(state.data.categoryId || undefined);
  const categoryHasSubcategories = !!(subcategoriesForValidation && subcategoriesForValidation.length > 0);

  const SECTIONS = BASE_SECTIONS;
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState(false);

  // Manter modo edição quando a URL é /vendedor/produtos/editar/:productId (ex.: após refresh)
  useEffect(() => {
    if (productIdFromUrl) setEditingProductId(productIdFromUrl);
  }, [productIdFromUrl]);
  
  // Estado do modal de alerta
  const [alertModal, setAlertModal] = useState<{
    isOpen: boolean;
    type: AlertType;
    title: string;
    message: string;
    buttonText?: string;
    onAction?: () => void;
    secondaryButtonText?: string;
    onSecondaryAction?: () => void;
  }>({
    isOpen: false,
    type: 'info',
    title: '',
    message: '',
  });

  const [activeSection, setActiveSection] = useState<string>('gender');
  const [completedSections, setCompletedSections] = useState<Set<string>>(new Set());
  const [isSidebarExpanded, setIsSidebarExpanded] = useState(false);
  const sectionRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const [showDiagnostics, setShowDiagnostics] = useState(false);
  const [adminNote, setAdminNote] = useState('');
  const appliedEditProductIdRef = useRef<string | null>(null);
  /** Ref com a seleção de qualidade atual do QualityStep (evita state desatualizado ao duplicar e editar) */
  const qualitySelectionRef = useRef<ProductQualitySelection | null>(null);
  const setQualitySelectionRef = useCallback((s: ProductQualitySelection | null) => {
    qualitySelectionRef.current = s;
  }, []);

  // Carregar dados de duplicação ou edição do localStorage (ou buscar da API se veio pela URL sem dados)
  useEffect(() => {
    function applyEditDataFromString(editData: string) {
      try {
        const data = JSON.parse(editData);
        const productId = data.editingProductId;
        if (productId) setEditingProductId(productId);

        const { editingProductId: _id, originalImages, ...rest } = data;
        let formattedImages: Array<{ url: string; isPrimary: boolean; order: number; imageType: string }> = [];
        if (originalImages && originalImages.length > 0) {
          formattedImages = originalImages
            .filter((img: any) => {
              const url = img.image || img.image_url;
              return url && typeof url === 'string' && url.trim() !== '';
            })
            .map((img: any) => ({
              url: img.image || img.image_url,
              isPrimary: img.is_primary || false,
              order: img.order || 0,
              imageType: img.image_type || 'GALLERY'
            }))
            .sort((a: any, b: any) => {
              if (a.isPrimary && !b.isPrimary) return -1;
              if (!a.isPrimary && b.isPrimary) return 1;
              return (a.order || 0) - (b.order || 0);
            });
          if (formattedImages.length > 0) {
            const primaryCount = formattedImages.filter((img: any) => img.isPrimary).length;
            if (primaryCount > 1) formattedImages.forEach((img: any, i: number) => { img.isPrimary = i === 0; });
            else if (primaryCount === 0) formattedImages[0].isPrimary = true;
            localStorage.setItem('product_duplication_images', JSON.stringify(formattedImages));
          }
        }

        // Payload completo: todos os campos de rest (name, description, gender, categoryId, stockEntries, qualitySelection, etc.) + imagens
        const payloadToApply = {
          ...rest,
          ...(formattedImages.length > 0 && { duplicationImages: formattedImages }),
        };

        // Aplicar após um pequeno delay para rodar depois do efeito de sellerId do useProductWizard
        const t = setTimeout(() => {
          updateData(payloadToApply);
        }, 80);
        return () => clearTimeout(t);
      } catch (err) {
        console.error('Erro ao carregar dados de edição:', err);
      }
    }

    function applyDuplicationData(duplicationData: string) {
      try {
        const data = JSON.parse(duplicationData);
        const qualitySelection = data.qualitySelection;
        const { copyImages, originalImages, duplicationImages, ...wizardData } = data;
        if (qualitySelection) {
          wizardData.qualitySelection = qualitySelection;
        }
        // Usar setTimeout com cleanup para evitar problema do StrictMode (double-invoke):
        // O StrictMode executa o effect duas vezes — sem timeout+cleanup, o removeItem
        // na 1ª execução apaga o dado antes da 2ª execução encontrá-lo.
        const t = setTimeout(() => {
          localStorage.removeItem('product_duplication_data');
          updateData(wizardData);
          if (qualitySelection) {
            requestAnimationFrame(() => {
              requestAnimationFrame(() => {
                updateData({ qualitySelection: qualitySelection });
              });
            });
          }
          if (copyImages && originalImages && originalImages.length > 0) {
            const formattedImages = originalImages.map((img: any) => ({
              url: img.image || img.image_url,
              isPrimary: img.is_primary || false,
              order: img.order || 0,
              imageType: img.image_type
            }));
            updateData({ duplicationImages: formattedImages });
            localStorage.setItem('product_duplication_images', JSON.stringify(formattedImages));
          }
        }, 80);
        return () => clearTimeout(t);
      } catch (error) {
        console.error('Erro ao carregar dados de duplicação:', error);
      }
    }

    // Rota de CRIAÇÃO (/vendedor/produtos/novo): nunca aplicar product_edit_data; formulário vazio ou só duplicação
    if (!isEditRoute || !productIdFromUrl) {
      resetWizard();
      // Garantir que editingProductId seja nulo mesmo se o componente foi reutilizado
      // (ex: navegação de /edit/:id → /new sem remount)
      setEditingProductId(null);
      appliedEditProductIdRef.current = null;
      // Remover dados de edição estale que possam ter ficado de sessão anterior
      localStorage.removeItem('product_edit_data');
      localStorage.removeItem('product_edit_data_applied');
      const duplicationData = localStorage.getItem('product_duplication_data');
      if (duplicationData) {
        return applyDuplicationData(duplicationData);
      }
      return;
    }

    // Rota de EDIÇÃO: sempre buscar dados da API ao montar (garante formulário preenchido mesmo após refresh ou navegação)
    appliedEditProductIdRef.current = null;
    prepareProductForEdit({ productId: productIdFromUrl, bypassSellerFilter: isAdminEditRoute })
      .then(() => {
        const raw = localStorage.getItem('product_edit_data');
        if (raw) {
          appliedEditProductIdRef.current = productIdFromUrl;
          applyEditDataFromString(raw);
        }
      })
      .catch((err) => console.error('Erro ao carregar produto para edição:', err));
  }, [isEditRoute, isAdminEditRoute, productIdFromUrl]); // Reexecutar quando mudar a rota ou o productId

  // ✅ CORREÇÃO: Carregar imagens do localStorage se ainda não foram carregadas
  // Isso garante que mesmo se o useEffect acima não tiver executado, as imagens serão carregadas
  useEffect(() => {
    // Verificar se já há imagens no wizard state
    if (state.data.productImages && state.data.productImages.length > 0) {
      return; // Já há imagens carregadas
    }
    
    // Verificar se há imagens no localStorage que ainda não foram carregadas
    const duplicationImagesData = localStorage.getItem('product_duplication_images');
    if (duplicationImagesData && (!state.data.duplicationImages || state.data.duplicationImages.length === 0)) {
      try {
        const images = JSON.parse(duplicationImagesData);
        if (images && images.length > 0) {
          updateData({ duplicationImages: images });
        }
      } catch {
        // Ignorar falha ao parsear imagens do localStorage
      }
    }
  }, [state.data.productImages, state.data.duplicationImages, updateData]);

  // Verificar seções completas
  useEffect(() => {
    const completed = new Set<string>();
    
    if (state.data.genders?.length > 0) completed.add('gender');
    if (state.data.categoryId) completed.add('category');
    if (state.data.subcategoryId) completed.add('subcategory');
    if (state.data.name && state.data.description) completed.add('name-description');
    // Fotos: verificar productImages com mínimo de 2 imagens
    if (state.data.productImages && state.data.productImages.length >= 2) completed.add('photos');
    // Peso e Dimensões: obrigatório
    if (state.data.weight && state.data.packageLength) completed.add('dimensions');
    // Variações: obrigatório pelo menos 1 cor; se houver tabela de medidas, exige também pelo menos 1 tamanho
    const hasAtLeastOneColor = state.data.selectedColors && state.data.selectedColors.length >= 1;
    const hasAtLeastOneSize = state.data.selectedSizes && state.data.selectedSizes.length >= 1;
    if (hasAtLeastOneColor && (!hasSizeTables || hasAtLeastOneSize)) {
      completed.add('variations');
    }
    // Estoque: obrigatório - verificar stockEntries com pelo menos uma entrada com quantidade > 0
    if (state.data.stockEntries && state.data.stockEntries.length > 0) {
      const hasStock = state.data.stockEntries.some((entry: any) => entry.quantity > 0);
      if (hasStock) completed.add('stock');
    }
    // Qualidade: verificar se qualitySelection tem fabricId (campo principal)
    if (state.data.qualitySelection && state.data.qualitySelection.fabricId) completed.add('quality');
    
    setCompletedSections(completed);
  }, [state.data, hasSizeTables]);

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
  const saveProduct = async (statusParam: 'DRAFT' | 'ACTIVE', requireFullValidation: boolean = false) => {
    // Seller não aprovado: força DRAFT mesmo se o UI passou ACTIVE (defesa-em-profundidade,
    // RLS WITH CHECK em products tambem bloqueia status='ACTIVE' nesse caso).
    const status: 'DRAFT' | 'ACTIVE' = canPublish ? statusParam : 'DRAFT';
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

      // Variações: obrigatório pelo menos 1 cor
      if (!state.data.selectedColors || state.data.selectedColors.length < 1) {
        setSaveError('É obrigatório escolher pelo menos 1 cor na seção Variações.');
        setIsSaving(false);
        return;
      }

      // Subcategoria: obrigatória quando a categoria possui subcategorias
      if (categoryHasSubcategories && !state.data.subcategoryId) {
        setIsSaving(false);
        setAlertModal({
          isOpen: true,
          type: 'warning',
          title: 'Subcategoria não selecionada',
          message: 'A categoria selecionada possui subcategorias. Por favor, selecione uma subcategoria para o produto.',
          buttonText: 'Selecionar subcategoria',
          onAction: () => {
            setAlertModal(prev => ({ ...prev, isOpen: false }));
            sectionRefs.current['subcategory']?.scrollIntoView({ behavior: 'smooth', block: 'start' });
          },
        });
        return;
      }

      // Validações apenas para publicação (produto visível para consumidores)
      if (status === 'ACTIVE') {
        // Validar imagens (mínimo 2) - obrigatório para publicação
        if (!state.data.productImages || state.data.productImages.length < 2) {
          setSaveError('É necessário pelo menos 2 imagens para publicar o produto.');
          setIsSaving(false);
          return;
        }

        // Validar informações de envio - obrigatório para publicação
        const weight = state.data.weight ?? state.data.shippingData?.weight;
        const packageLength = state.data.packageLength ?? state.data.shippingData?.packageLength;
        const packageWidth = state.data.packageWidth ?? state.data.shippingData?.packageWidth;
        const packageHeight = state.data.packageHeight ?? state.data.shippingData?.packageHeight;

        if (!weight || weight <= 0 || !packageLength || packageLength <= 0 || !packageWidth || packageWidth <= 0 || !packageHeight || packageHeight <= 0) {
          setIsSaving(false);
          setAlertModal({
            isOpen: true,
            type: 'warning',
            title: 'Informações de envio incompletas',
            message: 'Para publicar o produto, preencha o peso e as dimensões do pacote (comprimento, largura e altura). Essas informações são necessárias para calcular o frete.',
            buttonText: 'Preencher dimensões',
            onAction: () => {
              setAlertModal(prev => ({ ...prev, isOpen: false }));
              sectionRefs.current['dimensions']?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            },
            secondaryButtonText: 'Salvar como rascunho',
            onSecondaryAction: () => {
              setAlertModal(prev => ({ ...prev, isOpen: false }));
              saveProduct('DRAFT', false);
            },
          });
          return;
        }

        // Estoque obrigatório só para publicar; rascunho pode ser salvo sem estoque
        if (requireFullValidation) {
          const entries = state.data.stockEntries;
          const noStockEntries = !entries || entries.length === 0;
          const hasStock = !noStockEntries && entries.some(entry => entry.quantity > 0);
          if (noStockEntries || !hasStock) {
            setIsSaving(false);
            setAlertModal({
              isOpen: true,
              type: 'warning',
              title: 'Produto sem estoque',
              message: 'Para publicar (deixar visível para clientes), é necessário ter pelo menos um item com quantidade em estoque. Você pode salvar como rascunho e publicar depois, ou corrigir o estoque agora.',
              buttonText: 'Corrigir estoque',
              onAction: () => {
                setAlertModal(prev => ({ ...prev, isOpen: false }));
                sectionRefs.current['stock']?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              },
              secondaryButtonText: 'Salvar como rascunho',
              onSecondaryAction: () => {
                setAlertModal(prev => ({ ...prev, isOpen: false }));
                saveProduct('DRAFT', false);
              },
            });
            return;
          }
        }
      }

      // Mapear dados do wizard para ProductData
      const productData = {
        name: state.data.name,
        sku: state.data.sku?.trim() || undefined,
        description: state.data.description,
        price: state.data.price,
        categoryId: state.data.categoryId,
        subcategoryId: state.data.subcategoryId ?? undefined,
        sellerId: state.data.sellerId,
        images: [], // Não usado - imagens serão salvas em product_images separadamente
        isActive: status === 'ACTIVE', // true para ACTIVE, false para DRAFT
        genders: state.data.genders,
        primaryGender: state.data.primaryGender ?? undefined,
        cuidadosConservacao: state.data.cuidadosConservacao,
        selectedSizes: state.data.selectedSizes,
        selectedColors: Array.isArray(state.data.selectedColors) ? state.data.selectedColors : [],
        sizeTableId: state.data.selectedSizeTableType === 'category' ? state.data.selectedSizeTable : undefined,
        subcategorySizeTableId: state.data.selectedSizeTableType === 'subcategory' ? state.data.selectedSizeTable : undefined,
        // Usar ?? para preservar valores 0 (não usar || que trata 0 como falsy)
        weight: state.data.weight ?? state.data.shippingData?.weight ?? undefined,
        packageLength: state.data.packageLength ?? state.data.shippingData?.packageLength ?? undefined,
        packageWidth: state.data.packageWidth ?? state.data.shippingData?.packageWidth ?? undefined,
        packageHeight: state.data.packageHeight ?? state.data.shippingData?.packageHeight ?? undefined,
        isOnDemand: state.data.isOnDemand || false,
        productionDays: state.data.isOnDemand ? (state.data.productionDays ?? 7) : undefined,
        status: status,
        colorImages: Array.isArray(state.data.colorImages) ? state.data.colorImages : [],
        colorImageOrder: state.data.colorImageOrder || undefined,
        colorVariants: Array.isArray(state.data.colorVariants) ? state.data.colorVariants : [],
      };

      const inventoryItems = state.data.stockEntries?.map(entry => {
        // Garantir que quantity seja um número válido
        const quantity = typeof entry.quantity === 'number' 
          ? entry.quantity 
          : (parseInt(String(entry.quantity || 0)) || 0);
        
        return {
          sizeName: entry.sizeName,
          colorId: entry.colorId,
          colorName: entry.colorName,
          // Determinar se é cor customizada verificando se colorId está em customColors
          isCustomColor: !!(state.data.customColors && state.data.customColors.some(cc => cc.id === entry.colorId)),
          sizeTableId: productData.sizeTableId,
          subcategorySizeTableId: productData.subcategorySizeTableId,
          quantity: quantity, // Garantir que seja número
          isActive: true
        };
      }) || [];

      if (inventoryItems.length === 0) {
        setSaveError('Nenhum item de estoque foi mapeado. Preencha as variações (cores e tamanhos) com quantidade.');
        setAlertModal({
          isOpen: true,
          type: 'error',
          title: 'Erro ao salvar',
          message: 'Nenhum item de estoque foi mapeado. Preencha as variações (cores e tamanhos) com quantidade.',
        });
        setIsSaving(false);
        return;
      }

      // Criar ou atualizar produto no banco
      const result = editingProductId
        ? await updateProductWithInventory(
            editingProductId,
            productData,
            inventoryItems
          )
        : await createProductWithInventory(
            productData,
            inventoryItems
          );

      if (result.success && result.productId) {
        const qualitySelection = qualitySelectionRef.current ?? state.data.qualitySelection;
        if (qualitySelection && qualitySelection.fabricId) {
          try {

            // Calcular pontos REAIS buscando do banco (antes de resolver o nível, para derivar nível dos pontos)
            // Cada finishing/performance/construction tem seu próprio valor de pontos
            let finishingPoints = 0;
            if (qualitySelection.finishingIds && qualitySelection.finishingIds.length > 0) {
              const { data: finishingParams } = await supabase
                .from('quality_finishing')
                .select('points')
                .in('id', qualitySelection.finishingIds)
                .eq('is_active', true);
              
              if (finishingParams) {
                finishingPoints = finishingParams.reduce((sum, p) => sum + (p.points || 0), 0);
                finishingPoints = Math.min(finishingPoints, 2.0); // Máximo permitido
              }
            }

            let performancePoints = 0;
            if (qualitySelection.performanceIds && qualitySelection.performanceIds.length > 0) {
              const { data: performanceParams } = await supabase
                .from('quality_performance')
                .select('points')
                .in('id', qualitySelection.performanceIds)
                .eq('is_active', true);
              
              if (performanceParams) {
                performancePoints = performanceParams.reduce((sum, p) => sum + (p.points || 0), 0);
                performancePoints = Math.min(performancePoints, 2.0); // Máximo permitido
              }
            }

            let constructionPoints = 0;
            if (qualitySelection.constructionIds && qualitySelection.constructionIds.length > 0) {
              const { data: constructionParams } = await supabase
                .from('quality_construction')
                .select('points')
                .in('id', qualitySelection.constructionIds)
                .eq('is_active', true);
              
              if (constructionParams) {
                constructionPoints = constructionParams.reduce((sum, p) => sum + (p.points || 0), 0);
                constructionPoints = Math.min(constructionPoints, 3.0); // Máximo permitido
              }
            }

            // Calcular grammage points só quando há peso válido (evita contar gramatura ao remover no edit)
            let grammagePoints = 0;
            const grammageSlug = mapSubcategoryNameToClothingType(state.data.subcategoryName ?? null);
            const hasValidGrammage =
              Number.isFinite(qualitySelection.grammageWeight) &&
              qualitySelection.grammageUnit &&
              grammageSlug;
            if (hasValidGrammage) {
              const { data: grammageRule } = await supabase
                .from('quality_grammage_rules')
                .select('clothing_type, min_weight, points, weight_unit')
                .eq('clothing_type', grammageSlug)
                .eq('is_applicable', true)
                .single();
              
              if (grammageRule && meetsGrammageForPoints(qualitySelection.grammageWeight!, qualitySelection.grammageUnit!, grammageRule)) {
                grammagePoints = grammageRule.points || 0;
                grammagePoints = Math.min(grammagePoints, 1.0); // Máximo permitido
              }
            }

            // Total dos pontos
            const totalPoints = finishingPoints + performancePoints + constructionPoints + grammagePoints;

            let qualityLevelId: string | null = null;
            // Duplicação: se usuário não alterou acabamento/performance/confeção/gramatura (só tecido ou estoque), usar nível do produto original (evita Premium por IDs a mais no DB)
            if (state.data.qualityParamsUnchangedFromDuplicate && state.data.originalQualityLevelNameFromDuplicate) {
              const raw = state.data.originalQualityLevelNameFromDuplicate.trim();
              const nameForDb = raw.toLowerCase().replace(/\s+/g, '_');
              const { data: levelFromDuplicate } = await supabase
                .from('quality_levels')
                .select('id')
                .eq('name', nameForDb)
                .eq('is_active', true)
                .maybeSingle();
              qualityLevelId = levelFromDuplicate?.id ?? null;
              if (!qualityLevelId && raw !== nameForDb) {
                const { data: levelRaw } = await supabase
                  .from('quality_levels')
                  .select('id')
                  .eq('name', raw)
                  .eq('is_active', true)
                  .maybeSingle();
                qualityLevelId = levelRaw?.id ?? null;
              }
            }

            // Preferir o nível calculado pelo hook (com limite de ascenção), usando o display_name vindo da seleção
            const displayToNameMap: Record<string, string> = {
              'Básico': 'basico',
              'Qualidade': 'qualidade',
              'Premium': 'premium',
              'Alta Qualidade': 'alta_qualidade',
              'Luxo': 'luxo',
            };
            if (!qualityLevelId && qualitySelection.finalQualityLevelName) {
              const rawDisplay = qualitySelection.finalQualityLevelName.trim();
              const mappedName =
                displayToNameMap[rawDisplay] ||
                rawDisplay.toLowerCase().replace(/\s+/g, '_');
              const { data: levelFromSelection } = await supabase
                .from('quality_levels')
                .select('id')
                .eq('name', mappedName)
                .eq('is_active', true)
                .maybeSingle();
              qualityLevelId = levelFromSelection?.id ?? null;
            }

            if (!qualityLevelId) {
              // Fallback: aplicar a mesma lógica de ascensão do useQualitySystem
              // (nível base do tecido + delta baseado em pontos)
              const LEVEL_ORDER = ['basico', 'qualidade', 'premium', 'alta_qualidade', 'luxo'];

              // Buscar o nível base do tecido selecionado
              let baseLevelName = 'basico';
              if (qualitySelection.fabricId) {
                const { data: fabricData } = await supabase
                  .from('fabric_matrix')
                  .select('quality_level_id, quality_levels(name)')
                  .eq('id', qualitySelection.fabricId)
                  .single();
                if (fabricData?.quality_levels) {
                  baseLevelName = (fabricData.quality_levels as unknown as { name: string }).name || 'basico';
                }
              }

              const baseIndex = Math.max(0, LEVEL_ORDER.indexOf(baseLevelName));
              let deltaLevels = 0;
              const qualityContribution = constructionPoints + performancePoints + grammagePoints;

              if (totalPoints >= 6 && constructionPoints >= 3) {
                deltaLevels = 2;
              } else if (totalPoints >= 4 && qualityContribution >= 2) {
                deltaLevels = 1;
              }

              const targetIndex = Math.min(baseIndex + deltaLevels, LEVEL_ORDER.length - 1);
              const levelNameByAscension = LEVEL_ORDER[targetIndex];

              const { data: qualityLevelByAscension } = await supabase
                .from('quality_levels')
                .select('id')
                .eq('name', levelNameByAscension)
                .eq('is_active', true)
                .single();
              qualityLevelId = qualityLevelByAscension?.id ?? null;
            }
            if (!qualityLevelId) {
              const { data: defaultLevel } = await supabase
                .from('quality_levels')
                .select('id')
                .eq('is_active', true)
                .order('name', { ascending: true })
                .limit(1)
                .single();
              qualityLevelId = defaultLevel?.id ?? null;
            }
            if (!qualityLevelId) {
              throw new Error('Não foi possível encontrar um nível de qualidade válido');
            }

            // Se estiver editando, deletar qualidade antiga antes de criar nova
            if (editingProductId) {
              // Buscar qualidade existente
              const { data: existingQuality } = await supabase
                .from('product_quality')
                .select('id')
                .eq('product_id', result.productId)
                .single();

              if (existingQuality) {
                // Deletar relações
                await supabase
                  .from('product_quality_finishing')
                  .delete()
                  .eq('product_quality_id', existingQuality.id);
                
                await supabase
                  .from('product_quality_performance')
                  .delete()
                  .eq('product_quality_id', existingQuality.id);
                
                await supabase
                  .from('product_quality_construction')
                  .delete()
                  .eq('product_quality_id', existingQuality.id);

                // Deletar registro principal
                await supabase
                  .from('product_quality')
                  .delete()
                  .eq('id', existingQuality.id);
              }
            }

            // Criar registro principal de qualidade (não enviar created_at/updated_at se a tabela usar triggers)
            const { data: productQuality, error: qualityError } = await supabase
              .from('product_quality')
              .insert({
                product_id: result.productId,
                quality_level_id: qualityLevelId,
                fabric_id: qualitySelection.fabricId,
                finishing_points: finishingPoints,
                performance_points: performancePoints,
                construction_points: constructionPoints,
                grammage_points: grammagePoints,
                grammage_weight: Number.isFinite(qualitySelection.grammageWeight) ? qualitySelection.grammageWeight : null,
                grammage_unit: qualitySelection.grammageUnit && Number.isFinite(qualitySelection.grammageWeight) ? qualitySelection.grammageUnit : null,
                total_points: totalPoints,
                is_verified: false,
              })
              .select()
              .single();

            if (qualityError) {
              console.error('❌ product_quality insert error:', qualityError.message, qualityError.code, qualityError.details);
              throw qualityError;
            }

            // Salvar relações de finishing
            if (qualitySelection.finishingIds && qualitySelection.finishingIds.length > 0) {
              const finishingData = qualitySelection.finishingIds.map(finishingId => ({
                product_quality_id: productQuality.id,
                finishing_id: finishingId,
                created_at: new Date().toISOString(),
              }));

              const { error: finishingError } = await supabase
                .from('product_quality_finishing')
                .insert(finishingData);

              if (finishingError) {
                console.error('❌ Erro ao salvar finishing:', finishingError);
              }
            }

            // Salvar relações de performance
            if (qualitySelection.performanceIds && qualitySelection.performanceIds.length > 0) {
              const performanceData = qualitySelection.performanceIds.map(performanceId => ({
                product_quality_id: productQuality.id,
                performance_id: performanceId,
                created_at: new Date().toISOString(),
              }));

              const { error: performanceError } = await supabase
                .from('product_quality_performance')
                .insert(performanceData);

              if (performanceError) {
                console.error('❌ Erro ao salvar performance:', performanceError);
              }
            }

            // Salvar relações de construction
            if (qualitySelection.constructionIds && qualitySelection.constructionIds.length > 0) {
              const constructionData = qualitySelection.constructionIds.map(constructionId => ({
                product_quality_id: productQuality.id,
                construction_id: constructionId,
                created_at: new Date().toISOString(),
              }));

              const { error: constructionError } = await supabase
                .from('product_quality_construction')
                .insert(constructionData);

              if (constructionError) {
                console.error('❌ Erro ao salvar construction:', constructionError);
              }
            }
          } catch (qualityError: any) {
            const errMsg = qualityError?.message ?? String(qualityError);
            const errCode = qualityError?.code ?? qualityError?.details;
            console.error('❌ Erro ao salvar qualidade:', errMsg, errCode, qualityError);
            // Não bloquear criação do produto se qualidade falhar
            const errorMessage = editingProductId 
              ? 'Produto atualizado, mas houve erro ao salvar informações de qualidade. Você pode adicionar depois editando o produto.'
              : 'Produto criado, mas houve erro ao salvar informações de qualidade. Você pode adicionar depois editando o produto.';
            setSaveError(errorMessage);
          }
        }
        
        // Fazer upload das imagens
        // SEGURANÇA: snapshot do que existe ANTES do upload, e só DELETA se upload bem-sucedido.
        // Sem isso, qualquer falha de upload (rede/RLS/sessão) zera as imagens do produto.
        if (state.data.productImages && state.data.productImages.length > 0) {
          // 1) Snapshot das imagens existentes ANTES de qualquer mutação
          let existingImagesSnapshot: { id: string; image: string }[] = [];
          if (editingProductId) {
            const { data: existing } = await supabase
              .from('product_images')
              .select('id, image')
              .eq('product_id', result.productId);
            existingImagesSnapshot = existing || [];
          }

          // 2) Imagens novas para upload (têm file local)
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

          // 3) Upload PRIMEIRO. DELETE só roda se upload teve sucesso completo.
          let uploadSucceeded = true;
          const uploadAttempted = newImageFiles.length;
          if (uploadAttempted > 0) {
            try {
              const uploadedResults = await uploadProductImages(
                newImageFiles,
                result.productId,
                state.data.sellerId!
              );
              // uploadProductImages só joga se zero sucessos. Sucesso parcial conta como falha aqui:
              // não vamos deletar as antigas se nem todas as novas subiram.
              if (uploadedResults.length < uploadAttempted) {
                uploadSucceeded = false;
                const errorMessage = editingProductId
                  ? `Algumas imagens falharam no upload (${uploadAttempted - uploadedResults.length}/${uploadAttempted}). Suas imagens originais foram preservadas — tente salvar novamente.`
                  : `Algumas imagens falharam no upload (${uploadAttempted - uploadedResults.length}/${uploadAttempted}).`;
                setSaveError(errorMessage);
              }
            } catch (imageError: any) {
              console.error('Erro ao fazer upload de imagens:', imageError);
              uploadSucceeded = false;
              const errorMessage = editingProductId
                ? 'Produto atualizado, mas houve erro ao enviar as imagens. Suas imagens originais foram preservadas — tente novamente.'
                : 'Produto criado, mas houve erro ao enviar as imagens. Você pode adicioná-las depois.';
              setSaveError(errorMessage);
            }
          }

          // 4) Decidir DELETE via lógica pura (testada). Preserva imagens originais se upload falhou.
          const decision = decideImageDeletes({
            existingImagesSnapshot,
            imagesInState: state.data.productImages,
            isEditing: !!editingProductId,
            uploadSucceeded,
            uploadAttempted,
          });
          if (decision.shouldDelete && decision.idsToDelete.length > 0) {
            const { error: deleteErr } = await supabase
              .from('product_images')
              .delete()
              .in('id', decision.idsToDelete);
            if (deleteErr) console.error('Erro ao limpar imagens antigas:', deleteErr);
          }
        }

        setSaveSuccess(true);
        // Notify seller about admin edit
        if (isAdminEditRoute && editingProductId && state.data.sellerId) {
          try {
            const { data: sellerData } = await supabase
              .from('seller_profiles')
              .select('user_id')
              .eq('id', state.data.sellerId)
              .single();

            if (sellerData?.user_id) {
              await supabase.from('notifications').insert({
                user_id: sellerData.user_id,
                type: 'admin_product_edit' as const,
                title: `A equipe Modify editou seu produto "${state.data.name}"`,
                body: adminNote.trim() || null,
                action_url: `/produto/${result.productId}`,
                metadata: {
                  product_id: result.productId,
                  product_name: state.data.name,
                  brand_name: state.data.brandName ?? undefined,
                },
              });
            }
          } catch (notifErr) {
            console.error('Erro ao enviar notificação ao vendedor:', notifErr);
          }
        }
        localStorage.removeItem('product_edit_data');
        localStorage.removeItem('product_edit_data_applied');
        const successTitle = editingProductId
          ? (status === 'ACTIVE' 
              ? 'Alterações salvas!'
              : 'Rascunho salvo!')
          : (status === 'ACTIVE' 
              ? 'Produto publicado!'
              : 'Rascunho salvo!');
        
        const successMessage = editingProductId
          ? (status === 'ACTIVE' 
              ? 'Suas alterações foram salvas com sucesso.'
              : 'Suas alterações foram salvas como rascunho.')
          : (status === 'ACTIVE' 
              ? 'Seu produto foi publicado com sucesso e já está disponível na loja.'
              : 'Seu produto foi salvo como rascunho. Você pode publicá-lo quando estiver pronto.');
        
        // Mostrar modal de sucesso
        setAlertModal({
          isOpen: true,
          type: 'success',
          title: successTitle,
          message: successMessage,
          onAction: () => {
            setAlertModal(prev => ({ ...prev, isOpen: false }));
            // Redirecionar para lista de produtos
            window.location.href = exitPath;
          },
        });
      } else {
        // Erro ao criar produto
        console.error('❌ Erro ao criar produto:', result.error);
        const errorMsg = result.error || 'Erro ao salvar produto. Por favor, tente novamente.';
        setSaveError(errorMsg);
        
        // Mostrar modal de erro
        setAlertModal({
          isOpen: true,
          type: 'error',
          title: 'Erro ao salvar produto',
          message: errorMsg,
        });
      }
    } catch (error: any) {
      console.error('Erro ao salvar produto:', error);
      const errorMessage = error.message || 'Erro inesperado ao salvar produto. Por favor, tente novamente.';
      setSaveError(errorMessage);

      const isUpdateNoRows =
        errorMessage.includes('Não foi possível atualizar o produto') &&
        (errorMessage.includes('permissão') || errorMessage.includes('ainda existe'));
      const modalTitle = isUpdateNoRows ? 'Atualização não permitida' : 'Erro inesperado';
      const modalMessage = isUpdateNoRows
        ? 'Não foi possível atualizar o produto. Verifique se você tem permissão para editar este item ou se ele ainda existe. Recarregue a lista de produtos e tente editar novamente.'
        : errorMessage;

      setAlertModal({
        isOpen: true,
        type: 'error',
        title: modalTitle,
        message: modalMessage,
      });
    } finally {
      setIsSaving(false);
    }
  };

  // Handler para salvar como rascunho (apenas na criação)
  const handleSaveDraft = async () => {
    await saveProduct('DRAFT', false);
  };

  // Handler para publicar produto (criação) ou salvar alterações (edição)
  const handlePublish = async () => {
    if (editingProductId) {
      const currentStatus = state.data.status || 'DRAFT';
      if (currentStatus === 'DRAFT') {
        // Editar rascunho → promove para ACTIVE (publicar)
        await saveProduct('ACTIVE', true);
      } else {
        // Editar produto ativo → salva mantendo ACTIVE
        await saveProduct('ACTIVE', false);
      }
    } else {
      // Criação → publicar como ACTIVE
      await saveProduct('ACTIVE', true);
    }
  };

  const handleBackToSite = () => {
    window.history.back();
  };

  // Calcular progresso
  const completedCount = completedSections.size;
  const totalSections = SECTIONS.length; // Total de todas as seções (9)
  const progress = Math.round((completedCount / totalSections) * 100);

  return (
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
          <div className="form-header-right">
            {saveError && (
              <div className="save-error-message">
                {saveError}
              </div>
            )}
            {saveSuccess && (
              <div className="save-success-message">
                Produto salvo com sucesso!
              </div>
            )}
            <div className="form-header-actions">
              {(!editingProductId || state.data.status === 'DRAFT') && (
                <button
                  onClick={handleSaveDraft}
                  className={`btn btn-secondary`}
                  disabled={isSaving}
                >
                  {isSaving ? 'Salvando...' : 'Salvar Rascunho'}
                </button>
              )}
              {canPublish ? (
                <button
                  onClick={handlePublish}
                  className={`btn btn-primary`}
                  disabled={isSaving}
                >
                  {isSaving
                    ? (editingProductId && state.data.status !== 'DRAFT' ? 'Salvando alterações...' : 'Publicando...')
                    : (editingProductId && state.data.status !== 'DRAFT' ? '💾 Salvar Alterações' : 'Publicar Produto')}
                </button>
              ) : (
                <div className="publish-disabled-hint">
                  Após a aprovação da loja, você poderá publicar produtos.
                </div>
              )}
            </div>
          </div>
        </div>
        {/* Barra de progresso compacta — visível apenas em tablet/mobile */}
        <div className="form-progress-compact">
          <span className="progress-compact-label">
            {SECTIONS.find(s => s.id === activeSection)?.label ?? ''}
          </span>
          <div className="progress-compact-track">
            <div
              className="progress-compact-fill"
              style={{ width: `${Math.round((completedSections.size / (SECTIONS.length - 1)) * 100)}%` }}
            />
          </div>
          <span className="progress-compact-pct">
            {Math.round((completedSections.size / (SECTIONS.length - 1)) * 100)}%
          </span>
        </div>
      </header>

      {isAdminEditRoute && (
        <div className="product-form__admin-badge" role="status" aria-live="polite">
          <div className="product-form__admin-badge-header">
            <FiShield aria-hidden="true" />
            <span>
              Editando como administrador — Loja:{' '}
              <strong>{state.data.brandName ?? '—'}</strong>
            </span>
            {state.data.sellerSlug && (
              <a
                href={`/loja/${state.data.sellerSlug}`}
                target="_blank"
                rel="noreferrer"
                className="product-form__admin-badge-link"
              >
                ver loja
              </a>
            )}
          </div>
          <textarea
            className="product-form__admin-note"
            placeholder="Nota para o vendedor (opcional) — ex: Ajustamos o preço para a campanha de inverno"
            value={adminNote}
            onChange={(e) => setAdminNote(e.target.value)}
            maxLength={500}
            rows={2}
          />
        </div>
      )}

      <div className="form-layout">
        {/* Menu Lateral Fixo */}
        <aside className="form-sidebar">
          <div className="sidebar-content">
            <div className="sidebar-progress">
              <div className="progress-info">
                <span className="progress-text">{completedCount} de {totalSections} seções</span>
                <div className="progress-bar-mini">
                  <div 
                    className="progress-bar-fill"
                    style={{ width: `${progress}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Botão toggle - visível apenas em tablet/mobile via CSS */}
            <button
              className="sidebar-toggle-btn"
              onClick={() => setIsSidebarExpanded(!isSidebarExpanded)}
              aria-expanded={isSidebarExpanded}
            >
              <span>Navegar pelas seções</span>
              <span>{isSidebarExpanded ? '▲' : '▼'}</span>
            </button>

            <nav className={`sidebar-nav${!isSidebarExpanded ? ' is-collapsed' : ''}`}>
              <ul className="sidebar-nav-list">
                {SECTIONS.map((section) => {
                  const isCompleted = completedSections.has(section.id);
                  const isActive = activeSection === section.id;
                  
                  const IconComponent = section.icon;
                  return (
                    <li key={section.id}>
                      <button
                        onClick={() => scrollToSection(section.id)}
                        className={`sidebar-nav-item${isActive ? ' active' : ''} ${isCompleted ? 'completed' : ''}`}
                      >
                        <span className="nav-icon">
                          <IconComponent size={18} />
                        </span>
                        <span className="nav-label">{section.label}</span>
                        {isCompleted ? (
                          <span className="nav-check">✓</span>
                        ) : section.required ? (
                          <span className="nav-required">*</span>
                        ) : null}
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
            ref={(el: HTMLDivElement | null) => { sectionRefs.current['gender'] = el; }}
            className="form-section form-section-gender"
          >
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
            ref={(el: HTMLDivElement | null) => { sectionRefs.current['category'] = el; }}
            className="form-section"
          >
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
            ref={(el: HTMLDivElement | null) => { sectionRefs.current['subcategory'] = el; }}
            className="form-section"
          >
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
            ref={(el: HTMLDivElement | null) => { sectionRefs.current['name-description'] = el; }}
            className="form-section"
          >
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

          {/* Seção: Variações (Tamanhos e Cores) */}
          <section 
            id="variations"
            ref={(el: HTMLDivElement | null) => { sectionRefs.current['variations'] = el; }}
            className="form-section"
          >
            <div className="section-content">
              <div className="variations-grid">
                <div className="variation-item">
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
            ref={(el: HTMLDivElement | null) => { sectionRefs.current['stock'] = el; }}
            className="form-section"
          >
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

          {/* Seção: Fotos */}
          <section 
            id="photos"
            ref={(el: HTMLDivElement | null) => { sectionRefs.current['photos'] = el; }}
            className="form-section"
          >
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

          {/* Seção: Peso e Dimensões */}
          <section 
            id="dimensions"
            ref={(el: HTMLDivElement | null) => { sectionRefs.current['dimensions'] = el; }}
            className="form-section"
          >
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

          {/* Seção: Qualidade */}
          <section 
            id="quality"
            ref={(el: HTMLDivElement | null) => { sectionRefs.current['quality'] = el; }}
            className="form-section"
          >
            <div className="section-content">
              {editingProductId && (
                <div style={{ marginBottom: '16px', display: 'flex', justifyContent: 'flex-end', alignItems: 'center' }}>
                  <button
                    onClick={() => setShowDiagnostics(!showDiagnostics)}
                    style={{
                      padding: '8px 16px',
                      background: showDiagnostics ? '#dc3545' : '#007bff',
                      color: 'white',
                      border: 'none',
                      borderRadius: '6px',
                      cursor: 'pointer',
                      fontSize: '14px',
                      fontWeight: 600
                    }}
                  >
                    {showDiagnostics ? '❌ Fechar Diagnóstico' : '🔍 Abrir Diagnóstico'}
                  </button>
                </div>
              )}
              
              {showDiagnostics && editingProductId && (
                <div style={{ 
                  marginBottom: '24px', 
                  padding: '16px', 
                  background: '#f8f9fa', 
                  borderRadius: '8px',
                  border: '2px solid #007bff'
                }}>
                  <QualityDiagnostics />
                </div>
              )}
              
              <QualityStep
                data={state.data}
                onUpdate={updateData}
                onNext={() => {}}
                onPrevious={() => {}}
                errors={state.errors}
                isLoading={false}
                editingProductId={editingProductId}
                onQualitySelectionRefUpdate={setQualitySelectionRef}
              />
            </div>
          </section>
        </main>
      </div>

      {/* Footer Fixo - só aparece no step Qualidade (final do formulário) */}
      {activeSection === 'quality' && (
        <footer className="form-footer-fixed">
          <div className="form-footer-content">
            <button 
              onClick={handleCancel}
              className={`btn btn-secondary`}
              disabled={isSaving}
            >
              Cancelar
            </button>
            {(!editingProductId || state.data.status === 'DRAFT') && (
              <button
                onClick={handleSaveDraft}
                className={`btn btn-secondary`}
                disabled={isSaving}
              >
                {isSaving ? 'Salvando...' : 'Salvar Rascunho'}
              </button>
            )}
            {canPublish ? (
              <button
                onClick={handlePublish}
                className={`btn btn-primary`}
                disabled={isSaving}
              >
                {isSaving
                  ? (editingProductId && state.data.status !== 'DRAFT' ? 'Salvando alterações...' : 'Publicando...')
                  : (editingProductId && state.data.status !== 'DRAFT' ? '💾 Salvar Alterações' : 'Publicar Produto')}
              </button>
            ) : (
              <div className="publish-disabled-hint">
                Após a aprovação da loja, você poderá publicar produtos.
              </div>
            )}
          </div>
        </footer>
      )}

      {/* Modal de Alerta */}
      <AlertModal
        isOpen={alertModal.isOpen}
        type={alertModal.type}
        title={alertModal.title}
        message={alertModal.message}
        buttonText={alertModal.buttonText ?? (alertModal.type === 'success' ? 'Ver Produtos' : 'Tentar Novamente')}
        onClose={() => {
          const wasSuccess = alertModal.type === 'success';
          setAlertModal(prev => ({ ...prev, isOpen: false }));
          if (wasSuccess) {
            window.location.href = exitPath;
          }
        }}
        onAction={alertModal.onAction}
        secondaryButtonText={alertModal.secondaryButtonText}
        onSecondaryAction={alertModal.onSecondaryAction}
      />
    </div>
  );
};


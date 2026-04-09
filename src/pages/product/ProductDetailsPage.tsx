import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { useProductDetails, useProductReviews } from '@hooks/product';
import { useStickyCTA } from '@hooks/product/use-sticky-cta';
import { useProductSizeCharts } from '@hooks/size-tables';
import { usePageSEO } from '@hooks/seo';
import { PageHelmet, StructuredData, createProductSchema } from '@components/seo';
import { KEYWORDS_BY_PAGE, BASE_URL } from '@config/seo';
import { useBreadcrumbs } from '@hooks/use-breadcrumbs';
import { Breadcrumb } from '@components/ui/Breadcrumb';
import { formatCurrency } from '@utils/formatters';
import { buildStoreUrl, buildProductUrl, extractShortId, genderToSlug, slugToGender } from '@utils/url';
import { ROUTES } from '@constants/routes';
import { useCart } from '@contexts/CartContext';
import { useWishlist } from '@contexts/WishlistContext';
import useMelhorEnvio from '@hooks/shipment/use-melhor-envio';
import { useShippingSelection, computeCartHash } from '@hooks/shipping/useShippingSelection';
import { useAnalyticsUnified } from '@hooks/analytics/use-analytics-unified';
import { useCanTrackMetaPixel } from '@hooks/analytics/use-can-track-meta-pixel';
import { trackMetaPixelEvent } from '@utils/meta-pixel';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import { useAuth } from '@contexts/AuthContext';
// Component imports - using direct paths to avoid Vite cache issues
import { ImageGallery } from '@components/product/ImageGallery';
import { ProductCouponBanner } from '@components/coupons/ProductCouponBanner';
import { ProductReviews } from '@components/product/ProductReviews';
import { StickyCTABar } from '@components/product/StickyCTABar';
import { FiHeart, FiShare2, FiCheck, FiLink } from 'react-icons/fi';
import { FaWhatsapp, FaFacebook, FaXTwitter } from 'react-icons/fa6';
import { AiFillStar } from 'react-icons/ai';
import AcabamentoIcon from '@assets/Icons/Qualidade/Acabamento.svg?url';
import PerformanceIcon from '@assets/Icons/Qualidade/Performance.svg?url';
import ConfeccaoIcon from '@assets/Icons/Qualidade/thread and needle.svg?url';
import TecidoIcon from '@assets/Icons/Qualidade/Tecido Natural vegetal.svg?url';
import GramaturaIcon from '@assets/Icons/Qualidade/Balanca.svg?url';
import { Tooltip } from '@components/common/Tooltip';
import { getSpecTooltip } from '@/data/spec-tooltips';
import { USER_GUIDE_DATA } from '@/data/user-guide-data';
import { mapSubcategoryNameToClothingType } from '@/utils/grammage-clothing-type';
import { sortSizesAscending } from '@utils/sortSizes';
import { getColorDisplayName, getColorHexByName } from '@lib/colors';
import { trackRecentlyViewed } from '@hooks/product/use-recently-viewed';
import { ProductUpsellSection } from '@components/recommendations/ProductUpsellSection/ProductUpsellSection';
import './ProductDetailsPage.css';

const CARE_GUIDE_TOPIC = USER_GUIDE_DATA.find(t => t.id === 'guia-cuidados');

/** Cores das badges de qualidade (mesmas do tailwind.config qualityBadge) */
const QUALITY_BADGE_STYLES: Record<string, { bg: string; border: string; color: string; fontWeight: string }> = {
  basico: { bg: '#9E9E9E', border: '#9E9E9E', color: '#171717', fontWeight: '900' },
  qualidade: { bg: '#A3B18A', border: '#A3B18A', color: '#171717', fontWeight: '900' },
  premium: { bg: '#C58F5C', border: '#C58F5C', color: '#171717', fontWeight: '900' },
  alta_qualidade: { bg: '#112300', border: '#112300', color: '#FFFFFF', fontWeight: '700' },
  'alta qualidade': { bg: '#112300', border: '#112300', color: '#FFFFFF', fontWeight: '700' },
  luxo: { bg: '#0B1F3A', border: '#E5E4E2', color: '#FFFFFF', fontWeight: '700' },
};

/** Largura mínima da badge (tamanho da "Premium"); badges menores centralizam o texto */
const QUALITY_BADGE_MIN_WIDTH = '5.5rem';

/** Renderiza texto de especificação (Acabamento, Performance, etc.) com tooltips nos termos conhecidos */
function renderSpecContent(text: string): React.ReactNode {
  const fallback = text || 'Não informado';
  const trimmed = String(text || '').trim();
  if (!trimmed || trimmed === 'Não informado') return fallback;
  const terms = trimmed.split(',').map(t => t.trim()).filter(Boolean);
  if (terms.length === 0) return fallback;
  return (
    <>
      {terms.map((term, i) => {
        const tooltipText = getSpecTooltip(term);
        const content = <span className={tooltipText ? 'spec-term spec-term--with-tooltip' : undefined}>{term}</span>;
        return (
          <React.Fragment key={i}>
            {i > 0 && ', '}
            {tooltipText ? (
              <Tooltip content={tooltipText} placement="top">
                {content}
              </Tooltip>
            ) : (
              content
            )}
          </React.Fragment>
        );
      })}
    </>
  );
}

/** Verifica se a subcategoria tem regra de gramatura (mesma fonte de verdade do wizard: quality_grammage_rules por slug). */
function subcategoryRequiresGrammage(subcategoryName: string | null | undefined): boolean {
  return mapSubcategoryNameToClothingType(subcategoryName) !== null;
}

const LOW_STOCK_THRESHOLD = 5;

function capitalizeFirstLetter(str: string): string {
  if (!str) return str;
  return str.charAt(0).toUpperCase() + str.slice(1);
}

export const ProductDetailsPage: React.FC = () => {
  const { productSlug: rawProductSlug, gender: genderSlug, category: categorySlug, subcategory: subcategorySlug } = useParams<{
    productSlug: string;
    gender: string;
    category: string;
    subcategory: string;
  }>();
  // Extrair short_id do slug (ex: "vestido-floral-midi-a1b2c3d4" → "a1b2c3d4")
  const shortId = rawProductSlug ? extractShortId(rawProductSlug) : null;
  // Fallback: se não tem short_id, usar slug textual (sem trailing hyphen)
  const id = shortId || (rawProductSlug?.replace(/-$/, '') || '');
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { addToCart, cartItems, setCheckoutScope } = useCart();
  const { user } = useAuth();
  const { toggleFavorite, isFavorited } = useWishlist();

  // Verificar se o usuário autenticado é um vendedor (vendedores não podem comprar)
  const { data: isSeller = false } = useQuery({
    queryKey: ['is-seller-account', user?.id],
    queryFn: async () => {
      if (!user) return false;
      const { data } = await supabase
        .from('seller_profiles')
        .select('id')
        .eq('user_id', user.id)
        .maybeSingle();
      return !!data;
    },
    staleTime: Infinity,
    enabled: !!user,
  });
  const { trackProductView } = useAnalyticsUnified();
  const canTrackMetaPixel = useCanTrackMetaPixel();
  const { data: product, isLoading: isLoadingProduct, error } = useProductDetails(id || '');
  const { data: reviewsData } = useProductReviews(id || '');
  const hasTrackedView = useRef(false);
  const { shouldShow: shouldShowStickyCTA } = useStickyCTA(200);
  
  const favorited = product ? isFavorited(product.id) : false;
  
  // SEO Meta Tags (dinâmico baseado no produto)
  const productName = product?.name || 'Produto';
  const brandName = product?.seller?.brand_name || 'Marca';
  const price = product?.sale_price || product?.price;
  const priceFormatted = price ? formatCurrency(price) : '';
  const productImage = product?.images?.find((img: any) => img.is_primary)?.image || product?.images?.[0]?.image;
  const productDescription = product?.description 
    ? `${product.description.substring(0, 150)}...` 
    : `Compre ${productName} de ${brandName} na Modify. ${priceFormatted}. Guia de medidas e transparência total. Frete para todo Brasil.`;
  
  // Validar que o produto pertence ao gender/categoria da URL
  const urlGender = genderSlug ? slugToGender(genderSlug) : null;
  const categoryMismatch = product && categorySlug && product.categories?.slug
    ? product.categories.slug !== categorySlug
    : false;
  // UNISEX é compatível com qualquer gênero na URL; "moda" (neutro) aceita tudo
  const genderMismatch = product && urlGender && product.gender
    ? product.gender !== urlGender && product.gender !== 'UNISEX'
    : false;
  const showNotFound = !isLoadingProduct && (!!error || !product || categoryMismatch || genderMismatch);
  // Canonical URL usando a nova estrutura /{gender}/{category}/{subcategory}/{slug}-{shortid}
  const productCanonicalPath = product
    ? buildProductUrl(
        product.gender ? genderToSlug(product.gender as any) : 'moda-feminina',
        product.categories?.slug || 'categoria',
        product.subcategories?.slug || 'subcategoria',
        product.slug || product.id,
        (product as any).short_id || product.id.slice(0, 8)
      )
    : buildProductUrl(
        genderSlug || 'moda-feminina',
        categorySlug || 'categoria',
        subcategorySlug || 'subcategoria',
        rawProductSlug || id,
        ''
      );
  const seoData = usePageSEO({
    title: `${productName} - ${brandName} | Comprar na Modify`,
    description: productDescription,
    keywords: KEYWORDS_BY_PAGE.product,
    canonical: productCanonicalPath,
    image: productImage,
    type: 'product',
    noIndex: showNotFound,
  });
  
  // Calcular número real de avaliações do produto
  const productReviewsCount = reviewsData?.summary?.totalReviews || 0;
  
  // Sempre mostrar a nota: média das avaliações do produto se houver, senão 0.0
  const productAverageRating = 
    (productReviewsCount > 0 && reviewsData?.summary?.averageRating) 
      ? reviewsData.summary.averageRating 
      : 0.0;
  
  // Garantir URLs absolutas nas imagens do schema (Google exige para rich results)
  const toAbsoluteUrl = (url: string) => {
    if (!url) return url;
    return url.startsWith('http://') || url.startsWith('https://') ? url : `${BASE_URL}${url.startsWith('/') ? url : '/' + url}`;
  };
  const productImageUrls = product?.images?.length
    ? product.images.map((img: any) => toAbsoluteUrl(img.image)).filter(Boolean)
    : [];

  // JSON-LD Schema para Rich Results (Product)
  const productMaterial = product?.quality?.fabric_matrix?.display_name || product?.quality?.fabric_matrix?.name;
  const productQualityTag = product?.quality?.quality_levels?.display_name;
  const productGrammage = product?.quality?.grammage_weight && product?.quality?.grammage_unit
    ? `${product.quality.grammage_weight} ${product.quality.grammage_unit}`
    : undefined;
  const productAdditionalProperties = [
    productQualityTag ? { name: 'Tag de Qualidade Modify', value: productQualityTag } : null,
    productGrammage ? { name: 'Gramatura', value: productGrammage } : null,
  ].filter(Boolean) as Array<{ name: string; value: string }>;

  const productSchema = product ? createProductSchema(
    product.name,
    product.description || productDescription,
    productImageUrls.length ? productImageUrls : (productImage ? [toAbsoluteUrl(productImage)] : []),
    brandName,
    price || 0,
    'BRL',
    `${BASE_URL}${productCanonicalPath}`,
    (product.inventory && product.inventory.some((inv: any) => inv.available_quantity > 0)) ? 'InStock' : 'OutOfStock',
    productReviewsCount > 0 ? { value: productAverageRating, count: productReviewsCount } : undefined,
    product.id,
    (product.categories?.name ?? product.category_id) ?? undefined,
    undefined,
    productMaterial || undefined,
    undefined,
    productAdditionalProperties.length > 0 ? productAdditionalProperties : undefined
  ) : null;

  // Breadcrumb centralizado via hook
  const categoryName = product?.categories?.name;
  const { items: breadcrumbItems, isPublic: breadcrumbIsPublic } = useBreadcrumbs({
    categoryName,
    subcategoryName: product?.subcategories?.name,
    productName: product?.name,
  });

  // Função para formatar o texto de avaliações
  const formatReviewsText = (count: number): string => {
    if (count === 0) return '0 avaliações';
    if (count === 1) return '1 avaliação';
    return `${count} avaliações`;
  };

  // Buscar nome da subcategoria para verificar se requer gramatura
  // Agora também usamos product.subcategories se disponível
  const subcategoryName = product?.subcategories?.name || null;

  const requiresGrammage = subcategoryRequiresGrammage(subcategoryName);

  const handleFavoriteClick = () => {
    if (product) {
      toggleFavorite(product.id, 'product', product);
    }
  };

  const {
    categoryTable,
    subcategoryTable
    // getPrimaryTable // Not used currently
  } = useProductSizeCharts(product?.id);
  
  const [selectedSize, setSelectedSize] = useState<string>('');
  const [sizeError, setSizeError] = useState(false);
  const [shareCopied, setShareCopied] = useState(false);
  const [shareMenuOpen, setShareMenuOpen] = useState(false);
  const shareMenuRef = useRef<HTMLDivElement>(null);
  const [showCartToast, setShowCartToast] = useState(false);
  const [selectedColor, setSelectedColor] = useState<string>('');
  const [isSizeModalOpen, setIsSizeModalOpen] = useState(false);
  const [showCareGuideModal, setShowCareGuideModal] = useState(false);
  const [expandedSection, setExpandedSection] = useState<string | null>(null);
  const reviewsSectionRef = useRef<HTMLDivElement>(null);

  // Frete: CEP + resultado da cotação
  const [shippingCep, setShippingCep] = useState('');
  const [shippingLoading, setShippingLoading] = useState(false);
  const [shippingError, setShippingError] = useState<string | null>(null);
  const [shippingResult, setShippingResult] = useState<{
    cheapest: { id: string; name: string; price: number; delivery_time: number; company?: string };
    fastest?: { id: string; name: string; price: number; delivery_time: number; company?: string };
  } | null>(null);
  const [selectedShippingId, setSelectedShippingId] = useState<string | null>(null);
  const { getShippingQuotes } = useMelhorEnvio();
  const { getSelection, selectShipping } = useShippingSelection();

  // Get primary size table - recalcula sempre que as tabelas mudarem
  const primarySizeTable = React.useMemo(() => {
    const table = subcategoryTable || categoryTable;
    if (table) {
      console.log('📏 [ProductDetailsPage] Tabela de tamanho encontrada:', {
        name: table.name,
        type: subcategoryTable ? 'subcategory' : 'category',
        sizesCount: table.sizes?.length || 0,
        sizes: table.sizes,
        sizesType: typeof table.sizes,
        isArray: Array.isArray(table.sizes)
      });
    } else {
      console.log('⚠️ [ProductDetailsPage] Nenhuma tabela de tamanho encontrada');
    }
    return table;
  }, [subcategoryTable, categoryTable]);

  useEffect(() => {
    if (product?.inventory && product.inventory.length > 0) {
      const colorFromUrl = searchParams.get('color');
      const inventoryColorNames = product.inventory
        .map((item: any) => item.color_name && capitalizeFirstLetter(item.color_name))
        .filter(Boolean);
      const normalizedUrlColor = colorFromUrl ? capitalizeFirstLetter(colorFromUrl.trim()) : null;
      const match = normalizedUrlColor && inventoryColorNames.some(
        (name: string) => name.toLowerCase() === normalizedUrlColor.toLowerCase()
      );
      if (match && normalizedUrlColor) {
        setSelectedColor(normalizedUrlColor);
      } else {
        const firstAvailable = product.inventory[0];
        if (firstAvailable.color_name) {
          setSelectedColor(capitalizeFirstLetter(firstAvailable.color_name));
        }
      }
    }
  }, [product, searchParams]);

  // Trackear product_view quando produto carrega
  useEffect(() => {
    if (product && product.seller_id && !hasTrackedView.current) {
      const trackView = async () => {
        try {
          if (!product.seller_id) {
            console.warn('⚠️ [ProductDetailsPage] product.seller_id não disponível');
            return;
          }

          // Detectar se veio da loja do vendedor ou de outro lugar do marketplace
          const referrer = document.referrer;
          const isFromStore = referrer ? /\/loja\//.test(referrer) : false;

          trackProductView(product.id, product.seller_id, {
            product_name: product.name,
            product_price: product.sale_price || product.price,
            category_id: product.category_id,
            subcategory_id: product.subcategory_id,
            source: isFromStore ? 'store' : 'marketplace',
          });

          const price = product.sale_price ?? product.price ?? 0;
          trackMetaPixelEvent(canTrackMetaPixel, 'ViewContent', {
            content_ids: [product.id],
            content_type: 'product',
            value: price,
            currency: 'BRL',
          });

          hasTrackedView.current = true;
          if (__DEV__) {
            console.log('✅ [ProductDetailsPage] product_view trackeado com sucesso');
          }
        } catch (error) {
          console.error('❌ [ProductDetailsPage] Erro ao trackear product_view:', error);
        }
      };

      trackView();
      // Registrar no histórico local de produtos vistos (para upsell "Vistos Recentemente")
      trackRecentlyViewed(product.id);
    }
  }, [product, trackProductView, canTrackMetaPixel]);

  useEffect(() => {
    if (!showCartToast) return;
    const t = setTimeout(() => setShowCartToast(false), 2500);
    return () => clearTimeout(t);
  }, [showCartToast]);

  useEffect(() => {
    if (!shareCopied) return;
    const t = setTimeout(() => setShareCopied(false), 2000);
    return () => clearTimeout(t);
  }, [shareCopied]);

  useEffect(() => {
    if (!shareMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (shareMenuRef.current && !shareMenuRef.current.contains(e.target as Node)) {
        setShareMenuOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShareMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [shareMenuOpen]);

  if (isLoadingProduct) {
    return (
      <div className="product-details-page" aria-busy="true" aria-label="Carregando produto...">
        <div className="container">
          {/* Breadcrumb skeleton */}
          <div className="skeleton-box" style={{ height: 12, width: 280, marginTop: '1.5rem', marginBottom: '2rem' }} />

          <div className="product-main">
            {/* Coluna esquerda — galeria */}
            <div>
              <div className="skeleton-box" style={{ width: '100%', aspectRatio: '3/4', borderRadius: 6 }} />
              <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.75rem' }}>
                {[1, 2, 3, 4].map(i => (
                  <div key={i} className="skeleton-box" style={{ width: 60, height: 60, borderRadius: 4, flexShrink: 0 }} />
                ))}
              </div>
            </div>

            {/* Coluna direita — info */}
            <div className="skeleton-info-col">
              {/* Brand + badge */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div className="skeleton-box" style={{ height: 14, width: 120 }} />
                <div className="skeleton-box" style={{ height: 24, width: 80, borderRadius: 100 }} />
              </div>
              {/* Título (2 linhas) */}
              <div className="skeleton-box" style={{ height: 22, width: '85%' }} />
              <div className="skeleton-box" style={{ height: 22, width: '60%' }} />
              {/* Preço */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginTop: 4 }}>
                <div className="skeleton-box" style={{ height: 14, width: 80 }} />
                <div className="skeleton-box" style={{ height: 26, width: 130 }} />
              </div>
              {/* Avaliação */}
              <div className="skeleton-box" style={{ height: 14, width: 160, marginTop: 4 }} />
              {/* Cor label + swatches */}
              <div className="skeleton-box" style={{ height: 14, width: 80, marginTop: 8 }} />
              <div style={{ display: 'flex', gap: '0.75rem' }}>
                {[1, 2, 3].map(i => (
                  <div key={i} className="skeleton-box" style={{ width: 32, height: 32, borderRadius: '50%' }} />
                ))}
              </div>
              {/* Tamanho label + botões */}
              <div className="skeleton-box" style={{ height: 14, width: 70, marginTop: 8 }} />
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                {[1, 2, 3, 4].map(i => (
                  <div key={i} className="skeleton-box" style={{ width: 45, height: 45 }} />
                ))}
              </div>
              {/* Bloco de frete */}
              <div className="skeleton-box" style={{ height: 90, borderRadius: 8, marginTop: 8 }} />
              {/* Botões de CTA */}
              <div style={{ display: 'flex', gap: '1rem', marginTop: 8 }}>
                <div className="skeleton-box" style={{ flex: 2, height: 56, borderRadius: 2 }} />
                <div className="skeleton-box" style={{ flex: 2, height: 56, borderRadius: 2 }} />
                <div className="skeleton-box" style={{ width: 56, height: 56, flexShrink: 0, borderRadius: 2 }} />
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (error || !product || categoryMismatch || genderMismatch) {
    return (
      <>
        <PageHelmet seoData={seoData} />
        <div className="product-details-error">
          <h2>Produto nao encontrado</h2>
          <p>O produto que voce esta procurando nao existe ou foi removido.</p>
          <button onClick={() => navigate('/')} className="btn-primary">
            Voltar para o inicio
          </button>
        </div>
      </>
    );
  }

  // Verificar se há desconto válido: sale_price deve existir, ser maior que 0 e menor que o preço
  const hasDiscount = product.sale_price != null && 
                      product.sale_price > 0 && 
                      product.sale_price < product.price;
  const currentPrice = (hasDiscount ? product.sale_price : product.price) ?? 0;
  const discountPercentage = hasDiscount 
    ? Math.round(((product.price - product.sale_price!) / product.price) * 100) 
    : 0;
  const discountAmount = hasDiscount 
    ? product.price - product.sale_price!
    : 0;

  // Group inventory by color to show swatches (inclui standard_colors e seller_custom_colors)
  const colors = product.inventory?.reduce((acc: any[], item: any) => {
    const hasStandardColor = item.standard_colors;
    const hasCustomColor = item.seller_custom_colors;
    const hasColorName = item.color_name?.trim();
    if (!hasStandardColor && !hasCustomColor && !hasColorName) return acc;

    const standardColor = Array.isArray(item.standard_colors) ? item.standard_colors[0] : item.standard_colors;
    const customColor = Array.isArray(item.seller_custom_colors) ? item.seller_custom_colors[0] : item.seller_custom_colors;
    const colorName = standardColor?.name || customColor?.name || item.color_name?.trim() || 'Cor';
    const hex = standardColor?.hex_code || customColor?.hex_code || getColorHexByName(colorName);
    const capitalizedColorName = capitalizeFirstLetter(colorName);
    const colorId = item.standard_color_id || item.seller_custom_color_id || '';

    if (!acc.find((c: any) => c.name === capitalizedColorName)) {
      acc.push({ name: capitalizedColorName, hex, id: colorId });
    }
    return acc;
  }, []) || [];


  // Filter sizes based on selected color (only sizes with available stock)
  const availableSizes = product.inventory?.filter((item: any) => 
    (!selectedColor || capitalizeFirstLetter(item.color_name) === selectedColor) && 
    item.available_quantity > 0
  ).map((item: any) => item.size_name).filter(Boolean) || [];

  // Get all sizes from the size table (if available)
  const sizeTableSizes = primarySizeTable?.sizes?.map((s: any) => 
    s.size || s.size_name || s.tamanho
  ).filter(Boolean) || [];

  // Get all unique sizes from inventory (regardless of color or stock)
  // Esses são os tamanhos que foram selecionados na criação do produto
  const allInventorySizes = Array.from(new Set(
    product.inventory?.map((item: any) => item.size_name).filter(Boolean) || []
  ));

  // Exibir APENAS os tamanhos que existem no inventário (foram selecionados na criação)
  // Se houver tabela de tamanho, preservar sua ordem; senão, ordenar
  const sizesToShow = sizeTableSizes.length > 0
    ? sizeTableSizes.filter((s: string) => allInventorySizes.includes(s))
    : sortSizesAscending(allInventorySizes);

  // Get sizes that exist in inventory but are out of stock (for the selected color or all if no color selected)
  const outOfStockSizes = sizesToShow.filter((size: string) =>
    allInventorySizes.includes(size) && !availableSizes.includes(size)
  );

  // ── Urgência de estoque baixo (#5) ──────────────────────────────────────
  const selectedInventoryItem =
    selectedSize
      ? product.inventory?.find(
          (item: any) =>
            item.size_name === selectedSize &&
            (!selectedColor || capitalizeFirstLetter(item.color_name) === selectedColor)
        ) ?? null
      : null;

  const selectedItemStock: number | null =
    selectedInventoryItem?.available_quantity ?? null;

  const showLowStock =
    selectedItemStock !== null &&
    selectedItemStock > 0 &&
    selectedItemStock <= LOW_STOCK_THRESHOLD;

  const handleShare = async () => {
    const url = window.location.href;
    const isMobile = window.matchMedia('(hover: none) and (pointer: coarse)').matches;
    if (isMobile && navigator.share) {
      const displayPrice = product?.sale_price && product.sale_price > 0 && product.sale_price < (product?.price || 0)
        ? product.sale_price
        : product?.price;
      const priceText = displayPrice
        ? ` por R$ ${displayPrice.toFixed(2).replace('.', ',')}`
        : '';
      const text = `Confira ${product?.name || 'este produto'}${priceText} na Modify!`;
      try {
        await navigator.share({ title: product?.name, text, url });
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
      }
      return;
    }
    setShareMenuOpen(prev => !prev);
  };

  const handleCopyLink = async () => {
    const url = window.location.href;
    try {
      await navigator.clipboard.writeText(url);
      setShareCopied(true);
    } catch {
      const el = document.createElement('textarea');
      el.value = url;
      el.style.position = 'fixed';
      el.style.opacity = '0';
      document.body.appendChild(el);
      el.focus();
      el.select();
      try { document.execCommand('copy'); setShareCopied(true); } finally { document.body.removeChild(el); }
    }
    setShareMenuOpen(false);
  };

  const handleAddToCart = (options?: { skipDrawer?: boolean }): boolean => {
    if (!selectedSize) {
      setSizeError(true);
      return false;
    }
    setSizeError(false);
    const selectedColorData = colors.find(c => c.name === selectedColor);
    const primaryImage = product.images?.find(img => img.is_primary) || product.images?.[0];
    addToCart({
      productId: product.id,
      name: product.name,
      price: currentPrice,
      image: primaryImage?.image || '',
      color: {
        name: selectedColor,
        hex: selectedColorData?.hex || '#000'
      },
      size: selectedSize,
      sellerName: product.seller?.brand_name || 'Loja Parceira',
      sellerId: product.seller_id || ''
    }, options);
    setShowCartToast(true);
    // Tracking de cart_add agora é feito automaticamente pelo CartContext
    return true;
  };

  const handleCalculateShipping = async () => {
    const cepDigits = shippingCep.replace(/\D/g, '');
    if (cepDigits.length !== 8) {
      setShippingError('Digite um CEP válido (8 dígitos).');
      setShippingResult(null);
      return;
    }
    setShippingError(null);
    setShippingLoading(true);
    setShippingResult(null);
    try {
      const result = await getShippingQuotes(cepDigits, [
        { product_id: product.id, quantity: 1 },
      ]);
      if (!result.success) {
        setShippingError(typeof result.data === 'string' ? result.data : 'Não foi possível calcular o frete. Tente novamente.');
        return;
      }
      const d = result.data as {
        cheapest?: { id?: number; name: string; price: number; delivery_time: number; company?: string };
        fastest?: { id?: number; name: string; price: number; delivery_time: number; company?: string };
      } | null;
      if (d?.cheapest) {
        const cheapest = {
          id: String(d.cheapest.id ?? 'cheapest'),
          name: d.cheapest.name ?? 'Entrega econômica',
          price: Number(d.cheapest.price ?? 0),
          delivery_time: Number(d.cheapest.delivery_time ?? 0),
          company: typeof d.cheapest.company === 'string' ? d.cheapest.company : (d.cheapest.company as unknown as { name?: string })?.name,
        };
        const fastestData = d.fastest && (
          Number(d.fastest.price ?? 0) !== cheapest.price ||
          Number(d.fastest.delivery_time ?? 0) !== cheapest.delivery_time
        ) ? {
          id: String(d.fastest.id ?? 'fastest'),
          name: d.fastest.name ?? 'Entrega rápida',
          price: Number(d.fastest.price ?? 0),
          delivery_time: Number(d.fastest.delivery_time ?? 0),
          company: typeof d.fastest.company === 'string' ? d.fastest.company : (d.fastest.company as unknown as { name?: string })?.name,
        } : undefined;
        setShippingResult({ cheapest, fastest: fastestData });
        // Auto-select from saved selection if CEP matches
        const saved = product.seller_id ? getSelection(product.seller_id) : null;
        if (saved && saved.cep.replace(/\D/g, '') === cepDigits) {
          const matchId = saved.shippingId === cheapest.id ? cheapest.id : (fastestData?.id === saved.shippingId ? fastestData.id : null);
          setSelectedShippingId(matchId);
        } else {
          setSelectedShippingId(null);
        }
      } else {
        setShippingError('Nenhuma opção de frete disponível para este CEP.');
      }
    } catch (err) {
      setShippingError(err instanceof Error ? err.message : 'Erro ao calcular frete.');
    } finally {
      setShippingLoading(false);
    }
  };

  const handleSelectShipping = (option: { id: string; name: string; price: number; delivery_time: number; company?: string }, type: 'cheapest' | 'fastest') => {
    setSelectedShippingId(option.id);
    if (product.seller_id) {
      selectShipping({
        sellerId: product.seller_id,
        source: 'product',
        shippingType: type,
        shippingId: option.id,
        cost: option.price,
        name: option.name,
        company: option.company ?? '',
        estimatedDays: option.delivery_time,
        cep: shippingCep.replace(/\D/g, ''),
        cartHash: computeCartHash([]), // product page — no cart context
      });
    }
  };

  const handleBuy = () => {
    const success = handleAddToCart({ skipDrawer: true });
    if (!success) return;

    // Definir scope do checkout para os itens do mesmo vendedor
    const sellerId = product.seller_id || '';
    const itemId = `${product.id}-${selectedColor}-${selectedSize}`;
    const sellerItemIds = cartItems
      .filter(i => i.sellerId === sellerId)
      .map(i => i.id);
    if (!sellerItemIds.includes(itemId)) sellerItemIds.push(itemId);
    setCheckoutScope(sellerItemIds);

    navigate(ROUTES.CHECKOUT);
  };

  return (
    <>
      <PageHelmet seoData={seoData} />
      {productSchema && (
        <StructuredData data={[productSchema]} />
      )}
      {productImage && (
        <Helmet>
          <link rel="preload" as="image" href={toAbsoluteUrl(productImage)} />
        </Helmet>
      )}
      <div className="product-details-page">
        <div className="container">
          {/* Breadcrumbs */}
          <Breadcrumb items={breadcrumbItems} jsonLd={breadcrumbIsPublic} />

        <div className="product-main">
          {/* Image Gallery */}
          {product.images && product.images.length > 0 ? (
            <ImageGallery
              images={product.images}
              productName={product.name}
              initialImageIndex={
                product.images.findIndex(img => img.is_primary) >= 0
                  ? product.images.findIndex(img => img.is_primary)
                  : 0
              }
              selectedColor={selectedColor ? (colors.find((c: any) => c.name === selectedColor)?.id || undefined) : undefined}
              colorImageOrder={product.color_images as Record<string, number[]> | null}
            />
          ) : (
            <div className="product-gallery">
              <div className="no-image-placeholder">Sem imagem disponível</div>
            </div>
          )}

          {/* Product Info */}
          <div className="product-info-section">
            <div className="brand-header">
              <div className="brand-header-left">
                {product.seller?.brand_name && product.seller_id ? (
                  <a
                    href={buildStoreUrl((product as any).seller?.slug ?? product.seller_id)}
                    className="brand-name brand-name-link"
                    onClick={(e) => {
                      e.preventDefault();
                      navigate(buildStoreUrl((product as any).seller?.slug ?? product.seller_id));
                    }}
                  >
                    {product.seller.brand_name}
                  </a>
                ) : product.seller?.brand_name ? (
                  <span className="brand-name">{product.seller.brand_name}</span>
                ) : null}
              </div>
              
              {/* Quality Badge - nível do produto */}
              {product.quality?.quality_levels && (() => {
                const levelName = (product.quality.quality_levels.name ?? '').toLowerCase().trim();
                const styleKey = levelName === 'alta qualidade' ? 'alta qualidade' : levelName;
                const s = QUALITY_BADGE_STYLES[styleKey] ?? QUALITY_BADGE_STYLES.basico;
                const label = product.quality.quality_levels.display_name;
                return (
                  <span
                    className="badge quality-badge"
                    style={{
                      backgroundColor: s.bg,
                      borderColor: s.border,
                      color: s.color,
                      fontWeight: s.fontWeight as React.CSSProperties['fontWeight'],
                      minWidth: QUALITY_BADGE_MIN_WIDTH,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                    title={product.quality.quality_levels.description || undefined}
                  >
                    {label}
                  </span>
                );
              })()}
            </div>

            <div className="product-title-section">
              <div className="product-title-row">
                <h1 className="product-title">{product.name}</h1>
                <div className="pricing-block">
                  {hasDiscount && (
                    <span className="original-price">{formatCurrency(product.price)}</span>
                  )}
                  <span className={`current-price ${hasDiscount ? 'price-discounted' : ''}`}>{formatCurrency(currentPrice)}</span>
                </div>
              </div>
              
              <div className="product-title-second-row">
                <div className="product-title-spacer"></div>
                {hasDiscount && (
                  <div className="discount-explanation">
                    <p className="discount-text">
                      Você economiza <strong>{formatCurrency(discountAmount)}</strong> ({discountPercentage}% de desconto)
                    </p>
                  </div>
                )}
              </div>
            </div>

            <div className="product-meta">
              <div 
                className="rating clickable-rating"
                onClick={() => {
                  setExpandedSection('avaliacoes');
                  setTimeout(() => {
                    reviewsSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                  }, 100);
                }}
                style={{ cursor: 'pointer' }}
              >
                <span className="stars">
                  <AiFillStar size={16} color="#f59e0b" />
                  {productAverageRating.toFixed(1)}
                </span>
                <span className="reviews">({formatReviewsText(productReviewsCount)})</span>
              </div>
            </div>

            {/* Colors */}
            {colors.length > 0 && (
              <div className="selection-group">
                <label><strong>{getColorDisplayName(selectedColor)}</strong></label>
                <div className="swatches">
                  {colors.map((color) => (
                    <button
                      key={color.name}
                      className={`swatch ${selectedColor === color.name ? 'active' : ''}`}
                      style={{ backgroundColor: color.hex }}
                      onClick={() => setSelectedColor(color.name)}
                      title={getColorDisplayName(color.name)}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* Sizes */}
            <div className="selection-group">
              <div className="selection-header">
                <label style={sizeError ? { color: '#dc2626' } : undefined}>
                  Tamanho{sizeError && (
                    <span style={{ fontWeight: 400 }}> — selecione para continuar</span>
                  )}
                </label>
                {primarySizeTable && (
                  <button className="btn-link btn-size-guide-link" onClick={() => setIsSizeModalOpen(true)}>
                    Guia de tamanhos
                  </button>
                )}
              </div>
              <div className={`size-buttons${sizeError ? ' has-error' : ''}`}>
                {sizesToShow.map((size: string) => {
                  const isAvailable = availableSizes.includes(size);
                  const isOutOfStock = outOfStockSizes.includes(size);

                  if (isOutOfStock) {
                    return (
                      <Tooltip key={size} content="Esgotado no momento" placement="top">
                        <button
                          className="size-btn out-of-stock"
                          disabled
                        >
                          {size}
                        </button>
                      </Tooltip>
                    );
                  }

                  return (
                    <button
                      key={size}
                      className={`size-btn ${selectedSize === size ? 'active' : ''} ${!isAvailable ? 'disabled' : ''}`}
                      disabled={!isAvailable}
                      onClick={() => { setSizeError(false); setSelectedSize(size); }}
                      title={isAvailable ? undefined : 'Indisponível'}
                    >
                      {size}
                    </button>
                  );
                })}
              </div>
              {/* Hint estático para dispositivos touch onde o Tooltip não dispara */}
              {outOfStockSizes.length > 0 && (
                <p className="out-of-stock-hint">
                  Tamanhos riscados estão esgotados no momento
                </p>
              )}
              {product.is_on_demand && selectedSize && selectedColor && (
                <p className="on-demand-badge">
                  <span className="on-demand-bar" aria-hidden="true" />
                  <span>
                    <strong>Produto sob demanda</strong> — produção em até {product.production_days || '?'} dias
                  </span>
                </p>
              )}
              {showLowStock && selectedItemStock !== null && (
                <p className="low-stock-badge">
                  <span className="low-stock-bar" aria-hidden="true" />
                  <span>
                    <strong>Apenas {selectedItemStock}{' '}
                    {selectedItemStock === 1 ? 'unidade disponível' : 'unidades disponíveis'}</strong>{' '}
                    no tamanho {selectedSize}
                  </span>
                </p>
              )}
            </div>

            {/* Calcular frete */}
            <div className="shipping-calc-block">
              <label className="shipping-calc-label">Calcular frete</label>
              <div className="shipping-calc-row">
                <input
                  type="text"
                  className="shipping-cep-input"
                  placeholder="00000-000"
                  value={shippingCep.length === 8 ? shippingCep.replace(/(\d{5})(\d{3})/, '$1-$2') : shippingCep}
                  onChange={(e) => setShippingCep(e.target.value.replace(/\D/g, '').slice(0, 8))}
                  onKeyDown={(e) => e.key === 'Enter' && handleCalculateShipping()}
                  maxLength={9}
                  aria-label="CEP para cálculo de frete"
                />
                <button
                  type="button"
                  className="btn-shipping-calc"
                  onClick={handleCalculateShipping}
                  disabled={shippingLoading}
                  aria-label="Calcular frete"
                >
                  {shippingLoading ? 'Calculando...' : 'Calcular'}
                </button>
              </div>
              <span className="shipping-cep-hint">Digite seu CEP (somente números) e clique em Calcular.</span>
              {shippingError && (
                <p className="shipping-error" role="alert">{shippingError}</p>
              )}
              {shippingResult && (
                <div className="shipping-result">
                  {[shippingResult.cheapest, ...(shippingResult.fastest ? [shippingResult.fastest] : [])].map((option, idx) => (
                    <label
                      key={option.id || idx}
                      className={`shipping-result-option${selectedShippingId === option.id ? ' shipping-result-option--selected' : ''}`}
                    >
                      <input
                        type="radio"
                        name="product-shipping"
                        checked={selectedShippingId === option.id}
                        onChange={() => handleSelectShipping(option, idx === 0 ? 'cheapest' : 'fastest')}
                      />
                      <span className="shipping-result-option__info">
                        <strong>{idx === 0 ? 'Econômico' : 'Rápido'}:</strong>{' '}
                        {option.price === 0 ? 'Grátis' : formatCurrency(option.price)} — até{' '}
                        {option.delivery_time} {option.delivery_time === 1 ? 'dia útil' : 'dias úteis'}
                        {option.name && ` (${option.name})`}
                      </span>
                    </label>
                  ))}
                </div>
              )}
            </div>

            {product.seller_id && (
              <ProductCouponBanner
                sellerId={product.seller_id}
                productId={product.id}
              />
            )}

            <div className="actions-group">
              <button className="btn-buy" onClick={handleBuy} disabled={isSeller} title={isSeller ? 'Vendedores não podem realizar compras' : undefined}>
                COMPRAR AGORA
              </button>
              <button className="btn-add-cart" onClick={() => handleAddToCart()} disabled={isSeller} title={isSeller ? 'Vendedores não podem realizar compras' : undefined}>
                {isSeller ? 'INDISPONÍVEL PARA VENDEDORES' : 'ADICIONAR AO CARRINHO'}
              </button>
              <button
                className={`btn-wishlist ${favorited ? 'active' : ''}`}
                onClick={handleFavoriteClick}
                aria-label={favorited ? "Remover dos favoritos" : "Adicionar aos favoritos"}
              >
                <FiHeart size={24} fill={favorited ? "currentColor" : "none"} />
              </button>
              <div className="product-share-container" ref={shareMenuRef}>
                <button
                  className={`btn-share${shareCopied ? ' copied' : ''}`}
                  onClick={handleShare}
                  aria-label={shareCopied ? 'Link copiado!' : 'Compartilhar produto'}
                  title={shareCopied ? 'Link copiado!' : 'Compartilhar'}
                  type="button"
                  aria-expanded={shareMenuOpen}
                >
                  {shareCopied ? <FiCheck size={22} /> : <FiShare2 size={22} />}
                </button>
                {shareMenuOpen && (
                  <div className="product-share-menu" role="menu">
                    {(() => {
                      const url = encodeURIComponent(window.location.href);
                      const displayPrice = product?.sale_price && product.sale_price > 0 && product.sale_price < (product?.price || 0)
                        ? product.sale_price
                        : product?.price;
                      const priceText = displayPrice
                        ? ` por R$ ${displayPrice.toFixed(2).replace('.', ',')}`
                        : '';
                      const text = encodeURIComponent(`Confira ${product?.name || 'este produto'}${priceText} na Modify!`);
                      return (
                        <>
                          <a className="product-share-option product-share-option--whatsapp" href={`https://wa.me/?text=${text}%20${url}`} target="_blank" rel="noopener noreferrer" role="menuitem" onClick={() => setShareMenuOpen(false)}>
                            <FaWhatsapp size={16} /> WhatsApp
                          </a>
                          <a className="product-share-option product-share-option--facebook" href={`https://www.facebook.com/sharer/sharer.php?u=${url}`} target="_blank" rel="noopener noreferrer" role="menuitem" onClick={() => setShareMenuOpen(false)}>
                            <FaFacebook size={16} /> Facebook
                          </a>
                          <a className="product-share-option product-share-option--twitter" href={`https://twitter.com/intent/tweet?text=${text}&url=${url}`} target="_blank" rel="noopener noreferrer" role="menuitem" onClick={() => setShareMenuOpen(false)}>
                            <FaXTwitter size={16} /> X (Twitter)
                          </a>
                          <button className="product-share-option product-share-option--copy" onClick={handleCopyLink} role="menuitem">
                            <FiLink size={16} /> {shareCopied ? 'Copiado!' : 'Copiar link'}
                          </button>
                        </>
                      );
                    })()}
                  </div>
                )}
              </div>
            </div>

            {/* Product Details Accordion */}
            <div className="product-details-accordion">
          {/* Descrição */}
          <div className="accordion-section" onClick={() => setExpandedSection(expandedSection === 'descricao' ? null : 'descricao')}>
            <div className="accordion-header">
              <h3>Descrição</h3>
              <span className="accordion-icon">{expandedSection === 'descricao' ? '−' : '+'}</span>
            </div>
            {expandedSection === 'descricao' && (
              <div className="accordion-content">
                <div className="description">
                  {product.description || 'Nenhuma descrição disponível.'}
                </div>
              </div>
            )}
          </div>

          {/* Especificações */}
          <div className="accordion-section" onClick={() => setExpandedSection(expandedSection === 'especificacoes' ? null : 'especificacoes')}>
            <div className="accordion-header">
              <h3>Especificações</h3>
              <span className="accordion-icon">{expandedSection === 'especificacoes' ? '−' : '+'}</span>
            </div>
            {expandedSection === 'especificacoes' && (
              <div className="accordion-content">
                {(() => {
                  // Se não existe product.quality, mostra mensagem
                  if (!product.quality) {
                    return (
                      <p className="quality-card-content" style={{ margin: 0, padding: '1rem 0' }}>
                        Especificações técnicas do produto não informadas.
                      </p>
                    );
                  }

                  // Verifica se há dados válidos em alguma especificação
                  // Acabamento
                  const finishingArray = Array.isArray(product.quality.finishing) ? product.quality.finishing : [];
                  const hasFinishing = finishingArray.length > 0 && 
                    finishingArray.some(f => f?.params?.display_name);
                  
                  // Performance
                  const performanceArray = Array.isArray(product.quality.performance) ? product.quality.performance : [];
                  const hasPerformance = performanceArray.length > 0 && 
                    performanceArray.some(p => p?.params?.display_name);
                  
                  // Confecção
                  const constructionArray = Array.isArray(product.quality.construction) ? product.quality.construction : [];
                  const hasConstruction = constructionArray.length > 0 && 
                    constructionArray.some(c => c?.params?.display_name);
                  
                  // Tecido
                  const fabricName = product.quality.fabric_matrix?.display_name || product.quality.fabric_matrix?.name;
                  const hasFabric = !!(fabricName && String(fabricName).trim() !== '');
                  
                  // Gramatura só conta se a subcategoria requerer esse campo
                  const grammageValue = product.quality.grammage_points;
                  const hasGrammage = requiresGrammage && 
                    grammageValue !== null && 
                    grammageValue !== undefined &&
                    !isNaN(Number(grammageValue)) &&
                    Number(grammageValue) >= 0;

                  const hasAnyData = hasFinishing || hasPerformance || hasConstruction || hasFabric || hasGrammage;

                  if (!hasAnyData) {
                    return (
                      <p className="quality-card-content" style={{ margin: 0, padding: '1rem 0' }}>
                        Especificações técnicas do produto não informadas.
                      </p>
                    );
                  }

                  return (
                    <div className="quality-explanatory-grid">
                    <div className="quality-card">
                      <div className="quality-card-header">
                        <span className="icon">
                          <img src={AcabamentoIcon} alt="Acabamento" />
                        </span>
                        <h4>Acabamento</h4>
                      </div>
                      <p className="quality-card-content">
                        {renderSpecContent(
                          Array.isArray(product.quality.finishing) && product.quality.finishing.length > 0
                            ? product.quality.finishing.map(f => f?.params?.display_name).filter(Boolean).join(', ') || 'Não informado'
                            : 'Não informado'
                        )}
                      </p>
                    </div>

                    <div className="quality-card">
                      <div className="quality-card-header">
                        <span className="icon">
                          <img src={PerformanceIcon} alt="Performance" />
                        </span>
                        <h4>Performance</h4>
                      </div>
                      <p className="quality-card-content">
                        {renderSpecContent(
                          Array.isArray(product.quality.performance) && product.quality.performance.length > 0
                            ? product.quality.performance.map(p => p?.params?.display_name).filter(Boolean).join(', ') || 'Não informado'
                            : 'Não informado'
                        )}
                      </p>
                    </div>

                    <div className="quality-card">
                      <div className="quality-card-header">
                        <span className="icon">
                          <img src={ConfeccaoIcon} alt="Confecção" />
                        </span>
                        <h4>Confecção</h4>
                      </div>
                      <p className="quality-card-content">
                        {renderSpecContent(
                          Array.isArray(product.quality.construction) && product.quality.construction.length > 0
                            ? product.quality.construction.map(c => c?.params?.display_name).filter(Boolean).join(', ') || 'Não informado'
                            : 'Não informado'
                        )}
                      </p>
                    </div>

                    <div className="quality-card">
                      <div className="quality-card-header">
                        <span className="icon icon-tecido">
                          <img src={TecidoIcon} alt="Tecido" />
                        </span>
                        <h4>Tecido</h4>
                      </div>
                      <p className="quality-card-content">
                        {renderSpecContent(
                          product.quality.fabric_matrix?.display_name || product.quality.fabric_matrix?.name || 'Não informado'
                        )}
                      </p>
                    </div>

                    {requiresGrammage && (
                      <div className="quality-card">
                        <div className="quality-card-header">
                          <span className="icon">
                            <img src={GramaturaIcon} alt="Gramatura" />
                          </span>
                          <h4>Gramatura</h4>
                        </div>
                        <p className="quality-card-content">
                          {product.quality.grammage_weight !== null && 
                           product.quality.grammage_weight !== undefined &&
                           product.quality.grammage_unit
                            ? `${product.quality.grammage_weight} ${product.quality.grammage_unit}`
                            : 'Não informado'}
                        </p>
                      </div>
                    )}
                  </div>
                  );
                })()}
              </div>
            )}
          </div>

          {/* Cuidados */}
          <div className="accordion-section" onClick={() => setExpandedSection(expandedSection === 'cuidados' ? null : 'cuidados')}>
            <div className="accordion-header">
              <h3>Cuidados</h3>
              <span className="accordion-icon">{expandedSection === 'cuidados' ? '−' : '+'}</span>
            </div>
            {expandedSection === 'cuidados' && (
              <div className="accordion-content" onClick={(e) => e.stopPropagation()}>
                <div className="description">
                  {product.cuidados_conservacao ? (
                    product.cuidados_conservacao
                  ) : (
                    <>
                      Consulte a etiqueta do produto para instruções específicas.{' '}
                      <button
                        type="button"
                        className="care-guide-link"
                        onClick={() => setShowCareGuideModal(true)}
                        aria-label="Abrir guia rápido de cuidados"
                      >
                        Clique aqui para ver nosso guia rápido de cuidados
                      </button>
                    </>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Avaliações */}
          <div 
            ref={reviewsSectionRef}
            className="accordion-section" 
            onClick={() => setExpandedSection(expandedSection === 'avaliacoes' ? null : 'avaliacoes')}
          >
            <div className="accordion-header">
              <h3>Avaliações</h3>
              <span className="accordion-icon">{expandedSection === 'avaliacoes' ? '−' : '+'}</span>
            </div>
            {expandedSection === 'avaliacoes' && (
              <div className="accordion-content">
                {product?.id && <ProductReviews productId={product.id} initialDisplayCount={10} />}
              </div>
            )}
          </div>
          </div>
          </div>
        </div>

        {/* Recomendações: Você Também Pode Gostar + Complete o Look */}
        <div className="product-upsell-wrapper">
          <ProductUpsellSection
            productId={product.id}
            categoryId={product.category_id ?? undefined}
            gender={product.gender ?? undefined}
            price={currentPrice}
          />
        </div>
      </div>

      {/* Size Table Modal */}
      {isSizeModalOpen && primarySizeTable && (
        <div className="modal-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) setIsSizeModalOpen(false); }}>
          <div className="modal-content" onMouseDown={(e) => e.stopPropagation()}>
            <button className="close-btn" onClick={() => setIsSizeModalOpen(false)} aria-label="Fechar">×</button>
            <div className="modal-header">
              <div className="modal-title-group">
                <h2>Tabela de Medidas</h2>
                <span className="table-name">{primarySizeTable.name}</span>
              </div>
            </div>
            <div className="modal-body">
              {primarySizeTable.sizes && primarySizeTable.sizes.length > 0 ? (
                <div className="table-responsive">
                  <table className="size-table">
                    <thead>
                      <tr>
                        <th></th>
                        {/* Headers Dinâmicos: Só aparecem se houver pelo menos um valor preenchido na coluna */}
                        {(() => {
                          // Detectar qual nome usar para busto/tórax
                          // O sistema de criação de tabelas usa "Busto" por padrão quando detecta bust_min/bust_max
                          // Verificar se há referência explícita a "tórax" no nome da tabela ou descrição
                          const tableNameLower = (primarySizeTable.name || '').toLowerCase();
                          const tableDescLower = (primarySizeTable.description || '').toLowerCase();
                          const hasExplicitTorax = tableNameLower.includes('tórax') || tableDescLower.includes('tórax');
                          
                          // Usar "BUSTO" por padrão (padrão do sistema), a menos que haja referência explícita a "tórax"
                          const bustHeader = hasExplicitTorax ? 'TÓRAX' : 'BUSTO';
                          
                          const keyMap: Record<string, string[]> = {
                            [bustHeader]: ['bust', 'torax', 'busto', 'chest'],
                            'CINTURA': ['waist', 'cintura'],
                            'QUADRIL': ['hips', 'quadril', 'hip'],
                            'COMPRIMENTO': ['length', 'comprimento', 'height'],
                            'OMBRO/MANGA': ['shoulder', 'sleeve', 'ombro', 'manga']
                          };

                          const checkHasData = (type: string) => {
                            const keys = keyMap[type];
                            return primarySizeTable.sizes.some((s: any) => {
                              const hasStructured = keys.some(key => 
                                (s[`${key}_min`] !== undefined && s[`${key}_min`] !== null && s[`${key}_min`] !== '') ||
                                (s[key] !== undefined && s[key] !== null && s[key] !== '' && typeof s[key] !== 'object')
                              );
                              if (hasStructured) return true;

                              if (typeof s.measurements === 'string' && s.measurements) {
                                const patterns: Record<string, RegExp> = {
                                  'BUSTO': /(?:busto|peito|bust|chest|torax)/i,
                                  'TÓRAX': /(?:torax|busto|peito|bust|chest)/i,
                                  'CINTURA': /(?:cintura|waist)/i,
                                  'QUADRIL': /(?:quadril|hips|hip)/i,
                                  'COMPRIMENTO': /(?:comprimento|length|altura|height)/i,
                                  'OMBRO/MANGA': /(?:ombro|shoulder|manga|sleeve)/i
                                };
                                if (patterns[type] && patterns[type].test(s.measurements)) return true;
                              }
                              return false;
                            });
                          };

                          const activeHeaders = Object.keys(keyMap).filter(checkHasData);
                          (window as any).activeHeaders = activeHeaders;
                          return activeHeaders.map(header => <th key={header}>{header}</th>);
                        })()}
                      </tr>
                    </thead>
                    <tbody>
                      {primarySizeTable.sizes.map((s: any, idx: number) => {
                        const getMeasure = (header: string) => {
                          // Usar o mesmo mapeamento dinâmico baseado no header detectado
                          const tableNameLower = (primarySizeTable.name || '').toLowerCase();
                          const tableDescLower = (primarySizeTable.description || '').toLowerCase();
                          const hasExplicitTorax = tableNameLower.includes('tórax') || tableDescLower.includes('tórax');
                          const bustHeader = hasExplicitTorax ? 'TÓRAX' : 'BUSTO';
                          
                          const keyMap: Record<string, string[]> = {
                            [bustHeader]: ['bust', 'torax', 'busto', 'chest'],
                            'BUSTO': ['bust', 'torax', 'busto', 'chest'], // Alias para compatibilidade
                            'TÓRAX': ['bust', 'torax', 'busto', 'chest'], // Alias para compatibilidade
                            'CINTURA': ['waist', 'cintura'],
                            'QUADRIL': ['hips', 'quadril', 'hip'],
                            'COMPRIMENTO': ['length', 'comprimento', 'height'],
                            'OMBRO/MANGA': ['shoulder', 'sleeve', 'ombro', 'manga']
                          };

                          const keys = keyMap[header] || [];
                          
                          // Primeiro, tentar campos _min/_max estruturados
                          for (const key of keys) {
                            const min = s[`${key}_min`];
                            const max = s[`${key}_max`];
                            if (min !== undefined && min !== null && min !== '') {
                              return max ? `${min}-${max}` : `${min}`;
                            }
                            // Tentar campo direto (sem _min/_max)
                            if (s[key] !== undefined && s[key] !== null && s[key] !== '' && typeof s[key] !== 'object') {
                              return s[key];
                            }
                          }

                          // Se não encontrou nos campos estruturados, tentar measurements como string
                          if (typeof s.measurements === 'string' && s.measurements) {
                            const patterns: Record<string, RegExp> = {
                              'BUSTO': /(?:busto|peito|bust|chest|torax)\s*:?\s*(\d+(?:-\d+)?)/i,
                              'TÓRAX': /(?:torax|busto|peito|bust|chest)\s*:?\s*(\d+(?:-\d+)?)/i,
                              'CINTURA': /(?:cintura|waist)\s*:?\s*(\d+(?:-\d+)?)/i,
                              'QUADRIL': /(?:quadril|hips|hip)\s*:?\s*(\d+(?:-\d+)?)/i,
                              'COMPRIMENTO': /(?:comprimento|length|altura|height)\s*:?\s*(\d+(?:-\d+)?)/i,
                              'OMBRO/MANGA': /(?:ombro|shoulder|manga|sleeve)\s*:?\s*(\d+(?:-\d+)?)/i
                            };

                            const match = s.measurements.match(patterns[header]);
                            if (match) return match[1].replace('cm', '').trim();
                          }
                          
                          // Se measurements é um objeto, tentar buscar dentro dele
                          if (typeof s.measurements === 'object' && s.measurements !== null) {
                            for (const key of keys) {
                              const measureValue = s.measurements[key];
                              if (measureValue !== undefined && measureValue !== null) {
                                if (typeof measureValue === 'object' && measureValue.min !== undefined) {
                                  return measureValue.max ? `${measureValue.min}-${measureValue.max}` : `${measureValue.min}`;
                                }
                                if (typeof measureValue === 'string' || typeof measureValue === 'number') {
                                  return String(measureValue);
                                }
                              }
                            }
                          }
                          
                          return '-';
                        };

                        return (
                          <tr key={idx}>
                            <td className="font-bold">{s.size || s.size_name || s.tamanho || '-'}</td>
                            {((window as any).activeHeaders as string[]).map(header => (
                              <td key={header}>{getMeasure(header)}</td>
                            ))}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="size-guide-placeholder">
                  <p>A tabela de medidas para este produto ainda não foi cadastrada detalhadamente.</p>
                </div>
              )}
              {primarySizeTable.description && (
                <div className="table-description">
                  <p>{primarySizeTable.description}</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal: Guia rápido de cuidados (quando o produto não tem cuidados cadastrados) */}
      {showCareGuideModal && CARE_GUIDE_TOPIC && (
        <div
          className="modal-overlay"
          onMouseDown={(e) => { if (e.target === e.currentTarget) setShowCareGuideModal(false); }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="care-guide-modal-title"
        >
          <div className="modal-content care-guide-modal" onMouseDown={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2 id="care-guide-modal-title">{CARE_GUIDE_TOPIC.title}</h2>
              <button
                type="button"
                className="close-btn"
                onClick={() => setShowCareGuideModal(false)}
                aria-label="Fechar"
              >
                ×
              </button>
            </div>
            <div className="modal-body care-guide-modal-body">
              {CARE_GUIDE_TOPIC.sections.map((section) => (
                <section key={section.id} className="care-guide-section">
                  <h3 className="care-guide-section-title">{section.title}</h3>
                  {section.content ? (
                    section.content.includes('|') ? (
                      <ul className="care-guide-list">
                        {section.content.split('|').map((item, i) => (
                          <li key={i}>{item.trim()}</li>
                        ))}
                      </ul>
                    ) : (
                      <p className="care-guide-para">{section.content}</p>
                    )
                  ) : null}
                </section>
              ))}
              {CARE_GUIDE_TOPIC.tip && (
                <p className="care-guide-tip">
                  <strong>Dica:</strong> {CARE_GUIDE_TOPIC.tip}
                </p>
              )}
            </div>
            <div
              className="modal-footer care-guide-modal-footer"
              style={{ display: 'flex', justifyContent: 'center', alignItems: 'center' }}
            >
              <button
                type="button"
                className="btn-primary care-guide-modal-close-btn"
                onClick={() => setShowCareGuideModal(false)}
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Sticky CTA Bar (Mobile) */}
      {shouldShowStickyCTA && product && (
        <StickyCTABar
          price={currentPrice}
          originalPrice={hasDiscount ? product.price : undefined}
          onAddToCart={() => handleAddToCart()}
          disabled={!selectedSize || isSeller}
          disabledMessage={isSeller ? 'Indisponível para vendedores' : !selectedSize ? 'Selecione um tamanho' : undefined}
          productName={product.name}
          selectedSize={selectedSize || undefined}
          selectedColor={selectedColor || undefined}
        />
      )}
    </div>

    {/* Toast de confirmação de carrinho (#10) */}
    {showCartToast && (
      <div className="cart-toast" role="status" aria-live="polite">
        <span className="cart-toast-icon">✓</span>
        <span>Adicionado ao carrinho!</span>
      </div>
    )}
    </>
  );
};


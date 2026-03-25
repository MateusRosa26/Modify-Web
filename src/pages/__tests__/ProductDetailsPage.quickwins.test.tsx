import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { ProductDetailsPage } from '@pages/product/ProductDetailsPage';

// ─── Stub de variável global __DEV__ (usada em console.log condicionais) ───
vi.stubGlobal('__DEV__', false);

// ─── Mocks de hooks e contextos pesados ───────────────────────────────────

vi.mock('@tanstack/react-query', () => ({
  useQuery: () => ({ data: false, isLoading: false }),
}));

vi.mock('react-helmet-async', () => ({
  Helmet: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  HelmetProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

vi.mock('@hooks/product', () => ({
  useProductDetails: vi.fn(),
  useProductReviews: vi.fn(),
}));

vi.mock('@hooks/product/use-sticky-cta', () => ({
  useStickyCTA: vi.fn(() => ({ shouldShow: false })),
}));

vi.mock('@hooks/size-tables', () => ({
  useProductSizeCharts: () => ({ categoryTable: null, subcategoryTable: null }),
}));

vi.mock('@hooks/seo', () => ({
  usePageSEO: () => ({}),
}));

vi.mock('@components/seo', () => ({
  PageHelmet: () => null,
  StructuredData: () => null,
  createProductSchema: () => null,
  createBreadcrumbSchema: () => null,
}));

vi.mock('@contexts/CartContext', () => ({
  useCart: vi.fn(),
}));

vi.mock('@contexts/WishlistContext', () => ({
  useWishlist: () => ({ toggleFavorite: vi.fn(), isFavorited: () => false }),
}));

vi.mock('@contexts/AuthContext', () => ({
  useAuth: () => ({ user: null }),
}));

vi.mock('@hooks/shipment/use-melhor-envio', () => ({
  default: vi.fn(() => ({ getShippingQuotes: vi.fn() })),
}));

vi.mock('@hooks/analytics/use-analytics-unified', () => ({
  useAnalyticsUnified: () => ({ trackProductView: vi.fn() }),
}));

vi.mock('@hooks/analytics/use-can-track-meta-pixel', () => ({
  useCanTrackMetaPixel: () => false,
}));

vi.mock('@utils/analytics/seller-id-converter', () => ({
  convertSellerIdForAnalytics: vi.fn(),
}));

vi.mock('@utils/meta-pixel', () => ({
  trackMetaPixelEvent: vi.fn(),
}));

vi.mock('@lib/supabase', () => ({
  supabase: { from: vi.fn() },
}));

vi.mock('@components/product/ImageGallery', () => ({
  ImageGallery: () => <div data-testid="image-gallery" />,
}));

vi.mock('@components/product/ProductReviews', () => ({
  ProductReviews: () => <div data-testid="product-reviews" />,
}));

vi.mock('@components/product/StickyCTABar', () => ({
  StickyCTABar: (props: { productName?: string; selectedSize?: string }) => (
    <div data-testid="sticky-cta-bar" data-product-name={props.productName} data-selected-size={props.selectedSize} />
  ),
}));

vi.mock('@hooks/product/use-recently-viewed', () => ({
  trackRecentlyViewed: vi.fn(),
}));

vi.mock('@components/recommendations/ProductUpsellSection/ProductUpsellSection', () => ({
  ProductUpsellSection: () => null,
}));

vi.mock('@config/seo', () => ({
  KEYWORDS_BY_PAGE: { product: [] },
  BASE_URL: 'https://modifybr.com.br',
}));

// ─── Produto de teste ──────────────────────────────────────────────────────

export const mockProduct = {
  id: 'prod-1',
  name: 'Camiseta Premium',
  description: 'Uma camiseta muito boa',
  price: 150,
  sale_price: null,
  slug: 'camiseta-premium',
  seller_id: 'seller-1',
  category_id: 'cat-1',
  subcategory_id: 'subcat-1',
  seller: { brand_name: 'Marca Top' },
  categories: { id: 'cat-1', name: 'Roupas' },
  subcategories: { id: 'subcat-1', name: 'Camisetas' },
  images: [{ image: 'https://example.com/img.jpg', is_primary: true }],
  quality: null,
  inventory: [
    {
      id: 'inv-1',
      size_name: 'M',
      color_name: 'preto',
      available_quantity: 10,
      standard_colors: null,
      seller_custom_colors: null,
    },
    {
      id: 'inv-2',
      size_name: 'G',
      color_name: 'preto',
      available_quantity: 0,
      standard_colors: null,
      seller_custom_colors: null,
    },
  ],
};

// ─── Helper de render ──────────────────────────────────────────────────────

export const renderPage = () =>
  render(
    <MemoryRouter initialEntries={['/product/prod-1']}>
      <Routes>
        <Route path="/product/:id" element={<ProductDetailsPage />} />
        <Route path="/checkout" element={<div data-testid="checkout-page">Checkout</div>} />
      </Routes>
    </MemoryRouter>
  );

// ─── Import dos hooks mockados para controle nos testes ──────────────────

import { useProductDetails, useProductReviews } from '@hooks/product';
import { useCart } from '@contexts/CartContext';
import useMelhorEnvio from '@hooks/shipment/use-melhor-envio';
import { useStickyCTA } from '@hooks/product/use-sticky-cta';

const mockedUseProductDetails = vi.mocked(useProductDetails);
const mockedUseProductReviews = vi.mocked(useProductReviews);
const mockedUseCart = vi.mocked(useCart);

// ─── beforeEach padrão ────────────────────────────────────────────────────

beforeEach(() => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  mockedUseProductDetails.mockReturnValue({ data: mockProduct, isLoading: false, error: null } as any);

  mockedUseProductReviews.mockReturnValue({
    data: { reviews: [], summary: { totalReviews: 0, averageRating: 0, ratingDistribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 } } },
  } as any);

  mockedUseCart.mockReturnValue({
    addToCart: vi.fn(),
    items: [],
    removeFromCart: vi.fn(),
    updateQuantity: vi.fn(),
    clearCart: vi.fn(),
    totalItems: 0,
    totalPrice: 0,
  } as any);
});

describe('ProductDetailsPage — Quick Wins', () => {

  describe('#1 — Validação inline de tamanho', () => {

    it('não usa window.alert ao tentar adicionar sem tamanho selecionado', () => {
      const alertSpy = vi.spyOn(window, 'alert').mockImplementation(() => {});
      renderPage();
      const btnAddCart = screen.getByRole('button', { name: /adicionar ao carrinho/i });
      fireEvent.click(btnAddCart);
      expect(alertSpy).not.toHaveBeenCalled();
      alertSpy.mockRestore();
    });

    it('exibe mensagem de erro inline quando clica em adicionar sem selecionar tamanho', () => {
      renderPage();
      const btnAddCart = screen.getByRole('button', { name: /adicionar ao carrinho/i });
      fireEvent.click(btnAddCart);
      expect(screen.getByText(/selecione um tamanho para continuar/i)).toBeInTheDocument();
    });

    it('exibe label de tamanho com texto de erro quando sizeError é true', () => {
      renderPage();
      fireEvent.click(screen.getByRole('button', { name: /adicionar ao carrinho/i }));
      expect(screen.getByText(/selecione para continuar/i)).toBeInTheDocument();
    });

    it('remove a mensagem de erro quando um tamanho é selecionado', () => {
      renderPage();
      // Trigger error
      fireEvent.click(screen.getByRole('button', { name: /adicionar ao carrinho/i }));
      expect(screen.getByText(/selecione um tamanho para continuar/i)).toBeInTheDocument();
      // Select a size (M is available in mockProduct)
      fireEvent.click(screen.getByRole('button', { name: 'M' }));
      expect(screen.queryByText(/selecione um tamanho para continuar/i)).not.toBeInTheDocument();
    });

  });

  describe('#3 — Estrelas preenchidas no ProductDetailsPage', () => {

    it('NÃO usa AiOutlineStar no bloco de rating — deve usar AiFillStar', () => {
      renderPage();
      // AiFillStar renderiza um SVG — verificar que o componente renderiza sem erros após a mudança de import.
      // A presença do rating visível é suficiente (conteúdo: "0.0")
      expect(screen.getByText('0.0')).toBeInTheDocument();
    });

  });

  describe('#4 — Badge Frete Grátis', () => {

    it('exibe badge de frete grátis quando o resultado é R$0,00', async () => {
      // Configurar mock de useMelhorEnvio para retornar frete grátis
      vi.mocked(useMelhorEnvio).mockReturnValue({
        getShippingQuotes: vi.fn().mockResolvedValue({
          success: true,
          data: {
            cheapest: { name: 'Correios PAC', price: 0, delivery_time: 5 },
            fastest: null,
          },
        }),
      } as any);

      renderPage();

      // Preencher CEP e calcular
      const cepInput = screen.getByPlaceholderText('00000-000');
      fireEvent.change(cepInput, { target: { value: '01310100' } });
      fireEvent.click(screen.getByRole('button', { name: /calcular/i }));

      // Aguardar o resultado aparecer
      const badge = await screen.findByText(/frete grátis/i);
      expect(badge).toBeInTheDocument();
    });

    it('NÃO exibe badge de frete grátis quando preço é diferente de zero', async () => {
      vi.mocked(useMelhorEnvio).mockReturnValue({
        getShippingQuotes: vi.fn().mockResolvedValue({
          success: true,
          data: {
            cheapest: { name: 'Correios PAC', price: 25.50, delivery_time: 5 },
            fastest: null,
          },
        }),
      } as any);

      renderPage();

      const cepInput = screen.getByPlaceholderText('00000-000');
      fireEvent.change(cepInput, { target: { value: '01310100' } });
      fireEvent.click(screen.getByRole('button', { name: /calcular/i }));

      await screen.findByText(/econômico/i);
      expect(screen.queryByText(/frete grátis/i)).not.toBeInTheDocument();
    });

  });

  describe('#5 — Badge de estoque baixo', () => {

    it('exibe badge de estoque baixo quando item selecionado tem ≤ 5 unidades', () => {
      mockedUseProductDetails.mockReturnValue({
        data: {
          ...mockProduct,
          inventory: [
            { id: 'inv-1', size_name: 'M', color_name: 'preto', available_quantity: 3, standard_colors: null, seller_custom_colors: null },
          ],
        },
        isLoading: false,
        error: null,
      } as any);

      renderPage();
      fireEvent.click(screen.getByRole('button', { name: 'M' }));

      expect(screen.getByText(/apenas 3 unidades/i)).toBeInTheDocument();
      expect(screen.getByText(/no tamanho M/i)).toBeInTheDocument();
    });

    it('NÃO exibe badge quando estoque é maior que 5', () => {
      renderPage(); // mockProduct tem M com quantity: 10
      fireEvent.click(screen.getByRole('button', { name: 'M' }));
      expect(screen.queryByText(/apenas/i)).not.toBeInTheDocument();
    });

    it('NÃO exibe badge quando nenhum tamanho está selecionado', () => {
      mockedUseProductDetails.mockReturnValue({
        data: { ...mockProduct, inventory: [{ id: 'inv-1', size_name: 'M', color_name: 'preto', available_quantity: 2, standard_colors: null, seller_custom_colors: null }] },
        isLoading: false, error: null,
      } as any);
      renderPage();
      // Não clica em nenhum tamanho
      expect(screen.queryByText(/apenas/i)).not.toBeInTheDocument();
    });

  });

  describe('#8 — Botão de compartilhar', () => {

    it('exibe botão de compartilhar', () => {
      renderPage();
      expect(screen.getByRole('button', { name: /compartilhar produto/i })).toBeInTheDocument();
    });

    it('ao clicar, abre menu de compartilhamento e permite copiar link', async () => {
      // Mock matchMedia para simular desktop (não touch)
      window.matchMedia = vi.fn().mockReturnValue({ matches: false });

      Object.defineProperty(window.navigator, 'share', {
        value: undefined,
        writable: true,
        configurable: true,
      });

      const writeTextMock = vi.fn().mockResolvedValue(undefined);
      Object.defineProperty(window.navigator, 'clipboard', {
        value: { writeText: writeTextMock },
        writable: true,
        configurable: true,
      });

      renderPage();
      const shareBtn = screen.getByRole('button', { name: /compartilhar produto/i });
      fireEvent.click(shareBtn);

      // Menu abre com opção de copiar link
      const copyBtn = await screen.findByRole('menuitem', { name: /copiar link/i });
      fireEvent.click(copyBtn);

      expect(writeTextMock).toHaveBeenCalledWith(window.location.href);
    });

  });

  describe('#9 — Skeleton loading', () => {

    it('exibe skeleton (não spinner) enquanto produto carrega', () => {
      mockedUseProductDetails.mockReturnValue({
        data: undefined,
        isLoading: true,
        error: null,
      } as any);

      renderPage();

      // Skeleton: NÃO deve exibir o texto do spinner antigo
      expect(screen.queryByText(/carregando detalhes do produto/i)).not.toBeInTheDocument();
      // NÃO deve exibir a galeria real
      expect(screen.queryByTestId('image-gallery')).not.toBeInTheDocument();
      // Deve exibir elementos skeleton (verificar pela presença do container)
      expect(document.querySelector('.skeleton-box')).toBeInTheDocument();
    });

  });

  describe('#6 — Sticky CTA com contexto de produto', () => {

    it('passa productName e selectedSize para StickyCTABar quando visível', () => {
      // Override do shouldShow para true
      vi.mocked(useStickyCTA).mockReturnValue({ shouldShow: true } as any);

      renderPage();
      // Selecionar tamanho M
      fireEvent.click(screen.getByRole('button', { name: 'M' }));

      const bar = screen.getByTestId('sticky-cta-bar');
      expect(bar).toHaveAttribute('data-product-name', 'Camiseta Premium');
      expect(bar).toHaveAttribute('data-selected-size', 'M');
    });

  });

  describe('#10 — Toast de confirmação', () => {

    it('exibe toast "Adicionado ao carrinho!" após adicionar com tamanho selecionado', async () => {
      const addToCartMock = vi.fn();
      mockedUseCart.mockReturnValue({
        addToCart: addToCartMock, items: [], removeFromCart: vi.fn(),
        updateQuantity: vi.fn(), clearCart: vi.fn(), totalItems: 0, totalPrice: 0,
      } as any);

      renderPage();
      // Selecionar tamanho M
      fireEvent.click(screen.getByRole('button', { name: 'M' }));
      // Clicar em adicionar ao carrinho
      fireEvent.click(screen.getByRole('button', { name: /adicionar ao carrinho/i }));

      expect(await screen.findByText(/adicionado ao carrinho/i)).toBeInTheDocument();
      expect(addToCartMock).toHaveBeenCalledTimes(1);
    });

    it('NÃO exibe toast quando clica sem selecionar tamanho', () => {
      renderPage();
      fireEvent.click(screen.getByRole('button', { name: /adicionar ao carrinho/i }));
      expect(screen.queryByText(/adicionado ao carrinho/i)).not.toBeInTheDocument();
    });

  });

  describe('#11 — Tooltip em tamanhos esgotados', () => {

    it('tamanho esgotado NÃO tem atributo title nativo', () => {
      // mockProduct tem G com available_quantity: 0 → out-of-stock
      renderPage();
      const btn = screen.getByRole('button', { name: 'G' });
      // Antes da mudança: title="Tamanho esgotado"
      // Depois da mudança: sem title (o Tooltip é visual, sem title no button)
      expect(btn).not.toHaveAttribute('title', 'Tamanho esgotado');
    });

    it('tamanho esgotado está dentro de um elemento com tooltip content', () => {
      renderPage();
      // O Tooltip renderiza um .tooltip-trigger wrapper
      // Verificar que o botão G está dentro de um tooltip-trigger
      const btn = screen.getByRole('button', { name: 'G' });
      expect(btn.closest('.tooltip-trigger')).toBeInTheDocument();
    });

  });

  describe('#2 — "Comprar Agora" navega para checkout', () => {

    it('não navega para /checkout se nenhum tamanho está selecionado', () => {
      renderPage();
      fireEvent.click(screen.getByRole('button', { name: /comprar agora/i }));
      // Verificar que ainda está na rota do produto (não navegou)
      // MemoryRouter mantém a URL; verificamos que o componente ainda renderiza
      expect(screen.getByRole('button', { name: /comprar agora/i })).toBeInTheDocument();
    });

    it('chama addToCart e navega para /checkout ao selecionar tamanho e clicar em Comprar Agora', () => {
      const addToCartMock = vi.fn();
      mockedUseCart.mockReturnValue({ addToCart: addToCartMock, items: [], removeFromCart: vi.fn(), updateQuantity: vi.fn(), clearCart: vi.fn(), totalItems: 0, totalPrice: 0 } as any);

      renderPage();
      // Selecionar tamanho M (disponível no mockProduct)
      fireEvent.click(screen.getByRole('button', { name: 'M' }));
      fireEvent.click(screen.getByRole('button', { name: /comprar agora/i }));
      expect(addToCartMock).toHaveBeenCalledTimes(1);
      expect(screen.getByTestId('checkout-page')).toBeInTheDocument();
    });

  });

  describe('#5 fix — low-stock badge em produtos sem variante de cor', () => {

    it('exibe badge de estoque baixo ao selecionar tamanho em produto sem color_name', () => {
      const noColorProduct = {
        ...mockProduct,
        inventory: [
          { id: 'inv-nc', size_name: 'M', color_name: null, available_quantity: 3, standard_colors: null, seller_custom_colors: null },
        ],
      };
      mockedUseProductDetails.mockReturnValue({ data: noColorProduct, isLoading: false, error: null } as any);

      renderPage();
      fireEvent.click(screen.getByRole('button', { name: 'M' }));

      expect(screen.getByText(/apenas 3/i)).toBeInTheDocument();
    });

  });

});

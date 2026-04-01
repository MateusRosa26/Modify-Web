import { Route } from 'react-router-dom'
import { lazy, Suspense } from 'react'
import { HomePage } from '@pages/home/HomePage'
import { MarketplacePage } from '@pages/home/MarketplacePage'
import { UserSignupPage } from '@pages/auth/user/SignupPage'
import { UserVerifyEmailPage } from '@pages/auth/user/VerifyEmailPage'
import { LoginPage } from '@pages/auth/login/LoginPage'
import { EmailPreviewPage } from '@pages/dev/EmailPreviewPage'
import { CheckoutPreviewPage } from '@pages/dev/CheckoutPreviewPage'
import { CheckoutLayoutMockup } from '@pages/dev/CheckoutLayoutMockup'
import { MarketplaceLayout } from '@components/layout/MarketplaceLayout'
import { BlogErrorBoundary } from '@components/blog/BlogErrorBoundary'
import { FAQPage } from '@pages/faq/FAQPage'
import { ExchangePolicyPage } from '@pages/legal/ExchangePolicyPage'
import { ContactPage } from '@pages/contact/ContactPage'

const PageFallback = () => <div style={{ padding: '2rem', textAlign: 'center' }}>Carregando...</div>

// Lazy load das páginas do marketplace (reduz bundle inicial)
const ProductDetailsPage = lazy(() =>
  import('@pages/product/ProductDetailsPage').then(m => ({ default: m.ProductDetailsPage }))
)
const ExploreProductsPage = lazy(() =>
  import('@pages/product/ExploreProductsPage').then(m => ({ default: m.ExploreProductsPage }))
)
const ExploreStoresPage = lazy(() =>
  import('@pages/store/ExploreStoresPage').then(m => ({ default: m.ExploreStoresPage }))
)
const StorePage = lazy(() =>
  import('@pages/store/StorePage').then(m => ({ default: m.StorePage }))
)
const SearchPage = lazy(() => import('@pages/search/SearchPage'))

// Lazy load das páginas do blog
const BlogListPage = lazy(() =>
  import('@pages/blog/BlogListPage').then(m => ({ default: m.BlogListPage }))
)
const BlogPostPage = lazy(() =>
  import('@pages/blog/BlogPostPage').then(m => ({ default: m.BlogPostPage }))
)
const PixPaymentPage = lazy(() =>
  import('@pages/checkout/PixPaymentPage').then(m => ({ default: m.PixPaymentPage }))
)
const AffiliateLandingPage = lazy(() =>
  import('@pages/public/AffiliateLandingPage').then(m => ({ default: m.AffiliateLandingPage }))
)

/**
 * Rotas públicas - acessíveis sem autenticação
 */
export const PublicRoutes = () => {
  return (
    <>
      {/* Home - agora é o Marketplace */}
      <Route path="/" element={<MarketplacePage />} />

      {/* Sobre - página institucional */}
      <Route path="/sobre" element={<HomePage />} />

      {/* Marketplace - mantido para compatibilidade */}
      <Route path="/marketplace" element={<MarketplacePage />} />

      {/* Product Details */}
      <Route path="/product/:id" element={<Suspense fallback={<PageFallback />}><ProductDetailsPage /></Suspense>} />

      {/* Explore Products */}
      <Route path="/explore/products" element={<Suspense fallback={<PageFallback />}><ExploreProductsPage /></Suspense>} />
      <Route path="/explore/products/trending" element={<Suspense fallback={<PageFallback />}><ExploreProductsPage /></Suspense>} />
      <Route path="/explore/products/new" element={<Suspense fallback={<PageFallback />}><ExploreProductsPage /></Suspense>} />
      <Route path="/explore/products/promotions" element={<Suspense fallback={<PageFallback />}><ExploreProductsPage /></Suspense>} />

      {/* Explore Stores */}
      <Route path="/explore/stores" element={<Suspense fallback={<PageFallback />}><ExploreStoresPage /></Suspense>} />

      {/* Store Page */}
      <Route path="/store/:id" element={<Suspense fallback={<PageFallback />}><StorePage /></Suspense>} />

      {/* User Routes */}
      <Route path="/user/signup" element={<UserSignupPage />} />
      <Route path="/user/verify-email" element={<UserVerifyEmailPage />} />
      <Route path="/login" element={<LoginPage />} />

      {/* Dev: preview de templates de email (só em desenvolvimento) */}
      <Route path="/dev/email-preview" element={<EmailPreviewPage />} />
      <Route path="/dev/checkout-preview" element={<CheckoutPreviewPage />} />
      <Route path="/dev/checkout-mockup" element={<CheckoutLayoutMockup />} />
    </>
  )
}

// Exporta os elementos das rotas para uso direto
export const publicRoutes = (
  <>
    {/* Rotas com MarketplaceLayout (Header + Navigation persistente) */}
    <Route element={<MarketplaceLayout />}>
      <Route path="/" element={<MarketplacePage />} />
      <Route path="/marketplace" element={<MarketplacePage />} />
      <Route path="/product/:id" element={<Suspense fallback={<PageFallback />}><ProductDetailsPage /></Suspense>} />
      <Route path="/explore/products" element={<Suspense fallback={<PageFallback />}><ExploreProductsPage /></Suspense>} />
      <Route path="/explore/products/trending" element={<Suspense fallback={<PageFallback />}><ExploreProductsPage /></Suspense>} />
      <Route path="/explore/products/new" element={<Suspense fallback={<PageFallback />}><ExploreProductsPage /></Suspense>} />
      <Route path="/explore/products/promotions" element={<Suspense fallback={<PageFallback />}><ExploreProductsPage /></Suspense>} />
      <Route path="/explore/stores" element={<Suspense fallback={<PageFallback />}><ExploreStoresPage /></Suspense>} />
      <Route path="/store/:id" element={<Suspense fallback={<PageFallback />}><StorePage /></Suspense>} />
      <Route path="/search" element={<Suspense fallback={<PageFallback />}><SearchPage /></Suspense>} />
      <Route path="/blog" element={<BlogErrorBoundary><Suspense fallback={<PageFallback />}><BlogListPage /></Suspense></BlogErrorBoundary>} />
      <Route path="/blog/:slug" element={<BlogErrorBoundary><Suspense fallback={<PageFallback />}><BlogPostPage /></Suspense></BlogErrorBoundary>} />
      <Route path="/faq" element={<FAQPage />} />
      <Route path="/politica-de-trocas" element={<ExchangePolicyPage />} />
      <Route path="/contato" element={<ContactPage />} />
      <Route path="/afiliados" element={<Suspense fallback={<PageFallback />}><AffiliateLandingPage /></Suspense>} />
    </Route>

    {/* Rotas sem MarketplaceLayout */}
    <Route path="/sobre" element={<HomePage />} />
    <Route path="/user/signup" element={<UserSignupPage />} />
    <Route path="/user/verify-email" element={<UserVerifyEmailPage />} />
    <Route path="/login" element={<LoginPage />} />
    <Route path="/dev/email-preview" element={<EmailPreviewPage />} />
    <Route path="/dev/checkout-preview" element={<CheckoutPreviewPage />} />
      <Route path="/dev/checkout-mockup" element={<CheckoutLayoutMockup />} />
    <Route path="/pedido/:orderId/pix" element={<Suspense fallback={<PageFallback />}><PixPaymentPage /></Suspense>} />
  </>
)

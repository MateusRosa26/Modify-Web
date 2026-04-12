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

// Exporta os elementos das rotas para uso direto
export const publicRoutes = (
  <>
    {/* Rotas com MarketplaceLayout (Header + Navigation persistente) */}
    <Route element={<MarketplaceLayout />}>
      {/* 1. Rotas estáticas primeiro */}
      <Route path="/" element={<MarketplacePage />} />
      <Route path="/blog" element={<BlogErrorBoundary><Suspense fallback={<PageFallback />}><BlogListPage /></Suspense></BlogErrorBoundary>} />
      <Route path="/blog/:slug" element={<BlogErrorBoundary><Suspense fallback={<PageFallback />}><BlogPostPage /></Suspense></BlogErrorBoundary>} />
      <Route path="/faq" element={<FAQPage />} />
      <Route path="/politica-de-trocas" element={<ExchangePolicyPage />} />
      <Route path="/contato" element={<ContactPage />} />
      <Route path="/busca" element={<Suspense fallback={<PageFallback />}><SearchPage /></Suspense>} />
      <Route path="/novidades" element={<Suspense fallback={<PageFallback />}><ExploreProductsPage /></Suspense>} />
      <Route path="/tendencias" element={<Suspense fallback={<PageFallback />}><ExploreProductsPage /></Suspense>} />
      <Route path="/promocoes" element={<Suspense fallback={<PageFallback />}><ExploreProductsPage /></Suspense>} />
      <Route path="/afiliados" element={<Suspense fallback={<PageFallback />}><AffiliateLandingPage /></Suspense>} />

      {/* 2. Rotas de lojas */}
      <Route path="/lojas" element={<Suspense fallback={<PageFallback />}><ExploreStoresPage /></Suspense>} />
      <Route path="/lojas/:style" element={<Suspense fallback={<PageFallback />}><ExploreStoresPage /></Suspense>} />
      <Route path="/loja/:slug" element={<Suspense fallback={<PageFallback />}><StorePage /></Suspense>} />
      <Route path="/loja/:slug/:category" element={<Suspense fallback={<PageFallback />}><StorePage /></Suspense>} />
      <Route path="/loja/:slug/:category/:subcategory" element={<Suspense fallback={<PageFallback />}><StorePage /></Suspense>} />

      {/* 3. Rotas dinâmicas de catálogo por último */}
      <Route path="/:gender" element={<Suspense fallback={<PageFallback />}><ExploreProductsPage /></Suspense>} />
      <Route path="/:gender/:category" element={<Suspense fallback={<PageFallback />}><ExploreProductsPage /></Suspense>} />
      <Route path="/:gender/:category/:subcategory" element={<Suspense fallback={<PageFallback />}><ExploreProductsPage /></Suspense>} />
      <Route path="/:gender/:category/:subcategory/:productSlug" element={<Suspense fallback={<PageFallback />}><ProductDetailsPage /></Suspense>} />
    </Route>

    {/* Rotas sem MarketplaceLayout */}
    <Route path="/sobre" element={<HomePage />} />

    {/* Auth */}
    <Route path="/entrar" element={<LoginPage />} />
    <Route path="/cadastro" element={<UserSignupPage />} />
    <Route path="/cadastro/verificar-email" element={<UserVerifyEmailPage />} />

    {/* Pagamento */}
    <Route path="/pedido/:orderId/pix" element={<Suspense fallback={<PageFallback />}><PixPaymentPage /></Suspense>} />

    {/* Dev: preview de templates de email (só em desenvolvimento) */}
    <Route path="/dev/email-preview" element={<EmailPreviewPage />} />
    <Route path="/dev/checkout-preview" element={<CheckoutPreviewPage />} />
    <Route path="/dev/checkout-mockup" element={<CheckoutLayoutMockup />} />
  </>
)

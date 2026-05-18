import { Route } from 'react-router-dom'
import { lazy } from 'react'
import { MarketplacePage } from '@pages/home/MarketplacePage'
import { MarketplaceLayout } from '@components/layout/MarketplaceLayout'

// BlogErrorBoundary lazy-loaded para evitar que o CSS do chunk blog
// seja render-blocking na home page
const BlogErrorBoundary = lazy(() =>
  import('@components/blog/BlogErrorBoundary').then(m => ({ default: m.BlogErrorBoundary }))
)

// MarketplacePage permanece eager (rota inicial / LCP).
// Todo o restante é lazy para reduzir o bundle inicial.
// O <Suspense> fallback é fornecido no topo em routes/index.tsx.

// Auth pages
const LoginPage = lazy(() =>
  import('@pages/auth/login/LoginPage').then(m => ({ default: m.LoginPage }))
)
const UserSignupPage = lazy(() =>
  import('@pages/auth/user/SignupPage').then(m => ({ default: m.UserSignupPage }))
)
const UserVerifyEmailPage = lazy(() =>
  import('@pages/auth/user/VerifyEmailPage').then(m => ({ default: m.UserVerifyEmailPage }))
)
const AuthCallbackPage = lazy(() =>
  import('@pages/auth/callback/AuthCallbackPage').then(m => ({ default: m.AuthCallbackPage }))
)
const CompleteProfilePage = lazy(() =>
  import('@pages/auth/complete-profile/CompleteProfilePage').then(m => ({ default: m.CompleteProfilePage }))
)

// Home / institucional
const HomePage = lazy(() =>
  import('@pages/home/HomePage').then(m => ({ default: m.HomePage }))
)
const FAQPage = lazy(() =>
  import('@pages/faq/FAQPage').then(m => ({ default: m.FAQPage }))
)
const ExchangePolicyPage = lazy(() =>
  import('@pages/legal/ExchangePolicyPage').then(m => ({ default: m.ExchangePolicyPage }))
)
const PrivacyPolicyPage = lazy(() =>
  import('@pages/legal/PrivacyPolicyPage').then(m => ({ default: m.PrivacyPolicyPage }))
)
const UserTermsPage = lazy(() =>
  import('@pages/legal/UserTermsPage').then(m => ({ default: m.UserTermsPage }))
)
const SellerTermsPage = lazy(() =>
  import('@pages/legal/SellerTermsPage').then(m => ({ default: m.SellerTermsPage }))
)
const ContactPage = lazy(() =>
  import('@pages/contact/ContactPage').then(m => ({ default: m.ContactPage }))
)

// Dev previews
const EmailPreviewPage = lazy(() =>
  import('@pages/dev/EmailPreviewPage').then(m => ({ default: m.EmailPreviewPage }))
)
const CheckoutPreviewPage = lazy(() =>
  import('@pages/dev/CheckoutPreviewPage').then(m => ({ default: m.CheckoutPreviewPage }))
)
const CheckoutLayoutMockup = lazy(() =>
  import('@pages/dev/CheckoutLayoutMockup').then(m => ({ default: m.CheckoutLayoutMockup }))
)

// Lazy load das páginas do marketplace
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
const CampaignPage = lazy(() =>
  import('@pages/campaign/CampaignPage').then(m => ({ default: m.CampaignPage }))
)

// Exporta os elementos das rotas para uso direto
export const publicRoutes = (
  <>
    {/* Rotas com MarketplaceLayout (Header + Navigation persistente) */}
    <Route element={<MarketplaceLayout />}>
      {/* 1. Rotas estáticas primeiro */}
      <Route path="/" element={<MarketplacePage />} />
      <Route path="/blog" element={<BlogErrorBoundary><BlogListPage /></BlogErrorBoundary>} />
      <Route path="/blog/:slug" element={<BlogErrorBoundary><BlogPostPage /></BlogErrorBoundary>} />
      <Route path="/faq" element={<FAQPage />} />
      <Route path="/politica-de-trocas" element={<ExchangePolicyPage />} />
      <Route path="/politica-de-privacidade" element={<PrivacyPolicyPage />} />
      <Route path="/termos-de-uso" element={<UserTermsPage />} />
      <Route path="/termos-de-uso-vendedor" element={<SellerTermsPage />} />
      <Route path="/contato" element={<ContactPage />} />
      <Route path="/busca" element={<SearchPage />} />
      <Route path="/novidades" element={<ExploreProductsPage />} />
      <Route path="/tendencias" element={<ExploreProductsPage />} />
      <Route path="/promocoes" element={<ExploreProductsPage />} />
      <Route path="/afiliados" element={<AffiliateLandingPage />} />

      {/* 2. Rotas de lojas */}
      <Route path="/lojas" element={<ExploreStoresPage />} />
      <Route path="/lojas/:style" element={<ExploreStoresPage />} />
      <Route path="/loja/:slug" element={<StorePage />} />
      <Route path="/loja/:slug/:category" element={<StorePage />} />
      <Route path="/loja/:slug/:category/:subcategory" element={<StorePage />} />

      {/* 3. Rotas de campanha (antes das dinâmicas para evitar conflito com /:gender) */}
      <Route path="/campanha/:slug" element={<CampaignPage />} />

      {/* 4. Rotas dinâmicas de catálogo por último */}
      <Route path="/:gender" element={<ExploreProductsPage />} />
      <Route path="/:gender/:category" element={<ExploreProductsPage />} />
      <Route path="/:gender/:category/:subcategory" element={<ExploreProductsPage />} />
      <Route path="/:gender/:category/:subcategory/:productSlug" element={<ProductDetailsPage />} />
    </Route>

    {/* Rotas sem MarketplaceLayout */}
    <Route path="/sobre" element={<HomePage />} />

    {/* Auth */}
    <Route path="/entrar" element={<LoginPage />} />
    <Route path="/cadastro" element={<UserSignupPage />} />
    <Route path="/cadastro/verificar-email" element={<UserVerifyEmailPage />} />
    <Route path="/auth/callback" element={<AuthCallbackPage />} />
    <Route path="/completar-perfil" element={<CompleteProfilePage />} />

    {/* Pagamento */}
    <Route path="/pedido/:orderId/pix" element={<PixPaymentPage />} />

    {/* Dev: preview de templates de email (só em desenvolvimento) */}
    <Route path="/dev/email-preview" element={<EmailPreviewPage />} />
    <Route path="/dev/checkout-preview" element={<CheckoutPreviewPage />} />
    <Route path="/dev/checkout-mockup" element={<CheckoutLayoutMockup />} />
  </>
)

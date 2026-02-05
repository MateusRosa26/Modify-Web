import { Route } from 'react-router-dom'
import { lazy, Suspense } from 'react'
import { HomePage } from '@pages/home/HomePage'
import { MarketplacePage } from '@pages/home/MarketplacePage'
import { ProductDetailsPage } from '@pages/product/ProductDetailsPage'
import { ExploreProductsPage } from '@pages/product/ExploreProductsPage'
import { ExploreStoresPage } from '@pages/store/ExploreStoresPage'
import { StorePage } from '@pages/store/StorePage'
import { UserSignupPage } from '@pages/auth/user/SignupPage'
import { UserVerifyEmailPage } from '@pages/auth/user/VerifyEmailPage'
import { LoginPage } from '@pages/auth/login/LoginPage'
import { MarketplaceLayout } from '@components/layout/MarketplaceLayout'
import { BlogErrorBoundary } from '@components/blog/BlogErrorBoundary'

// Lazy load das páginas do blog
// Nota: Requer dependências instaladas: npm install gray-matter marked dompurify
const BlogListPage = lazy(() => 
  import('@pages/blog/BlogListPage')
    .then(module => ({ default: module.BlogListPage }))
)
const BlogPostPage = lazy(() => 
  import('@pages/blog/BlogPostPage')
    .then(module => ({ default: module.BlogPostPage }))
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
      <Route path="/product/:id" element={<ProductDetailsPage />} />

      {/* Explore Products */}
      <Route path="/explore/products" element={<ExploreProductsPage />} />
      <Route path="/explore/products/trending" element={<ExploreProductsPage />} />
      <Route path="/explore/products/new" element={<ExploreProductsPage />} />
      <Route path="/explore/products/promotions" element={<ExploreProductsPage />} />

      {/* Explore Stores */}
      <Route path="/explore/stores" element={<ExploreStoresPage />} />

      {/* Store Page */}
      <Route path="/store/:id" element={<StorePage />} />
      
      {/* User Routes */}
      <Route path="/user/signup" element={<UserSignupPage />} />
      <Route path="/user/verify-email" element={<UserVerifyEmailPage />} />
      <Route path="/login" element={<LoginPage />} />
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
      <Route path="/product/:id" element={<ProductDetailsPage />} />
      <Route path="/explore/products" element={<ExploreProductsPage />} />
      <Route path="/explore/products/trending" element={<ExploreProductsPage />} />
      <Route path="/explore/products/new" element={<ExploreProductsPage />} />
      <Route path="/explore/products/promotions" element={<ExploreProductsPage />} />
      <Route path="/explore/stores" element={<ExploreStoresPage />} />
      <Route path="/store/:id" element={<StorePage />} />
      {/* Blog Routes */}
      <Route 
        path="/blog" 
        element={
          <BlogErrorBoundary>
            <Suspense fallback={<div style={{ padding: '2rem', textAlign: 'center' }}>Carregando...</div>}>
              <BlogListPage />
            </Suspense>
          </BlogErrorBoundary>
        } 
      />
      <Route 
        path="/blog/:slug" 
        element={
          <BlogErrorBoundary>
            <Suspense fallback={<div style={{ padding: '2rem', textAlign: 'center' }}>Carregando...</div>}>
              <BlogPostPage />
            </Suspense>
          </BlogErrorBoundary>
        } 
      />
    </Route>
    
    {/* Rotas sem MarketplaceLayout */}
    <Route path="/sobre" element={<HomePage />} />
    <Route path="/user/signup" element={<UserSignupPage />} />
    <Route path="/user/verify-email" element={<UserVerifyEmailPage />} />
    <Route path="/login" element={<LoginPage />} />
  </>
)


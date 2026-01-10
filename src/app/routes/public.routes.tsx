import { Route } from 'react-router-dom'
import { HomePage } from '@pages/home/HomePage'
import { MarketplacePage } from '@pages/home/MarketplacePage'
import { ProductDetailsPage } from '@pages/product/ProductDetailsPage'
import { ExploreProductsPage } from '@pages/product/ExploreProductsPage'
import { ExploreStoresPage } from '@pages/store/ExploreStoresPage'
import { StorePage } from '@pages/store/StorePage'
import { UserSignupPage } from '@pages/auth/user/SignupPage'
import { LoginPage } from '@pages/auth/login/LoginPage'
import WishlistPage from '@pages/user/WishlistPage'

/**
 * Rotas públicas - acessíveis sem autenticação
 */
export const PublicRoutes = () => {
  return (
    <>
      {/* Home */}
      <Route path="/" element={<HomePage />} />
      
      {/* Marketplace */}
      <Route path="/marketplace" element={<MarketplacePage />} />
      
      {/* Product Details */}
      <Route path="/product/:id" element={<ProductDetailsPage />} />

      {/* Explore Products */}
      <Route path="/explore/products" element={<ExploreProductsPage />} />

      {/* Explore Stores */}
      <Route path="/explore/stores" element={<ExploreStoresPage />} />

      {/* Store Page */}
      <Route path="/store/:id" element={<StorePage />} />

      {/* Wishlist */}
      <Route path="/wishlist" element={<WishlistPage />} />
      
      {/* User Routes */}
      <Route path="/user/signup" element={<UserSignupPage />} />
      <Route path="/login" element={<LoginPage />} />
    </>
  )
}

// Exporta os elementos das rotas para uso direto
export const publicRoutes = (
  <>
    <Route path="/" element={<HomePage />} />
    <Route path="/marketplace" element={<MarketplacePage />} />
    <Route path="/product/:id" element={<ProductDetailsPage />} />
    <Route path="/explore/products" element={<ExploreProductsPage />} />
    <Route path="/explore/stores" element={<ExploreStoresPage />} />
    <Route path="/store/:id" element={<StorePage />} />
    <Route path="/wishlist" element={<WishlistPage />} />
    <Route path="/user/signup" element={<UserSignupPage />} />
    <Route path="/login" element={<LoginPage />} />
  </>
)


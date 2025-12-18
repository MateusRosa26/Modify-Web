import { Route } from 'react-router-dom'
import { HomePage } from '@pages/home/HomePage'
import { MarketplacePage } from '@pages/home/MarketplacePage'
import { ProductDetailsPage } from '@pages/product/ProductDetailsPage'
import { UserSignupPage } from '@pages/auth/user/SignupPage'
import { LoginPage } from '@pages/auth/login/LoginPage'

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
    <Route path="/user/signup" element={<UserSignupPage />} />
    <Route path="/login" element={<LoginPage />} />
  </>
)


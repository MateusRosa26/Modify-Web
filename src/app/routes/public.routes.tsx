import { Route } from 'react-router-dom'
import { HomePage } from '@pages/home/HomePage'
import { MarketplacePage } from '@pages/home/MarketplacePage'
import { UserSignupPage } from '@pages/auth/user/SignupPage'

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
      
      {/* User Routes */}
      <Route path="/user/signup" element={<UserSignupPage />} />
    </>
  )
}

// Exporta os elementos das rotas para uso direto
export const publicRoutes = (
  <>
    <Route path="/" element={<HomePage />} />
    <Route path="/marketplace" element={<MarketplacePage />} />
    <Route path="/user/signup" element={<UserSignupPage />} />
  </>
)


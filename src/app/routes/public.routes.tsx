import { Route } from 'react-router-dom'
import { HomePage } from '@pages/home/HomePage'
import { UserSignupPage } from '@pages/auth/user/SignupPage'

/**
 * Rotas públicas - acessíveis sem autenticação
 */
export const PublicRoutes = () => {
  return (
    <>
      {/* Home */}
      <Route path="/" element={<HomePage />} />
      
      {/* User Routes */}
      <Route path="/user/signup" element={<UserSignupPage />} />
    </>
  )
}

// Exporta os elementos das rotas para uso direto
export const publicRoutes = (
  <>
    <Route path="/" element={<HomePage />} />
    <Route path="/user/signup" element={<UserSignupPage />} />
  </>
)


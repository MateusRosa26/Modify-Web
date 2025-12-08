import { Route } from 'react-router-dom'
import SellerSignUp from '@pages/auth/seller/signup/SignupPage'
import MercadoPagoCallback from '@pages/auth/seller/signup-callback/SignupCallbackPage'
import VerifyEmail from '@pages/auth/seller/verify-email/VerifyEmailPage'

/**
 * Rotas de autenticação - fluxo de signup do seller
 */
export const AuthRoutes = () => {
  return (
    <>
      {/* Seller Routes - Public (signup flow) */}
      <Route path="/seller/signup" element={<SellerSignUp />} />
      <Route path="/seller/signup/callback" element={<MercadoPagoCallback />} />
      <Route path="/seller/verify-email" element={<VerifyEmail />} />
    </>
  )
}

// Exporta os elementos das rotas para uso direto
export const authRoutes = (
  <>
    <Route path="/seller/signup" element={<SellerSignUp />} />
    <Route path="/seller/signup/callback" element={<MercadoPagoCallback />} />
    <Route path="/seller/verify-email" element={<VerifyEmail />} />
  </>
)


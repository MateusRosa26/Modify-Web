import { lazy } from 'react'
import { Route } from 'react-router-dom'

// Lazy load do fluxo de signup do seller — nunca carregado na home.
// <Suspense> fallback provido no topo em routes/index.tsx.
const SellerSignUp = lazy(() => import('@pages/auth/seller/signup/SignupPage'))
const SellerSignUpV2 = lazy(() => import('@pages/auth/seller/signup-v2/SignupV2Page'))
const MercadoPagoCallback = lazy(
  () => import('@pages/auth/seller/signup-callback/SignupCallbackPage')
)
const VerifyEmail = lazy(() => import('@pages/auth/seller/verify-email/VerifyEmailPage'))

/**
 * Rotas de autenticação - fluxo de signup do seller
 */
export const AuthRoutes = () => {
  return (
    <>
      {/* Seller Routes - Public (signup flow) */}
      <Route path="/vender" element={<SellerSignUp />} />
      <Route path="/seller/signup-v2" element={<SellerSignUpV2 />} />
      <Route path="/vender/callback" element={<MercadoPagoCallback />} />
      <Route path="/vender/verificar-email" element={<VerifyEmail />} />
    </>
  )
}

// Exporta os elementos das rotas para uso direto
export const authRoutes = (
  <>
    <Route path="/vender" element={<SellerSignUp />} />
    <Route path="/seller/signup-v2" element={<SellerSignUpV2 />} />
    <Route path="/vender/callback" element={<MercadoPagoCallback />} />
    <Route path="/vender/verificar-email" element={<VerifyEmail />} />
  </>
)

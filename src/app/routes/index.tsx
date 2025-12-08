import { Routes } from 'react-router-dom'
import { PublicRoutes } from './public.routes'
import { AuthRoutes } from './auth.routes'
import { SellerRoutes } from './seller.routes'

/**
 * Rotas principais da aplicação
 * Combina todas as rotas organizadas por domínio
 */
export const AppRoutes = () => {
  return (
    <Routes>
      <PublicRoutes />
      <AuthRoutes />
      <SellerRoutes />
    </Routes>
  )
}


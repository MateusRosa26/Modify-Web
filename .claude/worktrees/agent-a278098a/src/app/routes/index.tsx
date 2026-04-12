import { Routes } from 'react-router-dom'
import { publicRoutes } from './public.routes'
import { authRoutes } from './auth.routes'
import { sellerRoutes } from './seller.routes'
import { userRoutes } from './user.routes'
import { adminRoutes } from './admin.routes'

/**
 * Rotas principais da aplicação
 * Combina todas as rotas organizadas por domínio
 */
export const AppRoutes = () => {
  return (
    <Routes>
      {publicRoutes}
      {authRoutes}
      {adminRoutes}
      {sellerRoutes}
      {userRoutes}
    </Routes>
  )
}


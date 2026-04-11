import { Suspense } from 'react'
import { Routes } from 'react-router-dom'
import { publicRoutes } from './public.routes'
import { authRoutes } from './auth.routes'
import { sellerRoutes } from './seller.routes'
import { userRoutes } from './user.routes'
import { adminRoutes } from './admin.routes'

/**
 * Fallback global durante carregamento de chunks lazy.
 * Mantém o layout estável enquanto o código é buscado.
 */
const RouteFallback = () => (
  <div style={{ padding: '2rem', textAlign: 'center' }}>Carregando...</div>
)

/**
 * Rotas principais da aplicação
 * Combina todas as rotas organizadas por domínio.
 * Suspense de topo garante fallback para qualquer rota lazy
 * que não tenha seu próprio Suspense local.
 */
export const AppRoutes = () => {
  return (
    <Suspense fallback={<RouteFallback />}>
      <Routes>
        {publicRoutes}
        {authRoutes}
        {adminRoutes}
        {sellerRoutes}
        {userRoutes}
      </Routes>
    </Suspense>
  )
}

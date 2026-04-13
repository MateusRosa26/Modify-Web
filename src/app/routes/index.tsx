import { Suspense, lazy } from 'react'
import { Routes, Route } from 'react-router-dom'
import { publicRoutes } from './public.routes'
import { authRoutes } from './auth.routes'
import { userRoutes } from './user.routes'

/**
 * Lazy-load seller, admin route modules para que seus CSS (SellerLayout,
 * AdminLayout, SellerSidebar etc.) não bloqueiem o carregamento da home.
 *
 * Cada módulo exporta um componente wrapper que renderiza <Route> elements.
 * O React.lazy + Suspense garante que o chunk (JS + CSS) só é baixado
 * quando o usuário de fato navega para essas rotas.
 */
const LazySellerRoutes = lazy(() =>
  import('./seller.routes').then(m => ({ default: m.SellerRoutesComponent }))
)
const LazyAdminRoutes = lazy(() =>
  import('./admin.routes').then(m => ({ default: m.AdminRoutesComponent }))
)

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
 *
 * Seller e admin routes são lazy-loaded para evitar CSS render-blocking
 * (seller-admin.css ~79KB, dashboard.css ~7KB não bloqueiam mais a home).
 */
export const AppRoutes = () => {
  return (
    <Suspense fallback={<RouteFallback />}>
      <Routes>
        {publicRoutes}
        {authRoutes}
        <Route path="/vendedor/*" element={<LazySellerRoutes />} />
        <Route path="/admin/*" element={<LazyAdminRoutes />} />
        {userRoutes}
      </Routes>
    </Suspense>
  )
}

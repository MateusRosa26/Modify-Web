import { Suspense, lazy } from 'react'
import { Routes, Route, useLocation, type Location } from 'react-router-dom'
import { publicRoutes } from './public.routes'
import { authRoutes } from './auth.routes'
import { userRoutes } from './user.routes'
import { ROUTES } from '@constants/routes'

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

const LegalMarkdownModal = lazy(() =>
  import('@components/legal/LegalMarkdownModal').then(m => ({ default: m.LegalMarkdownModal }))
)

/**
 * Fallback global durante carregamento de chunks lazy.
 * Mantém o layout estável enquanto o código é buscado.
 */
const RouteFallback = () => (
  <div style={{ padding: '2rem', textAlign: 'center' }}>Carregando...</div>
)

const OtherRoutes = ({ location }: { location?: Location }) => (
  <Routes location={location}>
    {publicRoutes}
    {authRoutes}
    {userRoutes}
  </Routes>
)

/**
 * Rotas principais da aplicação. Implementa o padrão "modal-with-URL" do
 * React Router: quando um <Link> passa `state={{ backgroundLocation: location }}`,
 * a página de fundo (footer/home/etc.) permanece renderizada e o conteúdo
 * legal é exibido em um modal sobreposto, mantendo a URL real
 * (/politica-de-privacidade, /termos-de-uso, /termos-de-uso-vendedor).
 *
 * Acesso direto a essas URLs (Google, compartilhamento) cai na Route padrão
 * e renderiza a página dedicada full-screen (PrivacyPolicyPage etc.).
 *
 * Seller e admin routes ficam em <Routes> isolados para garantir precedência
 * sobre /:gender/:category/:subcategory no scoring do React Router v7.
 */
export const AppRoutes = () => {
  const location = useLocation()
  const state = location.state as { backgroundLocation?: Location } | null
  const backgroundLocation = state?.backgroundLocation
  const effectiveLocation = backgroundLocation || location

  return (
    <Suspense fallback={<RouteFallback />}>
      <Routes location={effectiveLocation}>
        <Route path="/vendedor/*" element={<LazySellerRoutes />} />
        <Route path="/admin/*" element={<LazyAdminRoutes />} />
        <Route path="/*" element={<OtherRoutes location={effectiveLocation} />} />
      </Routes>

      {backgroundLocation && (
        <Routes>
          <Route
            path={ROUTES.PRIVACY_POLICY}
            element={
              <LegalMarkdownModal
                title="Política de Privacidade"
                description="Saiba como a Modify coleta, usa e protege seus dados pessoais conforme a LGPD."
                canonicalPath={ROUTES.PRIVACY_POLICY}
                markdownUrl="/PoliticadePrivacidade.md"
              />
            }
          />
          <Route
            path={ROUTES.USER_TERMS}
            element={
              <LegalMarkdownModal
                title="Termos de Uso do Consumidor"
                description="Termos de uso aplicáveis aos consumidores do marketplace Modify."
                canonicalPath={ROUTES.USER_TERMS}
                markdownUrl="/termosDeUsoUsuario.md"
              />
            }
          />
          <Route
            path={ROUTES.SELLER_TERMS}
            element={
              <LegalMarkdownModal
                title="Termos de Uso do Vendedor"
                description="Termos de uso aplicáveis aos vendedores do marketplace Modify."
                canonicalPath={ROUTES.SELLER_TERMS}
                markdownUrl="/termosDeUsoVendedor.md"
              />
            }
          />
        </Routes>
      )}
    </Suspense>
  )
}

import { lazy, Suspense } from 'react'
import { Route, Routes } from 'react-router-dom'
import { SellerProtectedRoute } from '@components/routes/SellerProtectedRoute'
import { SellerLayout } from '@components/layout/SellerLayout'

const PageFallback = () => <div style={{ padding: '2rem', textAlign: 'center' }}>Carregando...</div>

// Lazy load de todas as páginas do seller (reduz bundle inicial para não-vendedores)
const SellerDashboard = lazy(() =>
  import('@pages/seller/dashboard/SellerDashboard').then(m => ({ default: m.SellerDashboard }))
)
const OrdersManagement = lazy(() =>
  import('@pages/seller/orders/OrdersManagement').then(m => ({ default: m.OrdersManagement }))
)
const ProductFormSinglePage = lazy(() =>
  import('@pages/seller/products/wizard/ProductFormSinglePage').then(m => ({ default: m.ProductFormSinglePage }))
)
const MyProducts = lazy(() =>
  import('@pages/seller/products/list/MyProducts').then(m => ({ default: m.MyProducts }))
)
const StoreSettings = lazy(() =>
  import('@pages/seller/store/settings/StoreSettings').then(m => ({ default: m.StoreSettings }))
)
const StoreSections = lazy(() =>
  import('@pages/seller/store/sections/StoreSections').then(m => ({ default: m.StoreSections }))
)
const PersonalDataSettings = lazy(() =>
  import('@pages/seller/settings/PersonalDataSettings').then(m => ({ default: m.PersonalDataSettings }))
)
const SellerAnalyticsPro = lazy(() =>
  import('@pages/seller/analytics/SellerAnalyticsPro').then(m => ({ default: m.SellerAnalyticsPro }))
)
const SellerSupport = lazy(() =>
  import('@pages/seller/support/SellerSupport').then(m => ({ default: m.SellerSupport }))
)
const SellerSupportTickets = lazy(() =>
  import('@pages/seller/support/SellerSupportTickets').then(m => ({ default: m.SellerSupportTickets }))
)
const ProductReviews = lazy(() =>
  import('@pages/seller/reviews/ProductReviews').then(m => ({ default: m.ProductReviews }))
)
const InventoryManagement = lazy(() =>
  import('@pages/seller/inventory/InventoryManagement').then(m => ({ default: m.InventoryManagement }))
)
const SellerGuide = lazy(() =>
  import('@pages/seller/guide/SellerGuide').then(m => ({ default: m.SellerGuide }))
)
const SizeTablesManagement = lazy(() =>
  import('@pages/seller/size-tables/SizeTablesManagement').then(m => ({ default: m.SizeTablesManagement }))
)
const CouponsManagement = lazy(() =>
  import('@pages/seller/coupons/CouponsManagement').then(m => ({ default: m.CouponsManagement }))
)
const ShippingSettings = lazy(() =>
  import('@pages/seller/settings/ShippingSettings').then(m => ({ default: m.ShippingSettings }))
)
const IntegrationsPage = lazy(() =>
  import('@pages/seller/settings/IntegrationsPage').then(m => ({ default: m.IntegrationsPage }))
)
const NuvemshopSyncPage = lazy(() =>
  import('@pages/seller/integrations/NuvemshopSyncPage').then(m => ({ default: m.NuvemshopSyncPage }))
)

const sellerRoute = (path: string, Page: React.ComponentType) => (
  <Route
    key={path}
    path={path}
    element={
      <SellerProtectedRoute>
        <SellerLayout>
          <Suspense fallback={<PageFallback />}>
            <Page />
          </Suspense>
        </SellerLayout>
      </SellerProtectedRoute>
    }
  />
)

/**
 * Rotas protegidas do seller - apenas usuários com user_type = 'SELLER'
 */
export const SellerRoutes = () => (
  <>
    {sellerRoute('/vendedor', SellerDashboard)}
    {sellerRoute('/vendedor/pedidos', OrdersManagement)}
    {sellerRoute('/vendedor/produtos', MyProducts)}
    {sellerRoute('/vendedor/produtos/novo', ProductFormSinglePage)}
    {sellerRoute('/vendedor/produtos/editar/:id', ProductFormSinglePage)}
    {sellerRoute('/vendedor/avaliacoes', ProductReviews)}
    {sellerRoute('/vendedor/estoque', InventoryManagement)}
    {sellerRoute('/vendedor/cupons', CouponsManagement)}
    {sellerRoute('/vendedor/configuracoes-da-loja', StoreSettings)}
    {sellerRoute('/vendedor/configuracoes-de-envio', ShippingSettings)}
    {sellerRoute('/vendedor/integracoes', IntegrationsPage)}
    {sellerRoute('/vendedor/integracoes/nuvemshop', NuvemshopSyncPage)}
    {sellerRoute('/vendedor/secoes-da-loja', StoreSections)}
    {sellerRoute('/vendedor/tabelas-de-medidas', SizeTablesManagement)}
    {sellerRoute('/vendedor/dados-pessoais', PersonalDataSettings)}
    {sellerRoute('/vendedor/analises', SellerAnalyticsPro)}
    {sellerRoute('/vendedor/suporte', SellerSupport)}
    {sellerRoute('/vendedor/suporte/tickets', SellerSupportTickets)}
    {sellerRoute('/vendedor/guia', SellerGuide)}
  </>
)

// Exporta os elementos das rotas para uso direto (index.tsx)
// Deve ser React.Fragment — <Routes> não aceita componentes como filhos diretos
export const sellerRoutes = (
  <>
    {sellerRoute('/vendedor', SellerDashboard)}
    {sellerRoute('/vendedor/pedidos', OrdersManagement)}
    {sellerRoute('/vendedor/produtos', MyProducts)}
    {sellerRoute('/vendedor/produtos/novo', ProductFormSinglePage)}
    {sellerRoute('/vendedor/produtos/editar/:id', ProductFormSinglePage)}
    {sellerRoute('/vendedor/avaliacoes', ProductReviews)}
    {sellerRoute('/vendedor/estoque', InventoryManagement)}
    {sellerRoute('/vendedor/cupons', CouponsManagement)}
    {sellerRoute('/vendedor/configuracoes-da-loja', StoreSettings)}
    {sellerRoute('/vendedor/configuracoes-de-envio', ShippingSettings)}
    {sellerRoute('/vendedor/integracoes', IntegrationsPage)}
    {sellerRoute('/vendedor/integracoes/nuvemshop', NuvemshopSyncPage)}
    {sellerRoute('/vendedor/secoes-da-loja', StoreSections)}
    {sellerRoute('/vendedor/tabelas-de-medidas', SizeTablesManagement)}
    {sellerRoute('/vendedor/dados-pessoais', PersonalDataSettings)}
    {sellerRoute('/vendedor/analises', SellerAnalyticsPro)}
    {sellerRoute('/vendedor/suporte', SellerSupport)}
    {sellerRoute('/vendedor/suporte/tickets', SellerSupportTickets)}
    {sellerRoute('/vendedor/guia', SellerGuide)}
  </>
)

/**
 * Componente wrapper para lazy-loading das rotas do seller.
 * Usado pelo React.lazy() em routes/index.tsx para evitar CSS render-blocking.
 * O parent route monta em "/vendedor/*", aqui usamos paths relativos.
 */
const sellerRelativeRoute = (path: string, Page: React.ComponentType) => (
  <Route
    key={path}
    path={path}
    element={
      <SellerProtectedRoute>
        <SellerLayout>
          <Suspense fallback={<PageFallback />}>
            <Page />
          </Suspense>
        </SellerLayout>
      </SellerProtectedRoute>
    }
  />
)

export const SellerRoutesComponent: React.FC = () => (
  <Routes>
    {sellerRelativeRoute('/', SellerDashboard)}
    {sellerRelativeRoute('/pedidos', OrdersManagement)}
    {sellerRelativeRoute('/produtos', MyProducts)}
    {sellerRelativeRoute('/produtos/novo', ProductFormSinglePage)}
    {sellerRelativeRoute('/produtos/editar/:id', ProductFormSinglePage)}
    {sellerRelativeRoute('/avaliacoes', ProductReviews)}
    {sellerRelativeRoute('/estoque', InventoryManagement)}
    {sellerRelativeRoute('/cupons', CouponsManagement)}
    {sellerRelativeRoute('/configuracoes-da-loja', StoreSettings)}
    {sellerRelativeRoute('/configuracoes-de-envio', ShippingSettings)}
    {sellerRelativeRoute('/integracoes', IntegrationsPage)}
    {sellerRelativeRoute('/integracoes/nuvemshop', NuvemshopSyncPage)}
    {sellerRelativeRoute('/secoes-da-loja', StoreSections)}
    {sellerRelativeRoute('/tabelas-de-medidas', SizeTablesManagement)}
    {sellerRelativeRoute('/dados-pessoais', PersonalDataSettings)}
    {sellerRelativeRoute('/analises', SellerAnalyticsPro)}
    {sellerRelativeRoute('/suporte', SellerSupport)}
    {sellerRelativeRoute('/suporte/tickets', SellerSupportTickets)}
    {sellerRelativeRoute('/guia', SellerGuide)}
  </Routes>
)

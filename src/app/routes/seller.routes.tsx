import { lazy, Suspense } from 'react'
import { Route } from 'react-router-dom'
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
    {sellerRoute('/area-do-vendedor', SellerDashboard)}
    {sellerRoute('/seller/orders', OrdersManagement)}
    {sellerRoute('/seller/products', MyProducts)}
    {sellerRoute('/seller/products/new', ProductFormSinglePage)}
    {sellerRoute('/seller/products/edit/:productId', ProductFormSinglePage)}
    {sellerRoute('/seller/reviews', ProductReviews)}
    {sellerRoute('/seller/inventory', InventoryManagement)}
    {sellerRoute('/seller/cupons', CouponsManagement)}
    {sellerRoute('/seller/store-settings', StoreSettings)}
    {sellerRoute('/seller/shipping-settings', ShippingSettings)}
    {sellerRoute('/seller/integrations', IntegrationsPage)}
    {sellerRoute('/seller/store-sections', StoreSections)}
    {sellerRoute('/seller/size-tables', SizeTablesManagement)}
    {sellerRoute('/seller/personal-data', PersonalDataSettings)}
    {sellerRoute('/seller/analytics-pro', SellerAnalyticsPro)}
    {sellerRoute('/seller/support', SellerSupport)}
    {sellerRoute('/seller/support/tickets', SellerSupportTickets)}
    {sellerRoute('/seller/guide', SellerGuide)}
  </>
)

// Exporta os elementos das rotas para uso direto (index.tsx)
// Deve ser React.Fragment — <Routes> não aceita componentes como filhos diretos
export const sellerRoutes = (
  <>
    {sellerRoute('/area-do-vendedor', SellerDashboard)}
    {sellerRoute('/seller/orders', OrdersManagement)}
    {sellerRoute('/seller/products', MyProducts)}
    {sellerRoute('/seller/products/new', ProductFormSinglePage)}
    {sellerRoute('/seller/products/edit/:productId', ProductFormSinglePage)}
    {sellerRoute('/seller/reviews', ProductReviews)}
    {sellerRoute('/seller/inventory', InventoryManagement)}
    {sellerRoute('/seller/cupons', CouponsManagement)}
    {sellerRoute('/seller/store-settings', StoreSettings)}
    {sellerRoute('/seller/shipping-settings', ShippingSettings)}
    {sellerRoute('/seller/integrations', IntegrationsPage)}
    {sellerRoute('/seller/store-sections', StoreSections)}
    {sellerRoute('/seller/size-tables', SizeTablesManagement)}
    {sellerRoute('/seller/personal-data', PersonalDataSettings)}
    {sellerRoute('/seller/analytics-pro', SellerAnalyticsPro)}
    {sellerRoute('/seller/support', SellerSupport)}
    {sellerRoute('/seller/support/tickets', SellerSupportTickets)}
    {sellerRoute('/seller/guide', SellerGuide)}
  </>
)

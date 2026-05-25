import React, { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';
import { AdminProtectedRoute } from '@components/routes/AdminProtectedRoute';
import { AdminLayout } from '@components/layout/AdminLayout';
import { ROUTES } from '@constants/routes';

// Lazy load de todas as páginas admin (só carregam para user_type === 'ADMIN').
// <Suspense> fallback provido no topo em routes/index.tsx.
const AdminDashboard = lazy(() =>
  import('@pages/admin/AdminDashboard').then(m => ({ default: m.AdminDashboard }))
);
const AdminProductsPage = lazy(() =>
  import('@pages/admin/AdminProductsPage').then(m => ({ default: m.AdminProductsPage }))
);
const AdminSalesPage = lazy(() =>
  import('@pages/admin/AdminSalesPage').then(m => ({ default: m.AdminSalesPage }))
);
const AdminSellersPage = lazy(() =>
  import('@pages/admin/AdminSellersPage').then(m => ({ default: m.AdminSellersPage }))
);
const AdminUsersPage = lazy(() =>
  import('@pages/admin/AdminUsersPage').then(m => ({ default: m.AdminUsersPage }))
);
const AdminCouponsPage = lazy(() =>
  import('@pages/admin/AdminCouponsPage').then(m => ({ default: m.AdminCouponsPage }))
);
const AdminAffiliatesPage = lazy(() =>
  import('@pages/admin/AdminAffiliatesPage').then(m => ({ default: m.AdminAffiliatesPage }))
);
const AdminWithdrawalsPage = lazy(() =>
  import('@pages/admin/AdminWithdrawalsPage').then(m => ({ default: m.AdminWithdrawalsPage }))
);
const AdminAffiliateTiersPage = lazy(() =>
  import('@pages/admin/AdminAffiliateTiersPage').then(m => ({ default: m.AdminAffiliateTiersPage }))
);
const AdminCampaignsPage = lazy(() =>
  import('@pages/admin/AdminCampaignsPage').then(m => ({ default: m.AdminCampaignsPage }))
);
const AdminCampaignFormPage = lazy(() =>
  import('@pages/admin/AdminCampaignFormPage').then(m => ({ default: m.AdminCampaignFormPage }))
);
const AdminNotificationsPage = lazy(() =>
  import('@pages/admin/AdminNotificationsPage').then(m => ({ default: m.AdminNotificationsPage }))
);
const AnalyticsLayout = lazy(() =>
  import('@pages/admin/analytics').then(m => ({ default: m.AnalyticsLayout }))
);
const AnalyticsOverviewPage = lazy(() =>
  import('@pages/admin/analytics').then(m => ({ default: m.AnalyticsOverviewPage }))
);
const AnalyticsAcquisitionPage = lazy(() =>
  import('@pages/admin/analytics').then(m => ({ default: m.AcquisitionPage }))
);
const AnalyticsBehaviorPage = lazy(() =>
  import('@pages/admin/analytics').then(m => ({ default: m.BehaviorPage }))
);
const AnalyticsRealtimePage = lazy(() =>
  import('@pages/admin/analytics').then(m => ({ default: m.RealtimePage }))
);
const SessionsExplorerPage = lazy(() =>
  import('@pages/admin/analytics').then(m => ({ default: m.SessionsExplorerPage }))
);
const VisitorsExplorerPage = lazy(() =>
  import('@pages/admin/analytics').then(m => ({ default: m.VisitorsExplorerPage }))
);
const VisitorDetailPage = lazy(() =>
  import('@pages/admin/analytics').then(m => ({ default: m.VisitorDetailPage }))
);
const ProductFormSinglePage = lazy(() =>
  import('@pages/seller/products/wizard/ProductFormSinglePage').then(m => ({ default: m.ProductFormSinglePage }))
);

const PageFallback = () => <div style={{ padding: '2rem', textAlign: 'center' }}>Carregando...</div>;

/**
 * Rotas protegidas do admin - apenas user_type === 'ADMIN'
 */
export const adminRoutes = (
  <>
    <Route
      path={ROUTES.ADMIN}
      element={
        <AdminProtectedRoute>
          <AdminLayout>
            <AdminDashboard />
          </AdminLayout>
        </AdminProtectedRoute>
      }
    />
    <Route
      path={ROUTES.ADMIN_PRODUCTS}
      element={
        <AdminProtectedRoute>
          <AdminLayout>
            <AdminProductsPage />
          </AdminLayout>
        </AdminProtectedRoute>
      }
    />
    <Route
      path="/admin/produtos/editar/:id"
      element={
        <AdminProtectedRoute>
          <AdminLayout>
            <Suspense fallback={<PageFallback />}>
              <ProductFormSinglePage />
            </Suspense>
          </AdminLayout>
        </AdminProtectedRoute>
      }
    />
    <Route
      path={ROUTES.ADMIN_SALES}
      element={
        <AdminProtectedRoute>
          <AdminLayout>
            <AdminSalesPage />
          </AdminLayout>
        </AdminProtectedRoute>
      }
    />
    <Route
      path={ROUTES.ADMIN_SELLERS}
      element={
        <AdminProtectedRoute>
          <AdminLayout>
            <AdminSellersPage />
          </AdminLayout>
        </AdminProtectedRoute>
      }
    />
    <Route
      path={ROUTES.ADMIN_USERS}
      element={
        <AdminProtectedRoute>
          <AdminLayout>
            <AdminUsersPage />
          </AdminLayout>
        </AdminProtectedRoute>
      }
    />
    <Route
      path={ROUTES.ADMIN_COUPONS}
      element={
        <AdminProtectedRoute>
          <AdminLayout>
            <AdminCouponsPage />
          </AdminLayout>
        </AdminProtectedRoute>
      }
    />
    <Route
      path={ROUTES.ADMIN_AFFILIATES}
      element={
        <AdminProtectedRoute>
          <AdminLayout>
            <AdminAffiliatesPage />
          </AdminLayout>
        </AdminProtectedRoute>
      }
    />
    <Route
      path={ROUTES.ADMIN_AFFILIATES_WITHDRAWALS}
      element={
        <AdminProtectedRoute>
          <AdminLayout>
            <AdminWithdrawalsPage />
          </AdminLayout>
        </AdminProtectedRoute>
      }
    />
    <Route
      path={ROUTES.ADMIN_AFFILIATES_TIERS}
      element={
        <AdminProtectedRoute>
          <AdminLayout>
            <AdminAffiliateTiersPage />
          </AdminLayout>
        </AdminProtectedRoute>
      }
    />
    <Route
      path="/admin/campanhas"
      element={
        <AdminProtectedRoute>
          <AdminLayout>
            <AdminCampaignsPage />
          </AdminLayout>
        </AdminProtectedRoute>
      }
    />
    <Route
      path="/admin/campanhas/:id"
      element={
        <AdminProtectedRoute>
          <AdminLayout>
            <AdminCampaignFormPage />
          </AdminLayout>
        </AdminProtectedRoute>
      }
    />
    <Route
      path={ROUTES.ADMIN_NOTIFICATIONS}
      element={
        <AdminProtectedRoute>
          <AdminLayout>
            <Suspense fallback={<PageFallback />}>
              <AdminNotificationsPage />
            </Suspense>
          </AdminLayout>
        </AdminProtectedRoute>
      }
    />
    <Route
      path={`${ROUTES.ADMIN_ANALYTICS}/*`}
      element={
        <AdminProtectedRoute>
          <AdminLayout>
            <Suspense fallback={<PageFallback />}>
              <Routes>
                <Route element={<AnalyticsLayout />}>
                  <Route index element={<AnalyticsOverviewPage />} />
                  <Route path="acquisition" element={<AnalyticsAcquisitionPage />} />
                  <Route path="behavior" element={<AnalyticsBehaviorPage />} />
                  <Route path="realtime" element={<AnalyticsRealtimePage />} />
                  <Route path="sessions" element={<SessionsExplorerPage />} />
                  <Route path="visitors" element={<VisitorsExplorerPage />} />
                  <Route path="visitors/:visitorId" element={<VisitorDetailPage />} />
                </Route>
              </Routes>
            </Suspense>
          </AdminLayout>
        </AdminProtectedRoute>
      }
    />
  </>
);

/**
 * Helper para criar rotas admin com paths relativos (usados pelo wrapper lazy).
 */
const adminRelativeRoute = (path: string, Page: React.ComponentType) => (
  <Route
    key={path}
    path={path}
    element={
      <AdminProtectedRoute>
        <AdminLayout>
          <Suspense fallback={<PageFallback />}>
            <Page />
          </Suspense>
        </AdminLayout>
      </AdminProtectedRoute>
    }
  />
);

/**
 * Componente wrapper para lazy-loading das rotas admin.
 * Usado pelo React.lazy() em routes/index.tsx para evitar CSS render-blocking.
 * O parent route monta em "/admin/*", aqui usamos paths relativos.
 */
export const AdminRoutesComponent: React.FC = () => (
  <Routes>
    {adminRelativeRoute('/', AdminDashboard)}
    {adminRelativeRoute('/produtos', AdminProductsPage)}
    {adminRelativeRoute('/produtos/editar/:id', ProductFormSinglePage)}
    {adminRelativeRoute('/vendas', AdminSalesPage)}
    {adminRelativeRoute('/vendedores', AdminSellersPage)}
    {adminRelativeRoute('/usuarios', AdminUsersPage)}
    {adminRelativeRoute('/cupons', AdminCouponsPage)}
    {adminRelativeRoute('/affiliates', AdminAffiliatesPage)}
    {adminRelativeRoute('/affiliates/withdrawals', AdminWithdrawalsPage)}
    {adminRelativeRoute('/affiliates/tiers', AdminAffiliateTiersPage)}
    {adminRelativeRoute('/campanhas', AdminCampaignsPage)}
    {adminRelativeRoute('/campanhas/:id', AdminCampaignFormPage)}
    {adminRelativeRoute('/notificacoes', AdminNotificationsPage)}
    <Route
      path="/analytics/*"
      element={
        <AdminProtectedRoute>
          <AdminLayout>
            <Suspense fallback={<PageFallback />}>
              <Routes>
                <Route element={<AnalyticsLayout />}>
                  <Route index element={<AnalyticsOverviewPage />} />
                  <Route path="acquisition" element={<AnalyticsAcquisitionPage />} />
                  <Route path="behavior" element={<AnalyticsBehaviorPage />} />
                  <Route path="realtime" element={<AnalyticsRealtimePage />} />
                  <Route path="sessions" element={<SessionsExplorerPage />} />
                  <Route path="visitors" element={<VisitorsExplorerPage />} />
                  <Route path="visitors/:visitorId" element={<VisitorDetailPage />} />
                </Route>
              </Routes>
            </Suspense>
          </AdminLayout>
        </AdminProtectedRoute>
      }
    />
  </Routes>
);

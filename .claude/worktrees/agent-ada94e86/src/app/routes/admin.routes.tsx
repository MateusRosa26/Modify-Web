import { lazy } from 'react';
import { Route } from 'react-router-dom';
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
  </>
);

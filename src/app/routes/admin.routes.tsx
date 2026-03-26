import { Route } from 'react-router-dom';
import { AdminProtectedRoute } from '@components/routes/AdminProtectedRoute';
import { AdminLayout } from '@components/layout/AdminLayout';
import { AdminDashboard } from '@pages/admin/AdminDashboard';
import { AdminProductsPage } from '@pages/admin/AdminProductsPage';
import { AdminSalesPage } from '@pages/admin/AdminSalesPage';
import { AdminSellersPage } from '@pages/admin/AdminSellersPage';
import { AdminUsersPage } from '@pages/admin/AdminUsersPage';
import { AdminCouponsPage } from '@pages/admin/AdminCouponsPage';
import { ROUTES } from '@constants/routes';

/**
 * Rotas protegidas do admin - apenas user_type === 'ADMIN'
 */
export const adminRoutes = (
  <>
    <Route
      path={ROUTES.ADMIN_DASHBOARD}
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
  </>
);

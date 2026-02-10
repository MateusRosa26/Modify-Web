import { Route } from 'react-router-dom';
import { AdminProtectedRoute } from '@components/routes/AdminProtectedRoute';
import { AdminLayout } from '@components/layout/AdminLayout';
import { AdminDashboard } from '@pages/admin/AdminDashboard';
import { AdminSalesPage } from '@pages/admin/AdminSalesPage';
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
      path={ROUTES.ADMIN_SALES}
      element={
        <AdminProtectedRoute>
          <AdminLayout>
            <AdminSalesPage />
          </AdminLayout>
        </AdminProtectedRoute>
      }
    />
  </>
);

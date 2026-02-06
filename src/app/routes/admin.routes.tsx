import { Route } from 'react-router-dom';
import { AdminProtectedRoute } from '@components/routes/AdminProtectedRoute';
import { AdminDashboard } from '@pages/admin/AdminDashboard';

/**
 * Rotas protegidas do admin - apenas usuários com user_type = 'ADMIN'
 */
export const AdminRoutes = () => {
  return (
    <>
      <Route
        path="/admin"
        element={
          <AdminProtectedRoute>
            <AdminDashboard />
          </AdminProtectedRoute>
        }
      />
    </>
  );
};

export const adminRoutes = (
  <Route
    path="/admin"
    element={
      <AdminProtectedRoute>
        <AdminDashboard />
      </AdminProtectedRoute>
    }
  />
);

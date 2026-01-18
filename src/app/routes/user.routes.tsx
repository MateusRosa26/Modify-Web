import { Route, Navigate } from 'react-router-dom'
import { UserProtectedRoute } from '@components/routes/UserProtectedRoute'
import { AuthProtectedRoute } from '@components/routes/AuthProtectedRoute'
import { UserLayout } from '@components/layout/UserLayout'
import { UserProfile } from '@pages/user/profile/UserProfile'
import { UserOrders } from '@pages/user/orders/UserOrders'
import { UserOrderDetail } from '@pages/user/orders/UserOrderDetail'
import { UserAddresses } from '@pages/user/addresses/UserAddresses'
import { UserAddressForm } from '@pages/user/addresses/UserAddressForm'
import { UserPersonalData } from '@pages/user/personal-data/UserPersonalData'
import { UserSupport } from '@pages/user/support/UserSupport'
import { UserSupportTickets } from '@pages/user/support/UserSupportTickets'
import { UserNewTicket } from '@pages/user/support/UserNewTicket'
import { UserGuide } from '@pages/user/guide/UserGuide'
import WishlistPage from '@pages/user/WishlistPage'
import { CheckoutPage } from '@pages/checkout/CheckoutPage'

/**
 * Rotas protegidas do usuário - apenas usuários que não são SELLER
 */
export const UserRoutes = () => {
  return (
    <>
      {/* Redirect /user to /user/profile */}
      <Route 
        path="/user" 
        element={<Navigate to="/user/profile" replace />} 
      />
      {/* User Routes - Protected (not SELLER user_type) */}
      <Route 
        path="/user/profile" 
        element={
          <UserProtectedRoute>
            <UserLayout>
              <UserProfile />
            </UserLayout>
          </UserProtectedRoute>
        } 
      />
      <Route 
        path="/user/orders" 
        element={
          <UserProtectedRoute>
            <UserLayout>
              <UserOrders />
            </UserLayout>
          </UserProtectedRoute>
        } 
      />
      <Route 
        path="/user/orders/:id" 
        element={
          <UserProtectedRoute>
            <UserLayout>
              <UserOrderDetail />
            </UserLayout>
          </UserProtectedRoute>
        } 
      />
      <Route 
        path="/user/addresses" 
        element={
          <UserProtectedRoute>
            <UserLayout>
              <UserAddresses />
            </UserLayout>
          </UserProtectedRoute>
        } 
      />
      <Route 
        path="/user/addresses/new" 
        element={
          <UserProtectedRoute>
            <UserLayout>
              <UserAddressForm />
            </UserLayout>
          </UserProtectedRoute>
        } 
      />
      <Route 
        path="/user/addresses/edit/:id" 
        element={
          <UserProtectedRoute>
            <UserLayout>
              <UserAddressForm />
            </UserLayout>
          </UserProtectedRoute>
        } 
      />
      <Route 
        path="/user/personal-data" 
        element={
          <UserProtectedRoute>
            <UserLayout>
              <UserPersonalData />
            </UserLayout>
          </UserProtectedRoute>
        } 
      />
      <Route 
        path="/user/support" 
        element={
          <UserProtectedRoute>
            <UserLayout>
              <UserSupport />
            </UserLayout>
          </UserProtectedRoute>
        } 
      />
      <Route 
        path="/user/support/tickets" 
        element={
          <UserProtectedRoute>
            <UserLayout>
              <UserSupportTickets />
            </UserLayout>
          </UserProtectedRoute>
        } 
      />
      <Route 
        path="/user/support/new" 
        element={
          <UserProtectedRoute>
            <UserLayout>
              <UserNewTicket />
            </UserLayout>
          </UserProtectedRoute>
        } 
      />
      <Route 
        path="/user/guide" 
        element={
          <UserProtectedRoute>
            <UserLayout>
              <UserGuide />
            </UserLayout>
          </UserProtectedRoute>
        } 
      />
      <Route 
        path="/wishlist" 
        element={
          <AuthProtectedRoute>
            <UserLayout>
              <WishlistPage />
            </UserLayout>
          </AuthProtectedRoute>
        } 
      />
      <Route 
        path="/checkout" 
        element={
          <AuthProtectedRoute>
            <CheckoutPage />
          </AuthProtectedRoute>
        } 
      />
    </>
  )
}

// Exporta os elementos das rotas para uso direto
export const userRoutes = (
  <>
    <Route 
      path="/user" 
      element={<Navigate to="/user/profile" replace />} 
    />
    <Route 
      path="/user/profile" 
      element={
        <UserProtectedRoute>
          <UserLayout>
            <UserProfile />
          </UserLayout>
        </UserProtectedRoute>
      } 
    />
    <Route 
      path="/user/orders" 
      element={
        <UserProtectedRoute>
          <UserLayout>
            <UserOrders />
          </UserLayout>
        </UserProtectedRoute>
      } 
    />
    <Route 
      path="/user/orders/:id" 
      element={
        <UserProtectedRoute>
          <UserLayout>
            <UserOrderDetail />
          </UserLayout>
        </UserProtectedRoute>
      } 
    />
    <Route 
      path="/user/addresses" 
      element={
        <UserProtectedRoute>
          <UserLayout>
            <UserAddresses />
          </UserLayout>
        </UserProtectedRoute>
      } 
    />
    <Route 
      path="/user/addresses/new" 
      element={
        <UserProtectedRoute>
          <UserLayout>
            <UserAddressForm />
          </UserLayout>
        </UserProtectedRoute>
      } 
    />
    <Route 
      path="/user/addresses/edit/:id" 
      element={
        <UserProtectedRoute>
          <UserLayout>
            <UserAddressForm />
          </UserLayout>
        </UserProtectedRoute>
      } 
    />
    <Route 
      path="/user/personal-data" 
      element={
        <UserProtectedRoute>
          <UserLayout>
            <UserPersonalData />
          </UserLayout>
        </UserProtectedRoute>
      } 
    />
    <Route 
      path="/user/support" 
      element={
        <UserProtectedRoute>
          <UserLayout>
            <UserSupport />
          </UserLayout>
        </UserProtectedRoute>
      } 
    />
    <Route 
      path="/user/support/tickets" 
      element={
        <UserProtectedRoute>
          <UserLayout>
            <UserSupportTickets />
          </UserLayout>
        </UserProtectedRoute>
      } 
    />
    <Route 
      path="/user/support/new" 
      element={
        <UserProtectedRoute>
          <UserLayout>
            <UserNewTicket />
          </UserLayout>
        </UserProtectedRoute>
      } 
    />
    <Route 
      path="/user/guide" 
      element={
        <UserProtectedRoute>
          <UserLayout>
            <UserGuide />
          </UserLayout>
        </UserProtectedRoute>
      } 
    />
    <Route 
      path="/wishlist" 
      element={
        <AuthProtectedRoute>
          <UserLayout>
            <WishlistPage />
          </UserLayout>
        </AuthProtectedRoute>
      } 
    />
    <Route 
      path="/checkout" 
      element={
        <AuthProtectedRoute>
          <CheckoutPage />
        </AuthProtectedRoute>
      } 
    />
  </>
)


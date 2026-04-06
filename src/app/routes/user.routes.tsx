import { Route, Navigate } from 'react-router-dom'
import { UserProtectedRoute } from '@components/routes/UserProtectedRoute'
import { AuthProtectedRoute } from '@components/routes/AuthProtectedRoute'
import { UserLayout } from '@components/layout/UserLayout'
import { UserOrders } from '@pages/user/orders/UserOrders'
import { UserOrderDetail } from '@pages/user/orders/UserOrderDetail'
import { UserOrderStatus } from '@pages/user/orders/UserOrderStatus'
import { UserAddresses } from '@pages/user/addresses/UserAddresses'
import { UserAddressForm } from '@pages/user/addresses/UserAddressForm'
import { UserPersonalData } from '@pages/user/personal-data/UserPersonalData'
import { UserSupport } from '@pages/user/support/UserSupport'
import { UserSupportTickets } from '@pages/user/support/UserSupportTickets'
import { UserNewTicket } from '@pages/user/support/UserNewTicket'
import { UserGuide } from '@pages/user/guide/UserGuide'
import WishlistPage from '@pages/user/WishlistPage'
import { CheckoutPageV2 } from '@pages/checkout/CheckoutPageV2'
import { AffiliateSignupPage } from '@pages/user/affiliate/AffiliateSignupPage'
import { AffiliateDashboardPage } from '@pages/user/affiliate/AffiliateDashboardPage'
import { AffiliateSettingsPage } from '@pages/user/affiliate/AffiliateSettingsPage'
import { ReferralProgressPage } from '@pages/user/referrals/ReferralProgressPage'

/**
 * Rotas protegidas do usuário - apenas usuários que não são SELLER
 */
export const UserRoutes = () => {
  return (
    <>
      {/* Redirect /user to /user/personal-data */}
      <Route 
        path="/user" 
        element={<Navigate to="/user/personal-data" replace />} 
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
        path="/user/orders/:id/status" 
        element={
          <UserProtectedRoute>
            <UserOrderStatus />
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
            <CheckoutPageV2 />
          </AuthProtectedRoute>
        }
      />
      <Route
        path="/user/affiliate/signup"
        element={
          <UserProtectedRoute>
            <UserLayout>
              <AffiliateSignupPage />
            </UserLayout>
          </UserProtectedRoute>
        }
      />
      <Route
        path="/user/affiliate"
        element={
          <UserProtectedRoute>
            <UserLayout>
              <AffiliateDashboardPage />
            </UserLayout>
          </UserProtectedRoute>
        }
      />
      <Route
        path="/user/affiliate/settings"
        element={
          <UserProtectedRoute>
            <UserLayout>
              <AffiliateSettingsPage />
            </UserLayout>
          </UserProtectedRoute>
        }
      />
      <Route
        path="/user/referrals"
        element={
          <UserProtectedRoute>
            <UserLayout>
              <ReferralProgressPage />
            </UserLayout>
          </UserProtectedRoute>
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
      element={<Navigate to="/user/personal-data" replace />} 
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
      path="/user/orders/:id/status" 
      element={
        <UserProtectedRoute>
          <UserOrderStatus />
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
          <CheckoutPageV2 />
        </AuthProtectedRoute>
      }
    />
    <Route
      path="/user/affiliate/signup"
      element={
        <UserProtectedRoute>
          <UserLayout>
            <AffiliateSignupPage />
          </UserLayout>
        </UserProtectedRoute>
      }
    />
    <Route
      path="/user/affiliate"
      element={
        <UserProtectedRoute>
          <UserLayout>
            <AffiliateDashboardPage />
          </UserLayout>
        </UserProtectedRoute>
      }
    />
    <Route
      path="/user/affiliate/settings"
      element={
        <UserProtectedRoute>
          <UserLayout>
            <AffiliateSettingsPage />
          </UserLayout>
        </UserProtectedRoute>
      }
    />
    <Route
      path="/user/referrals"
      element={
        <UserProtectedRoute>
          <UserLayout>
            <ReferralProgressPage />
          </UserLayout>
        </UserProtectedRoute>
      }
    />
  </>
)


import { lazy } from 'react'
import { Route, Navigate } from 'react-router-dom'
import { UserProtectedRoute } from '@components/routes/UserProtectedRoute'
import { AuthProtectedRoute } from '@components/routes/AuthProtectedRoute'
import { UserLayout } from '@components/layout/UserLayout'

// Lazy load de todas as páginas da área logada do usuário (reduz bundle inicial).
// <Suspense> fallback provido no topo em routes/index.tsx.
const UserOrders = lazy(() =>
  import('@pages/user/orders/UserOrders').then(m => ({ default: m.UserOrders }))
)
const UserOrderDetail = lazy(() =>
  import('@pages/user/orders/UserOrderDetail').then(m => ({ default: m.UserOrderDetail }))
)
const UserOrderStatus = lazy(() =>
  import('@pages/user/orders/UserOrderStatus').then(m => ({ default: m.UserOrderStatus }))
)
const UserAddresses = lazy(() =>
  import('@pages/user/addresses/UserAddresses').then(m => ({ default: m.UserAddresses }))
)
const UserAddressForm = lazy(() =>
  import('@pages/user/addresses/UserAddressForm').then(m => ({ default: m.UserAddressForm }))
)
const UserPersonalData = lazy(() =>
  import('@pages/user/personal-data/UserPersonalData').then(m => ({ default: m.UserPersonalData }))
)
const UserSupport = lazy(() =>
  import('@pages/user/support/UserSupport').then(m => ({ default: m.UserSupport }))
)
const UserSupportTickets = lazy(() =>
  import('@pages/user/support/UserSupportTickets').then(m => ({ default: m.UserSupportTickets }))
)
const UserNewTicket = lazy(() =>
  import('@pages/user/support/UserNewTicket').then(m => ({ default: m.UserNewTicket }))
)
const UserGuide = lazy(() =>
  import('@pages/user/guide/UserGuide').then(m => ({ default: m.UserGuide }))
)
const WishlistPage = lazy(() => import('@pages/user/WishlistPage'))
const CheckoutPageV2 = lazy(() =>
  import('@pages/checkout/CheckoutPageV2').then(m => ({ default: m.CheckoutPageV2 }))
)
const AffiliateSignupPage = lazy(() =>
  import('@pages/user/affiliate/AffiliateSignupPage').then(m => ({
    default: m.AffiliateSignupPage,
  }))
)
const AffiliateDashboardPage = lazy(() =>
  import('@pages/user/affiliate/AffiliateDashboardPage').then(m => ({
    default: m.AffiliateDashboardPage,
  }))
)
const AffiliateSettingsPage = lazy(() =>
  import('@pages/user/affiliate/AffiliateSettingsPage').then(m => ({
    default: m.AffiliateSettingsPage,
  }))
)
const UserReferralPage = lazy(() =>
  import('@pages/user/referrals/UserReferralPage').then(m => ({ default: m.UserReferralPage }))
)

/**
 * Rotas protegidas do usuario - apenas usuarios que nao sao SELLER
 */
export const UserRoutes = () => {
  return (
    <>
      {/* Redirect /minha-conta to /minha-conta/dados-pessoais */}
      <Route
        path="/minha-conta"
        element={<Navigate to="/minha-conta/dados-pessoais" replace />}
      />
      <Route
        path="/minha-conta/pedidos"
        element={
          <UserProtectedRoute>
            <UserLayout>
              <UserOrders />
            </UserLayout>
          </UserProtectedRoute>
        }
      />
      <Route
        path="/minha-conta/pedidos/:id"
        element={
          <UserProtectedRoute>
            <UserLayout>
              <UserOrderDetail />
            </UserLayout>
          </UserProtectedRoute>
        }
      />
      <Route
        path="/minha-conta/pedidos/:id/status"
        element={
          <UserProtectedRoute>
            <UserOrderStatus />
          </UserProtectedRoute>
        }
      />
      <Route
        path="/minha-conta/enderecos"
        element={
          <UserProtectedRoute>
            <UserLayout>
              <UserAddresses />
            </UserLayout>
          </UserProtectedRoute>
        }
      />
      <Route
        path="/minha-conta/enderecos/novo"
        element={
          <UserProtectedRoute>
            <UserLayout>
              <UserAddressForm />
            </UserLayout>
          </UserProtectedRoute>
        }
      />
      <Route
        path="/minha-conta/enderecos/editar/:id"
        element={
          <UserProtectedRoute>
            <UserLayout>
              <UserAddressForm />
            </UserLayout>
          </UserProtectedRoute>
        }
      />
      <Route
        path="/minha-conta/dados-pessoais"
        element={
          <UserProtectedRoute>
            <UserLayout>
              <UserPersonalData />
            </UserLayout>
          </UserProtectedRoute>
        }
      />
      <Route
        path="/minha-conta/suporte"
        element={
          <UserProtectedRoute>
            <UserLayout>
              <UserSupport />
            </UserLayout>
          </UserProtectedRoute>
        }
      />
      <Route
        path="/minha-conta/suporte/tickets"
        element={
          <UserProtectedRoute>
            <UserLayout>
              <UserSupportTickets />
            </UserLayout>
          </UserProtectedRoute>
        }
      />
      <Route
        path="/minha-conta/suporte/novo"
        element={
          <UserProtectedRoute>
            <UserLayout>
              <UserNewTicket />
            </UserLayout>
          </UserProtectedRoute>
        }
      />
      <Route
        path="/minha-conta/guia"
        element={
          <UserProtectedRoute>
            <UserLayout>
              <UserGuide />
            </UserLayout>
          </UserProtectedRoute>
        }
      />
      <Route
        path="/minha-conta/favoritos"
        element={
          <AuthProtectedRoute>
            <UserLayout>
              <WishlistPage />
            </UserLayout>
          </AuthProtectedRoute>
        }
      />
      <Route
        path="/finalizar-compra"
        element={
          <AuthProtectedRoute>
            <CheckoutPageV2 />
          </AuthProtectedRoute>
        }
      />

      {/* Affiliate routes */}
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
              <UserReferralPage />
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
      path="/minha-conta"
      element={<Navigate to="/minha-conta/dados-pessoais" replace />}
    />
    <Route
      path="/minha-conta/pedidos"
      element={
        <UserProtectedRoute>
          <UserLayout>
            <UserOrders />
          </UserLayout>
        </UserProtectedRoute>
      }
    />
    <Route
      path="/minha-conta/pedidos/:id"
      element={
        <UserProtectedRoute>
          <UserLayout>
            <UserOrderDetail />
          </UserLayout>
        </UserProtectedRoute>
      }
    />
    <Route
      path="/minha-conta/pedidos/:id/status"
      element={
        <UserProtectedRoute>
          <UserOrderStatus />
        </UserProtectedRoute>
      }
    />
    <Route
      path="/minha-conta/enderecos"
      element={
        <UserProtectedRoute>
          <UserLayout>
            <UserAddresses />
          </UserLayout>
        </UserProtectedRoute>
      }
    />
    <Route
      path="/minha-conta/enderecos/novo"
      element={
        <UserProtectedRoute>
          <UserLayout>
            <UserAddressForm />
          </UserLayout>
        </UserProtectedRoute>
      }
    />
    <Route
      path="/minha-conta/enderecos/editar/:id"
      element={
        <UserProtectedRoute>
          <UserLayout>
            <UserAddressForm />
          </UserLayout>
        </UserProtectedRoute>
      }
    />
    <Route
      path="/minha-conta/dados-pessoais"
      element={
        <UserProtectedRoute>
          <UserLayout>
            <UserPersonalData />
          </UserLayout>
        </UserProtectedRoute>
      }
    />
    <Route
      path="/minha-conta/suporte"
      element={
        <UserProtectedRoute>
          <UserLayout>
            <UserSupport />
          </UserLayout>
        </UserProtectedRoute>
      }
    />
    <Route
      path="/minha-conta/suporte/tickets"
      element={
        <UserProtectedRoute>
          <UserLayout>
            <UserSupportTickets />
          </UserLayout>
        </UserProtectedRoute>
      }
    />
    <Route
      path="/minha-conta/suporte/novo"
      element={
        <UserProtectedRoute>
          <UserLayout>
            <UserNewTicket />
          </UserLayout>
        </UserProtectedRoute>
      }
    />
    <Route
      path="/minha-conta/guia"
      element={
        <UserProtectedRoute>
          <UserLayout>
            <UserGuide />
          </UserLayout>
        </UserProtectedRoute>
      }
    />
    <Route
      path="/minha-conta/favoritos"
      element={
        <AuthProtectedRoute>
          <UserLayout>
            <WishlistPage />
          </UserLayout>
        </AuthProtectedRoute>
      }
    />
    <Route
      path="/finalizar-compra"
      element={
        <AuthProtectedRoute>
          <CheckoutPageV2 />
        </AuthProtectedRoute>
      }
    />

    {/* Affiliate routes */}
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
            <UserReferralPage />
          </UserLayout>
        </UserProtectedRoute>
      }
    />
  </>
)

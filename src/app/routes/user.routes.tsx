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

/**
 * Rotas protegidas do usuário - apenas usuários que não são SELLER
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
  </>
)

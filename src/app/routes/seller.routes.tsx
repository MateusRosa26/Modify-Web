import { Route } from 'react-router-dom'
import { SellerProtectedRoute } from '@components/routes/SellerProtectedRoute'
import { SellerLayout } from '@components/layout/SellerLayout'
import { SellerDashboard } from '@pages/seller/dashboard/SellerDashboard'
import { OrdersManagement } from '@pages/seller/orders/OrdersManagement'
import { ProductFormSinglePage } from '@pages/seller/products/wizard/ProductFormSinglePage'
import { MyProducts } from '@pages/seller/products/list/MyProducts'
import { StoreSettings } from '@pages/seller/store/settings/StoreSettings'
import { StoreSections } from '@pages/seller/store/sections/StoreSections'
import { PersonalDataSettings } from '@pages/seller/settings/PersonalDataSettings'
import { SellerAnalyticsPro } from '@pages/seller/analytics/SellerAnalyticsPro'
import { SellerSupport } from '@pages/seller/support/SellerSupport'
import { SellerSupportTickets } from '@pages/seller/support/SellerSupportTickets'
import { ProductReviews } from '@pages/seller/reviews/ProductReviews'
import { PricingPage } from '@pages/pricing/PricingPage'
import { InventoryManagement } from '@pages/seller/inventory/InventoryManagement'
import { SellerGuide } from '@pages/seller/guide/SellerGuide'
import { SizeTablesManagement } from '@pages/seller/size-tables/SizeTablesManagement'

/**
 * Rotas protegidas do seller - apenas usuários com user_type = 'SELLER'
 */
export const SellerRoutes = () => {
  return (
    <>
      {/* Seller Routes - Protected (only SELLER user_type) */}
      <Route 
        path="/area-do-vendedor" 
        element={
          <SellerProtectedRoute>
            <SellerLayout>
              <SellerDashboard />
            </SellerLayout>
          </SellerProtectedRoute>
        } 
      />
      <Route 
        path="/seller/orders" 
        element={
          <SellerProtectedRoute>
            <SellerLayout>
              <OrdersManagement />
            </SellerLayout>
          </SellerProtectedRoute>
        } 
      />
      <Route 
        path="/seller/products" 
        element={
          <SellerProtectedRoute>
            <SellerLayout>
              <MyProducts />
            </SellerLayout>
          </SellerProtectedRoute>
        } 
      />
      <Route 
        path="/seller/products/new" 
        element={
          <SellerProtectedRoute>
            <SellerLayout>
              <ProductFormSinglePage />
            </SellerLayout>
          </SellerProtectedRoute>
        } 
      />
      <Route 
        path="/seller/products/edit/:productId" 
        element={
          <SellerProtectedRoute>
            <SellerLayout>
              <ProductFormSinglePage />
            </SellerLayout>
          </SellerProtectedRoute>
        } 
      />
      <Route 
        path="/seller/reviews" 
        element={
          <SellerProtectedRoute>
            <SellerLayout>
              <ProductReviews />
            </SellerLayout>
          </SellerProtectedRoute>
        } 
      />
      <Route 
        path="/seller/inventory" 
        element={
          <SellerProtectedRoute>
            <SellerLayout>
              <InventoryManagement />
            </SellerLayout>
          </SellerProtectedRoute>
        } 
      />
      <Route 
        path="/seller/store-settings" 
        element={
          <SellerProtectedRoute>
            <SellerLayout>
              <StoreSettings />
            </SellerLayout>
          </SellerProtectedRoute>
        } 
      />
      <Route 
        path="/seller/store-sections" 
        element={
          <SellerProtectedRoute>
            <SellerLayout>
              <StoreSections />
            </SellerLayout>
          </SellerProtectedRoute>
        } 
      />
      <Route 
        path="/seller/size-tables" 
        element={
          <SellerProtectedRoute>
            <SellerLayout>
              <SizeTablesManagement />
            </SellerLayout>
          </SellerProtectedRoute>
        } 
      />
      <Route 
        path="/seller/personal-data" 
        element={
          <SellerProtectedRoute>
            <SellerLayout>
              <PersonalDataSettings />
            </SellerLayout>
          </SellerProtectedRoute>
        } 
      />
      <Route 
        path="/seller/analytics-pro" 
        element={
          <SellerProtectedRoute>
            <SellerLayout>
              <SellerAnalyticsPro />
            </SellerLayout>
          </SellerProtectedRoute>
        } 
      />
      <Route 
        path="/seller/support" 
        element={
          <SellerProtectedRoute>
            <SellerLayout>
              <SellerSupport />
            </SellerLayout>
          </SellerProtectedRoute>
        } 
      />
      <Route 
        path="/seller/support/tickets" 
        element={
          <SellerProtectedRoute>
            <SellerLayout>
              <SellerSupportTickets />
            </SellerLayout>
          </SellerProtectedRoute>
        } 
      />
      <Route 
        path="/seller/guide" 
        element={
          <SellerProtectedRoute>
            <SellerLayout>
              <SellerGuide />
            </SellerLayout>
          </SellerProtectedRoute>
        } 
      />
      <Route 
        path="/pricing" 
        element={
          <SellerProtectedRoute>
            <SellerLayout>
              <PricingPage />
            </SellerLayout>
          </SellerProtectedRoute>
        } 
      />
    </>
  )
}

// Exporta os elementos das rotas para uso direto
export const sellerRoutes = (
  <>
    <Route 
      path="/area-do-vendedor" 
      element={
        <SellerProtectedRoute>
          <SellerLayout>
            <SellerDashboard />
          </SellerLayout>
        </SellerProtectedRoute>
      } 
    />
    <Route 
      path="/seller/orders" 
      element={
        <SellerProtectedRoute>
          <SellerLayout>
            <OrdersManagement />
          </SellerLayout>
        </SellerProtectedRoute>
      } 
    />
    <Route 
      path="/seller/products" 
      element={
        <SellerProtectedRoute>
          <SellerLayout>
            <MyProducts />
          </SellerLayout>
        </SellerProtectedRoute>
      } 
    />
      <Route 
        path="/seller/products/new" 
        element={
          <SellerProtectedRoute>
            <SellerLayout>
              <ProductFormSinglePage />
            </SellerLayout>
          </SellerProtectedRoute>
        } 
      />
      <Route 
        path="/seller/products/edit/:productId" 
        element={
          <SellerProtectedRoute>
            <SellerLayout>
              <ProductFormSinglePage />
            </SellerLayout>
          </SellerProtectedRoute>
        } 
      />
      <Route 
        path="/seller/reviews" 
        element={
          <SellerProtectedRoute>
            <SellerLayout>
              <ProductReviews />
            </SellerLayout>
          </SellerProtectedRoute>
        } 
      />
      <Route 
        path="/seller/inventory" 
        element={
          <SellerProtectedRoute>
            <SellerLayout>
              <InventoryManagement />
            </SellerLayout>
          </SellerProtectedRoute>
        } 
      />
      <Route 
        path="/seller/store-settings"
      element={
        <SellerProtectedRoute>
          <SellerLayout>
            <StoreSettings />
          </SellerLayout>
        </SellerProtectedRoute>
      } 
    />
    <Route 
      path="/seller/store-sections" 
      element={
        <SellerProtectedRoute>
          <SellerLayout>
            <StoreSections />
          </SellerLayout>
        </SellerProtectedRoute>
      } 
    />
    <Route 
      path="/seller/size-tables" 
      element={
        <SellerProtectedRoute>
          <SellerLayout>
            <SizeTablesManagement />
          </SellerLayout>
        </SellerProtectedRoute>
      } 
    />
    <Route 
      path="/seller/personal-data" 
      element={
        <SellerProtectedRoute>
          <SellerLayout>
            <PersonalDataSettings />
          </SellerLayout>
        </SellerProtectedRoute>
      } 
    />
    <Route 
      path="/seller/analytics-pro" 
      element={
        <SellerProtectedRoute>
          <SellerLayout>
            <SellerAnalyticsPro />
          </SellerLayout>
        </SellerProtectedRoute>
      } 
    />
    <Route 
      path="/seller/support" 
      element={
        <SellerProtectedRoute>
          <SellerLayout>
            <SellerSupport />
          </SellerLayout>
        </SellerProtectedRoute>
      } 
    />
    <Route 
      path="/seller/support/tickets" 
      element={
        <SellerProtectedRoute>
          <SellerLayout>
            <SellerSupportTickets />
          </SellerLayout>
        </SellerProtectedRoute>
      } 
    />
    <Route 
      path="/seller/guide" 
      element={
        <SellerProtectedRoute>
          <SellerLayout>
            <SellerGuide />
          </SellerLayout>
        </SellerProtectedRoute>
      } 
    />
    <Route 
      path="/pricing" 
      element={
        <SellerProtectedRoute>
          <SellerLayout>
            <PricingPage />
          </SellerLayout>
        </SellerProtectedRoute>
      } 
    />
  </>
)


import { Route } from 'react-router-dom'
import { SellerProtectedRoute } from '@components/routes/SellerProtectedRoute'
import { SellerDashboard } from '@pages/seller/dashboard/SellerDashboard'
import { OrdersManagement } from '@pages/seller/orders/OrdersManagement'
import { ProductWizard } from '@pages/seller/products/wizard/ProductWizard'
import { ProductFormSinglePage } from '@pages/seller/products/wizard/ProductFormSinglePage'
import { MyProducts } from '@pages/seller/products/list/MyProducts'
import { StoreSettings } from '@pages/seller/store/settings/StoreSettings'
import { StoreSections } from '@pages/seller/store/sections/StoreSections'
import { PersonalDataSettings } from '@pages/seller/settings/PersonalDataSettings'
import { SellerAnalyticsPro } from '@pages/seller/analytics/SellerAnalyticsPro'
import { SellerSupport } from '@pages/seller/support/SellerSupport'
import { ProductReviews } from '@pages/seller/reviews/ProductReviews'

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
            <SellerDashboard />
          </SellerProtectedRoute>
        } 
      />
      <Route 
        path="/seller/orders" 
        element={
          <SellerProtectedRoute>
            <OrdersManagement />
          </SellerProtectedRoute>
        } 
      />
      <Route 
        path="/seller/products" 
        element={
          <SellerProtectedRoute>
            <MyProducts />
          </SellerProtectedRoute>
        } 
      />
      <Route 
        path="/seller/products/new" 
        element={
          <SellerProtectedRoute>
            <ProductFormSinglePage />
          </SellerProtectedRoute>
        } 
      />
      <Route 
        path="/seller/reviews" 
        element={
          <SellerProtectedRoute>
            <ProductReviews />
          </SellerProtectedRoute>
        } 
      />
      <Route 
        path="/seller/store-settings" 
        element={
          <SellerProtectedRoute>
            <StoreSettings />
          </SellerProtectedRoute>
        } 
      />
      <Route 
        path="/seller/store-sections" 
        element={
          <SellerProtectedRoute>
            <StoreSections />
          </SellerProtectedRoute>
        } 
      />
      <Route 
        path="/seller/personal-data" 
        element={
          <SellerProtectedRoute>
            <PersonalDataSettings />
          </SellerProtectedRoute>
        } 
      />
      <Route 
        path="/seller/analytics-pro" 
        element={
          <SellerProtectedRoute>
            <SellerAnalyticsPro />
          </SellerProtectedRoute>
        } 
      />
      <Route 
        path="/seller/support" 
        element={
          <SellerProtectedRoute>
            <SellerSupport />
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
          <SellerDashboard />
        </SellerProtectedRoute>
      } 
    />
    <Route 
      path="/seller/orders" 
      element={
        <SellerProtectedRoute>
          <OrdersManagement />
        </SellerProtectedRoute>
      } 
    />
    <Route 
      path="/seller/products" 
      element={
        <SellerProtectedRoute>
          <MyProducts />
        </SellerProtectedRoute>
      } 
    />
      <Route 
        path="/seller/products/new" 
        element={
          <SellerProtectedRoute>
            <ProductFormSinglePage />
          </SellerProtectedRoute>
        } 
      />
      <Route 
        path="/seller/reviews" 
        element={
          <SellerProtectedRoute>
            <ProductReviews />
          </SellerProtectedRoute>
        } 
      />
      <Route 
        path="/seller/store-settings"
      element={
        <SellerProtectedRoute>
          <StoreSettings />
        </SellerProtectedRoute>
      } 
    />
    <Route 
      path="/seller/store-sections" 
      element={
        <SellerProtectedRoute>
          <StoreSections />
        </SellerProtectedRoute>
      } 
    />
    <Route 
      path="/seller/personal-data" 
      element={
        <SellerProtectedRoute>
          <PersonalDataSettings />
        </SellerProtectedRoute>
      } 
    />
    <Route 
      path="/seller/analytics-pro" 
      element={
        <SellerProtectedRoute>
          <SellerAnalyticsPro />
        </SellerProtectedRoute>
      } 
    />
    <Route 
      path="/seller/support" 
      element={
        <SellerProtectedRoute>
          <SellerSupport />
        </SellerProtectedRoute>
      } 
    />
  </>
)


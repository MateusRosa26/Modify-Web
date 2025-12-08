import React from 'react'
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import './App.css'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AuthProvider } from '@contexts/AuthContext'

// Components
import { SellerProtectedRoute } from '@components/routes/SellerProtectedRoute'

// Pages
import { HomePage } from '@pages/home/HomePage'
import { SellerDashboard } from '@pages/seller/dashboard/SellerDashboard'
import { OrdersManagement } from '@pages/seller/orders/OrdersManagement'
import { ProductWizard } from '@pages/seller/products/wizard/ProductWizard'
import { MyProducts } from '@pages/seller/products/list/MyProducts'
import { StoreSettings } from '@pages/seller/store/settings/StoreSettings'
import { StoreSections } from '@pages/seller/store/sections/StoreSections'
import { PersonalDataSettings } from '@pages/seller/settings/PersonalDataSettings'
import { SellerAnalyticsPro } from '@pages/seller/analytics/SellerAnalyticsPro'
import { SellerSupport } from '@pages/seller/support/SellerSupport'
import SellerSignUp from '@pages/auth/seller/signup/SignupPage'
import MercadoPagoCallback from '@pages/auth/seller/signup-callback/SignupCallbackPage'
import VerifyEmail from '@pages/auth/seller/verify-email/VerifyEmailPage'
import { UserSignupPage } from '@pages/auth/user/SignupPage'

const queryClient = new QueryClient()

function App() {
  return (
    <BrowserRouter>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <Routes>
            {/* Home */}
            <Route path="/" element={<HomePage />} />
            
            {/* User Routes */}
            <Route path="/user/signup" element={<UserSignupPage />} />
            
            {/* Seller Routes - Public (signup flow) */}
            <Route path="/seller/signup" element={<SellerSignUp />} />
            <Route path="/seller/signup/callback" element={<MercadoPagoCallback />} />
            <Route path="/seller/verify-email" element={<VerifyEmail />} />
            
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
                  <ProductWizard />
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
          </Routes>
        </AuthProvider>
      </QueryClientProvider>
    </BrowserRouter>
  )
}

export default App

import { BrowserRouter, Routes, Route } from 'react-router-dom'
import './App.css'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AuthProvider } from './contexts/AuthContext'

// Pages
import { HomePage } from './pages/HomePage'
import { SellerDashboard } from './pages/SellerDashboard'
import { OrdersManagement } from './pages/OrdersManagement'
import { ProductWizard } from './pages/ProductWizard'
import { MyProducts } from './pages/MyProducts'
import { StoreSettings } from './pages/StoreSettings'
import { StoreSections } from './pages/StoreSections'
import { PersonalDataSettings } from './pages/PersonalDataSettings'
import { SellerAnalyticsPro } from './pages/SellerAnalyticsPro'
import { SellerSupport } from './pages/SellerSupport'
import SellerSignUp from './pages/seller/signup'
import MercadoPagoCallback from './pages/seller/signup-callback'
import VerifyEmail from './pages/seller/verify-email'

const queryClient = new QueryClient()

function App() {
  return (
    <BrowserRouter>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <Routes>
            {/* Home */}
            <Route path="/" element={<HomePage />} />
            
            {/* Seller Routes */}
            <Route path="/seller/signup" element={<SellerSignUp />} />
            <Route path="/seller/signup/callback" element={<MercadoPagoCallback />} />
            <Route path="/seller/verify-email" element={<VerifyEmail />} />
            <Route path="/area-do-vendedor" element={<SellerDashboard />} />
            <Route path="/seller/orders" element={<OrdersManagement />} />
            <Route path="/seller/products" element={<MyProducts />} />
            <Route path="/seller/products/new" element={<ProductWizard />} />
            <Route path="/seller/store-settings" element={<StoreSettings />} />
            <Route path="/seller/store-sections" element={<StoreSections />} />
            <Route path="/seller/personal-data" element={<PersonalDataSettings />} />
            <Route path="/seller/analytics-pro" element={<SellerAnalyticsPro />} />
            <Route path="/seller/support" element={<SellerSupport />} />
          </Routes>
        </AuthProvider>
      </QueryClientProvider>
    </BrowserRouter>
  )
}

export default App

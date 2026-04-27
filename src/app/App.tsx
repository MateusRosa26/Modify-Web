import { BrowserRouter } from 'react-router-dom'
import './App.css'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { HelmetProvider } from 'react-helmet-async'
import { AuthProvider } from '@contexts/AuthContext'
import { AnalyticsConsentProvider } from '@contexts/AnalyticsConsentContext'
import { CartProvider } from '@contexts/CartContext'
import { WishlistProvider } from '@contexts/WishlistContext'
import { AppRoutes } from './routes'
import { CartDrawer } from '@components/cart/CartDrawer/CartDrawer'
import { ConnectionMonitor } from '@components/common/ConnectionMonitor/ConnectionMonitor'
import { ConsentBanner } from '@components/common/ConsentBanner'
import { MetaPixel } from '@components/meta-pixel'
import { ScrollToTop } from '@components/common/ScrollToTop'
import { GlobalSchemas } from '@components/seo'
import { initAnalytics } from '@utils/collect/init'
import { PageTracker } from '@utils/collect/page-tracker'
import { useReferralTracking } from '@hooks/referral/use-referral-tracking'

// Initialize analytics tracking (session, UTM, device detection, event queue)
initAnalytics();

// Configurar QueryClient com retry e timeout adequados
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: (failureCount, error: any) => {
        // Log de erros para debug
        console.error('[React Query] Erro na query:', {
          failureCount,
          error: error?.message || String(error),
          status: error?.status,
          stack: error?.stack,
        });
        
        // Não tentar novamente para erros 4xx (client errors)
        if (error?.status >= 400 && error?.status < 500) {
          return false;
        }
        // Tentar até 3 vezes para erros de conexão ou servidor
        return failureCount < 3;
      },
      retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000),
      staleTime: 5 * 60 * 1000, // 5 minutos
      gcTime: 10 * 60 * 1000, // 10 minutos (anteriormente cacheTime)
      refetchOnWindowFocus: false,
      refetchOnReconnect: true,
      refetchOnMount: false,
    },
    mutations: {
      retry: (failureCount, error: any) => {
        // Não tentar novamente para erros 4xx
        if (error?.status >= 400 && error?.status < 500) {
          return false;
        }
        // Tentar até 2 vezes para erros de conexão
        return failureCount < 2;
      },
      retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 10000),
    },
  },
})

/** Referral link tracker — must be inside BrowserRouter */
function ReferralTracker() {
  useReferralTracking();
  return null;
}

function App() {
  return (
    <HelmetProvider>
      <GlobalSchemas />
      <BrowserRouter>
        <QueryClientProvider client={queryClient}>
          <AuthProvider>
            <AnalyticsConsentProvider>
              <WishlistProvider>
                <CartProvider>
                  <ScrollToTop />
                  <ReferralTracker />
                  <PageTracker />
                  <ConnectionMonitor />
                  <MetaPixel />
                  <AppRoutes />
                  <CartDrawer />
                  <ConsentBanner />
                </CartProvider>
              </WishlistProvider>
            </AnalyticsConsentProvider>
          </AuthProvider>
        </QueryClientProvider>
      </BrowserRouter>
    </HelmetProvider>
  )
}

export default App

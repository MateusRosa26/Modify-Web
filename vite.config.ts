import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      'react': path.resolve(__dirname, './node_modules/react'),
      'react-dom': path.resolve(__dirname, './node_modules/react-dom'),
      '@': path.resolve(__dirname, './src'),
      '@components': path.resolve(__dirname, './src/components'),
      '@pages': path.resolve(__dirname, './src/pages'),
      '@hooks': path.resolve(__dirname, './src/hooks'),
      '@utils': path.resolve(__dirname, './src/utils'),
      '@lib': path.resolve(__dirname, './src/lib'),
      '@types': path.resolve(__dirname, './src/types'),
      '@assets': path.resolve(__dirname, './src/assets'),
      '@styles': path.resolve(__dirname, './src/styles'),
      '@contexts': path.resolve(__dirname, './src/contexts'),
      '@config': path.resolve(__dirname, './src/config'),
      '@constants': path.resolve(__dirname, './src/constants'),
    },
  },
  server: {
    port: 8080,
    host: 'localhost',
    open: true,
    strictPort: false
  },
  // Porta alternativa: 3001
  // Para usar, execute: npm run dev -- --port 3001
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules')) {
            if (id.includes('@supabase')) return 'supabase';
            if (id.includes('@tanstack')) return 'tanstack';
            // React, react-dom, scheduler e react-router-dom no mesmo chunk para evitar
            // "Cannot set properties of undefined (setting 'unstable_now')" (scheduler duplicado)
            if (id.includes('react-dom') || id.includes('react-router-dom') || id.includes('scheduler') || id.includes('node_modules/react/')) return 'react-vendor';
            if (id.includes('react-icons')) return 'icons';
            if (id.includes('recharts') || id.includes('d3-')) return 'recharts';
            if (id.includes('browser-image-compression')) return 'image-tools';
            return 'vendor';
          }
          // Dashboard analytics — chunk isolado (recharts, hooks, componentes pesados)
          if (id.includes('/components/dashboard/') || id.includes('/hooks/dashboard/') || id.includes('/utils/insights/')) return 'dashboard';
          if (id.includes('/pages/seller/') || id.includes('/pages/admin/') || id.includes('/components/analytics/')) return 'seller-admin';
          if (id.includes('/pages/blog/') || id.includes('/components/blog/') || id.includes('/hooks/blog/')) return 'blog';
        }
      }
    }
  }
})

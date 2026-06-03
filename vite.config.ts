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
            if (id.includes('heic2any') || id.includes('libheif')) return 'heic-decoder';
            return 'vendor';
          }
          // App chunks removidos (dashboard, seller-admin, blog).
          // Esses módulos agora são code-split automaticamente pelo Vite
          // via React.lazy() nas rotas (routes/index.tsx + routes/public.routes.tsx).
          // O manualChunks forçava módulos compartilhados (supabase client, hooks de auth,
          // ROUTES, validações) para os chunks nomeados, criando dependências
          // cruzadas que tornavam o CSS desses chunks render-blocking na home page.
        }
      }
    }
  }
})

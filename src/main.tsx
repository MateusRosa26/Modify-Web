import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@styles/index.css'
import App from './app/App.tsx'

// Definir __DEV__ para ambiente web (equivalente ao React Native)
declare global {
  const __DEV__: boolean;
}

// Definir __DEV__ baseado no NODE_ENV
(window as any).__DEV__ = import.meta.env.DEV || import.meta.env.MODE !== 'production';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

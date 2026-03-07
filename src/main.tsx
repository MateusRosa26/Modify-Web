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

// Quando o Vite falha ao carregar um chunk dinâmico (ex.: após um novo deploy que
// substituiu os hashes dos arquivos), recarregar a página uma vez para buscar a
// versão atual. Evita o erro "Failed to fetch dynamically imported module".
window.addEventListener('vite:preloadError', (event) => {
  // Previne que o erro borbulhe e quebre a UI
  event.preventDefault();
  // Flag para evitar loop infinito de reloads
  const key = 'vite_preload_error_reloaded';
  if (!sessionStorage.getItem(key)) {
    sessionStorage.setItem(key, '1');
    window.location.reload();
  }
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

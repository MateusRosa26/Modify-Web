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
// substituiu os hashes dos arquivos), recarregar a página para buscar a versão
// atual. Usa timestamp em vez de flag boolean para permitir reload novamente após
// 30s — cobre o caso de múltiplos deploys na mesma sessão sem entrar em loop se
// o servidor estiver quebrado de verdade.
window.addEventListener('vite:preloadError', (event) => {
  event.preventDefault();
  const key = 'vite_preload_error_last_reload';
  const last = Number(sessionStorage.getItem(key) || 0);
  const now = Date.now();
  if (now - last > 30_000) {
    sessionStorage.setItem(key, String(now));
    window.location.reload();
  }
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

/**
 * Componente que faz scroll para o topo da página sempre que a rota muda.
 * Exceção: se a navegação carrega `state.backgroundLocation` (padrão modal-with-URL
 * de modais legais), mantém o scroll atual para que a página de fundo não role
 * sob o modal sobreposto.
 */
export const ScrollToTop = () => {
  const location = useLocation();
  const isOverlayNavigation = Boolean(
    (location.state as { backgroundLocation?: unknown } | null)?.backgroundLocation
  );

  useEffect(() => {
    if (isOverlayNavigation) return;
    window.scrollTo({
      top: 0,
      left: 0,
      behavior: 'smooth'
    });
  }, [location.pathname, isOverlayNavigation]);

  return null;
};

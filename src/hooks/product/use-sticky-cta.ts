import { useState, useEffect, useCallback } from 'react';

export interface UseStickyCTAResult {
  isSticky: boolean;
  shouldShow: boolean;
  isMobile: boolean;
}

export function useStickyCTA(threshold: number = 200): UseStickyCTAResult {
  const [isSticky, setIsSticky] = useState(false);
  const [isMobile, setIsMobile] = useState(false);

  // Detectar breakpoint mobile
  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth < 768);
    };

    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  // Detectar scroll usando requestAnimationFrame para performance
  useEffect(() => {
    let rafId: number | null = null;
    let lastScrollY = window.scrollY;

    const handleScroll = () => {
      if (rafId) {
        cancelAnimationFrame(rafId);
      }

      rafId = requestAnimationFrame(() => {
        const currentScrollY = window.scrollY;
        
        // Só atualiza se houver mudança significativa (> 10px)
        if (Math.abs(currentScrollY - lastScrollY) > 10) {
          setIsSticky(currentScrollY > threshold);
          lastScrollY = currentScrollY;
        }

        rafId = null;
      });
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    
    // Verificar estado inicial
    setIsSticky(window.scrollY > threshold);

    return () => {
      window.removeEventListener('scroll', handleScroll);
      if (rafId) {
        cancelAnimationFrame(rafId);
      }
    };
  }, [threshold]);

  // shouldShow: apenas em mobile e quando scroll > threshold
  const shouldShow = isMobile && isSticky;

  return {
    isSticky,
    shouldShow,
    isMobile
  };
}

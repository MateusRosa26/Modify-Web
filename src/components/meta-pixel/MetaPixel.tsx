import React, { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { useCanTrackMetaPixel } from '@hooks/analytics/use-can-track-meta-pixel';
import { getMetaPixelId, isMetaPixelAvailable, trackMetaPixelEvent } from '@utils/meta-pixel';

const FB_EVENTS_URL = 'https://connect.facebook.net/en_US/fbevents.js';

/**
 * Inicializa o Meta Pixel apenas quando canTrack e VITE_META_PIXEL_ID estão definidos.
 * Dispara PageView na carga e em cada mudança de rota (SPA).
 * Deve ser renderizado dentro de AuthProvider e BrowserRouter.
 */
export const MetaPixel: React.FC = () => {
  const canTrack = useCanTrackMetaPixel();
  const pixelId = getMetaPixelId();
  const location = useLocation();
  const scriptInjected = useRef(false);
  const lastPathRef = useRef<string | null>(null);

  // Injetar script (stub + load) e init quando canTrack e pixelId estão ok
  useEffect(() => {
    if (!canTrack || !pixelId || scriptInjected.current) return;

    const injectScript = () => {
      if (typeof window === 'undefined') return;
      if (window.fbq) {
        scriptInjected.current = true;
        return;
      }

      const script = document.createElement('script');
      script.async = true;
      script.src = FB_EVENTS_URL;
      script.onload = () => {
        if (window.fbq) {
          window.fbq('init', pixelId);
          window.fbq('track', 'PageView');
        }
      };
      const first = document.getElementsByTagName('script')[0];
      if (first?.parentNode) first.parentNode.insertBefore(script, first);
      scriptInjected.current = true;
    };

    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', injectScript);
      return () => document.removeEventListener('DOMContentLoaded', injectScript);
    }
    injectScript();
  }, [canTrack, pixelId]);

  // PageView em cada mudança de rota (SPA)
  useEffect(() => {
    if (!canTrack || !isMetaPixelAvailable()) return;
    const path = location.pathname;
    if (lastPathRef.current === path) return;
    lastPathRef.current = path;
    trackMetaPixelEvent(canTrack, 'PageView');
  }, [canTrack, location.pathname]);

  return null;
};

import React, { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { useCanTrackMetaPixel } from '@hooks/analytics/use-can-track-meta-pixel';
import { getMetaPixelId, isMetaPixelAvailable, trackMetaPixelEvent } from '@utils/meta-pixel';

const FB_EVENTS_URL = 'https://connect.facebook.net/en_US/fbevents.js';
const isDev = import.meta.env.DEV;

/**
 * Meta Pixel: só carrega quando canTrack (logado ou consent) e VITE_META_PIXEL_ID definido.
 * Em dev, escreve no console para debug.
 */
export const MetaPixel: React.FC = () => {
  const canTrack = useCanTrackMetaPixel();
  const pixelId = getMetaPixelId();
  const location = useLocation();
  const scriptInjected = useRef(false);
  const lastPathRef = useRef<string | null>(null);

  useEffect(() => {
    if (!canTrack || !pixelId || scriptInjected.current) {
      if (isDev) {
        const reason = !canTrack ? 'canTrack=false (aceite o banner ou faça login)' : !pixelId ? 'VITE_META_PIXEL_ID não definido no build' : 'script já injetado';
        console.log('[Meta Pixel]', reason, { canTrack, hasPixelId: !!pixelId });
      }
      (window as unknown as { __META_PIXEL_DEBUG?: unknown }).__META_PIXEL_DEBUG = { canTrack, hasPixelId: !!pixelId, scriptInjected: scriptInjected.current };
      return;
    }

    const injectScript = () => {
      if (typeof window === 'undefined') return;
      // fbq já existe no head (index.html); só injetamos o script quando há consentimento
      if (!window.fbq) {
        if (isDev) console.warn('[Meta Pixel] fbq não encontrado no head (verifique index.html)');
        return;
      }
      if (document.querySelector(`script[src="${FB_EVENTS_URL}"]`)) {
        scriptInjected.current = true;
        if (isDev) console.log('[Meta Pixel] Script já presente, init já foi chamado');
        return;
      }

      const script = document.createElement('script');
      script.async = true;
      script.src = FB_EVENTS_URL;
      script.onload = () => {
        if (window.fbq) {
          window.fbq('init', pixelId);
          window.fbq('track', 'PageView');
          if (isDev) console.log('[Meta Pixel] Script carregado, init e PageView disparados');
        }
      };
      const first = document.getElementsByTagName('script')[0];
      if (first?.parentNode) first.parentNode.insertBefore(script, first);
      scriptInjected.current = true;
      if (isDev) console.log('[Meta Pixel] Script injetado, aguardando onload...');
    };
    (window as unknown as { __META_PIXEL_DEBUG?: unknown }).__META_PIXEL_DEBUG = { canTrack: true, hasPixelId: true, scriptInjected: true };
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', injectScript);
      return () => document.removeEventListener('DOMContentLoaded', injectScript);
    }
    injectScript();
  }, [canTrack, pixelId]);

  useEffect(() => {
    if (!canTrack || !isMetaPixelAvailable()) return;
    const path = location.pathname;
    if (lastPathRef.current === path) return;
    lastPathRef.current = path;
    trackMetaPixelEvent(canTrack, 'PageView');
  }, [canTrack, location.pathname]);

  return null;
};

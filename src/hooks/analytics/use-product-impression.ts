/**
 * Hook para rastrear impressões de produtos (quando o card fica visível na viewport).
 * Usa um IntersectionObserver compartilhado para performance.
 * Cada produto é rastreado no máximo uma vez por sessão.
 */

import { useEffect, useRef } from 'react';
import { useAnalyticsUnified } from './use-analytics-unified';
import { convertSellerIdForAnalytics } from '@utils/analytics/seller-id-converter';

// Set global para evitar impressões duplicadas na mesma sessão
const trackedImpressions = new Set<string>();

// Fila de impressões pendentes para batch
let impressionQueue: Array<{ productId: string; sellerId: string }> = [];
let flushTimer: ReturnType<typeof setTimeout> | null = null;

// Referência ao trackEvent que será setada pelo primeiro hook montado
let sharedTrackEvent: ((data: any) => void) | null = null;

function flushImpressions() {
  if (impressionQueue.length === 0 || !sharedTrackEvent) return;

  const batch = impressionQueue.splice(0);
  for (const item of batch) {
    sharedTrackEvent({
      event_type: 'product_impression' as any,
      product_id: item.productId,
      seller_id: item.sellerId,
    });
  }
}

function queueImpression(productId: string, sellerId: string) {
  impressionQueue.push({ productId, sellerId });

  // Flush a cada 1s para agrupar impressões próximas (scroll)
  if (flushTimer) clearTimeout(flushTimer);
  flushTimer = setTimeout(flushImpressions, 1000);
}

/**
 * Retorna um ref para o elemento do card.
 * Quando o card fica 50%+ visível por 500ms, dispara product_impression.
 */
export function useProductImpression(productId: string, sellerProfileId: string | undefined) {
  const cardRef = useRef<HTMLElement | null>(null);
  const { trackEvent } = useAnalyticsUnified();

  // Manter referência global ao trackEvent
  useEffect(() => {
    sharedTrackEvent = trackEvent;
  }, [trackEvent]);

  useEffect(() => {
    const el = cardRef.current;
    if (!el || !productId || !sellerProfileId) return;
    if (trackedImpressions.has(productId)) return;

    let timeoutId: ReturnType<typeof setTimeout> | null = null;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry.isIntersecting) {
          // Esperar 500ms visível antes de contar como impressão
          timeoutId = setTimeout(async () => {
            if (trackedImpressions.has(productId)) return;
            trackedImpressions.add(productId);

            const userId = await convertSellerIdForAnalytics(sellerProfileId);
            if (userId) {
              queueImpression(productId, userId);
            }

            observer.disconnect();
          }, 500);
        } else if (timeoutId) {
          clearTimeout(timeoutId);
          timeoutId = null;
        }
      },
      { threshold: 0.5 }
    );

    observer.observe(el);

    return () => {
      observer.disconnect();
      if (timeoutId) clearTimeout(timeoutId);
    };
  }, [productId, sellerProfileId]);

  return cardRef;
}

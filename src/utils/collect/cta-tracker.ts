// Single delegated click listener that emits cta_click whenever the click
// target's ancestor chain contains an element with [data-cta-id].

import { enqueueEventWithEnrichment } from './event-queue';

let installed = false;

function onClick(e: MouseEvent): void {
  const target = e.target as Element | null;
  if (!target || typeof (target as Element).closest !== 'function') return;
  const host = (target as Element).closest('[data-cta-id]') as HTMLElement | null;
  if (!host) return;
  const ctaId = host.dataset.ctaId;
  if (!ctaId) return;
  const raw = (host.innerText || host.textContent || '').replace(/\s+/g, ' ').trim();
  enqueueEventWithEnrichment({
    event_type: 'cta_click',
    cta_id: ctaId,
    event_data: { text: raw.slice(0, 60), tag: host.tagName.toLowerCase() },
  });
}

export function installCtaTracker(): void {
  if (installed || typeof document === 'undefined') return;
  installed = true;
  document.addEventListener('click', onClick, { capture: true });
}

export function __resetCtaTrackerForTests(): void {
  if (typeof document !== 'undefined') {
    document.removeEventListener('click', onClick, { capture: true });
  }
  installed = false;
}

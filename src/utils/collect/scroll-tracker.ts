// Tracks how far the user scrolls on the current page and emits
// scroll_milestone once per threshold (25, 50, 75, 100). State is reset
// on every route change by PageTracker via resetScrollTracker().
//
// IntersectionObserver was rejected because lazy-loaded sections change
// document.body height after sentinels are placed, leading to false
// positives. A throttled scroll listener computing the depth from
// scrollY + innerHeight / scrollHeight is simpler and behaves correctly
// across dynamic-height pages.

import { enqueueEventWithEnrichment } from './event-queue';

const THRESHOLDS = [25, 50, 75, 100] as const;
type Threshold = typeof THRESHOLDS[number];

let fired = new Set<Threshold>();
let installed = false;
let rafScheduled = false;

function depthPercent(): number {
  const sh = document.documentElement.scrollHeight || 1;
  const ih = window.innerHeight || 0;
  const sy = window.scrollY || 0;
  if (sh <= ih) return 100;
  return ((sy + ih) / sh) * 100;
}

function emit(t: Threshold): void {
  if (fired.has(t)) return;
  fired.add(t);
  enqueueEventWithEnrichment({ event_type: 'scroll_milestone', scroll_depth: t });
}

function checkAndEmit(): void {
  const d = depthPercent();
  for (const t of THRESHOLDS) if (d >= t) emit(t);
}

function onScroll(): void {
  if (rafScheduled) return;
  rafScheduled = true;
  requestAnimationFrame(() => {
    rafScheduled = false;
    checkAndEmit();
  });
}

export function installScrollTracker(): void {
  if (installed || typeof window === 'undefined') return;
  installed = true;
  window.addEventListener('scroll', onScroll, { passive: true });
  // Initial check handles short pages and pages already scrolled past thresholds
  // (e.g. after back navigation that restores scroll position).
  checkAndEmit();
}

export function resetScrollTracker(): void {
  fired = new Set();
}

export function __uninstallScrollTrackerForTests(): void {
  if (typeof window !== 'undefined') {
    window.removeEventListener('scroll', onScroll);
  }
  installed = false;
  fired = new Set();
  rafScheduled = false;
}

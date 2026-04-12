// Analytics initialization — call once on app startup
// Captures session, UTM source, device type, starts event queue

import { getSessionId } from './session';
import { captureUtmParams, getUtmSource } from './utm';
import { getDeviceType, type DeviceType } from './device';
import { startFlushTimer } from './event-queue';

const VISITOR_KEY = 'modify_visitor_id';
// Stays true for entire first session — the behavior hook deduplicates by session_id
let isFirstVisit = false;

let initialized = false;
let cachedDeviceType: DeviceType | null = null;

export function initAnalytics(): void {
  if (initialized) return;
  initialized = true;

  // 1. Generate/recover session ID
  getSessionId();

  // 2. Detect first visit (persistent visitor ID in localStorage)
  try {
    if (!localStorage.getItem(VISITOR_KEY)) {
      localStorage.setItem(VISITOR_KEY, crypto.randomUUID());
      isFirstVisit = true;
    }
  } catch {
    // Private browsing or restricted context — skip visitor tracking
  }

  // 3. Capture UTM source from URL
  captureUtmParams();

  // 4. Detect device type (cache it)
  cachedDeviceType = getDeviceType();

  // 5. Start flush timer for event queue
  startFlushTimer();
}

// Get enrichment data to inject into every analytics event
export function getAnalyticsEnrichment(): Record<string, unknown> {
  const utmSource = getUtmSource();

  return {
    session_id: getSessionId(),
    device_type: cachedDeviceType || getDeviceType(),
    is_first_visit: isFirstVisit,
    referrer: typeof document !== 'undefined' ? document.referrer : undefined,
    ...(utmSource ? { utm_source: utmSource } : {}),
  };
}

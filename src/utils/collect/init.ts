// Analytics initialization — call once on app startup.
// Captures session, visitor id, all UTMs, device type. Starts the flush timer.

import { getSessionId } from './session';
import { captureUtmParams, getUtm } from './utm';
import { getDeviceType, type DeviceType } from './device';
import { startFlushTimer } from './event-queue';
import { getCurrentUserId } from './user-context';

const VISITOR_KEY = 'modify_visitor_id';

let initialized = false;
let isFirstVisit = false;
let cachedDeviceType: DeviceType | null = null;
let cachedVisitorId: string | null = null;

export function initAnalytics(): void {
  if (initialized) return;
  initialized = true;

  getSessionId();

  try {
    let id = localStorage.getItem(VISITOR_KEY);
    if (!id) {
      id = crypto.randomUUID();
      localStorage.setItem(VISITOR_KEY, id);
      isFirstVisit = true;
    }
    cachedVisitorId = id;
  } catch {
    cachedVisitorId = crypto.randomUUID(); // ephemeral fallback
  }

  captureUtmParams();
  cachedDeviceType = getDeviceType();
  startFlushTimer();
}

export function getVisitorId(): string {
  if (!cachedVisitorId) initAnalytics();
  return cachedVisitorId!;
}

export function getAnalyticsEnrichment(): Record<string, unknown> {
  const utm = getUtm();
  return {
    session_id: getSessionId(),
    visitor_id: getVisitorId(),
    user_id: getCurrentUserId(),
    device_type: cachedDeviceType || getDeviceType(),
    is_first_visit: isFirstVisit,
    referrer: typeof document !== 'undefined' ? document.referrer : undefined,
    ...utm,
  };
}

// Analytics initialization — call once on app startup
// Captures session, UTM, device info, starts event queue

import { getSessionId } from './session';
import { captureUtmParams, getUtmData } from './utm';
import { getDeviceInfo, type DeviceInfo } from './device';
import { startFlushTimer } from './event-queue';

let initialized = false;
let cachedDeviceInfo: DeviceInfo | null = null;

export function initAnalytics(): void {
  if (initialized) return;
  initialized = true;

  // 1. Generate/recover session ID
  getSessionId();

  // 2. Capture UTM params from URL
  captureUtmParams();

  // 3. Detect device info (cache it)
  cachedDeviceInfo = getDeviceInfo();

  // 4. Start flush timer for event queue
  startFlushTimer();
}

// Get enrichment data to inject into every analytics event
export function getAnalyticsEnrichment(): Record<string, unknown> {
  const device = cachedDeviceInfo || getDeviceInfo();
  const utm = getUtmData();

  return {
    session_id: getSessionId(),
    device_type: device.device_type,
    browser: device.browser,
    os: device.os,
    screen_size: device.screen_size,
    referrer: typeof document !== 'undefined' ? document.referrer : undefined,
    ...utm,
  };
}

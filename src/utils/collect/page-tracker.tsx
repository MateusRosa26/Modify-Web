// PageTracker: side-effect React component placed inside <BrowserRouter>.
// On first mount: emits page_view for the current pathname.
// On pathname change: emits page_exit (prev path, with duration_ms),
//                     page_view (new path), and resets scroll-tracker.
// On pagehide / visibilitychange→hidden: emits page_exit with duration_ms.
// Also installs the singleton CTA + scroll trackers on first mount.

import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { enqueueEventWithEnrichment } from './event-queue';
import { installScrollTracker, resetScrollTracker } from './scroll-tracker';
import { installCtaTracker } from './cta-tracker';

export function PageTracker(): null {
  const { pathname } = useLocation();
  const prevPath = useRef<string | null>(null);
  const viewStart = useRef<number>(Date.now());
  const sideTrackersInstalled = useRef(false);

  useEffect(() => {
    if (!sideTrackersInstalled.current) {
      installCtaTracker();
      installScrollTracker();
      sideTrackersInstalled.current = true;
    }

    if (prevPath.current === pathname) return;

    if (prevPath.current !== null) {
      enqueueEventWithEnrichment({
        event_type: 'page_exit',
        page_path: prevPath.current,
        duration_ms: Date.now() - viewStart.current,
      });
    }

    enqueueEventWithEnrichment({ event_type: 'page_view', page_path: pathname });
    resetScrollTracker();
    viewStart.current = Date.now();
    prevPath.current = pathname;
  }, [pathname]);

  useEffect(() => {
    function fireExit() {
      if (prevPath.current === null) return;
      enqueueEventWithEnrichment({
        event_type: 'page_exit',
        page_path: prevPath.current,
        duration_ms: Date.now() - viewStart.current,
      });
    }
    function onVisibility() {
      if (document.visibilityState === 'hidden') fireExit();
    }
    window.addEventListener('pagehide', fireExit);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('pagehide', fireExit);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  return null;
}

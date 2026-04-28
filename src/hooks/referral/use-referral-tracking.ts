/**
 * useReferralTracking — Global hook for referral link detection.
 * Detects ?ref=CODE in URL, saves to localStorage (7-day expiry),
 * registers visit in referral_tracking, cleans URL.
 *
 * Usage: Place <ReferralTracker /> inside BrowserRouter in App.tsx.
 */

import { useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { supabase } from '@lib/supabase';
import { enqueueEventWithEnrichment } from '@utils/collect/event-queue';

const STORAGE_KEY = 'modify_referral';
const EXPIRY_DAYS = 7;

interface StoredReferral {
  code: string;
  landed_at: string;
  expires_at: string;
}

/**
 * Get the saved referral code from localStorage.
 * Returns null if not found or expired.
 * Used by checkout to pre-fill the code field.
 */
export function getSavedReferralCode(): string | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;

    const stored: StoredReferral = JSON.parse(raw);
    if (new Date(stored.expires_at) <= new Date()) {
      localStorage.removeItem(STORAGE_KEY);
      return null;
    }

    return stored.code;
  } catch {
    return null;
  }
}

/**
 * Clear the saved referral code from localStorage.
 * Called after a successful order with the referral code applied.
 */
export function clearSavedReferralCode(): void {
  localStorage.removeItem(STORAGE_KEY);
}

export function useReferralTracking(): void {
  const [searchParams] = useSearchParams();

  useEffect(() => {
    const refCode = searchParams.get('ref');
    if (!refCode) return;

    const code = refCode.trim().toUpperCase();
    if (!code) return;

    // Save to localStorage with 7-day expiry
    const now = new Date();
    const expiresAt = new Date(now.getTime() + EXPIRY_DAYS * 24 * 60 * 60 * 1000);

    const stored: StoredReferral = {
      code,
      landed_at: now.toISOString(),
      expires_at: expiresAt.toISOString(),
    };

    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(stored));
    } catch {
      // localStorage full or blocked — continue without saving
    }

    // Generate anonymous visitor ID (reuse existing or create new)
    let visitorId: string;
    try {
      visitorId = localStorage.getItem('modify_visitor_id') || crypto.randomUUID();
      localStorage.setItem('modify_visitor_id', visitorId);
    } catch {
      visitorId = crypto.randomUUID();
    }

    // Register visit in referral_tracking (fire-and-forget, non-blocking)
    // Unique constraint on (referral_code, visitor_id) prevents spam — duplicate silently ignored
    supabase
      .from('referral_tracking')
      .upsert(
        {
          referral_code: code,
          visitor_id: visitorId,
          landed_at: now.toISOString(),
          expires_at: expiresAt.toISOString(),
        },
        { onConflict: 'referral_code,visitor_id', ignoreDuplicates: true },
      )
      .then(({ error }) => {
        if (error) console.error('[Referral] Failed to track visit:', error.message);
      });

    // Phase 1 spec: emite referral_visit pelo novo pipeline para que o overhaul
    // de analytics (visitor_profile/session/events) tenha o sinal de aquisição.
    enqueueEventWithEnrichment({
      event_type: 'referral_visit',
      event_data: { referral_code: code },
    });

    // Remove ?ref= from URL without page reload (avoid react-router re-renders)
    const url = new URL(window.location.href);
    url.searchParams.delete('ref');
    window.history.replaceState({}, '', url.pathname + (url.search || '') + url.hash);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // Run once on mount only — intentionally excludes searchParams to avoid re-execution on URL changes
}

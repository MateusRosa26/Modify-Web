# Referral System Part 2: Referral Tracking — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Create a global hook that detects `?ref=CODE` in the URL, saves the referral code to localStorage with 7-day expiry, registers the visit in `referral_tracking`, and cleans the URL. Also expose a function to retrieve the stored code for use in checkout.

**Architecture:** Single hook `useReferralTracking` runs inside BrowserRouter in App.tsx. It reads the URL on mount, saves to localStorage, inserts into `referral_tracking` via Supabase anon client, and removes `?ref=` via `history.replaceState`. A separate utility function `getSavedReferralCode()` reads from localStorage for checkout use.

**Tech Stack:** React 19, localStorage, Supabase JS client (anon), URLSearchParams

**Spec:** `docs/superpowers/specs/2026-04-01-referral-affiliate-system-design.md` — Fluxo D

---

### Task 1: Create the referral tracking hook and utility

**Files:**
- Create: `src/hooks/referral/use-referral-tracking.ts`

- [ ] **Step 1: Create the hook file**

```typescript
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
  const [searchParams, setSearchParams] = useSearchParams();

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
    supabase
      .from('referral_tracking')
      .insert({
        referral_code: code,
        visitor_id: visitorId,
        landed_at: now.toISOString(),
        expires_at: expiresAt.toISOString(),
      })
      .then(({ error }) => {
        if (error) console.error('[Referral] Failed to track visit:', error.message);
      });

    // Remove ?ref= from URL without page reload
    const newParams = new URLSearchParams(searchParams);
    newParams.delete('ref');
    setSearchParams(newParams, { replace: true });
  }, []); // Run once on mount only
}
```

- [ ] **Step 2: Verify TypeScript compiles**

Run: `npx tsc --noEmit`
Expected: No errors

- [ ] **Step 3: Commit**

```bash
git add src/hooks/referral/use-referral-tracking.ts
git commit -m "feat(referral): add useReferralTracking hook and getSavedReferralCode utility"
```

---

### Task 2: Integrate hook into App.tsx

**Files:**
- Modify: `src/app/App.tsx`

- [ ] **Step 1: Create a thin wrapper component and add to App**

We need a component (not just a hook call) because `useReferralTracking` uses `useSearchParams` which requires being inside `BrowserRouter`. Add the import and component:

Add import at top of file (after line 15):

```typescript
import { useReferralTracking } from '@hooks/referral/use-referral-tracking';
```

Add a thin component before the `App` function (before line 58):

```typescript
/** Referral link tracker — must be inside BrowserRouter */
function ReferralTracker() {
  useReferralTracking();
  return null;
}
```

Add `<ReferralTracker />` inside the provider stack, right after `<ScrollToTop />` (line 68):

```tsx
<ScrollToTop />
<ReferralTracker />
<ConnectionMonitor />
```

- [ ] **Step 2: Verify build passes**

Run: `npx tsc --noEmit`
Expected: No errors

- [ ] **Step 3: Verify full build**

Run: `npm run build`
Expected: Build succeeds

- [ ] **Step 4: Commit**

```bash
git add src/app/App.tsx
git commit -m "feat(referral): integrate ReferralTracker in App.tsx"
```

---

### Task 3: Manual testing

- [ ] **Step 1: Test referral link detection**

1. Run `npm run dev`
2. Navigate to `http://localhost:8080/?ref=TESTE123`
3. Verify:
   - URL changes to `http://localhost:8080/` (no `?ref=`)
   - In browser console: no errors
   - In Application > localStorage: `modify_referral` key with `{"code":"TESTE123","landed_at":"...","expires_at":"..."}`
   - In Application > localStorage: `modify_visitor_id` key exists

- [ ] **Step 2: Test getSavedReferralCode**

In browser console:
```javascript
// Should return "TESTE123"
JSON.parse(localStorage.getItem('modify_referral')).code
```

- [ ] **Step 3: Test expiry**

In browser console:
```javascript
// Manually set expired referral
localStorage.setItem('modify_referral', JSON.stringify({
  code: 'EXPIRED',
  landed_at: '2020-01-01T00:00:00Z',
  expires_at: '2020-01-08T00:00:00Z'
}));
// Reload page, the expired code should be cleaned up on next getSavedReferralCode() call
```

- [ ] **Step 4: Verify database insert**

Check `referral_tracking` table in Supabase Dashboard — should have a row with `referral_code = 'TESTE123'`.

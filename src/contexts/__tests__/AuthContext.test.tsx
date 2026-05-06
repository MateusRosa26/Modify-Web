import React from 'react';
import { render, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { AuthProvider, useAuth } from '../AuthContext';
import { getCurrentUserId, setCurrentUserId } from '@utils/collect/user-context';

type AuthListener = (event: string, session: any) => void;
const listeners: AuthListener[] = [];

vi.mock('../../lib/supabase', () => ({
  supabase: {
    auth: {
      getSession: vi.fn().mockResolvedValue({ data: { session: null } }),
      onAuthStateChange: (cb: AuthListener) => {
        listeners.push(cb);
        return { data: { subscription: { unsubscribe: vi.fn() } } };
      },
    },
  },
}));

const fire = (event: string, session: any) => {
  for (const l of [...listeners]) l(event, session);
};

const Probe: React.FC = () => {
  useAuth();
  return null;
};

describe('AuthContext + user-context sync', () => {
  beforeEach(() => {
    setCurrentUserId(null);
    listeners.length = 0;
  });

  it('sets user_id when auth state changes to signed-in', async () => {
    render(<AuthProvider><Probe /></AuthProvider>);
    await waitFor(() => expect(listeners.length).toBeGreaterThan(0));
    fire('SIGNED_IN', { user: { id: 'user-xyz' } });
    await waitFor(() => expect(getCurrentUserId()).toBe('user-xyz'));
  });

  it('clears user_id on sign out', async () => {
    setCurrentUserId('user-xyz');
    render(<AuthProvider><Probe /></AuthProvider>);
    await waitFor(() => expect(listeners.length).toBeGreaterThan(0));
    fire('SIGNED_OUT', null);
    await waitFor(() => expect(getCurrentUserId()).toBeNull());
  });

  it('initializes user_id from getSession() on mount', async () => {
    const supabaseMod = await import('../../lib/supabase');
    (supabaseMod.supabase.auth.getSession as any).mockResolvedValueOnce({
      data: { session: { user: { id: 'user-init' } } },
    });
    render(<AuthProvider><Probe /></AuthProvider>);
    await waitFor(() => expect(getCurrentUserId()).toBe('user-init'));
  });
});

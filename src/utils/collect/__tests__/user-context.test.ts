import { describe, it, expect, beforeEach } from 'vitest';
import { setCurrentUserId, getCurrentUserId } from '../user-context';

describe('user-context', () => {
  beforeEach(() => {
    setCurrentUserId(null);
  });

  it('returns null when nothing was set', () => {
    expect(getCurrentUserId()).toBeNull();
  });

  it('returns the value set via setCurrentUserId', () => {
    setCurrentUserId('user-123');
    expect(getCurrentUserId()).toBe('user-123');
  });

  it('clears when set to null', () => {
    setCurrentUserId('user-123');
    setCurrentUserId(null);
    expect(getCurrentUserId()).toBeNull();
  });
});

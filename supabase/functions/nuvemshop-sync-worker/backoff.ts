// Mirror de src/utils/nuvemshop/sync/backoff.ts — manter em sync.
const SCHEDULE_MS = [
  60_000,
  5 * 60_000,
  15 * 60_000,
  60 * 60_000,
  6 * 60 * 60_000,
] as const;

export function calculateBackoffMs(attempts: number): number {
  if (attempts < 0) return SCHEDULE_MS[0];
  if (attempts >= SCHEDULE_MS.length) return SCHEDULE_MS[SCHEDULE_MS.length - 1];
  return SCHEDULE_MS[attempts];
}

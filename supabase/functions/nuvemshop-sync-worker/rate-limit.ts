// Mirror de src/utils/nuvemshop/sync/rate-limit.ts — manter em sync.
export interface RateLimitInfo {
  limit: number;
  remaining: number;
  resetMs: number;
}

export function parseRateLimitHeaders(headers: Headers): RateLimitInfo | null {
  const limit = headers.get('x-rate-limit-limit');
  const remaining = headers.get('x-rate-limit-remaining');
  const reset = headers.get('x-rate-limit-reset');
  if (!limit || !remaining || !reset) return null;
  return {
    limit: Number(limit),
    remaining: Number(remaining),
    resetMs: Number(reset),
  };
}

export function shouldPause(info: RateLimitInfo, threshold = 5): boolean {
  return info.remaining < threshold;
}

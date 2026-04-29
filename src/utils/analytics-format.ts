/**
 * Formatting helpers shared across the admin analytics pages.
 */

const PROTOCOL_AND_HOST_RX = /^https?:\/\/[^/]+/i;

/**
 * Strip protocol + host from a stored URL/path so dashboards show only the path.
 * Examples:
 *   "http://localhost:8080/produto/abc"  -> "/produto/abc"
 *   "https://www.modifybr.com.br/cart"   -> "/cart"
 *   "/cart"                              -> "/cart"
 *   ""                                   -> "—"
 *   null                                 -> "—"
 *
 * Truncates to {maxLen} characters with an ellipsis if needed (default 60).
 */
export function formatPath(input: string | null | undefined, maxLen = 60): string {
  if (input === null || input === undefined || input === '') return '—';
  let path = input.replace(PROTOCOL_AND_HOST_RX, '');
  if (path === '') path = '/';
  if (path.length <= maxLen) return path;
  return path.slice(0, maxLen - 1) + '…';
}

/**
 * Format an ISO date string as pt-BR "DD/MM, HH:mm".
 */
export function formatShortDateTime(iso: string): string {
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(iso));
}

/**
 * Format an ISO date string as pt-BR "DD/MM/YYYY HH:mm".
 */
export function formatLongDateTime(iso: string): string {
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(iso));
}

/**
 * Format a duration in seconds as a compact pt-BR string.
 *  - null/undefined -> "—"
 *  - <60s           -> "{N}s"
 *  - <3600s         -> "{m}m {s}s"
 *  - else           -> "{h}h {m}m"
 */
export function formatDurationSeconds(s: number | null | undefined): string {
  if (s === null || s === undefined) return '—';
  if (s < 60) return `${s}s`;
  if (s < 3600) return `${Math.floor(s / 60)}m ${s % 60}s`;
  return `${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60)}m`;
}

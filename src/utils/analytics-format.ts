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

const PT_PLURALIZE = {
  hour: (n: number) => n === 1 ? 'hora' : 'horas',
  day:  (n: number) => n === 1 ? 'dia'  : 'dias',
  week: (n: number) => n === 1 ? 'semana' : 'semanas',
};

function startOfDay(d: Date): Date {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

export function formatRelativeTime(ts: number | string, now: number = Date.now()): string {
  const t = typeof ts === 'string' ? new Date(ts).getTime() : ts;
  if (!Number.isFinite(t)) return '—';
  const diff = now - t;

  // Same-day, recent: minutes/hours
  if (diff < 60_000) return 'agora';
  if (diff < 3600_000) return `há ${Math.floor(diff / 60_000)} min`;

  const dTs = new Date(t);
  const dNow = new Date(now);
  const dayDiff = Math.round((startOfDay(dNow).getTime() - startOfDay(dTs).getTime()) / (24 * 3600_000));

  if (dayDiff <= 0) {
    // Same calendar day, more than 1h ago
    const h = Math.floor(diff / 3600_000);
    return `há ${h} ${PT_PLURALIZE.hour(h)}`;
  }
  if (dayDiff === 1) {
    return `ontem ${String(dTs.getHours()).padStart(2, '0')}:${String(dTs.getMinutes()).padStart(2, '0')}`;
  }
  if (dayDiff < 14) {
    return `há ${dayDiff} ${PT_PLURALIZE.day(dayDiff)}`;
  }
  const weeks = Math.floor(dayDiff / 7);
  return `há ${weeks} ${PT_PLURALIZE.week(weeks)}`;
}

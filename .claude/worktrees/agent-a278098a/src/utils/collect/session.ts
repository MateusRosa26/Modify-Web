// Session management for analytics tracking
// Uses sessionStorage — anonymous, doesn't persist across sessions

const SESSION_KEY = 'modify_analytics_session';
const SESSION_START_KEY = 'modify_analytics_session_start';

export function getSessionId(): string {
  let sessionId = sessionStorage.getItem(SESSION_KEY);
  if (!sessionId) {
    sessionId = crypto.randomUUID();
    sessionStorage.setItem(SESSION_KEY, sessionId);
    sessionStorage.setItem(SESSION_START_KEY, Date.now().toString());
  }
  return sessionId;
}

export function getSessionDurationMs(): number {
  const start = sessionStorage.getItem(SESSION_START_KEY);
  if (!start) return 0;
  return Date.now() - parseInt(start, 10);
}

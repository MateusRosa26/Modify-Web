import { describe, it, expect } from 'vitest';
import { escapeHtml, sanitizeUrl } from '../escape-html';

describe('escapeHtml', () => {
  it('escapes HTML special characters', () => {
    expect(escapeHtml('Hello <b>World</b>')).toBe('Hello &lt;b&gt;World&lt;/b&gt;');
  });

  it('escapes ampersands', () => {
    expect(escapeHtml('A & B')).toBe('A &amp; B');
  });

  it('escapes quotes', () => {
    expect(escapeHtml('"test" & \'value\'')).toBe('&quot;test&quot; &amp; &#039;value&#039;');
  });

  it('returns empty string for empty input', () => {
    expect(escapeHtml('')).toBe('');
  });

  it('passes through safe strings unchanged', () => {
    expect(escapeHtml('Hello World 123')).toBe('Hello World 123');
  });

  it('handles null/undefined gracefully', () => {
    expect(escapeHtml(null as unknown as string)).toBe('');
    expect(escapeHtml(undefined as unknown as string)).toBe('');
  });
});

describe('sanitizeUrl', () => {
  it('allows https URLs', () => {
    expect(sanitizeUrl('https://www.modifybr.com.br')).toBe('https://www.modifybr.com.br');
  });

  it('allows http URLs', () => {
    expect(sanitizeUrl('http://localhost:8080')).toBe('http://localhost:8080');
  });

  it('allows mailto URLs', () => {
    expect(sanitizeUrl('mailto:test@modifybr.com')).toBe('mailto:test@modifybr.com');
  });

  it('rejects javascript: URLs', () => {
    expect(sanitizeUrl('javascript:alert(1)')).toBe('#');
  });

  it('rejects data: URLs', () => {
    expect(sanitizeUrl('data:text/html,<h1>hi</h1>')).toBe('#');
  });

  it('rejects relative URLs', () => {
    expect(sanitizeUrl('/user/orders')).toBe('#');
  });

  it('rejects empty strings', () => {
    expect(sanitizeUrl('')).toBe('#');
  });

  it('rejects malformed URLs', () => {
    expect(sanitizeUrl('not a url at all')).toBe('#');
  });
});

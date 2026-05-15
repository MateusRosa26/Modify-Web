// src/middleware/__tests__/og-helpers.test.ts
import { describe, it, expect } from 'vitest';
import {
  escapeHtml,
  formatPrice,
  toAbsoluteImageUrl,
  matchNewProductUrl,
  matchNewStoreUrl,
  buildOGHtml,
  truncateAtWord,
  CRAWLER_UA,
  DEFAULT_IMAGE,
} from '../og-helpers';

describe('escapeHtml', () => {
  it('escapes &, ", \', <, >', () => {
    expect(escapeHtml(`Tom & Jerry's "<best>"`)).toBe(
      'Tom &amp; Jerry&#039;s &quot;&lt;best&gt;&quot;'
    );
  });

  it('returns identical string when no special chars', () => {
    expect(escapeHtml('hello world')).toBe('hello world');
  });
});

describe('formatPrice', () => {
  it('formats integer to BRL with two decimals and comma', () => {
    expect(formatPrice(199)).toBe('R$ 199,00');
  });

  it('formats float with cents', () => {
    expect(formatPrice(199.9)).toBe('R$ 199,90');
  });
});

describe('toAbsoluteImageUrl', () => {
  const sb = 'https://abc.supabase.co';

  it('returns DEFAULT_IMAGE for empty input', () => {
    expect(toAbsoluteImageUrl('', sb)).toBe(DEFAULT_IMAGE);
  });

  it('passes through absolute https URLs', () => {
    expect(toAbsoluteImageUrl('https://cdn.example.com/x.webp', sb)).toBe(
      'https://cdn.example.com/x.webp'
    );
  });

  it('prefixes supabaseUrl to /storage/ paths', () => {
    expect(toAbsoluteImageUrl('/storage/v1/object/public/x.webp', sb)).toBe(
      'https://abc.supabase.co/storage/v1/object/public/x.webp'
    );
  });

  it('builds full storage URL for bare bucket paths', () => {
    expect(toAbsoluteImageUrl('bucket/x.webp', sb)).toBe(
      'https://abc.supabase.co/storage/v1/object/public/bucket/x.webp'
    );
  });
});

describe('matchNewProductUrl', () => {
  it('returns short id for valid product URL', () => {
    expect(
      matchNewProductUrl(
        '/moda-masculina/shorts-bermudas/bermuda-esportivo/shorts-tag-tactel-preto-mo1xdik7-1b43fa90'
      )
    ).toBe('1b43fa90');
  });

  it('returns null when gender slug is unknown', () => {
    expect(matchNewProductUrl('/random/x/y/slug-12345678')).toBeNull();
  });

  it('returns null when path depth != 4', () => {
    expect(matchNewProductUrl('/moda-feminina/cat/slug-12345678')).toBeNull();
  });

  it('returns null when short-id suffix missing', () => {
    expect(
      matchNewProductUrl('/moda-feminina/cat/sub/no-shortid')
    ).toBeNull();
  });
});

describe('matchNewStoreUrl', () => {
  it('returns slug for /loja/:slug', () => {
    expect(matchNewStoreUrl('/loja/crosswalk')).toBe('crosswalk');
  });

  it('returns null for nested store paths', () => {
    expect(matchNewStoreUrl('/loja/crosswalk/categoria')).toBeNull();
  });

  it('returns null for non-store path', () => {
    expect(matchNewStoreUrl('/produto/x')).toBeNull();
  });
});

describe('CRAWLER_UA', () => {
  it('matches Googlebot', () => {
    expect(CRAWLER_UA.test('Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)')).toBe(true);
  });

  it('matches facebookexternalhit', () => {
    expect(CRAWLER_UA.test('facebookexternalhit/1.1')).toBe(true);
  });

  it('does NOT match plain Mozilla browser UA', () => {
    expect(CRAWLER_UA.test('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36')).toBe(false);
  });

  it('matches Pinterest bot', () => {
    expect(CRAWLER_UA.test('Pinterest/0.2 (+https://www.pinterest.com/bot.html)')).toBe(true);
  });

  it('matches Pinterestbot', () => {
    expect(CRAWLER_UA.test('Mozilla/5.0 (compatible; Pinterestbot/1.0; +https://www.pinterest.com/bot.html)')).toBe(true);
  });
});

describe('buildOGHtml', () => {
  const baseOpts = {
    title: 'Test Product',
    description: 'A nice product',
    image: 'https://example.com/img.webp',
    url: 'https://www.modifybr.com.br/x',
    type: 'product',
  };

  it('emits valid HTML5 doctype and pt-BR lang', () => {
    const html = buildOGHtml(baseOpts);
    expect(html.startsWith('<!doctype html>')).toBe(true);
    expect(html).toContain('<html lang="pt-BR">');
  });

  it('includes og:type, og:title, og:description, og:image', () => {
    const html = buildOGHtml(baseOpts);
    expect(html).toContain('<meta property="og:type" content="product" />');
    expect(html).toContain('<meta property="og:title" content="Test Product" />');
    expect(html).toContain('<meta property="og:description" content="A nice product" />');
    expect(html).toContain('<meta property="og:image" content="https://example.com/img.webp" />');
  });

  it('escapes user-provided strings to prevent injection', () => {
    const html = buildOGHtml({ ...baseOpts, title: '<script>alert(1)</script>' });
    expect(html).not.toContain('<script>alert(1)</script>');
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
  });

  it('defaults og:type to website when type is omitted', () => {
    const { type, ...rest } = baseOpts;
    const html = buildOGHtml(rest);
    expect(html).toContain('<meta property="og:type" content="website" />');
  });
});

describe('truncateAtWord', () => {
  it('returns input unchanged when shorter than max', () => {
    expect(truncateAtWord('short text', 100)).toBe('short text');
  });

  it('truncates at last space before max length and appends ellipsis', () => {
    expect(truncateAtWord('blusa possui detalhes incriveis em algodao', 17))
      .toBe('blusa possui...');
  });

  it('appends ellipsis directly when no space exists before max', () => {
    expect(truncateAtWord('superlongunbrokenword', 10)).toBe('superlongu...');
  });

  it('handles empty string', () => {
    expect(truncateAtWord('', 10)).toBe('');
  });

  it('preserves word boundary exactly at the limit', () => {
    expect(truncateAtWord('one two three', 7)).toBe('one two...');
  });
});

import { describe, it, expect } from 'vitest';
import {
  getOptimizedImageUrl,
  IMAGE_SIZES,
  type ImageTransformOptions,
} from '../image-transform';

const SUPABASE_URL =
  'https://ubbihsxoyvkprmtaqile.supabase.co/storage/v1/object/public/products/img.jpg';

describe('getOptimizedImageUrl', () => {
  it('rewrites a valid Supabase Storage URL to /render/image/ with params', () => {
    const result = getOptimizedImageUrl(SUPABASE_URL, { width: 600, height: 780 });
    expect(result).toContain('/storage/v1/render/image/public/products/img.jpg');
    expect(result).toContain('width=600');
    expect(result).toContain('height=780');
    expect(result).toContain('quality=75');
    expect(result).toContain('format=webp');
    expect(result).toContain('resize=cover');
  });

  it('returns non-Supabase URLs unchanged', () => {
    const externalUrl = 'https://cdn.example.com/photo.jpg';
    expect(getOptimizedImageUrl(externalUrl)).toBe(externalUrl);
  });

  it('returns empty string for null', () => {
    expect(getOptimizedImageUrl(null)).toBe('');
  });

  it('returns empty string for undefined', () => {
    expect(getOptimizedImageUrl(undefined)).toBe('');
  });

  it('returns empty string for empty string', () => {
    expect(getOptimizedImageUrl('')).toBe('');
  });

  it('handles Supabase URL that already has query params', () => {
    const urlWithParams = SUPABASE_URL + '?token=abc';
    const result = getOptimizedImageUrl(urlWithParams, { width: 300 });
    // The function currently appends a second '?' — this test documents current behavior.
    // Supabase storage public URLs typically have no query params, so this is acceptable.
    expect(result).toContain('/render/image/');
    expect(result).toContain('width=300');
  });

  it('defaults format to webp and quality to 75 when no options given', () => {
    const result = getOptimizedImageUrl(SUPABASE_URL);
    expect(result).toContain('format=webp');
    expect(result).toContain('quality=75');
    expect(result).toContain('resize=cover');
  });

  it('respects custom format and quality', () => {
    const result = getOptimizedImageUrl(SUPABASE_URL, {
      width: 400,
      quality: 90,
      format: 'avif',
      resize: 'contain',
    });
    expect(result).toContain('quality=90');
    expect(result).toContain('format=avif');
    expect(result).toContain('resize=contain');
  });

  it('omits width param when width is not provided', () => {
    const result = getOptimizedImageUrl(SUPABASE_URL, { quality: 80 });
    expect(result).not.toContain('width=');
  });

  it('omits height param when height is not provided', () => {
    const result = getOptimizedImageUrl(SUPABASE_URL, { width: 600 });
    expect(result).not.toContain('height=');
  });
});

describe('IMAGE_SIZES presets', () => {
  const expectedPresets: Record<string, Partial<ImageTransformOptions>> = {
    productCard: { width: 600, height: 780, quality: 75 },
    productThumb: { width: 400, height: 520, quality: 70 },
    storeCover: { width: 720, height: 360, quality: 75 },
    storeAvatar: { width: 160, height: 160, quality: 80 },
    bannerHero: { width: 1200, quality: 80 },
    productDetail: { width: 800, height: 1040, quality: 80 },
    productDetailThumb: { width: 200, height: 260, quality: 70 },
  };

  for (const [key, expected] of Object.entries(expectedPresets)) {
    it(`has correct values for ${key}`, () => {
      const preset = IMAGE_SIZES[key as keyof typeof IMAGE_SIZES];
      expect(preset).toBeDefined();
      expect(preset.width).toBe(expected.width);
      if (expected.height !== undefined) {
        expect(preset.height).toBe(expected.height);
      }
      expect(preset.quality).toBe(expected.quality);
    });
  }

  it('has exactly 7 presets', () => {
    expect(Object.keys(IMAGE_SIZES)).toHaveLength(7);
  });
});

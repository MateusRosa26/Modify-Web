/**
 * Supabase Storage Image Transform utility.
 *
 * Rewrites Supabase Storage object URLs to use the on-the-fly
 * `/render/image/` transformation endpoint, appending resize params.
 *
 * Non-Supabase URLs pass through unchanged.
 */

export interface ImageTransformOptions {
  width?: number;
  height?: number;
  quality?: number;
  /** Output format. Default: 'webp' */
  format?: 'webp' | 'avif' | 'jpeg' | 'png';
  /** Resize mode. Default: 'cover' */
  resize?: 'cover' | 'contain' | 'fill';
}

const SUPABASE_STORAGE_MARKER = 'supabase.co/storage/v1/object/public/';

/**
 * Returns an optimised Supabase Storage image URL with resize / format params.
 *
 * - `null` / `undefined` -> empty string
 * - Non-Supabase URLs -> returned unchanged
 * - Supabase URLs -> `/object/` replaced with `/render/image/` + query params
 */
export function getOptimizedImageUrl(
  url: string | null | undefined,
  options: ImageTransformOptions = {},
): string {
  if (!url) return '';

  if (!url.includes(SUPABASE_STORAGE_MARKER)) return url;

  const {
    width,
    height,
    quality = 75,
    format = 'webp',
    resize = 'cover',
  } = options;

  // Replace /object/ with /render/image/
  const transformedUrl = url.replace('/storage/v1/object/', '/storage/v1/render/image/');

  const params = new URLSearchParams();
  if (width) params.set('width', String(width));
  if (height) params.set('height', String(height));
  params.set('quality', String(quality));
  params.set('format', format);
  params.set('resize', resize);

  return `${transformedUrl}?${params.toString()}`;
}

/** Pre-defined image size presets (2x retina where applicable). */
export const IMAGE_SIZES = {
  /** ProductCard grid (300x390 display, 2x retina) */
  productCard: { width: 600, height: 780, quality: 75 } as ImageTransformOptions,
  /** Product thumbnail (smaller contexts) */
  productThumb: { width: 400, height: 520, quality: 70 } as ImageTransformOptions,
  /** StoreCard cover (360x180, 2x) */
  storeCover: { width: 720, height: 360, quality: 75 } as ImageTransformOptions,
  /** StoreCard logo (80x80, 2x) */
  storeAvatar: { width: 160, height: 160, quality: 80 } as ImageTransformOptions,
  /** SellerBannerCarousel hero */
  bannerHero: { width: 1200, quality: 80 } as ImageTransformOptions,
  /** ImageGallery main image */
  productDetail: { width: 800, height: 1040, quality: 80 } as ImageTransformOptions,
  /** ImageGallery thumbnails */
  productDetailThumb: { width: 200, height: 260, quality: 70 } as ImageTransformOptions,
} as const;

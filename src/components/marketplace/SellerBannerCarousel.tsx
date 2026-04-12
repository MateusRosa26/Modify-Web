import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { Link } from 'react-router-dom';
import type { StoreBannerItem } from '@hooks/store/use-store-banners';
import { getOptimizedImageUrl, IMAGE_SIZES } from '@utils/image-transform';
import s from './SellerBannerCarousel.module.css';

interface SellerBannerCarouselProps {
  banners: StoreBannerItem[];
  autoRotateMs?: number;
}

/** Max number of dot indicators rendered; rest are represented by a "..." indicator */
const MAX_DOTS = 7;

export const SellerBannerCarousel: React.FC<SellerBannerCarouselProps> = ({
  banners,
  autoRotateMs = 5000,
}) => {
  const [current, setCurrent] = useState(0);
  const [paused, setPaused] = useState(false);
  const prevCurrentRef = useRef(0);
  const count = banners.length;

  const goTo = useCallback(
    (index: number) => setCurrent((index + count) % count),
    [count]
  );

  useEffect(() => {
    setCurrent(0);
  }, [count]);

  useEffect(() => {
    if (count <= 1 || paused) return;
    const id = setInterval(() => {
      setCurrent((prev) => (prev + 1) % count);
    }, autoRotateMs);
    return () => clearInterval(id);
  }, [count, paused, autoRotateMs]);

  // Render current slide + neighbours + previous current (for crossfade on dot jumps).
  // This keeps 3–4 <img> elements in DOM max, regardless of banner count.
  // Including prevCurrentRef ensures the outgoing slide is still mounted during the
  // CSS opacity transition, even when jumping more than 1 step via dot navigation.
  const visibleSet = new Set<number>();
  visibleSet.add(prevCurrentRef.current); // outgoing slide for crossfade
  visibleSet.add(current);
  if (count > 2) {
    visibleSet.add((current - 1 + count) % count);
    visibleSet.add((current + 1) % count);
  }
  const visibleIndices = count <= 4 ? banners.map((_, i) => i) : Array.from(visibleSet);

  // Update previous ref after render so it's available for the next transition
  useEffect(() => {
    prevCurrentRef.current = current;
  }, [current]);

  // Windowed dots: show at most MAX_DOTS, centred around current
  const dotIndices = useMemo(() => {
    if (count <= MAX_DOTS) return banners.map((_, i) => i);
    const half = Math.floor(MAX_DOTS / 2);
    let start = current - half;
    let end = current + half;
    if (start < 0) { start = 0; end = MAX_DOTS - 1; }
    if (end >= count) { end = count - 1; start = count - MAX_DOTS; }
    const indices: number[] = [];
    for (let i = start; i <= end; i++) indices.push(i);
    return indices;
  }, [current, count, banners]);

  if (count === 0) return null;

  const activeBanner = banners[current];

  return (
    <div
      className={s['seller-banner-carousel']}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      {visibleIndices.map((i) => {
        const banner = banners[i];
        return (
          <img
            key={banner.storeId}
            src={getOptimizedImageUrl(banner.imageUrl, IMAGE_SIZES.bannerHero)}
            alt=""
            aria-hidden="true"
            className={`${s['seller-banner-slide']}${i === current ? ` ${s['seller-banner-slide--active']}` : ''}`}
            loading={i === current ? 'eager' : 'lazy'}
            decoding="async"
            // Primeiro slide é o LCP element no mobile — prioriza o download.
            fetchPriority={i === 0 ? 'high' : 'low'}
          />
        );
      })}

      {/* Zonas de clique invisíveis para navegação */}
      {count > 1 && (
        <>
          <button
            type="button"
            className={`${s['seller-banner-zone']} ${s['seller-banner-zone--prev']}`}
            onClick={() => goTo(current - 1)}
            aria-label="Banner anterior"
          />
          <button
            type="button"
            className={`${s['seller-banner-zone']} ${s['seller-banner-zone--next']}`}
            onClick={() => goTo(current + 1)}
            aria-label="Próximo banner"
          />
        </>
      )}

      {/* CTA da loja — reanimado a cada troca de slide via key */}
      {activeBanner && (
        <Link
          key={current}
          to={`/loja/${activeBanner.storeSlug || activeBanner.storeId}`}
          className={s['seller-banner-cta']}
          aria-label={`Visitar loja ${activeBanner.brandName}`}
        >
          {activeBanner.profileImage ? (
            <img
              src={activeBanner.profileImage}
              alt={activeBanner.brandName}
              className={s['seller-banner-cta-avatar']}
              loading="lazy"
              decoding="async"
            />
          ) : (
            <div className={s['seller-banner-cta-avatar-placeholder']} aria-hidden="true">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#e6a57e" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z" />
                <polyline points="9 22 9 12 15 12 15 22" />
              </svg>
            </div>
          )}
          <div className={s['seller-banner-cta-info']}>
            <span className={s['seller-banner-cta-name']}>{activeBanner.brandName}</span>
          </div>
          <svg
            className={s['seller-banner-cta-arrow']}
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M5 12h14M12 5l7 7-7 7" />
          </svg>
        </Link>
      )}

      {count > 1 && (
        <div className={s['seller-banner-dots']}>
          {dotIndices[0] > 0 && (
            <span className={s['seller-banner-dot-ellipsis']} aria-hidden="true" />
          )}
          {dotIndices.map((i) => (
            <button
              key={i}
              type="button"
              className={`${s['seller-banner-dot']}${i === current ? ` ${s['seller-banner-dot--active']}` : ''}`}
              onClick={() => goTo(i)}
              aria-label={`Ir para banner ${i + 1}`}
            />
          ))}
          {dotIndices[dotIndices.length - 1] < count - 1 && (
            <span className={s['seller-banner-dot-ellipsis']} aria-hidden="true" />
          )}
        </div>
      )}
    </div>
  );
};

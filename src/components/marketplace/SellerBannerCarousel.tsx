import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import type { StoreBannerItem } from '@hooks/store/use-store-banners';
import './SellerBannerCarousel.css';

interface SellerBannerCarouselProps {
  banners: StoreBannerItem[];
  autoRotateMs?: number;
}

export const SellerBannerCarousel: React.FC<SellerBannerCarouselProps> = ({
  banners,
  autoRotateMs = 5000,
}) => {
  const [current, setCurrent] = useState(0);
  const [paused, setPaused] = useState(false);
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

  if (count === 0) return null;

  const activeBanner = banners[current];

  return (
    <div
      className="seller-banner-carousel"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      {banners.map((banner, i) => (
        <img
          key={banner.storeId}
          src={banner.imageUrl}
          alt=""
          aria-hidden="true"
          className={`seller-banner-slide${i === current ? ' seller-banner-slide--active' : ''}`}
          loading={i === 0 ? 'eager' : 'lazy'}
          decoding="async"
        />
      ))}

      {/* Zonas de clique invisíveis para navegação */}
      {count > 1 && (
        <>
          <button
            type="button"
            className="seller-banner-zone seller-banner-zone--prev"
            onClick={() => goTo(current - 1)}
            aria-label="Banner anterior"
          />
          <button
            type="button"
            className="seller-banner-zone seller-banner-zone--next"
            onClick={() => goTo(current + 1)}
            aria-label="Próximo banner"
          />
        </>
      )}

      {/* CTA da loja — reanimado a cada troca de slide via key */}
      {activeBanner && (
        <Link
          key={current}
          to={`/store/${activeBanner.storeId}`}
          className="seller-banner-cta"
          aria-label={`Visitar loja ${activeBanner.brandName}`}
        >
          {activeBanner.profileImage ? (
            <img
              src={activeBanner.profileImage}
              alt={activeBanner.brandName}
              className="seller-banner-cta-avatar"
              loading="lazy"
              decoding="async"
            />
          ) : (
            <div className="seller-banner-cta-avatar-placeholder" aria-hidden="true">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#e6a57e" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z" />
                <polyline points="9 22 9 12 15 12 15 22" />
              </svg>
            </div>
          )}
          <div className="seller-banner-cta-info">
            <span className="seller-banner-cta-name">{activeBanner.brandName}</span>
          </div>
          <svg
            className="seller-banner-cta-arrow"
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
        <div className="seller-banner-dots">
          {banners.map((_, i) => (
            <button
              key={i}
              type="button"
              className={`seller-banner-dot${i === current ? ' seller-banner-dot--active' : ''}`}
              onClick={() => goTo(i)}
              aria-label={`Ir para banner ${i + 1}`}
            />
          ))}
        </div>
      )}
    </div>
  );
};

import React, { Suspense, lazy, useState } from 'react';
import { FiPlay } from 'react-icons/fi';
import type { ReviewMediaItem } from '@/types/review';
import s from './MediaGallery.module.css';

const MediaLightbox = lazy(() => import('./MediaLightbox'));

interface MediaGalleryProps {
  media: ReviewMediaItem[];
}

export const MediaGallery: React.FC<MediaGalleryProps> = ({ media }) => {
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  if (media.length === 0) return null;

  return (
    <>
      <div className={s.gallery} role="group" aria-label="Mídias da avaliação">
        {media.map((item, i) => (
          <button
            key={`${item.url}-${i}`}
            className={s.thumb}
            onClick={() => setOpenIndex(i)}
            aria-label={item.type === 'image' ? `Abrir foto ${i + 1}` : `Abrir vídeo ${i + 1}`}
          >
            <img
              src={item.type === 'image' ? item.url : item.poster_url}
              alt=""
              loading="lazy"
            />
            {item.type === 'video' && (
              <span className={s.playIcon} aria-hidden="true"><FiPlay size={20} /></span>
            )}
          </button>
        ))}
      </div>
      {openIndex !== null && (
        <Suspense fallback={<div className={s.lightboxLoading}>Carregando…</div>}>
          <MediaLightbox
            media={media}
            initialIndex={openIndex}
            isOpen={openIndex !== null}
            onClose={() => setOpenIndex(null)}
          />
        </Suspense>
      )}
    </>
  );
};

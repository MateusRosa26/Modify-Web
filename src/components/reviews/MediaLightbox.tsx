import React, { useState, useEffect, useCallback, useRef } from 'react';
import { FiX, FiChevronLeft, FiChevronRight } from 'react-icons/fi';
import type { ReviewMediaItem } from '@/types/review';
import s from './MediaLightbox.module.css';

interface MediaLightboxProps {
  media: ReviewMediaItem[];
  initialIndex: number;
  isOpen: boolean;
  onClose: () => void;
}

export const MediaLightbox: React.FC<MediaLightboxProps> = ({ media, initialIndex, isOpen, onClose }) => {
  const [index, setIndex] = useState(initialIndex);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (isOpen) setIndex(initialIndex);
  }, [isOpen, initialIndex]);

  const goPrev = useCallback(() => setIndex((i) => (i - 1 + media.length) % media.length), [media.length]);
  const goNext = useCallback(() => setIndex((i) => (i + 1) % media.length), [media.length]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft') goPrev();
      if (e.key === 'ArrowRight') goNext();
    };
    window.addEventListener('keydown', onKey);
    closeButtonRef.current?.focus();
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [isOpen, onClose, goPrev, goNext]);

  if (!isOpen) return null;
  const current = media[index];

  return (
    <div
      className={s.overlay}
      role="dialog"
      aria-modal="true"
      aria-label="Visualizador de mídia"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <button ref={closeButtonRef} className={s.close} onClick={onClose} aria-label="Fechar"><FiX size={28} /></button>
      {media.length > 1 && (
        <>
          <button className={s.nav} onClick={goPrev} aria-label="Anterior" style={{ left: 16 }}><FiChevronLeft size={32} /></button>
          <button className={s.nav} onClick={goNext} aria-label="Próximo" style={{ right: 16 }}><FiChevronRight size={32} /></button>
        </>
      )}
      <div className={s.stage}>
        {current.type === 'image' ? (
          <img src={current.url} alt={`Mídia ${index + 1} de ${media.length}`} />
        ) : (
          <video src={current.url} poster={current.poster_url} controls preload="metadata" autoPlay playsInline />
        )}
      </div>
      <div className={s.counter} aria-live="polite">{index + 1} / {media.length}</div>
    </div>
  );
};

export default MediaLightbox;

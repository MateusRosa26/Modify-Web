import React, { useRef, useState } from 'react';
import { FiPlus, FiX, FiAlertTriangle, FiPlay } from 'react-icons/fi';
import { supabase } from '@lib/supabase';
import { useImageUpload } from '@hooks/utils/use-image-upload';
import { useVideoUpload } from '@hooks/utils/use-video-upload';
import { useAuthSupabase } from '@hooks/auth/use-auth-supabase';
import { isHeicFile } from '@utils/heic-conversion';
import type { ReviewMediaItem } from '@/types/review';
import s from './MediaPicker.module.css';

function detectMediaKind(file: File): 'image' | 'video' | 'unknown' {
  if (file.type.startsWith('image/')) return 'image';
  if (file.type.startsWith('video/')) return 'video';
  if (isHeicFile(file)) return 'image';
  if (/\.(mp4|mov|webm)$/i.test(file.name)) return 'video';
  if (/\.(jpe?g|png|webp|gif)$/i.test(file.name)) return 'image';
  return 'unknown';
}

interface MediaPickerProps {
  value: ReviewMediaItem[];
  onChange: (next: ReviewMediaItem[]) => void;
  productId: string;
  maxItems?: number;
}

type TransientSlot =
  | { state: 'uploading'; localId: string; progress: number }
  | { state: 'error'; localId: string; message: string; retry: () => void };

const STORAGE_BUCKET = 'review-media';

function pathFromUrl(url: string): string | null {
  const m = url.match(/\/review-media\/(.+)$/);
  return m ? m[1] : null;
}

export const MediaPicker: React.FC<MediaPickerProps> = ({ value, onChange, productId, maxItems = 3 }) => {
  const { user } = useAuthSupabase();
  const { uploadImage } = useImageUpload({
    userType: 'user',
    area: 'review',
    entityId: productId,
    bucket: 'review-media',
    skipAuditRow: true,
  });
  const { uploadVideo } = useVideoUpload({ userType: 'user', entityId: productId });

  const [transientSlots, setTransientSlots] = useState<TransientSlot[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);
  const addButtonRef = useRef<HTMLButtonElement>(null);

  const totalSlots = value.length + transientSlots.length;
  const canAdd = totalSlots < maxItems;

  const handleSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    e.target.value = '';
    const localId = `t_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setTransientSlots((prev) => [...prev, { state: 'uploading', localId, progress: 0 }]);

    const run = async () => {
      try {
        let newItem: ReviewMediaItem;
        const kind = detectMediaKind(file);
        if (kind === 'image') {
          const result = await uploadImage(file);
          if (!result.success || !result.image?.webpUrl) {
            throw new Error(result.errors?.[0] || 'Não foi possível enviar a foto. Tente outra.');
          }
          newItem = { type: 'image', url: result.image.webpUrl };
        } else if (kind === 'video') {
          const { url, poster_url } = await uploadVideo(file);
          newItem = { type: 'video', url, poster_url };
        } else {
          throw new Error('Formato não suportado.');
        }
        setTransientSlots((prev) => prev.filter((slot) => slot.localId !== localId));
        onChange([...value, newItem]);
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Erro no upload';
        setTransientSlots((prev) =>
          prev.map((slot) => (slot.localId === localId ? { state: 'error', localId, message, retry: run } : slot))
        );
      }
    };
    void run();
  };

  const handleRemoveUploaded = async (index: number) => {
    const item = value[index];
    const next = value.filter((_, i) => i !== index);
    onChange(next);

    const paths: string[] = [];
    const mainPath = pathFromUrl(item.url);
    if (mainPath) paths.push(mainPath);
    if (item.type === 'video') {
      const posterPath = pathFromUrl(item.poster_url);
      if (posterPath) paths.push(posterPath);
    }
    if (paths.length > 0) {
      const { error } = await supabase.storage.from(STORAGE_BUCKET).remove(paths);
      if (error) console.warn('[MediaPicker] delete bucket falhou:', error.message);
    }
    addButtonRef.current?.focus();
  };

  const handleRemoveTransient = (localId: string) => {
    setTransientSlots((prev) => prev.filter((slot) => slot.localId !== localId));
    addButtonRef.current?.focus();
  };

  const isAnyUploading = transientSlots.some((slot) => slot.state === 'uploading');
  const anyError = transientSlots.some((slot) => slot.state === 'error');

  return (
    <div className={s.picker}>
      <div className={s.header}>
        <label className={s.label}>Fotos e vídeos (opcional)</label>
        <span className={s.counter} aria-live="polite">{totalSlots}/{maxItems}</span>
      </div>
      <div className={s.slots}>
        {value.map((item, i) => (
          <div key={`up-${i}`} className={s.slot}>
            <img src={item.type === 'image' ? item.url : item.poster_url} alt="" loading="lazy" />
            {item.type === 'video' && <span className={s.videoBadge} aria-hidden><FiPlay size={16} /></span>}
            <button
              type="button"
              className={s.removeBtn}
              onClick={() => handleRemoveUploaded(i)}
              aria-label={item.type === 'image' ? `Remover foto ${i + 1}` : `Remover vídeo ${i + 1}`}
            >
              <FiX size={14} />
            </button>
          </div>
        ))}
        {transientSlots.map((slot) => (
          <div key={slot.localId} className={`${s.slot} ${slot.state === 'error' ? s.slotError : ''}`}>
            {slot.state === 'uploading' ? (
              <div className={s.spinner} aria-label="Enviando" />
            ) : (
              <>
                <FiAlertTriangle size={20} aria-hidden />
                <span className={s.errorMsg}>{slot.message}</span>
              </>
            )}
            <button
              type="button"
              className={s.removeBtn}
              onClick={() => handleRemoveTransient(slot.localId)}
              aria-label="Cancelar/Remover"
            >
              <FiX size={14} />
            </button>
          </div>
        ))}
        {canAdd && (
          <button
            ref={addButtonRef}
            type="button"
            className={s.addBtn}
            onClick={() => inputRef.current?.click()}
            aria-label="Adicionar mídia"
          >
            <FiPlus size={24} />
          </button>
        )}
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif,image/heic,image/heif,video/mp4,video/quicktime,video/webm"
          style={{ display: 'none' }}
          onChange={handleSelect}
        />
      </div>
      <p className={s.hint}>Até {maxItems} itens. Vídeo: 15s, 30MB.</p>
      {anyError && (
        <p className={s.errorBanner}>Remova ou tente reenviar a mídia com problema.</p>
      )}
      <span data-testid="media-picker-state" data-uploading={isAnyUploading} data-has-error={anyError} hidden />
    </div>
  );
};

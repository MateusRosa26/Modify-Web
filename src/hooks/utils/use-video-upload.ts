import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import { useAuthSupabase } from '@hooks/auth/use-auth-supabase';

export const MAX_VIDEO_SIZE = 30 * 1024 * 1024;
export const MAX_VIDEO_DURATION_S = 15.5;
const ALLOWED_VIDEO_MIME = ['video/mp4', 'video/quicktime', 'video/webm'];

export function validateVideoFile(file: File): { ok: true } | { ok: false; error: string } {
  if (!ALLOWED_VIDEO_MIME.includes(file.type)) {
    return { ok: false, error: 'Formato não suportado. Envie mp4, mov ou webm.' };
  }
  if (file.size > MAX_VIDEO_SIZE) {
    return { ok: false, error: 'Vídeo precisa ter no máximo 30MB. Use o editor do seu celular pra cortar antes de subir.' };
  }
  return { ok: true };
}

export function readVideoDuration(
  file: File,
  opts?: { videoEl?: HTMLVideoElement; autofire?: 'loadeddata' | 'loadedmetadata' }
): Promise<{ ok: true; duration: number; videoEl: HTMLVideoElement } | { ok: false; error: string }> {
  return new Promise((resolve) => {
    const video = opts?.videoEl ?? document.createElement('video');
    video.preload = 'metadata';
    const onLoad = () => {
      const d = video.duration;
      if (!Number.isFinite(d) || Number.isNaN(d)) {
        resolve({ ok: false, error: 'Não foi possível ler o vídeo. Tente outro arquivo.' });
        return;
      }
      if (d > MAX_VIDEO_DURATION_S) {
        resolve({ ok: false, error: 'Vídeo precisa ter no máximo 15 segundos. Use o editor do seu celular pra cortar antes de subir.' });
        return;
      }
      resolve({ ok: true, duration: d, videoEl: video });
    };
    video.addEventListener(opts?.autofire ?? 'loadeddata', onLoad, { once: true });
    if (!opts?.videoEl) {
      video.src = URL.createObjectURL(file);
    }
  });
}

async function extractPoster(video: HTMLVideoElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const onSeeked = () => {
      const canvas = document.createElement('canvas');
      const ratio = video.videoWidth / video.videoHeight;
      canvas.width = 480;
      canvas.height = Math.round(480 / ratio);
      const ctx = canvas.getContext('2d');
      if (!ctx) return reject(new Error('canvas ctx'));
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error('toBlob failed')), 'image/webp', 0.8);
    };
    video.addEventListener('seeked', onSeeked, { once: true });
    video.currentTime = 0.1;
  });
}

export interface UseVideoUploadConfig {
  userType: 'user' | 'seller' | 'admin';
  entityId: string;
}

export function useVideoUpload(config: UseVideoUploadConfig) {
  const { user } = useAuthSupabase();
  const [progress, setProgress] = useState(0);

  const mutation = useMutation({
    mutationFn: async (file: File): Promise<{ url: string; poster_url: string }> => {
      if (!user) throw new Error('Usuário não autenticado');

      const validation = validateVideoFile(file);
      if (!validation.ok) throw new Error(validation.error);

      const durationResult = await readVideoDuration(file);
      if (!durationResult.ok) throw new Error(durationResult.error);

      setProgress(20);
      const posterBlob = await extractPoster(durationResult.videoEl);
      setProgress(40);

      const ts = Date.now();
      const ext = file.name.split('.').pop() || 'mp4';
      const base = `user/${user.id}/review/${config.entityId}/video_${ts}`;
      const videoPath = `${base}.${ext}`;
      const posterPath = `${base}_poster.webp`;

      const [videoRes, posterRes] = await Promise.all([
        supabase.storage.from('review-media').upload(videoPath, file, { cacheControl: '31536000', upsert: false }),
        supabase.storage.from('review-media').upload(posterPath, posterBlob, { cacheControl: '31536000', upsert: false, contentType: 'image/webp' }),
      ]);

      if (videoRes.error) throw new Error(`Erro no upload do vídeo: ${videoRes.error.message}`);
      if (posterRes.error) throw new Error(`Erro no upload do poster: ${posterRes.error.message}`);

      setProgress(90);
      const url = supabase.storage.from('review-media').getPublicUrl(videoPath).data.publicUrl;
      const poster_url = supabase.storage.from('review-media').getPublicUrl(posterPath).data.publicUrl;

      if (durationResult.videoEl.src.startsWith('blob:')) URL.revokeObjectURL(durationResult.videoEl.src);

      setProgress(100);
      return { url, poster_url };
    },
  });

  return {
    uploadVideo: mutation.mutateAsync,
    isUploading: mutation.isPending,
    uploadProgress: progress,
    error: mutation.error,
  };
}

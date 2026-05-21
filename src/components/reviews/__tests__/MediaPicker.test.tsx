import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MediaPicker } from '../MediaPicker';
import type { ReviewMediaItem } from '@/types/review';

vi.mock('@hooks/utils/use-image-upload', () => ({
  useImageUpload: () => ({
    uploadImage: vi.fn().mockResolvedValue({ success: true, image: { webpUrl: 'https://x/img.webp' } }),
    deleteImage: vi.fn(),
    isUploading: false,
    uploadProgress: 0,
    isDeleting: false,
    error: null,
  }),
}));

vi.mock('@hooks/utils/use-video-upload', () => ({
  useVideoUpload: () => ({
    uploadVideo: vi.fn().mockResolvedValue({ url: 'https://x/v.mp4', poster_url: 'https://x/v.webp' }),
    isUploading: false,
    uploadProgress: 0,
    error: null,
  }),
}));

vi.mock('@hooks/auth/use-auth-supabase', () => ({
  useAuthSupabase: () => ({ user: { id: 'u1' } }),
}));

vi.mock('@lib/supabase', () => ({
  supabase: {
    storage: {
      from: () => ({ remove: vi.fn().mockResolvedValue({ error: null }) }),
    },
  },
}));

describe('MediaPicker', () => {
  it('renderiza botão + quando vazio', () => {
    render(<MediaPicker value={[]} onChange={() => {}} productId="p1" />);
    expect(screen.getByLabelText(/Adicionar mídia/i)).toBeInTheDocument();
  });

  it('mostra contador 0/3', () => {
    render(<MediaPicker value={[]} onChange={() => {}} productId="p1" />);
    expect(screen.getByText(/0\/3/)).toBeInTheDocument();
  });

  it('esconde botão + ao atingir 3 itens', () => {
    const media: ReviewMediaItem[] = Array.from({ length: 3 }, (_, i) => ({ type: 'image', url: `https://x/${i}.webp` }));
    render(<MediaPicker value={media} onChange={() => {}} productId="p1" />);
    expect(screen.queryByLabelText(/Adicionar mídia/i)).not.toBeInTheDocument();
  });

  it('mostra botão remover por slot', () => {
    const media: ReviewMediaItem[] = [{ type: 'image', url: 'https://x/a.webp' }];
    render(<MediaPicker value={media} onChange={() => {}} productId="p1" />);
    expect(screen.getByLabelText(/Remover foto 1/i)).toBeInTheDocument();
  });
});

import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MediaGallery } from '../MediaGallery';
import type { ReviewMediaItem } from '@/types/review';

const media: ReviewMediaItem[] = [
  { type: 'image', url: 'https://x/a.webp' },
  { type: 'video', url: 'https://x/b.mp4', poster_url: 'https://x/b_poster.webp' },
];

describe('MediaGallery', () => {
  it('renderiza nada para array vazio', () => {
    const { container } = render(<MediaGallery media={[]} />);
    expect(container.firstChild).toBeNull();
  });

  it('renderiza thumbs para cada item', () => {
    render(<MediaGallery media={media} />);
    expect(screen.getAllByRole('button')).toHaveLength(2);
  });

  it('thumbs têm aria-label distintos para foto/vídeo', () => {
    render(<MediaGallery media={media} />);
    expect(screen.getByLabelText(/Abrir foto 1/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Abrir vídeo 2/i)).toBeInTheDocument();
  });

  it('click numa thumb não quebra (abre lightbox lazy)', () => {
    render(<MediaGallery media={media} />);
    fireEvent.click(screen.getByLabelText(/Abrir vídeo 2/i));
    // O lightbox carrega lazy; este teste só garante que click não dá throw.
    // Verificação detalhada do lightbox está em MediaLightbox.test.tsx.
  });
});

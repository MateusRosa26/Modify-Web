import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MediaLightbox } from '../MediaLightbox';
import type { ReviewMediaItem } from '@/types/review';

const media: ReviewMediaItem[] = [
  { type: 'image', url: 'https://x/a.webp' },
  { type: 'video', url: 'https://x/b.mp4', poster_url: 'https://x/b.webp' },
];

describe('MediaLightbox', () => {
  it('renderiza nada quando isOpen=false', () => {
    const { container } = render(<MediaLightbox media={media} initialIndex={0} isOpen={false} onClose={() => {}} />);
    expect(container.firstChild).toBeNull();
  });

  it('renderiza imagem no initialIndex', () => {
    render(<MediaLightbox media={media} initialIndex={0} isOpen={true} onClose={() => {}} />);
    expect(screen.getByRole('img')).toHaveAttribute('src', 'https://x/a.webp');
  });

  it('chama onClose ao Esc', () => {
    const onClose = vi.fn();
    render(<MediaLightbox media={media} initialIndex={0} isOpen={true} onClose={onClose} />);
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalled();
  });
});

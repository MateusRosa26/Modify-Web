import { describe, it, expect } from 'vitest';
import { decideImageDeletes } from '@pages/seller/products/wizard/image-save-flow';

const existing = [
  { id: 'img-1', image: 'https://cdn/storage/product-images/a.jpg' },
  { id: 'img-2', image: 'https://cdn/storage/product-images/b.jpg' },
  { id: 'img-3', image: 'https://cdn/storage/product-images/c.jpg' },
];

describe('decideImageDeletes — regressão Conjunto Ritmo', () => {
  it('NUNCA deleta quando upload falhou (parcial)', () => {
    const r = decideImageDeletes({
      existingImagesSnapshot: existing,
      imagesInState: [
        { preview: 'blob:abc', file: new Blob() },
        { preview: 'blob:def', file: new Blob() },
        { preview: 'blob:ghi', file: new Blob() },
      ],
      isEditing: true,
      uploadSucceeded: false,
      uploadAttempted: 3,
    });
    expect(r.shouldDelete).toBe(false);
    expect(r.idsToDelete).toEqual([]);
    expect(r.reason).toMatch(/upload falhou/i);
  });

  it('NUNCA deleta quando upload falhou (total)', () => {
    const r = decideImageDeletes({
      existingImagesSnapshot: existing,
      imagesInState: [{ preview: 'blob:abc', file: new Blob() }],
      isEditing: true,
      uploadSucceeded: false,
      uploadAttempted: 1,
    });
    expect(r.shouldDelete).toBe(false);
    expect(r.idsToDelete).toEqual([]);
  });

  it('DELETA imagens não referenciadas quando upload OK e nenhuma URL preservada', () => {
    const r = decideImageDeletes({
      existingImagesSnapshot: existing,
      imagesInState: [
        { preview: 'blob:abc', file: new Blob() },
        { preview: 'blob:def', file: new Blob() },
      ],
      isEditing: true,
      uploadSucceeded: true,
      uploadAttempted: 2,
    });
    expect(r.shouldDelete).toBe(true);
    expect(r.idsToDelete).toEqual(['img-1', 'img-2', 'img-3']);
  });

  it('PRESERVA imagens cujas URLs ainda estão no estado', () => {
    const r = decideImageDeletes({
      existingImagesSnapshot: existing,
      imagesInState: [
        { preview: 'https://cdn/storage/product-images/a.jpg' },
        { preview: 'https://cdn/storage/product-images/b.jpg' },
      ],
      isEditing: true,
      uploadSucceeded: true,
      uploadAttempted: 0,
    });
    expect(r.shouldDelete).toBe(true);
    expect(r.idsToDelete).toEqual(['img-3']);
  });

  it('NÃO deleta nada se todas as URLs ainda estão referenciadas', () => {
    const r = decideImageDeletes({
      existingImagesSnapshot: existing,
      imagesInState: existing.map(img => ({ preview: img.image })),
      isEditing: true,
      uploadSucceeded: true,
      uploadAttempted: 0,
    });
    expect(r.shouldDelete).toBe(false);
    expect(r.reason).toMatch(/ainda referenciadas/i);
  });

  it('NÃO faz nada quando criando produto novo (não-editando)', () => {
    const r = decideImageDeletes({
      existingImagesSnapshot: existing,
      imagesInState: [],
      isEditing: false,
      uploadSucceeded: true,
      uploadAttempted: 0,
    });
    expect(r.shouldDelete).toBe(false);
  });

  it('NÃO deleta se snapshot vazio (produto não tinha imagens)', () => {
    const r = decideImageDeletes({
      existingImagesSnapshot: [],
      imagesInState: [{ preview: 'blob:x', file: new Blob() }],
      isEditing: true,
      uploadSucceeded: true,
      uploadAttempted: 1,
    });
    expect(r.shouldDelete).toBe(false);
  });
});

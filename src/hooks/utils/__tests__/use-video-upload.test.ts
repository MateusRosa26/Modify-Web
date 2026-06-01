import { describe, it, expect, vi } from 'vitest';
import { validateVideoFile, readVideoDuration, MAX_VIDEO_SIZE, MAX_VIDEO_DURATION_S } from '../use-video-upload';

describe('validateVideoFile', () => {
  it('rejects unsupported MIME types', () => {
    const file = new File([''], 't.avi', { type: 'video/avi' });
    const result = validateVideoFile(file);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/Formato não suportado/);
  });

  it('rejects files larger than 30MB', () => {
    const big = new File([new ArrayBuffer(MAX_VIDEO_SIZE + 1)], 'big.mp4', { type: 'video/mp4' });
    const result = validateVideoFile(big);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/30MB/);
  });

  it('accepts mp4/mov/webm under 30MB', () => {
    for (const type of ['video/mp4', 'video/quicktime', 'video/webm']) {
      const f = new File([new ArrayBuffer(1024)], 'ok.mp4', { type });
      expect(validateVideoFile(f).ok).toBe(true);
    }
  });
});

describe('readVideoDuration', () => {
  it('rejects NaN/Infinity duration', async () => {
    const file = new File([new ArrayBuffer(1024)], 'broken.mov', { type: 'video/quicktime' });
    const fakeVideo = {
      duration: NaN,
      addEventListener: vi.fn((_evt, cb: () => void) => cb()),
      removeEventListener: vi.fn(),
      src: '',
      preload: '',
    } as unknown as HTMLVideoElement;
    const result = await readVideoDuration(file, { videoEl: fakeVideo, autofire: 'loadeddata' });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/Não foi possível ler/);
  });

  it('rejects duration > 15.5s', async () => {
    const file = new File([new ArrayBuffer(1024)], 'long.mp4', { type: 'video/mp4' });
    const fakeVideo = {
      duration: 20,
      addEventListener: vi.fn((_evt, cb: () => void) => cb()),
      removeEventListener: vi.fn(),
      src: '',
      preload: '',
    } as unknown as HTMLVideoElement;
    const result = await readVideoDuration(file, { videoEl: fakeVideo, autofire: 'loadeddata' });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/15 segundos/);
  });

  it('accepts duration <= 15.5s', async () => {
    const file = new File([new ArrayBuffer(1024)], 'short.mp4', { type: 'video/mp4' });
    const fakeVideo = {
      duration: 14,
      addEventListener: vi.fn((_evt, cb: () => void) => cb()),
      removeEventListener: vi.fn(),
      src: '',
      preload: '',
    } as unknown as HTMLVideoElement;
    const result = await readVideoDuration(file, { videoEl: fakeVideo, autofire: 'loadeddata' });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.duration).toBe(14);
  });
});

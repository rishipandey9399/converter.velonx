import type { FormatId } from '../types';

export async function convertHeicBlob(input: Blob, to: FormatId, quality = 0.88): Promise<Blob> {
  const mod = await import('heic2any');
  const heic2any = (typeof mod.default === 'function' ? mod.default : mod) as typeof import('heic2any').default;
  const toType =
    to === 'jpg' ? 'image/jpeg' : to === 'webp' ? 'image/webp' : 'image/png';
  const result = await heic2any({
    blob: input,
    toType,
    quality,
  });
  return Array.isArray(result) ? result[0] : result;
}

import type { ConversionOptions, FormatId } from '../types';

let avifSupportedCache: boolean | null = null;

export function canEncodeAvif(): boolean {
  if (avifSupportedCache !== null) return avifSupportedCache;
  if (typeof document === 'undefined') return false;
  try {
    const c = document.createElement('canvas');
    c.width = 2;
    c.height = 2;
    avifSupportedCache = c.toDataURL('image/avif').startsWith('data:image/avif');
  } catch {
    avifSupportedCache = false;
  }
  return avifSupportedCache;
}

function ensureSvgDimensions(rawSvg: string): string {
  const hasWidth = /<svg[^>]*\bwidth\s*=/i.test(rawSvg);
  const hasHeight = /<svg[^>]*\bheight\s*=/i.test(rawSvg);
  if (hasWidth && hasHeight) return rawSvg;

  let w = 1024;
  let h = 1024;
  const vbMatch = rawSvg.match(/viewBox\s*=\s*["']\s*[\d.-]+[\s,]+[\d.-]+[\s,]+([\d.]+)[\s,]+([\d.]+)/i);
  if (vbMatch) {
    const vw = Number(vbMatch[1]);
    const vh = Number(vbMatch[2]);
    if (vw > 0 && vh > 0) {
      w = vw;
      h = vh;
    }
  }
  return rawSvg.replace(/<svg\b/i, (m) => {
    const attrs = `${hasWidth ? '' : ` width="${w}"`}${hasHeight ? '' : ` height="${h}"`}`;
    return `${m}${attrs}`;
  });
}

async function loadImageElement(blob: Blob): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(blob);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Failed to decode image in browser.'));
      el.src = url;
    });
    if (typeof img.decode === 'function') {
      await img.decode().catch(() => {});
    }
    return img;
  } finally {
    URL.revokeObjectURL(url);
  }
}

function encodeIcoFromRgba(pngChunks: { size: number; pngBytes: Uint8Array }[]): Blob {
  const headerSize = 6;
  const entrySize = 16;
  let offset = headerSize + entrySize * pngChunks.length;
  const totalSize = offset + pngChunks.reduce((acc, c) => acc + c.pngBytes.length, 0);
  const out = new Uint8Array(totalSize);
  const view = new DataView(out.buffer);

  view.setUint16(0, 0, true);
  view.setUint16(2, 1, true);
  view.setUint16(4, pngChunks.length, true);

  pngChunks.forEach((chunk, i) => {
    const pos = headerSize + i * entrySize;
    out[pos] = chunk.size >= 256 ? 0 : chunk.size;
    out[pos + 1] = chunk.size >= 256 ? 0 : chunk.size;
    out[pos + 2] = 0;
    out[pos + 3] = 0;
    view.setUint16(pos + 4, 1, true);
    view.setUint16(pos + 6, 32, true);
    view.setUint32(pos + 8, chunk.pngBytes.length, true);
    view.setUint32(pos + 12, offset, true);
    out.set(chunk.pngBytes, offset);
    offset += chunk.pngBytes.length;
  });

  return new Blob([out], { type: 'image/x-icon' });
}

function encodeBmpFromImageData(imageData: ImageData): Blob {
  const { width, height, data } = imageData;
  const rowSize = width * 4;
  const pixelBytes = rowSize * height;
  const fileSize = 54 + pixelBytes;
  const buf = new ArrayBuffer(fileSize);
  const view = new DataView(buf);
  const out = new Uint8Array(buf);

  view.setUint8(0, 0x42);
  view.setUint8(1, 0x4d);
  view.setUint32(2, fileSize, true);
  view.setUint32(10, 54, true);

  view.setUint32(14, 40, true);
  view.setInt32(18, width, true);
  view.setInt32(22, height, true);
  view.setUint16(26, 1, true);
  view.setUint16(28, 32, true);
  view.setUint32(34, pixelBytes, true);

  for (let y = 0; y < height; y++) {
    const srcRow = (height - 1 - y) * width * 4;
    const dstRow = 54 + y * rowSize;
    for (let x = 0; x < width; x++) {
      const s = srcRow + x * 4;
      const d = dstRow + x * 4;
      out[d] = data[s + 2];
      out[d + 1] = data[s + 1];
      out[d + 2] = data[s];
      out[d + 3] = data[s + 3];
    }
  }
  return new Blob([buf], { type: 'image/bmp' });
}

async function canvasToBlob(canvas: HTMLCanvasElement, mime: string, quality?: number): Promise<Blob> {
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => {
        if (!b) reject(new Error(`Canvas failed to encode ${mime}`));
        else resolve(b);
      },
      mime,
      quality,
    );
  });
}

function buildThumbnailDataUrl(canvas: HTMLCanvasElement, targetW: number, targetH: number): string | undefined {
  try {
    const thumbCanvas = document.createElement('canvas');
    const tRatio = Math.min(120 / targetW, 120 / targetH, 1);
    thumbCanvas.width = Math.max(1, Math.round(targetW * tRatio));
    thumbCanvas.height = Math.max(1, Math.round(targetH * tRatio));
    const tCtx = thumbCanvas.getContext('2d');
    tCtx?.drawImage(canvas, 0, 0, thumbCanvas.width, thumbCanvas.height);
    const webp = thumbCanvas.toDataURL('image/webp', 0.7);
    if (webp.startsWith('data:image/webp')) return webp;
    return thumbCanvas.toDataURL('image/png');
  } catch {
    return undefined;
  }
}

export async function renderImageBlob(
  input: Blob,
  from: FormatId,
  to: FormatId,
  options: ConversionOptions = {},
): Promise<{ blob: Blob; thumbnailDataUrl?: string }> {
  let sourceBlob = input;
  if (from === 'svg') {
    const rawSvg = ensureSvgDimensions(await input.text());
    sourceBlob = new Blob([rawSvg], { type: 'image/svg+xml;charset=utf-8' });
  }

  const img = await loadImageElement(sourceBlob);
  const srcW = Math.max(1, img.naturalWidth || 512);
  const srcH = Math.max(1, img.naturalHeight || 512);

  const crop = options.cropRect ?? { x: 0, y: 0, width: srcW, height: srcH };
  const cropW = Math.max(1, Math.round(crop.width));
  const cropH = Math.max(1, Math.round(crop.height));

  let targetW = cropW;
  let targetH = cropH;
  const maintain = options.maintainAspect !== false;

  if (options.maxWidth && options.maxHeight) {
    if (maintain) {
      const ratio = Math.min(options.maxWidth / cropW, options.maxHeight / cropH, 1);
      targetW = Math.max(1, Math.round(cropW * ratio));
      targetH = Math.max(1, Math.round(cropH * ratio));
    } else {
      targetW = Math.max(1, options.maxWidth);
      targetH = Math.max(1, options.maxHeight);
    }
  } else if (options.maxWidth) {
    const ratio = options.maxWidth / cropW;
    targetW = Math.max(1, options.maxWidth);
    targetH = maintain ? Math.max(1, Math.round(cropH * ratio)) : cropH;
  } else if (options.maxHeight) {
    const ratio = options.maxHeight / cropH;
    targetH = Math.max(1, options.maxHeight);
    targetW = maintain ? Math.max(1, Math.round(cropW * ratio)) : cropW;
  }

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas context unavailable.');

  if (to === 'jpg' || to === 'bmp') {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, targetW, targetH);
  }
  if (options.grayscale) {
    ctx.filter = 'grayscale(100%)';
  }
  ctx.drawImage(img, crop.x, crop.y, cropW, cropH, 0, 0, targetW, targetH);

  const thumbnailDataUrl = buildThumbnailDataUrl(canvas, targetW, targetH);
  const q = options.quality ?? 0.88;

  if (to === 'ico') {
    const sizes = [16, 32, 48, 256];
    const entries: { size: number; pngBytes: Uint8Array }[] = [];
    for (const s of sizes) {
      const ic = document.createElement('canvas');
      ic.width = s;
      ic.height = s;
      const ictx = ic.getContext('2d')!;
      ictx.drawImage(canvas, 0, 0, s, s);
      const pngBlob = await canvasToBlob(ic, 'image/png');
      entries.push({ size: s, pngBytes: new Uint8Array(await pngBlob.arrayBuffer()) });
    }
    return { blob: encodeIcoFromRgba(entries), thumbnailDataUrl };
  }

  if (to === 'bmp') {
    const imgData = ctx.getImageData(0, 0, targetW, targetH);
    return { blob: encodeBmpFromImageData(imgData), thumbnailDataUrl };
  }

  if (to === 'avif' && !canEncodeAvif()) {
    throw new Error('This browser cannot encode AVIF natively — use WebP or PNG instead.');
  }

  const mimeMap: Record<string, string> = {
    png: 'image/png',
    jpg: 'image/jpeg',
    webp: 'image/webp',
    avif: 'image/avif',
  };
  const mime = mimeMap[to] ?? 'image/png';
  const outBlob = await canvasToBlob(canvas, mime, q);
  if (to === 'avif' && outBlob.type !== 'image/avif') {
    throw new Error('This browser cannot encode AVIF natively — use WebP or PNG instead.');
  }
  return { blob: outBlob, thumbnailDataUrl };
}

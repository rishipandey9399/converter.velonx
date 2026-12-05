import { detectMagicFromBytes } from '../../lib/magic-bytes';
import type { ConversionOptions, FormatId } from '../types';
import { convertHeicBlob } from './heic.adapter';
import { renderImageBlob } from './image.adapter';

async function getPdfJs() {
  const pdfjs = await import('pdfjs-dist');
  pdfjs.GlobalWorkerOptions.workerSrc = new URL(
    'pdfjs-dist/build/pdf.worker.min.mjs',
    import.meta.url,
  ).toString();
  return pdfjs;
}

export function sanitizeWinAnsi(input: string): string {
  return input
    .replace(/[\u2018\u2019\u201A\u201B]/g, "'")
    .replace(/[\u201C\u201D\u201E\u201F]/g, '"')
    .replace(/[\u2013\u2014\u2015]/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/\u2022/g, '*')
    .replace(/\u2192/g, '->')
    .replace(/\u2190/g, '<-')
    .replace(/\u00A0/g, ' ')
    .replace(/[^\x20-\x7E\xA0-\xFF\n]/g, '?');
}

export function parsePageRange(expr: string, totalPages: number): number[] {
  const trimmed = expr.trim();
  if (!trimmed || trimmed.toLowerCase() === 'all') {
    return Array.from({ length: totalPages }, (_, i) => i);
  }
  const indices = new Set<number>();
  for (const part of trimmed.split(',')) {
    const seg = part.trim();
    if (!seg) continue;
    if (seg.includes('-')) {
      const [aStr, bStr] = seg.split('-');
      const a = Math.max(1, Number(aStr));
      const b = Math.min(totalPages, Number(bStr));
      if (!Number.isInteger(a) || !Number.isInteger(b) || a > b) continue;
      for (let p = a; p <= b; p++) indices.add(p - 1);
    } else {
      const p = Number(seg);
      if (Number.isInteger(p) && p >= 1 && p <= totalPages) indices.add(p - 1);
    }
  }
  return Array.from(indices).sort((a, b) => a - b);
}

async function embedImageResilient(
  doc: import('pdf-lib').PDFDocument,
  file: Blob,
) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const fileName = 'name' in file && typeof (file as File).name === 'string' ? (file as File).name : '';
  const detected = detectMagicFromBytes(bytes.slice(0, 4096), fileName, file.type);
  let srcFmt: FormatId = detected.format !== 'unknown' ? detected.format : 'png';

  // Decode HEIC/HEIF first
  if (srcFmt === 'heic') {
    const jpgBlob = await convertHeicBlob(file, 'jpg', 0.92);
    const jpgBytes = new Uint8Array(await jpgBlob.arrayBuffer());
    try {
      return await doc.embedJpg(jpgBytes);
    } catch {
      const { blob } = await renderImageBlob(jpgBlob, 'jpg', 'png');
      return doc.embedPng(new Uint8Array(await blob.arrayBuffer()));
    }
  }

  // Try direct PNG embed, fallback to Canvas re-encode
  if (srcFmt === 'png') {
    try {
      return await doc.embedPng(bytes);
    } catch {
      const { blob } = await renderImageBlob(file, 'png', 'png');
      return doc.embedPng(new Uint8Array(await blob.arrayBuffer()));
    }
  }

  // Try direct JPEG embed, fallback to Canvas baseline sRGB JPEG, then PNG
  if (srcFmt === 'jpg') {
    try {
      return await doc.embedJpg(bytes);
    } catch {
      try {
        const { blob } = await renderImageBlob(file, 'jpg', 'jpg', { quality: 0.92 });
        return await doc.embedJpg(new Uint8Array(await blob.arrayBuffer()));
      } catch {
        const { blob } = await renderImageBlob(file, 'jpg', 'png');
        return doc.embedPng(new Uint8Array(await blob.arrayBuffer()));
      }
    }
  }

  // All other image formats (WebP, SVG, BMP, GIF, AVIF, etc.) -> rasterize via Canvas to PNG
  const { blob } = await renderImageBlob(file, srcFmt, 'png');
  return doc.embedPng(new Uint8Array(await blob.arrayBuffer()));
}

export async function imagesToPdf(files: Blob[]): Promise<Blob> {
  const { PDFDocument } = await import('pdf-lib');
  const doc = await PDFDocument.create();

  for (const file of files) {
    const img = await embedImageResilient(doc, file);
    const page = doc.addPage([img.width, img.height]);
    page.drawImage(img, { x: 0, y: 0, width: img.width, height: img.height });
  }

  const pdfBytes = await doc.save({ useObjectStreams: true });
  return new Blob([pdfBytes.slice().buffer], { type: 'application/pdf' });
}

export async function textToPdf(text: string): Promise<Blob> {
  const { PDFDocument, StandardFonts, rgb } = await import('pdf-lib');
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const fontSize = 11;
  const lineHeight = 15;
  const margin = 48;
  const pageW = 595.28;
  const pageH = 841.89;
  const maxWidth = pageW - margin * 2;

  const clean = sanitizeWinAnsi(
    text
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\r\n/g, '\n')
      .replace(/\t/g, '  '),
  );
  const rawLines = clean.split('\n');
  const wrapped: string[] = [];

  for (const line of rawLines) {
    if (!line.trim()) {
      wrapped.push('');
      continue;
    }
    const words = line.split(/\s+/);
    let current = '';
    for (const w of words) {
      const candidate = current ? `${current} ${w}` : w;
      if (font.widthOfTextAtSize(candidate, fontSize) <= maxWidth) {
        current = candidate;
      } else {
        if (current) wrapped.push(current);
        current = w;
      }
    }
    if (current) wrapped.push(current);
  }

  let page = doc.addPage([pageW, pageH]);
  let y = pageH - margin;
  for (const line of wrapped) {
    if (y < margin + lineHeight) {
      page = doc.addPage([pageW, pageH]);
      y = pageH - margin;
    }
    if (line) {
      page.drawText(line, { x: margin, y, size: fontSize, font, color: rgb(0.07, 0.07, 0.07) });
    }
    y -= lineHeight;
  }

  const out = await doc.save({ useObjectStreams: true });
  return new Blob([out.slice().buffer], { type: 'application/pdf' });
}

export async function mergePdfBlobs(blobs: Blob[]): Promise<Blob> {
  const { PDFDocument } = await import('pdf-lib');
  const merged = await PDFDocument.create();
  for (const blob of blobs) {
    const src = await PDFDocument.load(await blob.arrayBuffer());
    const copied = await merged.copyPages(src, src.getPageIndices());
    copied.forEach((p) => merged.addPage(p));
  }
  const out = await merged.save({ useObjectStreams: true });
  return new Blob([out.slice().buffer], { type: 'application/pdf' });
}

export async function rotatePdfBlob(blob: Blob, deg: 90 | 180 | 270): Promise<Blob> {
  const { PDFDocument, degrees } = await import('pdf-lib');
  const doc = await PDFDocument.load(await blob.arrayBuffer());
  for (const page of doc.getPages()) {
    const cur = page.getRotation().angle;
    page.setRotation(degrees((cur + deg) % 360));
  }
  const out = await doc.save({ useObjectStreams: true });
  return new Blob([out.slice().buffer], { type: 'application/pdf' });
}

export async function compressPdfBlob(blob: Blob): Promise<Blob> {
  const { PDFDocument } = await import('pdf-lib');
  const src = await PDFDocument.load(await blob.arrayBuffer(), { ignoreEncryption: true });
  const fresh = await PDFDocument.create();
  const pages = await fresh.copyPages(src, src.getPageIndices());
  pages.forEach((p) => fresh.addPage(p));
  const out = await fresh.save({ useObjectStreams: true, addDefaultPage: false });
  return new Blob([out.slice().buffer], { type: 'application/pdf' });
}

export async function splitPdfBlob(blob: Blob, pageRangeExpr = ''): Promise<Blob[]> {
  const { PDFDocument } = await import('pdf-lib');
  const src = await PDFDocument.load(await blob.arrayBuffer());
  const total = src.getPageCount();
  const indices = pageRangeExpr ? parsePageRange(pageRangeExpr, total) : src.getPageIndices();

  if (pageRangeExpr) {
    const doc = await PDFDocument.create();
    const pages = await doc.copyPages(src, indices);
    pages.forEach((p) => doc.addPage(p));
    const out = await doc.save({ useObjectStreams: true });
    return [new Blob([out.slice().buffer], { type: 'application/pdf' })];
  }

  const results: Blob[] = [];
  for (const idx of indices) {
    const doc = await PDFDocument.create();
    const [page] = await doc.copyPages(src, [idx]);
    doc.addPage(page);
    const out = await doc.save({ useObjectStreams: true });
    results.push(new Blob([out.slice().buffer], { type: 'application/pdf' }));
  }
  return results;
}

export async function pdfToImages(
  blob: Blob,
  to: 'png' | 'jpg',
  scale = 1.75,
  quality = 0.88,
): Promise<{ blob: Blob; page: number }[]> {
  const pdfjs = await getPdfJs();
  const data = new Uint8Array(await blob.arrayBuffer());
  const doc = await pdfjs.getDocument({ data }).promise;
  const outputs: { blob: Blob; page: number }[] = [];

  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p);
    const viewport = page.getViewport({ scale });
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(viewport.width));
    canvas.height = Math.max(1, Math.round(viewport.height));
    const ctx = canvas.getContext('2d')!;
    if (to === 'jpg') {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    await page.render({ canvasContext: ctx, viewport }).promise;
    const mime = to === 'jpg' ? 'image/jpeg' : 'image/png';
    const pageBlob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('PDF render failed'))), mime, quality);
    });
    outputs.push({ blob: pageBlob, page: p });
  }
  return outputs;
}

export async function pdfToText(blob: Blob): Promise<string> {
  const pdfjs = await getPdfJs();
  const data = new Uint8Array(await blob.arrayBuffer());
  const doc = await pdfjs.getDocument({ data }).promise;
  const pages: string[] = [];
  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p);
    const content = await page.getTextContent();
    const text = content.items
      .map((item) => ('str' in item ? item.str : ''))
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim();
    pages.push(`--- Page ${p} ---\n${text || '(No selectable text on this page)'}`);
  }
  return pages.join('\n\n');
}

export async function convertPdfStep(
  input: Blob,
  from: FormatId,
  to: FormatId,
  options: ConversionOptions = {},
): Promise<Blob> {
  if ((from === 'png' || from === 'jpg') && to === 'pdf') {
    return imagesToPdf([input]);
  }
  if ((from === 'txt' || from === 'html') && to === 'pdf') {
    return textToPdf(await input.text());
  }
  if (from === 'pdf' && to === 'txt') {
    const txt = await pdfToText(input);
    return new Blob([txt], { type: 'text/plain;charset=utf-8' });
  }
  if (from === 'pdf' && (to === 'png' || to === 'jpg')) {
    const pages = await pdfToImages(input, to, 1.75, options.quality ?? 0.88);
    if (pages.length === 1) return pages[0].blob;
    const JSZip = (await import('jszip')).default;
    const zip = new JSZip();
    pages.forEach((p) => {
      zip.file(`page-${String(p.page).padStart(3, '0')}.${to}`, p.blob);
    });
    return zip.generateAsync({ type: 'blob' });
  }
  throw new Error(`Unsupported PDF conversion ${from} -> ${to}`);
}

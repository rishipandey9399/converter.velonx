import type { ConversionOptions, ConversionPreset, FormatCategory } from './types';

const VALID_CATEGORIES = new Set<FormatCategory>([
  'image',
  'pdf',
  'media',
  'data',
  'document',
  'subtitle',
  'archive',
  'geospatial',
]);

function clampNum(v: unknown, min: number, max: number): number | undefined {
  if (typeof v !== 'number' || !Number.isFinite(v)) return undefined;
  return Math.min(max, Math.max(min, v));
}

function sanitizePresetOptions(raw: unknown): ConversionOptions {
  if (!raw || typeof raw !== 'object') return {};
  const o = raw as Record<string, unknown>;
  const safe: ConversionOptions = {};

  const quality = clampNum(o.quality, 0.1, 1);
  if (quality !== undefined) safe.quality = quality;

  const maxWidth = clampNum(o.maxWidth, 1, 16384);
  if (maxWidth !== undefined) safe.maxWidth = Math.round(maxWidth);

  const maxHeight = clampNum(o.maxHeight, 1, 16384);
  if (maxHeight !== undefined) safe.maxHeight = Math.round(maxHeight);

  if (typeof o.maintainAspect === 'boolean') safe.maintainAspect = o.maintainAspect;
  if (typeof o.grayscale === 'boolean') safe.grayscale = o.grayscale;

  const gifFps = clampNum(o.gifFps, 1, 60);
  if (gifFps !== undefined) safe.gifFps = Math.round(gifFps);

  const gifWidth = clampNum(o.gifWidth, 64, 2560);
  if (gifWidth !== undefined) safe.gifWidth = Math.round(gifWidth);

  const gifSpeed = clampNum(o.gifSpeed, 0.25, 8);
  if (gifSpeed !== undefined) safe.gifSpeed = gifSpeed;

  if (o.pdfRotateDeg === 90 || o.pdfRotateDeg === 180 || o.pdfRotateDeg === 270) {
    safe.pdfRotateDeg = o.pdfRotateDeg;
  }
  if (typeof o.pdfPages === 'string') safe.pdfPages = o.pdfPages.slice(0, 120);
  if (typeof o.videoScale720p === 'boolean') safe.videoScale720p = o.videoScale720p;

  const audioBitrateKbps = clampNum(o.audioBitrateKbps, 32, 512);
  if (audioBitrateKbps !== undefined) safe.audioBitrateKbps = Math.round(audioBitrateKbps);

  if (typeof o.filenameTemplate === 'string') {
    const cleanTpl = o.filenameTemplate.replace(/[\\/:*?"<>|\x00-\x1f\x7f]/g, '_').replace(/\.\.+/g, '.').slice(0, 100);
    if (cleanTpl) safe.filenameTemplate = cleanTpl;
  }

  return safe;
}

export const BUILTIN_PRESETS: ConversionPreset[] = [
  {
    id: 'webp-85',
    name: 'WebP 85% Balanced',
    description: 'High visual fidelity with ~60% smaller web file size.',
    category: 'image',
    targetFormat: 'webp',
    options: { quality: 0.85, filenameTemplate: '{name}.{ext}' },
    builtIn: true,
  },
  {
    id: 'jpg-75',
    name: 'JPG Compact 75%',
    description: 'Lightweight JPEG compression for photos and sharing.',
    category: 'image',
    targetFormat: 'jpg',
    options: { quality: 0.75, filenameTemplate: '{name}.{ext}' },
    builtIn: true,
  },
  {
    id: 'thumb-800',
    name: 'Thumbnail 800px',
    description: 'Resize longest/max width to 800px while preserving aspect ratio.',
    category: 'image',
    targetFormat: 'webp',
    options: { quality: 0.84, maxWidth: 800, maintainAspect: true, filenameTemplate: '{name}_800w.{ext}' },
    builtIn: true,
  },
  {
    id: 'gif-480',
    name: 'GIF 12fps (480px)',
    description: 'Filee default video-to-GIF preset: 12 fps, 480px max width.',
    category: 'media',
    targetFormat: 'gif',
    options: { gifFps: 12, gifWidth: 480, gifSpeed: 1, filenameTemplate: '{name}.{ext}' },
    builtIn: true,
  },
  {
    id: 'gif-fast',
    name: 'GIF 2x Speed',
    description: 'Sped-up 2x timelapse GIF at 15 fps and 480px width.',
    category: 'media',
    targetFormat: 'gif',
    options: { gifFps: 15, gifWidth: 480, gifSpeed: 2, filenameTemplate: '{name}_2x.{ext}' },
    builtIn: true,
  },
  {
    id: 'mp3-192',
    name: 'MP3 192 kbps',
    description: 'Clean portable audio track extraction or transcode.',
    category: 'media',
    targetFormat: 'mp3',
    options: { audioBitrateKbps: 192, filenameTemplate: '{name}.{ext}' },
    builtIn: true,
  },
  {
    id: 'video-720p',
    name: 'MP4 720p Compact',
    description: 'Downscales video to 720p H.264 for fast sharing.',
    category: 'media',
    targetFormat: 'mp4',
    options: { videoScale720p: true, filenameTemplate: '{name}_720p.{ext}' },
    builtIn: true,
  },
  {
    id: 'pdf-compact',
    name: 'PDF Compact',
    description: 'Re-saves PDF with object streams compressed to reduce bloat.',
    category: 'pdf',
    action: 'compress',
    options: { filenameTemplate: '{name}_compact.{ext}' },
    builtIn: true,
  },
];

export function exportPresetsJson(presets: ConversionPreset[]): string {
  return JSON.stringify(
    {
      schema: 'velonx-presets-v1',
      exportedAt: new Date().toISOString(),
      presets,
    },
    null,
    2,
  );
}

export function parseImportedPresets(raw: string): ConversionPreset[] {
  const parsed = JSON.parse(raw) as { schema?: string; presets?: unknown[] } | unknown[];
  const list = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.presets) ? parsed.presets : null;
  if (!list) throw new Error('Invalid preset JSON format.');

  return list.slice(0, 100).map((item, idx) => {
    const p = item as Partial<ConversionPreset>;
    if (!p.name || !p.category || !p.options || !VALID_CATEGORIES.has(p.category)) {
      throw new Error(`Preset #${idx + 1} is missing a valid name, category, or options.`);
    }
    return {
      id: typeof p.id === 'string' && p.id.length <= 64 ? p.id : `imported-${Date.now()}-${idx}`,
      name: String(p.name).slice(0, 80),
      description: String(p.description || 'Imported custom preset').slice(0, 200),
      category: p.category,
      targetFormat: typeof p.targetFormat === 'string' ? p.targetFormat : undefined,
      action: typeof p.action === 'string' ? p.action : undefined,
      options: sanitizePresetOptions(p.options),
      builtIn: false,
    };
  });
}

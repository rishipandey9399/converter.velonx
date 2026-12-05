import type { FormatId } from '../engine/types';

export interface DetectionResult {
  format: FormatId | 'unknown';
  confidence: 'magic' | 'text' | 'mime' | 'extension' | 'unknown';
  mime: string;
  details: string;
}

const EXT_MAP: Record<string, FormatId> = {
  png: 'png',
  jpg: 'jpg',
  jpeg: 'jpg',
  jpe: 'jpg',
  webp: 'webp',
  avif: 'avif',
  gif: 'gif',
  bmp: 'bmp',
  ico: 'ico',
  svg: 'svg',
  heic: 'heic',
  heif: 'heic',
  pdf: 'pdf',
  mp4: 'mp4',
  m4v: 'mp4',
  mov: 'mov',
  mkv: 'mkv',
  webm: 'webm',
  avi: 'mp4',
  mp3: 'mp3',
  wav: 'wav',
  flac: 'flac',
  ogg: 'ogg',
  oga: 'ogg',
  m4a: 'm4a',
  aac: 'm4a',
  json: 'json',
  jsonl: 'jsonl',
  ndjson: 'jsonl',
  yaml: 'yaml',
  yml: 'yaml',
  toml: 'toml',
  xml: 'xml',
  csv: 'csv',
  tsv: 'tsv',
  xlsx: 'xlsx',
  xls: 'xlsx',
  ods: 'xlsx',
  vcf: 'vcf',
  vcard: 'vcf',
  ics: 'ics',
  ical: 'ics',
  docx: 'docx',
  md: 'md',
  markdown: 'md',
  html: 'html',
  htm: 'html',
  txt: 'txt',
  log: 'txt',
  srt: 'srt',
  vtt: 'vtt',
  ass: 'ass',
  ssa: 'ass',
  lrc: 'lrc',
  zip: 'zip',
  gz: 'gz',
  gzip: 'gz',
  cbz: 'cbz',
  geojson: 'geojson',
  kml: 'kml',
  gpx: 'gpx',
};

const MIME_MAP: Record<string, FormatId> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'image/avif': 'avif',
  'image/gif': 'gif',
  'image/bmp': 'bmp',
  'image/x-icon': 'ico',
  'image/vnd.microsoft.icon': 'ico',
  'image/svg+xml': 'svg',
  'image/heic': 'heic',
  'image/heif': 'heic',
  'application/pdf': 'pdf',
  'video/mp4': 'mp4',
  'video/quicktime': 'mov',
  'video/x-matroska': 'mkv',
  'video/webm': 'webm',
  'audio/mpeg': 'mp3',
  'audio/wav': 'wav',
  'audio/x-wav': 'wav',
  'audio/flac': 'flac',
  'audio/ogg': 'ogg',
  'audio/mp4': 'm4a',
  'application/json': 'json',
  'application/geo+json': 'geojson',
  'application/yaml': 'yaml',
  'text/yaml': 'yaml',
  'application/toml': 'toml',
  'application/xml': 'xml',
  'text/xml': 'xml',
  'text/csv': 'csv',
  'text/tab-separated-values': 'tsv',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'xlsx',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
  'text/markdown': 'md',
  'text/html': 'html',
  'text/plain': 'txt',
  'text/vtt': 'vtt',
  'application/zip': 'zip',
  'application/x-zip-compressed': 'zip',
  'application/gzip': 'gz',
};

function ascii(bytes: Uint8Array, start: number, len: number): string {
  if (bytes.length < start + len) return '';
  let out = '';
  for (let i = start; i < start + len; i++) {
    out += String.fromCharCode(bytes[i]);
  }
  return out;
}

export function detectMagicFromBytes(
  bytes: Uint8Array,
  fileName = '',
  mime = '',
): DetectionResult {
  const ext = fileName.includes('.') ? fileName.split('.').pop()!.toLowerCase() : '';

  // Binary signatures
  if (bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
    return { format: 'png', confidence: 'magic', mime: 'image/png', details: 'PNG signature (89 50 4E 47)' };
  }
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { format: 'jpg', confidence: 'magic', mime: 'image/jpeg', details: 'JPEG SOI marker (FF D8 FF)' };
  }
  if (bytes.length >= 12 && ascii(bytes, 0, 4) === 'RIFF' && ascii(bytes, 8, 4) === 'WEBP') {
    return { format: 'webp', confidence: 'magic', mime: 'image/webp', details: 'RIFF/WEBP container' };
  }
  if (bytes.length >= 12 && ascii(bytes, 0, 4) === 'RIFF' && ascii(bytes, 8, 4) === 'WAVE') {
    return { format: 'wav', confidence: 'magic', mime: 'audio/wav', details: 'RIFF/WAVE audio' };
  }
  if (bytes.length >= 6 && (ascii(bytes, 0, 6) === 'GIF87a' || ascii(bytes, 0, 6) === 'GIF89a')) {
    return { format: 'gif', confidence: 'magic', mime: 'image/gif', details: 'GIF87a/89a header' };
  }
  if (bytes.length >= 2 && bytes[0] === 0x42 && bytes[1] === 0x4d) {
    return { format: 'bmp', confidence: 'magic', mime: 'image/bmp', details: 'BMP header (42 4D)' };
  }
  if (bytes.length >= 4 && bytes[0] === 0x00 && bytes[1] === 0x00 && bytes[2] === 0x01 && bytes[3] === 0x00) {
    return { format: 'ico', confidence: 'magic', mime: 'image/x-icon', details: 'ICO icon directory' };
  }
  if (bytes.length >= 5 && ascii(bytes, 0, 5) === '%PDF-') {
    return { format: 'pdf', confidence: 'magic', mime: 'application/pdf', details: 'PDF header (%PDF-)' };
  }
  if (bytes.length >= 4 && ascii(bytes, 0, 4) === 'fLaC') {
    return { format: 'flac', confidence: 'magic', mime: 'audio/flac', details: 'FLAC stream marker' };
  }
  if (bytes.length >= 4 && ascii(bytes, 0, 4) === 'OggS') {
    return { format: 'ogg', confidence: 'magic', mime: 'audio/ogg', details: 'OggS container' };
  }
  if (bytes.length >= 4 && ascii(bytes, 0, 4) === '\x1a\x45\xdf\xa3') {
    const format: FormatId = ext === 'webm' || mime === 'video/webm' ? 'webm' : 'mkv';
    return { format, confidence: 'magic', mime: format === 'webm' ? 'video/webm' : 'video/x-matroska', details: 'EBML Matroska/WebM' };
  }
  if (bytes.length >= 12 && ascii(bytes, 4, 4) === 'ftyp') {
    const brand = ascii(bytes, 8, 4).toLowerCase();
    if (['heic', 'heix', 'hevc', 'mif1', 'msf1'].includes(brand)) {
      return { format: 'heic', confidence: 'magic', mime: 'image/heic', details: `ISO BMFF (${brand})` };
    }
    if (brand === 'avif' || brand === 'avis') {
      return { format: 'avif', confidence: 'magic', mime: 'image/avif', details: `ISO BMFF (${brand})` };
    }
    if (brand === 'qt  ') {
      return { format: 'mov', confidence: 'magic', mime: 'video/quicktime', details: 'QuickTime MOV (ftyp qt)' };
    }
    if (brand.startsWith('m4a')) {
      return { format: 'm4a', confidence: 'magic', mime: 'audio/mp4', details: 'M4A audio (ftyp M4A)' };
    }
    return { format: ext === 'mov' ? 'mov' : ext === 'm4a' ? 'm4a' : 'mp4', confidence: 'magic', mime: 'video/mp4', details: `ISO BMFF (${brand})` };
  }
  if (bytes.length >= 3 && (ascii(bytes, 0, 3) === 'ID3' || (bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0))) {
    return { format: 'mp3', confidence: 'magic', mime: 'audio/mpeg', details: 'MP3 ID3 / MPEG frame sync' };
  }
  if (bytes.length >= 2 && bytes[0] === 0x1f && bytes[1] === 0x8b) {
    return { format: 'gz', confidence: 'magic', mime: 'application/gzip', details: 'GZIP stream (1F 8B)' };
  }
  if (bytes.length >= 4 && bytes[0] === 0x50 && bytes[1] === 0x4b && (bytes[2] === 0x03 || bytes[2] === 0x05)) {
    if (ext === 'docx') {
      return { format: 'docx', confidence: 'magic', mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', details: 'OOXML ZIP (DOCX)' };
    }
    if (ext === 'xlsx') {
      return { format: 'xlsx', confidence: 'magic', mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', details: 'OOXML ZIP (XLSX)' };
    }
    if (ext === 'cbz') {
      return { format: 'cbz', confidence: 'magic', mime: 'application/vnd.comicbook+zip', details: 'Comic Book ZIP (CBZ)' };
    }
    return { format: 'zip', confidence: 'magic', mime: 'application/zip', details: 'PKZIP archive (50 4B)' };
  }

  // Text heuristics on prefix
  const textSlice = new TextDecoder('utf-8', { fatal: false }).decode(bytes.slice(0, 2048)).trimStart();
  const lower = textSlice.toLowerCase();

  if (lower.startsWith('<svg') || (lower.startsWith('<?xml') && lower.includes('<svg'))) {
    return { format: 'svg', confidence: 'text', mime: 'image/svg+xml', details: 'SVG XML root' };
  }
  if (lower.startsWith('webvtt')) {
    return { format: 'vtt', confidence: 'text', mime: 'text/vtt', details: 'WebVTT header' };
  }
  if (lower.startsWith('[script info]') || lower.includes('[v4+ styles]')) {
    return { format: 'ass', confidence: 'text', mime: 'text/plain', details: 'ASS/SSA subtitle header' };
  }
  if (/^\d+\s*\r?\n\d{2}:\d{2}:\d{2},\d{3}\s*-->/.test(textSlice)) {
    return { format: 'srt', confidence: 'text', mime: 'application/x-subrip', details: 'SRT timecode cue' };
  }
  if (lower.startsWith('<!doctype html') || lower.startsWith('<html')) {
    return { format: 'html', confidence: 'text', mime: 'text/html', details: 'HTML document' };
  }
  if (lower.includes('<kml')) {
    return { format: 'kml', confidence: 'text', mime: 'application/vnd.google-earth.kml+xml', details: 'KML geospatial XML' };
  }
  if (lower.includes('<gpx')) {
    return { format: 'gpx', confidence: 'text', mime: 'application/gpx+xml', details: 'GPX track XML' };
  }
  if (lower.startsWith('begin:vcard')) {
    return { format: 'vcf', confidence: 'text', mime: 'text/vcard', details: 'vCard contact block' };
  }
  if (lower.startsWith('begin:vcalendar')) {
    return { format: 'ics', confidence: 'text', mime: 'text/calendar', details: 'iCalendar block' };
  }
  if (lower.startsWith('<?xml') || (textSlice.startsWith('<') && !ext)) {
    return { format: 'xml', confidence: 'text', mime: 'application/xml', details: 'XML markup' };
  }
  if ((textSlice.startsWith('{') || textSlice.startsWith('[')) && ext !== 'jsonl') {
    if (textSlice.includes('"FeatureCollection"') || textSlice.includes('"Feature"')) {
      return { format: 'geojson', confidence: 'text', mime: 'application/geo+json', details: 'GeoJSON object' };
    }
    if (!ext || ext === 'json') {
      return { format: 'json', confidence: 'text', mime: 'application/json', details: 'JSON payload' };
    }
  }

  if (ext && EXT_MAP[ext]) {
    return {
      format: EXT_MAP[ext],
      confidence: 'extension',
      mime: mime || 'application/octet-stream',
      details: `Matched .${ext} extension`,
    };
  }
  if (mime && MIME_MAP[mime]) {
    return {
      format: MIME_MAP[mime],
      confidence: 'mime',
      mime,
      details: `Matched MIME ${mime}`,
    };
  }
  // Printable UTF-8 text fallback (handles .log, .ini, .env, .py, .ts, .sql, etc.)
  const sample = bytes.slice(0, Math.min(bytes.length, 1024));
  if (sample.length > 0 && !sample.includes(0x00)) {
    let printable = 0;
    for (let i = 0; i < sample.length; i++) {
      const b = sample[i];
      if ((b >= 0x20 && b <= 0x7e) || b === 0x09 || b === 0x0a || b === 0x0d || b >= 0x80) {
        printable++;
      }
    }
    if (printable / sample.length >= 0.9) {
      return {
        format: 'txt',
        confidence: 'text',
        mime: mime || 'text/plain',
        details: 'UTF-8 plain text heuristic',
      };
    }
  }
  return { format: 'unknown', confidence: 'unknown', mime: mime || 'application/octet-stream', details: 'Unrecognized binary/text' };
}

export async function detectFileFormat(file: File): Promise<DetectionResult> {
  const head = new Uint8Array(await file.slice(0, 4096).arrayBuffer());
  return detectMagicFromBytes(head, file.name, file.type);
}

export function detectFormatFromMimeOrName(mime: string, name = ''): FormatId | 'unknown' {
  if (mime && MIME_MAP[mime]) return MIME_MAP[mime];
  const ext = name.includes('.') ? name.split('.').pop()!.toLowerCase() : '';
  if (ext && EXT_MAP[ext]) return EXT_MAP[ext];
  return 'unknown';
}

export interface HexLine {
  offset: string;
  hex: string;
  ascii: string;
}

export function formatHexDump(bytes: Uint8Array, maxBytes = 512): HexLine[] {
  const limit = Math.min(bytes.length, maxBytes);
  const lines: HexLine[] = [];
  for (let i = 0; i < limit; i += 16) {
    const chunk = bytes.slice(i, Math.min(i + 16, limit));
    const hexParts: string[] = [];
    let asciiPart = '';
    for (let j = 0; j < 16; j++) {
      if (j < chunk.length) {
        hexParts.push(chunk[j].toString(16).padStart(2, '0').toUpperCase());
        asciiPart += chunk[j] >= 32 && chunk[j] <= 126 ? String.fromCharCode(chunk[j]) : '.';
      } else {
        hexParts.push('  ');
        asciiPart += ' ';
      }
    }
    lines.push({
      offset: i.toString(16).padStart(8, '0').toUpperCase(),
      hex: `${hexParts.slice(0, 8).join(' ')}  ${hexParts.slice(8).join(' ')}`,
      ascii: asciiPart,
    });
  }
  return lines;
}

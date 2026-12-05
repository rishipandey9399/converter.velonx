import { describe, expect, it } from 'vitest';
import {
  csvToRecords,
  decodeBase64Utf8,
  decodeHtmlEntities,
  decodeJwt,
  encodeBase64Utf8,
  encodeHtmlEntities,
  recordsToCsv,
} from '../codecs';
import { contrastRatio, parseColorToRgb, rgbToHex, rgbToHsl } from '../color';
import { parseCronExpression } from '../cron';
import { aesDecryptBytes, aesDecryptText, aesEncryptBytes, aesEncryptText, generateNanoId, generateUlid, generateUuidV4, md5Hex } from '../crypto';
import { buildOutputFileName, formatBytes, formatDelta, sanitizeOutputFilename } from '../format';
import { detectMagicFromBytes } from '../magic-bytes';
import { parseConversionIntent, searchTools } from '../search';
import { diffLines } from '../text-diff';

describe('core codecs & formatting', () => {
  it('encodes and decodes UTF-8 Base64', () => {
    const sample = 'Velonx 🚀 Converter!';
    const b64 = encodeBase64Utf8(sample);
    expect(decodeBase64Utf8(b64)).toBe(sample);
  });

  it('escapes and unescapes HTML entities', () => {
    const raw = `<div title="x">A & B</div>`;
    expect(decodeHtmlEntities(encodeHtmlEntities(raw))).toBe(raw);
  });

  it('parses and serializes RFC-4180 CSV with quoted commas', () => {
    const csv = 'name,note\n"Alice","Hello, World"\n"Bob","Line ""two"""';
    const recs = csvToRecords(csv);
    expect(recs).toEqual([
      { name: 'Alice', note: 'Hello, World' },
      { name: 'Bob', note: 'Line "two"' },
    ]);
    expect(recordsToCsv(recs)).toContain('"Hello, World"');
  });

  it('decodes JWT payloads', () => {
    const token =
      'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjMiLCJuYW1lIjoiVmVsb254In0.sig';
    const res = decodeJwt(token);
    expect(res.header.alg).toBe('HS256');
    expect(res.payload.name).toBe('Velonx');
  });

  it('formats bytes, deltas, and filename templates with path traversal sanitization', () => {
    expect(formatBytes(1536)).toBe('1.5 KB');
    expect(formatDelta(1000, 400)).toBe('-60%');
    expect(buildOutputFileName('photo.png', 'webp', '{name}_{preset}.{ext}', 'WebP 85')).toBe(
      'photo_webp-85.webp',
    );
    expect(buildOutputFileName('doc.txt', 'pdf', '../../etc/passwd/{name}.{ext}')).not.toContain('/');
    expect(buildOutputFileName('doc.txt', 'pdf', '../../etc/passwd/{name}.{ext}')).not.toContain('..');
    expect(sanitizeOutputFilename('..\\..\\evil\x00.txt', 'txt')).toBe('_._evil.txt');
  });
});

describe('magic bytes detection', () => {
  it('detects PNG, JPEG, PDF, ZIP, GZIP, and SVG/GeoJSON', () => {
    expect(detectMagicFromBytes(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])).format).toBe('png');
    expect(detectMagicFromBytes(new Uint8Array([0xff, 0xd8, 0xff, 0xe0])).format).toBe('jpg');
    expect(detectMagicFromBytes(new TextEncoder().encode('%PDF-1.7')).format).toBe('pdf');
    expect(detectMagicFromBytes(new Uint8Array([0x50, 0x4b, 0x03, 0x04])).format).toBe('zip');
    expect(detectMagicFromBytes(new Uint8Array([0x1f, 0x8b, 0x08])).format).toBe('gz');
    expect(detectMagicFromBytes(new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"></svg>')).format).toBe('svg');
    expect(detectMagicFromBytes(new TextEncoder().encode('{"type":"FeatureCollection","features":[]}')).format).toBe('geojson');
  });
});

describe('crypto, color, cron, diff & search', () => {
  it('computes RFC 1321 MD5 test vector', () => {
    expect(md5Hex('abc')).toBe('900150983cd24fb0d6963f7d28e17f72');
  });

  it('round-trips AES-256-GCM text encryption with VXE2 600k header', async () => {
    const cipher = await aesEncryptText('secret payload', 'pass-123');
    const plain = await aesDecryptText(cipher, 'pass-123');
    expect(plain).toBe('secret payload');

    const rawEnc = await aesEncryptBytes(new TextEncoder().encode('hello'), 'pw');
    expect(String.fromCharCode(...rawEnc.slice(0, 4))).toBe('VXE2');
    const rawDec = await aesDecryptBytes(rawEnc, 'pw');
    expect(new TextDecoder().decode(rawDec)).toBe('hello');
  });

  it('generates UUID, ULID, and NanoID', () => {
    expect(generateUuidV4()).toMatch(/^[0-9a-f-]{36}$/i);
    expect(generateUlid()).toHaveLength(26);
    expect(generateNanoId(16)).toHaveLength(16);
  });

  it('parses colors and calculates WCAG contrast', () => {
    const black = parseColorToRgb('#000000')!;
    const white = parseColorToRgb('rgb(255, 255, 255)')!;
    expect(rgbToHex(black)).toBe('#000000');
    expect(rgbToHsl(white).l).toBe(100);
    expect(contrastRatio(black, white)).toBe(21);
  });

  it('explains cron expressions and finds next runs', () => {
    const res = parseCronExpression('*/15 * * * *', 3, new Date('2026-01-01T00:00:00Z'));
    expect(res.valid).toBe(true);
    expect(res.nextRuns).toHaveLength(3);
  });

  it('computes line diffs', () => {
    const hunks = diffLines('a\nb\nc', 'a\nx\nc');
    expect(hunks.some((h) => h.type === 'remove' && h.line === 'b')).toBe(true);
    expect(hunks.some((h) => h.type === 'add' && h.line === 'x')).toBe(true);
  });

  it('detects direct conversion intents and searches tools', () => {
    expect(parseConversionIntent('svg to ico')?.to).toBe('ico');
    expect(parseConversionIntent('png -> webp')?.from).toBe('png');
    const hits = searchTools(
      [{ id: 'pdf-merge', title: 'PDF Merger', summary: 'Combine PDFs', category: 'pdf', keywords: ['join'] }],
      'merge',
    );
    expect(hits[0]?.id).toBe('pdf-merge');
  });
});

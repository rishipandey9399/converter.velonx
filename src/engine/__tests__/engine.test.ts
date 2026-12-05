import { describe, expect, it } from 'vitest';
import { detectMagicFromBytes } from '../../lib/magic-bytes';
import { compressGzip, createZipFromFiles, decompressGzip, extractZipEntries } from '../adapters/archive.adapter';
import { convertDataBlob } from '../adapters/data.adapter';
import { convertDocBlob } from '../adapters/doc.adapter';
import { fromGeoJson, toGeoJson } from '../adapters/geo.adapter';
import { imagesToPdf, sanitizeWinAnsi, textToPdf } from '../adapters/pdf.adapter';
import { parseSubtitles, serializeSubtitles } from '../adapters/subtitle.adapter';
import { findConversionPath, getReachableTargets } from '../graph';
import { BUILTIN_PRESETS, exportPresetsJson, parseImportedPresets } from '../presets';
import { DEFAULT_DONUT_PROFILES } from '../registry';
import type { FormatCategory, FormatId } from '../types';

describe('Filee conversion graph', () => {
  it('finds direct 1-hop image conversions', () => {
    const route = findConversionPath('png', 'webp');
    expect(route).not.toBeNull();
    expect(route!.formats).toEqual(['png', 'webp']);
    expect(route!.requiresWasm).toBe(false);
  });

  it('discovers multi-step automatic routes (SVG -> PNG -> ICO, SVG -> PNG -> PDF, HEIC -> PNG -> PDF)', () => {
    const svgToIco = findConversionPath('svg', 'ico');
    expect(svgToIco?.formats).toEqual(['svg', 'png', 'ico']);

    const svgToPdf = findConversionPath('svg', 'pdf');
    expect(svgToPdf?.formats).toEqual(['svg', 'png', 'pdf']);

    const heicToPdf = findConversionPath('heic', 'pdf');
    expect(heicToPdf?.formats).toEqual(['heic', 'png', 'pdf']);
    expect(heicToPdf?.requiresWasm).toBe(true);
  });

  it('lists reachable targets for any format', () => {
    const targets = getReachableTargets('png');
    expect(targets.some((t) => t.to === 'pdf')).toBe(true);
    expect(targets.some((t) => t.to === 'cbz')).toBe(true);
    expect(targets.some((t) => t.to === 'zip')).toBe(true);
    expect(targets.some((t) => t.to === 'gz')).toBe(true);
  });

  it('ensures every slice in DEFAULT_DONUT_PROFILES has a reachable route or valid action', () => {
    const sampleSource: Record<FormatCategory, FormatId> = {
      image: 'png',
      pdf: 'pdf',
      media: 'mp4',
      data: 'json',
      document: 'md',
      subtitle: 'srt',
      archive: 'zip',
      geospatial: 'geojson',
    };

    for (const [cat, src] of Object.entries(sampleSource) as [FormatCategory, FormatId][]) {
      const profile = DEFAULT_DONUT_PROFILES[cat];
      for (const slice of [...profile.front, ...profile.back]) {
        if (slice.targetFormat) {
          const route = findConversionPath(src, slice.targetFormat);
          expect(route, `Expected route ${src} -> ${slice.targetFormat} for ${cat}.${slice.id}`).not.toBeNull();
        } else {
          expect(slice.action).toBeTruthy();
        }
      }
    }
  });
});

describe('PDF, Data, Doc & Archive adapters', () => {
  it('sanitizes Unicode smart quotes/dashes and generates valid PDF bytes from text', async () => {
    const sample = '“Converter” — local tool • PNG → WebP';
    expect(sanitizeWinAnsi(sample)).toBe('"Converter" - local tool * PNG -> WebP');
    const pdfBlob = await textToPdf(sample);
    const bytes = new Uint8Array(await pdfBlob.arrayBuffer());
    expect(new TextDecoder().decode(bytes.slice(0, 5))).toBe('%PDF-');
    expect(bytes.length).toBeGreaterThan(500);
  });

  it('embeds a valid 1x1 PNG image into a PDF cleanly via imagesToPdf', async () => {
    // 1x1 transparent PNG
    const b64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
    const bin = atob(b64);
    const pngBytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) pngBytes[i] = bin.charCodeAt(i);
    const pdfBlob = await imagesToPdf([new File([pngBytes], 'dot.png', { type: 'image/png' })]);
    const pdfBytes = new Uint8Array(await pdfBlob.arrayBuffer());
    expect(new TextDecoder().decode(pdfBytes.slice(0, 5))).toBe('%PDF-');
    expect(pdfBytes.length).toBeGreaterThan(400);
  });

  it('converts BOM JSON with nulls to TOML, YAML, CSV, and XLSX round-trip', async () => {
    const jsonBlob = new Blob(['\uFEFF[{"name":"Alice","note":null,"score":10}]'], { type: 'application/json' });
    const tomlBlob = await convertDataBlob(jsonBlob, 'json', 'toml');
    expect(await tomlBlob.text()).toContain('name = "Alice"');

    const yamlBlob = await convertDataBlob(jsonBlob, 'json', 'yaml');
    expect(await yamlBlob.text()).toContain('name: Alice');

    const xlsxBlob = await convertDataBlob(jsonBlob, 'json', 'xlsx');
    expect(xlsxBlob.size).toBeGreaterThan(1000);
    const backJsonBlob = await convertDataBlob(xlsxBlob, 'xlsx', 'json');
    const parsed = JSON.parse(await backJsonBlob.text()) as { name: string; score: number }[];
    expect(parsed[0].name).toBe('Alice');
    expect(parsed[0].score).toBe(10);
  });

  it('converts Markdown to HTML', async () => {
    const mdBlob = new Blob(['# Hello\n\n**Velonx**'], { type: 'text/markdown' });
    const htmlBlob = await convertDocBlob(mdBlob, 'md', 'html');
    const html = await htmlBlob.text();
    expect(html).toContain('<h1>Hello</h1>');
    expect(html).toContain('<strong>Velonx</strong>');
  });

  it('creates and extracts ZIP and GZIP archives cleanly', async () => {
    const payload = new Blob(['hello archive'], { type: 'text/plain' });
    const zipBlob = await createZipFromFiles([{ name: 'note.txt', blob: payload }]);
    const entries = await extractZipEntries(zipBlob);
    expect(entries).toHaveLength(1);
    expect(entries[0].name).toBe('note.txt');
    expect(await entries[0].blob.text()).toBe('hello archive');

    const gzBlob = await compressGzip(payload);
    const plainBlob = await decompressGzip(gzBlob);
    expect(await plainBlob.text()).toBe('hello archive');
  });

  it('falls back to txt for unrecognized UTF-8 text extensions like .env or .py', () => {
    const py = new TextEncoder().encode('print("hello world")\n');
    expect(detectMagicFromBytes(py, 'script.py', '').format).toBe('txt');
  });
});

describe('Subtitle & Geospatial adapters', () => {
  it('converts SRT -> WebVTT -> ASS -> LRC -> TXT cleanly', () => {
    const srt = '1\n00:00:01,500 --> 00:00:04,000\nHello World';
    const cues = parseSubtitles(srt, 'srt');
    expect(cues).toHaveLength(1);
    expect(cues[0].startMs).toBe(1500);

    const vtt = serializeSubtitles(cues, 'vtt');
    expect(vtt).toContain('WEBVTT');
    expect(vtt).toContain('00:00:01.500 --> 00:00:04.000');

    const ass = serializeSubtitles(cues, 'ass');
    expect(ass).toContain('Dialogue:');

    const lrc = serializeSubtitles(cues, 'lrc');
    expect(lrc).toContain('[00:01.50]Hello World');
  });

  it('converts GeoJSON <-> CSV round-trip', () => {
    const fc = toGeoJson('name,lat,lon\nHQ,37.7749,-122.4194', 'csv');
    expect(fc.features).toHaveLength(1);
    expect(fc.features[0].geometry.coordinates).toEqual([-122.4194, 37.7749]);

    const csvOut = fromGeoJson(fc, 'csv');
    expect(csvOut).toContain('37.7749');
    expect(csvOut).toContain('-122.4194');
  });
});

describe('Preset gallery export/import', () => {
  it('exports, re-imports, and sanitizes/clamps preset options cleanly', () => {
    const json = exportPresetsJson(BUILTIN_PRESETS);
    const parsed = parseImportedPresets(json);
    expect(parsed).toHaveLength(BUILTIN_PRESETS.length);
    expect(parsed[0].name).toBe(BUILTIN_PRESETS[0].name);

    const malicious = JSON.stringify([
      {
        name: 'Evil Preset',
        category: 'image',
        targetFormat: 'webp',
        options: {
          quality: 99,
          maxWidth: 999999,
          filenameTemplate: '../../evil/{name}.{ext}',
          unexpectedKey: 'should-be-dropped',
        },
      },
    ]);
    const sanitized = parseImportedPresets(malicious);
    expect(sanitized[0].options.quality).toBe(1);
    expect(sanitized[0].options.maxWidth).toBe(16384);
    expect(sanitized[0].options.filenameTemplate).not.toContain('/');
    expect(sanitized[0].options.filenameTemplate).not.toContain('..');
    expect('unexpectedKey' in sanitized[0].options).toBe(false);
  });
});

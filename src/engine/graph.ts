import { FORMAT_META } from './registry';
import type { ConversionEdge, ConversionRoute, FormatId } from './types';

const EDGES: ConversionEdge[] = [];

function addEdges(
  fromList: FormatId[],
  toList: FormatId[],
  adapter: ConversionEdge['adapter'],
  weight = 1,
) {
  for (const from of fromList) {
    for (const to of toList) {
      if (from !== to) EDGES.push({ from, to, weight, adapter });
    }
  }
}

// 1. Images (Tier 1 Canvas + ICO + SVG)
const RASTER_IN: FormatId[] = ['png', 'jpg', 'webp', 'avif', 'bmp', 'gif', 'ico'];
const RASTER_OUT: FormatId[] = ['png', 'jpg', 'webp', 'avif', 'bmp', 'ico'];
addEdges(RASTER_IN, RASTER_OUT, 'image', 1);
addEdges(['svg'], ['png', 'jpg', 'webp', 'avif', 'bmp'], 'image', 1);
addEdges(['heic'], ['png', 'jpg', 'webp'], 'heic', 2);

// 2. PDF (Tier 1 pdf-lib + pdfjs-dist)
addEdges(['png', 'jpg'], ['pdf'], 'pdf', 1);
addEdges(['pdf'], ['png', 'jpg', 'txt'], 'pdf', 1);
addEdges(['txt', 'html'], ['pdf'], 'pdf', 1.2);

// 3. Data & Tables (Tier 1)
const TABULAR_STRUCT: FormatId[] = ['json', 'jsonl', 'yaml', 'toml', 'xml', 'csv', 'tsv', 'xlsx'];
addEdges(TABULAR_STRUCT, TABULAR_STRUCT, 'data', 1);
addEdges(['vcf', 'ics'], ['csv', 'json', 'xlsx'], 'data', 1);
addEdges(['csv', 'json', 'xlsx'], ['vcf', 'ics'], 'data', 1.5);
addEdges(['json', 'csv'], ['html'], 'data', 1.4);

// 4. Documents (Tier 1)
addEdges(['docx'], ['html', 'txt', 'md'], 'doc', 1);
addEdges(['md', 'html', 'txt'], ['md', 'html', 'txt'], 'doc', 1);

// 5. Subtitles (Tier 1)
addEdges(['srt', 'vtt', 'ass', 'lrc'], ['srt', 'vtt', 'ass', 'lrc', 'txt'], 'subtitle', 1);

// 6. Archives (Tier 1)
addEdges(['png', 'jpg', 'webp', 'bmp'], ['cbz'], 'archive', 1.2);
addEdges(['zip'], ['cbz'], 'archive', 1);
addEdges(['cbz'], ['zip'], 'archive', 1);
addEdges(Object.keys(FORMAT_META) as FormatId[], ['zip', 'gz'], 'archive', 2);

// 7. Geospatial (Tier 1)
addEdges(['geojson', 'kml', 'gpx'], ['geojson', 'kml', 'gpx', 'csv'], 'geo', 1);
addEdges(['csv'], ['geojson', 'kml', 'gpx'], 'geo', 1.3);

// 8. Media (Tier 2 FFmpeg.wasm)
const VIDEO_FORMATS: FormatId[] = ['mp4', 'mov', 'mkv', 'webm'];
const AUDIO_FORMATS: FormatId[] = ['mp3', 'wav', 'flac', 'ogg', 'm4a'];
addEdges(VIDEO_FORMATS, [...VIDEO_FORMATS, 'gif', ...AUDIO_FORMATS], 'ffmpeg', 3);
addEdges(AUDIO_FORMATS, AUDIO_FORMATS, 'ffmpeg', 2.5);

export function getRegisteredEdges(): readonly ConversionEdge[] {
  return EDGES;
}

export function findConversionPath(from: FormatId, to: FormatId): ConversionRoute | null {
  if (from === to) {
    return {
      from,
      to,
      steps: [],
      formats: [from],
      totalWeight: 0,
      requiresWasm: false,
    };
  }

  const dist = new Map<FormatId, number>([[from, 0]]);
  const prev = new Map<FormatId, ConversionEdge>();
  const visited = new Set<FormatId>();
  const queue: FormatId[] = [from];

  while (queue.length > 0) {
    queue.sort((a, b) => (dist.get(a) ?? Infinity) - (dist.get(b) ?? Infinity));
    const current = queue.shift()!;
    if (visited.has(current)) continue;
    visited.add(current);
    if (current === to) break;

    const currentDist = dist.get(current) ?? Infinity;
    for (const edge of EDGES) {
      if (edge.from !== current || visited.has(edge.to)) continue;
      const alt = currentDist + edge.weight;
      if (alt < (dist.get(edge.to) ?? Infinity)) {
        dist.set(edge.to, alt);
        prev.set(edge.to, edge);
        queue.push(edge.to);
      }
    }
  }

  if (!prev.has(to)) return null;

  const steps: ConversionEdge[] = [];
  let cursor: FormatId = to;
  while (cursor !== from) {
    const edge = prev.get(cursor);
    if (!edge) break;
    steps.unshift(edge);
    cursor = edge.from;
  }

  const formats: FormatId[] = [from, ...steps.map((s) => s.to)];
  const requiresWasm = steps.some(
    (s) => s.adapter === 'ffmpeg' || s.adapter === 'heic' || FORMAT_META[s.to]?.tier === 2,
  );

  return {
    from,
    to,
    steps,
    formats,
    totalWeight: dist.get(to) ?? steps.length,
    requiresWasm,
  };
}

export function getReachableTargets(from: FormatId): ConversionRoute[] {
  const routes: ConversionRoute[] = [];
  for (const id of Object.keys(FORMAT_META) as FormatId[]) {
    if (id === from) continue;
    const r = findConversionPath(from, id);
    if (r) routes.push(r);
  }
  return routes.sort((a, b) => a.totalWeight - b.totalWeight);
}

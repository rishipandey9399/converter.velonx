import type { FormatId } from '../engine/types';

export interface ConversionIntentMatch {
  from: FormatId;
  to: FormatId;
  label: string;
}

const KNOWN_FORMATS: FormatId[] = [
  'png', 'jpg', 'webp', 'avif', 'gif', 'bmp', 'ico', 'svg', 'heic',
  'pdf', 'mp4', 'mov', 'mkv', 'webm', 'mp3', 'wav', 'flac', 'ogg', 'm4a',
  'json', 'jsonl', 'yaml', 'toml', 'xml', 'csv', 'tsv', 'xlsx', 'vcf', 'ics',
  'docx', 'md', 'html', 'txt', 'srt', 'vtt', 'ass', 'lrc', 'zip', 'gz', 'cbz',
  'geojson', 'kml', 'gpx',
];

const ALIAS_MAP: Record<string, FormatId> = {
  jpeg: 'jpg',
  yml: 'yaml',
  markdown: 'md',
  excel: 'xlsx',
  word: 'docx',
  gzip: 'gz',
  vcard: 'vcf',
  ical: 'ics',
};

function normalizeToken(t: string): FormatId | null {
  const clean = t.toLowerCase().replace(/^\./, '');
  if (ALIAS_MAP[clean]) return ALIAS_MAP[clean];
  return (KNOWN_FORMATS as string[]).includes(clean) ? (clean as FormatId) : null;
}

export function parseConversionIntent(query: string): ConversionIntentMatch | null {
  const q = query.trim().toLowerCase();
  if (!q) return null;

  const arrowMatch = q.match(/^([a-z0-9.]+)\s*(?:->|to|into|2|>)\s*([a-z0-9.]+)$/);
  if (arrowMatch) {
    const from = normalizeToken(arrowMatch[1]);
    const to = normalizeToken(arrowMatch[2]);
    if (from && to && from !== to) {
      return { from, to, label: `Convert ${from.toUpperCase()} → ${to.toUpperCase()}` };
    }
  }

  const words = q.split(/\s+/).filter(Boolean);
  if (words.length === 2) {
    const from = normalizeToken(words[0]);
    const to = normalizeToken(words[1]);
    if (from && to && from !== to) {
      return { from, to, label: `Convert ${from.toUpperCase()} → ${to.toUpperCase()}` };
    }
  }

  return null;
}

export interface SearchableTool {
  id: string;
  title: string;
  summary: string;
  category: string;
  keywords: string[];
}

export function searchTools(tools: SearchableTool[], query: string): SearchableTool[] {
  const q = query.trim().toLowerCase();
  if (!q) return tools;
  const terms = q.split(/\s+/);

  const scored = tools
    .map((tool) => {
      const title = tool.title.toLowerCase();
      const summary = tool.summary.toLowerCase();
      const cat = tool.category.toLowerCase();
      const kw = tool.keywords.join(' ').toLowerCase();

      let score = 0;
      for (const term of terms) {
        if (title === term) score += 120;
        else if (title.startsWith(term)) score += 70;
        else if (title.includes(term)) score += 45;
        else if (kw.includes(term)) score += 30;
        else if (cat.includes(term)) score += 20;
        else if (summary.includes(term)) score += 15;
        else return { tool, score: -1 };
      }
      return { tool, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score);

  return scored.map((x) => x.tool);
}

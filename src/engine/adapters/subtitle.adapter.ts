import type { FormatId } from '../types';

export interface SubtitleCue {
  startMs: number;
  endMs: number;
  text: string;
}

function parseTimestamp(raw: string): number {
  const clean = raw.trim().replace(',', '.');
  const parts = clean.split(':');
  if (parts.length === 3) {
    const h = Number(parts[0]);
    const m = Number(parts[1]);
    const s = Number(parts[2]);
    return Math.round((h * 3600 + m * 60 + s) * 1000);
  }
  if (parts.length === 2) {
    const m = Number(parts[0]);
    const s = Number(parts[1]);
    return Math.round((m * 60 + s) * 1000);
  }
  return 0;
}

function formatMsSrt(ms: number): string {
  const clamped = Math.max(0, Math.round(ms));
  const h = Math.floor(clamped / 3600000);
  const m = Math.floor((clamped % 3600000) / 60000);
  const s = Math.floor((clamped % 60000) / 1000);
  const rem = clamped % 1000;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')},${String(rem).padStart(3, '0')}`;
}

function formatMsVtt(ms: number): string {
  return formatMsSrt(ms).replace(',', '.');
}

function formatMsAss(ms: number): string {
  const clamped = Math.max(0, Math.round(ms));
  const h = Math.floor(clamped / 3600000);
  const m = Math.floor((clamped % 3600000) / 60000);
  const s = Math.floor((clamped % 60000) / 1000);
  const cs = Math.floor((clamped % 1000) / 10);
  return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
}

function formatMsLrc(ms: number): string {
  const clamped = Math.max(0, Math.round(ms));
  const m = Math.floor(clamped / 60000);
  const s = Math.floor((clamped % 60000) / 1000);
  const cs = Math.floor((clamped % 1000) / 10);
  return `[${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(cs).padStart(2, '0')}]`;
}

export function parseSubtitles(content: string, format: 'srt' | 'vtt' | 'ass' | 'lrc'): SubtitleCue[] {
  const normalized = content.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');

  if (format === 'srt' || format === 'vtt') {
    const body = format === 'vtt' ? normalized.replace(/^WEBVTT[^\n]*\n+/i, '') : normalized;
    const blocks = body.split(/\n{2,}/);
    const cues: SubtitleCue[] = [];
    for (const block of blocks) {
      const lines = block.split('\n').map((l) => l.trimEnd());
      const timingIdx = lines.findIndex((l) => l.includes('-->'));
      if (timingIdx < 0) continue;
      const [startStr, endStr] = lines[timingIdx].split('-->');
      const endClean = endStr.trim().split(/\s+/)[0];
      const text = lines
        .slice(timingIdx + 1)
        .join('\n')
        .replace(/<[^>]+>/g, '')
        .trim();
      if (text) {
        cues.push({ startMs: parseTimestamp(startStr), endMs: parseTimestamp(endClean), text });
      }
    }
    return cues;
  }

  if (format === 'ass') {
    const cues: SubtitleCue[] = [];
    for (const line of normalized.split('\n')) {
      if (!line.startsWith('Dialogue:')) continue;
      const parts = line.slice('Dialogue:'.length).split(',');
      if (parts.length < 10) continue;
      const startMs = parseTimestamp(parts[1]);
      const endMs = parseTimestamp(parts[2]);
      const text = parts
        .slice(9)
        .join(',')
        .replace(/\\N/g, '\n')
        .replace(/\{[^}]*\}/g, '')
        .trim();
      cues.push({ startMs, endMs, text });
    }
    return cues;
  }

  // LRC
  const lrcRows: { startMs: number; text: string }[] = [];
  for (const line of normalized.split('\n')) {
    const m = line.match(/^\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\](.*)$/);
    if (!m) continue;
    const min = Number(m[1]);
    const sec = Number(m[2]);
    const frac = m[3] ? Number(m[3].padEnd(3, '0').slice(0, 3)) : 0;
    const startMs = min * 60000 + sec * 1000 + frac;
    const text = m[4].trim();
    if (text) lrcRows.push({ startMs, text });
  }
  return lrcRows.map((row, idx) => ({
    startMs: row.startMs,
    endMs: lrcRows[idx + 1] ? lrcRows[idx + 1].startMs : row.startMs + 4000,
    text: row.text,
  }));
}

export function serializeSubtitles(cues: SubtitleCue[], to: 'srt' | 'vtt' | 'ass' | 'lrc' | 'txt'): string {
  if (to === 'srt') {
    return cues
      .map((c, i) => `${i + 1}\n${formatMsSrt(c.startMs)} --> ${formatMsSrt(c.endMs)}\n${c.text}`)
      .join('\n\n');
  }
  if (to === 'vtt') {
    const body = cues
      .map((c) => `${formatMsVtt(c.startMs)} --> ${formatMsVtt(c.endMs)}\n${c.text}`)
      .join('\n\n');
    return `WEBVTT\n\n${body}`;
  }
  if (to === 'ass') {
    const header = `[Script Info]\nScriptType: v4.00+\nPlayResX: 1920\nPlayResY: 1080\n\n[V4+ Styles]\nFormat: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding\nStyle: Default,Arial,48,&H00FFFFFF,&H000000FF,&H00000000,&H64000000,0,0,0,0,100,100,0,0,1,2,0,2,20,20,20,1\n\n[Events]\nFormat: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text`;
    const events = cues
      .map(
        (c) =>
          `Dialogue: 0,${formatMsAss(c.startMs)},${formatMsAss(c.endMs)},Default,,0,0,0,,${c.text.replace(/\n/g, '\\N')}`,
      )
      .join('\n');
    return `${header}\n${events}`;
  }
  if (to === 'lrc') {
    return cues.map((c) => `${formatMsLrc(c.startMs)}${c.text.replace(/\n/g, ' ')}`).join('\n');
  }
  return cues.map((c) => c.text).join('\n');
}

export async function convertSubtitleBlob(input: Blob, from: FormatId, to: FormatId): Promise<Blob> {
  if (from !== 'srt' && from !== 'vtt' && from !== 'ass' && from !== 'lrc') {
    throw new Error(`Unsupported subtitle source: ${from}`);
  }
  if (to !== 'srt' && to !== 'vtt' && to !== 'ass' && to !== 'lrc' && to !== 'txt') {
    throw new Error(`Unsupported subtitle target: ${to}`);
  }
  const text = await input.text();
  const cues = parseSubtitles(text, from);
  const out = serializeSubtitles(cues, to);
  return new Blob([out], { type: 'text/plain;charset=utf-8' });
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const exp = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const val = bytes / 1024 ** exp;
  return `${val >= 100 || exp === 0 ? val.toFixed(0) : val.toFixed(1)} ${units[exp]}`;
}

export function formatDelta(originalBytes: number, nextBytes: number): string {
  if (!originalBytes || originalBytes <= 0) return '0%';
  const pct = Math.round(((nextBytes - originalBytes) / originalBytes) * 100);
  if (pct === 0) return '0%';
  return pct > 0 ? `+${pct}%` : `${pct}%`;
}

export function formatDuration(ms: number): string {
  if (ms < 1000) return `${Math.round(ms)}ms`;
  const s = ms / 1000;
  if (s < 60) return `${s.toFixed(1)}s`;
  const m = Math.floor(s / 60);
  const rem = Math.round(s % 60);
  return `${m}m ${rem}s`;
}

export function splitFileName(name: string): { stem: string; ext: string } {
  const clean = name.replace(/[\\/:*?"<>|\x00-\x1f\x7f]/g, '_');
  const idx = clean.lastIndexOf('.');
  if (idx <= 0) return { stem: clean || 'file', ext: '' };
  return { stem: clean.slice(0, idx), ext: clean.slice(idx + 1).toLowerCase() };
}

export function sanitizeOutputFilename(rawName: string, fallbackExt = ''): string {
  const stripped = rawName
    .replace(/[\x00-\x1f\x7f]/g, '')
    .replace(/[\\/:*?"<>|]/g, '_')
    .replace(/\.\.+/g, '.')
    .replace(/^\.+/, '')
    .trim();

  const ext = fallbackExt.replace(/^\./, '').toLowerCase();
  let safe = stripped || (ext ? `output.${ext}` : 'output');
  if (ext && !safe.toLowerCase().endsWith(`.${ext}`)) {
    safe = `${safe}.${ext}`;
  }
  if (safe.length > 200) {
    const suffix = ext ? `.${ext}` : '';
    safe = `${safe.slice(0, 200 - suffix.length)}${suffix}`;
  }
  return safe;
}

export function buildOutputFileName(
  originalName: string,
  targetExt: string,
  template = '{name}.{ext}',
  presetName?: string,
): string {
  const { stem } = splitFileName(originalName);
  const dateStr = new Date().toISOString().slice(0, 10);
  const safePreset = (presetName || 'default')
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-|-$/g, '');
  const ext = targetExt.replace(/^\./, '').replace(/[^a-z0-9]/gi, '').toLowerCase();
  const filled = template
    .replaceAll('{name}', stem)
    .replaceAll('{ext}', ext)
    .replaceAll('{format}', ext.toUpperCase())
    .replaceAll('{preset}', safePreset || 'custom')
    .replaceAll('{date}', dateStr);
  return sanitizeOutputFilename(filled, ext);
}

export function downloadBlob(blob: Blob, filename: string): void {
  const safeName = sanitizeOutputFilename(filename);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = safeName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

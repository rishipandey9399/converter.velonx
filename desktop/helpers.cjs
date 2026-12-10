const path = require('node:path');

/**
 * Strip path traversal, directory separators, control chars, and invalid Windows filename chars.
 */
function sanitizeBasename(rawName, fallbackExt = '') {
  const base = path.win32.basename(String(rawName || '').replace(/\//g, '\\'));
  const stripped = base
    .replace(/[\x00-\x1f\x7f]/g, '')
    .replace(/[\\/:*?"<>|]/g, '_')
    .replace(/\.\.+/g, '.')
    .replace(/^\.+/, '')
    .trim();

  const cleanExt = String(fallbackExt || '')
    .replace(/^\./, '')
    .replace(/[^a-z0-9]/gi, '')
    .toLowerCase();

  let safe = stripped || (cleanExt ? `output.${cleanExt}` : 'output');
  if (cleanExt && !safe.toLowerCase().endsWith(`.${cleanExt}`)) {
    safe = `${safe}.${cleanExt}`;
  }
  if (safe.length > 200) {
    const suffix = cleanExt ? `.${cleanExt}` : '';
    safe = `${safe.slice(0, 200 - suffix.length)}${suffix}`;
  }
  return safe;
}

/**
 * Resolve a collision-free file path inside `dir` (e.g. `photo.webp`, `photo (1).webp`).
 */
function resolveNonCollidingPath(dir, filename, existsSyncFn) {
  const safeName = sanitizeBasename(filename);
  const extIdx = safeName.lastIndexOf('.');
  const stem = extIdx > 0 ? safeName.slice(0, extIdx) : safeName;
  const ext = extIdx > 0 ? safeName.slice(extIdx) : '';

  let candidate = path.join(dir, safeName);
  let counter = 1;
  while (existsSyncFn(candidate) && counter < 1000) {
    candidate = path.join(dir, `${stem} (${counter})${ext}`);
    counter++;
  }
  return {
    fullPath: candidate,
    filename: path.basename(candidate),
  };
}

/**
 * Parse CLI arguments passed by Windows File Explorer context menu (`--donut <filepath>`).
 */
function parseCliFileArgs(argv) {
  const args = Array.isArray(argv) ? argv : [];
  const donutRequested = args.includes('--donut');
  const files = [];
  for (const arg of args) {
    if (!arg || arg.startsWith('--') || arg.startsWith('-')) continue;
    // Skip electron binary or script path when launched via `electron .`
    if (/\.(exe|appimage)$/i.test(arg) && files.length === 0 && args[0] === arg) continue;
    if (arg === '.' || arg.endsWith('main.cjs')) continue;
    files.push(arg);
  }
  return { donutRequested, files };
}

/**
 * Coalesce rapid single-file launches (Windows File Explorer invokes shell verbs once per selected file).
 */
function createFileBatchCoalescer(delayMs, onFlush) {
  let pending = [];
  let timer = null;

  return {
    push(paths) {
      for (const p of paths) {
        if (p && !pending.includes(p)) pending.push(p);
      }
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        const batch = pending.slice();
        pending = [];
        timer = null;
        if (batch.length > 0) onFlush(batch);
      }, delayMs);
    },
    flushNow() {
      if (timer) {
        clearTimeout(timer);
        timer = null;
      }
      const batch = pending.slice();
      pending = [];
      if (batch.length > 0) onFlush(batch);
    },
  };
}

/**
 * Compare "v1.2.3"-style versions. Returns 1 if a > b, -1 if a < b, 0 if equal.
 * Pre-release suffixes (e.g. "-beta.1") are ignored.
 */
function compareVersions(a, b) {
  const parse = (v) =>
    String(v || '')
      .trim()
      .replace(/^v/i, '')
      .split(/[-+]/)[0]
      .split('.')
      .map((n) => Number.parseInt(n, 10) || 0);
  const pa = parse(a);
  const pb = parse(b);
  for (let i = 0; i < Math.max(pa.length, pb.length, 3); i += 1) {
    const x = pa[i] || 0;
    const y = pb[i] || 0;
    if (x > y) return 1;
    if (x < y) return -1;
  }
  return 0;
}

/**
 * Pick the installer asset for this platform from a GitHub release payload.
 * Returns { name, url } or null when the release has nothing installable for it.
 */
function pickInstallerAsset(assets, platform) {
  const list = Array.isArray(assets) ? assets : [];
  const matchers =
    platform === 'win32'
      ? [/-win-.*\.exe$/i]
      : platform === 'darwin'
        ? [/-mac-.*\.dmg$/i]
        : [];
  for (const re of matchers) {
    const hit = list.find((a) => a && typeof a.name === 'string' && re.test(a.name));
    if (hit && typeof hit.browser_download_url === 'string') {
      return { name: hit.name, url: hit.browser_download_url };
    }
  }
  return null;
}

module.exports = {
  compareVersions,
  pickInstallerAsset,
  sanitizeBasename,
  resolveNonCollidingPath,
  parseCliFileArgs,
  createFileBatchCoalescer,
};

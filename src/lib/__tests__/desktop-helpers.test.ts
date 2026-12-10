import { createRequire } from 'node:module';
import * as path from 'node:path';
import { describe, expect, it, vi } from 'vitest';

const require = createRequire(import.meta.url);
const {
  sanitizeBasename,
  resolveNonCollidingPath,
  parseCliFileArgs,
  createFileBatchCoalescer,
} = require('../../../desktop/helpers.cjs') as {
  sanitizeBasename: (rawName: string, fallbackExt?: string) => string;
  resolveNonCollidingPath: (dir: string, filename: string, existsSyncFn: (p: string) => boolean) => {
    fullPath: string;
    filename: string;
  };
  parseCliFileArgs: (argv: string[]) => { donutRequested: boolean; files: string[] };
  createFileBatchCoalescer: (
    delayMs: number,
    onFlush: (paths: string[]) => void,
  ) => { push: (paths: string[]) => void; flushNow: () => void };
};

describe('desktop Windows Explorer helpers', () => {
  it('sanitizes filenames and strips traversal segments', () => {
    expect(sanitizeBasename('../../evil\\path?.png', 'png')).toBe('path_.png');
    expect(sanitizeBasename('..hidden.webp', 'webp')).toBe('hidden.webp');
  });

  it('resolves non-colliding output filenames beside the original file', () => {
    const existing = new Set([
      path.join('/Users/demo/Pictures', 'photo.webp'),
      path.join('/Users/demo/Pictures', 'photo (1).webp'),
    ]);
    const res = resolveNonCollidingPath('/Users/demo/Pictures', 'photo.webp', (p) => existing.has(p));
    expect(res.filename).toBe('photo (2).webp');
    expect(res.fullPath).toContain('photo (2).webp');
  });

  it('parses Windows Explorer --donut CLI arguments cleanly', () => {
    const parsed = parseCliFileArgs(['C:\\Program Files\\Converter\\Converter.exe', '--donut', 'D:\\Photos\\cat.jpg']);
    expect(parsed.donutRequested).toBe(true);
    expect(parsed.files).toEqual(['D:\\Photos\\cat.jpg']);
  });

  it('coalesces rapid multi-file Explorer context menu invocations into one batch', () => {
    vi.useFakeTimers();
    const batches: string[][] = [];
    const coalescer = createFileBatchCoalescer(150, (paths) => batches.push(paths));
    coalescer.push(['C:\\a.png']);
    coalescer.push(['C:\\b.png']);
    coalescer.push(['C:\\a.png']); // duplicate ignored
    expect(batches).toHaveLength(0);
    vi.advanceTimersByTime(160);
    expect(batches).toEqual([['C:\\a.png', 'C:\\b.png']]);
    vi.useRealTimers();
  });
});

describe('update helpers', () => {
  const { compareVersions, pickInstallerAsset } = require('../../../desktop/helpers.cjs') as {
    compareVersions: (a: string, b: string) => number;
    pickInstallerAsset: (
      assets: unknown,
      platform: string,
    ) => { name: string; url: string } | null;
  };

  it('compares versions numerically, ignoring a leading v', () => {
    expect(compareVersions('v1.0.6', '1.0.5')).toBe(1);
    expect(compareVersions('1.0.5', '1.0.5')).toBe(0);
    expect(compareVersions('1.0.9', '1.0.10')).toBe(-1);
    expect(compareVersions('2.0', '1.9.9')).toBe(1);
  });

  it('picks the installer for the platform', () => {
    const assets = [
      { name: 'Converter-1.0.6-mac-universal.zip', browser_download_url: 'https://github.com/x/zip' },
      { name: 'Converter-1.0.6-mac-universal.dmg', browser_download_url: 'https://github.com/x/dmg' },
      { name: 'Converter-1.0.6-win-x64-nsis.exe', browser_download_url: 'https://github.com/x/exe' },
    ];
    expect(pickInstallerAsset(assets, 'win32')?.url).toBe('https://github.com/x/exe');
    expect(pickInstallerAsset(assets, 'darwin')?.url).toBe('https://github.com/x/dmg');
    expect(pickInstallerAsset(assets, 'linux')).toBeNull();
    expect(pickInstallerAsset(undefined, 'win32')).toBeNull();
  });
});

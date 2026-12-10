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

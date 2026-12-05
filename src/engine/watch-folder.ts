import { sanitizeOutputFilename } from '../lib/format';
import { convertFileToFormat } from './pipeline';
import type { ConversionOptions, FormatId } from './types';

export interface WatchFolderLog {
  id: string;
  timestamp: number;
  filename: string;
  status: 'converted' | 'skipped' | 'error';
  message: string;
}

export function isWatchFolderSupported(): boolean {
  return typeof window !== 'undefined' && 'showDirectoryPicker' in window;
}

export class LocalWatchFolder {
  private dirHandle: FileSystemDirectoryHandle | null = null;
  private timerId: number | null = null;
  private seen = new Set<string>();
  private running = false;

  async pickFolder(): Promise<string> {
    if (!isWatchFolderSupported()) {
      throw new Error('File System Access API requires Chrome, Edge, or another Chromium browser.');
    }
    const picker = (window as unknown as {
      showDirectoryPicker: (opts?: { mode?: 'read' | 'readwrite' }) => Promise<FileSystemDirectoryHandle>;
    }).showDirectoryPicker;
    this.dirHandle = await picker({ mode: 'readwrite' });
    this.seen.clear();
    const dir = this.dirHandle as FileSystemDirectoryHandle & {
      entries: () => AsyncIterableIterator<[string, FileSystemHandle]>;
    };
    // Seed currently existing files so we only convert newly added ones
    for await (const [name, handle] of dir.entries()) {
      if (handle.kind === 'file') {
        const file = await (handle as FileSystemFileHandle).getFile();
        this.seen.add(`${name}:${file.lastModified}:${file.size}`);
      }
    }
    return this.dirHandle.name;
  }

  start(
    targetFormat: FormatId,
    options: ConversionOptions,
    sourceExtensions: string[],
    onLog: (entry: WatchFolderLog) => void,
    intervalMs = 2500,
  ): void {
    if (!this.dirHandle) throw new Error('No folder selected.');
    this.stop();
    this.running = true;

    const tick = async () => {
      if (!this.running || !this.dirHandle) return;
      try {
        const dir = this.dirHandle as FileSystemDirectoryHandle & {
          entries: () => AsyncIterableIterator<[string, FileSystemHandle]>;
        };
        for await (const [name, handle] of dir.entries()) {
          if (handle.kind !== 'file') continue;
          if (name.startsWith('.')) continue;
          const file = await (handle as FileSystemFileHandle).getFile();
          const key = `${name}:${file.lastModified}:${file.size}`;
          if (this.seen.has(key)) continue;
          this.seen.add(key);

          const ext = name.includes('.') ? name.split('.').pop()!.toLowerCase() : '';
          if (sourceExtensions.length > 0 && !sourceExtensions.includes(ext)) {
            onLog({
              id: `${Date.now()}-${name}`,
              timestamp: Date.now(),
              filename: name,
              status: 'skipped',
              message: `Skipped (.${ext || 'none'} not in filter)`,
            });
            continue;
          }
          if (ext === targetFormat) continue;

          try {
            const artifact = await convertFileToFormat(file, targetFormat, options);
            const safeFilename = sanitizeOutputFilename(artifact.filename);
            const outDir = await this.dirHandle.getDirectoryHandle('_converted', { create: true });
            const outHandle = await outDir.getFileHandle(safeFilename, { create: true });
            const writable = await outHandle.createWritable();
            await writable.write(artifact.blob);
            await writable.close();
            onLog({
              id: `${Date.now()}-${name}`,
              timestamp: Date.now(),
              filename: name,
              status: 'converted',
              message: `Saved _converted/${safeFilename}`,
            });
          } catch (err) {
            onLog({
              id: `${Date.now()}-${name}`,
              timestamp: Date.now(),
              filename: name,
              status: 'error',
              message: err instanceof Error ? err.message : 'Conversion failed',
            });
          }
        }
      } catch (err) {
        onLog({
          id: `${Date.now()}-poll`,
          timestamp: Date.now(),
          filename: 'WatchFolder',
          status: 'error',
          message: err instanceof Error ? err.message : 'Directory poll error',
        });
      }
    };

    this.timerId = window.setInterval(() => void tick(), intervalMs);
  }

  stop(): void {
    this.running = false;
    if (this.timerId !== null) {
      clearInterval(this.timerId);
      this.timerId = null;
    }
  }
}

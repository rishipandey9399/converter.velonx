import type { FormatId } from '../types';

export const MAX_ARCHIVE_ENTRIES = 500;
export const MAX_UNCOMPRESSED_BYTES = 250 * 1024 * 1024; // 250 MB safety cap

export interface ZipEntryMeta {
  name: string;
  uncompressedSize?: number;
}

export async function createZipFromFiles(files: { name: string; blob: Blob }[]): Promise<Blob> {
  const JSZip = (await import('jszip')).default;
  const zip = new JSZip();
  for (const f of files) {
    zip.file(f.name, f.blob);
  }
  return zip.generateAsync({ type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 6 } });
}

export async function listZipEntriesMeta(blob: Blob): Promise<ZipEntryMeta[]> {
  const JSZip = (await import('jszip')).default;
  const zip = await JSZip.loadAsync(await blob.arrayBuffer());
  const entries = Object.values(zip.files).filter((e) => !e.dir);
  if (entries.length > MAX_ARCHIVE_ENTRIES) {
    throw new Error(`Archive contains ${entries.length} entries (limit is ${MAX_ARCHIVE_ENTRIES}).`);
  }
  return entries.map((e) => {
    const internal = e as unknown as { _data?: { uncompressedSize?: number } };
    return {
      name: e.name,
      uncompressedSize: internal._data?.uncompressedSize,
    };
  });
}

export async function extractSingleZipEntry(blob: Blob, entryName: string): Promise<Blob> {
  const JSZip = (await import('jszip')).default;
  const zip = await JSZip.loadAsync(await blob.arrayBuffer());
  const entry = zip.file(entryName);
  if (!entry || entry.dir) throw new Error(`Entry "${entryName}" not found.`);
  const bytes = await entry.async('uint8array');
  if (bytes.byteLength > MAX_UNCOMPRESSED_BYTES) {
    throw new Error(`Entry "${entryName}" exceeds ${MAX_UNCOMPRESSED_BYTES / (1024 * 1024)} MB safety limit.`);
  }
  return new Blob([bytes.slice().buffer], { type: 'application/octet-stream' });
}

export async function extractZipEntries(blob: Blob): Promise<{ name: string; size: number; blob: Blob }[]> {
  const JSZip = (await import('jszip')).default;
  const zip = await JSZip.loadAsync(await blob.arrayBuffer());
  const entries = Object.values(zip.files).filter((e) => !e.dir);
  if (entries.length > MAX_ARCHIVE_ENTRIES) {
    throw new Error(`Archive contains ${entries.length} entries (limit is ${MAX_ARCHIVE_ENTRIES}).`);
  }

  let totalBytes = 0;
  const out: { name: string; size: number; blob: Blob }[] = [];
  for (const entry of entries) {
    const bytes = await entry.async('uint8array');
    totalBytes += bytes.byteLength;
    if (totalBytes > MAX_UNCOMPRESSED_BYTES) {
      throw new Error(`Archive uncompressed size exceeds ${MAX_UNCOMPRESSED_BYTES / (1024 * 1024)} MB safety limit.`);
    }
    out.push({
      name: entry.name,
      size: bytes.byteLength,
      blob: new Blob([bytes.slice().buffer], { type: 'application/octet-stream' }),
    });
  }
  return out;
}

export async function compressGzip(blob: Blob): Promise<Blob> {
  const { gzipSync } = await import('fflate');
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const gz = gzipSync(bytes, { level: 6 });
  return new Blob([gz.slice().buffer], { type: 'application/gzip' });
}

export async function decompressGzip(blob: Blob): Promise<Blob> {
  const { gunzipSync } = await import('fflate');
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const plain = gunzipSync(bytes, { out: undefined });
  if (plain.byteLength > MAX_UNCOMPRESSED_BYTES) {
    throw new Error(`GZIP output exceeds ${MAX_UNCOMPRESSED_BYTES / (1024 * 1024)} MB safety limit.`);
  }
  return new Blob([plain.slice().buffer], { type: 'application/octet-stream' });
}

export async function convertArchiveBlob(
  input: Blob,
  inputName: string,
  from: FormatId,
  to: FormatId,
): Promise<Blob> {
  if (to === 'gz') {
    return compressGzip(input);
  }
  if ((from === 'zip' && to === 'cbz') || (from === 'cbz' && to === 'zip')) {
    const mime = to === 'cbz' ? 'application/vnd.comicbook+zip' : 'application/zip';
    return new Blob([await input.arrayBuffer()], { type: mime });
  }
  if (to === 'zip' || to === 'cbz') {
    const mime = to === 'cbz' ? 'application/vnd.comicbook+zip' : 'application/zip';
    const zipBlob = await createZipFromFiles([{ name: inputName, blob: input }]);
    return new Blob([await zipBlob.arrayBuffer()], { type: mime });
  }
  throw new Error(`Unsupported archive conversion ${from} -> ${to}`);
}

import { Archive, Download } from 'lucide-react';
import { useEffect, useState } from 'react';
import { FileDropZone } from '../../components/common/FileDropZone';
import {
  createZipFromFiles,
  extractSingleZipEntry,
  listZipEntriesMeta,
  type ZipEntryMeta,
} from '../../engine/adapters/archive.adapter';
import { useFileHandoff } from '../../hooks/useFileHandoff';
import { downloadBlob, formatBytes, sanitizeOutputFilename } from '../../lib/format';

export default function ZipStudioTool() {
  const { consumeHandoff } = useFileHandoff();
  const [packFiles, setPackFiles] = useState<File[]>([]);
  const [archiveFile, setArchiveFile] = useState<File | null>(null);
  const [entries, setEntries] = useState<ZipEntryMeta[]>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    const h = consumeHandoff();
    if (h?.files?.length) void handleIncoming(h.files);
  }, []);

  const handleIncoming = async (files: File[]) => {
    setError('');
    try {
      if (files.length === 1 && /\.(zip|cbz)$/i.test(files[0].name)) {
        setArchiveFile(files[0]);
        setEntries(await listZipEntriesMeta(files[0]));
      } else {
        setPackFiles((p) => [...p, ...files]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to read archive.');
    }
  };

  const handleBuildZip = async () => {
    if (!packFiles.length) return;
    const blob = await createZipFromFiles(packFiles.map((f) => ({ name: f.name, blob: f })));
    downloadBlob(blob, `archive-${Date.now()}.zip`);
  };

  const handleExtractEntry = async (entryName: string) => {
    if (!archiveFile) return;
    setError('');
    try {
      const blob = await extractSingleZipEntry(archiveFile, entryName);
      const base = entryName.split('/').pop() || entryName;
      downloadBlob(blob, sanitizeOutputFilename(base));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Extraction failed.');
    }
  };

  return (
    <div className="space-y-4">
      <FileDropZone onFiles={(l) => void handleIncoming(l)} title="Drop files to pack into a ZIP, or drop a .zip/.cbz to inspect & extract" />

      {error && <div className="nb-card-flat p-3 bg-[var(--danger-soft)] text-xs font-medium text-[var(--danger)]">{error}</div>}

      {packFiles.length > 0 && (
        <div className="nb-card p-4 bg-[var(--surface)] space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold uppercase">Pack into ZIP ({packFiles.length} files)</span>
            <div className="flex gap-2">
              <button type="button" onClick={() => setPackFiles([])} className="nb-btn text-xs">Clear</button>
              <button type="button" onClick={() => void handleBuildZip()} className="nb-btn nb-btn-cat text-xs">
                <Archive className="w-3.5 h-3.5" /><span>Download ZIP</span>
              </button>
            </div>
          </div>
          <div className="space-y-1">
            {packFiles.map((f, i) => (
              <div key={i} className="nb-card-flat px-3 py-1.5 bg-[var(--paper)] text-xs flex justify-between">
                <span className="font-bold truncate">{f.name}</span>
                <span className="text-[var(--ink-3)] tabular-nums">{formatBytes(f.size)}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {archiveFile && entries.length > 0 && (
        <div className="nb-card p-4 bg-[var(--surface)] space-y-3">
          <div className="text-xs font-extrabold uppercase">
            Archive Contents: {archiveFile.name} ({entries.length} entries)
          </div>
          <div className="space-y-1.5 max-h-72 overflow-y-auto">
            {entries.map((e, i) => (
              <div key={i} className="nb-card-flat px-3 py-2 bg-[var(--paper)] flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-mono-code text-xs font-bold truncate">{e.name}</div>
                  {typeof e.uncompressedSize === 'number' && (
                    <div className="text-[11px] text-[var(--ink-3)] tabular-nums">{formatBytes(e.uncompressedSize)}</div>
                  )}
                </div>
                <button type="button" onClick={() => void handleExtractEntry(e.name)} className="nb-btn text-xs py-1">
                  <Download className="w-3.5 h-3.5" /><span>Extract</span>
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

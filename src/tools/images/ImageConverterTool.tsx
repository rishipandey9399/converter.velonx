import { Download } from 'lucide-react';
import { useEffect, useState } from 'react';
import { FileDropZone } from '../../components/common/FileDropZone';
import { convertFileToFormat } from '../../engine/pipeline';
import type { FormatId } from '../../engine/types';
import { useFileHandoff } from '../../hooks/useFileHandoff';
import { downloadBlob, formatBytes, formatDelta } from '../../lib/format';

interface ItemResult {
  name: string;
  origSize: number;
  outSize: number;
  outName: string;
  blob: Blob;
  previewUrl: string;
}

export default function ImageConverterTool() {
  const { consumeHandoff } = useFileHandoff();
  const [files, setFiles] = useState<File[]>([]);
  const [target, setTarget] = useState<FormatId>('webp');
  const [quality, setQuality] = useState(85);
  const [grayscale, setGrayscale] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [results, setResults] = useState<ItemResult[]>([]);

  useEffect(() => {
    const h = consumeHandoff();
    if (h?.files?.length) setFiles(h.files);
  }, []);

  const handleConvert = async () => {
    if (!files.length) return;
    setBusy(true);
    setError('');
    try {
      const next: ItemResult[] = [];
      for (const f of files) {
        const art = await convertFileToFormat(f, target, { quality: quality / 100, grayscale });
        next.push({
          name: f.name,
          origSize: f.size,
          outSize: art.blob.size,
          outName: art.filename,
          blob: art.blob,
          previewUrl: art.thumbnailDataUrl || URL.createObjectURL(art.blob),
        });
      }
      setResults(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Conversion failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <FileDropZone
        accept="image/*,.heic,.heif,.svg,.ico,.bmp"
        onFiles={(list) => setFiles(list)}
        title="Drop images (PNG, JPG, WebP, AVIF, SVG, HEIC, BMP, ICO)"
      />

      {files.length > 0 && (
        <div className="nb-card p-4 bg-[var(--surface)] space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="text-sm font-bold">{files.length} image(s) selected</div>
            <div className="flex flex-wrap items-center gap-3">
              <label className="text-xs font-bold flex items-center gap-1.5">
                <span>Format</span>
                <select value={target} onChange={(e) => setTarget(e.target.value as FormatId)} className="nb-select text-xs py-1">
                  <option value="webp">WebP</option>
                  <option value="png">PNG</option>
                  <option value="jpg">JPG</option>
                  <option value="avif">AVIF</option>
                  <option value="ico">ICO</option>
                  <option value="bmp">BMP</option>
                </select>
              </label>
              <label className="text-xs font-bold flex items-center gap-2">
                <span>Quality ({quality}%)</span>
                <input type="range" min={10} max={100} value={quality} onChange={(e) => setQuality(Number(e.target.value))} />
              </label>
              <label className="text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer">
                <input type="checkbox" checked={grayscale} onChange={(e) => setGrayscale(e.target.checked)} />
                <span>Grayscale</span>
              </label>
              <button type="button" disabled={busy} onClick={handleConvert} className="nb-btn nb-btn-cat text-xs">
                {busy ? 'Converting...' : `Convert ${files.length} Image(s)`}
              </button>
            </div>
          </div>
          {error && <div className="text-xs font-bold text-[var(--danger)]">{error}</div>}
        </div>
      )}

      {results.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {results.map((r, i) => (
            <div key={i} className="nb-card p-3 bg-[var(--surface)] flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <img src={r.previewUrl} alt={r.outName} className="w-12 h-12 object-cover rounded border-2 border-[var(--ink)]" />
                <div className="min-w-0">
                  <div className="font-bold text-xs truncate">{r.outName}</div>
                  <div className="text-[11px] text-[var(--ink-3)]">
                    {formatBytes(r.origSize)} → {formatBytes(r.outSize)} ({formatDelta(r.origSize, r.outSize)})
                  </div>
                </div>
              </div>
              <button type="button" onClick={() => downloadBlob(r.blob, r.outName)} className="nb-btn text-xs py-1">
                <Download className="w-3.5 h-3.5" />
                <span>Save</span>
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

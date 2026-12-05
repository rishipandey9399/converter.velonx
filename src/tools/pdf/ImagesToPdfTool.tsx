import { ArrowDown, ArrowUp, Download, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { FileDropZone } from '../../components/common/FileDropZone';
import { imagesToPdf } from '../../engine/adapters/pdf.adapter';
import { useFileHandoff } from '../../hooks/useFileHandoff';
import { downloadBlob, formatBytes } from '../../lib/format';

export default function ImagesToPdfTool() {
  const { consumeHandoff } = useFileHandoff();
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const h = consumeHandoff();
    if (h?.files?.length) setFiles(h.files);
  }, []);

  const move = (from: number, to: number) => {
    if (to < 0 || to >= files.length) return;
    const next = [...files];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item);
    setFiles(next);
  };

  const handleBuild = async () => {
    if (!files.length) return;
    setBusy(true);
    setError('');
    try {
      const out = await imagesToPdf(files);
      downloadBlob(out, `images-${Date.now()}.pdf`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to build PDF from images.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <FileDropZone
        accept=".jpg,.jpeg,.png,.webp,.svg,.bmp,.gif,.heic,.heif,image/*"
        onFiles={(l) => {
          setError('');
          setFiles((p) => [...p, ...l]);
        }}
        title="Drop images (JPG, JPEG, PNG, WebP, SVG, HEIC) to combine into a PDF"
      />
      {files.length > 0 && (
        <div className="nb-card p-4 bg-[var(--surface)] space-y-3">
          <div className="space-y-1.5">
            {files.map((f, idx) => (
              <div key={`${f.name}-${idx}`} className="nb-card-flat px-3 py-2 bg-[var(--paper)] flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="nb-badge tabular-nums">{idx + 1}</span>
                  <span className="font-medium text-xs truncate">{f.name}</span>
                  <span className="text-[11px] text-[var(--ink-3)] tabular-nums">{formatBytes(f.size)}</span>
                </div>
                <div className="flex gap-1">
                  <button type="button" onClick={() => move(idx, idx - 1)} disabled={idx === 0} className="nb-btn p-1" aria-label="Move up"><ArrowUp className="w-3.5 h-3.5" /></button>
                  <button type="button" onClick={() => move(idx, idx + 1)} disabled={idx === files.length - 1} className="nb-btn p-1" aria-label="Move down"><ArrowDown className="w-3.5 h-3.5" /></button>
                  <button type="button" onClick={() => setFiles((p) => p.filter((_, i) => i !== idx))} className="nb-btn p-1 text-[var(--danger)]" aria-label="Remove image"><Trash2 className="w-3.5 h-3.5" /></button>
                </div>
              </div>
            ))}
          </div>
          {error && <div className="text-xs font-medium text-[var(--danger)]">{error}</div>}
          <button type="button" disabled={busy} onClick={handleBuild} className="nb-btn nb-btn-cat text-xs">
            <Download className="w-3.5 h-3.5" />
            <span>{busy ? 'Generating...' : `Build PDF (${files.length} ${files.length === 1 ? 'page' : 'pages'})`}</span>
          </button>
        </div>
      )}
    </div>
  );
}

import { ArrowDown, ArrowUp, Download, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { FileDropZone } from '../../components/common/FileDropZone';
import { mergePdfBlobs } from '../../engine/adapters/pdf.adapter';
import { useFileHandoff } from '../../hooks/useFileHandoff';
import { downloadBlob, formatBytes } from '../../lib/format';

export default function PdfMergeTool() {
  const { consumeHandoff } = useFileHandoff();
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);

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

  const handleMerge = async () => {
    if (files.length < 2) return;
    setBusy(true);
    try {
      const merged = await mergePdfBlobs(files);
      downloadBlob(merged, `merged-${Date.now()}.pdf`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <FileDropZone accept=".pdf,application/pdf" onFiles={(list) => setFiles((p) => [...p, ...list])} title="Drop 2 or more PDFs to merge in order" />
      {files.length > 0 && (
        <div className="nb-card p-4 bg-[var(--surface)] space-y-3">
          <div className="space-y-1.5">
            {files.map((f, idx) => (
              <div key={`${f.name}-${idx}`} className="nb-card-flat px-3 py-2 bg-[var(--paper)] flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="nb-badge">{idx + 1}</span>
                  <span className="font-bold text-xs truncate">{f.name}</span>
                  <span className="text-[11px] text-[var(--ink-3)]">{formatBytes(f.size)}</span>
                </div>
                <div className="flex gap-1">
                  <button type="button" onClick={() => move(idx, idx - 1)} disabled={idx === 0} className="nb-btn p-1"><ArrowUp className="w-3.5 h-3.5" /></button>
                  <button type="button" onClick={() => move(idx, idx + 1)} disabled={idx === files.length - 1} className="nb-btn p-1"><ArrowDown className="w-3.5 h-3.5" /></button>
                  <button type="button" onClick={() => setFiles((p) => p.filter((_, i) => i !== idx))} className="nb-btn p-1 text-[var(--danger)]"><Trash2 className="w-3.5 h-3.5" /></button>
                </div>
              </div>
            ))}
          </div>
          <button type="button" disabled={files.length < 2 || busy} onClick={handleMerge} className="nb-btn nb-btn-cat text-xs">
            <Download className="w-3.5 h-3.5" />
            <span>{busy ? 'Merging...' : `Merge ${files.length} PDFs`}</span>
          </button>
        </div>
      )}
    </div>
  );
}

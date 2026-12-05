import { Download } from 'lucide-react';
import { useEffect, useState } from 'react';
import { FileDropZone } from '../../components/common/FileDropZone';
import { createZipFromFiles } from '../../engine/adapters/archive.adapter';
import { splitPdfBlob } from '../../engine/adapters/pdf.adapter';
import { useFileHandoff } from '../../hooks/useFileHandoff';
import { downloadBlob, splitFileName } from '../../lib/format';

export default function PdfSplitTool() {
  const { consumeHandoff } = useFileHandoff();
  const [file, setFile] = useState<File | null>(null);
  const [rangeExpr, setRangeExpr] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const h = consumeHandoff();
    if (h?.files?.[0]) setFile(h.files[0]);
  }, []);

  const handleSplit = async () => {
    if (!file) return;
    setBusy(true);
    try {
      const outputs = await splitPdfBlob(file, rangeExpr);
      const stem = splitFileName(file.name).stem;
      if (outputs.length === 1) {
        downloadBlob(outputs[0], `${stem}_extracted.pdf`);
      } else {
        const zip = await createZipFromFiles(
          outputs.map((b, i) => ({ name: `${stem}_page-${String(i + 1).padStart(3, '0')}.pdf`, blob: b })),
        );
        downloadBlob(zip, `${stem}_pages.zip`);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <FileDropZone accept=".pdf,application/pdf" multiple={false} onFiles={(l) => l[0] && setFile(l[0])} title="Drop a PDF to split into pages or extract a range" />
      {file && (
        <div className="nb-card p-4 bg-[var(--surface)] space-y-3">
          <div className="text-sm font-bold">{file.name}</div>
          <label className="text-xs font-bold flex flex-col gap-1 max-w-md">
            <span>Page Range (leave blank to split every page into a ZIP)</span>
            <input
              type="text"
              value={rangeExpr}
              onChange={(e) => setRangeExpr(e.target.value)}
              placeholder="e.g. 1-3, 5, 8-10"
              className="nb-input text-xs font-mono-code"
            />
          </label>
          <button type="button" disabled={busy} onClick={handleSplit} className="nb-btn nb-btn-cat text-xs">
            <Download className="w-3.5 h-3.5" />
            <span>{busy ? 'Processing...' : rangeExpr.trim() ? 'Extract Selected Pages' : 'Split All Pages (ZIP)'}</span>
          </button>
        </div>
      )}
    </div>
  );
}

import { Download, RotateCw } from 'lucide-react';
import { useEffect, useState } from 'react';
import { FileDropZone } from '../../components/common/FileDropZone';
import { rotatePdfBlob } from '../../engine/adapters/pdf.adapter';
import { useFileHandoff } from '../../hooks/useFileHandoff';
import { downloadBlob, splitFileName } from '../../lib/format';

export default function PdfRotateTool() {
  const { consumeHandoff } = useFileHandoff();
  const [file, setFile] = useState<File | null>(null);
  const [deg, setDeg] = useState<90 | 180 | 270>(90);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const h = consumeHandoff();
    if (h?.files?.[0]) setFile(h.files[0]);
  }, []);

  const handleRotate = async () => {
    if (!file) return;
    setBusy(true);
    try {
      const out = await rotatePdfBlob(file, deg);
      downloadBlob(out, `${splitFileName(file.name).stem}_rot${deg}.pdf`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <FileDropZone accept=".pdf,application/pdf" multiple={false} onFiles={(l) => l[0] && setFile(l[0])} title="Drop a PDF to rotate all pages" />
      {file && (
        <div className="nb-card p-4 bg-[var(--surface)] flex flex-wrap items-center justify-between gap-3">
          <div className="font-bold text-sm">{file.name}</div>
          <div className="flex items-center gap-2">
            {([90, 180, 270] as const).map((d) => (
              <button key={d} type="button" onClick={() => setDeg(d)} className={`nb-btn text-xs ${deg === d ? 'nb-btn-primary' : ''}`}>
                <RotateCw className="w-3.5 h-3.5" />
                <span>{d}°</span>
              </button>
            ))}
            <button type="button" disabled={busy} onClick={handleRotate} className="nb-btn nb-btn-cat text-xs">
              <Download className="w-3.5 h-3.5" />
              <span>{busy ? 'Rotating...' : 'Save Rotated PDF'}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

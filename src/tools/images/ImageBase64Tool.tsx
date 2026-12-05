import { Download } from 'lucide-react';
import { useEffect, useState } from 'react';
import { CopyButton } from '../../components/common/CopyButton';
import { FileDropZone } from '../../components/common/FileDropZone';
import { useFileHandoff } from '../../hooks/useFileHandoff';
import { downloadBlob } from '../../lib/format';

export default function ImageBase64Tool() {
  const { consumeHandoff } = useFileHandoff();
  const [dataUri, setDataUri] = useState('');

  useEffect(() => {
    const h = consumeHandoff();
    if (h?.files?.[0]) void readFile(h.files[0]);
  }, []);

  const readFile = async (f: File) => {
    const reader = new FileReader();
    reader.onload = () => setDataUri(String(reader.result ?? ''));
    reader.readAsDataURL(f);
  };

  const downloadFromUri = () => {
    if (!dataUri.startsWith('data:')) return;
    const [meta, b64] = dataUri.split(',');
    const mime = meta.match(/data:([^;]+)/)?.[1] || 'image/png';
    const ext = mime.split('/')[1]?.replace('svg+xml', 'svg') || 'png';
    const bin = atob(b64 || '');
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    downloadBlob(new Blob([bytes], { type: mime }), `decoded-image.${ext}`);
  };

  return (
    <div className="space-y-4">
      <FileDropZone accept="image/*" multiple={false} onFiles={(l) => l[0] && void readFile(l[0])} title="Drop an image to encode as Base64 Data URI" />
      <div className="nb-card p-4 bg-[var(--surface)] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-extrabold uppercase">Base64 Data URI (Bidirectional)</span>
          <div className="flex gap-2">
            <CopyButton text={dataUri} label="Copy Data URI" />
            <button type="button" disabled={!dataUri.startsWith('data:')} onClick={downloadFromUri} className="nb-btn text-xs">
              <Download className="w-3.5 h-3.5" />
              <span>Save as Image</span>
            </button>
          </div>
        </div>
        <textarea
          rows={6}
          value={dataUri}
          onChange={(e) => setDataUri(e.target.value)}
          placeholder="Paste a data:image/...;base64,... string here to preview & download, or drop an image above."
          className="nb-textarea w-full font-mono-code text-xs"
        />
        {dataUri.startsWith('data:image') && (
          <img src={dataUri} alt="Decoded preview" className="max-h-56 rounded border-2 border-[var(--ink)] bg-[var(--paper)] p-2" />
        )}
      </div>
    </div>
  );
}

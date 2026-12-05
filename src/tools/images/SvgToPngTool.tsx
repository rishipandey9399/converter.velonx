import { Download } from 'lucide-react';
import { useEffect, useState } from 'react';
import { FileDropZone } from '../../components/common/FileDropZone';
import { renderImageBlob } from '../../engine/adapters/image.adapter';
import { useFileHandoff } from '../../hooks/useFileHandoff';
import { downloadBlob } from '../../lib/format';

const SAMPLE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><rect x="6" y="6" width="108" height="108" rx="18" fill="#ffd84d" stroke="#111" stroke-width="6"/><circle cx="60" cy="60" r="28" fill="#3554f5" stroke="#111" stroke-width="6"/></svg>`;

export default function SvgToPngTool() {
  const { consumeHandoff } = useFileHandoff();
  const [svgCode, setSvgCode] = useState(SAMPLE_SVG);
  const [width, setWidth] = useState(512);
  const [error, setError] = useState('');

  useEffect(() => {
    const h = consumeHandoff();
    if (h?.files?.[0]) void h.files[0].text().then(setSvgCode);
  }, []);

  const exportFormat = async (fmt: 'png' | 'ico' | 'webp') => {
    setError('');
    try {
      const blob = new Blob([svgCode], { type: 'image/svg+xml' });
      const res = await renderImageBlob(blob, 'svg', fmt, { maxWidth: width, maintainAspect: true });
      downloadBlob(res.blob, `vector.${fmt}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to rasterize SVG.');
    }
  };

  return (
    <div className="space-y-4">
      <FileDropZone accept=".svg,image/svg+xml" multiple={false} compact onFiles={(l) => l[0] && void l[0].text().then(setSvgCode)} title="Drop an .svg file or edit markup below" />
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="nb-card p-4 bg-[var(--surface)] space-y-2">
          <div className="text-xs font-extrabold uppercase">SVG Source</div>
          <textarea rows={10} value={svgCode} onChange={(e) => setSvgCode(e.target.value)} className="nb-textarea w-full font-mono-code text-xs" />
        </div>
        <div className="nb-card p-4 bg-[var(--surface)] flex flex-col justify-between gap-3">
          <div className="text-xs font-extrabold uppercase">Live Render Preview</div>
          <div className="flex-1 flex items-center justify-center bg-[var(--paper)] border-2 border-[var(--ink)] rounded p-4 min-h-48">
            <img src={`data:image/svg+xml;utf8,${encodeURIComponent(svgCode)}`} alt="SVG preview" className="max-h-44 object-contain" />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="text-xs font-bold flex items-center gap-1.5">
              <span>Width (px)</span>
              <input type="number" min={16} max={4096} value={width} onChange={(e) => setWidth(Number(e.target.value))} className="nb-input text-xs w-24 py-1" />
            </label>
            <button type="button" onClick={() => void exportFormat('png')} className="nb-btn nb-btn-cat text-xs">
              <Download className="w-3.5 h-3.5" /><span>Export PNG</span>
            </button>
            <button type="button" onClick={() => void exportFormat('webp')} className="nb-btn text-xs">WebP</button>
            <button type="button" onClick={() => void exportFormat('ico')} className="nb-btn text-xs">ICO</button>
          </div>
          {error && <div className="text-xs font-bold text-[var(--danger)]">{error}</div>}
        </div>
      </div>
    </div>
  );
}

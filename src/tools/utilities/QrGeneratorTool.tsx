import { Download } from 'lucide-react';
import { useEffect, useState } from 'react';
import { downloadBlob } from '../../lib/format';

export default function QrGeneratorTool() {
  const [text, setText] = useState('https://example.com');
  const [size, setSize] = useState(320);
  const [fg, setFg] = useState('#111111');
  const [bg, setBg] = useState('#fffdf8');
  const [pngUrl, setPngUrl] = useState('');
  const [svgStr, setSvgStr] = useState('');

  useEffect(() => {
    let active = true;
    if (!text.trim()) {
      setPngUrl('');
      setSvgStr('');
      return;
    }
    void import('qrcode').then(async (QRCode) => {
      const opts = { width: size, margin: 2, color: { dark: fg, light: bg } };
      const [url, svg] = await Promise.all([
        QRCode.toDataURL(text, opts),
        QRCode.toString(text, { ...opts, type: 'svg' }),
      ]);
      if (active) {
        setPngUrl(url);
        setSvgStr(svg);
      }
    });
    return () => {
      active = false;
    };
  }, [text, size, fg, bg]);

  const downloadPng = async () => {
    if (!pngUrl) return;
    const res = await fetch(pngUrl);
    downloadBlob(await res.blob(), 'qrcode.png');
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
      <div className="nb-card p-4 bg-[var(--surface)] space-y-3">
        <label className="text-xs font-bold flex flex-col gap-1">
          <span>URL or Text Content</span>
          <textarea rows={4} value={text} onChange={(e) => setText(e.target.value)} className="nb-textarea text-xs" />
        </label>
        <div className="grid grid-cols-3 gap-2">
          <label className="text-xs font-bold flex flex-col gap-1">
            <span>Size ({size}px)</span>
            <input type="number" min={128} max={1024} step={32} value={size} onChange={(e) => setSize(Number(e.target.value))} className="nb-input text-xs" />
          </label>
          <label className="text-xs font-bold flex flex-col gap-1">
            <span>Foreground</span>
            <input type="color" value={fg} onChange={(e) => setFg(e.target.value)} className="w-full h-9 border-2 border-[var(--ink)] rounded" />
          </label>
          <label className="text-xs font-bold flex flex-col gap-1">
            <span>Background</span>
            <input type="color" value={bg} onChange={(e) => setBg(e.target.value)} className="w-full h-9 border-2 border-[var(--ink)] rounded" />
          </label>
        </div>
        <div className="flex gap-2">
          <button type="button" disabled={!pngUrl} onClick={() => void downloadPng()} className="nb-btn nb-btn-cat text-xs">
            <Download className="w-3.5 h-3.5" /><span>Download PNG</span>
          </button>
          <button type="button" disabled={!svgStr} onClick={() => downloadBlob(new Blob([svgStr], { type: 'image/svg+xml' }), 'qrcode.svg')} className="nb-btn text-xs">
            <Download className="w-3.5 h-3.5" /><span>Download SVG</span>
          </button>
        </div>
      </div>

      <div className="nb-card p-6 bg-[var(--surface)] flex items-center justify-center min-h-64">
        {pngUrl ? (
          <img src={pngUrl} alt="Generated QR Code" className="border-2 border-[var(--ink)] rounded max-w-full" />
        ) : (
          <span className="text-xs text-[var(--ink-3)]">Enter text to generate a QR code</span>
        )}
      </div>
    </div>
  );
}

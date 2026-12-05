import { Download } from 'lucide-react';
import { useEffect, useState } from 'react';
import { FileDropZone } from '../../components/common/FileDropZone';
import { renderImageBlob } from '../../engine/adapters/image.adapter';
import type { FormatId } from '../../engine/types';
import { useFileHandoff } from '../../hooks/useFileHandoff';
import { downloadBlob, formatBytes, splitFileName } from '../../lib/format';

export default function ImageCropResizeTool() {
  const { consumeHandoff } = useFileHandoff();
  const [file, setFile] = useState<File | null>(null);
  const [origDims, setOrigDims] = useState({ w: 0, h: 0 });
  const [width, setWidth] = useState(800);
  const [height, setHeight] = useState(600);
  const [lockAspect, setLockAspect] = useState(true);
  const [format, setFormat] = useState<FormatId>('webp');
  const [previewUrl, setPreviewUrl] = useState('');
  const [outBlob, setOutBlob] = useState<Blob | null>(null);

  useEffect(() => {
    const h = consumeHandoff();
    if (h?.files?.[0]) loadFile(h.files[0]);
  }, []);

  const loadFile = (f: File) => {
    setFile(f);
    setOutBlob(null);
    const url = URL.createObjectURL(f);
    setPreviewUrl(url);
    const img = new Image();
    img.onload = () => {
      setOrigDims({ w: img.naturalWidth, h: img.naturalHeight });
      setWidth(img.naturalWidth);
      setHeight(img.naturalHeight);
    };
    img.src = url;
  };

  const updateWidth = (w: number) => {
    setWidth(w);
    if (lockAspect && origDims.w > 0) {
      setHeight(Math.max(1, Math.round((w / origDims.w) * origDims.h)));
    }
  };

  const updateHeight = (h: number) => {
    setHeight(h);
    if (lockAspect && origDims.h > 0) {
      setWidth(Math.max(1, Math.round((h / origDims.h) * origDims.w)));
    }
  };

  const applyPresetRatio = (ratioW: number, ratioH: number) => {
    if (!origDims.w) return;
    const targetW = Math.min(origDims.w, width || origDims.w);
    setWidth(targetW);
    setHeight(Math.max(1, Math.round((targetW * ratioH) / ratioW)));
    setLockAspect(false);
  };

  const handleRender = async () => {
    if (!file) return;
    const { blob } = await renderImageBlob(file, 'png', format, {
      maxWidth: width,
      maxHeight: height,
      maintainAspect: false,
      quality: 0.9,
    });
    setOutBlob(blob);
  };

  return (
    <div className="space-y-4">
      <FileDropZone accept="image/*" multiple={false} onFiles={(list) => list[0] && loadFile(list[0])} title="Drop an image to resize or aspect-fit" />
      {file && (
        <div className="nb-card p-4 bg-[var(--surface)] space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-bold">
              Original: {origDims.w} × {origDims.h} px ({formatBytes(file.size)})
            </div>
            <div className="flex flex-wrap gap-1.5">
              <button type="button" onClick={() => applyPresetRatio(1, 1)} className="nb-btn text-xs py-1">1:1</button>
              <button type="button" onClick={() => applyPresetRatio(16, 9)} className="nb-btn text-xs py-1">16:9</button>
              <button type="button" onClick={() => applyPresetRatio(4, 3)} className="nb-btn text-xs py-1">4:3</button>
              <button type="button" onClick={() => updateWidth(Math.round(origDims.w / 2))} className="nb-btn text-xs py-1">50%</button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <label className="text-xs font-bold flex flex-col gap-1">
              <span>Width (px)</span>
              <input type="number" min={1} value={width} onChange={(e) => updateWidth(Number(e.target.value))} className="nb-input text-xs" />
            </label>
            <label className="text-xs font-bold flex flex-col gap-1">
              <span>Height (px)</span>
              <input type="number" min={1} value={height} onChange={(e) => updateHeight(Number(e.target.value))} className="nb-input text-xs" />
            </label>
            <label className="text-xs font-bold flex flex-col gap-1">
              <span>Output Format</span>
              <select value={format} onChange={(e) => setFormat(e.target.value as FormatId)} className="nb-select text-xs">
                <option value="webp">WebP</option>
                <option value="png">PNG</option>
                <option value="jpg">JPG</option>
                <option value="avif">AVIF</option>
              </select>
            </label>
            <label className="text-xs font-bold flex items-center gap-2 pt-4 cursor-pointer">
              <input type="checkbox" checked={lockAspect} onChange={(e) => setLockAspect(e.target.checked)} />
              <span>Lock Aspect</span>
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={handleRender} className="nb-btn nb-btn-cat text-xs">
              Resize Image
            </button>
            {outBlob && (
              <button
                type="button"
                onClick={() => downloadBlob(outBlob, `${splitFileName(file.name).stem}_${width}x${height}.${format}`)}
                className="nb-btn nb-btn-primary text-xs"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download ({formatBytes(outBlob.size)})</span>
              </button>
            )}
          </div>

          {previewUrl && (
            <img src={previewUrl} alt="Preview" className="max-h-64 rounded border-2 border-[var(--ink)] object-contain bg-[var(--paper)]" />
          )}
        </div>
      )}
    </div>
  );
}

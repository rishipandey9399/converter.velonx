import { Check, Crop, SkipForward, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { convertFileToFormat } from '../../engine/pipeline';
import type { FormatId } from '../../engine/types';
import { downloadBlob } from '../../lib/format';

interface CropBeforeConvertModalProps {
  files: File[];
  onClose: () => void;
  onComplete: (message: string) => void;
  onSaveFile?: (blob: Blob, filename: string, fileIndex: number) => Promise<void> | void;
}

const ASPECTS: { label: string; ratio: number | null }[] = [
  { label: 'Free', ratio: null },
  { label: '1:1', ratio: 1 },
  { label: '4:3', ratio: 4 / 3 },
  { label: '16:9', ratio: 16 / 9 },
  { label: '9:16', ratio: 9 / 16 },
];

export function CropBeforeConvertModal({ files, onClose, onComplete, onSaveFile }: CropBeforeConvertModalProps) {
  const [index, setIndex] = useState(0);
  const [targetFormat, setTargetFormat] = useState<FormatId>('webp');
  const [aspect, setAspect] = useState<number | null>(null);
  const [imgSize, setImgSize] = useState({ w: 800, h: 600 });
  const [rect, setRect] = useState({ x: 40, y: 40, width: 320, height: 240 });
  const [previewUrl, setPreviewUrl] = useState('');
  const [busy, setBusy] = useState(false);

  const stageRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ mode: 'move' | 'resize'; startX: number; startY: number; orig: typeof rect } | null>(null);

  const file = files[index];

  useEffect(() => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    const img = new Image();
    img.onload = () => {
      const w = img.naturalWidth || 800;
      const h = img.naturalHeight || 600;
      setImgSize({ w, h });
      const cw = Math.round(w * 0.7);
      const ch = aspect ? Math.round(cw / aspect) : Math.round(h * 0.7);
      setRect({
        x: Math.round((w - cw) / 2),
        y: Math.round((h - Math.min(h, ch)) / 2),
        width: cw,
        height: Math.min(h, ch),
      });
    };
    img.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const applyAspect = (ratio: number | null) => {
    setAspect(ratio);
    if (!ratio) return;
    setRect((r) => {
      const nextH = Math.min(imgSize.h - r.y, Math.round(r.width / ratio));
      const nextW = Math.round(nextH * ratio);
      return { ...r, width: Math.max(20, nextW), height: Math.max(20, nextH) };
    });
  };

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      if (!dragRef.current || !stageRef.current) return;
      const box = stageRef.current.getBoundingClientRect();
      const scaleX = imgSize.w / box.width;
      const scaleY = imgSize.h / box.height;
      const dx = (e.clientX - dragRef.current.startX) * scaleX;
      const dy = (e.clientY - dragRef.current.startY) * scaleY;
      const o = dragRef.current.orig;

      if (dragRef.current.mode === 'move') {
        setRect({
          ...o,
          x: Math.max(0, Math.min(imgSize.w - o.width, Math.round(o.x + dx))),
          y: Math.max(0, Math.min(imgSize.h - o.height, Math.round(o.y + dy))),
        });
      } else {
        let nextW = Math.max(24, Math.min(imgSize.w - o.x, Math.round(o.width + dx)));
        let nextH = aspect ? Math.round(nextW / aspect) : Math.max(24, Math.min(imgSize.h - o.y, Math.round(o.height + dy)));
        if (o.y + nextH > imgSize.h) {
          nextH = imgSize.h - o.y;
          if (aspect) nextW = Math.round(nextH * aspect);
        }
        setRect({ ...o, width: nextW, height: nextH });
      }
    };
    const onUp = () => {
      dragRef.current = null;
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [imgSize, aspect]);

  const advance = () => {
    if (index + 1 < files.length) setIndex(index + 1);
    else {
      onComplete(`Cropped & converted ${files.length} image(s)`);
      onClose();
    }
  };

  const handleApply = async () => {
    if (!file) return;
    setBusy(true);
    try {
      const artifact = await convertFileToFormat(file, targetFormat, {
        cropRect: rect,
        quality: 0.9,
      });
      if (onSaveFile) {
        await onSaveFile(artifact.blob, artifact.filename, index);
      } else {
        downloadBlob(artifact.blob, artifact.filename);
      }
      advance();
    } finally {
      setBusy(false);
    }
  };

  if (!file) return null;

  const pct = {
    left: `${(rect.x / imgSize.w) * 100}%`,
    top: `${(rect.y / imgSize.h) * 100}%`,
    width: `${(rect.width / imgSize.w) * 100}%`,
    height: `${(rect.height / imgSize.h) * 100}%`,
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/35 backdrop-blur-md flex items-center justify-center p-4">
      <div className="lg-surface-strong rounded-[24px] w-full max-w-3xl p-5 flex flex-col gap-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-full lg-surface flex items-center justify-center text-[var(--accent)]">
              <Crop className="w-4 h-4" />
            </span>
            <div>
              <h2 className="font-semibold text-base text-[var(--ink)]">Crop Before Convert</h2>
              <p className="text-xs text-[var(--ink-3)]">
                Image {index + 1} of {files.length}: <span className="font-semibold text-[var(--ink)]">{file.name}</span> ({rect.width}×{rect.height}px)
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="nb-btn p-1.5" aria-label="Close crop modal">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            {ASPECTS.map((a) => (
              <button
                key={a.label}
                type="button"
                onClick={() => applyAspect(a.ratio)}
                className={`nb-btn text-xs py-1 px-2.5 ${aspect === a.ratio ? 'nb-btn-primary' : ''}`}
              >
                {a.label}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <label className="text-xs font-bold uppercase text-[var(--ink-3)]">Output</label>
            <select
              value={targetFormat}
              onChange={(e) => setTargetFormat(e.target.value as FormatId)}
              className="nb-select text-xs py-1"
            >
              <option value="webp">WebP</option>
              <option value="png">PNG</option>
              <option value="jpg">JPG</option>
              <option value="avif">AVIF</option>
              <option value="ico">ICO</option>
            </select>
          </div>
        </div>

        <div className="flex justify-center bg-[var(--paper-2)] border-2 border-[var(--ink)] rounded-lg p-3 overflow-hidden">
          <div ref={stageRef} className="relative inline-block max-h-[52vh] select-none">
            <img
              src={previewUrl}
              alt={file.name}
              className="max-h-[50vh] w-auto block pointer-events-none"
            />
            {/* Crop frame */}
            <div
              onPointerDown={(e) => {
                e.preventDefault();
                dragRef.current = { mode: 'move', startX: e.clientX, startY: e.clientY, orig: rect };
              }}
              style={pct}
              className="absolute border-2 border-[var(--yellow)] bg-[var(--yellow)]/10 cursor-move shadow-[0_0_0_9999px_rgba(0,0,0,0.45)]"
            >
              <div
                onPointerDown={(e) => {
                  e.stopPropagation();
                  e.preventDefault();
                  dragRef.current = { mode: 'resize', startX: e.clientX, startY: e.clientY, orig: rect };
                }}
                className="absolute -right-2 -bottom-2 w-4 h-4 bg-[var(--yellow)] border-2 border-[var(--ink)] cursor-nwse-resize"
              />
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between">
          <button type="button" onClick={advance} className="nb-btn text-xs">
            <SkipForward className="w-3.5 h-3.5" />
            <span>Skip</span>
          </button>
          <button type="button" disabled={busy} onClick={handleApply} className="nb-btn nb-btn-primary text-xs">
            <Check className="w-3.5 h-3.5" />
            <span>{busy ? 'Converting...' : `Crop & Save ${targetFormat.toUpperCase()}`}</span>
          </button>
        </div>
      </div>
    </div>
  );
}

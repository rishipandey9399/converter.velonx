import { Download } from 'lucide-react';
import { useEffect, useState } from 'react';
import { EngineStatusBadge } from '../../components/common/EngineStatusBadge';
import { FileDropZone } from '../../components/common/FileDropZone';
import { convertFileToFormat } from '../../engine/pipeline';
import type { FormatId } from '../../engine/types';
import { useFileHandoff } from '../../hooks/useFileHandoff';
import { downloadBlob, formatBytes } from '../../lib/format';

export default function MediaConverterTool() {
  const { consumeHandoff } = useFileHandoff();
  const [file, setFile] = useState<File | null>(null);
  const [target, setTarget] = useState<FormatId>('gif');
  const [gifFps, setGifFps] = useState(12);
  const [gifWidth, setGifWidth] = useState(480);
  const [gifSpeed, setGifSpeed] = useState(1);
  const [scale720p, setScale720p] = useState(false);
  const [bitrate, setBitrate] = useState(192);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const h = consumeHandoff();
    if (h?.files?.[0]) setFile(h.files[0]);
  }, []);

  const handleConvert = async () => {
    if (!file) return;
    setError('');
    setProgress(0.05);
    try {
      const res = await convertFileToFormat(
        file,
        target,
        {
          gifFps,
          gifWidth,
          gifSpeed,
          videoScale720p: scale720p,
          audioBitrateKbps: bitrate,
        },
        (p) => setProgress(p),
      );
      downloadBlob(res.blob, res.filename);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Media conversion failed.');
    } finally {
      setProgress(null);
    }
  };

  return (
    <div className="space-y-4">
      <EngineStatusBadge />
      <FileDropZone
        accept="video/*,audio/*,.mkv,.mov,.webm,.flac,.ogg,.m4a"
        multiple={false}
        onFiles={(l) => l[0] && setFile(l[0])}
        title="Drop a video or audio file (MP4, MOV, MKV, WebM, MP3, WAV, FLAC, OGG, M4A)"
      />
      {file && (
        <div className="nb-card p-4 bg-[var(--surface)] space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-sm font-bold">{file.name} ({formatBytes(file.size)})</div>
            <label className="text-xs font-bold flex items-center gap-2">
              <span>Convert To</span>
              <select value={target} onChange={(e) => setTarget(e.target.value as FormatId)} className="nb-select text-xs">
                <option value="gif">Animated GIF</option>
                <option value="mp4">MP4 (H.264)</option>
                <option value="webm">WebM</option>
                <option value="mov">MOV</option>
                <option value="mp3">MP3 Audio</option>
                <option value="wav">WAV Audio</option>
                <option value="m4a">M4A (AAC)</option>
                <option value="flac">FLAC Lossless</option>
                <option value="ogg">OGG</option>
              </select>
            </label>
          </div>

          {target === 'gif' && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="text-xs font-bold flex flex-col gap-1">
                <span>FPS (Default 12)</span>
                <input type="number" min={4} max={30} value={gifFps} onChange={(e) => setGifFps(Number(e.target.value))} className="nb-input text-xs" />
              </label>
              <label className="text-xs font-bold flex flex-col gap-1">
                <span>Max Width (px)</span>
                <input type="number" min={160} max={1280} value={gifWidth} onChange={(e) => setGifWidth(Number(e.target.value))} className="nb-input text-xs" />
              </label>
              <label className="text-xs font-bold flex flex-col gap-1">
                <span>Playback Speed (x)</span>
                <input type="number" step="0.25" min={0.5} max={4} value={gifSpeed} onChange={(e) => setGifSpeed(Number(e.target.value))} className="nb-input text-xs" />
              </label>
            </div>
          )}

          {(target === 'mp4' || target === 'mov' || target === 'webm') && (
            <label className="text-xs font-bold inline-flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={scale720p} onChange={(e) => setScale720p(e.target.checked)} />
              <span>Scale video to 720p</span>
            </label>
          )}

          {(target === 'mp3' || target === 'm4a') && (
            <label className="text-xs font-bold flex items-center gap-2">
              <span>Audio Bitrate (kbps)</span>
              <select value={bitrate} onChange={(e) => setBitrate(Number(e.target.value))} className="nb-select text-xs">
                <option value={128}>128 kbps</option>
                <option value={192}>192 kbps</option>
                <option value={320}>320 kbps</option>
              </select>
            </label>
          )}

          <div className="flex items-center gap-3">
            <button type="button" disabled={progress !== null} onClick={handleConvert} className="nb-btn nb-btn-cat text-xs">
              <Download className="w-3.5 h-3.5" />
              <span>{progress !== null ? `Converting ${Math.round(progress * 100)}%...` : `Convert to ${target.toUpperCase()}`}</span>
            </button>
          </div>
          {error && <div className="text-xs font-bold text-[var(--danger)]">{error}</div>}
        </div>
      )}
    </div>
  );
}

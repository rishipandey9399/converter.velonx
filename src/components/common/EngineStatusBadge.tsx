import { Cpu, Download, Loader2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { ensureFfmpegLoaded, subscribeFfmpegState, type FfmpegEngineState } from '../../engine/adapters/ffmpeg.adapter';

export function EngineStatusBadge() {
  const [state, setState] = useState<FfmpegEngineState>('idle');
  const [detail, setDetail] = useState('');

  useEffect(() => subscribeFfmpegState((s, d) => {
    setState(s);
    setDetail(d ?? '');
  }), []);

  return (
    <div className="nb-card-flat p-3 flex flex-wrap items-center justify-between gap-3 bg-[var(--surface)]">
      <div className="flex items-center gap-2.5">
        <div className="w-8 h-8 rounded border-2 border-[var(--ink)] bg-[var(--magenta)] text-[#111111] flex items-center justify-center">
          {state === 'loading' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Cpu className="w-4 h-4" />}
        </div>
        <div>
          <div className="text-xs font-bold uppercase tracking-wide flex items-center gap-2">
            <span>FFmpeg.wasm Media Engine</span>
            <span className="nb-badge">{state === 'ready' ? 'Cached Ready' : state === 'loading' ? 'Downloading' : state === 'error' ? 'Error' : 'On-Demand'}</span>
          </div>
          <div className="text-xs text-[var(--ink-3)]">
            {detail || 'Tier-1 tools (Images, PDF, Data, Docs, Subtitles, ZIP) work offline immediately. FFmpeg (~30 MB) downloads only on first media task.'}
          </div>
        </div>
      </div>
      {state !== 'ready' && (
        <button
          type="button"
          disabled={state === 'loading'}
          onClick={() => void ensureFfmpegLoaded()}
          className="nb-btn text-xs"
        >
          <Download className="w-3.5 h-3.5" />
          <span>{state === 'loading' ? 'Loading...' : 'Preload FFmpeg'}</span>
        </button>
      )}
    </div>
  );
}

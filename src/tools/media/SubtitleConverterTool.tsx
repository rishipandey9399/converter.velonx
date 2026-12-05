import { Download } from 'lucide-react';
import { useEffect, useState } from 'react';
import { CopyButton } from '../../components/common/CopyButton';
import { FileDropZone } from '../../components/common/FileDropZone';
import { parseSubtitles, serializeSubtitles } from '../../engine/adapters/subtitle.adapter';
import { useFileHandoff } from '../../hooks/useFileHandoff';
import { downloadBlob } from '../../lib/format';

const SAMPLE_SRT = `1\n00:00:01,000 --> 00:00:04,000\nWelcome to Converter.\n\n2\n00:00:04,500 --> 00:00:08,000\nSubtitles convert locally in UTF-8.`;

export default function SubtitleConverterTool() {
  const { consumeHandoff } = useFileHandoff();
  const [input, setInput] = useState(SAMPLE_SRT);
  const [fromFmt, setFromFmt] = useState<'srt' | 'vtt' | 'ass' | 'lrc'>('srt');
  const [toFmt, setToFmt] = useState<'srt' | 'vtt' | 'ass' | 'lrc' | 'txt'>('vtt');

  useEffect(() => {
    const h = consumeHandoff();
    if (h?.files?.[0]) {
      const f = h.files[0];
      const ext = f.name.split('.').pop()?.toLowerCase();
      if (ext === 'srt' || ext === 'vtt' || ext === 'ass' || ext === 'lrc') setFromFmt(ext);
      void f.text().then(setInput);
    }
  }, []);

  const output = (() => {
    try {
      const cues = parseSubtitles(input, fromFmt);
      return serializeSubtitles(cues, toFmt);
    } catch {
      return '';
    }
  })();

  return (
    <div className="space-y-4">
      <FileDropZone
        accept=".srt,.vtt,.ass,.ssa,.lrc"
        multiple={false}
        compact
        onFiles={(l) => {
          const f = l[0];
          if (!f) return;
          const ext = f.name.split('.').pop()?.toLowerCase();
          if (ext === 'srt' || ext === 'vtt' || ext === 'lrc') setFromFmt(ext);
          else if (ext === 'ass' || ext === 'ssa') setFromFmt('ass');
          void f.text().then(setInput);
        }}
        title="Drop a subtitle file (SRT, WebVTT, ASS/SSA, LRC)"
      />
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="nb-card p-4 bg-[var(--surface)] space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold uppercase">Source Format</span>
            <select value={fromFmt} onChange={(e) => setFromFmt(e.target.value as typeof fromFmt)} className="nb-select text-xs py-1">
              <option value="srt">SRT</option>
              <option value="vtt">WebVTT</option>
              <option value="ass">ASS / SSA</option>
              <option value="lrc">LRC</option>
            </select>
          </div>
          <textarea rows={12} value={input} onChange={(e) => setInput(e.target.value)} className="nb-textarea w-full font-mono-code text-xs" />
        </div>
        <div className="nb-card p-4 bg-[var(--surface)] space-y-2">
          <div className="flex items-center justify-between gap-2">
            <select value={toFmt} onChange={(e) => setToFmt(e.target.value as typeof toFmt)} className="nb-select text-xs py-1">
              <option value="vtt">WebVTT (.vtt)</option>
              <option value="srt">SRT (.srt)</option>
              <option value="ass">ASS (.ass)</option>
              <option value="lrc">LRC (.lrc)</option>
              <option value="txt">Plain Text (.txt)</option>
            </select>
            <div className="flex gap-1.5">
              <CopyButton text={output} />
              <button
                type="button"
                disabled={!output}
                onClick={() => downloadBlob(new Blob([output], { type: 'text/plain;charset=utf-8' }), `subtitles.${toFmt}`)}
                className="nb-btn nb-btn-cat text-xs py-1"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Save</span>
              </button>
            </div>
          </div>
          <textarea rows={12} readOnly value={output} className="nb-textarea w-full font-mono-code text-xs" />
        </div>
      </div>
    </div>
  );
}

import { useState } from 'react';
import { CopyButton } from '../../components/common/CopyButton';

export default function TextCleanerTool() {
  const [text, setText] = useState('  banana  \napple\n  banana\n\ncherry  \napple ');

  const transform = (fn: (lines: string[]) => string[]) => {
    setText(fn(text.split(/\r?\n/)).join('\n'));
  };

  return (
    <div className="space-y-4">
      <div className="nb-card p-4 bg-[var(--surface)] flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => transform((l) => l.map((x) => x.trim()))} className="nb-btn text-xs">Trim Lines</button>
          <button type="button" onClick={() => transform((l) => l.filter((x) => x.trim().length > 0))} className="nb-btn text-xs">Remove Empty</button>
          <button type="button" onClick={() => transform((l) => Array.from(new Set(l)))} className="nb-btn nb-btn-cat text-xs">Deduplicate</button>
          <button type="button" onClick={() => transform((l) => [...l].sort((a, b) => a.localeCompare(b)))} className="nb-btn text-xs">Sort A→Z</button>
          <button type="button" onClick={() => transform((l) => [...l].sort((a, b) => b.localeCompare(a)))} className="nb-btn text-xs">Sort Z→A</button>
          <button type="button" onClick={() => transform((l) => [...l].reverse())} className="nb-btn text-xs">Reverse</button>
        </div>
        <CopyButton text={text} />
      </div>
      <textarea rows={14} value={text} onChange={(e) => setText(e.target.value)} className="nb-textarea w-full font-mono-code text-xs" />
    </div>
  );
}

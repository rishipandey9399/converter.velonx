import { useMemo, useState } from 'react';
import { diffLines } from '../../lib/text-diff';

export default function DiffCheckerTool() {
  const [left, setLeft] = useState('line one\nline two\nline three');
  const [right, setRight] = useState('line one\nline two (edited)\nline three\nline four');

  const hunks = useMemo(() => diffLines(left, right), [left, right]);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="nb-card p-3 bg-[var(--surface)] space-y-1.5">
          <div className="text-xs font-extrabold uppercase">Original</div>
          <textarea rows={9} value={left} onChange={(e) => setLeft(e.target.value)} className="nb-textarea w-full font-mono-code text-xs" />
        </div>
        <div className="nb-card p-3 bg-[var(--surface)] space-y-1.5">
          <div className="text-xs font-extrabold uppercase">Modified</div>
          <textarea rows={9} value={right} onChange={(e) => setRight(e.target.value)} className="nb-textarea w-full font-mono-code text-xs" />
        </div>
      </div>

      <div className="nb-card p-4 bg-[var(--surface)] space-y-2">
        <div className="text-xs font-extrabold uppercase">Line Diff Output</div>
        <div className="nb-card-flat bg-[var(--field)] overflow-x-auto font-mono-code text-xs divide-y divide-[var(--line-soft)]">
          {hunks.map((h, i) => (
            <div
              key={i}
              className={`px-3 py-1 flex gap-3 ${
                h.type === 'add'
                  ? 'bg-[var(--success-soft)] text-[var(--success)]'
                  : h.type === 'remove'
                    ? 'bg-[var(--danger-soft)] text-[var(--danger)]'
                    : ''
              }`}
            >
              <span className="w-6 shrink-0 font-bold select-none">
                {h.type === 'add' ? '+' : h.type === 'remove' ? '-' : ' '}
              </span>
              <span className="whitespace-pre">{h.line || ' '}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

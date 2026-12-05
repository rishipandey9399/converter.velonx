import { RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { CopyButton } from '../../components/common/CopyButton';
import { generateNanoId, generateUlid, generateUuidV4 } from '../../lib/crypto';

type IdKind = 'uuid' | 'ulid' | 'nanoid';

export default function UuidGeneratorTool() {
  const [kind, setKind] = useState<IdKind>('uuid');
  const [count, setCount] = useState(5);
  const [ids, setIds] = useState<string[]>(() => Array.from({ length: 5 }, () => generateUuidV4()));

  const regen = (nextKind = kind, nextCount = count) => {
    const fn = nextKind === 'uuid' ? generateUuidV4 : nextKind === 'ulid' ? () => generateUlid() : () => generateNanoId(21);
    setIds(Array.from({ length: nextCount }, fn));
  };

  return (
    <div className="space-y-4">
      <div className="nb-card p-4 bg-[var(--surface)] flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2">
          {(['uuid', 'ulid', 'nanoid'] as const).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => {
                setKind(k);
                regen(k, count);
              }}
              className={`nb-btn text-xs uppercase ${kind === k ? 'nb-btn-primary' : ''}`}
            >
              {k}
            </button>
          ))}
          <input
            type="number"
            min={1}
            max={100}
            value={count}
            onChange={(e) => {
              const n = Math.max(1, Math.min(100, Number(e.target.value)));
              setCount(n);
              regen(kind, n);
            }}
            className="nb-input text-xs w-20 py-1"
          />
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={() => regen()} className="nb-btn nb-btn-cat text-xs">
            <RefreshCw className="w-3.5 h-3.5" /><span>Generate</span>
          </button>
          <CopyButton text={ids.join('\n')} label="Copy All" />
        </div>
      </div>

      <div className="nb-card p-4 bg-[var(--surface)] space-y-1.5 font-mono-code text-xs">
        {ids.map((id, i) => (
          <div key={i} className="nb-card-flat px-3 py-2 bg-[var(--paper)] flex items-center justify-between">
            <span>{id}</span>
            <CopyButton text={id} />
          </div>
        ))}
      </div>
    </div>
  );
}

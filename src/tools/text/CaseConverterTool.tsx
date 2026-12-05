import { useMemo, useState } from 'react';
import { CopyButton } from '../../components/common/CopyButton';

function splitWords(input: string): string[] {
  return input
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_\-./]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
}

export default function CaseConverterTool() {
  const [input, setInput] = useState('local_converter radialDonut-menu');

  const variants = useMemo(() => {
    const words = splitWords(input);
    const lower = words.map((w) => w.toLowerCase());
    const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
    return [
      { label: 'camelCase', value: lower.map((w, i) => (i === 0 ? w : cap(w))).join('') },
      { label: 'PascalCase', value: lower.map(cap).join('') },
      { label: 'snake_case', value: lower.join('_') },
      { label: 'SCREAMING_SNAKE', value: lower.join('_').toUpperCase() },
      { label: 'kebab-case', value: lower.join('-') },
      { label: 'Title Case', value: lower.map(cap).join(' ') },
      { label: 'UPPERCASE', value: input.toUpperCase() },
      { label: 'lowercase', value: input.toLowerCase() },
    ];
  }, [input]);

  return (
    <div className="space-y-4">
      <div className="nb-card p-4 bg-[var(--surface)] space-y-2">
        <div className="text-xs font-extrabold uppercase">Input Identifier or Phrase</div>
        <textarea rows={3} value={input} onChange={(e) => setInput(e.target.value)} className="nb-textarea w-full font-mono-code text-sm" />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {variants.map((v) => (
          <div key={v.label} className="nb-card p-3 bg-[var(--surface)] flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-[11px] font-bold uppercase text-[var(--ink-3)]">{v.label}</div>
              <div className="font-mono-code text-xs font-bold truncate mt-0.5">{v.value}</div>
            </div>
            <CopyButton text={v.value} />
          </div>
        ))}
      </div>
    </div>
  );
}

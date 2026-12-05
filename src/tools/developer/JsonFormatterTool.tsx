import { useEffect, useState } from 'react';
import { CopyButton } from '../../components/common/CopyButton';
import { useFileHandoff } from '../../hooks/useFileHandoff';

function sortKeysDeep(val: unknown): unknown {
  if (Array.isArray(val)) return val.map(sortKeysDeep);
  if (val && typeof val === 'object') {
    return Object.keys(val as Record<string, unknown>)
      .sort()
      .reduce<Record<string, unknown>>((acc, k) => {
        acc[k] = sortKeysDeep((val as Record<string, unknown>)[k]);
        return acc;
      }, {});
  }
  return val;
}

export default function JsonFormatterTool() {
  const { consumeHandoff } = useFileHandoff();
  const [input, setInput] = useState('{\n  "name": "Converter",\n  "offline": true,\n  "tools": 35\n}');
  const [indent, setIndent] = useState<number>(2);
  const [output, setOutput] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    const h = consumeHandoff();
    if (h?.files?.[0]) void h.files[0].text().then(setInput);
  }, []);

  const run = (mode: 'format' | 'minify' | 'sort') => {
    try {
      const parsed = JSON.parse(input);
      const val = mode === 'sort' ? sortKeysDeep(parsed) : parsed;
      setOutput(mode === 'minify' ? JSON.stringify(val) : JSON.stringify(val, null, indent));
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid JSON');
      setOutput('');
    }
  };

  return (
    <div className="space-y-4">
      <div className="nb-card p-4 bg-[var(--surface)] flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => run('format')} className="nb-btn nb-btn-cat text-xs">Format / Validate</button>
          <button type="button" onClick={() => run('minify')} className="nb-btn text-xs">Minify</button>
          <button type="button" onClick={() => run('sort')} className="nb-btn text-xs">Sort Keys</button>
          <select
            id="json-indent"
            name="jsonIndent"
            aria-label="Indentation spaces"
            value={indent}
            onChange={(e) => setIndent(Number(e.target.value))}
            className="nb-select text-xs py-1"
          >
            <option value={2}>2 spaces</option>
            <option value={4}>4 spaces</option>
          </select>
        </div>
        <CopyButton text={output} />
      </div>
      {error && <div className="nb-card-flat p-3 bg-[var(--danger-soft)] text-xs font-bold text-[var(--danger)]">{error}</div>}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <textarea
          id="json-input"
          name="jsonInput"
          aria-label="JSON input"
          rows={14}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          className="nb-textarea font-mono-code text-xs"
          placeholder="Paste JSON here..."
        />
        <textarea
          id="json-output"
          name="jsonOutput"
          aria-label="Formatted JSON output"
          rows={14}
          readOnly
          value={output}
          className="nb-textarea font-mono-code text-xs"
          placeholder="Formatted output..."
        />
      </div>
    </div>
  );
}

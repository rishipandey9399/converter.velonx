import { useState } from 'react';
import { CopyButton } from '../../components/common/CopyButton';
import {
  decodeBase64Utf8,
  decodeHtmlEntities,
  encodeBase64Utf8,
  encodeHtmlEntities,
} from '../../lib/codecs';

type CodecKind = 'base64' | 'url' | 'html';

export default function Base64CodecTool() {
  const [kind, setKind] = useState<CodecKind>('base64');
  const [input, setInput] = useState('Hello Converter!');
  const [output, setOutput] = useState('');
  const [error, setError] = useState('');

  const run = (dir: 'encode' | 'decode') => {
    setError('');
    try {
      if (kind === 'base64') {
        setOutput(dir === 'encode' ? encodeBase64Utf8(input) : decodeBase64Utf8(input));
      } else if (kind === 'url') {
        setOutput(dir === 'encode' ? encodeURIComponent(input) : decodeURIComponent(input));
      } else {
        setOutput(dir === 'encode' ? encodeHtmlEntities(input) : decodeHtmlEntities(input));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Codec failed.');
    }
  };

  return (
    <div className="space-y-4">
      <div className="nb-card p-4 bg-[var(--surface)] flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2">
          {(['base64', 'url', 'html'] as const).map((k) => (
            <button key={k} type="button" onClick={() => setKind(k)} className={`nb-btn text-xs uppercase ${kind === k ? 'nb-btn-primary' : ''}`}>
              {k}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => run('encode')} className="nb-btn nb-btn-cat text-xs">Encode →</button>
          <button type="button" onClick={() => run('decode')} className="nb-btn text-xs">← Decode</button>
          <CopyButton text={output} />
        </div>
      </div>
      {error && <div className="text-xs font-bold text-[var(--danger)]">{error}</div>}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <textarea rows={10} value={input} onChange={(e) => setInput(e.target.value)} className="nb-textarea font-mono-code text-xs" />
        <textarea rows={10} readOnly value={output} className="nb-textarea font-mono-code text-xs" />
      </div>
    </div>
  );
}

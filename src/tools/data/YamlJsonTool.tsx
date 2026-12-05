import { useEffect, useState } from 'react';
import { CopyButton } from '../../components/common/CopyButton';
import { useFileHandoff } from '../../hooks/useFileHandoff';

export default function YamlJsonTool() {
  const { consumeHandoff } = useFileHandoff();
  const [input, setInput] = useState('app: converter\nversion: 1\nfeatures:\n  - donut\n  - offline\n  - presets');
  const [output, setOutput] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    const h = consumeHandoff();
    if (h?.files?.[0]) void h.files[0].text().then(setInput);
  }, []);

  const yamlToJson = async () => {
    try {
      const yaml = await import('js-yaml');
      setOutput(JSON.stringify(yaml.load(input), null, 2));
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid YAML');
    }
  };

  const jsonToYaml = async () => {
    try {
      const yaml = await import('js-yaml');
      setOutput(yaml.dump(JSON.parse(input), { lineWidth: 120 }));
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid JSON');
    }
  };

  return (
    <div className="space-y-4">
      <div className="nb-card p-4 bg-[var(--surface)] flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-2">
          <button type="button" onClick={() => void yamlToJson()} className="nb-btn nb-btn-cat text-xs">YAML → JSON</button>
          <button type="button" onClick={() => void jsonToYaml()} className="nb-btn text-xs">JSON → YAML</button>
        </div>
        <CopyButton text={output} />
      </div>
      {error && <div className="text-xs font-bold text-[var(--danger)]">{error}</div>}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <textarea rows={12} value={input} onChange={(e) => setInput(e.target.value)} className="nb-textarea font-mono-code text-xs" />
        <textarea rows={12} readOnly value={output} className="nb-textarea font-mono-code text-xs" />
      </div>
    </div>
  );
}

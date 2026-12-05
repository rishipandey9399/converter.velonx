import { Download } from 'lucide-react';
import { useEffect, useState } from 'react';
import { CopyButton } from '../../components/common/CopyButton';
import { FileDropZone } from '../../components/common/FileDropZone';
import { useFileHandoff } from '../../hooks/useFileHandoff';
import { csvToRecords, recordsToCsv } from '../../lib/codecs';
import { downloadBlob } from '../../lib/format';

export default function CsvJsonTool() {
  const { consumeHandoff } = useFileHandoff();
  const [input, setInput] = useState('name,role,city\nAlice,Engineer,Tokyo\nBob,Designer,Berlin');
  const [output, setOutput] = useState('');
  const [delimiter, setDelimiter] = useState(',');
  const [error, setError] = useState('');

  useEffect(() => {
    const h = consumeHandoff();
    if (h?.files?.[0]) void h.files[0].text().then(setInput);
  }, []);

  const toJson = () => {
    try {
      setOutput(JSON.stringify(csvToRecords(input, delimiter), null, 2));
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to parse CSV');
    }
  };

  const toCsv = () => {
    try {
      const parsed = JSON.parse(input) as Record<string, unknown>[];
      if (!Array.isArray(parsed)) throw new Error('JSON root must be an array of objects.');
      setOutput(recordsToCsv(parsed, delimiter));
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to convert JSON to CSV');
    }
  };

  return (
    <div className="space-y-4">
      <FileDropZone accept=".csv,.tsv,.json" multiple={false} compact onFiles={(l) => l[0] && void l[0].text().then(setInput)} title="Drop CSV, TSV, or JSON file" />
      <div className="nb-card p-4 bg-[var(--surface)] flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={toJson} className="nb-btn nb-btn-cat text-xs">CSV → JSON</button>
          <button type="button" onClick={toCsv} className="nb-btn text-xs">JSON → CSV</button>
          <select value={delimiter} onChange={(e) => setDelimiter(e.target.value)} className="nb-select text-xs py-1">
            <option value=",">Comma (,)</option>
            <option value=";">Semicolon (;)</option>
            <option value={'\t'}>Tab (TSV)</option>
          </select>
        </div>
        <div className="flex gap-2">
          <CopyButton text={output} />
          <button
            type="button"
            disabled={!output}
            onClick={() => downloadBlob(new Blob([output], { type: 'text/plain;charset=utf-8' }), output.trim().startsWith('[') ? 'data.json' : 'data.csv')}
            className="nb-btn text-xs"
          >
            <Download className="w-3.5 h-3.5" /><span>Save</span>
          </button>
        </div>
      </div>
      {error && <div className="text-xs font-bold text-[var(--danger)]">{error}</div>}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <textarea rows={12} value={input} onChange={(e) => setInput(e.target.value)} className="nb-textarea font-mono-code text-xs" />
        <textarea rows={12} readOnly value={output} className="nb-textarea font-mono-code text-xs" />
      </div>
    </div>
  );
}

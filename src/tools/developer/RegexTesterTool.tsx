import { useEffect, useState } from 'react';

interface MatchItem {
  match: string;
  index: number;
  groups: string[];
}

type WorkerState =
  | { ok: true; matches: MatchItem[]; replaced: string; timedOut?: false }
  | { ok: false; error: string; timedOut?: boolean };

const WORKER_SRC = `
self.onmessage = function(e) {
  var d = e.data;
  try {
    var rx = new RegExp(d.pattern, d.flags);
    var matches = [];
    if (d.flags.indexOf('g') !== -1) {
      var iter = d.text.matchAll(rx);
      var next;
      while (!(next = iter.next()).done) {
        var m = next.value;
        matches.push({ match: m[0], index: m.index || 0, groups: m.slice(1) });
        if (matches.length >= 200) break;
      }
    } else {
      var single = d.text.match(rx);
      if (single) matches.push({ match: single[0], index: single.index || 0, groups: single.slice(1) });
    }
    var replaced = d.text.replace(rx, d.replacement);
    self.postMessage({ ok: true, matches: matches, replaced: replaced });
  } catch (err) {
    self.postMessage({ ok: false, error: err && err.message ? err.message : 'Invalid regex' });
  }
};
`;

export default function RegexTesterTool() {
  const [pattern, setPattern] = useState('([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,})');
  const [flags, setFlags] = useState('g');
  const [text, setText] = useState('Contact alice@example.com or support@example.org for details.');
  const [replacement, setReplacement] = useState('[REDACTED]');
  const [result, setResult] = useState<WorkerState>({ ok: true, matches: [], replaced: '' });

  useEffect(() => {
    const blob = new Blob([WORKER_SRC], { type: 'text/javascript' });
    const url = URL.createObjectURL(blob);
    const worker = new Worker(url);
    let settled = false;

    const timer = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      worker.terminate();
      URL.revokeObjectURL(url);
      setResult({
        ok: false,
        timedOut: true,
        error: 'Regex evaluation timed out (>500ms) — possible catastrophic backtracking (ReDoS).',
      });
    }, 500);

    worker.onmessage = (ev: MessageEvent<WorkerState>) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      setResult(ev.data);
      worker.terminate();
      URL.revokeObjectURL(url);
    };

    worker.onerror = (ev) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      setResult({ ok: false, error: ev.message || 'Regex worker error' });
      worker.terminate();
      URL.revokeObjectURL(url);
    };

    worker.postMessage({ pattern, flags, text, replacement });

    return () => {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        worker.terminate();
        URL.revokeObjectURL(url);
      }
    };
  }, [pattern, flags, text, replacement]);

  return (
    <div className="space-y-4">
      <div className="nb-card p-4 bg-[var(--surface)] grid grid-cols-1 sm:grid-cols-[1fr_110px] gap-3">
        <label htmlFor="regex-pattern" className="text-xs font-bold flex flex-col gap-1">
          <span>Regular Expression Pattern</span>
          <input
            id="regex-pattern"
            name="regexPattern"
            type="text"
            value={pattern}
            onChange={(e) => setPattern(e.target.value)}
            className="nb-input font-mono-code text-xs"
          />
        </label>
        <label htmlFor="regex-flags" className="text-xs font-bold flex flex-col gap-1">
          <span>Flags</span>
          <input
            id="regex-flags"
            name="regexFlags"
            type="text"
            value={flags}
            onChange={(e) => setFlags(e.target.value)}
            className="nb-input font-mono-code text-xs"
            placeholder="gim"
          />
        </label>
      </div>

      {!result.ok && (
        <div className="nb-card-flat p-3 bg-[var(--danger-soft)] text-xs font-bold text-[var(--danger)]">{result.error}</div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="nb-card p-4 bg-[var(--surface)] space-y-2">
          <div className="text-xs font-extrabold uppercase">Test String</div>
          <textarea
            id="regex-test-text"
            name="regexTestText"
            aria-label="Test string"
            rows={8}
            value={text}
            onChange={(e) => setText(e.target.value)}
            className="nb-textarea w-full font-mono-code text-xs"
          />
          <label htmlFor="regex-replacement" className="text-xs font-bold flex flex-col gap-1 pt-1">
            <span>Replacement Template</span>
            <input
              id="regex-replacement"
              name="regexReplacement"
              type="text"
              value={replacement}
              onChange={(e) => setReplacement(e.target.value)}
              className="nb-input font-mono-code text-xs"
            />
          </label>
        </div>

        <div className="nb-card p-4 bg-[var(--surface)] space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold uppercase">Matches</span>
            <span className="nb-badge bg-[var(--cat)] text-[#111111] tabular-nums">{result.ok ? result.matches.length : 0}</span>
          </div>
          {result.ok && (
            <>
              <div className="max-h-36 overflow-y-auto space-y-1">
                {result.matches.map((m, i) => (
                  <div key={i} className="nb-card-flat px-2.5 py-1.5 bg-[var(--paper)] text-xs font-mono-code flex justify-between gap-2">
                    <span className="truncate font-bold">{m.match}</span>
                    <span className="text-[var(--ink-3)] shrink-0 tabular-nums">@{m.index}</span>
                  </div>
                ))}
              </div>
              <div className="text-xs font-extrabold uppercase pt-2">Replace Preview</div>
              <pre className="nb-card-flat p-2.5 bg-[var(--paper)] font-mono-code text-xs whitespace-pre-wrap">{result.replaced}</pre>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

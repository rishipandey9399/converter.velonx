import { RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { CopyButton } from '../../components/common/CopyButton';
import { generatePassword } from '../../lib/crypto';

export default function PasswordGeneratorTool() {
  const [length, setLength] = useState(20);
  const [upper, setUpper] = useState(true);
  const [lower, setLower] = useState(true);
  const [numbers, setNumbers] = useState(true);
  const [symbols, setSymbols] = useState(true);
  const [excludeSimilar, setExcludeSimilar] = useState(false);
  const [password, setPassword] = useState(() =>
    generatePassword({ length: 20, upper: true, lower: true, numbers: true, symbols: true, excludeSimilar: false }),
  );

  const regen = () =>
    setPassword(generatePassword({ length, upper, lower, numbers, symbols, excludeSimilar }));

  return (
    <div className="space-y-4">
      <div className="nb-card p-5 bg-[var(--surface)] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <code className="font-mono-code text-base sm:text-lg font-black break-all">{password}</code>
        <div className="flex gap-2 shrink-0">
          <button type="button" onClick={regen} className="nb-btn nb-btn-cat text-xs">
            <RefreshCw className="w-3.5 h-3.5" /><span>Generate</span>
          </button>
          <CopyButton text={password} />
        </div>
      </div>

      <div className="nb-card p-4 bg-[var(--surface)] space-y-3">
        <label className="text-xs font-bold flex flex-col gap-1">
          <span>Length: {length} characters</span>
          <input type="range" min={8} max={64} value={length} onChange={(e) => setLength(Number(e.target.value))} />
        </label>
        <div className="flex flex-wrap gap-4 text-xs font-bold">
          {([
            ['Uppercase (A-Z)', upper, setUpper],
            ['Lowercase (a-z)', lower, setLower],
            ['Numbers (0-9)', numbers, setNumbers],
            ['Symbols (!@#$)', symbols, setSymbols],
            ['Exclude Similar (i, l, 1, O, 0)', excludeSimilar, setExcludeSimilar],
          ] as const).map(([label, val, setter]) => (
            <label key={label} className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={val}
                onChange={(e) => setter(e.target.checked)}
              />
              <span>{label}</span>
            </label>
          ))}
        </div>
      </div>
    </div>
  );
}

import { useState } from 'react';
import { CopyButton } from '../../components/common/CopyButton';

function parseBigIntRadix(raw: string, radix: number): bigint | null {
  const clean = raw.trim().replace(/^0[bxo]/i, '');
  if (!clean) return null;
  const validChars = '0123456789abcdef'.slice(0, radix);
  const neg = clean.startsWith('-');
  const digits = neg ? clean.slice(1) : clean;
  if (!digits || ![...digits.toLowerCase()].every((c) => validChars.includes(c))) return null;
  let acc = 0n;
  const base = BigInt(radix);
  for (const ch of digits.toLowerCase()) {
    acc = acc * base + BigInt(parseInt(ch, radix));
  }
  return neg ? -acc : acc;
}

export default function NumberBaseTool() {
  const [val, setVal] = useState<bigint | null>(255n);
  const [error, setError] = useState('');

  const handleChange = (raw: string, radix: number) => {
    if (!raw.trim()) {
      setVal(null);
      setError('');
      return;
    }
    const parsed = parseBigIntRadix(raw, radix);
    if (parsed === null) setError(`Invalid base-${radix} input`);
    else {
      setVal(parsed);
      setError('');
    }
  };

  const bases = [
    { label: 'Decimal (Base 10)', radix: 10 },
    { label: 'Hexadecimal (Base 16)', radix: 16 },
    { label: 'Binary (Base 2)', radix: 2 },
    { label: 'Octal (Base 8)', radix: 8 },
  ];

  return (
    <div className="space-y-4">
      {error && <div className="text-xs font-bold text-[var(--danger)]">{error}</div>}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {bases.map((b) => {
          const str = val === null ? '' : val.toString(b.radix).toUpperCase();
          return (
            <div key={b.radix} className="nb-card p-4 bg-[var(--surface)] space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold uppercase">{b.label}</span>
                <CopyButton text={str} />
              </div>
              <input
                type="text"
                value={str}
                onChange={(e) => handleChange(e.target.value, b.radix)}
                className="nb-input w-full font-mono-code text-sm"
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}

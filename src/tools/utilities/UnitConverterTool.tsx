import { useMemo, useState } from 'react';

type UnitGroup = 'storage' | 'length' | 'weight' | 'temperature' | 'css';

const FACTORS: Record<Exclude<UnitGroup, 'temperature'>, Record<string, number>> = {
  storage: { B: 1, KB: 1024, MB: 1024 ** 2, GB: 1024 ** 3, TB: 1024 ** 4 },
  length: { mm: 0.001, cm: 0.01, m: 1, km: 1000, in: 0.0254, ft: 0.3048, mi: 1609.344 },
  weight: { mg: 0.001, g: 1, kg: 1000, oz: 28.3495, lb: 453.592 },
  css: { px: 1, rem: 16, em: 16, pt: 1.333333, vw_1440: 14.4 },
};

export default function UnitConverterTool() {
  const [group, setGroup] = useState<UnitGroup>('storage');
  const [value, setValue] = useState('1');
  const [fromUnit, setFromUnit] = useState('GB');

  const unitOptions = group === 'temperature' ? ['C', 'F', 'K'] : Object.keys(FACTORS[group]);

  const conversions = useMemo(() => {
    const num = Number(value);
    if (!Number.isFinite(num)) return [];

    if (group === 'temperature') {
      const c = fromUnit === 'C' ? num : fromUnit === 'F' ? ((num - 32) * 5) / 9 : num - 273.15;
      return [
        { unit: 'Celsius (°C)', val: c.toFixed(2) },
        { unit: 'Fahrenheit (°F)', val: ((c * 9) / 5 + 32).toFixed(2) },
        { unit: 'Kelvin (K)', val: (c + 273.15).toFixed(2) },
      ];
    }

    const map = FACTORS[group];
    const base = num * (map[fromUnit] ?? 1);
    return Object.entries(map).map(([u, factor]) => {
      const converted = base / factor;
      return {
        unit: u,
        val: Number.isInteger(converted) ? String(converted) : converted.toPrecision(6).replace(/\.?0+$/, ''),
      };
    });
  }, [group, value, fromUnit]);

  const switchGroup = (g: UnitGroup) => {
    setGroup(g);
    setFromUnit(g === 'temperature' ? 'C' : Object.keys(FACTORS[g])[0]);
  };

  return (
    <div className="space-y-4">
      <div className="nb-card p-4 bg-[var(--surface)] space-y-3">
        <div className="flex flex-wrap gap-2">
          {(['storage', 'length', 'weight', 'temperature', 'css'] as const).map((g) => (
            <button key={g} type="button" onClick={() => switchGroup(g)} className={`nb-btn text-xs capitalize ${group === g ? 'nb-btn-primary' : ''}`}>
              {g === 'css' ? 'CSS (16px root)' : g}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <input type="number" value={value} onChange={(e) => setValue(e.target.value)} className="nb-input text-sm font-mono-code" />
          <select value={fromUnit} onChange={(e) => setFromUnit(e.target.value)} className="nb-select text-sm">
            {unitOptions.map((u) => (
              <option key={u} value={u}>{u}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        {conversions.map((c) => (
          <div key={c.unit} className="nb-card p-3 bg-[var(--surface)]">
            <div className="text-[11px] font-bold uppercase text-[var(--ink-3)]">{c.unit}</div>
            <div className="font-mono-code font-black text-base mt-0.5 break-all">{c.val}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
